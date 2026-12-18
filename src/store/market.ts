import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useMemo } from 'react';
import type { MarketScenarioId } from '../types/domain';
import { createSnapshot } from '../services/market-simulation';
import { STORAGE_SCHEMA_VERSION, reportStorageIssue, storage, storeKey } from '../services/persistence';

interface MarketState {
  scenario: MarketScenarioId;
  tick: number;
  paused: boolean;
  updatedAt: string;
  setScenario: (s: MarketScenarioId) => void;
  advance: () => void;
  setPaused: (p: boolean) => void;
  refresh: () => void;
  reset: () => void;
}

export const useMarket = create<MarketState>()(
  persist(
    (set) => ({
      scenario: 'stable',
      tick: 0,
      paused: false,
      updatedAt: new Date().toISOString(),
      setScenario: (scenario) => set({ scenario, updatedAt: new Date().toISOString() }),
      advance: () => set((s) => ({ tick: s.tick + 1, updatedAt: new Date().toISOString() })),
      setPaused: (paused) => set({ paused }),
      refresh: () => set((s) => ({ tick: s.tick + 1, updatedAt: new Date().toISOString() })),
      reset: () => set({ scenario: 'stable', tick: 0, paused: false, updatedAt: new Date().toISOString() }),
    }),
    {
      name: storeKey('market'),
      storage,
      version: STORAGE_SCHEMA_VERSION,
      partialize: (s) => ({ scenario: s.scenario, tick: s.tick, paused: s.paused }),
      migrate: () => {
        reportStorageIssue('market');
        return { scenario: 'stable', tick: 0, paused: false } as never;
      },
      merge: (persisted, current) => {
        const p = persisted as Partial<MarketState> | undefined;
        if (!p) return current;
        if (typeof p.tick !== 'number' || typeof p.scenario !== 'string') {
          reportStorageIssue('market');
          return current;
        }
        return { ...current, scenario: p.scenario, tick: Math.max(0, Math.floor(p.tick)), paused: !!p.paused };
      },
    },
  ),
);

export function useLiveSnapshot() {
  const scenario = useMarket((s) => s.scenario);
  const tick = useMarket((s) => s.tick);
  const updatedAt = useMarket((s) => s.updatedAt);
  return useMemo(() => createSnapshot(scenario, tick, new Date(updatedAt)), [scenario, tick, updatedAt]);
}
