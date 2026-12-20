'use client';

import { useState } from 'react';
import type { GateDecisionStatus, Severity } from '@driftguard/contracts';

const styles: Record<GateDecisionStatus, { pill: string; dot: string }> = {
  PASS: {
    pill: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 dark:text-emerald-300',
    dot: 'bg-emerald-400',
  },
  WARN: {
    pill: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-400',
  },
  BLOCK: {
    pill: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    dot: 'bg-rose-400',
  },
};

export function GateBadge({
  status,
  compact = false,
}: {
  status: GateDecisionStatus | null | undefined;
  compact?: boolean;
}) {
  if (!status) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-slate-400/40 bg-slate-500/10 font-medium text-slate-600 dark:text-slate-300 ${
          compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-slate-500 dark:bg-slate-400" />
        PENDING
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tabular-nums ${styles[status].pill} ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles[status].dot}`} />
      {status}
    </span>
  );
}

const severityStyles: Record<Severity, string> = {
  CRITICAL: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  WARNING: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  INFO: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${severityStyles[severity]}`}
    >
      {severity}
    </span>
  );
}

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be unavailable in restricted contexts.
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="focus-ring inline-flex items-center rounded border dg-hairline px-2 py-0.5 font-mono text-[11px] dg-text-muted transition dg-row-hover hover:dg-text"
      title={`Copy ${value}`}
      aria-label={copied ? 'Copied' : `Copy ${label}`}
    >
      {copied ? 'Copied' : label}
    </button>
  );
}
