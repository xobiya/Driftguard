'use client';

import { Moon, Sun } from 'lucide-react';
import { useDrift } from '@/context/DriftContext';
import { Tooltip } from './Tooltip';

export function ThemeToggle({ collapsed = false }: { collapsed?: boolean }) {
  const { theme, toggleTheme } = useDrift();
  const isDark = theme === 'dark';
  return (
    <Tooltip label={isDark ? 'Switch to light theme' : 'Switch to dark theme'} side="top">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        aria-pressed={isDark}
        className="focus-ring flex h-8 items-center justify-center gap-2 rounded-md border border-hairline px-2.5 text-xs font-medium text-secondary hover:bg-hover hover:text-ink"
      >
        {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        {!collapsed && <span>{isDark ? 'Dark' : 'Light'}</span>}
      </button>
    </Tooltip>
  );
}
