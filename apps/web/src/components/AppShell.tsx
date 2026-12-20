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
const FIXTURE_SHORT: Record<FixtureMode, string> = {
  LIVE: 'L',
  PASS: 'P',
  WARN: 'W',
  BLOCK: 'B',
};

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
    sidebarCollapsed,
    setSidebarCollapsed,
  } = useDrift();

  const activeBaseline = baselines.find((b) => b.isActive) ?? baselines[0];
  const latestReport = reports[0];
  const verdict = latestReport?.gateDecision;
  const healthTone =
    verdict === 'BLOCK'
      ? { dot: 'bg-block', label: 'blocked', text: 'text-block' }
      : verdict === 'WARN'
        ? { dot: 'bg-warn', label: 'watch', text: 'text-warn' }
        : { dot: 'bg-pass', label: 'healthy', text: 'text-pass' };

  const renderSidebarBody = (collapsed: boolean, mobile = false) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className={`flex h-16 items-center border-b dg-hairline ${collapsed ? 'justify-center px-2' : 'justify-between px-5'}`}>
          <Link
            href="/"
            onClick={() => mobile && setMobileOpen(false)}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pass/15 text-xs font-bold text-pass ring-1 ring-pass/30">
              DG
            </div>
            {!collapsed && (
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight dg-text">DriftGuard</span>
                <span className="rounded border dg-hairline px-1.5 py-0.5 font-mono text-[10px] dg-text-muted">
                  v2.0
                </span>
              </div>
            )}
          </Link>
          {mobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="focus-ring rounded border dg-hairline px-2 py-1 text-xs dg-text-muted"
            >
              ✕
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!collapsed)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="focus-ring rounded border dg-hairline px-1.5 py-1 text-xs dg-text-muted"
            >
              {collapsed ? '»' : '«'}
            </button>
          )}
        </div>

        <div className={`space-y-2.5 border-b dg-hairline ${collapsed ? 'p-2' : 'p-4'}`}>
          <label className="block">
            <span className={`text-[10px] font-semibold uppercase tracking-wider dg-text-muted ${collapsed ? 'sr-only' : ''}`}>
              Service
            </span>
            <select
              value={service}
              onChange={(e) => setService(e.target.value)}
              aria-label="Service"
              title={service}
              className={`dg-input focus-ring mt-1 w-full py-2 font-mono text-xs ${collapsed ? 'px-1 text-center' : 'px-3'}`}
            >
              <option value="payments-api">payments-api</option>
              <option value="worker-queue">worker-queue</option>
            </select>
          </label>
          <label className="block">
            <span className={`text-[10px] font-semibold uppercase tracking-wider dg-text-muted ${collapsed ? 'sr-only' : ''}`}>
              Target Environment
            </span>
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as EnvironmentName)}
              aria-label="Target environment"
              title={environment}
              className={`dg-input focus-ring mt-1 w-full py-2 font-mono text-xs ${collapsed ? 'px-1 text-center' : 'px-3'}`}
            >
              <option value="prod">prod</option>
              <option value="staging">staging</option>
              <option value="dev">dev</option>
            </select>
          </label>
        </div>

        <nav className={`space-y-1 ${collapsed ? 'p-2' : 'p-3'}`} aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                onClick={() => mobile && setMobileOpen(false)}
                className={`focus-ring flex items-center rounded-lg text-xs font-medium transition ${
                  collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5'
                } ${
                  active
                    ? 'bg-pass/10 text-pass ring-1 ring-inset ring-pass/20'
                    : 'dg-text-muted dg-row-hover hover:dg-text'
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[10px] ${
                    active ? 'bg-pass/15 text-pass' : 'border dg-hairline dg-text-muted'
                  }`}
                >
                  {item.short}
                </span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className={`space-y-3 border-t dg-hairline ${collapsed ? 'p-2' : 'p-4'}`}>
        <div>
          <div className="flex items-center justify-between">
            {!collapsed && (
              <span className="text-[10px] font-semibold uppercase tracking-wider dg-text-muted">
                Demo Fixture
              </span>
            )}
            {!collapsed && fixtureMode !== 'LIVE' && (
              <span className="font-mono text-[10px] font-semibold text-warn">PREVIEW</span>
            )}
          </div>
          <div className={`mt-2 grid gap-1 ${collapsed ? 'grid-cols-2' : 'grid-cols-4'}`}>
            {FIXTURES.map((mode) => {
              const active = fixtureMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  title={mode}
                  onClick={() => setFixtureMode(mode)}
                  className={`focus-ring rounded py-1.5 font-mono text-[10px] font-semibold transition ${
                    active
                      ? mode === 'BLOCK'
                        ? 'bg-block/15 text-block ring-1 ring-block/30'
                        : mode === 'WARN'
                          ? 'bg-warn/15 text-warn ring-1 ring-warn/30'
                          : 'bg-pass/15 text-pass ring-1 ring-pass/30'
                      : 'border dg-hairline dg-text-muted dg-row-hover hover:dg-text'
                  }`}
                >
                  {collapsed ? FIXTURE_SHORT[mode] : mode}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          title={theme === 'dark' ? 'Dark theme' : 'Light theme'}
          className={`focus-ring flex w-full items-center justify-between rounded-lg border dg-hairline text-xs font-medium dg-text dg-row-hover ${
            collapsed ? 'justify-center px-2 py-2' : 'px-3 py-2'
          }`}
        >
          {!collapsed && <span>Theme</span>}
          <span className="font-mono text-[11px] dg-text-muted">
            {theme === 'dark' ? '☾' : '☀'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden border-r dg-hairline bg-surface md:block ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderSidebarBody(sidebarCollapsed)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-64 border-r dg-hairline bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}

      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-200 ${
          sidebarCollapsed ? 'md:pl-[76px]' : 'md:pl-64'
        }`}
      >
        <header className="sticky top-0 z-30 flex h-16 flex-wrap items-center justify-between gap-3 border-b dg-hairline bg-surface px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="focus-ring rounded border dg-hairline px-2.5 py-1.5 font-mono text-xs dg-text md:hidden"
            >
              ☰
            </button>

            <div className="flex items-center gap-1.5 rounded-full border dg-hairline bg-elevated px-3 py-1">
              <span className="dg-text-muted">Baseline</span>
              <span className="font-mono font-medium dg-text">
                {activeBaseline?.snapshot?.sourceLabel ?? 'prod-golden-v2.4.1'}
              </span>
            </div>

            <span className="hidden font-mono text-[11px] dg-text-muted tabular-nums md:inline">
              Last ingest {latestReport ? new Date(latestReport.comparedAt).toLocaleTimeString() : '—'}
            </span>

            <span
              className={`hidden items-center gap-1.5 rounded-full border dg-hairline px-2.5 py-1 font-mono text-[11px] ${healthTone.text} sm:flex`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${healthTone.dot}`} />
              {healthTone.label}
            </span>

            <GateBadge status={verdict} compact />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="focus-ring flex items-center gap-2 rounded-lg border dg-hairline px-2.5 py-1.5 text-xs dg-text-muted dg-row-hover hover:dg-text"
            >
              <span aria-hidden="true">⌕</span>
              <span className="hidden sm:inline">Filter / search</span>
              <kbd className="hidden rounded border dg-hairline px-1 font-mono text-[10px] sm:inline">⌘K</kbd>
            </button>

            <button
              type="button"
              disabled={evaluating}
              onClick={() => void triggerGateEvaluation()}
              className="focus-ring rounded-lg bg-pass px-3.5 py-1.5 text-xs font-semibold text-canvas transition hover:opacity-90 disabled:opacity-60"
            >
              {evaluating ? 'Evaluating…' : 'Evaluate Gate'}
            </button>
          </div>
        </header>

        {apiError && fixtureMode === 'LIVE' && (
          <div className="flex items-center justify-between gap-4 border-b border-warn/30 bg-warn/10 px-6 py-2.5 text-xs text-warn">
            <span>
              API connection warning ({apiError}). Showing seeded fallback until the backend reconnects.
            </span>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="focus-ring rounded border border-warn/40 px-2.5 py-1 font-medium hover:bg-warn/10"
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
