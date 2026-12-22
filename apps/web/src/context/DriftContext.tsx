'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  DemoScenario,
  EnvironmentName,
  EnvironmentSnapshot,
  GateEvaluationResult,
} from '@driftguard/contracts';
import {
  api,
  AuditLogRecord,
  BaselineRecord,
  GatePolicyRecord,
  ReportRecord,
} from '@/lib/api';
import {
  buildSeededReports,
  buildSeededSimulation,
  SEEDED_AUDIT_LOGS,
  SEEDED_BASELINE,
  SEEDED_BASELINE_RECORD,
  SEEDED_POLICY_RECORD,
} from '@/lib/fixtures';

export type FixtureMode = 'LIVE' | DemoScenario;
export type ThemeMode = 'dark' | 'light';
export type DataMode = 'live' | 'demo' | 'fallback';

interface DriftContextValue {
  service: string;
  setService: (s: string) => void;
  services: string[];
  environment: EnvironmentName;
  setEnvironment: (e: EnvironmentName) => void;
  fixtureMode: FixtureMode;
  setFixtureMode: (m: FixtureMode) => void;
  dataMode: DataMode;
  theme: ThemeMode;
  toggleTheme: () => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (c: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (o: boolean) => void;
  gateDrawerOpen: boolean;
  setGateDrawerOpen: (o: boolean) => void;
  latestEvaluation: GateEvaluationResult | null;
  triggerGateEvaluation: () => Promise<void>;
  evaluating: boolean;
  loading: boolean;
  refreshing: boolean;
  lastUpdated: string | null;
  apiError: string | null;
  snapshots: EnvironmentSnapshot[];
  baselines: BaselineRecord[];
  reports: ReportRecord[];
  policies: GatePolicyRecord[];
  auditLogs: AuditLogRecord[];
  refreshAll: () => Promise<void>;
  setBaselinesOptimistic: React.Dispatch<React.SetStateAction<BaselineRecord[]>>;
  setPoliciesOptimistic: React.Dispatch<React.SetStateAction<GatePolicyRecord[]>>;
  announcement: string;
}

const DriftContext = createContext<DriftContextValue | null>(null);

export function DriftProvider({ children }: { children: React.ReactNode }) {
  const [service, setService] = useState('payments-api');
  const [environment, setEnvironment] = useState<EnvironmentName>('prod');
  const [fixtureMode, setFixtureMode] = useState<FixtureMode>('LIVE');
  const [dataMode, setDataMode] = useState<DataMode>('live');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [gateDrawerOpen, setGateDrawerOpen] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const [snapshots, setSnapshots] = useState<EnvironmentSnapshot[]>([]);
  const [baselines, setBaselines] = useState<BaselineRecord[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [policies, setPolicies] = useState<GatePolicyRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [latestEvaluation, setLatestEvaluation] = useState<GateEvaluationResult | null>(null);

  const services = useMemo(() => {
    const set = new Set<string>([service]);
    for (const s of snapshots) set.add(s.service);
    for (const r of reports) set.add(r.service);
    for (const b of baselines) set.add(b.service);
    return Array.from(set).sort();
  }, [baselines, reports, service, snapshots]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('driftguard-theme');
      if (saved === 'light' || saved === 'dark') {
        setTheme(saved);
        document.documentElement.setAttribute('data-theme', saved);
        document.documentElement.classList.remove('dark', 'light');
        document.documentElement.classList.add(saved);
      }

      const savedSidebar = localStorage.getItem('driftguard-sidebar-collapsed');
      if (savedSidebar === 'true') setSidebarCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', next);
        document.documentElement.classList.remove('dark', 'light');
        document.documentElement.classList.add(next);
      }
      try {
        localStorage.setItem('driftguard-theme', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const setSidebarCollapsedPersisted = useCallback((collapsed: boolean) => {
    setSidebarCollapsed(collapsed);
    try {
      localStorage.setItem('driftguard-sidebar-collapsed', String(collapsed));
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setRefreshing(true);
    setApiError(null);

    if (fixtureMode !== 'LIVE') {
      setDataMode('demo');
      try {
        const sim = await api.runDemo(fixtureMode);
        setSnapshots([sim.baseline, sim.target]);
        setBaselines([SEEDED_BASELINE_RECORD]);
        setPolicies([SEEDED_POLICY_RECORD]);
        setAuditLogs(SEEDED_AUDIT_LOGS);
        setReports([
          {
            id: `demo-${fixtureMode.toLowerCase()}`,
            service: sim.target.service,
            baselineId: sim.baseline.id,
            targetId: sim.target.id,
            baselineEnv: sim.baseline.environment,
            targetEnv: sim.target.environment,
            comparedAt: sim.report.comparedAt,
            criticalCount: sim.report.summary.CRITICAL,
            warningCount: sim.report.summary.WARNING,
            infoCount: sim.report.summary.INFO,
            totalCount: sim.report.summary.total,
            gateDecision: sim.evaluation.decision,
            gateMessage: sim.evaluation.message,
            payload: sim.report,
            commit: sim.target.id.slice(0, 7),
            imageTag: sim.target.sourceLabel,
          },
          ...buildSeededReports(),
        ]);
        setLatestEvaluation(sim.evaluation);
      } catch (err) {
        setApiError('Live service is unavailable. Showing demo preview data.');
        const sim = buildSeededSimulation(fixtureMode);
        setSnapshots([sim.baseline, sim.target]);
        setBaselines([SEEDED_BASELINE_RECORD]);
        setPolicies([SEEDED_POLICY_RECORD]);
        setAuditLogs(SEEDED_AUDIT_LOGS);
        setReports(buildSeededReports());
        setLatestEvaluation(sim.evaluation);
      } finally {
        setLastUpdated(new Date().toISOString());
        setLoading(false);
        setRefreshing(false);
      }
      return;
    }

    try {
      const [s, b, r, p, a] = await Promise.all([
        api.getSnapshots(service),
        api.getBaselines(service),
        api.getReports(service),
        api.getPolicies(service),
        api.getAuditLogs(),
      ]);
      setSnapshots(s);
      setBaselines(b);
      setReports(r);
      setPolicies(p);
      setAuditLogs(a);
      setDataMode('live');
      if (r.length > 0 && r[0].gateDecision) {
        setLatestEvaluation({
          decision: r[0].gateDecision,
          passed: r[0].gateDecision !== 'BLOCK',
          message: r[0].gateMessage ?? 'Evaluated against active baseline.',
          reasons: [],
          reportId: r[0].id,
          policyName: p[0]?.name ?? 'prod-strict',
          evaluatedAt: r[0].comparedAt,
          summary: r[0].payload.summary,
        });
      } else {
        setLatestEvaluation(null);
      }
    } catch (err) {
      setApiError('Live service is unavailable. Showing demo preview data.');
      // Offline preview state is explicitly labelled as fallback and never as live results.
      setDataMode('fallback');
      setSnapshots([SEEDED_BASELINE]);
      setBaselines([SEEDED_BASELINE_RECORD]);
      setPolicies([SEEDED_POLICY_RECORD]);
      setAuditLogs(SEEDED_AUDIT_LOGS);
      setReports(buildSeededReports());
      setLatestEvaluation(null);
    } finally {
      setLastUpdated(new Date().toISOString());
      setLoading(false);
      setRefreshing(false);
    }
  }, [fixtureMode, service]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const triggerGateEvaluation = useCallback(async () => {
    setEvaluating(true);
    try {
      if (fixtureMode !== 'LIVE') {
        const sim = await api.runDemo(fixtureMode).catch(() => buildSeededSimulation(fixtureMode));
        setLatestEvaluation(sim.evaluation);
        setAnnouncement(`Gate evaluated: ${sim.evaluation.decision}. ${sim.evaluation.message}`);
        setGateDrawerOpen(true);
        return;
      }

      const latestReport = reports[0];
      if (latestReport && dataMode === 'live') {
        const res = await api.evaluateGate({
          reportId: latestReport.id,
          service,
          environment,
        });
        setLatestEvaluation(res.evaluation);
        setAnnouncement(`Gate evaluated: ${res.evaluation.decision}. ${res.evaluation.message}`);
        setGateDrawerOpen(true);
        await refreshAll();
      } else {
        setAnnouncement('Connect the live API before evaluating a production gate.');
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gate evaluation failed');
    } finally {
      setEvaluating(false);
    }
  }, [dataMode, environment, fixtureMode, refreshAll, reports, service]);

  return (
    <DriftContext.Provider
      value={{
        service,
        setService,
        services,
        environment,
        setEnvironment,
        fixtureMode,
        setFixtureMode,
        dataMode,
        theme,
        toggleTheme,
        sidebarCollapsed,
        setSidebarCollapsed: setSidebarCollapsedPersisted,
        commandOpen,
        setCommandOpen,
        gateDrawerOpen,
        setGateDrawerOpen,
        latestEvaluation,
        triggerGateEvaluation,
        evaluating,
        loading,
        refreshing,
        lastUpdated,
        apiError,
        snapshots,
        baselines,
        reports,
        policies,
        auditLogs,
        refreshAll,
        setBaselinesOptimistic: setBaselines,
        setPoliciesOptimistic: setPolicies,
        announcement,
      }}
    >
      {children}
      <div className="sr-only" aria-live="polite" role="status">
        {announcement}
      </div>
    </DriftContext.Provider>
  );
}

export function useDrift() {
  const ctx = useContext(DriftContext);
  if (!ctx) throw new Error('useDrift must be used inside DriftProvider');
  return ctx;
}
