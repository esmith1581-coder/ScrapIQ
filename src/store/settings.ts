import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BusinessRules, CompanyProfile, CountryCode, CountryProfile, Supplier } from '../types/domain';
import { DEFAULT_RULES } from '../data/default-rules';
import { DEFAULT_COUNTRY_PROFILES } from '../data/country-profiles';
import { DEFAULT_SUPPLIERS } from '../data/suppliers';
import { DEFAULT_COMPANY } from '../data/company';
import { STORAGE_SCHEMA_VERSION, reportStorageIssue, storage, storeKey } from '../services/persistence';

interface SettingsState {
  company: CompanyProfile;
  rules: BusinessRules;
  countries: Record<CountryCode, CountryProfile>;
  suppliers: Supplier[];
  setCompany: (p: Partial<CompanyProfile>) => void;
  setRules: (p: Partial<BusinessRules>) => void;
  setCountry: (code: CountryCode, p: Partial<CountryProfile>) => void;
  upsertSupplier: (s: Supplier) => void;
  deleteSupplier: (id: string) => void;
  resetCompany: () => void;
  resetRules: () => void;
  resetCountry: (code: CountryCode) => void;
  resetFinancial: () => void;
}

const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
const defaults = () => ({
  company: clone(DEFAULT_COMPANY),
  rules: clone(DEFAULT_RULES),
  countries: clone(DEFAULT_COUNTRY_PROFILES),
  suppliers: clone(DEFAULT_SUPPLIERS),
});

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaults(),
      setCompany: (p) => set((s) => ({ company: { ...s.company, ...p } })),
      setRules: (p) => set((s) => ({ rules: { ...s.rules, ...p } })),
      setCountry: (code, p) => set((s) => ({ countries: { ...s.countries, [code]: { ...s.countries[code], ...p } } })),
      upsertSupplier: (sup) =>
        set((s) => ({
          suppliers: s.suppliers.some((x) => x.id === sup.id)
            ? s.suppliers.map((x) => (x.id === sup.id ? sup : x))
            : [...s.suppliers, sup],
        })),
      deleteSupplier: (id) => set((s) => ({ suppliers: s.suppliers.filter((x) => x.id !== id) })),
      resetCompany: () => set({ company: clone(DEFAULT_COMPANY) }),
      resetRules: () => set({ rules: clone(DEFAULT_RULES) }),
      resetCountry: (code) => set((s) => ({ countries: { ...s.countries, [code]: clone(DEFAULT_COUNTRY_PROFILES[code]) } })),
      resetFinancial: () => set({ rules: clone(DEFAULT_RULES), countries: clone(DEFAULT_COUNTRY_PROFILES), suppliers: clone(DEFAULT_SUPPLIERS) }),
    }),
    {
      name: storeKey('settings'),
      storage,
      version: STORAGE_SCHEMA_VERSION,
      partialize: (s) => ({ company: s.company, rules: s.rules, countries: s.countries, suppliers: s.suppliers }),
      migrate: () => {
        reportStorageIssue('settings');
        return defaults() as never;
      },
      merge: (persisted, current) => {
        const p = persisted as Partial<SettingsState> | undefined;
        if (!p) return current;
        const ok =
          p.rules && typeof p.rules.targetMargin === 'number' && p.rules.conditionPriceFactors &&
          p.countries && p.countries.LV && p.countries.LT && p.countries.EE &&
          Array.isArray(p.suppliers) && p.company && typeof p.company.name === 'string';
        if (!ok) {
          reportStorageIssue('settings');
          return current;
        }
        // fill keys added after the data was stored
        return {
          ...current,
          company: { ...current.company, ...p.company },
          rules: { ...current.rules, ...p.rules },
          countries: p.countries as SettingsState['countries'],
          suppliers: p.suppliers as Supplier[],
        };
      },
    },
  ),
);

export function useLiveContext() {
  const rules = useSettings((s) => s.rules);
  const countries = useSettings((s) => s.countries);
  const suppliers = useSettings((s) => s.suppliers);
  return { rules, countries, suppliers };
}
