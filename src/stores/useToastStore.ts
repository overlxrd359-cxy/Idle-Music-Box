import { create } from "zustand";

export type ToastKind = "info" | "success" | "error";

export interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastStore {
  toasts: ToastItem[];
  showToast: (message: string, kind?: ToastKind, durationMs?: number) => void;
  dismissToast: (id: number) => void;
}

let nextToastId = 1;

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],

  showToast: (message, kind = "info", durationMs = 3200) => {
    const trimmed = message.trim();
    if (!trimmed) return;
    const id = nextToastId++;
    set((s) => ({
      toasts: [...s.toasts.slice(-2), { id, message: trimmed, kind }],
    }));
    window.setTimeout(() => {
      set((s) => ({
        toasts: s.toasts.filter((t) => t.id !== id),
      }));
    }, durationMs);
  },

  dismissToast: (id) =>
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    })),
}));
