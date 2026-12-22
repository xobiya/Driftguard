'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { filterByDateRange } from '@/lib/derived';
import { formatDateTime } from '@/lib/format';
import { PageHeader, SectionHeading } from '@/components/ui/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { DateRangeSelector, SelectFilter, type DateRange } from '@/components/ui/FilterToolbar';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/StateViews';
import type { EnvironmentSnapshot } from '@driftguard/contracts';

export default function SnapshotsPage() {
  const { snapshots, dataMode, apiError, loading, refreshAll } = useDrift();
  const [range, setRange] = useState<DateRange>('all');
  const [service, setService] = useState('all');

  const services = useMemo(
    () => Array.from(new Set(snapshots.map((s) => s.service))).sort(),
    [snapshots],
  );
  const rows = useMemo(
    () =>
      filterByDateRange(snapshots, (s) => s.capturedAt, range).filter(
        (s) => service === 'all' || s.service === service,
      ),
    [range, service, snapshots],
  );

  const columns: DataTableColumn<EnvironmentSnapshot>[] = useMemo(
    () => [
      {
        key: 'key',
        header: 'Service / Environment',
        cell: (row) => (
          <Link
            href={`/environments/${encodeURIComponent(`${row.service}/${row.environment}`)}`}
            className="focus-ring rounded font-mono text-xs font-medium text-ink hover:text-[var(--brand-accent)]"
          >
            {row.service}/{row.environment}
          </Link>
        ),
        sortValue: (row) => `${row.service}/${row.environment}`,
        searchValue: (row) => `${row.service}/${row.environment}`,
      },
      {
        key: 'source',
        header: 'Source Label',
        cell: (row) => (
          <span className="font-mono text-[11px] text-secondary" title={row.sourceLabel}>
            {row.sourceLabel}
          </span>
        ),
        sortValue: (row) => row.sourceLabel,
        searchValue: (row) => row.sourceLabel,
      },
      {
        key: 'runtime',
        header: 'OS / Node',
        cell: (row) => (
          <span className="font-mono text-[11px] text-secondary">
            {row.runtime.os} · {row.runtime.nodeVersion ?? '—'}
          </span>
        ),
        sortValue: (row) => row.runtime.os,
        searchValue: (row) => `${row.runtime.os} ${row.runtime.nodeVersion ?? ''}`,
      },
      {
        key: 'inventory',
        header: 'Inventory',
        cell: (row) => (
          <span className="font-mono text-[11px] text-secondary tabular-nums">
            {row.containers.length}c · {row.dependencies.length}d · {row.envKeys.length}e ·{' '}
            {Object.keys(row.integrityManifest ?? {}).length}h
          </span>
        ),
        sortValue: (row) => row.containers.length + row.dependencies.length,
      },
      {
        key: 'capturedAt',
        header: 'Captured At',
        cell: (row) => (
          <span className="font-mono text-[11px] text-muted tabular-nums">
            {formatDateTime(row.capturedAt)}
          </span>
        ),
        sortValue: (row) => Date.parse(row.capturedAt),
      },
      {
        key: 'link',
        header: '',
        cell: (row) => (
          <Link
            href={`/environments/${encodeURIComponent(`${row.service}/${row.environment}`)}`}
            className="focus-ring inline-flex items-center gap-1 rounded font-mono text-[11px] text-[var(--brand-accent)] hover:underline"
          >
            Details <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Snapshots"
        subtitle="Versioned environment snapshots captured from the ingestion API."
        actions={
          <>
            <DateRangeSelector value={range} onChange={setRange} />
            <SelectFilter
              value={service}
              onChange={setService}
              ariaLabel="Filter by service"
              options={[
                { value: 'all', label: 'All services' },
                ...services.map((s) => ({ value: s, label: s })),
              ]}
            />
          </>
        }
      />

      {dataMode === 'fallback' && apiError && (
        <ErrorState message={apiError} onRetry={() => void refreshAll()} />
      )}

      <SectionHeading
        title="Captured Snapshot History"
        description="Each row represents an immutable snapshot record returned by /api/snapshots."
      />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No snapshots in this range"
          description="Adjust the time range or ingest a new environment snapshot."
        />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          searchPlaceholder="Search snapshots…"
          pageSize={10}
        />
      )}
    </div>
  );
}
