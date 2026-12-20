'use client';

import { useState } from 'react';
import type { GateDecisionStatus, Severity } from '@driftguard/contracts';

export function GateBadge({ status }: { status: GateDecisionStatus | null | undefined }) {
  if (!status) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-400/40 bg-slate-500/10 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-500 dark:bg-slate-400" />
        PENDING
      </span>
    );
  }
  const styles: Record<GateDecisionStatus, { pill: string; dot: string }> = {
    PASS: {
      pill: 'border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/30 dark:text-emerald-400',
      dot: 'bg-emerald-600 dark:bg-emerald-400',
    },
    WARN: {
      pill: 'border-amber-600/30 bg-amber-500/10 text-amber-700 dark:border-amber-500/30 dark:text-amber-300',
      dot: 'bg-amber-600 dark:bg-amber-400',
    },
    BLOCK: {
      pill: 'border-rose-600/30 bg-rose-500/10 text-rose-700 dark:border-rose-500/30 dark:text-rose-400',
      dot: 'bg-rose-600 dark:bg-rose-400',
    },
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${styles[status].pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles[status].dot}`} />
      {status}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const styles: Record<Severity, string> = {
    CRITICAL:
      'border-rose-600/30 bg-rose-500/10 text-rose-700 dark:border-rose-500/30 dark:text-rose-400',
    WARNING:
      'border-amber-600/30 bg-amber-500/10 text-amber-700 dark:border-amber-500/30 dark:text-amber-300',
    INFO: 'border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${styles[severity]}`}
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
      // ignore clipboard errors in restricted contexts
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded border dg-hairline px-2 py-0.5 font-mono text-[11px] dg-text-muted transition dg-row-hover hover:dg-text"
      title={`Copy ${value}`}
    >
      {copied ? 'Copied' : label}
    </button>
  );
}
