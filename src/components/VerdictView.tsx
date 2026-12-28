import { useState } from 'react';
import { Copy, Download, Loader2, Printer } from 'lucide-react';
import type { RankedVideo, VideoEvaluation, VideoSlotId } from '../types';
import {
  computeCategoryWinners,
  deriveSelectionStatus,
  generateCsvReport,
  generateMarkdownReport,
} from '../utils/rubric';

interface VerdictViewProps {
  videos: VideoEvaluation[];
  ranked: RankedVideo[];
  synthesisText: string;
  isSynthesizing: boolean;
  synthesisError: string | null;
  onGenerateSynthesis: () => void;
  onOpenDetail: (slotId: VideoSlotId) => void;
  onLoadSimulation: () => void;
}

function downloadBlob(content: string, fileName: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function VerdictView({
  videos,
  ranked,
  synthesisText,
  isSynthesizing,
  synthesisError,
  onGenerateSynthesis,
  onOpenDetail,
  onLoadSimulation,
}: VerdictViewProps) {
  const [copied, setCopied] = useState(false);

  const evaluated = ranked.filter((r) => r.scoredCount > 0);
  const winners = computeCategoryWinners(videos);
  const batchAvg =
    evaluated.length > 0
      ? evaluated.reduce((s, r) => s + r.average, 0) / evaluated.length
      : 0;

  const handleCopyMarkdown = async () => {
    const md = generateMarkdownReport(videos);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      downloadBlob(md, 'putusan-layar-juri.md', 'text/markdown;charset=utf-8');
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-5 pt-8 pb-20 sm:px-8 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[var(--color-line)] pb-6">
        <div>
          <p className="text-xs font-medium tracking-wider text-[var(--color-ink-muted)]">
            Musyawarah &amp; Keputusan Akhir Dewan Juri
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-4xl">
            Putusan Akhir Festival
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-secondary)]">
            Klasemen objektif berdasarkan rata-rata seluruh kriteria yang telah diisi, penghargaan
            tiap divisi, serta ekspor berita acara penjurian.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copied ? 'Tersalin' : 'Salin Markdown'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadBlob(
                generateCsvReport(videos),
                'layar-juri-skor.csv',
                'text/csv;charset=utf-8',
              )
            }
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unduh CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-muted)]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {evaluated.length === 0 ? (
        <div className="my-10 flex flex-wrap items-center justify-between gap-4 border border-[var(--color-line)] bg-[var(--color-surface)] p-6">
          <div>
            <h2 className="text-lg font-semibold text-[var(--color-ink)]">
              Putusan akhir belum tersedia
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-secondary)]">
              Nilai minimal satu karya untuk membentuk klasemen dan penghargaan kategori.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadSimulation}
            className="shrink-0 whitespace-nowrap bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
          >
            Coba Contoh Simulasi
          </button>
        </div>
      ) : (
        <>
          {/* Final Leaderboard */}
          <section className="mt-8">
            <h2 className="text-xl font-semibold tracking-tight text-[var(--color-ink)]">
              Klasemen Akhir
            </h2>
            <div className="mt-4 overflow-x-auto border border-[var(--color-line)] bg-[var(--color-surface)]">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-ink)] bg-[var(--color-canvas)] text-xs font-semibold text-[var(--color-ink-secondary)]">
                    <th className="w-16 px-4 py-3 text-left">Peringkat</th>
                    <th className="px-4 py-3 text-left">Karya</th>
                    <th className="px-4 py-3 text-left">Keputusan</th>
                    <th className="px-4 py-3 text-right">Rata-rata</th>
                    <th className="px-4 py-3 text-right">Selisih Batch</th>
                    <th className="px-4 py-3 text-right">Total (140)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-line)]">
                  {ranked.map((r) => {
                    const status =
                      r.video.verdictLabel ||
                      deriveSelectionStatus(r.average, r.scoredCount);
                    const delta = r.scoredCount > 0 ? r.average - batchAvg : 0;
                    return (
                      <tr key={r.video.id} className="hover:bg-[var(--color-canvas)]/70">
                        <td className="px-4 py-3.5 font-mono text-sm font-semibold tabular-nums text-[var(--color-ink)]">
                          {r.rank > 0 ? `#${r.rank}` : '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(r.video.id)}
                            className="text-left hover:text-[var(--color-accent)]"
                          >
                            <div className="font-semibold text-[var(--color-ink)]">
                              Video {r.video.id}: {r.video.title || 'Tanpa Judul'}
                            </div>
                            {r.video.headlineCritique && (
                              <div className="mt-0.5 line-clamp-1 max-w-md text-xs text-[var(--color-ink-muted)]">
                                {r.video.headlineCritique}
                              </div>
                            )}
                          </button>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-xs font-medium ${
                            status === 'Tidak Lolos'
                              ? 'text-[var(--color-accent)]'
                              : status === 'Seleksi Resmi'
                                ? 'text-[var(--color-ink)]'
                                : 'text-[var(--color-ink-secondary)]'
                          }`}
                        >
                          {status || 'Belum Dinilai'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-base font-semibold tabular-nums text-[var(--color-ink)]">
                          {r.scoredCount > 0 ? r.average.toFixed(2) : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[var(--color-ink-secondary)]">
                          {r.scoredCount > 0
                            ? `${delta > 0 ? '+' : ''}${delta.toFixed(2)}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-sm tabular-nums text-[var(--color-ink-secondary)]">
                          {r.scoredCount > 0 ? r.total.toFixed(1) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4 Division Honors */}
          {winners.length > 0 && (
            <section className="mt-10 border-t border-[var(--color-line)] pt-8">
              <h2 className="text-xl font-semibold tracking-tight text-[var(--color-ink)]">
                Unggulan Per Divisi
              </h2>
              <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {winners.map((w) => (
                  <button
                    key={w.division.id}
                    type="button"
                    onClick={() => onOpenDetail(w.videoId)}
                    className="border-t border-[var(--color-ink)] pt-4 text-left transition-opacity hover:opacity-75"
                  >
                    <div className="text-xs text-[var(--color-ink-muted)]">
                      {w.division.index}. {w.division.label}
                    </div>
                    <div className="font-display mt-2 text-lg font-semibold text-[var(--color-ink)]">
                      Video {w.videoId}: {w.title}
                    </div>
                    <div className="mt-1 font-mono text-sm tabular-nums text-[var(--color-accent)]">
                      {w.score.toFixed(2)} / 10
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Jury Synthesis Deliberation */}
          <section className="mt-12 border-t border-[var(--color-line)] pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-[var(--color-ink)]">
                  Catatan Musyawarah Dewan Juri
                </h2>
                <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                  Sintesis perbandingan naratif lintas seluruh video yang telah dinilai.
                </p>
              </div>
              <button
                type="button"
                disabled={isSynthesizing}
                onClick={onGenerateSynthesis}
                className="no-print inline-flex shrink-0 items-center gap-2 whitespace-nowrap bg-[var(--color-ink)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {isSynthesizing && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>{isSynthesizing ? 'Menyusun Sintesis...' : 'Susun Sintesis Juri AI'}</span>
              </button>
            </div>

            {synthesisError && (
              <p
                role="alert"
                className="mt-4 border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)] px-4 py-3 text-xs text-[var(--color-accent)]"
              >
                {synthesisError}
              </p>
            )}

            {synthesisText ? (
              <div className="mt-6 max-w-[70ch] space-y-4 text-[15px] leading-[1.75] text-[var(--color-ink-secondary)]">
                {synthesisText
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
              </div>
            ) : (
              <p className="mt-5 max-w-[68ch] text-sm leading-relaxed text-[var(--color-ink-muted)]">
                Tekan tombol &ldquo;Susun Sintesis Juri AI&rdquo; untuk menghasilkan rangkuman
                musyawarah akhir yang membandingkan kekuatan pemenang, cacat terberat, dan pola
                kelemahan bersama dari batch ini.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
