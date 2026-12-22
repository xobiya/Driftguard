'use client';

import { Calendar, Columns3, Search, X } from 'lucide-react';
import { cn } from './cn';

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className,
  ariaLabel = 'Search',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="dg-input h-8 w-full pl-8 pr-3 text-[13px]"
      />
    </div>
  );
}

export function SelectFilter({
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={ariaLabel}
      className={cn('dg-input focus-ring h-8 px-2.5 text-xs', className)}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export type DateRange = '24h' | '7d' | '30d' | 'all';

export function DateRangeSelector({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (value: DateRange) => void;
}) {
  return (
    <div className="relative inline-flex items-center">
      <Calendar
        className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted"
        aria-hidden="true"
      />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as DateRange)}
        aria-label="Date range"
        className="dg-input focus-ring h-8 appearance-none pl-8 pr-7 text-xs"
      >
        <option value="24h">Last 24 hours</option>
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
        <option value="all">All time</option>
      </select>
      <span className="pointer-events-none absolute right-2.5 text-[10px] text-muted">▾</span>
    </div>
  );
}

export function ColumnVisibility<T extends string>({
  columns,
  visible,
  onToggle,
}: {
  columns: Array<{ key: T; label: string }>;
  visible: T[];
  onToggle: (key: T) => void;
}) {
  return (
    <details className="relative">
      <summary
        className="focus-ring flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-md border border-hairline bg-surface px-2.5 text-xs text-secondary hover:bg-hover hover:text-ink [&::-webkit-details-marker]:hidden"
        aria-label="Column visibility"
      >
        <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Columns</span>
      </summary>
      <div className="absolute right-0 z-30 mt-1.5 w-48 rounded-md border border-hairline bg-elevated p-1.5 shadow-panel">
        <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
          Visible columns
        </p>
        {columns.map((column) => (
          <label
            key={column.key}
            className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-secondary hover:bg-hover"
          >
            <input
              type="checkbox"
              checked={visible.includes(column.key)}
              onChange={() => onToggle(column.key)}
              className="h-3.5 w-3.5 accent-[var(--brand-primary)]"
            />
            {column.label}
          </label>
        ))}
      </div>
    </details>
  );
}

export function FilterToolbar({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

export function ActiveFilterChip({
  label,
  onClear,
}: {
  label: string;
  onClear: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="focus-ring inline-flex items-center gap-1 rounded border border-hairline bg-elevated px-2 py-1 font-mono text-[11px] text-secondary hover:text-ink"
      aria-label={`Clear filter ${label}`}
    >
      {label}
      <X className="h-3 w-3" />
    </button>
  );
}
