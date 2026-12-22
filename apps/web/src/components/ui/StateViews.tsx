'use client';

import type { LucideIcon } from 'lucide-react';
import { AlertCircle, Inbox, RotateCw } from 'lucide-react';
import { cn } from './cn';

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'dg-panel flex flex-col items-center justify-center px-6 py-12 text-center',
        className,
      )}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-md bg-elevated text-muted">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="mt-3 text-sm font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-md text-[13px] text-secondary">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load monitoring data',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-center justify-between gap-4 rounded-md border border-[var(--status-critical-border)] bg-[var(--status-critical-bg)] px-4 py-3',
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-critical-text)]" />
        <div>
          <p className="text-[13px] font-semibold text-[var(--status-critical-text)]">{title}</p>
          <p className="mt-0.5 text-xs text-secondary">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="focus-ring inline-flex items-center gap-1.5 rounded-md border border-[var(--status-critical-border)] px-3 py-1.5 text-xs font-medium text-[var(--status-critical-text)] hover:bg-[var(--status-critical-bg)]"
        >
          <RotateCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />;
}

export function MetricSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      aria-busy="true"
      aria-label="Loading metrics"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="dg-panel p-4">
          <SkeletonBlock className="h-3 w-24" />
          <SkeletonBlock className="mt-5 h-7 w-16" />
          <SkeletonBlock className="mt-2 h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="dg-panel overflow-hidden p-4" aria-busy="true" aria-label="Loading table">
      <SkeletonBlock className="h-8 w-full" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <SkeletonBlock key={i} className="h-9 w-full" />
        ))}
      </div>
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="dg-panel p-4" aria-busy="true" aria-label="Loading chart">
      <SkeletonBlock className="h-4 w-40" />
      <SkeletonBlock className="mt-3 h-3 w-56" />
      <SkeletonBlock className="mt-6 h-44 w-full" />
    </div>
  );
}
