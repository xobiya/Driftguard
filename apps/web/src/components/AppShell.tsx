'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';
import { CommandPalette } from './CommandPalette';
import { GateDecisionDrawer } from './GateDecisionDrawer';
import { useDrift } from '@/context/DriftContext';
import { cn } from '@/components/ui/cn';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    fixtureMode,
    setFixtureMode,
    dataMode,
    services,
  } = useDrift();

  return (
    <div className="min-h-screen bg-canvas">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden border-r border-hairline md:block',
          sidebarCollapsed ? 'w-sidebar-collapsed' : 'w-sidebar',
        )}
      >
        <AppSidebar
          collapsed={sidebarCollapsed}
          fixtureMode={fixtureMode}
          setFixtureMode={setFixtureMode}
          dataMode={dataMode}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          services={services}
        />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.14 }}
            className="fixed inset-0 z-50 bg-slate-950/70 md:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={reducedMotion ? false : { x: -240 }}
              animate={{ x: 0 }}
              exit={reducedMotion ? undefined : { x: -240 }}
              transition={{ duration: reducedMotion ? 0 : 0.18 }}
              className="h-full w-64 border-r border-hairline"
              onClick={(e) => e.stopPropagation()}
            >
              <AppSidebar
                collapsed={false}
                mobile
                onCloseMobile={() => setMobileOpen(false)}
                fixtureMode={fixtureMode}
                setFixtureMode={setFixtureMode}
                dataMode={dataMode}
                onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
                services={services}
              />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={cn(
          'flex min-h-screen flex-col transition-[padding] duration-200',
          sidebarCollapsed ? 'md:pl-sidebar-collapsed' : 'md:pl-sidebar',
        )}
      >
        <AppHeader
          onOpenMobileNav={() => setMobileOpen(true)}
          fixtureMode={fixtureMode}
          setFixtureMode={setFixtureMode}
        />
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={pathname}
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: reducedMotion ? 0 : 0.16 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <CommandPalette />
      <GateDecisionDrawer />
    </div>
  );
}
