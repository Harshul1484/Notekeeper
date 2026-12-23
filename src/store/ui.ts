import { create } from "zustand";

export type ToastType = "info" | "success" | "warning" | "failed" | "waiting" | "thinking" | "pro";

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  text?: string;
  /** Stays until dismissed or replaced (e.g. "waiting" toasts). */
  sticky?: boolean;
}

export type SettingsSection = "general" | "ai" | "account" | "data";

interface UIState {
  toasts: Toast[];
  /** true opens General; a section name opens that section. */
  settingsOpen: boolean | SettingsSection;
  searchOpen: boolean;
  /** Category the add-item dialog targets; null when closed. */
  addItemFor: string | null;
  templatesOpen: boolean;
  onboardingStep: number;
  set: (patch: Partial<UIState>) => void;
  toast: (t: Omit<Toast, "id"> & { id?: string }) => string;
  dismissToast: (id: string) => void;
}

let n = 0;

export const useUI = create<UIState>()((set, get) => ({
  toasts: [],
  settingsOpen: false,
  searchOpen: false,
  addItemFor: null,
  templatesOpen: false,
  onboardingStep: 0,
  set: (patch) => set(patch),
  toast: ({ id = `t${++n}`, ...t }) => {
    const toasts = get().toasts.filter((x) => x.id !== id);
    set({ toasts: [...toasts, { id, ...t }] });
    if (!t.sticky) setTimeout(() => get().dismissToast(id), 5000);
    return id;
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

/** For non-React code. */
export const toast = (t: Omit<Toast, "id"> & { id?: string }) => useUI.getState().toast(t);
export const dismissToast = (id: string) => useUI.getState().dismissToast(id);
