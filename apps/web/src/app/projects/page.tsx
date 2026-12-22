'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { deriveProjects, type ProjectRow } from '@/lib/derived';
import { formatDateTime } from '@/lib/format';
import { PageHeader, SectionHeading } from '@/components/ui/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/StateViews';
import { UnavailablePanel } from '@/components/ui/UnavailablePanel';

export default function ProjectsPage() {
  const { snapshots, reports, baselines, dataMode, apiError, loading, refreshAll } = useDrift();
  const rows = deriveProjects(snapshots, reports, baselines);

  const columns: DataTableColumn<ProjectRow>[] = [
    {
      key: 'service',
      header: 'Service',
      cell: (row) => (
        <span className="font-mono text-xs font-medium text-ink">{row.service}</span>
      ),
      sortValue: (row) => row.service,
      searchValue: (row) => row.service,
    },
    {
      key: 'environments',
      header: 'Observed Environments',
      cell: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.environments.length === 0 ? (
            <span className="font-mono text-[11px] text-muted">—</span>
          ) : (
            row.environments.map((env) => (
              <span
                key={env}
                className="rounded border border-hairline bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-secondary"
              >
                {env}
              </span>
            ))
          )}
        </div>
      ),
      sortValue: (row) => row.environments.join(','),
      searchValue: (row) => row.environments.join(' '),
    },
    {
      key: 'snapshots',
      header: 'Snapshots',
      cell: (row) => <span className="font-mono text-xs text-secondary tabular-nums">{row.snapshotCount}</span>,
      sortValue: (row) => row.snapshotCount,
    },
    {
      key: 'reports',
      header: 'Reports',
      cell: (row) => <span className="font-mono text-xs text-secondary tabular-nums">{row.reportCount}</span>,
      sortValue: (row) => row.reportCount,
    },
    {
      key: 'baselines',
      header: 'Active Baselines',
      cell: (row) => <span className="font-mono text-xs text-secondary tabular-nums">{row.activeBaselines}</span>,
      sortValue: (row) => row.activeBaselines,
    },
    {
      key: 'lastSeen',
      header: 'Last Activity',
      cell: (row) => (
        <span className="font-mono text-[11px] text-muted tabular-nums">
          {formatDateTime(row.lastSeen)}
        </span>
      ),
      sortValue: (row) => Date.parse(row.lastSeen),
    },
    {
      key: 'link',
      header: '',
      cell: (row) =>
        row.environments[0] ? (
          <Link
            href={`/environments/${encodeURIComponent(`${row.service}/${row.environments[0]}`)}`}
            className="focus-ring inline-flex items-center gap-1 rounded font-mono text-[11px] text-[var(--brand-accent)] hover:underline"
          >
            Inspect <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects & Services"
        subtitle="Services grouped from real snapshot, report, and baseline records."
      />

      {dataMode === 'fallback' && apiError && (
        <ErrorState message={apiError} onRetry={() => void refreshAll()} />
      )}

      <SectionHeading
        title="Observed Services"
        description="Service names and counts are derived from API data — no project management entity exists in the backend yet."
      />

      {loading ? (
        <TableSkeleton rows={5} />
      ) : rows.length === 0 ? (
        <EmptyState title="No services observed" description="Ingest a snapshot to begin tracking services." />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.service}
          searchPlaceholder="Search services…"
          pageSize={10}
        />
      )}

      <UnavailablePanel
        title="Project workspace management is not available"
        description="Creating, editing, or archiving projects requires a backend projects API, which is not part of the current data model. The table above reflects services actually observed in monitoring data."
      />
    </div>
  );
}
