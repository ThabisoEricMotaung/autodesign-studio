'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  THEME_STORAGE_KEY,
  applyAdaptiveTheme,
  getStoredAdaptiveThemeMode,
  getTimeTheme,
  resolveAdaptiveTheme,
  type AdaptiveThemeMode,
  type ResolvedAdaptiveTheme,
} from '@/lib/adaptiveTheme';
import { saveStoredValue } from '@/lib/storage/localStorageAdapter';

const THEME_CHANGE_EVENT = 'autodesign-theme-change';
const themeOptions: AdaptiveThemeMode[] = ['auto', 'light', 'dark'];
const getServerThemeMode = (): AdaptiveThemeMode => 'auto';

const subscribeToThemeMode = (onStoreChange: () => void) => {
  window.addEventListener('storage', onStoreChange);
  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange);

  return () => {
    window.removeEventListener('storage', onStoreChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange);
  };
};

export default function ThemeToggle() {
  const mode = useSyncExternalStore(subscribeToThemeMode, getStoredAdaptiveThemeMode, getServerThemeMode);
  const [currentTimeTheme, setCurrentTimeTheme] = useState<ResolvedAdaptiveTheme>(getTimeTheme);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    applyAdaptiveTheme(mode);

    if (mode !== 'auto') return;
    const interval = window.setInterval(() => {
      const nextTheme = resolveAdaptiveTheme('auto');
      document.documentElement.dataset.theme = nextTheme;
      setCurrentTimeTheme(nextTheme);
    }, 5 * 60 * 1000);

    return () => window.clearInterval(interval);
  }, [mode]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const resolvedTheme = mode === 'auto' ? currentTimeTheme : mode;
  const compactLabel = mode === 'auto' ? `Auto theme, currently ${resolvedTheme}` : `${mode} theme`;

  return (
    <div
      ref={menuRef}
      data-tour="theme-toggle"
      className="theme-toggle-shell fixed right-3 top-3 z-[100] sm:right-4 sm:top-4"
    >
      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          className={`theme-toggle-button ${menuOpen ? 'theme-toggle-button-open' : ''}`}
          aria-label={`Theme menu: ${compactLabel}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title={`Theme: ${compactLabel}`}
        >
          <svg
            aria-hidden="true"
            className="theme-toggle-icon"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              className="theme-toggle-moon"
              d="M14.8 3.4a7.7 7.7 0 0 0 5.8 12.5 8.6 8.6 0 1 1-5.8-12.5Z"
              fill="currentColor"
            />
            <path
              className="theme-toggle-sun"
              d="M8.5 6.9a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z"
              fill="currentColor"
            />
            <path
              className="theme-toggle-sun-ray"
              d="M8.5 2.8v1.35M8.5 16.85v1.35M2.8 10.5h1.35M12.85 10.5h1.35M4.47 4.47l.95.95M11.58 15.58l.95.95M12.53 4.47l-.95.95M5.42 15.58l-.95.95"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.55"
            />
          </svg>
        </button>
        <div
          className={`theme-menu absolute right-0 top-[calc(100%+0.5rem)] min-w-36 origin-top-right overflow-hidden rounded-2xl border py-1.5 shadow-2xl backdrop-blur-2xl transition duration-200 ${
            menuOpen
              ? 'translate-y-0 scale-100 opacity-100'
              : 'pointer-events-none -translate-y-1 scale-95 opacity-0'
          }`}
          role="menu"
        >
          {themeOptions.map((option) => {
            const selected = mode === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => {
                  saveStoredValue(THEME_STORAGE_KEY, option);
                  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
                  setMenuOpen(false);
                }}
                className={`flex min-h-11 w-full items-center justify-between px-4 py-2 text-left text-sm font-semibold capitalize transition ${
                  selected ? 'theme-menu-active' : 'theme-toggle-muted'
                }`}
                role="menuitemradio"
                aria-checked={selected}
              >
                <span>{option}</span>
                {selected && <span className="theme-menu-indicator" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
