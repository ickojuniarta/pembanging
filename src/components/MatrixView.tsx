import { useState } from 'react';
import type { CriterionId, DivisionId, RankedVideo, VideoEvaluation, VideoSlotId } from '../types';
import {
  CRITERIA,
  DIVISIONS,
  SLOT_IDS,
  countScoredCriteria,
  formatScore,
} from '../utils/rubric';
import { RadarChart } from './RadarChart';

interface MatrixViewProps {
  videos: VideoEvaluation[];
  ranked: RankedVideo[];
  onOpenDetail: (slotId: VideoSlotId) => void;
  onLoadSimulation: () => void;
}

function getScoreCellStyle(score: number, isRowMax: boolean): string {
  if (score <= 0) return 'text-[var(--color-ink-muted)]';
  if (score >= 8.5) return isRowMax ? 'bg-[#1f1f1d] text-white font-semibold' : 'bg-[#31312e] text-white';
  if (score >= 7.5) return isRowMax ? 'bg-[#e6e6e0] text-[var(--color-ink)] font-semibold' : 'bg-[#eeeeea] text-[var(--color-ink)]';
  if (score >= 6) return 'bg-[#f7f7f4] text-[var(--color-ink)]';
  if (score >= 4.5) return 'bg-[#faf1f1] text-[#7a1616]';
  return 'bg-[#f2dada] text-[#7a1616] font-semibold';
}

export function MatrixView({
  videos,
  ranked,
  onOpenDetail,
  onLoadSimulation,
}: MatrixViewProps) {
  const [divisionFilter, setDivisionFilter] = useState<DivisionId | 'all'>('all');
  const [compareA, setCompareA] = useState<VideoSlotId>('A');
  const [compareB, setCompareB] = useState<VideoSlotId>('B');

  const evaluatedCount = ranked.filter((r) => r.scoredCount > 0).length;
  const visibleCriteria =
    divisionFilter === 'all'
      ? CRITERIA
      : CRITERIA.filter((c) => c.division === divisionFilter);

  const videoMap = new Map(videos.map((v) => [v.id, v]));
  const rankMap = new Map(ranked.map((r) => [r.video.id, r]));

  const slotA = videoMap.get(compareA) ?? videos[0];
  const slotB = videoMap.get(compareB) ?? videos[1];

  const scoresOf = (v: VideoEvaluation) =>
    Object.fromEntries(
      CRITERIA.map((c) => [c.id, v.criteria[c.id]?.score ?? 0]),
    ) as Record<CriterionId, number>;

  return (
    <div className="mx-auto max-w-[1360px] px-5 pt-8 pb-20 sm:px-8 sm:pt-12">
      <div className="border-b border-[var(--color-line)] pb-6">
        <p className="text-xs font-medium tracking-wider text-[var(--color-ink-muted)]">
          Perbandingan Lintas Karya · Skala 1–10
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-4xl">
          Matriks 14 Kriteria × 6 Video
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-ink-secondary)]">
          Bandingkan kelemahan teknis, kekuatan naratif, dan kesesuaian format vertikal secara
          berdampingan. Klik nama kolom untuk membuka kritik detail masing-masing karya.
        </p>
      </div>

      {evaluatedCount === 0 && (
        <div className="my-8 flex flex-wrap items-center justify-between gap-4 border border-[var(--color-line)] bg-[var(--color-surface)] p-6">
          <div>
            <h2 className="text-lg font-semibold text-[var(--color-ink)]">
              Belum ada video yang dinilai
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-secondary)]">
              Unggah dan nilai Video A–F terlebih dahulu, atau muat contoh simulasi untuk melihat
              matriks terisi.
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
      )}

      {/* Division Filter Segmented Control */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter divisi kriteria"
          className="inline-flex flex-wrap items-center gap-1 bg-[var(--color-surface-muted)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={divisionFilter === 'all'}
            onClick={() => setDivisionFilter('all')}
            className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-medium transition-colors ${
              divisionFilter === 'all'
                ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-xs'
                : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
            }`}
          >
            Semua (14)
          </button>
          {DIVISIONS.map((d) => {
            const active = divisionFilter === d.id;
            return (
              <button
                key={d.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setDivisionFilter(d.id)}
                className={`shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-xs'
                    : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
                }`}
              >
                {d.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-[var(--color-ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-2.5 w-2.5 bg-[#1f1f1d]" />
            <span>≥8.5 Unggul</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-2.5 w-2.5 border border-[var(--color-line-strong)] bg-[#e6e6e0]" />
            <span>7.5–8.4 Kuat</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-2.5 w-2.5 border border-[#e3bcbc] bg-[#f2dada]" />
            <span>≤5.5 Lemah</span>
          </span>
        </div>
      </div>

      {/* Heatmap Matrix Table */}
      <div className="mt-4 overflow-x-auto border border-[var(--color-line)] bg-[var(--color-surface)]">
        <table className="w-full min-w-[740px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--color-ink)] bg-[var(--color-canvas)]">
              <th className="w-[260px] px-4 py-3 text-left text-xs font-semibold text-[var(--color-ink-secondary)]">
                Kriteria Penilaian
              </th>
              {SLOT_IDS.map((id) => {
                const v = videoMap.get(id)!;
                const r = rankMap.get(id);
                return (
                  <th key={id} className="px-2 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(id)}
                      className="group inline-flex flex-col items-center gap-0.5 text-center"
                    >
                      <span className="font-display text-sm font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-accent)]">
                        Video {id}
                      </span>
                      <span className="max-w-[125px] truncate text-[11px] font-normal text-[var(--color-ink-muted)]">
                        {v.title || 'Kosong'}
                      </span>
                      {r && r.rank > 0 && (
                        <span className="font-mono text-[10px] font-medium tabular-nums text-[var(--color-ink-secondary)]">
                          #{r.rank}
                        </span>
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-line)]">
            {visibleCriteria.map((criterion) => {
              const rowScores = SLOT_IDS.map(
                (id) => videoMap.get(id)?.criteria[criterion.id]?.score ?? 0,
              );
              const maxScore = Math.max(...rowScores, 0);
              return (
                <tr key={criterion.id}>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-[var(--color-ink)]">{criterion.label}</div>
                    <div className="text-[11px] text-[var(--color-ink-muted)]">
                      {DIVISIONS.find((d) => d.id === criterion.division)?.shortLabel}
                    </div>
                  </td>
                  {SLOT_IDS.map((id) => {
                    const score = videoMap.get(id)?.criteria[criterion.id]?.score ?? 0;
                    const isRowMax = maxScore > 0 && score === maxScore;
                    return (
                      <td
                        key={`${criterion.id}-${id}`}
                        className={`border-l border-[var(--color-line)] px-2 py-2.5 text-center font-mono text-sm tabular-nums ${getScoreCellStyle(score, isRowMax)}`}
                      >
                        {score > 0 ? formatScore(score) : '—'}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[var(--color-ink)] bg-[var(--color-canvas)]">
              <td className="px-4 py-3 text-xs font-semibold text-[var(--color-ink)]">
                Rata-rata Keseluruhan
              </td>
              {SLOT_IDS.map((id) => {
                const v = videoMap.get(id)!;
                const r = rankMap.get(id);
                const scored = countScoredCriteria(v.criteria);
                return (
                  <td
                    key={`avg-${id}`}
                    className="border-l border-[var(--color-line)] px-2 py-3 text-center font-mono text-sm font-semibold tabular-nums text-[var(--color-ink)]"
                  >
                    {scored > 0 && r ? r.average.toFixed(2) : '—'}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Head-to-Head Dual Radar Overlay */}
      <section className="mt-12 border-t border-[var(--color-line)] pt-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
              Adu Langsung Dua Karya
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
              Pilih dua slot video untuk melihat irisan kekuatan dan kesenjangan di ke-14 kriteria.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="compare-slot-a"
                  className="block text-xs font-medium text-[var(--color-ink-secondary)]"
                >
                  Karya Pertama (Merah)
                </label>
                <select
                  id="compare-slot-a"
                  value={compareA}
                  onChange={(e) => setCompareA(e.target.value as VideoSlotId)}
                  className="mt-1 w-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)]"
                >
                  {SLOT_IDS.map((id) => (
                    <option key={id} value={id}>
                      Video {id} {videoMap.get(id)?.title ? `— ${videoMap.get(id)?.title}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="compare-slot-b"
                  className="block text-xs font-medium text-[var(--color-ink-secondary)]"
                >
                  Karya Kedua (Abu Gelap)
                </label>
                <select
                  id="compare-slot-b"
                  value={compareB}
                  onChange={(e) => setCompareB(e.target.value as VideoSlotId)}
                  className="mt-1 w-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)]"
                >
                  {SLOT_IDS.map((id) => (
                    <option key={id} value={id}>
                      Video {id} {videoMap.get(id)?.title ? `— ${videoMap.get(id)?.title}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Division head-to-head delta bars */}
            <div className="mt-7 divide-y divide-[var(--color-line)] border-t border-[var(--color-line)]">
              {DIVISIONS.map((div) => {
                const aScore = rankMap.get(compareA)?.divisionAverages[div.id] ?? 0;
                const bScore = rankMap.get(compareB)?.divisionAverages[div.id] ?? 0;
                const diff = aScore - bScore;
                return (
                  <div key={div.id} className="flex items-center justify-between py-3 text-sm">
                    <span className="font-medium text-[var(--color-ink)]">{div.shortLabel}</span>
                    <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                      <span className="text-[var(--color-accent)]">
                        {aScore > 0 ? aScore.toFixed(1) : '—'}
                      </span>
                      <span className="text-[var(--color-ink-muted)]">vs</span>
                      <span className="text-[var(--color-ink)]">
                        {bScore > 0 ? bScore.toFixed(1) : '—'}
                      </span>
                      <span className="w-12 text-right text-[var(--color-ink-muted)]">
                        {aScore > 0 && bScore > 0
                          ? `${diff > 0 ? '+' : ''}${diff.toFixed(1)}`
                          : '—'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7">
            <RadarChart
              series={[
                {
                  label: `Video ${slotA.id}${slotA.title ? ` (${slotA.title})` : ''}`,
                  color: '#9e1b1b',
                  scores: scoresOf(slotA),
                },
                {
                  label: `Video ${slotB.id}${slotB.title ? ` (${slotB.title})` : ''}`,
                  color: '#2b2b28',
                  scores: scoresOf(slotB),
                  dashed: true,
                },
              ]}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
