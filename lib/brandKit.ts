// lib/brandKit.ts
//
// Brand kit storage layer. Each function body has a TODO showing where to
// swap in a real database call.
//
// Supabase: supabase.from('brand_kits').select().eq('user_email', email)
// Postgres: db.query('SELECT * FROM brand_kits WHERE user_email = $1', [email])
//
// Logos are stored as data-URL strings in localStorage for now.
// For production: upload to S3/R2 and store only the URL.

import type { BrandKit } from '@/components/FlyerEditor';
export type { BrandKit };

export type BrandTone =
  | 'professional'
  | 'playful'
  | 'luxury'
  | 'bold'
  | 'minimal'
  | 'friendly';

export type BrandVisualStyle =
  | 'minimalist'
  | 'vibrant'
  | 'elegant'
  | 'bold'
  | 'corporate'
  | 'creative';

export interface SavedBrandKit extends BrandKit {
  id: string;
  tone?: BrandTone;
  visualStyle?: BrandVisualStyle;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_PREFIX = 'ads_brand_kits';
const ACTIVE_KEY_PREFIX = 'ads_active_brand_kit';
export const MAX_BRAND_KITS = 10;

export function brandKitsStorageKey(userEmail: string): string {
  return `${STORAGE_PREFIX}_${userEmail.trim().toLowerCase()}`;
}

export function activeBrandKitKey(userEmail: string): string {
  return `${ACTIVE_KEY_PREFIX}_${userEmail.trim().toLowerCase()}`;
}

/** Load all saved brand kits for a user.
 *  TODO: replace body with a database fetch. */
export function loadBrandKits(userEmail: string): SavedBrandKit[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(brandKitsStorageKey(userEmail));
    if (!raw) return [];
    return (JSON.parse(raw) as SavedBrandKit[]).slice(0, MAX_BRAND_KITS);
  } catch {
    return [];
  }
}

/** Persist the full brand kit list for a user.
 *  TODO: replace body with a database upsert. */
export function persistBrandKits(userEmail: string, kits: SavedBrandKit[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      brandKitsStorageKey(userEmail),
      JSON.stringify(kits.slice(0, MAX_BRAND_KITS)),
    );
  } catch (err) {
    console.error('Failed to save brand kits:', err);
  }
}

/** Get the active brand kit ID for a user. */
export function getActiveBrandKitId(userEmail: string): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(activeBrandKitKey(userEmail));
}

/** Set or clear the active brand kit ID. */
export function setActiveBrandKitId(userEmail: string, kitId: string | null): void {
  if (typeof window === 'undefined') return;
  if (kitId) {
    localStorage.setItem(activeBrandKitKey(userEmail), kitId);
  } else {
    localStorage.removeItem(activeBrandKitKey(userEmail));
  }
}

/** Upsert a brand kit. Returns the updated list. */
export function upsertBrandKit(userEmail: string, kit: SavedBrandKit): SavedBrandKit[] {
  const kits = loadBrandKits(userEmail);
  const idx = kits.findIndex((k) => k.id === kit.id);
  const now = new Date().toISOString();
  const updated =
    idx >= 0
      ? kits.map((k) => (k.id === kit.id ? { ...kit, updatedAt: now } : k))
      : [{ ...kit, createdAt: kit.createdAt || now, updatedAt: now }, ...kits];
  persistBrandKits(userEmail, updated);
  return updated;
}

/** Delete a brand kit by ID. Returns the updated list. */
export function deleteBrandKit(userEmail: string, kitId: string): SavedBrandKit[] {
  const kits = loadBrandKits(userEmail).filter((k) => k.id !== kitId);
  persistBrandKits(userEmail, kits);
  return kits;
}

/** Create a new brand kit shell with defaults. */
export function createDefaultBrandKit(): SavedBrandKit {
  const now = new Date().toISOString();
  return {
    id: `bk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    businessName: '',
    primaryColor: '#0891b2',
    secondaryColor: '#06b6d4',
    accentColor: '#00d9ff',
    fontStyle: 'modern',
    logoUrl: '',
    tagline: '',
    tone: undefined,
    visualStyle: undefined,
    industry: '',
    createdAt: now,
    updatedAt: now,
  };
}

/** Extract the subset of fields FlyerEditor/Generator need from a SavedBrandKit. */
export function toFlyerBrandKit(kit: SavedBrandKit): BrandKit {
  return {
    businessName: kit.businessName,
    primaryColor: kit.primaryColor,
    secondaryColor: kit.secondaryColor,
    accentColor: kit.accentColor,
    fontStyle: kit.fontStyle,
    logoUrl: kit.logoUrl,
    tagline: kit.tagline,
    tone: kit.tone,
    visualStyle: kit.visualStyle,
    industry: kit.industry,
  };
}
