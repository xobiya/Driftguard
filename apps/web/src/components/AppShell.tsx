'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { EnvironmentName } from '@driftguard/contracts';
import { FixtureMode, useDrift } from '@/context/DriftContext';
import { CommandPalette } from './CommandPalette';
import { GateDecisionDrawer } from './GateDecisionDrawer';
import { GateBadge } from './StatusBadge';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', short: 'OV' },
  { href: '/inspector', label: 'Drift Inspector', short: 'DI' },
  { href: '/baselines', label: 'Baselines & Policies', short: 'BP' },
  { href: '/audit', label: 'Audit Log', short: 'AL' },
  { href: '/ui-preview', label: 'UI Preview', short: 'UI' },
];

const FIXTURES: FixtureMode[] = ['LIVE', 'PASS', 'WARN', 'BLOCK'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    service,
    setService,
    environment,
    setEnvironment,
    fixtureMode,
    setFixtureMode,
    theme,
    toggleTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    setCommandOpen,
    triggerGateEvaluation,
    evaluating,
    baselines,
    reports,
    apiError,
    refreshAll,
  } = useDrift();

  const activeBaseline = baselines.find((b) => b.isActive) ?? baselines[0];
  const latestReport = reports[0];

  return (
    <div className="flex min-h-screen">
      {/* Persistent Left Rail */}
      <aside
        className={`flex shrink-0 flex-col border-r dg-hairline transition-all duration-200 ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex h-14 items-center justify-between border-b dg-hairline px-3.5">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 ring-1 ring-emerald-500/40">
              <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                DG
              </span>
            </div>
            {!sidebarCollapsed && (
              <span className="truncate text-sm font-semibold tracking-tight dg-text">
                DriftGuard
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded p-1 font-mono text-xs dg-text-muted dg-row-hover hover:dg-text"
          >
            {sidebarCollapsed ? '»' : '«'}
          </button>
        </div>

        {/* Service & Environment Selector */}
        {!sidebarCollapsed && (
          <div className="space-y-2 border-b dg-hairline p-3">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider dg-text-muted">
                Service
              </span>
              <select
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="dg-input mt-1 w-full rounded-md px-2.5 py-1.5 font-mono text-xs focus:border-emerald-500 focus:outline-none"
              >
                <option value="payments-api">payments-api</option>
                <option value="worker-queue">worker-queue</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider dg-text-muted">
                Target Env
              </span>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as EnvironmentName)}
                className="dg-input mt-1 w-full rounded-md px-2.5 py-1.5 font-mono text-xs focus:border-emerald-500 focus:outline-none"
              >
                <option value="prod">prod</option>
                <option value="staging">staging</option>
                <option value="dev">dev</option>
              </select>
            </label>
          </div>
        )}

        {/* Primary Views */}
        <nav className="flex-1 space-y-1 p-2.5" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/35 dark:text-emerald-400'
                    : 'dg-text-muted dg-row-hover hover:dg-text'
                }`}
                title={item.label}
              >
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border dg-hairline font-mono text-[10px]">
                  {item.short}
                </span>
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Compact Demo Fixture Switcher */}
        {!sidebarCollapsed && (
          <div className="border-t dg-hairline p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider dg-text-muted">
                Demo Fixture
              </span>
              {fixtureMode !== 'LIVE' && (
                <span className="font-mono text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                  SAFE PREVIEW
                </span>
              )}
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1">
              {FIXTURES.map((mode) => {
                const active = fixtureMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFixtureMode(mode)}
                    className={`rounded py-1 font-mono text-[10px] font-semibold transition ${
                      active
                        ? 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300'
                        : 'border dg-hairline dg-text-muted dg-row-hover hover:dg-text'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Command Bar */}
        <header
          className="sticky top-0 z-30 flex h-14 flex-wrap items-center justify-between gap-3 border-b dg-hairline px-4 sm:px-6"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5 rounded-md border dg-hairline px-2.5 py-1">
              <span className="dg-text-muted">Baseline:</span>
              <span className="font-mono font-medium dg-text">
                {activeBaseline?.snapshot?.sourceLabel ?? 'prod-golden-v2.4.1'}
              </span>
            </div>
            <span className="hidden font-mono text-[11px] dg-text-muted tabular-nums md:inline">
              Last sync:{' '}
              {latestReport
                ? new Date(latestReport.comparedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '—'}
            </span>
            <GateBadge status={latestReport?.gateDecision} />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden items-center gap-2 rounded-lg border dg-hairline px-2.5 py-1.5 text-xs dg-text-muted transition dg-row-hover hover:dg-text sm:flex"
            >
              <span>Quick Search</span>
              <kbd className="rounded border dg-hairline px-1 font-mono text-[10px]">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-lg border dg-hairline px-2.5 py-1.5 font-mono text-xs dg-text-secondary transition dg-row-hover"
            >
              {theme === 'dark' ? '☀ Light' : '☾ Dark'}
            </button>

            <button
              type="button"
              disabled={evaluating}
              onClick={() => void triggerGateEvaluation()}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
            >
              {evaluating ? 'Evaluating...' : 'Evaluate Gate'}
            </button>
          </div>
        </header>

        {/* Explicit Error / Retry Banner */}
        {apiError && fixtureMode === 'LIVE' && (
          <div className="flex items-center justify-between gap-4 border-b border-amber-500/30 bg-amber-500/10 px-6 py-2.5 text-xs text-amber-800 dark:text-amber-300">
            <span>
              API connection warning ({apiError}). Showing seeded fallback snapshot until backend
              reconnects.
            </span>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="rounded border border-amber-600/40 px-2.5 py-1 font-medium hover:bg-amber-500/20"
            >
              Retry
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <CommandPalette />
      <GateDecisionDrawer />
    </div>
  );
}
