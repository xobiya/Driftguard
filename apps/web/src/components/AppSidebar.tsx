'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  Box,
  Boxes,
  ChevronDown,
  ChevronRight,
  Cpu,
  FileBarChart2,
  FileDiff,
  FolderKanban,
  GitBranch,
  Layers3,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { FixtureMode } from '@/context/DriftContext';
import { cn } from '@/components/ui/cn';
import { Tooltip } from '@/components/ui/Tooltip';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { StatusBadge } from '@/components/ui/StatusPrimitives';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { href: '/', label: 'Infrastructure Overview', icon: LayoutDashboard },
      { href: '/environments', label: 'Environments', icon: Layers3 },
    ],
  },
  {
    id: 'monitoring',
    label: 'Monitoring',
    items: [
      { href: '/inspector', label: 'Drift Inspector', icon: FileDiff },
      { href: '/snapshots', label: 'Snapshots', icon: Activity },
      { href: '/compare', label: 'Comparison Matrix', icon: GitBranch },
      { href: '/containers', label: 'Containers', icon: Box },
      { href: '/dependencies', label: 'Dependencies', icon: Boxes },
    ],
  },
  {
    id: 'configuration',
    label: 'Configuration',
    items: [
      { href: '/baselines', label: 'Baselines & Policies', icon: ShieldCheck },
      { href: '/collectors', label: 'Collectors', icon: Radio },
    ],
  },
  {
    id: 'management',
    label: 'Management',
    items: [
      { href: '/projects', label: 'Projects', icon: FolderKanban },
      { href: '/reports', label: 'Reports', icon: FileBarChart2 },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    items: [
      { href: '/audit', label: 'Audit Log', icon: ScrollText },
      { href: '/ui-preview', label: 'UI Preview', icon: Sparkles },
    ],
  },
];

const FIXTURES: FixtureMode[] = ['LIVE', 'PASS', 'WARN', 'BLOCK'];
const FIXTURE_SHORT: Record<FixtureMode, string> = {
  LIVE: 'L',
  PASS: 'P',
  WARN: 'W',
  BLOCK: 'B',
};

function isActive(href: string, pathname: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppSidebar({
  collapsed,
  mobile = false,
  onCloseMobile,
  fixtureMode,
  setFixtureMode,
  dataMode,
  onToggleCollapse,
  services,
}: {
  collapsed: boolean;
  mobile?: boolean;
  onCloseMobile?: () => void;
  fixtureMode: FixtureMode;
  setFixtureMode: (mode: FixtureMode) => void;
  dataMode: 'live' | 'demo' | 'fallback';
  onToggleCollapse: () => void;
  services: string[];
}) {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(NAV_GROUPS.map((group) => [group.id, true])),
  );

  const toggleGroup = (id: string) =>
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="flex h-full flex-col bg-sidebar text-ink">
      {/* Brand */}
      <div
        className={cn(
          'flex h-14 shrink-0 items-center border-b border-hairline',
          collapsed ? 'justify-center px-2' : 'justify-between px-4',
        )}
      >
        <Link
          href="/"
          onClick={onCloseMobile}
          className="focus-ring flex min-w-0 items-center gap-2.5 rounded-md"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-primary text-white shadow-[0_0_0_1px_rgba(96,165,250,0.35)]">
            <Cpu className="h-4 w-4" aria-hidden="true" />
          </span>
          {!collapsed && (
            <span className="min-w-0">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-sm font-semibold tracking-tight">DriftGuard</span>
                <span className="rounded border border-hairline bg-elevated px-1 py-0.5 font-mono text-[9px] text-muted">
                  v2.0
                </span>
              </span>
              <span className="block truncate text-[10px] text-muted">Infrastructure Drift</span>
            </span>
          )}
        </Link>
        {mobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="focus-ring rounded-md p-1.5 text-muted hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          !collapsed && (
            <Tooltip label="Collapse sidebar" side="top">
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                className="focus-ring rounded-md p-1.5 text-muted hover:bg-hover hover:text-ink"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </Tooltip>
          )
        )}
      </div>

      {/* Selector summary when collapsed */}
      {collapsed && !mobile && (
        <div className="flex justify-center border-b border-hairline py-2">
          <Tooltip label={`${services.length} observed service${services.length === 1 ? '' : 's'}`}>
            <span className="flex h-7 items-center justify-center rounded-md bg-elevated px-1.5 font-mono text-[10px] text-secondary">
              {services.length}
            </span>
          </Tooltip>
        </div>
      )}

      {/* Grouped navigation */}
      <nav
        aria-label="Primary navigation"
        className={cn('flex-1 overflow-y-auto', collapsed ? 'px-2 py-3' : 'px-2.5 py-3')}
      >
        <div className="space-y-4">
          {NAV_GROUPS.map((group) => {
            const groupActive = group.items.some((item) => isActive(item.href, pathname));
            const expanded = collapsed || openGroups[group.id];
            return (
              <div key={group.id}>
                {collapsed ? (
                  <div className="mb-1 h-px bg-hairline" aria-hidden="true" />
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={!!openGroups[group.id]}
                    className="focus-ring mb-1 flex w-full items-center justify-between rounded px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted hover:text-secondary"
                  >
                    <span className={cn(groupActive && 'text-[var(--brand-accent)]')}>
                      {group.label}
                    </span>
                    {openGroups[group.id] ? (
                      <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3 w-3" aria-hidden="true" />
                    )}
                  </button>
                )}

                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.ul
                      initial={reducedMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={reducedMotion ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: reducedMotion ? 0 : 0.15 }}
                      className="space-y-0.5 overflow-hidden"
                    >
                      {group.items.map((item) => {
                        const active = isActive(item.href, pathname);
                        const Icon = item.icon;
                        const link = (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={onCloseMobile}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                              'focus-ring flex items-center rounded-md text-[13px] font-medium transition-colors',
                              collapsed ? 'h-9 justify-center' : 'h-9 gap-2.5 px-2.5',
                              active
                                ? 'bg-[var(--brand-soft)] text-[var(--brand-accent)] shadow-[inset_2px_0_0_var(--brand-primary)]'
                                : 'text-secondary hover:bg-hover hover:text-ink',
                            )}
                          >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                            {!collapsed && item.badge && (
                              <span className="ml-auto font-mono text-[10px] text-muted">
                                {item.badge}
                              </span>
                            )}
                          </Link>
                        );
                        return collapsed ? (
                          <Tooltip key={item.href} label={item.label} side="right">
                            {link}
                          </Tooltip>
                        ) : (
                          link
                        );
                      })}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </nav>

      {/* Footer: mode, fixture selector, collapse */}
      <div className={cn('shrink-0 border-t border-hairline', collapsed ? 'p-2' : 'p-3')}>
        {!collapsed && (
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Data Source
            </span>
            <StatusBadge
              tone={dataMode === 'live' ? 'healthy' : dataMode === 'demo' ? 'warning' : 'unknown'}
              label={dataMode === 'live' ? 'LIVE' : dataMode === 'demo' ? 'DEMO' : 'FALLBACK'}
              compact
            />
          </div>
        )}

        {!collapsed && (
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Simulation Fixture
            </span>
            <SlidersHorizontal className="h-3 w-3 text-muted" aria-hidden="true" />
          </div>
        )}
        <div className={cn('grid gap-1', collapsed ? 'grid-cols-2' : 'grid-cols-4')}>
          {FIXTURES.map((mode) => {
            const active = fixtureMode === mode;
            const tone =
              mode === 'BLOCK'
                ? 'text-[var(--status-critical-text)] bg-[var(--status-critical-bg)] border-[var(--status-critical-border)]'
                : mode === 'WARN'
                  ? 'text-[var(--status-warning-text)] bg-[var(--status-warning-bg)] border-[var(--status-warning-border)]'
                  : mode === 'LIVE'
                    ? 'text-[var(--status-healthy-text)] bg-[var(--status-healthy-bg)] border-[var(--status-healthy-border)]'
                    : 'text-[var(--status-info-text)] bg-[var(--status-info-bg)] border-[var(--status-info-border)]';
            return (
              <Tooltip key={mode} label={`Fixture: ${mode}`} side="top" className="w-full">
                <button
                  type="button"
                  onClick={() => setFixtureMode(mode)}
                  aria-pressed={active}
                  className={cn(
                    'focus-ring flex h-7 w-full items-center justify-center rounded border font-mono text-[10px] font-semibold transition-colors',
                    active ? tone : 'border-hairline bg-elevated text-muted hover:bg-hover hover:text-ink',
                  )}
                >
                  {collapsed ? FIXTURE_SHORT[mode] : mode}
                </button>
              </Tooltip>
            );
          })}
        </div>

        <div className={cn('mt-2.5 flex items-center gap-2', collapsed && 'flex-col')}>
          <ThemeToggle collapsed={collapsed} />
          {!mobile && collapsed && (
            <Tooltip label="Expand sidebar" side="right">
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Expand sidebar"
                className="focus-ring flex h-8 w-8 items-center justify-center rounded-md border border-hairline text-secondary hover:bg-hover hover:text-ink"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </Tooltip>
          )}
        </div>
      </div>
    </div>
  );
}
