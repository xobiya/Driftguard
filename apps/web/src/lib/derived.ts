import type { EnvironmentSnapshot } from '@driftguard/contracts';
import type { AuditLogRecord, ReportRecord } from '@/lib/api';

export type HealthStatus = 'HEALTHY' | 'DRIFT' | 'CRITICAL' | 'UNKNOWN';
export type ComparisonStatus = 'MATCH' | 'DIFFERENT' | 'MISSING' | 'EXTRA' | 'UNKNOWN';

export interface EnvironmentRow {
  key: string;
  service: string;
  environment: string;
  type: string;
  operatingSystem: string;
  collectorStatus: 'UNKNOWN';
  sourceLabel: string;
  lastScan: string;
  driftCount: number;
  criticalCount: number;
  warningCount: number;
  healthStatus: HealthStatus;
  snapshot: EnvironmentSnapshot;
  report: ReportRecord | null;
}

export interface DashboardKpis {
  totalProjects: number;
  totalEnvironments: number;
  healthyEnvironments: number;
  driftEnvironments: number;
  criticalDrift: number;
  totalSnapshots: number;
}

export interface ActivityEvent {
  id: string;
  kind: 'SNAPSHOT' | 'DRIFT' | 'BASELINE' | 'GATE' | 'POLICY' | 'AUDIT';
  title: string;
  detail: string;
  actor: string;
  timestamp: string;
  severity: 'healthy' | 'warning' | 'critical' | 'info' | 'unknown';
}

export interface ComparisonRow {
  id: string;
  category: 'runtime' | 'container' | 'dependency' | 'config' | 'integrity';
  configuration: string;
  values: Record<string, string | undefined>;
  status: ComparisonStatus;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  details: string;
}

function latestBy<T>(items: T[], getKey: (item: T) => string, getTime: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    const key = getKey(item);
    const prev = map.get(key);
    if (!prev || Date.parse(getTime(item)) >= Date.parse(getTime(prev))) {
      map.set(key, item);
    }
  }
  return Array.from(map.values());
}

export function filterByDateRange<T>(
  items: T[],
  getTime: (item: T) => string,
  range: '24h' | '7d' | '30d' | 'all',
): T[] {
  if (range === 'all') return items;
  const hours = range === '24h' ? 24 : range === '7d' ? 24 * 7 : 24 * 30;
  const cutoff = Date.now() - hours * 3600_000;
  return items.filter((item) => Date.parse(getTime(item)) >= cutoff);
}

/**
 * Derives one row per observed service/environment pair using real snapshots
 * and the latest drift report targeting that environment.
 * Collector status is UNKNOWN because no collector registry API exists yet.
 */
export function deriveEnvironments(
  snapshots: EnvironmentSnapshot[],
  reports: ReportRecord[],
): EnvironmentRow[] {
  const latestSnapshots = latestBy(
    snapshots,
    (s) => `${s.service}/${s.environment}`,
    (s) => s.capturedAt,
  );
  const latestReports = latestBy(
    reports,
    (r) => `${r.service}/${r.targetEnv}`,
    (r) => r.comparedAt,
  );
  const reportMap = new Map(latestReports.map((r) => [`${r.service}/${r.targetEnv}`, r]));

  return latestSnapshots
    .map((snapshot) => {
      const key = `${snapshot.service}/${snapshot.environment}`;
      const report = reportMap.get(key) ?? null;
      const criticalCount = report?.criticalCount ?? 0;
      const warningCount = report?.warningCount ?? 0;
      const driftCount = report?.totalCount ?? 0;
      let healthStatus: HealthStatus = 'UNKNOWN';
      if (report) {
        if (criticalCount > 0) healthStatus = 'CRITICAL';
        else if (driftCount > 0) healthStatus = 'DRIFT';
        else healthStatus = 'HEALTHY';
      }
      return {
        key,
        service: snapshot.service,
        environment: snapshot.environment,
        type: snapshot.environment.toUpperCase(),
        operatingSystem: [snapshot.runtime.os, snapshot.runtime.architecture]
          .filter(Boolean)
          .join(' ')
          .trim(),
        collectorStatus: 'UNKNOWN' as const,
        sourceLabel: snapshot.sourceLabel,
        lastScan: snapshot.capturedAt,
        driftCount,
        criticalCount,
        warningCount,
        healthStatus,
        snapshot,
        report,
      };
    })
    .sort((a, b) => Date.parse(b.lastScan) - Date.parse(a.lastScan));
}

export function deriveDashboardKpis(
  snapshots: EnvironmentSnapshot[],
  reports: ReportRecord[],
  environments: EnvironmentRow[],
): DashboardKpis {
  const services = new Set<string>();
  for (const s of snapshots) services.add(s.service);
  for (const r of reports) services.add(r.service);

  // Count critical drift once per environment using the latest report per target env.
  const latestReports = latestBy(
    reports,
    (r) => `${r.service}/${r.targetEnv}`,
    (r) => r.comparedAt,
  );
  const criticalDrift = latestReports.reduce((sum, r) => sum + r.criticalCount, 0);

  return {
    totalProjects: services.size,
    totalEnvironments: environments.length,
    healthyEnvironments: environments.filter((e) => e.healthStatus === 'HEALTHY').length,
    driftEnvironments: environments.filter(
      (e) => e.healthStatus === 'DRIFT' || e.healthStatus === 'CRITICAL',
    ).length,
    criticalDrift,
    totalSnapshots: snapshots.length,
  };
}

export function deriveHealthDistribution(environments: EnvironmentRow[]) {
  const counts = {
    Healthy: environments.filter((e) => e.healthStatus === 'HEALTHY').length,
    'With drift': environments.filter((e) => e.healthStatus === 'DRIFT').length,
    Critical: environments.filter((e) => e.healthStatus === 'CRITICAL').length,
    Unknown: environments.filter((e) => e.healthStatus === 'UNKNOWN').length,
  };
  return Object.entries(counts).map(([name, value]) => ({ name, value }));
}

export function deriveSeverityDistribution(reports: ReportRecord[]) {
  const critical = reports.reduce((sum, r) => sum + r.criticalCount, 0);
  const warning = reports.reduce((sum, r) => sum + r.warningCount, 0);
  const info = reports.reduce((sum, r) => sum + r.infoCount, 0);
  return [
    { name: 'Critical', value: critical, color: 'var(--status-critical)' },
    { name: 'Warning', value: warning, color: 'var(--status-warning)' },
    { name: 'Info', value: info, color: 'var(--status-info)' },
  ];
}

export function deriveDriftTimeline(reports: ReportRecord[]) {
  return [...reports]
    .sort((a, b) => Date.parse(a.comparedAt) - Date.parse(b.comparedAt))
    .map((r, index) => ({
      label: `#${index + 1} ${r.targetEnv}`,
      timestamp: r.comparedAt,
      critical: r.criticalCount,
      warning: r.warningCount,
      info: r.infoCount,
      decision: r.gateDecision ?? 'PENDING',
    }));
}

export function deriveCategoryActivity(reports: ReportRecord[]) {
  const categories = ['runtime', 'container', 'dependency', 'config', 'integrity'] as const;
  return categories.map((category) => ({
    name: category.charAt(0).toUpperCase() + category.slice(1),
    value: reports.reduce((sum, r) => sum + (r.payload?.summary?.byCategory?.[category] ?? 0), 0),
  }));
}

export function deriveExecutionHistory(reports: ReportRecord[]) {
  const pass = reports.filter((r) => r.gateDecision === 'PASS').length;
  const warn = reports.filter((r) => r.gateDecision === 'WARN').length;
  const block = reports.filter((r) => r.gateDecision === 'BLOCK').length;
  const pending = reports.filter((r) => !r.gateDecision).length;
  return [
    { name: 'PASS', value: pass, color: 'var(--status-healthy)' },
    { name: 'WARN', value: warn, color: 'var(--status-warning)' },
    { name: 'BLOCK', value: block, color: 'var(--status-critical)' },
    { name: 'PENDING', value: pending, color: 'var(--status-unknown)' },
  ];
}

export function deriveRecentActivity(
  reports: ReportRecord[],
  auditLogs: AuditLogRecord[],
): ActivityEvent[] {
  const events: ActivityEvent[] = [];

  for (const log of auditLogs) {
    const action = log.action.toUpperCase();
    let kind: ActivityEvent['kind'] = 'AUDIT';
    let severity: ActivityEvent['severity'] = 'info';
    if (action.includes('SNAPSHOT') || action.includes('INGEST')) {
      kind = 'SNAPSHOT';
      severity = 'healthy';
    } else if (action.includes('BASELINE') || action.includes('PROMOTE')) {
      kind = 'BASELINE';
      severity = 'info';
    } else if (action.includes('GATE') || action.includes('EVALUATE')) {
      kind = 'GATE';
      severity = 'info';
    } else if (action.includes('POLICY')) {
      kind = 'POLICY';
      severity = 'warning';
    }
    events.push({
      id: `audit-${log.id}`,
      kind,
      title: log.action,
      detail: `${log.entityType}:${log.entityId.slice(0, 8)}`,
      actor: log.actor,
      timestamp: log.createdAt,
      severity,
    });
  }

  for (const report of reports.slice(0, 12)) {
    if (report.criticalCount > 0) {
      events.push({
        id: `drift-${report.id}`,
        kind: 'DRIFT',
        title: `${report.criticalCount} critical drift finding${report.criticalCount === 1 ? '' : 's'}`,
        detail: `${report.service} · ${report.baselineEnv} → ${report.targetEnv}`,
        actor: 'drift-engine',
        timestamp: report.comparedAt,
        severity: 'critical',
      });
    }
  }

  return events.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).slice(0, 14);
}

/**
 * Builds a real comparison matrix across the latest snapshot of each
 * environment using the same versioned snapshot contract as the drift engine.
 */
export function deriveComparisonMatrix(snapshots: EnvironmentSnapshot[]): ComparisonRow[] {
  const latest = latestBy(snapshots, (s) => s.environment, (s) => s.capturedAt);
  const envs = ['dev', 'staging', 'prod'].filter((env) => latest.some((s) => s.environment === env));
  if (envs.length === 0) return [];

  const rows: ComparisonRow[] = [];
  const key = (
    category: ComparisonRow['category'],
    name: string,
    values: Record<string, string | undefined>,
    severity: ComparisonRow['severity'],
    details: string,
  ) => {
    const present = Object.values(values).filter((v) => v !== undefined);
    let status: ComparisonStatus;
    if (present.length === 0) status = 'UNKNOWN';
    else if (present.length < envs.length) {
      status = present.length === 1 && envs.filter((e) => values[e] === undefined).length === 1
        ? 'EXTRA'
        : 'MISSING';
    } else if (new Set(present).size === 1) status = 'MATCH';
    else status = 'DIFFERENT';
    rows.push({
      id: `${category}:${name}`,
      category,
      configuration: name,
      values,
      status,
      severity: status === 'MATCH' ? 'INFO' : severity,
      details,
    });
  };

  const runtimeFields: Array<[string, keyof EnvironmentSnapshot['runtime']]> = [
    ['Operating system', 'os'],
    ['Kernel', 'kernel'],
    ['Architecture', 'architecture'],
    ['Node.js', 'nodeVersion'],
    ['Python', 'pythonVersion'],
    ['PHP', 'phpVersion'],
    ['Docker', 'dockerVersion'],
  ];
  for (const [label, field] of runtimeFields) {
    const values: Record<string, string | undefined> = {};
    for (const s of latest) {
      const v = s.runtime[field];
      values[s.environment] = typeof v === 'string' && v.length > 0 ? v : undefined;
    }
    key('runtime', label, values, 'CRITICAL', 'Runtime version or platform difference');
  }

  const containerNames = Array.from(
    new Set(latest.flatMap((s) => s.containers.map((c) => c.name))),
  ).sort();
  for (const name of containerNames) {
    const values: Record<string, string | undefined> = {};
    for (const s of latest) {
      const c = s.containers.find((item) => item.name === name);
      values[s.environment] = c ? `${c.image}:${c.tag}` : undefined;
    }
    key('container', `container/${name}`, values, 'CRITICAL', 'Container image or tag difference');
  }

  const dependencyKeys = Array.from(
    new Set(latest.flatMap((s) => s.dependencies.map((d) => `${d.ecosystem}/${d.name}`))),
  ).sort();
  for (const dep of dependencyKeys) {
    const values: Record<string, string | undefined> = {};
    for (const s of latest) {
      const found = s.dependencies.find((d) => `${d.ecosystem}/${d.name}` === dep);
      values[s.environment] = found ? found.version : undefined;
    }
    key('dependency', dep, values, 'WARNING', 'Dependency version or presence difference');
  }

  const envKeyNames = Array.from(new Set(latest.flatMap((s) => s.envKeys.map((e) => e.key)))).sort();
  for (const envName of envKeyNames) {
    const values: Record<string, string | undefined> = {};
    for (const s of latest) {
      const found = s.envKeys.find((e) => e.key === envName);
      // Never expose raw values; compare boolean presence and SHA-256 fingerprint prefix only.
      values[s.environment] = found
        ? found.isSet
          ? found.valueHash
            ? `set · sha256:${found.valueHash.slice(0, 10)}`
            : 'set'
          : 'unset'
        : undefined;
    }
    key('config', `env/${envName}`, values, 'CRITICAL', 'Environment key presence or hash difference');
  }

  const integrityPaths = Array.from(
    new Set(latest.flatMap((s) => Object.keys(s.integrityManifest ?? {}))),
  ).sort();
  for (const path of integrityPaths) {
    const values: Record<string, string | undefined> = {};
    for (const s of latest) {
      const hash = s.integrityManifest?.[path];
      values[s.environment] = hash ? `sha256:${hash.slice(0, 10)}` : undefined;
    }
    key('integrity', path, values, 'CRITICAL', 'SHA-256 file integrity digest difference');
  }

  return rows;
}

export interface InventoryRow {
  name: string;
  values: Record<string, string | undefined>;
  status: ComparisonStatus;
}

/** Real container or dependency inventory across observed service/environment snapshots. */
export function deriveInventory(
  snapshots: EnvironmentSnapshot[],
  category: 'container' | 'dependency',
): InventoryRow[] {
  const latest = latestBy(snapshots, (s) => `${s.service}/${s.environment}`, (s) => s.capturedAt);
  const keys = latest.map((s) => `${s.service}/${s.environment}`);
  const map = new Map<string, InventoryRow>();

  for (const snapshot of latest) {
    const column = `${snapshot.service}/${snapshot.environment}`;
    const items =
      category === 'container'
        ? snapshot.containers.map((c) => ({ name: c.name, value: `${c.image}:${c.tag}` }))
        : snapshot.dependencies.map((d) => ({ name: `${d.ecosystem}/${d.name}`, value: d.version }));

    for (const item of items) {
      const existing = map.get(item.name) ?? { name: item.name, values: {}, status: 'UNKNOWN' };
      existing.values[column] = item.value;
      map.set(item.name, existing);
    }
  }

  return Array.from(map.values())
    .map((row) => {
      const present = Object.values(row.values).filter((v) => v !== undefined);
      const status: ComparisonStatus =
        present.length === 0
          ? 'UNKNOWN'
          : present.length < keys.length
            ? 'MISSING'
            : new Set(present).size === 1
              ? 'MATCH'
              : 'DIFFERENT';
      return { ...row, status };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface ProjectRow {
  service: string;
  environments: string[];
  snapshotCount: number;
  reportCount: number;
  activeBaselines: number;
  lastSeen: string;
}

export function deriveProjects(
  snapshots: EnvironmentSnapshot[],
  reports: ReportRecord[],
  baselines: Array<{ service: string; isActive: boolean }>,
): ProjectRow[] {
  const services = Array.from(
    new Set([
      ...snapshots.map((s) => s.service),
      ...reports.map((r) => r.service),
      ...baselines.map((b) => b.service),
    ]),
  ).sort();

  return services.map((service) => {
    const serviceSnapshots = snapshots.filter((s) => s.service === service);
    const serviceReports = reports.filter((r) => r.service === service);
    const times = [
      ...serviceSnapshots.map((s) => s.capturedAt),
      ...serviceReports.map((r) => r.comparedAt),
    ].sort((a, b) => Date.parse(b) - Date.parse(a));
    return {
      service,
      environments: Array.from(new Set(serviceSnapshots.map((s) => s.environment))).sort(),
      snapshotCount: serviceSnapshots.length,
      reportCount: serviceReports.length,
      activeBaselines: baselines.filter((b) => b.service === service && b.isActive).length,
      lastSeen: times[0] ?? '',
    };
  });
}
