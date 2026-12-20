'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DriftDiffViewer } from '@/components/DriftDiffViewer';
import { TableSkeleton } from '@/components/Skeletons';
import { CopyButton, GateBadge } from '@/components/StatusBadge';
import { useDrift } from '@/context/DriftContext';

function InspectorContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get('reportId');
  const { reports, policies, loading } = useDrift();
  const [selectedId, setSelectedId] = useState<string>(initialId ?? '');

  useEffect(() => {
    if (initialId && reports.some((r) => r.id === initialId)) {
      setSelectedId(initialId);
    } else if (!selectedId && reports.length > 0) {
      setSelectedId(reports[0].id);
    }
  }, [initialId, reports, selectedId]);

  const activeReport = reports.find((r) => r.id === selectedId) ?? reports[0];
  const activePolicy = policies[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight dg-text">Drift Inspector</h1>
          <p className="mt-1 text-xs dg-text-muted">
            Golden baseline vs. target snapshot diff across runtime, dependencies, config keys, and
            SHA-256 file integrity.
          </p>
        </div>

        {reports.length > 0 && (
          <select
            value={activeReport?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="dg-input rounded-lg px-3 py-1.5 font-mono text-xs focus:border-emerald-500 focus:outline-none"
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id}>
                [{r.gateDecision ?? 'PENDING'}] {r.service}: {r.baselineEnv} → {r.targetEnv} (
                {r.totalCount} items)
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : !activeReport ? (
        <div className="dg-panel py-12 text-center text-sm dg-text-muted">
          No drift reports available yet.
        </div>
      ) : (
        <>
          <div className="dg-panel flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <GateBadge status={activeReport.gateDecision} />
                <span className="font-mono text-xs dg-text-muted">{activeReport.id}</span>
                <CopyButton value={activeReport.id} label="Copy ID" />
              </div>
              <p className="text-xs dg-text-secondary">
                {activeReport.gateMessage ?? 'Evaluated against golden baseline.'}
              </p>
            </div>

            <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
              <span>
                <span className="dg-text-muted">CRIT </span>
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  {activeReport.criticalCount}
                </span>
              </span>
              <span>
                <span className="dg-text-muted">WARN </span>
                <span className="font-semibold text-amber-600 dark:text-amber-300">
                  {activeReport.warningCount}
                </span>
              </span>
              <span>
                <span className="dg-text-muted">INFO </span>
                <span className="font-semibold dg-text-secondary">{activeReport.infoCount}</span>
              </span>
            </div>
          </div>

          <DriftDiffViewer
            items={activeReport.payload?.items ?? []}
            envIgnorePatterns={activePolicy?.envIgnorePatterns ?? []}
          />
        </>
      )}
    </div>
  );
}

export default function InspectorPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={5} />}>
      <InspectorContent />
    </Suspense>
  );
}
