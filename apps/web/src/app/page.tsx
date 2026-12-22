'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowUpRight,
  Boxes,
  FolderKanban,
  Layers3,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import {
  deriveCategoryActivity,
  deriveDashboardKpis,
  deriveDriftTimeline,
  deriveEnvironments,
  deriveExecutionHistory,
  deriveHealthDistribution,
  deriveRecentActivity,
  deriveSeverityDistribution,
  filterByDateRange,
  type EnvironmentRow,
} from '@/lib/derived';
import { formatDateTime } from '@/lib/format';
import { PageHeader } from '@/components/ui/PageHeader';
import { MetricCard } from '@/components/ui/MetricCard';
import { ChartCard } from '@/components/ui/ChartCard';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { ActivityTimeline } from '@/components/ui/ActivityTimeline';
import { DateRangeSelector, type DateRange } from '@/components/ui/FilterToolbar';
import { CollectorStatus, EnvironmentStatus, StatusBadge } from '@/components/ui/StatusPrimitives';
import { ErrorState, MetricSkeletonGrid, TableSkeleton } from '@/components/ui/StateViews';
import { AXIS_TICK, ChartTooltip, CURSOR_FILL, GRID_STROKE, STATUS_COLORS } from '@/components/ui/charts';

export default function OverviewPage() {
  const { snapshots, reports, auditLogs, dataMode, apiError, loading, refreshAll } = useDrift();
  const [range, setRange] = useState<DateRange>('all');

  const scopedReports = useMemo(
    () => filterByDateRange(reports, (r) => r.comparedAt, range),
    [range, reports],
  );
  const scopedAudit = useMemo(
    () => filterByDateRange(auditLogs, (l) => l.createdAt, range),
    [auditLogs, range],
  );
  const scopedSnapshots = useMemo(
    () => filterByDateRange(snapshots, (s) => s.capturedAt, range),
    [range, snapshots],
  );

  const environments = useMemo(
    () => deriveEnvironments(scopedSnapshots, scopedReports),
    [scopedReports, scopedSnapshots],
  );
  const kpis = useMemo(
    () => deriveDashboardKpis(scopedSnapshots, scopedReports, environments),
    [environments, scopedReports, scopedSnapshots],
  );
  const healthDistribution = useMemo(() => deriveHealthDistribution(environments), [environments]);
  const severityDistribution = useMemo(() => deriveSeverityDistribution(scopedReports), [scopedReports]);
  const timeline = useMemo(() => deriveDriftTimeline(scopedReports), [scopedReports]);
  const categoryActivity = useMemo(() => deriveCategoryActivity(scopedReports), [scopedReports]);
  const executionHistory = useMemo(() => deriveExecutionHistory(scopedReports), [scopedReports]);
  const activity = useMemo(
    () => deriveRecentActivity(scopedReports, scopedAudit),
    [scopedAudit, scopedReports],
  );

  const envColumns: DataTableColumn<EnvironmentRow>[] = useMemo(
    () => [
      {
        key: 'service',
        header: 'Service / Environment',
        cell: (row) => (
          <div className="min-w-0">
            <Link
              href={`/environments/${encodeURIComponent(row.key)}`}
              className="focus-ring rounded font-mono text-xs font-medium text-ink hover:text-[var(--brand-accent)]"
            >
              {row.service}
            </Link>
            <p className="mt-0.5 font-mono text-[11px] text-muted">{row.environment}</p>
          </div>
        ),
        sortValue: (row) => row.key,
        searchValue: (row) => row.key,
      },
      {
        key: 'health',
        header: 'Health',
        cell: (row) => <EnvironmentStatus status={row.healthStatus} />,
        sortValue: (row) => row.healthStatus,
        searchValue: (row) => row.healthStatus,
      },
      {
        key: 'os',
        header: 'Platform',
        cell: (row) => (
          <span className="font-mono text-[11px] text-secondary">{row.operatingSystem || '—'}</span>
        ),
        sortValue: (row) => row.operatingSystem,
        searchValue: (row) => row.operatingSystem,
      },
      {
        key: 'collector',
        header: 'Collector',
        cell: (row) => <CollectorStatus status={row.collectorStatus} />,
        sortValue: (row) => row.collectorStatus,
      },
      {
        key: 'findings',
        header: 'Drift Findings',
        cell: (row) => (
          <div className="font-mono text-xs tabular-nums">
            <span className="font-semibold text-[var(--status-critical-text)]">
              {row.criticalCount}C
            </span>{' '}
            <span className="text-[var(--status-warning-text)]">{row.warningCount}W</span>{' '}
            <span className="text-muted">{row.driftCount - row.criticalCount - row.warningCount}I</span>
          </div>
        ),
        sortValue: (row) => row.driftCount,
      },
      {
        key: 'lastScan',
        header: 'Last Scan',
        cell: (row) => (
          <span className="font-mono text-[11px] text-muted tabular-nums" title={formatDateTime(row.lastScan)}>
            {formatDateTime(row.lastScan)}
          </span>
        ),
        sortValue: (row) => Date.parse(row.lastScan),
      },
      {
        key: 'action',
        header: '',
        cell: (row) => (
          <Link
            href={`/environments/${encodeURIComponent(row.key)}`}
            className="focus-ring inline-flex items-center gap-1 rounded font-mono text-[11px] text-[var(--brand-accent)] hover:underline"
          >
            Details
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Infrastructure Overview"
        subtitle="Live runtime, container, dependency, environment configuration, and SHA-256 integrity posture across observed services."
        badge={
          <StatusBadge
            tone={dataMode === 'live' ? 'healthy' : dataMode === 'demo' ? 'warning' : 'unknown'}
            label={dataMode === 'live' ? 'LIVE DATA' : dataMode === 'demo' ? 'DEMO FIXTURE' : 'OFFLINE FALLBACK'}
          />
        }
        actions={
          <>
            <DateRangeSelector value={range} onChange={setRange} />
            <Link
              href="/inspector"
              className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline px-3 text-xs font-medium text-secondary hover:bg-hover hover:text-ink"
            >
              Drift Inspector
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </>
        }
      />

      {dataMode === 'fallback' && apiError && (
        <ErrorState message={apiError} onRetry={() => void refreshAll()} />
      )}

      {loading ? (
        <MetricSkeletonGrid />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <MetricCard
            label="Projects / Services"
            value={kpis.totalProjects}
            context="Distinct services observed"
            icon={FolderKanban}
            tone="brand"
          />
          <MetricCard
            label="Environments"
            value={kpis.totalEnvironments}
            context="Service × environment pairs"
            icon={Layers3}
            tone="brand"
          />
          <MetricCard
            label="Healthy"
            value={kpis.healthyEnvironments}
            context="No drift in latest report"
            icon={ShieldCheck}
            tone="healthy"
          />
          <MetricCard
            label="With Drift"
            value={kpis.driftEnvironments}
            context="Warning or critical drift"
            icon={ShieldAlert}
            tone="warning"
          />
          <MetricCard
            label="Critical Findings"
            value={kpis.criticalDrift}
            context="Latest report per environment"
            icon={Activity}
            tone="critical"
          />
          <MetricCard
            label="Snapshots"
            value={kpis.totalSnapshots}
            context="Captured in selected range"
            icon={Boxes}
            tone="neutral"
          />
        </div>
      )}

      {/* Primary analytics */}
      <div className="grid gap-4 xl:grid-cols-12">
        <ChartCard
          title="Drift Findings Over Comparisons"
          description="Critical, warning, and informational findings per drift run"
          className="xl:col-span-8"
          empty={timeline.length === 0}
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeline} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="dgCrit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--status-critical)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--status-critical)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="dgWarn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--status-warning)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--status-warning)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} />
                <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: CURSOR_FILL }} />
                <Area
                  type="monotone"
                  dataKey="critical"
                  name="Critical"
                  stackId="1"
                  stroke="var(--status-critical)"
                  fill="url(#dgCrit)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="warning"
                  name="Warning"
                  stackId="1"
                  stroke="var(--status-warning)"
                  fill="url(#dgWarn)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="info"
                  name="Info"
                  stackId="1"
                  stroke="var(--status-info)"
                  fill="var(--status-info-bg)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Environment Health"
          description="Latest status across observed environments"
          className="xl:col-span-4"
          empty={environments.length === 0}
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={healthDistribution} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                <XAxis dataKey="name" tick={AXIS_TICK} tickLine={false} axisLine={false} />
                <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: CURSOR_FILL }} />
                <Bar dataKey="value" name="Environments" radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {healthDistribution.map((entry) => (
                    <Cell key={entry.name} fill={STATUS_COLORS[entry.name] ?? 'var(--chart-primary)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Severity Distribution"
          description="Cumulative findings across drift reports"
          className="xl:col-span-4"
          empty={severityDistribution.every((d) => d.value === 0)}
        >
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityDistribution} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                <XAxis dataKey="name" tick={AXIS_TICK} tickLine={false} axisLine={false} />
                <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: CURSOR_FILL }} />
                <Bar dataKey="value" name="Findings" radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {severityDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Findings by Category"
          description="Runtime, container, dependency, config, and SHA-256 integrity"
          className="xl:col-span-4"
          empty={categoryActivity.every((d) => d.value === 0)}
        >
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryActivity}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} horizontal={false} />
                <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  width={74}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: CURSOR_FILL }} />
                <Bar dataKey="value" name="Findings" fill="var(--chart-primary)" radius={[0, 4, 4, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Gate Execution History"
          description="Release gate decisions across recorded reports"
          className="xl:col-span-4"
          empty={scopedReports.length === 0}
        >
          <div className="flex h-56 items-center gap-3">
            <div className="h-44 w-1/2 min-w-[130px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={executionHistory.filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={42}
                    outerRadius={68}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {executionHistory
                      .filter((d) => d.value > 0)
                      .map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="flex-1 space-y-2">
              {executionHistory.map((entry) => (
                <li key={entry.name} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 font-mono text-secondary">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: entry.color }} />
                    {entry.name}
                  </span>
                  <span className="font-mono font-medium text-ink tabular-nums">{entry.value}</span>
                </li>
              ))}
            </ul>
          </div>
        </ChartCard>
      </div>

      {/* Environment health table + activity */}
      <div className="grid gap-4 xl:grid-cols-12">
        <section className="space-y-3 xl:col-span-8" aria-label="Environment health">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-ink">Environment Health</h2>
              <p className="mt-0.5 text-xs text-secondary">
                Latest snapshot and drift report for every observed service environment
              </p>
            </div>
            <Link
              href="/environments"
              className="focus-ring rounded font-mono text-[11px] text-[var(--brand-accent)] hover:underline"
            >
              All environments →
            </Link>
          </div>
          {loading ? (
            <TableSkeleton rows={5} />
          ) : (
            <DataTable
              rows={environments}
              columns={envColumns}
              rowKey={(row) => row.key}
              searchPlaceholder="Search service or environment…"
              pageSize={6}
              emptyMessage="No snapshots recorded for the selected time range."
            />
          )}
        </section>

        <ActivityTimeline events={activity} limit={5} className="xl:col-span-4" />
      </div>

      <div className="flex items-center justify-between rounded-md border border-hairline bg-elevated/60 px-4 py-2.5 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
          Metrics are derived exclusively from recorded snapshots, drift reports, and audit events.
        </span>
        <span className="hidden font-mono sm:inline">No synthetic trends</span>
      </div>
    </div>
  );
}
