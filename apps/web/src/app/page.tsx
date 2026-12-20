'use client';

import Link from 'next/link';
import { useState } from 'react';
import { KpiSkeletonGrid, TableSkeleton } from '@/components/Skeletons';
import { GateBadge } from '@/components/StatusBadge';
import { useDrift } from '@/context/DriftContext';

export default function OverviewPage() {
  const { baselines, reports, loading, fixtureMode, theme, service } = useDrift();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const activeBaseline = baselines.find((b) => b.isActive) ?? baselines[0];
  const latestReport = reports[0];
  const trendReports = [...reports].slice(0, 8).reverse();
  const maxTrend = Math.max(
    1,
    ...trendReports.map((r) => r.criticalCount + r.warningCount + r.infoCount),
  );

  const integrityCount = latestReport?.payload?.summary?.byCategory?.integrity ?? 0;
  const previewNow = Date.parse('2026-12-20T08:45:00.000Z');
  const baselineAgeHours = activeBaseline
    ? Math.max(
        1,
        Math.round((previewNow - new Date(activeBaseline.promotedAt).getTime()) / 3600000),
      )
    : null;

  // Stability score (0-100) for Health Strip & Semi-Circular Gauge
  const latestCrit = latestReport?.criticalCount ?? 0;
  const latestWarn = latestReport?.warningCount ?? 0;
  const stabilityScore = Math.max(12, Math.min(100, 100 - latestCrit * 14 - latestWarn * 4));
  const filledSegments = Math.round((stabilityScore / 100) * 14);

  const byCategory = latestReport?.payload?.summary?.byCategory ?? {
    runtime: 0,
    container: 0,
    dependency: 0,
    config: 0,
    integrity: 0,
  };
  const catTotal = Math.max(1, latestReport?.totalCount ?? 0);
  const categoryBars = [
    {
      label: 'Integrity',
      count: byCategory.integrity,
      pct: Math.round((byCategory.integrity / catTotal) * 100),
      colorDark: '#FB7185',
      colorLight: '#BE123C',
    },
    {
      label: 'Dependencies',
      count: byCategory.dependency,
      pct: Math.round((byCategory.dependency / catTotal) * 100),
      colorDark: '#FBBF24',
      colorLight: '#B45309',
    },
    {
      label: 'Config',
      count: byCategory.config,
      pct: Math.round((byCategory.config / catTotal) * 100),
      colorDark: '#94A3B8',
      colorLight: '#334155',
    },
    {
      label: 'Runtime & Container',
      count: byCategory.runtime + byCategory.container,
      pct: Math.round(((byCategory.runtime + byCategory.container) / catTotal) * 100),
      colorDark: '#34D399',
      colorLight: '#047857',
    },
  ];

  // Build SVG polyline points for the featured trend chart
  const chartPoints = trendReports.map((r, i) => {
    const x = trendReports.length <= 1 ? 300 : (i / (trendReports.length - 1)) * 560 + 20;
    const total = r.criticalCount + r.warningCount + r.infoCount;
    const y = 135 - (total / maxTrend) * 105;
    const yCrit = 135 - (r.criticalCount / maxTrend) * 105;
    const yWarn = 135 - (r.warningCount / maxTrend) * 105;
    return { x, y, yCrit, yWarn, total, report: r };
  });

  const linePath = chartPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const areaPath =
    chartPoints.length > 0
      ? `${linePath} L${chartPoints[chartPoints.length - 1].x},145 L${chartPoints[0].x},145 Z`
      : '';
  const critPath = chartPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.yCrit}`)
    .join(' ');
  const warnPath = chartPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.yWarn}`)
    .join(' ');

  // Semi-circular arc math (radius 64, 180deg)
  const arcRadius = 62;
  const arcCircumference = Math.PI * arcRadius;
  const arcOffset = arcCircumference * (1 - stabilityScore / 100);
  const gaugeColor =
    stabilityScore >= 80
      ? theme === 'dark'
        ? '#34D399'
        : '#047857'
      : stabilityScore >= 55
        ? theme === 'dark'
          ? '#FBBF24'
          : '#B45309'
        : theme === 'dark'
          ? '#FB7185'
          : '#BE123C';

  return (
    <div className="space-y-6">
      {/* Page Title & Health Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight dg-text">
              {service} Performance
            </h1>
            {fixtureMode !== 'LIVE' && (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                DEMO: {fixtureMode}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs dg-text-muted">
            Golden baseline vs. latest snapshots across runtime, containers, dependencies, config,
            and SHA-256 integrity.
          </p>
        </div>

        {/* Segmented health score pill */}
        <div className="dg-panel flex items-center gap-3 px-4 py-2">
          <div className="flex items-center gap-0.5" aria-label={`Health score ${stabilityScore}`}>
            {Array.from({ length: 14 }).map((_, i) => (
              <span
                key={i}
                className="h-3.5 w-1.5 rounded-sm transition-colors"
                style={{
                  backgroundColor:
                    i < filledSegments
                      ? i >= 10
                        ? '#34D399'
                        : '#FBBF24'
                      : 'rgba(148,163,184,0.2)',
                }}
              />
            ))}
          </div>
          <span className="font-mono text-xs font-bold dg-text tabular-nums">{stabilityScore}</span>
          <span className="text-xs dg-text-muted">Health Score</span>
        </div>
      </div>

      {/* Top Bento Row: 2x2 KPI Cards + Featured Hero Trend Card */}
      {loading ? (
        <KpiSkeletonGrid />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left 2x2 Bento KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
            <div className="dg-panel flex flex-col justify-between p-5">
              <span className="text-xs font-medium dg-text-muted">Critical / High Drift</span>
              <div className="mt-3">
                <p className="font-mono text-3xl font-bold dg-text tabular-nums">
                  {latestReport?.criticalCount ?? 0}
                </p>
                <p className="mt-1 font-mono text-xs dg-text-muted tabular-nums">
                  {latestReport?.warningCount ?? 0} warn · {latestReport?.infoCount ?? 0} info
                </p>
              </div>
            </div>

            <div className="dg-panel flex flex-col justify-between p-5">
              <span className="text-xs font-medium dg-text-muted">Integrity Breaches</span>
              <div className="mt-3">
                <p
                  className={`font-mono text-3xl font-bold tabular-nums ${
                    integrityCount > 0
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {integrityCount}
                </p>
                <p className="mt-1 text-xs dg-text-muted">
                  {integrityCount > 0 ? 'SHA-256 mismatch' : 'All manifests verified'}
                </p>
              </div>
            </div>

            <div className="dg-panel flex flex-col justify-between p-5">
              <span className="text-xs font-medium dg-text-muted">Active Baseline Age</span>
              <div className="mt-3">
                <p className="font-mono text-3xl font-bold dg-text tabular-nums">
                  {baselineAgeHours !== null ? `${baselineAgeHours}h` : '—'}
                </p>
                <p className="mt-1 truncate font-mono text-xs dg-text-muted">
                  {activeBaseline?.snapshot?.sourceLabel ?? 'No baseline'}
                </p>
              </div>
            </div>

            <div className="dg-panel flex flex-col justify-between p-5">
              <span className="text-xs font-medium dg-text-muted">Gate Verdict</span>
              <div className="mt-3">
                <div className="flex items-center gap-2">
                  <GateBadge status={latestReport?.gateDecision} />
                  <span className="font-mono text-xs dg-text-muted tabular-nums">
                    {latestReport ? `${latestReport.totalCount} findings` : 'no runs'}
                  </span>
                </div>
                <p className="mt-2 truncate text-xs dg-text-muted" title={latestReport?.gateMessage ?? ''}>
                  {latestReport?.gateMessage ?? 'Awaiting first gate evaluation.'}
                </p>
              </div>
            </div>
          </div>

          {/* Right Featured Hero Chart Card (Vermilion/Gold in Dark, Crisp Multi-Line in Light) */}
          <div className="dg-hero-card relative flex flex-col justify-between p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p
                  className="text-xs font-medium"
                  style={{ color: 'var(--hero-muted)' }}
                >
                  Drift Exposure & Velocity
                </p>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="font-mono text-3xl font-bold tabular-nums">
                    {latestReport?.totalCount ?? 0} Deviations
                  </span>
                  <span className="rounded-full bg-white/95 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-900 shadow-sm dark:text-zinc-950">
                    {latestReport?.gateDecision ?? 'PASS'}
                  </span>
                </div>
              </div>

              <Link
                href="/inspector"
                className="rounded-full border border-current/20 px-3 py-1 text-xs font-medium transition hover:opacity-80"
              >
                Inspect Diff ↗
              </Link>
            </div>

            {trendReports.length === 0 ? (
              <div className="py-14 text-center text-xs" style={{ color: 'var(--hero-muted)' }}>
                No drift runs recorded yet.
              </div>
            ) : (
              <div className="relative mt-4">
                <svg viewBox="0 0 600 165" className="h-44 w-full overflow-visible">
                  <defs>
                    <linearGradient id="dgHeroArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {[0, 0.5, 1].map((t) => {
                    const y = 145 - t * 110;
                    return (
                      <line
                        key={t}
                        x1={20}
                        x2={580}
                        y1={y}
                        y2={y}
                        stroke={
                          theme === 'dark' ? 'rgba(255,255,255,0.18)' : 'rgba(17,24,39,0.08)'
                        }
                        strokeDasharray="3 3"
                      />
                    );
                  })}

                  {theme === 'dark' ? (
                    <>
                      {areaPath && <path d={areaPath} fill="url(#dgHeroArea)" />}
                      {linePath && (
                        <path
                          d={linePath}
                          fill="none"
                          stroke="#60A5FA"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                    </>
                  ) : (
                    <>
                      {linePath && (
                        <path
                          d={linePath}
                          fill="none"
                          stroke="#111827"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      )}
                      {warnPath && (
                        <path
                          d={warnPath}
                          fill="none"
                          stroke="#16A34A"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      )}
                      {critPath && (
                        <path
                          d={critPath}
                          fill="none"
                          stroke="#DC2626"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      )}
                    </>
                  )}

                  {chartPoints.map((pt, idx) => (
                    <g
                      key={pt.report.id}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="cursor-pointer"
                    >
                      <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredIdx === idx ? 5.5 : 3.5}
                        fill={theme === 'dark' ? '#FFFFFF' : '#111827'}
                      />
                      <text
                        x={pt.x}
                        y={160}
                        textAnchor="middle"
                        className="font-mono text-[9px]"
                        fill={theme === 'dark' ? 'rgba(255,255,255,0.85)' : '#6B7280'}
                      >
                        {pt.report.gateDecision ?? '—'}
                      </text>
                    </g>
                  ))}
                </svg>

                {hoveredIdx !== null && chartPoints[hoveredIdx] && (
                  <div className="dg-modal pointer-events-none absolute right-2 top-0 px-3.5 py-2.5 text-xs shadow-panel tabular-nums">
                    <div className="font-mono text-[11px] dg-text-muted">
                      {chartPoints[hoveredIdx].report.baselineEnv} →{' '}
                      {chartPoints[hoveredIdx].report.targetEnv}
                    </div>
                    <div className="mt-1 font-mono font-semibold dg-text">
                      <span className="text-rose-600 dark:text-rose-300">
                        {chartPoints[hoveredIdx].report.criticalCount}C
                      </span>{' '}
                      ·{' '}
                      <span className="text-amber-700 dark:text-amber-300">
                        {chartPoints[hoveredIdx].report.warningCount}W
                      </span>{' '}
                      · <span className="dg-text-secondary">{chartPoints[hoveredIdx].report.infoCount}I</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Secondary Bento Row: Category Breakdown Bars + Risk Arc Gauge */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="dg-panel p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold dg-text">Category Allocation</h2>
              <p className="text-xs dg-text-muted">
                Share of drift findings across integrity, dependencies, config, and runtime
              </p>
            </div>
            <span className="font-mono text-xs dg-text-muted tabular-nums">
              {latestReport?.totalCount ?? 0} total
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            {categoryBars.map((bar) => (
              <div key={bar.label} className="space-y-2">
                <div className="dg-hatched-track relative flex h-28 items-end overflow-hidden rounded-xl border dg-hairline p-1.5">
                  <div
                    className="w-full rounded-lg transition-all duration-300"
                    style={{
                      height: `${Math.max(bar.pct, bar.count > 0 ? 18 : 6)}%`,
                      backgroundColor: theme === 'dark' ? bar.colorDark : bar.colorLight,
                    }}
                  />
                  <span className="absolute left-2.5 top-2 font-mono text-[11px] font-semibold dg-text tabular-nums">
                    {bar.pct}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium dg-text-secondary">{bar.label}</span>
                  <span className="font-mono dg-text-muted tabular-nums">{bar.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Semi-Circular Risk / Stability Arc Gauge */}
        <div className="dg-panel flex flex-col justify-between p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold dg-text">Gate Stability Score</h2>
              <p className="text-xs dg-text-muted">Composite release readiness index</p>
            </div>
            <GateBadge status={latestReport?.gateDecision} />
          </div>

          <div className="my-2 flex flex-col items-center">
            <svg viewBox="0 0 160 95" className="h-32 w-48 overflow-visible">
              <path
                d="M 18 82 A 62 62 0 0 1 142 82"
                fill="none"
                stroke="rgba(148,163,184,0.2)"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M 18 82 A 62 62 0 0 1 142 82"
                fill="none"
                stroke={gaugeColor}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={arcCircumference}
                strokeDashoffset={arcOffset}
              />
            </svg>
            <div className="-mt-8 text-center">
              <span className="font-mono text-3xl font-bold dg-text tabular-nums">
                {stabilityScore}
              </span>
              <span className="font-mono text-sm dg-text-muted"> / 100</span>
            </div>
          </div>

          <p className="text-center text-xs dg-text-muted">
            {latestReport?.gateMessage ?? 'Target aligns with golden baseline tolerances.'}
          </p>
        </div>
      </div>

      {/* Recent Snapshot Runs Table */}
      {loading ? (
        <TableSkeleton rows={4} />
      ) : (
        <div className="dg-panel overflow-hidden">
          <div className="flex items-center justify-between border-b dg-hairline px-5 py-3.5">
            <h2 className="text-sm font-semibold dg-text">Recent Snapshot Runs</h2>
            <Link
              href="/inspector"
              className="font-mono text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              View All Diffs →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="dg-table-head border-b dg-hairline text-[11px] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-2.5">Gate</th>
                  <th className="px-4 py-2.5">Service</th>
                  <th className="px-4 py-2.5">Comparison</th>
                  <th className="px-4 py-2.5">Tag / Commit</th>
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
                      <div className="flex flex-col gap-0.5">
                        <span className="dg-text">{r.imageTag ?? r.targetId.slice(0, 7)}</span>
                        <span className="dg-text-muted">@{r.commit ?? 'live'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">
                      <span className="text-rose-600 dark:text-rose-300">{r.criticalCount}C</span>{' '}
                      <span className="text-amber-700 dark:text-amber-300">{r.warningCount}W</span>{' '}
                      <span className="dg-text-muted">{r.infoCount}I</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs dg-text-muted tabular-nums">
                      {new Date(r.comparedAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/inspector?reportId=${r.id}`}
                        className="font-mono text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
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
