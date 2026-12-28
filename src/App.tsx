import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActiveView,
  CriterionId,
  SelectionStatus,
  VideoEvaluation,
  VideoSlotId,
} from './types';
import {
  CRITERIA,
  SLOT_IDS,
  computeRankedVideos,
  createEmptyVideo,
  createInitialVideos,
  deriveSelectionStatus,
} from './utils/rubric';
import { extractVideoMetadata } from './utils/videoMeta';
import { buildSimulationVideos } from './data/simulation';
import { TopBar } from './components/TopBar';
import { SelectionView } from './components/SelectionView';
import { CritiqueDetailView } from './components/CritiqueDetailView';
import { MatrixView } from './components/MatrixView';
import { VerdictView } from './components/VerdictView';

const STORAGE_KEY = 'layar-juri-state-v1';
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

function loadStoredVideos(): VideoEvaluation[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialVideos();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length !== 6) return createInitialVideos();
    return SLOT_IDS.map((id, idx) => {
      const candidate = parsed[idx];
      if (!candidate || candidate.id !== id) return createEmptyVideo(id);
      return {
        ...createEmptyVideo(id),
        ...candidate,
        criteria: {
          ...createEmptyVideo(id).criteria,
          ...(candidate.criteria ?? {}),
        },
      };
    });
  } catch {
    return createInitialVideos();
  }
}

export default function App() {
  const [videos, setVideos] = useState<VideoEvaluation[]>(() => loadStoredVideos());
  const [activeView, setActiveView] = useState<ActiveView>('seleksi');
  const [activeSlotId, setActiveSlotId] = useState<VideoSlotId>('A');
  const [analyzingSlots, setAnalyzingSlots] = useState<Partial<Record<VideoSlotId, boolean>>>({});
  const [slotErrors, setSlotErrors] = useState<Partial<Record<VideoSlotId, string>>>({});
  const [synthesisText, setSynthesisText] = useState('');
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthesisError, setSynthesisError] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  // Keep real File objects and blob URLs outside React serialization
  const filesRef = useRef<Partial<Record<VideoSlotId, File>>>({});
  const [hasFiles, setHasFiles] = useState<Partial<Record<VideoSlotId, boolean>>>({});
  const [objectUrls, setObjectUrls] = useState<Partial<Record<VideoSlotId, string>>>({});

  const ranked = useMemo(() => computeRankedVideos(videos), [videos]);
  const isSimulationMode = useMemo(
    () => videos.some((v) => v.source === 'simulation'),
    [videos],
  );
  const isAnyAnalyzing = Object.values(analyzingSlots).some(Boolean);

  useEffect(() => {
    try {
      // Strip huge base64 posters if storage quota tightens; keep simulation asset paths
      const serializable = videos.map((v) => ({
        ...v,
        posterUrl:
          v.posterUrl && v.posterUrl.startsWith('data:') && v.posterUrl.length > 60000
            ? null
            : v.posterUrl,
      }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [videos]);

  useEffect(() => {
    return () => {
      Object.values(objectUrls).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [objectUrls]);

  const showNotice = (msg: string) => {
    setBannerNotice(msg);
    window.setTimeout(() => {
      setBannerNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const handleUploadFile = async (slotId: VideoSlotId, file: File) => {
    setSlotErrors((prev) => ({ ...prev, [slotId]: undefined }));

    if (file.size > MAX_UPLOAD_BYTES) {
      setSlotErrors((prev) => ({
        ...prev,
        [slotId]: `Ukuran file ${(file.size / (1024 * 1024)).toFixed(1)} MB melebihi batas 100 MB. Kompres atau potong klip terlebih dahulu lalu unggah ulang.`,
      }));
      return;
    }

    const oldUrl = objectUrls[slotId];
    if (oldUrl) URL.revokeObjectURL(oldUrl);

    const newUrl = URL.createObjectURL(file);
    filesRef.current[slotId] = file;
    setHasFiles((prev) => ({ ...prev, [slotId]: true }));
    setObjectUrls((prev) => ({ ...prev, [slotId]: newUrl }));

    const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    const meta = await extractVideoMetadata(file);

    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== slotId) return v;
        return {
          ...v,
          title: v.title && v.source !== 'simulation' ? v.title : cleanName || `Video ${slotId}`,
          durationSec: meta.durationSec,
          width: meta.width,
          height: meta.height,
          aspectLabel: meta.aspectLabel,
          posterUrl: meta.posterUrl,
          fileName: file.name,
          fileSizeBytes: file.size,
          fileMimeType: file.type || 'video/mp4',
          source: v.source === 'simulation' ? 'manual' : v.source === 'empty' ? 'manual' : v.source,
          ...(v.source === 'simulation'
            ? {
                verdictLabel: null,
                headlineCritique: '',
                summaryCritique: '',
                strengths: [],
                flaws: [],
                actionableFixes: [],
                timestampNotes: [],
                criteria: createEmptyVideo(slotId).criteria,
              }
            : {}),
        };
      }),
    );

    showNotice(`Video ${slotId} siap dianalisis (${file.name}).`);
  };

  const handleAnalyzeSlot = async (slotId: VideoSlotId) => {
    const file = filesRef.current[slotId];
    if (!file) {
      setSlotErrors((prev) => ({
        ...prev,
        [slotId]: `Belum ada file video asli di slot ${slotId}. Unggah MP4, MOV, atau WebM (maks. 100 MB) untuk memulai kritik AI.`,
      }));
      return;
    }

    const target = videos.find((v) => v.id === slotId);
    setSlotErrors((prev) => ({ ...prev, [slotId]: undefined }));
    setAnalyzingSlots((prev) => ({ ...prev, [slotId]: true }));

    try {
      const formData = new FormData();
      formData.append('video', file);
      formData.append('slotId', slotId);
      if (target?.title) formData.append('title', target.title);
      if (target?.creator) formData.append('creator', target.creator);
      if (target?.targetAudience) formData.append('targetAudience', target.targetAudience);
      if (target?.contextNotes) formData.append('contextNotes', target.contextNotes);

      const response = await fetch('/api/critique', {
        method: 'POST',
        body: formData,
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Analisis gagal dijalankan oleh server.');
      }

      const c = payload.critique;
      setVideos((prev) =>
        prev.map((v) => {
          if (v.id !== slotId) return v;
          const nextCriteria = { ...v.criteria };
          for (const def of CRITERIA) {
            const incoming = c.criteria?.[def.id];
            if (incoming) {
              nextCriteria[def.id] = {
                score: Math.max(1, Math.min(10, Math.round(Number(incoming.score) || 5))),
                note: String(incoming.note ?? ''),
              };
            }
          }
          return {
            ...v,
            source: 'gemini',
            evaluatedAt: payload.evaluatedAt || new Date().toISOString(),
            verdictLabel: (c.verdictLabel as SelectionStatus) || null,
            headlineCritique: String(c.headlineCritique ?? ''),
            summaryCritique: String(c.summaryCritique ?? ''),
            strengths: Array.isArray(c.strengths) ? c.strengths.map(String) : [],
            flaws: Array.isArray(c.flaws) ? c.flaws.map(String) : [],
            actionableFixes: Array.isArray(c.actionableFixes) ? c.actionableFixes.map(String) : [],
            timestampNotes: Array.isArray(c.timestampNotes) ? c.timestampNotes : [],
            criteria: nextCriteria,
          };
        }),
      );
      showNotice(`Kritik dewan juri AI untuk Video ${slotId} selesai.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi server kritik.';
      setSlotErrors((prev) => ({ ...prev, [slotId]: msg }));
    } finally {
      setAnalyzingSlots((prev) => ({ ...prev, [slotId]: false }));
    }
  };

  const handlePrimaryAction = async () => {
    const pendingSlots = SLOT_IDS.filter((id) => Boolean(filesRef.current[id]));
    if (pendingSlots.length === 0) {
      setActiveView('seleksi');
      showNotice('Unggah minimal satu file video di slot A–F untuk menjalankan analisis AI.');
      return;
    }

    for (const id of pendingSlots) {
      const v = videos.find((item) => item.id === id);
      if (v && v.source !== 'gemini') {
        await handleAnalyzeSlot(id);
      }
    }
  };

  const handleClearSlot = (slotId: VideoSlotId) => {
    const url = objectUrls[slotId];
    if (url) URL.revokeObjectURL(url);
    delete filesRef.current[slotId];
    setHasFiles((prev) => ({ ...prev, [slotId]: false }));
    setObjectUrls((prev) => ({ ...prev, [slotId]: undefined }));
    setSlotErrors((prev) => ({ ...prev, [slotId]: undefined }));
    setVideos((prev) => prev.map((v) => (v.id === slotId ? createEmptyVideo(slotId) : v)));
  };

  const handleLoadSimulation = () => {
    Object.values(objectUrls).forEach((url) => {
      if (url) URL.revokeObjectURL(url);
    });
    filesRef.current = {};
    setHasFiles({});
    setObjectUrls({});
    setSlotErrors({});
    setSynthesisText('');
    setSynthesisError(null);
    setVideos(buildSimulationVideos());
    showNotice('Contoh simulasi dimuat — silakan bandingkan seluruh fitur rubrik & grafik.');
  };

  const handleResetAll = () => {
    Object.values(objectUrls).forEach((url) => {
      if (url) URL.revokeObjectURL(url);
    });
    filesRef.current = {};
    setHasFiles({});
    setObjectUrls({});
    setSlotErrors({});
    setSynthesisText('');
    setSynthesisError(null);
    setVideos(createInitialVideos());
    setActiveView('seleksi');
  };

  const handleUpdateField = <K extends keyof VideoEvaluation>(
    slotId: VideoSlotId,
    field: K,
    value: VideoEvaluation[K],
  ) => {
    setVideos((prev) =>
      prev.map((v) => (v.id === slotId ? { ...v, [field]: value } : v)),
    );
  };

  const handleUpdateCriterion = (
    slotId: VideoSlotId,
    criterionId: CriterionId,
    patch: { score?: number; note?: string },
  ) => {
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== slotId) return v;
        const current = v.criteria[criterionId] ?? { score: 0, note: '' };
        return {
          ...v,
          source: v.source === 'empty' ? 'manual' : v.source,
          criteria: {
            ...v.criteria,
            [criterionId]: {
              score: patch.score !== undefined ? patch.score : current.score,
              note: patch.note !== undefined ? patch.note : current.note,
            },
          },
        };
      }),
    );
  };

  const handleGenerateSynthesis = async () => {
    const evaluated = ranked.filter((r) => r.scoredCount > 0);
    if (evaluated.length === 0) {
      setSynthesisError('Nilai minimal satu karya sebelum menyusun sintesis juri.');
      return;
    }

    setSynthesisError(null);
    setIsSynthesizing(true);
    try {
      const entries = evaluated.map((r) => ({
        slot: r.video.id,
        title: r.video.title || `Video ${r.video.id}`,
        average: r.average,
        rank: r.rank,
        status: r.video.verdictLabel || deriveSelectionStatus(r.average, r.scoredCount),
        divisions: r.divisionAverages,
        headlineCritique: r.video.headlineCritique,
        flaws: r.video.flaws,
        strengths: r.video.strengths,
      }));

      const res = await fetch('/api/synthesis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal menyusun sintesis dewan juri.');
      }
      setSynthesisText(String(data.synthesis ?? ''));
    } catch (err) {
      setSynthesisError(
        err instanceof Error ? err.message : 'Gagal menghubungi layanan sintesis.',
      );
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleOpenDetail = (slotId: VideoSlotId) => {
    setActiveSlotId(slotId);
    setActiveView('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pendingUploadCount = SLOT_IDS.filter((id) => {
    const hasFile = Boolean(filesRef.current[id]);
    const v = videos.find((item) => item.id === id);
    return hasFile && v?.source !== 'gemini';
  }).length;

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <TopBar
        activeView={activeView}
        onSelectView={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onPrimaryAction={handlePrimaryAction}
        primaryActionLabel={
          isAnyAnalyzing
            ? 'Menganalisis...'
            : pendingUploadCount > 0
              ? `Analisis (${pendingUploadCount})`
              : 'Analisis Semua'
        }
        isBusy={isAnyAnalyzing}
      />

      {bannerNotice && (
        <div
          role="status"
          className="no-print border-b border-[var(--color-line)] bg-[var(--color-surface)] px-5 py-2.5 text-center text-xs font-medium text-[var(--color-ink-secondary)]"
        >
          {bannerNotice}
        </div>
      )}

      <main>
        {activeView === 'seleksi' && (
          <SelectionView
            videos={videos}
            ranked={ranked}
            objectUrls={objectUrls}
            hasFiles={hasFiles}
            analyzingSlots={analyzingSlots}
            slotErrors={slotErrors}
            isSimulationMode={isSimulationMode}
            onUploadFile={handleUploadFile}
            onAnalyzeSlot={handleAnalyzeSlot}
            onOpenDetail={handleOpenDetail}
            onClearSlot={handleClearSlot}
            onLoadSimulation={handleLoadSimulation}
            onResetAll={handleResetAll}
            onOpenMatrix={() => setActiveView('matriks')}
          />
        )}

        {activeView === 'detail' && (
          <CritiqueDetailView
            videos={videos}
            ranked={ranked}
            activeSlotId={activeSlotId}
            objectUrl={objectUrls[activeSlotId] ?? null}
            hasFile={Boolean(hasFiles[activeSlotId])}
            isAnalyzing={Boolean(analyzingSlots[activeSlotId])}
            errorMsg={slotErrors[activeSlotId] ?? null}
            onSelectSlot={(id) => setActiveSlotId(id)}
            onUploadFile={handleUploadFile}
            onAnalyzeSlot={handleAnalyzeSlot}
            onUpdateField={handleUpdateField}
            onUpdateCriterion={handleUpdateCriterion}
            onBackToSelection={() => setActiveView('seleksi')}
          />
        )}

        {activeView === 'matriks' && (
          <MatrixView
            videos={videos}
            ranked={ranked}
            onOpenDetail={handleOpenDetail}
            onLoadSimulation={handleLoadSimulation}
          />
        )}

        {activeView === 'putusan' && (
          <VerdictView
            videos={videos}
            ranked={ranked}
            synthesisText={synthesisText}
            isSynthesizing={isSynthesizing}
            synthesisError={synthesisError}
            onGenerateSynthesis={handleGenerateSynthesis}
            onOpenDetail={handleOpenDetail}
            onLoadSimulation={handleLoadSimulation}
          />
        )}
      </main>

      <footer className="no-print border-t border-[var(--color-line)] bg-[var(--color-canvas)]">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-[var(--color-ink-muted)] sm:px-8">
          <span>Layar Juri — Kritik Sinematografi Vertikal (Video A–F)</span>
          <span>14 Kriteria Objektif · Skala 1–10</span>
        </div>
      </footer>
    </div>
  );
}
