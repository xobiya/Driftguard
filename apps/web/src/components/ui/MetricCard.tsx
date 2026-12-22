'use client';

import type { LucideIcon } from 'lucide-react';
import { cn } from './cn';

type Tone = 'brand' | 'healthy' | 'warning' | 'critical' | 'neutral';

const ICON_TONE: Record<Tone, string> = {
  brand: 'bg-[var(--brand-soft)] text-[var(--brand-accent)]',
  healthy: 'bg-[var(--status-healthy-bg)] text-[var(--status-healthy-text)]',
  warning: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]',
  critical: 'bg-[var(--status-critical-bg)] text-[var(--status-critical-text)]',
  neutral: 'bg-[var(--status-unknown-bg)] text-[var(--status-unknown-text)]',
};

export function MetricCard({
  label,
  value,
  context,
  icon: Icon,
  tone = 'brand',
  className,
}: {
  label: string;
  value: string | number;
  context?: string;
  icon: LucideIcon;
  tone?: Tone;
  className?: string;
}) {
  return (
    <div className={cn('dg-panel flex flex-col justify-between p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-secondary">{label}</span>
        <span
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md',
            ICON_TONE[tone],
          )}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-4">
        <p className="font-mono text-2xl font-semibold tracking-tight text-ink tabular-nums">
          {value}
        </p>
        {context && <p className="mt-1 truncate text-xs text-muted">{context}</p>}
      </div>
    </div>
  );
}
