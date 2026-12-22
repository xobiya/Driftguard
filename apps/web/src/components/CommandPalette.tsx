'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Search } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { NAV_GROUPS } from './AppSidebar';

interface CommandAction {
  label: string;
  group: string;
  keywords?: string;
  run: () => void;
}

export function CommandPalette() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { commandOpen, setCommandOpen, setFixtureMode, triggerGateEvaluation, toggleTheme, refreshAll } =
    useDrift();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!commandOpen) {
      setQuery('');
      setSelected(0);
    } else {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [commandOpen]);

  const actions = useMemo<CommandAction[]>(
    () => [
      ...NAV_GROUPS.flatMap((group) =>
        group.items.map((item) => ({
          label: item.label,
          group: `Go to · ${group.label}`,
          run: () => router.push(item.href),
        })),
      ),
      {
        label: 'Evaluate CI Gate Now',
        group: 'Actions',
        keywords: 'policy verdict decision',
        run: () => {
          void triggerGateEvaluation();
        },
      },
      {
        label: 'Refresh monitoring data',
        group: 'Actions',
        run: () => {
          void refreshAll();
        },
      },
      { label: 'Preview Demo: PASS', group: 'Fixtures', run: () => setFixtureMode('PASS') },
      { label: 'Preview Demo: WARN', group: 'Fixtures', run: () => setFixtureMode('WARN') },
      { label: 'Preview Demo: BLOCK', group: 'Fixtures', run: () => setFixtureMode('BLOCK') },
      { label: 'Switch to Live Backend Data', group: 'Fixtures', run: () => setFixtureMode('LIVE') },
      { label: 'Toggle Dark / Light Theme', group: 'Preferences', run: toggleTheme },
    ],
    [refreshAll, router, setFixtureMode, toggleTheme, triggerGateEvaluation],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) =>
      `${a.label} ${a.group} ${a.keywords ?? ''}`.toLowerCase().includes(q),
    );
  }, [actions, query]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  useEffect(() => {
    if (!commandOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setCommandOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected((i) => Math.min(i + 1, filtered.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' && filtered[selected]) {
        e.preventDefault();
        filtered[selected].run();
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandOpen, filtered, selected, setCommandOpen]);

  return (
    <AnimatePresence>
      {commandOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.12 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 p-4 pt-20"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          onClick={() => setCommandOpen(false)}
        >
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: reducedMotion ? 0 : 0.14 }}
            className="dg-modal w-full max-w-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-hairline px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              <input
                ref={inputRef}
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to view, run an action, or switch fixture…"
                aria-label="Search commands"
                className="w-full bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
              />
              <kbd className="rounded border border-hairline px-1.5 py-0.5 font-mono text-[10px] text-muted">
                ESC
              </kbd>
            </div>

            <ul role="listbox" aria-label="Available commands" className="max-h-80 overflow-y-auto p-1.5">
              {filtered.length === 0 ? (
                <li className="px-3 py-8 text-center text-xs text-muted">No matching commands.</li>
              ) : (
                filtered.map((item, index) => (
                  <li key={`${item.group}-${item.label}`} role="option" aria-selected={index === selected}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelected(index)}
                      onClick={() => {
                        item.run();
                        setCommandOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-[13px] transition-colors ${
                        index === selected
                          ? 'bg-[var(--brand-soft)] text-ink'
                          : 'text-secondary hover:bg-hover hover:text-ink'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <ArrowRight
                          className={`h-3.5 w-3.5 shrink-0 ${index === selected ? 'text-[var(--brand-accent)]' : 'text-muted'}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] uppercase tracking-wide text-muted">
                        {item.group}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>

            <div className="flex items-center gap-3 border-t border-hairline px-4 py-2 text-[11px] text-muted">
              <span>↑↓ Navigate</span>
              <span>↵ Select</span>
              <span>Esc Close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
