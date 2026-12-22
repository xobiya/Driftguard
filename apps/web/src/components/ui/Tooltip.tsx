'use client';

import type { ReactNode } from 'react';
import { cn } from './cn';

/** Lightweight CSS tooltip used for collapsed navigation and compact icon buttons. */
export function Tooltip({
  label,
  children,
  side = 'right',
  className,
}: {
  label: string;
  children: ReactNode;
  side?: 'right' | 'top';
  className?: string;
}) {
  return (
    <span className={cn('group/tip relative inline-flex', className)} title={label}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-50 hidden whitespace-nowrap rounded-md border border-hairline bg-elevated px-2.5 py-1 text-xs font-medium text-ink shadow-panel group-hover/tip:block group-focus-within/tip:block',
          side === 'right' ? 'left-full top-1/2 ml-2 -translate-y-1/2' : 'bottom-full left-1/2 mb-2 -translate-x-1/2',
        )}
      >
        {label}
      </span>
    </span>
  );
}
