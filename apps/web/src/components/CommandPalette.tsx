'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDrift } from '@/context/DriftContext';

export function CommandPalette() {
  const router = useRouter();
  const { commandOpen, setCommandOpen, setFixtureMode, triggerGateEvaluation, toggleTheme } =
    useDrift();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!commandOpen) setQuery('');
  }, [commandOpen]);

  useEffect(() => {
    if (!commandOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCommandOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandOpen, setCommandOpen]);

  const actions = useMemo(
    () => [
      { label: 'Go to Overview Dashboard', group: 'Navigation', run: () => router.push('/') },
      {
        label: 'Go to Drift Inspector',
        group: 'Navigation',
        run: () => router.push('/inspector'),
      },
      {
        label: 'Go to Baselines & Policies',
        group: 'Navigation',
        run: () => router.push('/baselines'),
      },
      { label: 'Go to Audit Log', group: 'Navigation', run: () => router.push('/audit') },
      {
        label: 'Open Component UI Preview (/ui-preview)',
        group: 'Navigation',
        run: () => router.push('/ui-preview'),
      },
      {
        label: 'Evaluate CI Gate Now',
        group: 'Actions',
        run: () => {
          void triggerGateEvaluation();
        },
      },
      { label: 'Preview Demo: PASS', group: 'Fixtures', run: () => setFixtureMode('PASS') },
      { label: 'Preview Demo: WARN', group: 'Fixtures', run: () => setFixtureMode('WARN') },
      { label: 'Preview Demo: BLOCK', group: 'Fixtures', run: () => setFixtureMode('BLOCK') },
      { label: 'Switch to Live Backend Data', group: 'Fixtures', run: () => setFixtureMode('LIVE') },
      { label: 'Toggle Dark / High-Contrast Light Theme', group: 'Preferences', run: toggleTheme },
    ],
    [router, setFixtureMode, toggleTheme, triggerGateEvaluation],
  );

  if (!commandOpen) return null;

  const filtered = actions.filter((a) =>
    a.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-24 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Command Palette"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="dg-modal w-full max-w-lg overflow-hidden rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b dg-hairline px-4 py-3">
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to view, evaluate gate, or switch fixture..."
            className="w-full bg-transparent text-sm dg-text placeholder-slate-400 focus:outline-none"
          />
        </div>
        <div className="max-h-72 overflow-y-auto p-2">
          {filtered.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                item.run();
                setCommandOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm dg-text transition dg-row-hover"
            >
              <span>{item.label}</span>
              <span className="font-mono text-[10px] uppercase tracking-wider dg-text-muted">
                {item.group}
              </span>
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="px-3 py-6 text-center text-xs dg-text-muted">No matching commands.</p>
          )}
        </div>
      </div>
    </div>
  );
}
