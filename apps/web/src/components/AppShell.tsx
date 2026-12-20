'use client';

import { useState } from 'react';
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
  const [mobileOpen, setMobileOpen] = useState(false);

  const {
    service,
    setService,
    environment,
    setEnvironment,
    fixtureMode,
    setFixtureMode,
    theme,
    toggleTheme,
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

  const SidebarBody = (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b dg-hairline px-5">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E8431C] text-white shadow-sm">
              <span className="font-mono text-xs font-bold tracking-tighter">DG</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight dg-text">DriftGuard</span>
              <span className="rounded-md border dg-hairline px-1.5 py-0.5 font-mono text-[10px] dg-text-muted">
                v2.0
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg border dg-hairline px-2 py-1 text-xs dg-text-muted md:hidden"
          >
            ✕
          </button>
        </div>

        {/* Service & Target Environment Selectors */}
        <div className="space-y-2.5 border-b dg-hairline p-4">
          <label className="block">
            <span className="text-[10px] font-semibold uppercase tracking-wider dg-text-muted">
              Service
            </span>
            <select
              value={service}
              onChange={(e) => setService(e.target.value)}
              className="dg-input mt-1 w-full rounded-xl px-3 py-2 font-mono text-xs focus:border-[#E8431C] focus:outline-none"
            >
              <option value="payments-api">payments-api</option>
              <option value="worker-queue">worker-queue</option>
            </select>
          </label>
          <label className="block">
            <span className="text-[10px] font-semibold uppercase tracking-wider dg-text-muted">
              Target Environment
            </span>
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as EnvironmentName)}
              className="dg-input mt-1 w-full rounded-xl px-3 py-2 font-mono text-xs focus:border-[#E8431C] focus:outline-none"
            >
              <option value="prod">prod</option>
              <option value="staging">staging</option>
              <option value="dev">dev</option>
            </select>
          </label>
        </div>

        {/* Primary Navigation */}
        <nav className="space-y-1 p-3" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition ${
                  active
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-white dark:text-zinc-950 light:bg-[#F9FAFB] light:text-zinc-950 border dg-hairline'
                    : 'dg-text-muted dg-row-hover hover:dg-text'
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[10px] ${
                    active
                      ? 'bg-zinc-900/10 text-zinc-900'
                      : 'border dg-hairline dg-text-muted'
                  }`}
                >
                  {item.short}
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Compact Footer: Demo Fixture Switcher + Theme Toggle */}
      <div className="space-y-3 border-t dg-hairline p-4">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider dg-text-muted">
              Demo Fixture
            </span>
            {fixtureMode !== 'LIVE' && (
              <span className="font-mono text-[10px] font-semibold text-amber-600 dark:text-[#F5B800]">
                PREVIEW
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
                  className={`rounded-lg py-1.5 font-mono text-[10px] font-semibold transition ${
                    active
                      ? 'bg-[#E8431C] text-white shadow-sm'
                      : 'border dg-hairline dg-text-muted dg-row-hover hover:dg-text'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="flex w-full items-center justify-between rounded-xl border dg-hairline px-3 py-2 text-xs font-medium dg-text transition dg-row-hover"
        >
          <span>Theme</span>
          <span className="font-mono text-[11px] dg-text-muted">
            {theme === 'dark' ? '☾ Dark (FinPoint)' : '☀ Light (Sypher)'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* Desktop & Tablet Fixed Left Sidebar */}
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r dg-hairline md:block"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        {SidebarBody}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-64 border-r dg-hairline"
            style={{ backgroundColor: 'var(--bg-surface)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {SidebarBody}
          </aside>
        </div>
      )}

      {/* Right Main Area (offset by fixed sidebar on md+) */}
      <div className="flex min-h-screen flex-col md:pl-64">
        {/* Top Sticky Header Bar */}
        <header
          className="sticky top-0 z-30 flex h-16 flex-wrap items-center justify-between gap-3 border-b dg-hairline px-4 sm:px-6 lg:px-8"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border dg-hairline px-2.5 py-1.5 font-mono text-xs dg-text md:hidden"
            >
              ☰
            </button>

            <div className="flex items-center gap-1.5 rounded-full border dg-hairline px-3 py-1">
              <span className="dg-text-muted">Baseline:</span>
              <span className="font-mono font-medium dg-text">
                {activeBaseline?.snapshot?.sourceLabel ?? 'payments-api@v2.4.1'}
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
              className="hidden items-center gap-2 rounded-xl border dg-hairline px-3 py-1.5 text-xs dg-text-muted transition dg-row-hover hover:dg-text sm:flex"
            >
              <span>Search</span>
              <kbd className="rounded border dg-hairline px-1.5 py-0.5 font-mono text-[10px]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              disabled={evaluating}
              onClick={() => void triggerGateEvaluation()}
              className="rounded-xl bg-[#E8431C] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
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
              className="rounded-lg border border-amber-600/40 px-2.5 py-1 font-medium hover:bg-amber-500/20"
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
