import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActualRecoveryResult,
  FinancialBaseline,
  PurchaseTransaction,
  TransactionStatus,
} from '../types/domain';
import { buildSeed } from '../data/seed';
import { STORAGE_SCHEMA_VERSION, reportStorageIssue, storage, storeKey } from '../services/persistence';

interface TxState {
  transactions: PurchaseTransaction[];
  add: (t: PurchaseTransaction) => void;
  setStatus: (id: string, status: TransactionStatus) => void;
  updateOfferPrice: (id: string, price: number) => void;
  accept: (id: string, agreedPrice: number, baseline: FinancialBaseline) => void;
  updateRecovery: (id: string, recovery: ActualRecoveryResult, eventType?: string) => void;
  resetAll: (t: PurchaseTransaction[]) => void;
}

const nowIso = () => new Date().toISOString();

export const useTransactions = create<TxState>()(
  persist(
    (set) => ({
      transactions: buildSeed().transactions,
      add: (t) => set((s) => ({ transactions: [t, ...s.transactions] })),
      setStatus: (id, status) =>
        set((s) => ({
          transactions: s.transactions.map((t) =>
            t.id === id ? { ...t, status, updatedAt: nowIso(), events: [...t.events, { at: nowIso(), type: status }] } : t,
          ),
        })),
      updateOfferPrice: (id, price) =>
        set((s) => ({
          transactions: s.transactions.map((t) =>
            t.id === id
              ? {
                  ...t,
                  offer: { ...t.offer, offerPriceEUR: Math.round(price) },
                  updatedAt: nowIso(),
                  events: [...t.events, { at: nowIso(), type: 'price', note: String(Math.round(price)) }],
                }
              : t,
          ),
        })),
      accept: (id, agreedPrice, baseline) =>
        set((s) => ({
          transactions: s.transactions.map((t) =>
            t.id === id
              ? {
                  ...t,
                  status: 'accepted',
                  agreedPriceEUR: agreedPrice,
                  baseline,
                  recovery: {
                    stage: 'not_started',
                    startedAt: null,
                    completedAt: null,
                    components: [],
                    materialsRevenueEUR: 0,
                    labourCostEUR: 0,
                    processingCostEUR: 0,
                    transportCostEUR: 0,
                    storageCostEUR: 0,
                    otherCostEUR: 0,
                    varianceReasons: [],
                    lessonsLearned: '',
                  },
                  updatedAt: nowIso(),
                  events: [...t.events, { at: nowIso(), type: 'accepted' }],
                }
              : t,
          ),
        })),
      updateRecovery: (id, recovery, eventType = 'recovery') =>
        set((s) => ({
          transactions: s.transactions.map((t) =>
            t.id === id
              ? { ...t, recovery, updatedAt: nowIso(), events: [...t.events, { at: nowIso(), type: eventType }] }
              : t,
          ),
        })),
      resetAll: (transactions) => set({ transactions }),
    }),
    {
      name: storeKey('transactions'),
      storage,
      version: STORAGE_SCHEMA_VERSION,
      partialize: (s) => ({ transactions: s.transactions }),
      migrate: () => {
        reportStorageIssue('transactions');
        return { transactions: buildSeed().transactions } as never;
      },
      merge: (persisted, current) => {
        const p = persisted as Partial<TxState> | undefined;
        if (!p) return current;
        const ok =
          Array.isArray(p.transactions) &&
          p.transactions.every((t) => t && typeof t.id === 'string' && t.offer && Array.isArray(t.events));
        if (!ok) {
          reportStorageIssue('transactions');
          return current;
        }
        return { ...current, transactions: p.transactions as PurchaseTransaction[] };
      },
    },
  ),
);
