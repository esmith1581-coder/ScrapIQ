import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ComponentState,
  MarketSnapshot,
  ScenarioOverrides,
  Valuation,
  ValuationStatus,
} from '../types/domain';
import { buildSeed } from '../data/seed';
import { STORAGE_SCHEMA_VERSION, reportStorageIssue, storage, storeKey } from '../services/persistence';
import { freezeValuation } from '../services/valuation-engine/valuation-factory';
import type { LiveContext } from '../services/valuation-engine/build-input';
import { uid } from '../utils/random';

interface ValuationsState {
  valuations: Valuation[];
  /** Hypothetical what-if overrides per valuation (never alter saved figures). */
  whatIf: Record<string, ScenarioOverrides>;
  add: (v: Valuation) => void;
  update: (id: string, p: Partial<Valuation>) => void;
  setComponent: (id: string, componentId: string, state: ComponentState) => void;
  save: (id: string, ctx: LiveContext) => void;
  reopen: (id: string) => void;
  refreshMarket: (id: string, market: MarketSnapshot) => void;
  setStatus: (id: string, status: ValuationStatus) => void;
  setWhatIf: (id: string, o: ScenarioOverrides) => void;
  saveScenario: (id: string, name: string, o: ScenarioOverrides) => void;
  deleteScenario: (id: string, scenarioId: string) => void;
  remove: (id: string) => void;
  resetAll: (valuations: Valuation[]) => void;
}

const touch = (v: Valuation, p: Partial<Valuation>): Valuation => ({ ...v, ...p, updatedAt: new Date().toISOString() });

export const useValuations = create<ValuationsState>()(
  persist(
    (set) => ({
      valuations: buildSeed().valuations,
      whatIf: {},
      add: (v) => set((s) => ({ valuations: [v, ...s.valuations] })),
      update: (id, p) => set((s) => ({ valuations: s.valuations.map((v) => (v.id === id ? touch(v, p) : v)) })),
      setComponent: (id, componentId, state) =>
        set((s) => ({
          valuations: s.valuations.map((v) =>
            v.id === id ? touch(v, { componentStates: { ...v.componentStates, [componentId]: state } }) : v,
          ),
        })),
      save: (id, ctx) =>
        set((s) => ({ valuations: s.valuations.map((v) => (v.id === id ? freezeValuation(v, ctx, new Date()) : v)) })),
      reopen: (id) =>
        set((s) => ({
          valuations: s.valuations.map((v) => (v.id === id ? touch(v, { status: 'draft', frozenAssumptions: null }) : v)),
        })),
      refreshMarket: (id, market) =>
        set((s) => ({ valuations: s.valuations.map((v) => (v.id === id ? touch(v, { market }) : v)) })),
      setStatus: (id, status) =>
        set((s) => ({ valuations: s.valuations.map((v) => (v.id === id ? touch(v, { status }) : v)) })),
      setWhatIf: (id, o) => set((s) => ({ whatIf: { ...s.whatIf, [id]: o } })),
      saveScenario: (id, name, o) =>
        set((s) => ({
          valuations: s.valuations.map((v) =>
            v.id === id
              ? { ...v, scenarios: [...v.scenarios, { id: uid('scn'), name, createdAt: new Date().toISOString(), overrides: o }] }
              : v,
          ),
        })),
      deleteScenario: (id, scenarioId) =>
        set((s) => ({
          valuations: s.valuations.map((v) =>
            v.id === id ? { ...v, scenarios: v.scenarios.filter((x) => x.id !== scenarioId) } : v,
          ),
        })),
      remove: (id) =>
        set((s) => {
          const { [id]: _drop, ...rest } = s.whatIf;
          return { valuations: s.valuations.filter((v) => v.id !== id), whatIf: rest };
        }),
      resetAll: (valuations) => set({ valuations, whatIf: {} }),
    }),
    {
      name: storeKey('valuations'),
      storage,
      version: STORAGE_SCHEMA_VERSION,
      partialize: (s) => ({ valuations: s.valuations, whatIf: s.whatIf }),
      migrate: () => {
        reportStorageIssue('valuations');
        return { valuations: buildSeed().valuations, whatIf: {} } as never;
      },
      merge: (persisted, current) => {
        const p = persisted as Partial<ValuationsState> | undefined;
        if (!p) return current;
        const ok =
          Array.isArray(p.valuations) &&
          p.valuations.every(
            (v) => v && typeof v.id === 'string' && v.market?.prices && v.componentStates && typeof v.askingPriceEUR === 'number',
          );
        if (!ok) {
          reportStorageIssue('valuations');
          return current;
        }
        return { ...current, valuations: p.valuations as Valuation[], whatIf: (p.whatIf as ValuationsState['whatIf']) ?? {} };
      },
    },
  ),
);
