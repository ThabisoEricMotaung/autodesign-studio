import { getStoredValue } from '@/lib/storage/localStorageAdapter';

export type AdaptiveThemeMode = 'auto' | 'light' | 'dark';
export type ResolvedAdaptiveTheme = 'light' | 'dark';
export type ContrastRole = 'primary' | 'secondary' | 'muted' | 'subtle' | 'helper';
export type SurfaceRole = 'primary' | 'secondary' | 'card' | 'cardStrong' | 'control';

export const THEME_STORAGE_KEY = 'autodesign-theme-mode';

export const getTimeTheme = (date = new Date()): ResolvedAdaptiveTheme => {
  const hour = date.getHours();
  return hour >= 6 && hour < 18 ? 'light' : 'dark';
};

export const resolveAdaptiveTheme = (mode: AdaptiveThemeMode): ResolvedAdaptiveTheme => (
  mode === 'auto' ? getTimeTheme() : mode
);

export const getStoredAdaptiveThemeMode = (): AdaptiveThemeMode => {
  if (typeof window === 'undefined') return 'auto';
  const stored = getStoredValue(THEME_STORAGE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'auto' ? stored : 'auto';
};

export const applyAdaptiveTheme = (mode: AdaptiveThemeMode) => {
  const resolvedTheme = resolveAdaptiveTheme(mode);
  document.documentElement.dataset.themeMode = mode;
  document.documentElement.dataset.theme = resolvedTheme;
};

export const contrastTextClass = (role: ContrastRole = 'primary') => {
  const classes: Record<ContrastRole, string> = {
    primary: 'text-primary',
    secondary: 'text-secondary',
    muted: 'text-muted',
    subtle: 'text-subtle',
    helper: 'text-helper',
  };

  return classes[role];
};

export const adaptiveSurfaceClass = (role: SurfaceRole = 'card') => {
  const classes: Record<SurfaceRole, string> = {
    primary: 'bg-primary border-primary',
    secondary: 'bg-secondary border-primary',
    card: 'bg-card border-primary',
    cardStrong: 'bg-card border-primary',
    control: 'adaptive-control',
  };

  return classes[role];
};

