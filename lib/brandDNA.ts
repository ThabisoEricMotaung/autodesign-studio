import type { BrandKit } from '@/components/FlyerEditor';
import { getPreferences, removeStoredValue, savePreferences } from '@/lib/storage/localStorageAdapter';

export type BrandPersonalityMode =
  | 'Luxury'
  | 'Minimal'
  | 'Corporate'
  | 'Kasi Vibe'
  | 'Youthful'
  | 'Tech'
  | 'Fitness'
  | 'Elegant';

export type BrandStyleLocks = {
  fonts: boolean;
  colors: boolean;
  ctaStyle: boolean;
  spacingRhythm: boolean;
  visualTone: boolean;
};

export type BrandDNAAsset = {
  id: string;
  name: string;
  type: string;
  previewUrl: string;
  width?: number;
  height?: number;
  palette: string[];
};

export type BrandDNAProfile = {
  id: string;
  userEmail: string;
  workspaceId?: string;
  palette: string[];
  typographyStyle: BrandKit['fontStyle'];
  spacing: 'Compact' | 'Balanced' | 'Airy';
  ctaStyle: 'Soft pill' | 'Sharp button' | 'Minimal text' | 'Bold block';
  visualTone: string;
  compositionStyle: string;
  personality: BrandPersonalityMode;
  confidence: number;
  locks: BrandStyleLocks;
  assets: BrandDNAAsset[];
  suggestions: string[];
  updatedAt: string;
};

const BRAND_DNA_PREFIX = 'ads_brand_dna';

export const DEFAULT_STYLE_LOCKS: BrandStyleLocks = {
  fonts: true,
  colors: true,
  ctaStyle: true,
  spacingRhythm: false,
  visualTone: true,
};

export const BRAND_PERSONALITY_MODES: BrandPersonalityMode[] = [
  'Luxury',
  'Minimal',
  'Corporate',
  'Kasi Vibe',
  'Youthful',
  'Tech',
  'Fitness',
  'Elegant',
];

export function brandDNAStorageKey(userEmail: string, workspaceId?: string): string {
  const base = `${BRAND_DNA_PREFIX}_${userEmail.trim().toLowerCase()}`;
  return workspaceId ? `${base}_ws_${workspaceId}` : base;
}

export function loadBrandDNA(userEmail: string, workspaceId?: string): BrandDNAProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    return getPreferences<BrandDNAProfile | null>(brandDNAStorageKey(userEmail, workspaceId), null);
  } catch {
    return null;
  }
}

export function saveBrandDNA(profile: BrandDNAProfile): BrandDNAProfile {
  if (typeof window !== 'undefined') {
    savePreferences(brandDNAStorageKey(profile.userEmail, profile.workspaceId), profile);
  }
  return profile;
}

export function clearBrandDNA(userEmail: string, workspaceId?: string): void {
  if (typeof window === 'undefined') return;
  removeStoredValue(brandDNAStorageKey(userEmail, workspaceId));
}

export function brandDNAProfileToBrandKit(profile: BrandDNAProfile, current: BrandKit): BrandKit {
  const [primaryColor, secondaryColor, accentColor] = [
    profile.palette[0] ?? current.primaryColor,
    profile.palette[1] ?? current.secondaryColor,
    profile.palette[2] ?? current.accentColor,
  ];

  return {
    ...current,
    primaryColor: profile.locks.colors ? primaryColor : current.primaryColor,
    secondaryColor: profile.locks.colors ? secondaryColor : current.secondaryColor,
    accentColor: profile.locks.colors ? accentColor : current.accentColor,
    fontStyle: profile.locks.fonts ? profile.typographyStyle : current.fontStyle,
    tone: profile.personality.toLowerCase(),
    visualStyle: profile.visualTone,
  };
}
