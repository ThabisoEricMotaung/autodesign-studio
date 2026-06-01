import type { StorageAdapter, StorageFallback } from './storageTypes';

function getLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export const storageVersion = 1;
export const STORAGE_VERSION_KEY = 'autodesign-storage-version';
const versionedStorages = new WeakSet<Storage>();

function resolveFallback<T>(fallback: StorageFallback<T>): T {
  return typeof fallback === 'function' ? (fallback as () => T)() : fallback;
}

/**
 * Placeholder for future schema upgrades. Existing payloads stay unchanged.
 */
export function migrateStoredData(_fromVersion: number, _toVersion: number): void {
  void _fromVersion;
  void _toVersion;
  // Add ordered, idempotent migrations here when persisted shapes change.
}

function ensureStorageVersion(storage: Storage): void {
  if (versionedStorages.has(storage)) return;
  try {
    const raw = storage.getItem(STORAGE_VERSION_KEY);
    const current = raw ? Number.parseInt(raw, 10) : 0;
    if (current < storageVersion) migrateStoredData(current, storageVersion);
    if (current !== storageVersion) storage.setItem(STORAGE_VERSION_KEY, String(storageVersion));
    versionedStorages.add(storage);
  } catch {
    // Storage can be blocked or full. Callers still receive safe fallbacks.
  }
}

/**
 * Active storage implementation for the local-first app.
 *
 * Keys and serialized payloads intentionally remain unchanged so existing
 * browser data continues to load after the adapter migration.
 */
export const localStorageAdapter: StorageAdapter = {
  kind: 'local-storage',

  isAvailable() {
    return getLocalStorage() !== null;
  },

  getItem(key) {
    try {
      const storage = getLocalStorage();
      if (!storage) return null;
      ensureStorageVersion(storage);
      return storage.getItem(key);
    } catch {
      return null;
    }
  },

  setItem(key, value) {
    try {
      const storage = getLocalStorage();
      if (!storage) return;
      ensureStorageVersion(storage);
      storage.setItem(key, value);
    } catch {
      // Storage can be unavailable or full. Preserve local app behavior.
    }
  },

  removeItem(key) {
    try {
      const storage = getLocalStorage();
      if (!storage) return;
      ensureStorageVersion(storage);
      storage.removeItem(key);
    } catch {
      // Ignore unavailable browser storage.
    }
  },

  getJson<T>(key: string): T | null {
    try {
      const raw = this.getItem(key);
      return raw ? JSON.parse(raw) as T : null;
    } catch {
      this.removeItem(key);
      return null;
    }
  },

  setJson<T>(key: string, value: T) {
    this.setItem(key, JSON.stringify(value));
  },
};

function getStoredJson<T>(key: string, fallback: StorageFallback<T>): T {
  return localStorageAdapter.getJson<T>(key) ?? resolveFallback(fallback);
}

export const removeStoredValue = (key: string): void => localStorageAdapter.removeItem(key);
export const getStoredValue = (key: string): string | null => localStorageAdapter.getItem(key);
export const saveStoredValue = (key: string, value: string): void => localStorageAdapter.setItem(key, value);

export const getUserProfile = <T>(key: string, fallback: StorageFallback<T>): T => getStoredJson(key, fallback);
export const saveUserProfile = <T>(key: string, value: T): void => localStorageAdapter.setJson(key, value);
export const getWorkspaces = <T>(key: string, fallback: StorageFallback<T>): T => getStoredJson(key, fallback);
export const saveWorkspaces = <T>(key: string, value: T): void => localStorageAdapter.setJson(key, value);
export const getProjects = <T>(key: string, fallback: StorageFallback<T>): T => getStoredJson(key, fallback);
export const saveProjects = <T>(key: string, value: T): void => localStorageAdapter.setJson(key, value);
export const getBrandKits = <T>(key: string, fallback: StorageFallback<T>): T => getStoredJson(key, fallback);
export const saveBrandKits = <T>(key: string, value: T): void => localStorageAdapter.setJson(key, value);
export const getCampaigns = <T>(key: string, fallback: StorageFallback<T>): T => getStoredJson(key, fallback);
export const saveCampaigns = <T>(key: string, value: T): void => localStorageAdapter.setJson(key, value);
export const getUsage = <T>(key: string, fallback: StorageFallback<T>): T => getStoredJson(key, fallback);
export const saveUsage = <T>(key: string, value: T): void => localStorageAdapter.setJson(key, value);
export const getPreferences = <T>(key: string, fallback: StorageFallback<T>): T => getStoredJson(key, fallback);
export const savePreferences = <T>(key: string, value: T): void => localStorageAdapter.setJson(key, value);
