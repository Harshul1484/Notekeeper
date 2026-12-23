import { clamp } from "../../lib/util";

/** The surface is a 100000×100000 world; the view scales it and shifts it by a screen offset. */
export const WORLD = 100_000;
export const MIN_SCALE = 0.1;
export const MAX_SCALE = 4;

export interface View {
  scale: number;
  /** Screen position of the world origin. */
  x: number;
  y: number;
}

/** World center at the middle of a w×h viewport, at scale 0.8 like the desktop's first open. */
export const initialView = (w: number, h: number, scale = 0.8): View => ({ scale, x: w / 2 - (WORLD / 2) * scale, y: h / 2 - (WORLD / 2) * scale });

export const toWorld = (v: View, sx: number, sy: number) => ({ x: (sx - v.x) / v.scale, y: (sy - v.y) / v.scale });

export const toScreen = (v: View, wx: number, wy: number) => ({ x: wx * v.scale + v.x, y: wy * v.scale + v.y });

/** Scales by `factor` around screen point (sx, sy), which stays put. */
export function zoomAt(v: View, factor: number, sx: number, sy: number): View {
  const scale = clamp(v.scale * factor, MIN_SCALE, MAX_SCALE);
  const k = scale / v.scale;
  return { scale, x: sx - (sx - v.x) * k, y: sy - (sy - v.y) * k };
}

export const pan = (v: View, dx: number, dy: number): View => ({ ...v, x: v.x + dx, y: v.y + dy });
