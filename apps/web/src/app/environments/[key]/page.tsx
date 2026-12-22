'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Cpu, FileDiff, GitCompare, ShieldCheck } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { deriveEnvironments } from '@/lib/derived';
import { formatDateTime, formatValue } from '@/lib/format';
import { PageHeader, SectionHeading } from '@/components/ui/PageHeader';
import {
  CollectorStatus,
  EnvironmentStatus,
  GateBadge,
} from '@/components/ui/StatusPrimitives';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/StateViews';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { MetricCard } from '@/components/ui/MetricCard';
import { Box, Boxes, KeyRound, ShieldAlert } from 'lucide-react';

interface SimpleRow {
  name: string;
  detail: string;
  category: string;
}

export default function EnvironmentDetailPage() {
  const params = useParams<{ key: string }>();
  const decoded = decodeURIComponent(params.key ?? '');
  const { snapshots, reports, dataMode, apiError, loading, refreshAll } = useDrift();

  const environments = deriveEnvironments(snapshots, reports);
  const found = environments.find((e) => e.key === decoded);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title={decoded} subtitle="Loading environment details…" />
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (!found) {
    return (
      <div className="space-y-4">
        <Link
          href="/environments"
          className="focus-ring inline-flex items-center gap-1.5 rounded font-mono text-xs text-[var(--brand-accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to environments
        </Link>
        <EmptyState
          title="Environment not found"
          description={`No snapshot matches "${decoded}". Environments are derived from ingested snapshots.`}
          action={
            <Link
              href="/environments"
              className="focus-ring inline-flex h-8 items-center rounded-md bg-brand-primary px-3 text-xs font-medium text-white"
            >
              View all environments
            </Link>
          }
        />
      </div>
    );
  }

  const { snapshot, report } = found;
  const runtimeRows: SimpleRow[] = Object.entries(snapshot.runtime)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([name, value]) => ({
      name: name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
      detail: formatValue(value),
      category: 'Runtime',
    }));
  const containerRows: SimpleRow[] = snapshot.containers.map((c) => ({
    name: c.name,
    detail: `${c.image}:${c.tag}`,
    category: 'Container',
  }));
  const dependencyRows: SimpleRow[] = snapshot.dependencies.map((d) => ({
    name: `${d.ecosystem}/${d.name}`,
    detail: d.version,
    category: 'Dependency',
  }));
  const envKeyRows: SimpleRow[] = snapshot.envKeys.map((e) => ({
    name: e.key,
    detail: e.isSet ? (e.valueHash ? `set · sha256:${e.valueHash.slice(0, 12)}` : 'set') : 'unset',
    category: 'Config',
  }));
  const integrityRows: SimpleRow[] = Object.entries(snapshot.integrityManifest ?? {}).map(
    ([path, hash]) => ({
      name: path,
      detail: `sha256:${hash.slice(0, 16)}`,
      category: 'Integrity',
    }),
  );

  const columns: DataTableColumn<SimpleRow>[] = [
    {
      key: 'name',
      header: 'Name / Path',
      cell: (row) => <span className="font-mono text-xs text-ink">{row.name}</span>,
      sortValue: (row) => row.name,
      searchValue: (row) => row.name,
    },
    {
      key: 'detail',
      header: 'Observed Value',
      cell: (row) => (
        <span className="block max-w-[420px] truncate font-mono text-[11px] text-secondary" title={row.detail}>
          {row.detail}
        </span>
      ),
      sortValue: (row) => row.detail,
      searchValue: (row) => row.detail,
    },
  ];

  return (
    <div className="space-y-6">
      <Link
        href="/environments"
        className="focus-ring inline-flex items-center gap-1.5 rounded font-mono text-xs text-[var(--brand-accent)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to environments
      </Link>

      <PageHeader
        title={found.key}
        subtitle={`Source: ${snapshot.sourceLabel} · captured ${formatDateTime(snapshot.capturedAt)}`}
        badge={<EnvironmentStatus status={found.healthStatus} />}
        actions={
          <>
            {report && (
              <Link
                href={`/inspector?reportId=${report.id}`}
                className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-md bg-brand-primary px-3 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
              >
                <FileDiff className="h-3.5 w-3.5" /> Inspect diff
              </Link>
            )}
            <Link
              href="/compare"
              className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline px-3 text-xs font-medium text-secondary hover:bg-hover hover:text-ink"
            >
              <GitCompare className="h-3.5 w-3.5" /> Compare matrix
            </Link>
          </>
        }
      />

      {dataMode === 'fallback' && apiError && (
        <ErrorState message={apiError} onRetry={() => void refreshAll()} />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Drift Findings"
          value={found.driftCount}
          context={report ? `${report.baselineEnv} → ${report.targetEnv}` : 'No report yet'}
          icon={ShieldAlert}
          tone={found.criticalCount > 0 ? 'critical' : found.driftCount > 0 ? 'warning' : 'healthy'}
        />
        <MetricCard
          label="Critical Findings"
          value={found.criticalCount}
          context={`${found.warningCount} warning findings`}
          icon={ShieldCheck}
          tone={found.criticalCount > 0 ? 'critical' : 'neutral'}
        />
        <MetricCard
          label="Gate Decision"
          value={report?.gateDecision ?? 'PENDING'}
          context={report?.gateMessage ?? 'Awaiting evaluation'}
          icon={Cpu}
          tone={report?.gateDecision === 'BLOCK' ? 'critical' : report?.gateDecision === 'WARN' ? 'warning' : 'brand'}
        />
        <div className="dg-panel flex flex-col justify-between p-4">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-secondary">Collector</span>
            <CollectorStatus status={found.collectorStatus} />
          </div>
          <p className="mt-4 text-xs text-muted">Registry / heartbeat API not yet available</p>
        </div>
      </div>

      {report && (
        <div className="dg-panel flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <GateBadge status={report.gateDecision} />
            <span className="font-mono text-xs text-secondary tabular-nums">
              {report.criticalCount}C · {report.warningCount}W · {report.infoCount}I
            </span>
            <span className="text-xs text-muted">{report.gateMessage}</span>
          </div>
          <span className="font-mono text-[11px] text-muted tabular-nums">
            Compared {formatDateTime(report.comparedAt)}
          </span>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-3">
          <SectionHeading title="Runtime" description="Captured platform and language versions" />
          <DataTable rows={runtimeRows} columns={columns} rowKey={(r) => r.name} pageSize={12} />
        </section>
        <section className="space-y-3">
          <SectionHeading title="Containers" description="Observed container images and tags" />
          <DataTable rows={containerRows} columns={columns} rowKey={(r) => r.name} pageSize={12} />
        </section>
        <section className="space-y-3">
          <SectionHeading title="Dependencies" description="Ecosystem package versions" />
          <DataTable rows={dependencyRows} columns={columns} rowKey={(r) => r.name} pageSize={12} />
        </section>
        <section className="space-y-3">
          <SectionHeading
            title="Environment Keys"
            description="Presence and SHA-256 fingerprint prefix only — raw values are never exposed"
          />
          <DataTable rows={envKeyRows} columns={columns} rowKey={(r) => r.name} pageSize={12} />
        </section>
      </div>

      <section className="space-y-3">
        <SectionHeading
          title="File Integrity Manifest"
          description="SHA-256 digests recorded for this snapshot"
          actions={
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
              <KeyRound className="h-3.5 w-3.5" /> {integrityRows.length} paths
            </span>
          }
        />
        <DataTable rows={integrityRows} columns={columns} rowKey={(r) => r.name} pageSize={10} />
      </section>

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
        <Box className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{snapshot.containers.length} containers</span>
        <Boxes className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{snapshot.dependencies.length} dependencies</span>
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href="/snapshots" className="text-[var(--brand-accent)] hover:underline">
          View all snapshots
        </Link>
      </div>

    </div>
  );
}
