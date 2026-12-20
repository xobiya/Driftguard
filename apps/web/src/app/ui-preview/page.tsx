'use client';

import { useState } from 'react';
import { DriftDiffViewer } from '@/components/DriftDiffViewer';
import { KpiSkeletonGrid, TableSkeleton } from '@/components/Skeletons';
import { GateBadge, SeverityBadge } from '@/components/StatusBadge';
import { buildSeededSimulation } from '@/lib/fixtures';

type PreviewState = 'PASS' | 'WARN' | 'BLOCK' | 'LOADING' | 'EMPTY' | 'ERROR';
const PREVIEW_STATES: PreviewState[] = [
  'PASS',
  'WARN',
  'BLOCK',
  'LOADING',
  'EMPTY',
  'ERROR',
];

export default function UiPreviewPage() {
  const [state, setState] = useState<PreviewState>('BLOCK');

  const sim =
    state === 'PASS' || state === 'WARN' || state === 'BLOCK'
      ? buildSeededSimulation(state)
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight dg-text">UI Component Preview</h1>
          <p className="mt-1 text-xs dg-text-muted">
            Calm slate/zinc token gallery plus deterministic PASS, WARN, BLOCK, loading, empty, and
            error states.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" aria-label="Preview state selector">
          {PREVIEW_STATES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setState(s)}
              className={`focus-ring rounded-lg px-3 py-1 font-mono text-xs font-semibold transition ${
                state === s
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'border dg-hairline dg-text-muted dg-row-hover hover:dg-text'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#202a38] bg-[#090c11] p-5 text-[#e8edf5]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-[#8f9fb2]">DARK — DEFAULT</span>
            <span className="rounded-full bg-[#e8edf5] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0f141c]">
              ACTIVE
            </span>
          </div>
          <div className="mt-3 rounded-xl border border-[#202a38] bg-[#111927] p-4">
            <p className="text-xs text-[#8f9fb2]">Drift Exposure Hero</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">7 deviations</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <GateBadge status="PASS" compact />
            <GateBadge status="WARN" compact />
            <GateBadge status="BLOCK" compact />
          </div>
        </div>

        <div className="rounded-xl border border-[#d9e2ec] bg-[#f4f7fb] p-5 text-[#0f172a]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-[#526071]">LIGHT — HIGH CONTRAST</span>
            <span className="rounded-full bg-[#0f172a] px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
              ACTIVE
            </span>
          </div>
          <div className="mt-3 rounded-xl border border-[#d9e2ec] bg-white p-4">
            <p className="text-xs text-[#526071]">Operations Summary</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">95.1% pass rate</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-full border border-emerald-600/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
              PASS
            </span>
            <span className="rounded-full border border-amber-600/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-700">
              WARN
            </span>
            <span className="rounded-full border border-rose-600/30 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-700">
              BLOCK
            </span>
          </div>
        </div>
      </div>

      <div className="dg-panel flex flex-wrap items-center gap-4 p-4">
        <span className="font-mono text-xs dg-text-muted">Live tokens:</span>
        <GateBadge status="PASS" />
        <GateBadge status="WARN" />
        <GateBadge status="BLOCK" />
        <SeverityBadge severity="CRITICAL" />
        <SeverityBadge severity="WARNING" />
        <SeverityBadge severity="INFO" />
      </div>

      {state === 'LOADING' && (
        <div className="space-y-4" aria-live="polite">
          <KpiSkeletonGrid />
          <TableSkeleton rows={4} />
        </div>
      )}

      {state === 'ERROR' && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-800 dark:text-rose-200">
          <div>
            <p className="font-semibold">Simulated API failure — 503 Service Unavailable</p>
            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
              Optimistic updates roll back safely. Retry when the backend recovers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setState('PASS')}
            className="focus-ring shrink-0 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {state === 'EMPTY' && (
        <div className="space-y-3">
          <p className="text-xs dg-text-muted">
            Zero-drift state with active env-ignore callout.
          </p>
          <DriftDiffViewer items={[]} envIgnorePatterns={['DEBUG_*', 'OTEL_*']} />
        </div>
      )}

      {sim && (
        <div className="space-y-4">
          <div className="dg-panel flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <GateBadge status={sim.evaluation.decision} />
              <span className="text-sm font-medium dg-text">{sim.evaluation.message}</span>
            </div>
            <span className="font-mono text-xs dg-text-muted tabular-nums">
              {sim.report.summary.total} item(s) · seeded 2026-12-20T08:31:12Z
            </span>
          </div>
          <DriftDiffViewer items={sim.report.items} envIgnorePatterns={['DEBUG_*', 'OTEL_*']} />
        </div>
      )}
    </div>
  );
}
