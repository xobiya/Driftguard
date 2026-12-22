'use client';

import type { ReactNode } from 'react';
import { cn } from './cn';

export function ChartCard({
  title,
  description,
  action,
  empty = false,
  emptyLabel = 'No data available for the selected range.',
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  empty?: boolean;
  emptyLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('dg-panel flex flex-col p-4', className)} aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4 flex-1">
        {empty ? (
          <div className="flex h-48 items-center justify-center rounded-md border border-dashed border-hairline text-xs text-muted">
            {emptyLabel}
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
