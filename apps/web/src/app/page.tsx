'use client';

import Link from 'next/link';
import { useState } from 'react';
import { KpiSkeletonGrid, TableSkeleton } from '@/components/Skeletons';
import { GateBadge } from '@/components/StatusBadge';
import { useDrift } from '@/context/DriftContext';

export default function OverviewPage() {
  const { baselines, reports, loading, fixtureMode } = useDrift();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const activeBaseline = baselines.find((b) => b.isActive) ?? baselines[0];
  const latestReport = reports[0];
  const trendReports = [...reports].slice(0, 8).reverse();
  const maxTrend = Math.max(
    1,
    ...trendReports.map((r) => r.criticalCount + r.warningCount + r.infoCount),
  );

  const integrityCount = latestReport?.payload?.summary?.byCategory?.integrity ?? 0;
  const baselineAgeHours = activeBaseline
    ? Math.max(
        1,
        Math.round((Date.now() - new Date(activeBaseline.promotedAt).getTime()) / 3600000),
      )
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight dg-text">Environment Overview</h1>
            {fixtureMode !== 'LIVE' && (
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-700 dark:text-amber-300">
                DEMO: {fixtureMode}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs dg-text-muted">
            Golden baseline vs. latest deployment snapshots across runtime, dependencies, config,
            and SHA-256 integrity.
          </p>
        </div>

        <Link
          href="/inspector"
          className="rounded-lg border dg-hairline px-3 py-1.5 text-xs font-medium dg-text transition dg-row-hover"
        >
          Open Drift Inspector →
        </Link>
      </div>

      {/* 4 KPI Cards */}
      {loading ? (
        <KpiSkeletonGrid />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="dg-panel p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider dg-text-muted">
              Gate Verdict
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <GateBadge status={latestReport?.gateDecision} />
              <span className="font-mono text-xs dg-text-muted">
                {latestReport ? `${latestReport.targetEnv}` : ''}
              </span>
            </div>
            <p className="mt-2 truncate text-xs dg-text-muted">
              {latestReport?.gateMessage ?? 'Awaiting evaluation'}
            </p>
          </div>

          <div className="dg-panel p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider dg-text-muted">
              Critical / High Drift
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              {latestReport?.criticalCount ?? 0}
            </p>
            <p className="mt-1 font-mono text-xs dg-text-muted tabular-nums">
              {latestReport?.warningCount ?? 0} warning · {latestReport?.infoCount ?? 0} info
            </p>
          </div>

          <div className="dg-panel p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider dg-text-muted">
              Integrity Status
            </p>
            <p
              className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                integrityCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {integrityCount > 0 ? `${integrityCount} Breach` : 'Verified'}
            </p>
            <p className="mt-1 text-xs dg-text-muted">
              SHA-256 manifest {integrityCount > 0 ? 'mismatch detected' : 'matches golden hash'}
            </p>
          </div>

          <div className="dg-panel p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider dg-text-muted">
              Active Baseline Age
            </p>
            <p className="mt-2 font-mono text-2xl font-bold dg-text tabular-nums">
              {baselineAgeHours !== null ? `${baselineAgeHours}h` : '—'}
            </p>
            <p className="mt-1 truncate font-mono text-xs dg-text-muted">
              {activeBaseline?.snapshot?.sourceLabel ?? 'No baseline promoted'}
            </p>
          </div>
        </div>
      )}

      {/* Drift Trend SVG Chart with Hover Tooltips */}
      <div className="dg-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold dg-text">Drift Volume Trend</h2>
            <p className="text-xs dg-text-muted">
              Hover bars to inspect CRITICAL / WARNING / INFO breakdown per run
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] dg-text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> Critical
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" /> Warning
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-slate-400" /> Info
            </span>
          </div>
        </div>

        {trendReports.length === 0 ? (
          <div className="py-12 text-center text-xs dg-text-muted">
            No drift evaluations yet. Click{' '}
            <span className="font-medium text-emerald-600 dark:text-emerald-400">
              Evaluate Gate
            </span>{' '}
            to run your first check.
          </div>
        ) : (
          <div className="relative mt-5">
            <svg viewBox="0 0 720 180" className="h-44 w-full overflow-visible">
              {[0, 0.5, 1].map((tick) => {
                const y = 140 - tick * 120;
                return (
                  <line
                    key={tick}
                    x1={0}
                    x2={720}
                    y1={y}
                    y2={y}
                    stroke="rgba(148,163,184,0.22)"
                    strokeDasharray="3 3"
                  />
                );
              })}

              {trendReports.map((r, idx) => {
                const slotW = 720 / trendReports.length;
                const barW = Math.min(44, slotW * 0.5);
                const x = idx * slotW + (slotW - barW) / 2;
                const critH = (r.criticalCount / maxTrend) * 120;
                const warnH = (r.warningCount / maxTrend) * 120;
                const infoH = (r.infoCount / maxTrend) * 120;
                const yCrit = 140 - critH;
                const yWarn = yCrit - warnH;
                const yInfo = yWarn - infoH;

                return (
                  <g
                    key={r.id}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x}
                      y={20}
                      width={barW}
                      height={120}
                      rx={4}
                      fill="rgba(148,163,184,0.08)"
                    />
                    {r.criticalCount > 0 && (
                      <rect x={x} y={yCrit} width={barW} height={critH} rx={2} fill="#f43f5e" />
                    )}
                    {r.warningCount > 0 && (
                      <rect x={x} y={yWarn} width={barW} height={warnH} rx={2} fill="#f59e0b" />
                    )}
                    {r.infoCount > 0 && (
                      <rect x={x} y={yInfo} width={barW} height={infoH} rx={2} fill="#94a3b8" />
                    )}
                    <text
                      x={x + barW / 2}
                      y={162}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]"
                    >
                      {r.gateDecision ?? '—'}
                    </text>
                  </g>
                );
              })}
            </svg>

            {hoveredIdx !== null && trendReports[hoveredIdx] && (
              <div className="dg-elevated mt-2 flex items-center justify-between px-3 py-2 font-mono text-xs tabular-nums">
                <span className="dg-text">
                  {trendReports[hoveredIdx].baselineEnv} → {trendReports[hoveredIdx].targetEnv}
                </span>
                <span>
                  <span className="text-rose-600 dark:text-rose-400">
                    {trendReports[hoveredIdx].criticalCount} CRIT
                  </span>{' '}
                  ·{' '}
                  <span className="text-amber-600 dark:text-amber-300">
                    {trendReports[hoveredIdx].warningCount} WARN
                  </span>{' '}
                  ·{' '}
                  <span className="dg-text-muted">
                    {trendReports[hoveredIdx].infoCount} INFO
                  </span>
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Recent Snapshot Runs Table */}
      {loading ? (
        <TableSkeleton rows={3} />
      ) : (
        <div className="dg-panel overflow-hidden">
          <div className="border-b dg-hairline px-5 py-3.5">
            <h2 className="text-sm font-semibold dg-text">Recent Snapshot Runs</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="dg-table-head border-b dg-hairline text-[11px] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-2.5">Gate</th>
                  <th className="px-4 py-2.5">Service</th>
                  <th className="px-4 py-2.5">Env Diff</th>
                  <th className="px-4 py-2.5">Drift Counts</th>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-5 py-2.5 text-right">Inspector</th>
                </tr>
              </thead>
              <tbody className="divide-y dg-hairline">
                {reports.map((r) => (
                  <tr key={r.id} className="transition dg-row-hover">
                    <td className="px-5 py-3">
                      <GateBadge status={r.gateDecision} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-medium dg-text">{r.service}</td>
                    <td className="px-4 py-3 font-mono text-xs dg-text-secondary">
                      {r.baselineEnv} → {r.targetEnv}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      <span className="text-rose-600 dark:text-rose-400">{r.criticalCount}C</span>{' '}
                      <span className="text-amber-600 dark:text-amber-300">{r.warningCount}W</span>{' '}
                      <span className="dg-text-muted">{r.infoCount}I</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs dg-text-muted tabular-nums">
                      {new Date(r.comparedAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/inspector?reportId=${r.id}`}
                        className="font-mono text-xs font-medium text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300"
                      >
                        Inspect →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
