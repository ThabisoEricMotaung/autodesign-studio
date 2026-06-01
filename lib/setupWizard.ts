import {
  createDefaultBrandKit,
  upsertBrandKit,
  setActiveBrandKitId,
  type SavedBrandKit,
} from '@/lib/brandKit';

export type CreationType = 'business' | 'events' | 'social' | 'campaigns' | 'client';
export type UseCase = 'small-business' | 'creator' | 'agency' | 'student' | 'organization';
export type CreativeStyle = 'premium' | 'modern' | 'bold' | 'minimal' | 'kasi' | 'corporate';
export type PreferredFormat = 'flyers' | 'instagram' | 'stories' | 'banners' | 'print';
export type WizardSoundMood = 'deep-focus' | 'lofi-studio' | 'midnight-jazz' | 'amapiano-energy' | 'coffee-shop';

export interface SetupPreferences {
  creationTypes: CreationType[];
  useCase: UseCase | null;
  brandName: string;
  industry: string;
  primaryColor: string;
  logoUrl: string;
  creativeStyle: CreativeStyle | null;
  preferredFormats: PreferredFormat[];
  soundEnabled: boolean;
  soundMood: WizardSoundMood | null;
  completedAt: string | null;
  skipped: boolean;
  version: 1;
}

export const WIZARD_STORAGE_KEY = 'autodesign-setup-wizard';

const STYLE_TO_FONT: Record<CreativeStyle, string> = {
  premium: 'elegant', modern: 'modern', bold: 'bold',
  minimal: 'modern', kasi: 'playful', corporate: 'classic',
};

const STYLE_TO_COLORS: Record<CreativeStyle, { primary: string; secondary: string; accent: string }> = {
  premium:   { primary: '#1a1a2e', secondary: '#e4a400', accent: '#c9971a' },
  modern:    { primary: '#6366f1', secondary: '#8b5cf6', accent: '#a78bfa' },
  bold:      { primary: '#dc2626', secondary: '#0d0d0d', accent: '#ef4444' },
  minimal:   { primary: '#171717', secondary: '#404040', accent: '#737373' },
  kasi:      { primary: '#1d4ed8', secondary: '#fbbf24', accent: '#ef4444' },
  corporate: { primary: '#1e3a5f', secondary: '#2563eb', accent: '#60a5fa' },
};

export function loadSetupPrefs(): SetupPreferences | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WIZARD_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as SetupPreferences;
    if (p.version !== 1) return null;
    return p;
  } catch { return null; }
}

export function saveSetupPrefs(p: SetupPreferences): void {
  try { window.localStorage.setItem(WIZARD_STORAGE_KEY, JSON.stringify(p)); } catch {}
}

export function clearSetupPrefs(): void {
  try { window.localStorage.removeItem(WIZARD_STORAGE_KEY); } catch {}
}

export function needsSetupWizard(): boolean {
  const p = loadSetupPrefs();
  if (!p) return true;
  if (p.completedAt || p.skipped) return false;
  return true;
}

export function applySetupPrefs(
  prefs: SetupPreferences,
  userEmail: string,
  workspaceId?: string | null,
): void {
  if (prefs.brandName || prefs.primaryColor || prefs.creativeStyle) {
    const colors = prefs.creativeStyle ? STYLE_TO_COLORS[prefs.creativeStyle] : null;
    const base = createDefaultBrandKit();
    const kit: SavedBrandKit = {
      ...base,
      businessName:   prefs.brandName || '',
      industry:       prefs.industry || 'General',
      primaryColor:   prefs.primaryColor || (colors?.primary ?? base.primaryColor),
      secondaryColor: colors?.secondary ?? base.secondaryColor,
      accentColor:    colors?.accent    ?? base.accentColor,
      fontStyle:      prefs.creativeStyle ? STYLE_TO_FONT[prefs.creativeStyle] : base.fontStyle,
      logoUrl:        prefs.logoUrl || '',
    };
    upsertBrandKit(userEmail, kit, workspaceId ?? undefined);
    setActiveBrandKitId(userEmail, kit.id, workspaceId ?? undefined);
  }
  if (prefs.soundEnabled && prefs.soundMood) {
    try {
      window.localStorage.setItem('autodesign-studio-sound', JSON.stringify({
        mood: prefs.soundMood, enabled: true, volume: 0.65, muted: false,
      }));
    } catch {}
  }
}
