'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bell, CheckCheck } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { deriveRecentActivity } from '@/lib/derived';
import { formatRelative } from '@/lib/format';
import { cn } from './cn';

const DOT: Record<string, string> = {
  healthy: 'bg-[var(--status-healthy)]',
  warning: 'bg-[var(--status-warning)]',
  critical: 'bg-[var(--status-critical)]',
  info: 'bg-[var(--status-info)]',
  unknown: 'bg-[var(--status-unknown)]',
};

export function NotificationDropdown() {
  const { reports, auditLogs, dataMode } = useDrift();
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  const events = deriveRecentActivity(reports, auditLogs);
  const unread = events.filter((e) => !readIds.has(e.id)).length;

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        aria-haspopup="true"
        className="focus-ring relative flex h-8 w-8 items-center justify-center rounded-md border border-hairline text-secondary hover:bg-hover hover:text-ink"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-primary px-1 font-mono text-[9px] font-semibold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: reducedMotion ? 0 : 0.12 }}
            className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-md border border-hairline bg-surface shadow-panel sm:w-96"
            role="region"
            aria-label="Recent activity notifications"
          >
            <div className="flex items-center justify-between border-b border-hairline px-3.5 py-2.5">
              <span className="text-xs font-semibold text-ink">Notifications</span>
              <button
                type="button"
                onClick={() => setReadIds(new Set(events.map((e) => e.id)))}
                className="focus-ring inline-flex items-center gap-1 text-[11px] text-secondary hover:text-ink"
              >
                <CheckCheck className="h-3 w-3" />
                Mark all read
              </button>
            </div>
            {dataMode !== 'live' && (
              <p className="border-b border-hairline bg-[var(--status-warning-bg)] px-3.5 py-1.5 text-[11px] text-[var(--status-warning-text)]">
                Preview data — not live monitoring events
              </p>
            )}
            <div className="max-h-80 divide-y divide-hairline overflow-y-auto">
              {events.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-muted">No recent events.</p>
              ) : (
                events.slice(0, 8).map((event) => (
                  <div
                    key={event.id}
                    className={cn(
                      'flex items-start gap-2.5 px-3.5 py-2.5',
                      !readIds.has(event.id) && 'bg-[var(--brand-soft)]',
                    )}
                  >
                    <span
                      className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', DOT[event.severity])}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-ink">{event.title}</p>
                      <p className="truncate font-mono text-[11px] text-muted">{event.detail}</p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-muted">
                      {formatRelative(event.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </div>
            <Link
              href="/audit"
              onClick={() => setOpen(false)}
              className="block border-t border-hairline px-3.5 py-2 text-center text-xs font-medium text-[var(--brand-accent)] hover:bg-hover"
            >
              View audit history
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
