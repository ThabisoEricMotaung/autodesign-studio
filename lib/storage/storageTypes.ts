/**
 * Minimal storage contract for the local-first prototype.
 *
 * Domain modules depend on this interface instead of reaching into
 * window.localStorage directly. Remote backends will require an async
 * repository layer; see docs/backend-roadmap.md.
 */
export interface StorageAdapter {
  readonly kind: 'local-storage';
  isAvailable(): boolean;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  getJson<T>(key: string): T | null;
  setJson<T>(key: string, value: T): void;
}

export type StorageFallback<T> = T | (() => T);

