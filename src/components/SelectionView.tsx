import { useRef, useState } from 'react';
import { ArrowRight, Film, Loader2, Upload, X } from 'lucide-react';
import type { RankedVideo, VideoEvaluation, VideoSlotId } from '../types';
import {
  CRITERIA,
  countScoredCriteria,
  deriveSelectionStatus,
  formatDuration,
  formatFileSize,
  formatScore,
} from '../utils/rubric';

interface SelectionViewProps {
  videos: VideoEvaluation[];
  ranked: RankedVideo[];
  objectUrls: Partial<Record<VideoSlotId, string>>;
  hasFiles: Partial<Record<VideoSlotId, boolean>>;
  analyzingSlots: Partial<Record<VideoSlotId, boolean>>;
  slotErrors: Partial<Record<VideoSlotId, string>>;
  isSimulationMode: boolean;
  onUploadFile: (slotId: VideoSlotId, file: File) => void;
  onAnalyzeSlot: (slotId: VideoSlotId) => void;
  onOpenDetail: (slotId: VideoSlotId) => void;
  onClearSlot: (slotId: VideoSlotId) => void;
  onLoadSimulation: () => void;
  onResetAll: () => void;
  onOpenMatrix: () => void;
}

export function SelectionView({
  videos,
  ranked,
  objectUrls,
  hasFiles,
  analyzingSlots,
  slotErrors,
  isSimulationMode,
  onUploadFile,
  onAnalyzeSlot,
  onOpenDetail,
  onClearSlot,
  onLoadSimulation,
  onResetAll,
  onOpenMatrix,
}: SelectionViewProps) {
  const [dragOverSlot, setDragOverSlot] = useState<VideoSlotId | null>(null);
  const fileInputs = useRef<Partial<Record<VideoSlotId, HTMLInputElement | null>>>({});

  const rankById = new Map(ranked.map((r) => [r.video.id, r]));
  const evaluated = ranked.filter((r) => r.scoredCount > 0);
  const uploadedCount = videos.filter((v) => v.source !== 'empty' || hasFiles[v.id]).length;
  const batchAverage =
    evaluated.length > 0
      ? evaluated.reduce((acc, r) => acc + r.average, 0) / evaluated.length
      : 0;
  const officialCount = evaluated.filter((r) => {
    const label = r.video.verdictLabel || deriveSelectionStatus(r.average, r.scoredCount);
    return label === 'Seleksi Resmi';
  }).length;

  const handleFilePick = (slotId: VideoSlotId, files: FileList | null) => {
    const file = files?.[0];
    if (file) onUploadFile(slotId, file);
  };

  return (
    <div className="mx-auto max-w-[1360px] px-5 pt-8 pb-16 sm:px-8 sm:pt-12">
      {/* Editorial Hero */}
      <section className="border-b border-[var(--color-line)] pb-8 sm:pb-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <p className="text-xs font-medium tracking-wider text-[var(--color-ink-muted)]">
              Penjurian Film Pendek Vertikal · 14 Kriteria Skala 1–10
            </p>
            <h1 className="mt-3 max-w-3xl text-balance text-[clamp(2rem,4vw,3.35rem)] leading-[1.08] font-semibold tracking-tight text-[var(--color-ink)]">
              Kritik jujur tanpa basa-basi untuk Video A hingga F.
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[var(--color-ink-secondary)]">
              Unggah keenam rekaman vertikal (MP4, MOV, atau WebM, maks. 100 MB per klip) untuk
              penilaian dewan juri objektif langsung dari visual dan audio asli—atau uji rubrik
              menggunakan contoh simulasi terlebih dahulu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:col-span-4 lg:justify-end">
            {isSimulationMode ? (
              <button
                type="button"
                onClick={onResetAll}
                className="shrink-0 whitespace-nowrap border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
              >
                Kosongkan &amp; Unggah Asli
              </button>
            ) : (
              <button
                type="button"
                onClick={onLoadSimulation}
                className="shrink-0 whitespace-nowrap border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
              >
                Coba Contoh Simulasi
              </button>
            )}
            {evaluated.length > 0 && (
              <button
                type="button"
                onClick={onOpenMatrix}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-0 py-2.5 text-sm font-medium text-[var(--color-accent)] transition-opacity hover:opacity-80 sm:px-3"
              >
                <span>Bandingkan Skor</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Simulation disclaimer (quiet inline text, no card/pill clutter) */}
        {isSimulationMode && (
          <p className="mt-5 text-xs font-medium text-[var(--color-accent)]">
            Catatan jujur: Data yang tampil saat ini adalah contoh simulasi ilustratif untuk
            menunjukkan cara kerja rubrik, bukan evaluasi atas video pribadi Anda.
          </p>
        )}
      </section>

      {/* Full-width 4-column summary strip (editorial hairline dividers, tabular figures) */}
      <section
        aria-label="Ringkasan seleksi"
        className="grid grid-cols-2 border-b border-[var(--color-line)] py-6 lg:grid-cols-4"
      >
        <div className="pr-4">
          <div className="text-xs text-[var(--color-ink-muted)]">Karya Terisi</div>
          <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--color-ink)] sm:text-3xl">
            {uploadedCount}
            <span className="text-base font-normal text-[var(--color-ink-muted)]"> / 6</span>
          </div>
        </div>
        <div className="border-l border-[var(--color-line)] px-4 lg:px-6">
          <div className="text-xs text-[var(--color-ink-muted)]">Rata-rata Batch</div>
          <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--color-ink)] sm:text-3xl">
            {batchAverage > 0 ? batchAverage.toFixed(2) : '—'}
            {batchAverage > 0 && (
              <span className="text-base font-normal text-[var(--color-ink-muted)]"> / 10</span>
            )}
          </div>
        </div>
        <div className="mt-4 border-t border-[var(--color-line)] pt-4 pr-4 lg:mt-0 lg:border-t-0 lg:border-l lg:px-6 lg:pt-0">
          <div className="text-xs text-[var(--color-ink-muted)]">Seleksi Resmi (≥8.0)</div>
          <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--color-ink)] sm:text-3xl">
            {officialCount}
            <span className="text-base font-normal text-[var(--color-ink-muted)]"> karya</span>
          </div>
        </div>
        <div className="mt-4 border-t border-l border-[var(--color-line)] pt-4 pl-4 lg:mt-0 lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="text-xs text-[var(--color-ink-muted)]">Parameter Rubrik</div>
          <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--color-ink)] sm:text-3xl">
            {CRITERIA.length}
            <span className="text-base font-normal text-[var(--color-ink-muted)]"> kriteria</span>
          </div>
        </div>
      </section>

      {/* Six Competition Slots Grid (Video A - F) */}
      <section aria-label="Daftar 6 slot video" className="pt-8 sm:pt-10">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
            Ruang Seleksi Video A–F
          </h2>
          <p className="text-xs text-[var(--color-ink-muted)]">
            Seret &amp; lepas file video langsung ke kotak slot, atau klik untuk membuka ruang kritik.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {videos.map((video) => {
            const rankInfo = rankById.get(video.id);
            const scoredCount = countScoredCriteria(video.criteria);
            const avg = rankInfo?.average ?? 0;
            const status =
              video.verdictLabel || deriveSelectionStatus(avg, scoredCount);
            const hasLocalFile = Boolean(hasFiles[video.id]);
            const localUrl = objectUrls[video.id];
            const isAnalyzing = Boolean(analyzingSlots[video.id]);
            const errorMsg = slotErrors[video.id];
            const isDragOver = dragOverSlot === video.id;

            return (
              <article
                key={video.id}
                data-testid={`video-slot-${video.id}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverSlot(video.id);
                }}
                onDragLeave={() => setDragOverSlot((prev) => (prev === video.id ? null : prev))}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverSlot(null);
                  handleFilePick(video.id, e.dataTransfer.files);
                }}
                className={`flex flex-col border bg-[var(--color-surface)] transition-colors ${
                  isDragOver
                    ? 'border-[var(--color-accent)]'
                    : 'border-[var(--color-line)]'
                }`}
              >
                <input
                  ref={(el) => {
                    fileInputs.current[video.id] = el;
                  }}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
                  aria-label={`Unggah file untuk Video ${video.id}`}
                  className="sr-only"
                  onChange={(e) => {
                    handleFilePick(video.id, e.target.files);
                    e.target.value = '';
                  }}
                />

                {/* Top horizontal split inside card: 9:16 cinema thumbnail + crisp summary */}
                <div className="flex flex-1 gap-4 p-4">
                  {/* Calibrated dark vertical frame preview */}
                  <button
                    type="button"
                    onClick={() => onOpenDetail(video.id)}
                    aria-label={`Buka detail Video ${video.id}`}
                    className="group relative flex aspect-[9/16] w-[108px] shrink-0 items-center justify-center overflow-hidden bg-[var(--color-booth)] text-left"
                  >
                    {video.posterUrl ? (
                      <img
                        src={video.posterUrl}
                        alt={`Cuplikan vertikal Video ${video.id}${video.title ? `: ${video.title}` : ''}`}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : localUrl ? (
                      <video
                        src={localUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-2 text-center text-[#9d9d95]">
                        <Film className="h-5 w-5 opacity-70" aria-hidden="true" />
                        <span className="font-mono text-xs">{video.id}</span>
                        <span className="text-[10px] leading-tight">9:16 Kosong</span>
                      </div>
                    )}

                    {/* Bottom measured scrim for score overlay when evaluated */}
                    {scoredCount > 0 && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2.5 pt-6 pb-2 text-white">
                        <div className="font-mono text-lg leading-none font-semibold tabular-nums">
                          {formatScore(avg)}
                        </div>
                        <div className="mt-0.5 text-[10px] text-white/80">
                          {rankInfo && rankInfo.rank > 0 ? `Peringkat #${rankInfo.rank}` : 'Dinilai'}
                        </div>
                      </div>
                    )}

                    {isAnalyzing && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-white">
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                        <span className="text-[10px] font-medium">Menilai...</span>
                      </div>
                    )}
                  </button>

                  {/* Right meta & blunt verdict column */}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-medium text-[var(--color-ink-muted)]">
                        Video {video.id}
                        {status && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span
                              className={
                                status === 'Seleksi Resmi'
                                  ? 'text-[var(--color-ink)]'
                                  : status === 'Tidak Lolos'
                                    ? 'text-[var(--color-accent)]'
                                    : 'text-[var(--color-ink-secondary)]'
                              }
                            >
                              {status}
                            </span>
                          </>
                        )}
                      </div>
                      {(video.source !== 'empty' || hasLocalFile) && (
                        <button
                          type="button"
                          onClick={() => onClearSlot(video.id)}
                          aria-label={`Kosongkan Video ${video.id}`}
                          className="shrink-0 p-1 text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-accent)]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <h3 className="mt-1.5 truncate text-lg leading-snug font-semibold text-[var(--color-ink)]">
                      {video.title || `Slot Video ${video.id}`}
                    </h3>

                    <p className="mt-0.5 truncate text-xs text-[var(--color-ink-muted)]">
                      {video.creator || (hasLocalFile ? video.fileName : 'Belum ada file diunggah')}
                    </p>

                    {/* Quiet unboxed technical metadata */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                      <span>{formatDuration(video.durationSec)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{video.aspectLabel}</span>
                      {video.fileSizeBytes ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatFileSize(video.fileSizeBytes)}</span>
                        </>
                      ) : null}
                    </div>

                    <p className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-[var(--color-ink-secondary)]">
                      {video.headlineCritique
                        ? video.headlineCritique
                        : hasLocalFile
                          ? 'File video siap dianalisis dewan juri AI atau dinilai manual pada 14 kriteria.'
                          : 'Belum dinilai. Unggah klip vertikal atau isi skor manual.'}
                    </p>

                    <div className="mt-auto pt-3 font-mono text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                      {scoredCount > 0 ? (
                        <span>
                          {scoredCount}/14 kriteria
                          {video.source === 'simulation'
                            ? ' · Simulasi'
                            : video.source === 'gemini'
                              ? ' · Juri AI'
                              : ' · Manual'}
                        </span>
                      ) : (
                        <span>0/14 kriteria</span>
                      )}
                    </div>
                  </div>
                </div>

                {errorMsg && (
                  <p
                    role="alert"
                    className="border-t border-[var(--color-accent)]/25 bg-[var(--color-accent-soft)] px-4 py-2 text-xs text-[var(--color-accent)]"
                  >
                    {errorMsg}
                  </p>
                )}

                {/* Action strip */}
                <div className="flex items-center justify-between gap-2 border-t border-[var(--color-line)] px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputs.current[video.id]?.click()}
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[var(--color-ink-secondary)] transition-colors hover:text-[var(--color-ink)]"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{hasLocalFile ? 'Ganti File' : 'Unggah'}</span>
                  </button>

                  <div className="flex items-center gap-3">
                    {hasLocalFile && (
                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => onAnalyzeSlot(video.id)}
                        className="shrink-0 whitespace-nowrap text-xs font-semibold text-[var(--color-accent)] transition-opacity hover:opacity-80 disabled:opacity-50"
                      >
                        {isAnalyzing ? 'Menganalisis...' : 'Analisis AI'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenDetail(video.id)}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[var(--color-ink)] transition-opacity hover:opacity-70"
                    >
                      <span>{scoredCount > 0 ? 'Buka Kritik' : 'Nilai Manual'}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
