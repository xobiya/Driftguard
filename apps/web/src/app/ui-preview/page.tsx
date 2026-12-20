'use client';

import { useState } from 'react';
import { DriftDiffViewer } from '@/components/DriftDiffViewer';
import { KpiSkeletonGrid, TableSkeleton } from '@/components/Skeletons';
import { GateBadge, SeverityBadge } from '@/components/StatusBadge';
import { buildSeededSimulation } from '@/lib/fixtures';

type PreviewState = 'PASS' | 'WARN' | 'BLOCK' | 'LOADING' | 'EMPTY' | 'ERROR';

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
            Deterministic state gallery covering PASS, WARN, BLOCK, loading skeletons, empty
            zero-drift, and error banners.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['PASS', 'WARN', 'BLOCK', 'LOADING', 'EMPTY', 'ERROR'] as PreviewState[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setState(s)}
              className={`rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition ${
                state === s
                  ? 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300'
                  : 'border dg-hairline dg-text-muted dg-row-hover hover:dg-text'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Token Gallery */}
      <div className="dg-panel flex flex-wrap items-center gap-4 p-4">
        <span className="font-mono text-xs dg-text-muted">Semantic Tokens:</span>
        <GateBadge status="PASS" />
        <GateBadge status="WARN" />
        <GateBadge status="BLOCK" />
        <SeverityBadge severity="CRITICAL" />
        <SeverityBadge severity="WARNING" />
        <SeverityBadge severity="INFO" />
      </div>

      {state === 'LOADING' && (
        <div className="space-y-4">
          <KpiSkeletonGrid />
          <TableSkeleton rows={4} />
        </div>
      )}

      {state === 'ERROR' && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 text-sm text-rose-800 dark:text-rose-200">
          <div>
            <p className="font-semibold">Simulated API Failure (503 Service Unavailable)</p>
            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
              Optimistic UI updates rolled back safely. Retry when the backend recovers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setState('PASS')}
            className="rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-semibold hover:bg-rose-500/20"
          >
            Retry
          </button>
        </div>
      )}

      {state === 'EMPTY' && <DriftDiffViewer items={[]} envIgnorePatterns={['DEBUG_*', 'OTEL_*']} />}

      {sim && (
        <div className="space-y-4">
          <div className="dg-panel flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <GateBadge status={sim.evaluation.decision} />
              <span className="text-sm font-medium dg-text">{sim.evaluation.message}</span>
            </div>
            <span className="font-mono text-xs dg-text-muted tabular-nums">
              {sim.report.summary.total} item(s)
            </span>
          </div>
          <DriftDiffViewer items={sim.report.items} envIgnorePatterns={['DEBUG_*', 'OTEL_*']} />
        </div>
      )}
    </div>
  );
}
