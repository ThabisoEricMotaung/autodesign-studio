export type ShareVisibility = 'private' | 'public';

export type SharedDesign = {
  id: string;
  visibility: ShareVisibility;
  title: string;
  caption: string;
  cta?: string;
  businessName?: string;
  imageUrl?: string;
  accentColor?: string;
  sourceType: 'project' | 'campaign';
  createdAt: string;
  updatedAt: string;
};

const SHARE_STORAGE_KEY = 'autodesign-public-shares';

const readAll = (): Record<string, SharedDesign> => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SHARE_STORAGE_KEY);
    return raw ? JSON.parse(raw) as Record<string, SharedDesign> : {};
  } catch {
    return {};
  }
};

const writeAll = (shares: Record<string, SharedDesign>) => {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SHARE_STORAGE_KEY, JSON.stringify(shares));
};

export function getShare(id: string): SharedDesign | null {
  return readAll()[id] ?? null;
}

export function upsertShare(input: Omit<SharedDesign, 'createdAt' | 'updatedAt'>): SharedDesign {
  const shares = readAll();
  const existing = shares[input.id];
  const now = new Date().toISOString();
  const next: SharedDesign = {
    ...existing,
    ...input,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  shares[input.id] = next;
  writeAll(shares);
  return next;
}

export function setShareVisibility(id: string, visibility: ShareVisibility): SharedDesign | null {
  const shares = readAll();
  const existing = shares[id];
  if (!existing) return null;
  const next = { ...existing, visibility, updatedAt: new Date().toISOString() };
  shares[id] = next;
  writeAll(shares);
  return next;
}

export function shareUrl(id: string): string {
  const path = `/share/${encodeURIComponent(id)}`;
  return typeof window === 'undefined' ? path : `${window.location.origin}${path}`;
}
