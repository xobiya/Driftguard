'use client';

import { useState } from 'react';
import type { DemoScenario } from '@driftguard/contracts';
import { DriftDiffViewer } from '@/components/DriftDiffViewer';
import { GateBadge } from '@/components/StatusBadge';
import { api, DemoSimulationResponse } from '@/lib/api';
import { buildSeededSimulation } from '@/lib/fixtures';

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

  const runScenario = async (scenario: DemoScenario) => {
    setLoading(scenario);
    try {
      const res = await api.runDemo(scenario);
      setResult(res);
    } catch {
      setResult(buildSeededSimulation(scenario));
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight dg-text">Simulation / Demo Mode</h1>
        <p className="mt-1 text-xs dg-text-muted">
          Preview deterministic PASS, WARN, and BLOCK gatekeeper outcomes without mutating real
          baselines.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {SCENARIOS.map((s) => (
          <button
            key={s.key}
            type="button"
            disabled={loading !== null}
            onClick={() => void runScenario(s.key)}
            className={`dg-panel p-4 text-left transition dg-row-hover ${
              result?.scenario === s.key ? 'ring-1 ring-emerald-500/50' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold dg-text">{s.title}</span>
              <GateBadge status={s.key} />
            </div>
            <p className="mt-2 text-xs dg-text-muted">{s.desc}</p>
          </button>
        ))}
      </div>

      {result && (
        <div className="space-y-4">
          <div className="dg-panel flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-2.5">
              <GateBadge status={result.evaluation.decision} />
              <span className="text-xs font-medium dg-text">{result.evaluation.message}</span>
            </div>
            <span className="font-mono text-xs dg-text-muted">
              mutatedProductionBaseline:{' '}
              <span className="text-emerald-600 dark:text-emerald-400">false</span>
            </span>
          </div>
          <DriftDiffViewer items={result.report.items} envIgnorePatterns={['DEBUG_*', 'OTEL_*']} />
        </div>
      )}
    </div>
  );
}
