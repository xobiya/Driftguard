'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { GateEvaluationResult, GatePolicyInput } from '@driftguard/contracts';
import { fixtureFor, FIXTURES, type FixtureScenario, type Verdict } from './mock-fixtures';
import { api } from './api';

type DataSource = 'fixture' | 'live';

interface DashboardState {
  scenario: FixtureScenario;
  setScenario: (s: FixtureScenario) => void;
  source: DataSource;
  setSource: (s: DataSource) => void;
  service: string;
  setService: (s: string) => void;
  environment: string;
  setEnvironment: (s: string) => void;
  railCollapsed: boolean;
  toggleRail: () => void;
  lightMode: boolean;
  toggleTheme: () => void;
  commandOpen: boolean;
  setCommandOpen: (v: boolean) => void;
  gateOpen: boolean;
  setGateOpen: (v: boolean) => void;
  evaluation: GateEvaluationResult | null;
  evaluateGate: () => Promise<void>;
  evaluating: boolean;
  policy: GatePolicyInput | null;
  setPolicy: (p: GatePolicyInput) => void;
  savePolicy: () => Promise<void>;
  savingPolicy: boolean;
  promoteTarget: string | null;
  setPromoteTarget: (id: string | null) => void;
  promote: () => Promise<void>;
  promoting: boolean;
  toast: string | null;
  setToast: (msg: string | null) => void;
}

const DashboardContext = createContext<DashboardState | null>(null);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [scenario, setScenarioState] = useState<FixtureScenario>('PASS');
  const [source, setSource] = useState<DataSource>('fixture');
  const [service, setService] = useState('prod-api');
  const [environment, setEnvironment] = useState('prod');
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [lightMode, setLightMode] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<GateEvaluationResult | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [policy, setPolicyState] = useState<GatePolicyInput | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [promoteTarget, setPromoteTarget] = useState<string | null>(null);
  const [promoting, setPromoting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const setScenario = useCallback((s: FixtureScenario) => {
    setScenarioState(s);
    setEvaluation(null);
    setToast(`Fixture preview: ${s}`);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('light', lightMode);
    document.documentElement.classList.toggle('dark', !lightMode);
  }, [lightMode]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(true);
      }
      if (e.key === 'Escape') {
        setCommandOpen(false);
        setGateOpen(false);
        setPromoteTarget(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const currentFixture = fixtureFor(scenario);
  const verdict: Verdict = currentFixture.scenario;

  useEffect(() => {
    if (!policy) setPolicyState({ ...FIXTURES[verdict].policy });
  }, [verdict, policy]);

  const evaluateGate = useCallback(async () => {
    setEvaluating(true);
    try {
      if (source === 'fixture') {
        await wait(600);
        setEvaluation(fixtureFor(scenario).evaluation);
      } else {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') ?? 'http://localhost:4000/api'}/gate/evaluate`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              service,
              environment,
              approvalsCount: 1,
              dispatchWebhook: false,
            }),
          },
        );
        if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
        setEvaluation((await res.json()) as GateEvaluationResult);
      }
      setGateOpen(true);
    } catch (err) {
      setToast(err instanceof Error ? err.message : String(err));
    } finally {
      setEvaluating(false);
    }
  }, [scenario, source, service, environment]);

  const savePolicy = useCallback(async () => {
    if (!policy) return;
    setSavingPolicy(true);
    try {
      if (source === 'live') {
        await api.updatePolicy(policy.id!, policy);
      } else {
        await wait(500);
      }
      setToast('Policy saved and validated');
    } catch (err) {
      setToast(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingPolicy(false);
    }
  }, [policy, source]);

  const promote = useCallback(async () => {
    if (!promoteTarget) return;
    setPromoting(true);
    try {
      if (source === 'live') {
        await api.promoteBaseline(promoteTarget, 'Promoted via dashboard');
      } else {
        await wait(500);
      }
      setToast(`Snapshot ${promoteTarget.slice(0, 8)} promoted to golden baseline`);
      setPromoteTarget(null);
    } catch (err) {
      setToast(err instanceof Error ? err.message : String(err));
    } finally {
      setPromoting(false);
    }
  }, [promoteTarget, source]);

  const value = useMemo<DashboardState>(
    () => ({
      scenario,
      setScenario,
      source,
      setSource,
      service,
      setService,
      environment,
      setEnvironment,
      railCollapsed,
      toggleRail: () => setRailCollapsed((v) => !v),
      lightMode,
      toggleTheme: () => setLightMode((v) => !v),
      commandOpen,
      setCommandOpen,
      gateOpen,
      setGateOpen,
      evaluation,
      evaluateGate,
      evaluating,
      policy,
      setPolicy: setPolicyState,
      savePolicy,
      savingPolicy,
      promoteTarget,
      setPromoteTarget,
      promote,
      promoting,
      toast,
      setToast,
    }),
    [
      scenario,
      setScenario,
      source,
      service,
      environment,
      railCollapsed,
      lightMode,
      commandOpen,
      gateOpen,
      evaluation,
      evaluateGate,
      evaluating,
      policy,
      savePolicy,
      savingPolicy,
      promoteTarget,
      promote,
      promoting,
      toast,
    ],
  );

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error('useDashboard must be used within DashboardProvider');
  return ctx;
}
