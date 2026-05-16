'use client';

import { useEffect, useState } from 'react';
import {
  getStoredAdaptiveThemeMode,
  getTimeTheme,
  resolveAdaptiveTheme,
  type AdaptiveThemeMode,
  type ResolvedAdaptiveTheme,
} from './adaptiveTheme';

export const useAdaptiveTheme = () => {
  const [mode, setMode] = useState<AdaptiveThemeMode>(getStoredAdaptiveThemeMode);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedAdaptiveTheme>(() => resolveAdaptiveTheme(mode));

  useEffect(() => {
    const readTheme = () => {
      const nextMode = getStoredAdaptiveThemeMode();
      setMode(nextMode);
      setResolvedTheme(resolveAdaptiveTheme(nextMode));
    };

    window.addEventListener('storage', readTheme);

    const interval = window.setInterval(() => {
      setResolvedTheme((current) => {
        const nextTheme = mode === 'auto' ? getTimeTheme() : mode;
        return current === nextTheme ? current : nextTheme;
      });
    }, 5 * 60 * 1000);

    return () => {
      window.removeEventListener('storage', readTheme);
      window.clearInterval(interval);
    };
  }, [mode]);

  return {
    mode,
    resolvedTheme,
    isLight: resolvedTheme === 'light',
    isDark: resolvedTheme === 'dark',
  };
};
