import { CRITERIA } from '../utils/rubric';
import type { CriterionId } from '../types';

export interface RadarSeries {
  label: string;
  color: string;
  scores: Record<CriterionId, number>;
  dashed?: boolean;
}

interface RadarChartProps {
  series: RadarSeries[];
  size?: number;
}

export function RadarChart({ series, size = 440 }: RadarChartProps) {
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = size * 0.34;
  const levels = [2, 4, 6, 8, 10];
  const count = CRITERIA.length;

  const pointFor = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const radius = (Math.max(0, Math.min(10, value)) / 10) * maxRadius;
    return {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    };
  };

  const polygonPoints = (scores: Record<CriterionId, number>) =>
    CRITERIA.map((c, idx) => {
      const p = pointFor(idx, scores[c.id] ?? 0);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-auto w-full max-w-[460px] select-none"
        role="img"
        aria-label={`Grafik radar 14 kriteria: ${series.map((s) => s.label).join(' dibandingkan dengan ')}`}
      >
        {/* Concentric grid rings */}
        {levels.map((level) => {
          const pts = CRITERIA.map((_, idx) => {
            const p = pointFor(idx, level);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={level}
              points={pts}
              fill="none"
              stroke="#dfdfd9"
              strokeWidth={level === 10 ? 1.2 : 0.8}
            />
          );
        })}

        {/* Axis spokes */}
        {CRITERIA.map((c, idx) => {
          const outer = pointFor(idx, 10);
          return (
            <line
              key={c.id}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke="#e5e5e0"
              strokeWidth={0.8}
            />
          );
        })}

        {/* Ring numeric scale along vertical axis */}
        {[2, 4, 6, 8, 10].map((level) => {
          const p = pointFor(0, level);
          return (
            <text
              key={`lbl-${level}`}
              x={p.x + 4}
              y={p.y + 3}
              className="fill-[#888880] font-mono text-[9px]"
            >
              {level}
            </text>
          );
        })}

        {/* Data series polygons */}
        {series.map((s) => {
          const hasAny = CRITERIA.some((c) => (s.scores[c.id] ?? 0) > 0);
          if (!hasAny) return null;
          return (
            <g key={s.label}>
              <polygon
                points={polygonPoints(s.scores)}
                fill={s.dashed ? 'none' : s.color}
                fillOpacity={s.dashed ? 0 : 0.14}
                stroke={s.color}
                strokeWidth={s.dashed ? 1.6 : 2.1}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                strokeLinejoin="round"
              />
              {!s.dashed &&
                CRITERIA.map((c, idx) => {
                  const val = s.scores[c.id] ?? 0;
                  if (val <= 0) return null;
                  const p = pointFor(idx, val);
                  return (
                    <circle
                      key={`${s.label}-${c.id}`}
                      cx={p.x}
                      cy={p.y}
                      r={2.8}
                      fill={s.color}
                    />
                  );
                })}
            </g>
          );
        })}

        {/* Criterion labels */}
        {CRITERIA.map((c, idx) => {
          const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
          const labelR = maxRadius + 24;
          const x = cx + Math.cos(angle) * labelR;
          const y = cy + Math.sin(angle) * labelR;
          const cos = Math.cos(angle);
          const textAnchor = cos > 0.25 ? 'start' : cos < -0.25 ? 'end' : 'middle';
          return (
            <text
              key={`txt-${c.id}`}
              x={x}
              y={y + 3}
              textAnchor={textAnchor}
              className="fill-[#3f3f3a] font-sans text-[10.5px] font-medium"
            >
              {c.shortLabel}
            </text>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[var(--color-ink-secondary)]">
        {series.map((s) => (
          <div key={s.label} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block w-4"
              style={{
                height: 0,
                borderTop: `2px ${s.dashed ? 'dashed' : 'solid'} ${s.color}`,
              }}
            />
            <span>{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
