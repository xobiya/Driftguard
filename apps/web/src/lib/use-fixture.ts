'use client';

import { useEffect, useState } from 'react';
import { useDashboard } from './dashboard-store';
import { fixtureFor, type FixtureBundle, type FixtureScenario } from './mock-fixtures';

export function useFixture() {
  const d = useDashboard();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<FixtureBundle | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const t = setTimeout(() => {
      if (!active) return;
      if (d.scenario === 'ERROR') {
        setError('Fixture API unreachable (simulated 503). Retry to recover.');
        setData(null);
      } else if (d.scenario === 'LOADING') {
        setLoading(true);
      } else {
        setData(fixtureFor(d.scenario as FixtureScenario));
      }
      if (d.scenario !== 'LOADING') setLoading(false);
    }, 420);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [d.scenario, nonce]);

  return {
    data,
    loading,
    error,
    retry: () => setNonce((n) => n + 1),
    scenario: d.scenario,
  };
}
