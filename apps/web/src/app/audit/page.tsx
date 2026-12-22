'use client';

import { useMemo, useState } from 'react';

import { useDrift } from '@/context/DriftContext';
import { filterByDateRange } from '@/lib/derived';
import { formatDateTime } from '@/lib/format';
import type { AuditLogRecord } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { DateRangeSelector, type DateRange } from '@/components/ui/FilterToolbar';
import { EmptyState, TableSkeleton } from '@/components/ui/StateViews';
import { CopyButton } from '@/components/StatusBadge';

export default function AuditPage() {
  const { auditLogs, loading } = useDrift();
  const [range, setRange] = useState<DateRange>('all');

  const rows = useMemo(
    () => filterByDateRange(auditLogs, (l) => l.createdAt, range),
    [auditLogs, range],
  );

  const columns: DataTableColumn<AuditLogRecord>[] = useMemo(
    () => [
      {
        key: 'createdAt',
        header: 'Timestamp',
        cell: (log) => (
          <span className="font-mono text-[11px] text-muted tabular-nums">
            {formatDateTime(log.createdAt)}
          </span>
        ),
        sortValue: (log) => Date.parse(log.createdAt),
      },
      {
        key: 'action',
        header: 'Action',
        cell: (log) => (
          <span className="font-mono text-xs font-medium text-[var(--brand-accent)]">
            {log.action}
          </span>
        ),
        sortValue: (log) => log.action,
        searchValue: (log) => log.action,
      },
      {
        key: 'actor',
        header: 'Actor',
        cell: (log) => <span className="text-xs text-ink">{log.actor}</span>,
        sortValue: (log) => log.actor,
        searchValue: (log) => log.actor,
      },
      {
        key: 'role',
        header: 'Role',
        cell: (log) => <span className="font-mono text-[11px] text-muted">{log.role}</span>,
        sortValue: (log) => log.role,
        searchValue: (log) => log.role,
      },
      {
        key: 'entity',
        header: 'Entity',
        cell: (log) => (
          <span className="font-mono text-[11px] text-secondary">
            {log.entityType}:{log.entityId.slice(0, 8)}
          </span>
        ),
        sortValue: (log) => `${log.entityType}:${log.entityId}`,
        searchValue: (log) => `${log.entityType} ${log.entityId}`,
      },
      {
        key: 'metadata',
        header: 'Metadata',
        align: 'right',
        cell: (log) => <CopyButton value={JSON.stringify(log.metadata)} label="JSON" />,
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        subtitle="Immutable trail of snapshot ingestions, baseline promotions, gate evaluations, and policy edits."
        badge={
          <span className="rounded border border-hairline bg-elevated px-2 py-0.5 font-mono text-[11px] text-secondary tabular-nums">
            {rows.length} records
          </span>
        }
        actions={<DateRangeSelector value={range} onChange={setRange} />}
      />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No audit entries in this range"
          description="Adjust the time range or perform an action such as promoting a baseline or evaluating a gate."
        />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(log) => log.id}
          searchPlaceholder="Filter by action, actor, role, or entity…"
          initialSort={{ key: 'createdAt', direction: 'desc' }}
          pageSize={10}
        />
      )}
    </div>
  );
}
