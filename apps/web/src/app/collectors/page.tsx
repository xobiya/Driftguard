'use client';

import Link from 'next/link';
import { useDrift } from '@/context/DriftContext';
import { deriveEnvironments } from '@/lib/derived';
import { formatDateTime } from '@/lib/format';
import { PageHeader, SectionHeading } from '@/components/ui/PageHeader';
import { CollectorStatus } from '@/components/ui/StatusPrimitives';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { UnavailablePanel } from '@/components/ui/UnavailablePanel';
import { EmptyState, TableSkeleton } from '@/components/ui/StateViews';

interface SourceRow {
  key: string;
  sourceLabel: string;
  lastScan: string;
  collectorStatus: 'UNKNOWN';
}

export default function CollectorsPage() {
  const { snapshots, reports, loading } = useDrift();
  const rows: SourceRow[] = deriveEnvironments(snapshots, reports).map((e) => ({
    key: e.key,
    sourceLabel: e.sourceLabel,
    lastScan: e.lastScan,
    collectorStatus: 'UNKNOWN',
  }));

  const columns: DataTableColumn<SourceRow>[] = [
    {
      key: 'key',
      header: 'Service / Environment',
      cell: (row) => <span className="font-mono text-xs text-ink">{row.key}</span>,
      sortValue: (row) => row.key,
    },
    {
      key: 'source',
      header: 'Observed Source',
      cell: (row) => <span className="font-mono text-[11px] text-secondary">{row.sourceLabel}</span>,
      sortValue: (row) => row.sourceLabel,
      searchValue: (row) => row.sourceLabel,
    },
    {
      key: 'collector',
      header: 'Collector Health',
      cell: (row) => <CollectorStatus status={row.collectorStatus} />,
      sortValue: (row) => row.collectorStatus,
    },
    {
      key: 'lastScan',
      header: 'Last Snapshot',
      cell: (row) => (
        <span className="font-mono text-[11px] text-muted tabular-nums">
          {formatDateTime(row.lastScan)}
        </span>
      ),
      sortValue: (row) => Date.parse(row.lastScan),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Collectors"
        subtitle="Snapshot sources inferred from ingested environment data."
      />

      <UnavailablePanel
        title="Collector registry and heartbeat monitoring are not available"
        description="There is no collector registration, status, or heartbeat endpoint in the current backend, so collector health is intentionally reported as UNKNOWN. Registering or restarting collectors is not exposed."
        action={
          <Link
            href="/baselines"
            className="focus-ring inline-flex h-8 items-center rounded-md border border-hairline px-3 text-xs font-medium text-secondary hover:bg-hover hover:text-ink"
          >
            Manage baselines instead
          </Link>
        }
      />

      <SectionHeading
        title="Observed Snapshot Sources"
        description="Derived from snapshot source labels; not a live collector registry."
      />

      {loading ? (
        <TableSkeleton rows={4} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No snapshot sources observed"
          description="Ingest an environment snapshot to see a source label here."
        />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.key}
          searchPlaceholder="Search sources…"
          pageSize={10}
        />
      )}
    </div>
  );
}
