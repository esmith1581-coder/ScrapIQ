import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CopilotMessage } from '../types/domain';
import { STORAGE_SCHEMA_VERSION, storage, storeKey } from '../services/persistence';

interface CopilotState {
  conversations: Record<string, CopilotMessage[]>;
  append: (valuationId: string, msgs: CopilotMessage[]) => void;
  clear: (valuationId: string) => void;
  clearAll: () => void;
}

export const useCopilot = create<CopilotState>()(
  persist(
    (set) => ({
      conversations: {},
      append: (id, msgs) =>
        set((s) => ({ conversations: { ...s.conversations, [id]: [...(s.conversations[id] ?? []), ...msgs].slice(-60) } })),
      clear: (id) => set((s) => ({ conversations: { ...s.conversations, [id]: [] } })),
      clearAll: () => set({ conversations: {} }),
    }),
    {
      name: storeKey('copilot'),
      storage,
      version: STORAGE_SCHEMA_VERSION,
      migrate: () => ({ conversations: {} }) as never,
      merge: (persisted, current) => {
        const p = persisted as Partial<CopilotState> | undefined;
        if (!p || typeof p.conversations !== 'object' || p.conversations === null) return current;
        return { ...current, conversations: p.conversations };
      },
    },
  ),
);
