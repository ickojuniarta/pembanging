import { useRef } from 'react';
import { ArrowLeft, ArrowRight, Film, Loader2, Upload } from 'lucide-react';
import type {
  CriterionId,
  RankedVideo,
  SelectionStatus,
  VideoEvaluation,
  VideoSlotId,
} from '../types';
import {
  CRITERIA,
  DIVISIONS,
  SLOT_IDS,
  computeBatchCriterionAverages,
  computeDivisionAverage,
  countScoredCriteria,
  deriveSelectionStatus,
  formatDuration,
  formatFileSize,
  formatScore,
  getScoreBandLabel,
} from '../utils/rubric';
import { RadarChart } from './RadarChart';

interface CritiqueDetailViewProps {
  videos: VideoEvaluation[];
  ranked: RankedVideo[];
  activeSlotId: VideoSlotId;
  objectUrl: string | null;
  hasFile: boolean;
  isAnalyzing: boolean;
  errorMsg: string | null;
  onSelectSlot: (slotId: VideoSlotId) => void;
  onUploadFile: (slotId: VideoSlotId, file: File) => void;
  onAnalyzeSlot: (slotId: VideoSlotId) => void;
  onUpdateField: <K extends keyof VideoEvaluation>(
    slotId: VideoSlotId,
    field: K,
    value: VideoEvaluation[K],
  ) => void;
  onUpdateCriterion: (
    slotId: VideoSlotId,
    criterionId: CriterionId,
    patch: { score?: number; note?: string },
  ) => void;
  onBackToSelection: () => void;
}

const VERDICT_OPTIONS: SelectionStatus[] = [
  'Seleksi Resmi',
  'Pujian Khusus',
  'Catatan Revisi',
  'Tidak Lolos',
];

function parseTimecodeToSeconds(tc: string): number | null {
  const match = tc.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function CritiqueDetailView({
  videos,
  ranked,
  activeSlotId,
  objectUrl,
  hasFile,
  isAnalyzing,
  errorMsg,
  onSelectSlot,
  onUploadFile,
  onAnalyzeSlot,
  onUpdateField,
  onUpdateCriterion,
  onBackToSelection,
}: CritiqueDetailViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const video = videos.find((v) => v.id === activeSlotId) ?? videos[0];
  const rankInfo = ranked.find((r) => r.video.id === video.id);
  const scoredCount = countScoredCriteria(video.criteria);
  const average = rankInfo?.average ?? 0;
  const total = rankInfo?.total ?? 0;
  const effectiveStatus =
    video.verdictLabel || deriveSelectionStatus(average, scoredCount);

  const batchAvgScores = computeBatchCriterionAverages(videos);
  const activeScores = Object.fromEntries(
    CRITERIA.map((c) => [c.id, video.criteria[c.id]?.score ?? 0]),
  ) as Record<CriterionId, number>;

  const slotIndex = SLOT_IDS.indexOf(video.id);
  const prevSlot = slotIndex > 0 ? SLOT_IDS[slotIndex - 1] : null;
  const nextSlot = slotIndex < SLOT_IDS.length - 1 ? SLOT_IDS[slotIndex + 1] : null;

  const handleJumpTimecode = (tc: string) => {
    const secs = parseTimecodeToSeconds(tc);
    if (secs !== null && videoRef.current) {
      videoRef.current.currentTime = secs;
      videoRef.current.play().catch(() => {});
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-5 pt-6 pb-20 sm:px-8 sm:pt-8">
      {/* Top slot selector strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToSelection}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali</span>
          </button>

          <div
            role="tablist"
            aria-label="Pilih slot video"
            className="flex flex-wrap items-center gap-1"
          >
            {SLOT_IDS.map((id) => {
              const isActive = id === video.id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectSlot(id)}
                  className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  Video {id}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-[var(--color-ink-muted)]">
          <button
            type="button"
            disabled={!prevSlot}
            onClick={() => prevSlot && onSelectSlot(prevSlot)}
            className="inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-35"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sebelumnya</span>
          </button>
          <button
            type="button"
            disabled={!nextSlot}
            onClick={() => nextSlot && onSelectSlot(nextSlot)}
            className="inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-35"
          >
            <span>Berikutnya</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main asymmetric two-column layout */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left: Calibrated dark 9:16 viewing booth & metadata */}
        <aside className="lg:sticky lg:top-24 lg:col-span-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
            aria-label={`Unggah atau ganti video untuk Video ${video.id}`}
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadFile(video.id, f);
              e.target.value = '';
            }}
          />

          <div className="bg-[var(--color-booth)] p-4">
            <div
              className={`relative mx-auto flex w-full items-center justify-center overflow-hidden bg-black ${
                !objectUrl && !video.posterUrl ? 'aspect-[9/16] max-w-[300px]' : 'max-h-[70vh]'
              }`}
            >
              {objectUrl ? (
                <video
                  ref={videoRef}
                  src={objectUrl}
                  controls
                  playsInline
                  className="block max-h-[70vh] w-auto max-w-full object-contain"
                />
              ) : video.posterUrl ? (
                <img
                  src={video.posterUrl}
                  alt={`Cuplikan vertikal Video ${video.id}`}
                  referrerPolicy="no-referrer"
                  className="block max-h-[70vh] w-auto max-w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-[#9d9d95]">
                  <Film className="h-7 w-7 opacity-60" aria-hidden="true" />
                  <p className="text-xs leading-relaxed">
                    Belum ada file video di slot {video.id}. Unggah MP4, MOV, atau WebM vertikal (maks. 100 MB).
                  </p>
                </div>
              )}

              {isAnalyzing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 px-4 text-center text-white">
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                  <p className="text-xs leading-relaxed">
                    Mengunggah &amp; menilai visual serta audio secara menyeluruh. Video besar bisa memerlukan waktu 30–90 detik...
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 text-[11px] font-mono text-[#c5c5bd] tabular-nums">
              <span>{formatDuration(video.durationSec)}</span>
              <span>{video.aspectLabel}</span>
              <span>
                {video.width && video.height ? `${video.width}×${video.height}` : formatFileSize(video.fileSizeBytes)}
              </span>
            </div>
            {!objectUrl && video.source === 'simulation' && (
              <p className="mt-2.5 border-t border-white/10 pt-2 text-center text-[11px] text-[#a7a79f]">
                Frame referensi ilustratif · Unggah video asli untuk memutar
              </p>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-2">
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => onAnalyzeSlot(video.id)}
              className="w-full bg-[var(--color-accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
            >
              {isAnalyzing ? 'Menganalisis Video...' : 'Analisis dengan Juri AI'}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex w-full items-center justify-center gap-2 border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{hasFile ? 'Ganti File Video' : 'Unggah File Video'}</span>
            </button>
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="mt-3 border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)] px-3 py-2 text-xs leading-relaxed text-[var(--color-accent)]"
            >
              {errorMsg}
            </p>
          )}

          {/* Metadata form */}
          <div className="mt-6 space-y-3 border-t border-[var(--color-line)] pt-5">
            <h2 className="text-xs font-semibold tracking-wider text-[var(--color-ink-muted)]">
              Identitas Karya
            </h2>
            <div>
              <label
                htmlFor="meta-title"
                className="block text-xs font-medium text-[var(--color-ink-secondary)]"
              >
                Judul Video
              </label>
              <input
                id="meta-title"
                type="text"
                value={video.title}
                onChange={(e) => onUpdateField(video.id, 'title', e.target.value)}
                placeholder={`Contoh: Karya Pendek ${video.id}`}
                className="mt-1 w-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
              />
            </div>
            <div>
              <label
                htmlFor="meta-creator"
                className="block text-xs font-medium text-[var(--color-ink-secondary)]"
              >
                Sutradara / Kreator
              </label>
              <input
                id="meta-creator"
                type="text"
                value={video.creator}
                onChange={(e) => onUpdateField(video.id, 'creator', e.target.value)}
                placeholder="Nama pembuat"
                className="mt-1 w-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
              />
            </div>
            <div>
              <label
                htmlFor="meta-target"
                className="block text-xs font-medium text-[var(--color-ink-secondary)]"
              >
                Target Audiens
              </label>
              <input
                id="meta-target"
                type="text"
                value={video.targetAudience}
                onChange={(e) => onUpdateField(video.id, 'targetAudience', e.target.value)}
                placeholder="Mis: penonton muda urban 18–30"
                className="mt-1 w-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
              />
            </div>
            <div>
              <label
                htmlFor="meta-context"
                className="block text-xs font-medium text-[var(--color-ink-secondary)]"
              >
                Catatan Produksi untuk Juri
              </label>
              <textarea
                id="meta-context"
                rows={3}
                value={video.contextNotes}
                onChange={(e) => onUpdateField(video.id, 'contextNotes', e.target.value)}
                placeholder="Opsional: konteks kamera, cahaya, atau kendala produksi."
                className="mt-1 w-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
              />
            </div>
            <div>
              <label
                htmlFor="meta-verdict"
                className="block text-xs font-medium text-[var(--color-ink-secondary)]"
              >
                Keputusan Seleksi
              </label>
              <select
                id="meta-verdict"
                value={effectiveStatus ?? ''}
                onChange={(e) =>
                  onUpdateField(
                    video.id,
                    'verdictLabel',
                    (e.target.value || null) as SelectionStatus | null,
                  )
                }
                className="mt-1 w-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)]"
              >
                <option value="">Otomatis berdasarkan rata-rata</option>
                {VERDICT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </aside>

        {/* Right: Editorial Verdict + 14-point Rubric + Radar Chart */}
        <div className="min-w-0 lg:col-span-8">
          {/* Verdict headline header */}
          <section className="border-b border-[var(--color-line)] pb-7">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[var(--color-ink-muted)]">
                  Video {video.id}
                  {effectiveStatus && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          effectiveStatus === 'Tidak Lolos'
                            ? 'text-[var(--color-accent)]'
                            : 'text-[var(--color-ink)]'
                        }
                      >
                        {effectiveStatus}
                      </span>
                    </>
                  )}
                  {video.source === 'simulation' && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="text-[var(--color-accent)]">Contoh Simulasi</span>
                    </>
                  )}
                </div>
                <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-4xl">
                  {video.title || `Slot Video ${video.id}`}
                </h1>
                {video.creator && (
                  <p className="mt-1 text-sm text-[var(--color-ink-secondary)]">
                    Karya {video.creator}
                  </p>
                )}
              </div>

              <div className="text-left sm:text-right">
                <div className="font-mono text-4xl leading-none font-semibold tabular-nums text-[var(--color-ink)]">
                  {scoredCount > 0 ? average.toFixed(2) : '—'}
                  <span className="ml-2 text-base font-normal text-[var(--color-ink-muted)]">
                    / 10
                  </span>
                </div>
                <div className="mt-1.5 font-mono text-xs tabular-nums text-[var(--color-ink-muted)]">
                  Total {total.toFixed(1)} / 140 ·{' '}
                  {rankInfo && rankInfo.rank > 0 ? `Peringkat #${rankInfo.rank}` : 'Belum berperingkat'}
                </div>
              </div>
            </div>

            {/* Pull quote headline critique (subtle hairline top/bottom, NO left border!) */}
            {video.headlineCritique ? (
              <blockquote className="font-display mt-6 border-y border-[var(--color-line)] py-5 text-xl leading-snug italic text-[var(--color-ink)] sm:text-2xl">
                &ldquo;{video.headlineCritique}&rdquo;
              </blockquote>
            ) : (
              <p className="mt-5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                Belum ada catatan utama dewan juri. Unggah video dan jalankan analisis AI, atau
                geser skor 1–10 di bawah untuk menyusun evaluasi manual.
              </p>
            )}

            {video.summaryCritique && (
              <p className="mt-5 max-w-[68ch] text-[15px] leading-[1.7] text-[var(--color-ink-secondary)]">
                {video.summaryCritique}
              </p>
            )}

            {/* 3-column Strengths / Flaws / Fixes */}
            {(video.strengths.length > 0 ||
              video.flaws.length > 0 ||
              video.actionableFixes.length > 0) && (
              <div className="mt-7 grid grid-cols-1 gap-6 border-t border-[var(--color-line)] pt-6 md:grid-cols-3">
                <div>
                  <h2 className="text-xs font-semibold tracking-wider text-[var(--color-ink)]">
                    Kekuatan Nyata
                  </h2>
                  <ul className="mt-2.5 space-y-2 text-[13px] leading-relaxed text-[var(--color-ink-secondary)]">
                    {video.strengths.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h2 className="text-xs font-semibold tracking-wider text-[var(--color-accent)]">
                    Kelemahan Utama
                  </h2>
                  <ul className="mt-2.5 space-y-2 text-[13px] leading-relaxed text-[var(--color-ink-secondary)]">
                    {video.flaws.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h2 className="text-xs font-semibold tracking-wider text-[var(--color-ink)]">
                    Revisi Prioritas
                  </h2>
                  <ul className="mt-2.5 space-y-2 text-[13px] leading-relaxed text-[var(--color-ink-secondary)]">
                    {video.actionableFixes.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Timestamp notes */}
            {video.timestampNotes.length > 0 && (
              <div className="mt-7 border-t border-[var(--color-line)] pt-6">
                <h2 className="text-xs font-semibold tracking-wider text-[var(--color-ink-muted)]">
                  Catatan Stempel Waktu
                </h2>
                <div className="mt-3 divide-y divide-[var(--color-line)]">
                  {video.timestampNotes.map((note, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2.5 text-sm"
                    >
                      <button
                        type="button"
                        onClick={() => handleJumpTimecode(note.timecode)}
                        className="shrink-0 font-mono text-xs font-medium tabular-nums text-[var(--color-ink)] underline-offset-4 hover:underline"
                      >
                        {note.timecode}
                      </button>
                      <span
                        className={`shrink-0 text-xs font-medium ${
                          note.type === 'flaw'
                            ? 'text-[var(--color-accent)]'
                            : note.type === 'strength'
                              ? 'text-[var(--color-ink)]'
                              : 'text-[var(--color-ink-muted)]'
                        }`}
                      >
                        {note.type === 'flaw'
                          ? 'Cacat'
                          : note.type === 'strength'
                            ? 'Kuat'
                            : 'Catatan'}
                      </span>
                      <span className="min-w-0 flex-1 text-[13px] text-[var(--color-ink-secondary)]">
                        {note.observation}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Radar Chart vs Batch Average */}
          <section className="border-b border-[var(--color-line)] py-8">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-semibold tracking-tight text-[var(--color-ink)]">
                Profil 14 Kriteria vs Rata-rata Batch
              </h2>
              <span className="text-xs text-[var(--color-ink-muted)]">
                Skala 1–10 · Diperbarui langsung saat skor diubah
              </span>
            </div>
            <RadarChart
              series={[
                {
                  label: video.title || `Video ${video.id}`,
                  color: '#9e1b1b',
                  scores: activeScores,
                },
                {
                  label: 'Rata-rata Batch',
                  color: '#52524c',
                  scores: batchAvgScores,
                  dashed: true,
                },
              ]}
            />
          </section>

          {/* Editable 14-Criterion Rubric */}
          <section className="pt-8">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
                Rubrik Penilaian 14 Kriteria
              </h2>
              <span className="text-xs text-[var(--color-ink-muted)]">
                Geser untuk kalibrasi nilai juri (0 = belum dinilai)
              </span>
            </div>

            <div className="space-y-10">
              {DIVISIONS.map((div) => {
                const items = CRITERIA.filter((c) => c.division === div.id);
                const divAvg = computeDivisionAverage(video.criteria, div.id);
                return (
                  <div key={div.id}>
                    <div className="flex items-baseline justify-between border-b border-[var(--color-ink)] pb-2">
                      <h3 className="text-lg font-semibold text-[var(--color-ink)]">
                        {div.index}. {div.label}
                      </h3>
                      <span className="font-mono text-sm font-medium tabular-nums text-[var(--color-ink)]">
                        {divAvg > 0 ? `${divAvg.toFixed(2)} / 10` : '—'}
                      </span>
                    </div>

                    <div className="divide-y divide-[var(--color-line)]">
                      {items.map((criterion) => {
                        const entry = video.criteria[criterion.id] ?? { score: 0, note: '' };
                        const band = getScoreBandLabel(entry.score);
                        return (
                          <div key={criterion.id} className="py-5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <div className="min-w-0">
                                <label
                                  htmlFor={`score-${video.id}-${criterion.id}`}
                                  className="text-[15px] font-semibold text-[var(--color-ink)]"
                                >
                                  {criterion.label}
                                </label>
                                <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                                  {criterion.description}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-baseline gap-2.5">
                                <span
                                  className={`text-xs font-medium ${
                                    entry.score >= 8
                                      ? 'text-[var(--color-ink)]'
                                      : entry.score > 0 && entry.score < 5.5
                                        ? 'text-[var(--color-accent)]'
                                        : 'text-[var(--color-ink-muted)]'
                                  }`}
                                >
                                  {band}
                                </span>
                                <span className="w-12 text-right font-mono text-lg font-semibold tabular-nums text-[var(--color-ink)]">
                                  {entry.score > 0 ? formatScore(entry.score) : '—'}
                                </span>
                              </div>
                            </div>

                            <div className="mt-3 flex items-center gap-4">
                              <input
                                id={`score-${video.id}-${criterion.id}`}
                                type="range"
                                min={0}
                                max={10}
                                step={1}
                                value={entry.score}
                                onChange={(e) =>
                                  onUpdateCriterion(video.id, criterion.id, {
                                    score: Number(e.target.value),
                                  })
                                }
                                className="h-1.5 flex-1 cursor-pointer appearance-none bg-[var(--color-line)] accent-[var(--color-accent)]"
                              />
                              <span className="w-10 text-right font-mono text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                                0–10
                              </span>
                            </div>

                            <input
                              type="text"
                              aria-label={`Catatan untuk ${criterion.label}`}
                              value={entry.note}
                              onChange={(e) =>
                                onUpdateCriterion(video.id, criterion.id, {
                                  note: e.target.value,
                                })
                              }
                              placeholder={`Catatan juri untuk ${criterion.label.toLowerCase()}...`}
                              className="mt-2.5 w-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
