'use client';

import type { TooltipProps } from 'recharts';

export const AXIS_TICK = {
  fill: 'var(--chart-axis)',
  fontSize: 11,
  fontFamily: 'var(--font-mono)',
} as const;

export const GRID_STROKE = 'var(--chart-grid)';
export const CURSOR_FILL = 'rgba(96, 165, 250, 0.08)';

export function ChartTooltip({
  active,
  payload,
  label,
}: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-hairline bg-[var(--chart-tooltip)] px-3 py-2 shadow-panel">
      {label !== undefined && (
        <p className="mb-1 font-mono text-[11px] font-medium text-ink">{label}</p>
      )}
      <div className="space-y-1">
        {payload.map((entry, index) => (
          <div key={`${entry.dataKey}-${index}`} className="flex items-center justify-between gap-4 text-[11px]">
            <span className="flex items-center gap-1.5 text-secondary">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? 'var(--chart-primary)' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-medium text-ink tabular-nums">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const STATUS_COLORS: Record<string, string> = {
  Healthy: 'var(--status-healthy)',
  'With drift': 'var(--status-warning)',
  Critical: 'var(--status-critical)',
  Unknown: 'var(--status-unknown)',
};
