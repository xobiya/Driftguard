'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { filterByDateRange } from '@/lib/derived';
import { formatDateTime } from '@/lib/format';
import type { ReportRecord } from '@/lib/api';
import { PageHeader, SectionHeading } from '@/components/ui/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { DateRangeSelector, SelectFilter, type DateRange } from '@/components/ui/FilterToolbar';
import { GateBadge } from '@/components/ui/StatusPrimitives';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/StateViews';

export default function ReportsPage() {
  const { reports, services, dataMode, apiError, loading, refreshAll } = useDrift();
  const [range, setRange] = useState<DateRange>('all');
  const [service, setService] = useState('all');
  const [decision, setDecision] = useState('all');

  const rows = useMemo(
    () =>
      filterByDateRange(reports, (r) => r.comparedAt, range).filter(
        (r) =>
          (service === 'all' || r.service === service) &&
          (decision === 'all' || (decision === 'PENDING' ? !r.gateDecision : r.gateDecision === decision)),
      ),
    [decision, range, reports, service],
  );

  const columns: DataTableColumn<ReportRecord>[] = useMemo(
    () => [
      {
        key: 'gate',
        header: 'Gate',
        cell: (row) => <GateBadge status={row.gateDecision} compact />,
        sortValue: (row) => row.gateDecision ?? 'PENDING',
      },
      {
        key: 'service',
        header: 'Service',
        cell: (row) => <span className="font-mono text-xs font-medium text-ink">{row.service}</span>,
        sortValue: (row) => row.service,
        searchValue: (row) => row.service,
      },
      {
        key: 'comparison',
        header: 'Comparison',
        cell: (row) => (
          <span className="font-mono text-[11px] text-secondary">
            {row.baselineEnv} → {row.targetEnv}
          </span>
        ),
        sortValue: (row) => `${row.baselineEnv} → ${row.targetEnv}`,
      },
      {
        key: 'tag',
        header: 'Tag / Commit',
        cell: (row) => (
          <span className="font-mono text-[11px] text-secondary">
            {row.imageTag ?? row.targetId.slice(0, 7)} @{row.commit ?? 'live'}
          </span>
        ),
        sortValue: (row) => row.imageTag ?? '',
        searchValue: (row) => `${row.imageTag ?? ''} ${row.commit ?? ''}`,
      },
      {
        key: 'counts',
        header: 'Findings',
        cell: (row) => (
          <span className="font-mono text-xs tabular-nums">
            <span className="text-[var(--status-critical-text)]">{row.criticalCount}C</span>{' '}
            <span className="text-[var(--status-warning-text)]">{row.warningCount}W</span>{' '}
            <span className="text-muted">{row.infoCount}I</span>
          </span>
        ),
        sortValue: (row) => row.totalCount,
      },
      {
        key: 'comparedAt',
        header: 'Compared At',
        cell: (row) => (
          <span className="font-mono text-[11px] text-muted tabular-nums">
            {formatDateTime(row.comparedAt)}
          </span>
        ),
        sortValue: (row) => Date.parse(row.comparedAt),
      },
      {
        key: 'action',
        header: '',
        cell: (row) => (
          <Link
            href={`/inspector?reportId=${row.id}`}
            className="focus-ring inline-flex items-center gap-1 rounded font-mono text-[11px] text-[var(--brand-accent)] hover:underline"
          >
            Inspect <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Drift Reports"
        subtitle="Comparison reports generated between a golden baseline and a target snapshot, including gate verdicts."
        actions={<DateRangeSelector value={range} onChange={setRange} />}
      />

      {dataMode === 'fallback' && apiError && (
        <ErrorState message={apiError} onRetry={() => void refreshAll()} />
      )}

      <SectionHeading
        title="Report History"
        description="Export and report-delivery endpoints are not yet exposed by the backend."
        actions={
          <>
            <SelectFilter
              value={service}
              onChange={setService}
              ariaLabel="Filter by service"
              options={[
                { value: 'all', label: 'All services' },
                ...services.map((s) => ({ value: s, label: s })),
              ]}
            />
            <SelectFilter
              value={decision}
              onChange={setDecision}
              ariaLabel="Filter by gate decision"
              options={[
                { value: 'all', label: 'All decisions' },
                { value: 'PASS', label: 'PASS' },
                { value: 'WARN', label: 'WARN' },
                { value: 'BLOCK', label: 'BLOCK' },
                { value: 'PENDING', label: 'PENDING' },
              ]}
            />
          </>
        }
      />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No reports in this range"
          description="Run a gate evaluation or demo simulation to generate drift reports."
        />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          searchPlaceholder="Search reports…"
          pageSize={10}
          initialSort={{ key: 'comparedAt', direction: 'desc' }}
        />
      )}
    </div>
  );
}
