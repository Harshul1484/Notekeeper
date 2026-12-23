const B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** 26-char ULID: 10 chars of time + 16 random, a sortable id shape. */
export function uid() {
  let t = Date.now();
  let out = "";
  for (let i = 0; i < 10; i++) {
    out = B32[t % 32] + out;
    t = Math.floor(t / 32);
  }
  const rnd = crypto.getRandomValues(new Uint8Array(16));
  for (let i = 0; i < 16; i++) out += B32[rnd[i] % 32];
  return out;
}

export const now = () => new Date().toISOString();

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Plain text from editor HTML, for snippets and search. */
export const htmlToText = (html: string) => {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("p, li, h1, h2, h3, blockquote, pre, br").forEach((el) => el.append(" "));
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
};

export const isTypingTarget = (el: EventTarget | null) => {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
};

export const readFileAsDataURL = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

/** "Mod+Shift+Z" → "⌘⇧Z" on Mac, "Ctrl+Shift+Z" elsewhere. */
export const formatShortcut = (keys: string) =>
  isMac ? keys.replace(/Mod\+?/g, "⌘").replace(/Shift\+?/g, "⇧").replace(/Alt\+?/g, "⌥") : keys.replace(/Mod/g, "Ctrl");

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Category dot colors offered by the picker and used for new categories. */
export const CATEGORY_COLORS = [
  "#888", "#e57373", "#f06292", "#ba68c8", "#9575cd", "#7986cb", "#64b5f6", "#4fc3f7",
  "#4dd0e1", "#4db6ac", "#81c784", "#aed581", "#dce775", "#fff176", "#ffd54f", "#ffb74d", "#ff8a65", "#a1887f",
];
export const randomColor = () => CATEGORY_COLORS[1 + Math.floor(Math.random() * (CATEGORY_COLORS.length - 1))];
