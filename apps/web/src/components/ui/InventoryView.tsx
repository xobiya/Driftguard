'use client';

import { useMemo, useState } from 'react';
import { useDrift } from '@/context/DriftContext';
import { deriveInventory, type InventoryRow } from '@/lib/derived';
import { PageHeader } from './PageHeader';
import { DataTable, type DataTableColumn } from './DataTable';
import { SelectFilter } from './FilterToolbar';
import { ComparisonStatusBadge } from './StatusPrimitives';
import { EmptyState, ErrorState, TableSkeleton } from './StateViews';

export function InventoryView({
  title,
  subtitle,
  category,
}: {
  title: string;
  subtitle: string;
  category: 'container' | 'dependency';
}) {
  const { snapshots, services, service, dataMode, apiError, loading, refreshAll } = useDrift();
  const [scope, setScope] = useState<string>(service);

  const filteredSnapshots = useMemo(
    () => snapshots.filter((s) => scope === 'all' || s.service === scope),
    [scope, snapshots],
  );
  const rows = useMemo(
    () => deriveInventory(filteredSnapshots, category),
    [category, filteredSnapshots],
  );

  const environments = useMemo(() => {
    const keys = new Set<string>();
    for (const row of rows) for (const key of Object.keys(row.values)) keys.add(key);
    return Array.from(keys).sort();
  }, [rows]);

  const columns: DataTableColumn<InventoryRow>[] = useMemo(
    () => [
      {
        key: 'name',
        header: category === 'container' ? 'Container' : 'Dependency',
        cell: (row) => <span className="font-mono text-xs font-medium text-ink">{row.name}</span>,
        sortValue: (row) => row.name,
        searchValue: (row) => row.name,
      },
      {
        key: 'status',
        header: 'Consistency',
        cell: (row) => <ComparisonStatusBadge status={row.status} />,
        sortValue: (row) => row.status,
      },
      ...environments.map<DataTableColumn<InventoryRow>>((env) => ({
        key: `env-${env}`,
        header: env.toUpperCase(),
        cell: (row) => (
          <span
            className="block max-w-[220px] truncate font-mono text-[11px] text-secondary"
            title={row.values[env] ?? 'Not present'}
          >
            {row.values[env] ?? '—'}
          </span>
        ),
        sortValue: (row) => row.values[env] ?? '',
        searchValue: (row) => row.values[env] ?? '',
      })),
    ],
    [category, environments],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <SelectFilter
            value={scope}
            onChange={setScope}
            ariaLabel="Filter by service"
            options={[
              { value: 'all', label: 'All services' },
              ...services.map((s) => ({ value: s, label: s })),
            ]}
          />
        }
      />

      {dataMode === 'fallback' && apiError && (
        <ErrorState message={apiError} onRetry={() => void refreshAll()} />
      )}

      {loading ? (
        <TableSkeleton rows={6} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={`No ${category} entries recorded`}
          description="Ingest snapshots containing this inventory category to populate the view."
        />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.name}
          searchPlaceholder={`Search ${category}…`}
          pageSize={12}
        />
      )}
    </div>
  );
}
