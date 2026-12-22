'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { ColumnVisibility, SearchInput } from './FilterToolbar';
import { cn } from './cn';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number | null | undefined;
  searchValue?: (row: T) => string;
  sortable?: boolean;
  align?: 'left' | 'right';
  headerClassName?: string;
  cellClassName?: string;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchPlaceholder = 'Search…',
  toolbar,
  filter,
  pageSize = 10,
  initialSort,
  emptyMessage = 'No records match the current filters.',
  onRowClick,
}: {
  rows: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string;
  searchPlaceholder?: string;
  toolbar?: ReactNode;
  filter?: (row: T) => boolean;
  pageSize?: number;
  initialSort?: { key: string; direction: 'asc' | 'desc' };
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(
    initialSort ?? null,
  );
  const [page, setPage] = useState(0);
  // Track hidden keys rather than visible keys so columns added while mounted
  // (e.g. dynamic environment columns) appear automatically without resetting
  // the user's existing visibility choices.
  const [hidden, setHidden] = useState<string[]>([]);

  const hideableColumns = columns.filter((c) => c.key !== columns[0]?.key);

  const processed = useMemo(() => {
    const q = query.trim().toLowerCase();
    let result = rows.filter((row) => (filter ? filter(row) : true));
    if (q) {
      result = result.filter((row) =>
        columns.some((column) =>
          (column.searchValue?.(row) ?? String(column.sortValue?.(row) ?? '')).toLowerCase().includes(q),
        ),
      );
    }
    if (sort) {
      const column = columns.find((c) => c.key === sort.key);
      if (column?.sortValue) {
        result = [...result].sort((a, b) => {
          const av = column.sortValue!(a);
          const bv = column.sortValue!(b);
          if (av === bv) return 0;
          if (av === null || av === undefined) return 1;
          if (bv === null || bv === undefined) return -1;
          const cmp = typeof av === 'number' && typeof bv === 'number'
            ? av - bv
            : String(av).localeCompare(String(bv));
          return sort.direction === 'asc' ? cmp : -cmp;
        });
      }
    }
    return result;
  }, [columns, filter, query, rows, sort]);

  const totalPages = Math.max(1, Math.ceil(processed.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = processed.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const shown = columns.filter((c) => !hidden.includes(c.key));

  const toggleSort = (key: string) => {
    setPage(0);
    setSort((prev) =>
      prev?.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    );
  };

  const toggleColumn = (key: string) => {
    setHidden((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  return (
    <div className="dg-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-3">
        <SearchInput
          value={query}
          onChange={(v) => {
            setQuery(v);
            setPage(0);
          }}
          placeholder={searchPlaceholder}
          className="w-full max-w-xs"
        />
        <div className="flex flex-wrap items-center gap-2">
          {toolbar}
          <ColumnVisibility
            columns={hideableColumns.map((c) => ({ key: c.key, label: c.header }))}
            visible={hideableColumns
              .filter((c) => !hidden.includes(c.key))
              .map((c) => c.key)}
            onToggle={toggleColumn}
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead className="dg-table-head border-b border-hairline text-[11px] font-semibold uppercase tracking-wider">
            <tr>
              {shown.map((column) => {
                const sorted = sort?.key === column.key;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={
                      sorted ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined
                    }
                    className={cn(
                      'whitespace-nowrap px-4 py-2.5',
                      column.align === 'right' && 'text-right',
                      column.headerClassName,
                    )}
                  >
                    {column.sortable && column.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className="focus-ring inline-flex items-center gap-1 uppercase tracking-wider hover:text-ink"
                      >
                        {column.header}
                        {sorted ? (
                          sort.direction === 'asc' ? (
                            <ArrowUp className="h-3 w-3" />
                          ) : (
                            <ArrowDown className="h-3 w-3" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-50" />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {pageRows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'transition-colors hover:bg-hover',
                  onRowClick && 'cursor-pointer',
                )}
              >
                {shown.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      'px-4 py-3 align-middle',
                      column.align === 'right' && 'text-right',
                      column.cellClassName,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
            {pageRows.length === 0 && (
              <tr>
                <td colSpan={shown.length} className="px-4 py-10 text-center text-[13px] text-muted">
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline px-4 py-2.5 text-xs text-muted">
        <span className="tabular-nums">
          {processed.length === 0
            ? '0 results'
            : `${safePage * pageSize + 1}–${Math.min((safePage + 1) * pageSize, processed.length)} of ${processed.length}`}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage(safePage - 1)}
            aria-label="Previous page"
            className="focus-ring flex h-7 w-7 items-center justify-center rounded border border-hairline hover:bg-hover disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="px-1 font-mono tabular-nums">
            {safePage + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage(safePage + 1)}
            aria-label="Next page"
            className="focus-ring flex h-7 w-7 items-center justify-center rounded border border-hairline hover:bg-hover disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
