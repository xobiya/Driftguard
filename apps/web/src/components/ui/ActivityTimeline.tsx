'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  FileDiff,
  GitBranch,
  History,
  ShieldCheck,
  SlidersHorizontal,
  ArrowUpRight,
} from 'lucide-react';
import type { ActivityEvent } from '@/lib/derived';
import { formatDateTime, formatRelative } from '@/lib/format';
import { cn } from './cn';

const EVENT_STYLE: Record<
  ActivityEvent['kind'],
  { icon: typeof Activity; tone: string }
> = {
  SNAPSHOT: {
    icon: History,
    tone: 'bg-[var(--status-healthy-bg)] text-[var(--status-healthy-text)]',
  },
  DRIFT: {
    icon: FileDiff,
    tone: 'bg-[var(--status-critical-bg)] text-[var(--status-critical-text)]',
  },
  BASELINE: {
    icon: GitBranch,
    tone: 'bg-[var(--status-info-bg)] text-[var(--status-info-text)]',
  },
  GATE: {
    icon: ShieldCheck,
    tone: 'bg-[var(--status-info-bg)] text-[var(--status-info-text)]',
  },
  POLICY: {
    icon: SlidersHorizontal,
    tone: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]',
  },
  AUDIT: {
    icon: Activity,
    tone: 'bg-[var(--status-unknown-bg)] text-[var(--status-unknown-text)]',
  },
};

const SEVERITY_DOT: Record<ActivityEvent['severity'], string> = {
  healthy: 'bg-[var(--status-healthy)]',
  warning: 'bg-[var(--status-warning)]',
  critical: 'bg-[var(--status-critical)]',
  info: 'bg-[var(--status-info)]',
  unknown: 'bg-[var(--status-unknown)]',
};

export function ActivityTimeline({
  events,
  limit = 6,
  showFooterLink = true,
  className,
}: {
  events: ActivityEvent[];
  limit?: number;
  showFooterLink?: boolean;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  const shown = events.slice(0, limit);

  return (
    <section
      className={cn('dg-panel flex flex-col overflow-hidden', className)}
      aria-label="Recent activity"
    >
      <div className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">Recent Activity</h3>
          <p className="mt-0.5 text-xs text-muted">Snapshots, drift findings, and policy changes</p>
        </div>
        <span className="rounded border border-hairline bg-elevated px-2 py-0.5 font-mono text-[11px] text-secondary tabular-nums">
          {events.length}
        </span>
      </div>

      {shown.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-4 py-10 text-center text-xs text-muted">
          No activity recorded yet. Ingest a snapshot or run a gate evaluation to populate the feed.
        </div>
      ) : (
        <ol className="relative divide-y divide-hairline">
          {shown.map((event, index) => {
            const { icon: Icon, tone } = EVENT_STYLE[event.kind];
            return (
              <motion.li
                key={event.id}
                initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.16, delay: reducedMotion ? 0 : index * 0.02 }}
                className="flex items-start gap-3 px-4 py-3 hover:bg-hover/60"
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md',
                    tone,
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[13px] font-medium text-ink">{event.title}</p>
                    <span
                      className={cn('h-1.5 w-1.5 shrink-0 rounded-full', SEVERITY_DOT[event.severity])}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-secondary">
                    {event.detail}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    {event.actor} · <time dateTime={event.timestamp} title={formatDateTime(event.timestamp)}>{formatRelative(event.timestamp)}</time>
                  </p>
                </div>
              </motion.li>
            );
          })}
        </ol>
      )}

      {showFooterLink && (
        <Link
          href="/audit"
          className="focus-ring flex items-center justify-center gap-1.5 border-t border-hairline px-4 py-2.5 text-xs font-medium text-[var(--brand-accent)] hover:bg-hover"
        >
          View full audit log
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
