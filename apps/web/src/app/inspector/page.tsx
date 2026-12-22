'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowUpRight, GitCompare } from 'lucide-react';
import { DriftDiffViewer } from '@/components/DriftDiffViewer';
import { PageHeader } from '@/components/ui/PageHeader';
import { SelectFilter } from '@/components/ui/FilterToolbar';
import { GateBadge } from '@/components/ui/StatusPrimitives';
import { EmptyState, TableSkeleton } from '@/components/ui/StateViews';
import { CopyButton } from '@/components/StatusBadge';
import { formatDateTime } from '@/lib/format';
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
      <PageHeader
        title="Drift Inspector"
        subtitle="Golden baseline vs. target snapshot diff across runtime, containers, dependencies, configuration keys, and SHA-256 file integrity."
        actions={
          reports.length > 0 ? (
            <SelectFilter
              value={activeReport?.id ?? ''}
              onChange={setSelectedId}
              ariaLabel="Select drift report"
              className="max-w-[340px] font-mono"
              options={reports.map((r) => ({
                value: r.id,
                label: `[${r.gateDecision ?? 'PENDING'}] ${r.service}: ${r.baselineEnv} → ${r.targetEnv} (${r.totalCount})`,
              }))}
            />
          ) : undefined
        }
      />

      {loading ? (
        <TableSkeleton rows={5} />
      ) : !activeReport ? (
        <EmptyState
          title="No drift reports available"
          description="Evaluate a gate or run a demo simulation to generate a comparison report."
          action={
            <Link
              href="/demo"
              className="focus-ring inline-flex h-8 items-center rounded-md bg-brand-primary px-3 text-xs font-medium text-white"
            >
              Run demo simulation
            </Link>
          }
        />
      ) : (
        <>
          <div className="dg-panel flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <GateBadge status={activeReport.gateDecision} />
                <span className="font-mono text-xs text-secondary">
                  {activeReport.service} · {activeReport.baselineEnv} → {activeReport.targetEnv}
                </span>
                <CopyButton value={activeReport.id} label="Copy ID" />
              </div>
              <p className="text-xs text-muted">
                {activeReport.gateMessage ?? 'Evaluated against golden baseline.'} · Compared{' '}
                {formatDateTime(activeReport.comparedAt)}
              </p>
            </div>

            <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
              <span>
                <span className="text-muted">CRIT </span>
                <span className="font-semibold text-[var(--status-critical-text)]">
                  {activeReport.criticalCount}
                </span>
              </span>
              <span>
                <span className="text-muted">WARN </span>
                <span className="font-semibold text-[var(--status-warning-text)]">
                  {activeReport.warningCount}
                </span>
              </span>
              <span>
                <span className="text-muted">INFO </span>
                <span className="font-semibold text-[var(--status-info-text)]">
                  {activeReport.infoCount}
                </span>
              </span>
              <Link
                href="/compare"
                className="focus-ring inline-flex items-center gap-1 rounded text-[var(--brand-accent)] hover:underline"
              >
                Matrix <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/reports"
                className="focus-ring inline-flex items-center gap-1 rounded text-[var(--brand-accent)] hover:underline"
              >
                Reports <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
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
