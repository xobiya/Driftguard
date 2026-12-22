'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { EnvironmentName } from '@driftguard/contracts';
import {
  ChevronDown,
  ChevronRight,
  Command,
  Menu,
  Play,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { NAV_GROUPS } from './AppSidebar';
import { useDrift } from '@/context/DriftContext';
import { formatTime } from '@/lib/format';
import { NotificationDropdown } from '@/components/ui/NotificationDropdown';
import { StatusBadge } from '@/components/ui/StatusPrimitives';
import { Tooltip } from '@/components/ui/Tooltip';
import { cn } from '@/components/ui/cn';

const ENVIRONMENTS: EnvironmentName[] = ['prod', 'staging', 'dev'];

function breadcrumbsFor(pathname: string): Array<{ label: string; href?: string }> {
  const crumbs: Array<{ label: string; href?: string }> = [{ label: 'DriftGuard', href: '/' }];
  if (pathname === '/') return [{ label: 'Overview', href: '/' }];

  for (const group of NAV_GROUPS) {
    const found = group.items.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    );
    if (found) {
      crumbs.push({ label: group.label });
      if (pathname !== found.href) crumbs.push({ label: found.label, href: found.href });
      const segment = pathname.slice(found.href.length).replace(/^\//, '');
      if (segment) {
        crumbs.push({ label: decodeURIComponent(segment.split('/')[0]) });
      } else {
        crumbs.push({ label: found.label });
      }
      return crumbs;
    }
  }
  if (pathname.startsWith('/module/')) {
    crumbs.push({ label: 'Monitoring' }, { label: 'Module' });
  }
  return crumbs;
}

export function AppHeader({
  onOpenMobileNav,
  fixtureMode,
  setFixtureMode,
}: {
  onOpenMobileNav: () => void;
  fixtureMode: string;
  setFixtureMode: (mode: 'LIVE') => void;
}) {
  const pathname = usePathname();
  const {
    service,
    setService,
    services,
    environment,
    setEnvironment,
    setCommandOpen,
    triggerGateEvaluation,
    evaluating,
    refreshing,
    lastUpdated,
    dataMode,
    apiError,
    refreshAll,
  } = useDrift();
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const crumbs = breadcrumbsFor(pathname);

  useEffect(() => {
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (!accountRef.current?.contains(e.target as Node)) setAccountOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [accountOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-surface/95 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="focus-ring flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-hairline text-secondary hover:bg-hover hover:text-ink md:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="hidden min-w-0 shrink items-center gap-1.5 text-xs lg:flex">
          {crumbs.map((crumb, index) => (
            <span key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
              {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />}
              {crumb.href && index < crumbs.length - 1 ? (
                <Link
                  href={crumb.href}
                  className="focus-ring truncate rounded text-muted hover:text-ink"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="truncate font-medium text-ink">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* Service context */}
          <label className="hidden items-center gap-1.5 sm:flex">
            <span className="text-[11px] text-muted">Service</span>
            <select
              value={service}
              onChange={(e) => setService(e.target.value)}
              aria-label="Service context"
              className="dg-input focus-ring h-8 max-w-[160px] px-2 font-mono text-xs"
            >
              {services.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          {/* Environment context */}
          <label className="hidden items-center gap-1.5 md:flex">
            <span className="text-[11px] text-muted">Env</span>
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as EnvironmentName)}
              aria-label="Target environment context"
              className="dg-input focus-ring h-8 px-2 font-mono text-xs"
            >
              {ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env}
                </option>
              ))}
            </select>
          </label>

          <span className="hidden h-5 w-px bg-hairline xl:block" aria-hidden="true" />

          <Tooltip label="Search & commands (⌘K)" side="top">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              className="focus-ring flex h-8 items-center gap-2 rounded-md border border-hairline bg-elevated px-2.5 text-xs text-muted hover:bg-hover hover:text-ink"
            >
              <Command className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden text-[11px] xl:inline">Search</span>
              <kbd className="hidden rounded border border-hairline px-1 font-mono text-[10px] xl:inline">
                ⌘K
              </kbd>
            </button>
          </Tooltip>

          <Tooltip label={lastUpdated ? `Last updated ${formatTime(lastUpdated)}` : 'Refresh data'} side="top">
            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={refreshing}
              aria-label="Refresh monitoring data"
              className="focus-ring flex h-8 w-8 items-center justify-center rounded-md border border-hairline text-secondary hover:bg-hover hover:text-ink disabled:opacity-50"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} aria-hidden="true" />
            </button>
          </Tooltip>

          <NotificationDropdown />

          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              aria-label="Account and session menu"
              aria-expanded={accountOpen}
              aria-haspopup="menu"
              className="focus-ring flex h-8 items-center gap-1.5 rounded-md border border-hairline px-2 text-secondary hover:bg-hover hover:text-ink"
            >
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            </button>
            {accountOpen && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2 w-60 rounded-md border border-hairline bg-surface p-1.5 shadow-panel"
              >
                <div className="border-b border-hairline px-2.5 py-2">
                  <p className="text-xs font-semibold text-ink">Dashboard Operator</p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted">Local session · no auth</p>
                </div>
                <Link
                  href="/baselines"
                  role="menuitem"
                  className="focus-ring mt-1 flex items-center gap-2 rounded px-2.5 py-2 text-xs text-secondary hover:bg-hover hover:text-ink"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Gate policies
                </Link>
                <Link
                  href="/audit"
                  role="menuitem"
                  className="focus-ring flex items-center gap-2 rounded px-2.5 py-2 text-xs text-secondary hover:bg-hover hover:text-ink"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Audit history
                </Link>
                {fixtureMode !== 'LIVE' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => setFixtureMode('LIVE')}
                    className="focus-ring flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs text-[var(--status-warning-text)] hover:bg-hover"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Return to live data
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={evaluating}
            onClick={() => void triggerGateEvaluation()}
            className="focus-ring hidden h-8 items-center gap-1.5 rounded-md bg-brand-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60 sm:inline-flex"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {evaluating ? 'Evaluating…' : 'Evaluate Gate'}
          </button>
        </div>
      </div>

      {/* Data status strip */}
      {(dataMode !== 'live' || apiError) && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 border-t px-4 py-1.5 text-[11px] sm:px-6',
            dataMode === 'demo'
              ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
              : 'border-[var(--status-critical-border)] bg-[var(--status-critical-bg)] text-[var(--status-critical-text)]',
          )}
        >
          <span className="flex items-center gap-2">
            <StatusBadge
              tone={dataMode === 'demo' ? 'warning' : 'critical'}
              label={dataMode === 'demo' ? `DEMO: ${fixtureMode}` : 'FALLBACK'}
              compact
            />
            {dataMode === 'demo'
              ? 'Simulated fixture data — not live monitoring results.'
              : (apiError ?? 'Live data is unavailable. Showing demo preview data.')}
          </span>
          {dataMode === 'fallback' && (
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="focus-ring rounded border border-current/40 px-2 py-0.5 font-medium hover:bg-black/5"
            >
              Retry connection
            </button>
          )}
        </div>
      )}
    </header>
  );
}
