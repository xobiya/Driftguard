'use client';

import { useState } from 'react';

interface Point {
  label: string;
  commit: string;
  critical: number;
  warning: number;
  info: number;
}

export function TrendChart({ points }: { points: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.critical + p.warning + p.info));
  const chartHeight = 168;

  return (
    <div className="relative">
      <div className="flex h-[196px] items-end gap-3 border-b border-hairline px-1">
        {points.map((p, i) => {
          const total = p.critical + p.warning + p.info;
          const height = (total / max) * chartHeight;
          return (
            <button
              key={`${p.commit}-${i}`}
              type="button"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="focus-ring group relative flex h-full flex-1 flex-col items-center justify-end"
              aria-label={`${p.label}: ${p.critical} critical, ${p.warning} warning, ${p.info} info`}
            >
              <div className="flex w-full max-w-14 flex-col-reverse overflow-hidden rounded-t border-x border-t border-hairline/60 bg-panel-raised/60" style={{ height: `${Math.max(height, 3)}px` }}>
                {p.critical > 0 && <div className="w-full bg-rose-400/80 group-hover:bg-rose-400" style={{ height: `${(p.critical / Math.max(total, 1)) * 100}%` }} />}
                {p.warning > 0 && <div className="w-full bg-amber-400/80 group-hover:bg-amber-400" style={{ height: `${(p.warning / Math.max(total, 1)) * 100}%` }} />}
                {p.info > 0 && <div className="w-full bg-sky-400/70 group-hover:bg-sky-400" style={{ height: `${(p.info / Math.max(total, 1)) * 100}%` }} />}
              </div>
              <span className="mt-2 font-mono text-[10px] text-muted num">{p.label}</span>
            </button>
          );
        })}
      </div>
      {hover !== null && points[hover] && (
        <div className="pointer-events-none absolute left-1/2 top-0 w-56 -translate-x-1/2 rounded-lg border border-hairline bg-panel-raised p-3 text-xs shadow-panel">
          <div className="font-mono text-[11px] text-ink">{points[hover].commit} · {points[hover].label}</div>
          <div className="mt-2 grid grid-cols-3 gap-2 num">
            <span className="text-rose-300">{points[hover].critical} C</span>
            <span className="text-amber-300">{points[hover].warning} W</span>
            <span className="text-sky-300">{points[hover].info} I</span>
          </div>
        </div>
      )}
      <div className="mt-3 flex items-center gap-4 text-[10px] text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-rose-400/80" /> critical</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-amber-400/80" /> warning</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-sky-400/70" /> info</span>
      </div>
    </div>
  );
}
