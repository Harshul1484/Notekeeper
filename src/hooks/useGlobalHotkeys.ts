import { useEffect } from "react";
import { useUI } from "../store/ui";

/** Shortcuts that work anywhere in the library. */
export function useGlobalHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        useUI.getState().set({ searchOpen: true });
      } else if (mod && e.key === ",") {
        e.preventDefault();
        useUI.getState().set({ settingsOpen: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
