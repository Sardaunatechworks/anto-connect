import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  message: string;
  durationMs: number;
}

interface ToastStore {
  toasts: ToastItem[];
  add: (variant: ToastVariant, message: string, durationMs?: number) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

const DEFAULT_DURATIONS: Record<ToastVariant, number> = {
  success: 4000,
  info: 4500,
  warning: 6000,
  error: 8000,
};

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  add: (variant, message, durationMs) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const ttl = durationMs ?? DEFAULT_DURATIONS[variant];
    set((state) => ({
      toasts: [...state.toasts.slice(-4), { id, variant, message, durationMs: ttl }],
    }));
    if (ttl > 0 && typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
      }, ttl);
    }
    return id;
  },
  dismiss: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
  clear: () => set({ toasts: [] }),
}));

export const notify = {
  success: (message: string, durationMs?: number) =>
    useToastStore.getState().add('success', message, durationMs),
  error: (message: string, durationMs?: number) =>
    useToastStore.getState().add('error', message, durationMs),
  warning: (message: string, durationMs?: number) =>
    useToastStore.getState().add('warning', message, durationMs),
  info: (message: string, durationMs?: number) =>
    useToastStore.getState().add('info', message, durationMs),
  dismiss: (id: string) => useToastStore.getState().dismiss(id),
};
