'use client';

import { useMemo, useState } from 'react';
import { DataTable, type DataTableColumn } from './DataTable';
import { SelectFilter } from './FilterToolbar';
import { ComparisonStatusBadge, SeverityBadge } from './StatusPrimitives';
import type { ComparisonRow } from '@/lib/derived';

const CATEGORY_LABELS: Record<ComparisonRow['category'], string> = {
  runtime: 'Runtime',
  container: 'Container',
  dependency: 'Dependency',
  config: 'Config',
  integrity: 'Integrity',
};

const ENV_ORDER = ['dev', 'staging', 'prod'];

export function DriftComparisonPanel({
  rows,
  searchPlaceholder = 'Search configurations or values…',
  pageSize = 12,
  emptyMessage,
}: {
  rows: ComparisonRow[];
  searchPlaceholder?: string;
  pageSize?: number;
  emptyMessage?: string;
}) {
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');

  const environments = useMemo(() => {
    const keys = new Set<string>();
    for (const row of rows) {
      for (const env of Object.keys(row.values)) keys.add(env);
    }
    return Array.from(keys).sort((a, b) => {
      const ai = ENV_ORDER.indexOf(a);
      const bi = ENV_ORDER.indexOf(b);
      if (ai !== -1 && bi !== -1) return ai - bi;
      if (ai !== -1) return -1;
      if (bi !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [rows]);

  const columns: DataTableColumn<ComparisonRow>[] = useMemo(
    () => [
      {
        key: 'configuration',
        header: 'Configuration',
        cell: (row) => (
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-medium text-ink" title={row.configuration}>
              {row.configuration}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">{CATEGORY_LABELS[row.category]}</p>
          </div>
        ),
        sortValue: (row) => `${row.category}:${row.configuration}`,
        searchValue: (row) => `${row.configuration} ${CATEGORY_LABELS[row.category]} ${row.details}`,
      },
      {
        key: 'status',
        header: 'Status',
        cell: (row) => <ComparisonStatusBadge status={row.status} />,
        sortValue: (row) => row.status,
        searchValue: (row) => row.status,
      },
      ...environments.map<DataTableColumn<ComparisonRow>>((env) => ({
        key: `env-${env}`,
        header: env.toUpperCase(),
        cell: (row) => (
          <span
            className="block max-w-[240px] truncate font-mono text-[11px] text-secondary"
            title={row.values[env] ?? 'Not present'}
          >
            {row.values[env] ?? '—'}
          </span>
        ),
        sortValue: (row) => row.values[env] ?? '',
        searchValue: (row) => row.values[env] ?? '',
      })),
      {
        key: 'severity',
        header: 'Severity',
        cell: (row) => <SeverityBadge severity={row.severity} />,
        sortValue: (row) => row.severity,
        searchValue: (row) => row.severity,
      },
    ],
    [environments],
  );

  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      searchPlaceholder={searchPlaceholder}
      filter={(row) =>
        (category === 'all' || row.category === category) &&
        (status === 'all' || row.status === status)
      }
      toolbar={
        <>
          <SelectFilter
            value={category}
            onChange={setCategory}
            ariaLabel="Filter by category"
            options={[
              { value: 'all', label: 'All categories' },
              ...Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
          <SelectFilter
            value={status}
            onChange={setStatus}
            ariaLabel="Filter by comparison status"
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'DIFFERENT', label: 'Different' },
              { value: 'MISSING', label: 'Missing' },
              { value: 'EXTRA', label: 'Extra' },
              { value: 'MATCH', label: 'Match' },
            ]}
          />
        </>
      }
      pageSize={pageSize}
      emptyMessage={emptyMessage ?? 'No configuration rows match the current filters.'}
    />
  );
}
