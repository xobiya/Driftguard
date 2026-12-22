'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { deriveEnvironments, type EnvironmentRow } from '@/lib/derived';
import { formatDateTime } from '@/lib/format';
import { PageHeader, SectionHeading } from '@/components/ui/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { DateRangeSelector, SelectFilter, type DateRange } from '@/components/ui/FilterToolbar';
import { CollectorStatus, EnvironmentStatus, GateBadge } from '@/components/ui/StatusPrimitives';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/StateViews';

export default function EnvironmentsPage() {
  const { snapshots, reports, dataMode, apiError, loading, refreshAll } = useDrift();
  const [range, setRange] = useState<DateRange>('all');
  const [health, setHealth] = useState('all');

  const environments = useMemo(() => {
    const cutoff = range === 'all' ? 0 : Date.now() - (range === '24h' ? 24 : range === '7d' ? 168 : 720) * 3600_000;
    const scopedSnapshots = snapshots.filter((s) => Date.parse(s.capturedAt) >= cutoff);
    const scopedReports = reports.filter((r) => Date.parse(r.comparedAt) >= cutoff);
    return deriveEnvironments(scopedSnapshots, scopedReports);
  }, [range, reports, snapshots]);

  const columns: DataTableColumn<EnvironmentRow>[] = useMemo(
    () => [
      {
        key: 'key',
        header: 'Service / Environment',
        cell: (row) => (
          <div>
            <Link
              href={`/environments/${encodeURIComponent(row.key)}`}
              className="focus-ring rounded font-mono text-xs font-medium text-ink hover:text-[var(--brand-accent)]"
            >
              {row.service}/{row.environment}
            </Link>
            <p className="mt-0.5 truncate font-mono text-[11px] text-muted" title={row.sourceLabel}>
              {row.sourceLabel}
            </p>
          </div>
        ),
        sortValue: (row) => row.key,
        searchValue: (row) => `${row.key} ${row.sourceLabel}`,
      },
      {
        key: 'health',
        header: 'Health',
        cell: (row) => <EnvironmentStatus status={row.healthStatus} />,
        sortValue: (row) => row.healthStatus,
      },
      {
        key: 'gate',
        header: 'Gate',
        cell: (row) => <GateBadge status={row.report?.gateDecision} compact />,
        sortValue: (row) => row.report?.gateDecision ?? '',
      },
      {
        key: 'platform',
        header: 'Platform',
        cell: (row) => (
          <span className="font-mono text-[11px] text-secondary">{row.operatingSystem || '—'}</span>
        ),
        sortValue: (row) => row.operatingSystem,
      },
      {
        key: 'counts',
        header: 'Drift Counts',
        cell: (row) => (
          <span className="font-mono text-xs tabular-nums">
            <span className="text-[var(--status-critical-text)]">{row.criticalCount}C</span>{' '}
            <span className="text-[var(--status-warning-text)]">{row.warningCount}W</span>{' '}
            <span className="text-muted">{Math.max(0, row.driftCount - row.criticalCount - row.warningCount)}I</span>
          </span>
        ),
        sortValue: (row) => row.driftCount,
      },
      {
        key: 'collector',
        header: 'Collector',
        cell: (row) => <CollectorStatus status={row.collectorStatus} />,
        sortValue: (row) => row.collectorStatus,
      },
      {
        key: 'lastScan',
        header: 'Last Scan',
        cell: (row) => (
          <span className="font-mono text-[11px] text-muted tabular-nums">
            {formatDateTime(row.lastScan)}
          </span>
        ),
        sortValue: (row) => Date.parse(row.lastScan),
      },
      {
        key: 'link',
        header: '',
        cell: (row) => (
          <Link
            href={`/environments/${encodeURIComponent(row.key)}`}
            className="focus-ring inline-flex items-center gap-1 rounded font-mono text-[11px] text-[var(--brand-accent)] hover:underline"
          >
            Inspect
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Environments"
        subtitle="One row per service and environment observed in captured snapshots and drift reports."
        actions={<DateRangeSelector value={range} onChange={setRange} />}
      />

      {dataMode === 'fallback' && apiError && (
        <ErrorState message={apiError} onRetry={() => void refreshAll()} />
      )}

      <SectionHeading
        title="Observed Environment Inventory"
        description="Collector health is reported as UNKNOWN until a collector registry API is available."
        actions={
          <SelectFilter
            value={health}
            onChange={setHealth}
            ariaLabel="Filter by health"
            options={[
              { value: 'all', label: 'All health states' },
              { value: 'HEALTHY', label: 'Healthy' },
              { value: 'DRIFT', label: 'Drift' },
              { value: 'CRITICAL', label: 'Critical' },
              { value: 'UNKNOWN', label: 'Unknown' },
            ]}
          />
        }
      />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : environments.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No environments observed"
          description="Ingest snapshots to populate the environment inventory."
          action={
            <Link
              href="/demo"
              className="focus-ring inline-flex h-8 items-center rounded-md bg-brand-primary px-3 text-xs font-medium text-white"
            >
              Run a demo simulation
            </Link>
          }
        />
      ) : (
        <DataTable
          rows={environments}
          columns={columns}
          rowKey={(row) => row.key}
          filter={(row) => health === 'all' || row.healthStatus === health}
          searchPlaceholder="Search service, environment, or source…"
          pageSize={10}
        />
      )}
    </div>
  );
}
