'use client';

import { Fragment, useMemo, useState } from 'react';
import {
  DriftItem,
  InspectorGroup,
  parseTagVersion,
  toInspectorGroup,
} from '@driftguard/contracts';
import { CopyButton, SeverityBadge } from './StatusBadge';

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
  // INFO findings are split into medium/low so the four requested tiers are actionable.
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
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (tierFilter !== 'ALL' && itemTier(item) !== tierFilter) return false;
      if (groupFilter !== 'ALL' && toInspectorGroup(item.category) !== groupFilter) return false;
      return true;
    });
  }, [items, tierFilter, groupFilter]);

  return (
    <div className="space-y-4">
      {envIgnorePatterns.length > 0 && (
        <div className="dg-elevated flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs dg-text-muted">
          <span>
            Noisy env-key ignore rules active:{' '}
            <span className="font-mono dg-text">{envIgnorePatterns.join(', ')}</span>
          </span>
          <span className="font-mono text-[11px] dg-text-muted">
            Plaintext secrets are never stored
          </span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
                className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition tabular-nums ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-400'
                    : 'border dg-hairline dg-text-muted dg-row-hover hover:dg-text'
                }`}
              >
                {grp} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1 rounded-lg border dg-hairline p-0.5"
            aria-label="Severity tier filters"
          >
            {TIERS.map((tier) => {
              const count =
                tier === 'ALL' ? items.length : items.filter((i) => itemTier(i) === tier).length;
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
                  className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-medium capitalize transition tabular-nums ${
                    tierFilter === tier
                      ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white'
                      : 'dg-text-muted hover:dg-text'
                  }`}
                >
                  {tier} <span className="opacity-60">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 rounded-lg border dg-hairline p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                viewMode === 'split'
                  ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white'
                  : 'dg-text-muted'
              }`}
            >
              Split
            </button>
            <button
              type="button"
              onClick={() => setViewMode('unified')}
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                viewMode === 'unified'
                  ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white'
                  : 'dg-text-muted'
              }`}
            >
              Unified
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="dg-panel py-12 text-center">
          <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
            Zero drift detected
          </p>
          <p className="mt-1 text-xs dg-text-muted">
            Target snapshot aligns cleanly with the golden baseline for the selected filters.
          </p>
        </div>
      ) : (
        <div className="dg-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="dg-table-head border-b dg-hairline text-[11px] font-semibold uppercase tracking-wider">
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
              <tbody className="divide-y dg-hairline">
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
                        className="focus-ring cursor-pointer transition dg-row-hover"
                      >
                        <td className="px-4 py-3">
                          <SeverityBadge severity={item.severity} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-medium dg-text">
                              {item.path}
                            </span>
                            {deltaBadge && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-700 dark:text-amber-300">
                                {deltaBadge}
                              </span>
                            )}
                          </div>
                        </td>
                        {viewMode === 'split' ? (
                          <>
                            <td className="px-4 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400 tabular-nums">
                              {formatValue(item.baselineValue)}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-rose-700 dark:text-rose-400 tabular-nums">
                              {formatValue(item.targetValue)}
                            </td>
                          </>
                        ) : (
                          <td className="px-4 py-3 font-mono text-xs tabular-nums">
                            <span className="text-emerald-700 dark:text-emerald-400">
                              - {formatValue(item.baselineValue)}
                            </span>
                            <span className="mx-2 dg-text-muted">→</span>
                            <span className="text-rose-700 dark:text-rose-400">
                              + {formatValue(item.targetValue)}
                            </span>
                          </td>
                        )}
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <CopyButton value={item.path} label="Copy key" />
                            <span className="font-mono text-xs dg-text-muted">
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
                                <p className="text-[11px] font-semibold uppercase tracking-wider dg-text-muted">
                                  Remediation Hint
                                </p>
                                <p className="mt-1 text-xs dg-text-secondary">
                                  {item.remediationHint}
                                </p>
                              </div>
                              <div>
                                <div className="flex items-center justify-between">
                                  <p className="text-[11px] font-semibold uppercase tracking-wider dg-text-muted">
                                    Raw Diff Payload
                                  </p>
                                  <CopyButton
                                    value={JSON.stringify(item, null, 2)}
                                    label="Copy JSON"
                                  />
                                </div>
                                <pre className="dg-code mt-1 overflow-x-auto rounded p-2 font-mono text-[11px]">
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
