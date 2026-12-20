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
            Side-by-side Dark (FinPoint) & Light (Sypher) theme gallery + deterministic states.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['PASS', 'WARN', 'BLOCK', 'LOADING', 'EMPTY', 'ERROR'] as PreviewState[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setState(s)}
              className={`rounded-xl px-3 py-1 font-mono text-xs font-semibold transition ${
                state === s
                  ? 'bg-[#E8431C] text-white'
                  : 'border dg-hairline dg-text-muted dg-row-hover hover:dg-text'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Side-by-Side Dual Theme Showcase */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#23252A] bg-[#09090B] p-5 text-[#F4F4F5]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-[#9CA3AF]">
              DARK THEME (FinPoint)
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#09090B]">
              ACTIVE PILL
            </span>
          </div>
          <div className="mt-3 rounded-2xl bg-[#E8431C] p-4 text-white">
            <p className="text-xs opacity-80">Drift Exposure Hero Card</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">7 Deviations</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#10B981]">
              PASS
            </span>
            <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#F5B800]">
              WARN
            </span>
            <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#E8431C]">
              BLOCK
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-[#ECEEF2] p-5 text-[#111827]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-[#6B7280]">
              LIGHT THEME (Sypher)
            </span>
            <span className="rounded-full bg-[#111827] px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
              ACTIVE PILL
            </span>
          </div>
          <div className="mt-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 text-[#111827]">
            <p className="text-xs text-[#6B7280]">Operations Summary Card</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">95.1% Pass Rate</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-full border border-emerald-600/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#16A34A]">
              PASS
            </span>
            <span className="rounded-full border border-amber-600/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-700">
              WARN
            </span>
            <span className="rounded-full border border-rose-600/30 bg-rose-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#DC2626]">
              BLOCK
            </span>
          </div>
        </div>
      </div>

      {/* Token Gallery */}
      <div className="dg-panel flex flex-wrap items-center gap-4 p-4">
        <span className="font-mono text-xs dg-text-muted">Live Theme Tokens:</span>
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
        <div className="flex items-center justify-between rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5 text-sm text-rose-800 dark:text-rose-200">
          <div>
            <p className="font-semibold">Simulated API Failure (503 Service Unavailable)</p>
            <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
              Optimistic UI updates rolled back safely. Retry when the backend recovers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setState('PASS')}
            className="rounded-xl border border-rose-500/40 px-3 py-1.5 text-xs font-semibold hover:bg-rose-500/20"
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
