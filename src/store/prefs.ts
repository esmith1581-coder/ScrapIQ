import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Language, ThemeMode } from '../types/domain';
import { STORAGE_SCHEMA_VERSION, reportStorageIssue, storage, storeKey } from '../services/persistence';

interface PrefsState {
  theme: ThemeMode;
  language: Language;
  demoMode: boolean;
  setTheme: (t: ThemeMode) => void;
  toggleTheme: () => void;
  setLanguage: (l: Language) => void;
  setDemoMode: (b: boolean) => void;
}

const DEFAULTS = { theme: 'dark' as ThemeMode, language: 'en' as Language, demoMode: true };
const LANGS: Language[] = ['en', 'lv', 'lt', 'et'];

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setLanguage: (language) => set({ language }),
      setDemoMode: (demoMode) => set({ demoMode }),
    }),
    {
      name: storeKey('prefs'),
      storage,
      version: STORAGE_SCHEMA_VERSION,
      partialize: (s) => ({ theme: s.theme, language: s.language, demoMode: s.demoMode }),
      migrate: () => {
        reportStorageIssue('prefs');
        return DEFAULTS as never;
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PrefsState>;
        const valid = (p.theme === 'dark' || p.theme === 'light') && LANGS.includes(p.language as Language);
        if (persisted && !valid) reportStorageIssue('prefs');
        return valid ? { ...current, ...p } : current;
      },
    },
  ),
);
