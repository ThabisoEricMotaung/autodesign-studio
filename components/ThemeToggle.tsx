'use client';

import { useEffect, useState } from 'react';

type ThemeMode = 'auto' | 'light' | 'dark';
type ResolvedTheme = 'light' | 'dark';

const THEME_STORAGE_KEY = 'autodesign-theme-mode';

const getTimeTheme = (): ResolvedTheme => {
  const hour = new Date().getHours();
  return hour >= 6 && hour < 18 ? 'light' : 'dark';
};

const resolveTheme = (mode: ThemeMode): ResolvedTheme => (
  mode === 'auto' ? getTimeTheme() : mode
);

const getStoredThemeMode = (): ThemeMode => {
  if (typeof window === 'undefined') return 'auto';
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'auto' ? stored : 'auto';
};

const applyTheme = (mode: ThemeMode) => {
  const resolvedTheme = resolveTheme(mode);
  document.documentElement.dataset.themeMode = mode;
  document.documentElement.dataset.theme = resolvedTheme;
};

export default function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>('auto');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('dark');

  useEffect(() => {
    const storedMode = getStoredThemeMode();
    setMode(storedMode);
    const nextTheme = resolveTheme(storedMode);
    setResolvedTheme(nextTheme);
    applyTheme(storedMode);
  }, []);

  useEffect(() => {
    applyTheme(mode);
    setResolvedTheme(resolveTheme(mode));
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);

    if (mode !== 'auto') return;
    const interval = window.setInterval(() => {
      const nextTheme = resolveTheme('auto');
      document.documentElement.dataset.theme = nextTheme;
      setResolvedTheme(nextTheme);
    }, 5 * 60 * 1000);

    return () => window.clearInterval(interval);
  }, [mode]);

  const options: ThemeMode[] = ['auto', 'light', 'dark'];

  return (
    <div className="theme-toggle fixed right-4 top-4 z-[100] rounded-full border px-1.5 py-1.5 shadow-lg backdrop-blur-2xl">
      <div className="flex items-center gap-1">
        {options.map((option) => {
          const selected = mode === option;
          return (
            <button
              key={option}
              type="button"
              onClick={() => setMode(option)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                selected ? 'theme-toggle-active' : 'theme-toggle-muted'
              }`}
              aria-pressed={selected}
              title={option === 'auto' ? `Auto Theme (${resolvedTheme})` : `${option} theme`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
