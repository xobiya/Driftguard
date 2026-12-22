'use client';

import { useState } from 'react';
import type { DemoScenario } from '@driftguard/contracts';
import { FlaskConical, ShieldCheck } from 'lucide-react';
import { DriftDiffViewer } from '@/components/DriftDiffViewer';
import { PageHeader } from '@/components/ui/PageHeader';
import { GateBadge, StatusBadge } from '@/components/ui/StatusPrimitives';
import { ErrorState } from '@/components/ui/StateViews';
import { api, DemoSimulationResponse } from '@/lib/api';
import { buildSeededSimulation } from '@/lib/fixtures';
import { cn } from '@/components/ui/cn';

const SCENARIOS: Array<{ key: DemoScenario; title: string; desc: string }> = [
  {
    key: 'PASS',
    title: 'PASS Scenario',
    desc: 'Target matches the golden production baseline cleanly with zero drift.',
  },
  {
    key: 'WARN',
    title: 'WARN Scenario',
    desc: 'Minor image tag bump, resource shift, and new optional env key within tolerance.',
  },
  {
    key: 'BLOCK',
    title: 'BLOCK Scenario',
    desc: 'Major container/dep drift, missing env key, missing redis, and SHA-256 integrity tampering.',
  },
];

export default function DemoPage() {
  const [result, setResult] = useState<DemoSimulationResponse | null>(() =>
    buildSeededSimulation('BLOCK'),
  );
  const [loading, setLoading] = useState<DemoScenario | null>(null);
  const [offline, setOffline] = useState(false);

  const runScenario = async (scenario: DemoScenario) => {
    setLoading(scenario);
    setOffline(false);
    try {
      const res = await api.runDemo(scenario);
      setResult(res);
    } catch {
      setResult(buildSeededSimulation(scenario));
      setOffline(true);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Simulation / Demo Mode"
        subtitle="Preview deterministic PASS, WARN, and BLOCK gatekeeper outcomes without mutating real baselines."
        badge={<StatusBadge tone="warning" label="DEMO FIXTURE" />}
      />

      {offline && (
        <ErrorState
          title="Demo API unavailable"
          message="Showing a locally seeded simulation instead of the backend result."
        />
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {SCENARIOS.map((s) => (
          <button
            key={s.key}
            type="button"
            disabled={loading !== null}
            onClick={() => void runScenario(s.key)}
            aria-pressed={result?.scenario === s.key}
            className={cn(
              'dg-panel focus-ring p-4 text-left transition-colors hover:bg-hover/60 disabled:opacity-60',
              result?.scenario === s.key && 'border-[var(--status-info-border)] bg-[var(--brand-soft)]',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-ink">{s.title}</span>
              <GateBadge status={s.key} compact />
            </div>
            <p className="mt-2 text-xs text-secondary">{s.desc}</p>
            <span className="mt-3 inline-flex items-center gap-1 font-mono text-[11px] text-[var(--brand-accent)]">
              {loading === s.key ? 'Running…' : 'Run simulation'}
            </span>
          </button>
        ))}
      </div>

      {result && (
        <div className="space-y-4">
          <div className="dg-panel flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-2.5">
              <GateBadge status={result.evaluation.decision} />
              <span className="text-xs font-medium text-ink">{result.evaluation.message}</span>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--status-healthy-text)]" aria-hidden="true" />
              mutatedProductionBaseline: <span className="text-[var(--status-healthy-text)]">false</span>
            </span>
          </div>
          <DriftDiffViewer items={result.report.items} envIgnorePatterns={['DEBUG_*', 'OTEL_*']} />
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-muted">
        <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
        Demo data is explicitly labeled and never written to the live baseline or audit trail.
      </p>
    </div>
  );
}
