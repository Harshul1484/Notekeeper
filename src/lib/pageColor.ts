import { useEffect } from "react";
import { useSettings } from "./settings";

/** Item "page colors": the reader, item panel and item cards are tinted with the item's color. */
export const PAGE_COLORS = {
  white: { primary: "#fff", secondary: "#eee", darkPrimary: "#666", darkSecondary: "#444" },
  grey: { primary: "#eee", secondary: "#ddd", darkPrimary: "#444", darkSecondary: "#222" },
  yellow: { primary: "#FFFDE4", secondary: "#EEECC1", darkPrimary: "#777750", darkSecondary: "#555530" },
  orange: { primary: "#FFE8D8", secondary: "#EED4C0", darkPrimary: "#775540", darkSecondary: "#553520" },
  green: { primary: "#F0FFE4", secondary: "#D4ECC1", darkPrimary: "#505540", darkSecondary: "#303520" },
  blue: { primary: "#DEF6FD", secondary: "#C7E5EF", darkPrimary: "#405050", darkSecondary: "#203030" },
  pink: { primary: "#FFE4F0", secondary: "#EEC1D4", darkPrimary: "#774050", darkSecondary: "#552030" },
  purple: { primary: "#F0E4FF", secondary: "#D4C1EE", darkPrimary: "#504070", darkSecondary: "#302050" },
  brown: { primary: "#F4E4D4", secondary: "#E1CBB8", darkPrimary: "#504030", darkSecondary: "#302010" },
} as const;

export type PageColor = keyof typeof PAGE_COLORS;
export const PAGE_COLOR_NAMES = Object.keys(PAGE_COLORS) as PageColor[];

export const randomPageColor = (): PageColor => PAGE_COLOR_NAMES[Math.floor(Math.random() * PAGE_COLOR_NAMES.length)];

/** The two background tints for a color name (null for unknown/none). */
export function pageTint(color: string | null | undefined, dark: boolean) {
  const c = color ? PAGE_COLORS[color as PageColor] : undefined;
  if (!c) return null;
  return dark ? { primary: c.darkPrimary, secondary: c.darkSecondary } : { primary: c.primary, secondary: c.secondary };
}

/** Inline style vars that tint one element (item cards). */
export const pageTintStyle = (color: string | null | undefined, dark: boolean) => {
  const t = pageTint(color, dark);
  return t ? ({ "--background-color": t.primary, "--background-color-secondary": t.secondary } as React.CSSProperties) : undefined;
};

/** Tints the whole window (reader / item panel), restored on unmount. */
export function usePageColor(color: string | null | undefined) {
  const dark = useSettings((s) => s.theme === "dark");
  useEffect(() => {
    const root = document.documentElement.style;
    const t = pageTint(color, dark);
    if (!t) return;
    root.setProperty("--background-color", t.primary);
    root.setProperty("--background-color-secondary", t.secondary);
    return () => {
      root.removeProperty("--background-color");
      root.removeProperty("--background-color-secondary");
    };
  }, [color, dark]);
}
