import { createJSONStorage, type StateStorage } from 'zustand/middleware';

/** Version of the local storage schema. Bump when persisted shapes change. */
export const STORAGE_SCHEMA_VERSION = 1;
export const STORAGE_PREFIX = 'scrapiq';

/** Storage adapter. Replace with a database-backed adapter for production persistence. */
export interface PersistenceAdapter extends StateStorage {}

const memory = new Map<string, string>();
const memoryStorage: PersistenceAdapter = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
};

function hasLocalStorage(): boolean {
  try {
    const k = '__scrapiq_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

export const localAdapter: PersistenceAdapter =
  typeof window !== 'undefined' && hasLocalStorage() ? window.localStorage : memoryStorage;

export const storage = createJSONStorage(() => localAdapter);

export const storeKey = (name: string) => `${STORAGE_PREFIX}.${name}`;

/** Set when persisted data had to be discarded; the UI shows a one-time notice. */
export const storageIssues: string[] = [];
export function reportStorageIssue(name: string) {
  storageIssues.push(name);
}

export function clearAllStoredData() {
  for (const k of ['prefs', 'settings', 'market', 'valuations', 'transactions', 'copilot']) localAdapter.removeItem(storeKey(k));
}
