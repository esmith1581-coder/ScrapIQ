import { create } from 'zustand';

export interface Toast {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export interface ConfirmRequest {
  title: string;
  text: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

interface UIState {
  copilotOpen: boolean;
  setCopilotOpen: (b: boolean) => void;
  /** Valuation used as Copilot context when not on a valuation page. */
  copilotContextId: string | null;
  setCopilotContext: (id: string | null) => void;
  pendingQuestion: string | null;
  askCopilot: (q: string) => void;
  consumeQuestion: () => void;
  toasts: Toast[];
  toast: (text: string, tone?: Toast['tone']) => void;
  dismiss: (id: number) => void;
  confirm: ConfirmRequest | null;
  requestConfirm: (c: ConfirmRequest) => void;
  closeConfirm: () => void;
}

let tid = 0;
export const useUI = create<UIState>()((set, get) => ({
  copilotOpen: false,
  setCopilotOpen: (copilotOpen) => set({ copilotOpen }),
  copilotContextId: null,
  setCopilotContext: (copilotContextId) => set({ copilotContextId }),
  pendingQuestion: null,
  askCopilot: (q) => set({ pendingQuestion: q, copilotOpen: true }),
  consumeQuestion: () => set({ pendingQuestion: null }),
  toasts: [],
  toast: (text, tone = 'success') => {
    const id = ++tid;
    set({ toasts: [...get().toasts, { id, text, tone }].slice(-4) });
    setTimeout(() => get().dismiss(id), 4200);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  confirm: null,
  requestConfirm: (confirm) => set({ confirm }),
  closeConfirm: () => set({ confirm: null }),
}));
