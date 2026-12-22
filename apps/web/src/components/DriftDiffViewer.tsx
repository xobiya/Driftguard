'use client';

import { Fragment, useMemo, useState } from 'react';
import {
  DriftItem,
  InspectorGroup,
  parseTagVersion,
  toInspectorGroup,
} from '@driftguard/contracts';
import { CopyButton, SeverityBadge } from './StatusBadge';
import { SearchInput } from './ui/FilterToolbar';
import { EmptyState } from './ui/StateViews';
import { cn } from './ui/cn';

const GROUPS: Array<'ALL' | InspectorGroup> = [
  'ALL',
  'runtime',
  'dependencies',
  'config',
  'integrity',
];
type SeverityTier = 'critical' | 'high' | 'medium' | 'low';
const TIERS: Array<'ALL' | SeverityTier> = ['ALL', 'critical', 'high', 'medium', 'low'];

function itemTier(item: DriftItem): SeverityTier {
  if (item.severity === 'CRITICAL') return 'critical';
  if (item.severity === 'WARNING') return 'high';
  return /optional|env|debug|otel|log|metadata/i.test(item.path) ? 'low' : 'medium';
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function getSemverDeltaBadge(item: DriftItem): string | null {
  if (typeof item.baselineValue !== 'string' || typeof item.targetValue !== 'string') {
    return null;
  }
  if (!item.path.endsWith('.tag') && !item.path.endsWith('.version')) {
    return null;
  }
  const b = parseTagVersion(item.baselineValue);
  const t = parseTagVersion(item.targetValue);
  if (!b.comparable || !t.comparable) return 'tag changed';
  if (b.major !== t.major) return `major ${b.major} → ${t.major}`;
  if (b.minor !== t.minor) return `minor ${b.minor} → ${t.minor}`;
  if (b.patch !== t.patch) return `patch ${b.patch} → ${t.patch}`;
  return 'variant/pre';
}

export function DriftDiffViewer({
  items,
  envIgnorePatterns = [],
}: {
  items: DriftItem[];
  envIgnorePatterns?: string[];
}) {
  const [tierFilter, setTierFilter] = useState<'ALL' | SeverityTier>('ALL');
  const [groupFilter, setGroupFilter] = useState<'ALL' | InspectorGroup>('ALL');
  const [viewMode, setViewMode] = useState<'split' | 'unified'>('split');
  const [query, setQuery] = useState('');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (tierFilter !== 'ALL' && itemTier(item) !== tierFilter) return false;
      if (groupFilter !== 'ALL' && toInspectorGroup(item.category) !== groupFilter) return false;
      if (q && !`${item.path} ${item.remediationHint ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [groupFilter, items, query, tierFilter]);

  return (
    <div className="space-y-4">
      {envIgnorePatterns.length > 0 && (
        <div className="dg-elevated flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-secondary">
          <span>
            Noisy env-key ignore rules active:{' '}
            <span className="font-mono text-ink">{envIgnorePatterns.join(', ')}</span>
          </span>
          <span className="font-mono text-[11px] text-muted">Plaintext secrets are never stored</span>
        </div>
      )}

      <div className="dg-panel flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {GROUPS.map((grp) => {
            const count =
              grp === 'ALL'
                ? items.length
                : items.filter((i) => toInspectorGroup(i.category) === grp).length;
            const active = groupFilter === grp;
            return (
              <button
                key={grp}
                type="button"
                onClick={() => setGroupFilter(grp)}
                aria-pressed={active}
                className={cn(
                  'focus-ring rounded-md px-2.5 py-1 text-xs font-medium capitalize transition tabular-nums',
                  active
                    ? 'bg-[var(--brand-soft)] text-[var(--brand-accent)] shadow-[inset_0_0_0_1px_var(--status-info-border)]'
                    : 'border border-hairline text-muted hover:bg-hover hover:text-ink',
                )}
              >
                {grp} <span className="font-mono opacity-70">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Filter path…"
            ariaLabel="Filter drift findings by path"
            className="w-44"
          />
          <div
            className="flex items-center gap-0.5 rounded-md border border-hairline bg-elevated p-0.5"
            aria-label="Severity tier filters"
          >
            {TIERS.map((tier) => {
              const count =
                tier === 'ALL' ? items.length : items.filter((i) => itemTier(i) === tier).length;
              const active = tierFilter === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  title={
                    tier === 'low'
                      ? 'Low: informational env, log, or metadata drift'
                      : tier === 'medium'
                        ? 'Medium: other informational drift'
                        : undefined
                  }
                  onClick={() => setTierFilter(tier)}
                  aria-pressed={active}
                  className={cn(
                    'focus-ring rounded px-2 py-1 font-mono text-[11px] font-medium capitalize tabular-nums transition',
                    active ? 'bg-brand-primary text-white' : 'text-muted hover:text-ink',
                  )}
                >
                  {tier} <span className="opacity-70">{count}</span>
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center gap-0.5 rounded-md border border-hairline bg-elevated p-0.5"
            aria-label="Diff view mode"
          >
            {(['split', 'unified'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                aria-pressed={viewMode === mode}
                className={cn(
                  'focus-ring rounded px-2 py-1 text-[11px] font-medium capitalize',
                  viewMode === mode ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={items.length === 0 ? 'Zero drift detected' : 'No findings match these filters'}
          description={
            items.length === 0
              ? 'Target snapshot aligns cleanly with the golden baseline.'
              : 'Adjust the group, tier, or path filter to see more findings.'
          }
        />
      ) : (
        <div className="dg-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="dg-table-head border-b border-hairline text-[11px] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">Severity</th>
                  <th className="px-4 py-2.5">Identifier / Path</th>
                  {viewMode === 'split' ? (
                    <>
                      <th className="px-4 py-2.5">Golden Baseline</th>
                      <th className="px-4 py-2.5">Latest Snapshot</th>
                    </>
                  ) : (
                    <th className="px-4 py-2.5">Delta</th>
                  )}
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {filtered.map((item, idx) => {
                  const rowKey = `${item.path}-${idx}`;
                  const isExpanded = expandedRow === rowKey;
                  const deltaBadge = getSemverDeltaBadge(item);
                  return (
                    <Fragment key={rowKey}>
                      <tr
                        tabIndex={0}
                        role="button"
                        aria-expanded={isExpanded}
                        aria-label={`${item.path}, ${item.severity}. Press Enter to ${
                          isExpanded ? 'collapse' : 'expand'
                        } details.`}
                        onClick={() => setExpandedRow(isExpanded ? null : rowKey)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setExpandedRow(isExpanded ? null : rowKey);
                          }
                        }}
                        className="focus-ring cursor-pointer transition-colors hover:bg-hover"
                      >
                        <td className="px-4 py-3">
                          <SeverityBadge severity={item.severity} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-medium text-ink">{item.path}</span>
                            {deltaBadge && (
                              <span className="rounded border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--status-warning-text)]">
                                {deltaBadge}
                              </span>
                            )}
                          </div>
                        </td>
                        {viewMode === 'split' ? (
                          <>
                            <td className="px-4 py-3 font-mono text-xs text-[var(--status-healthy-text)] tabular-nums">
                              {formatValue(item.baselineValue)}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-[var(--status-critical-text)] tabular-nums">
                              {formatValue(item.targetValue)}
                            </td>
                          </>
                        ) : (
                          <td className="px-4 py-3 font-mono text-xs tabular-nums">
                            <span className="text-[var(--status-healthy-text)]">
                              - {formatValue(item.baselineValue)}
                            </span>
                            <span className="mx-2 text-muted">→</span>
                            <span className="text-[var(--status-critical-text)]">
                              + {formatValue(item.targetValue)}
                            </span>
                          </td>
                        )}
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <CopyButton value={item.path} label="Copy key" />
                            <span className="font-mono text-xs text-muted">
                              {isExpanded ? '−' : '+'}
                            </span>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="dg-table-head">
                          <td colSpan={viewMode === 'split' ? 5 : 4} className="px-4 py-3">
                            <div className="grid gap-3 md:grid-cols-2">
                              <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                  Remediation Hint
                                </p>
                                <p className="mt-1 text-xs text-secondary">
                                  {item.remediationHint ?? 'No remediation hint provided.'}
                                </p>
                              </div>
                              <div>
                                <div className="flex items-center justify-between">
                                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                    Raw Diff Payload
                                  </p>
                                  <CopyButton
                                    value={JSON.stringify(item, null, 2)}
                                    label="Copy JSON"
                                  />
                                </div>
                                <pre className="dg-code mt-1 overflow-x-auto rounded-md p-2 font-mono text-[11px]">
                                  {JSON.stringify(
                                    {
                                      category: item.category,
                                      baselineValue: item.baselineValue,
                                      targetValue: item.targetValue,
                                    },
                                    null,
                                    2,
                                  )}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
