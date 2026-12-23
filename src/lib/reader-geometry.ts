import type { AnnotationRect } from "../db/schema";

/** Zoom multiplies by this per step (desktop: 100% → 118%). */
export const ZOOM_STEP = 1.18;
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 4;

export const zoomIn = (z: number) => Math.min(MAX_ZOOM, Math.round(z * ZOOM_STEP * 1000) / 1000);
export const zoomOut = (z: number) => Math.max(MIN_ZOOM, Math.round((z / ZOOM_STEP) * 1000) / 1000);

export interface Box { left: number; top: number; width: number; height: number }

/** A page-pixel box → fractions of the page (0..1), so stored rects survive any zoom. */
export const toFraction = (r: Box, pageW: number, pageH: number): AnnotationRect => ({
  x: r.left / pageW,
  y: r.top / pageH,
  w: r.width / pageW,
  h: r.height / pageH,
});

/** Fractions → pixels for a page rendered `pageW`×`pageH` big. */
export const fromFraction = (r: AnnotationRect, pageW: number, pageH: number): Box => ({
  left: r.x * pageW,
  top: r.y * pageH,
  width: r.w * pageW,
  height: r.h * pageH,
});

export const bounding = (rects: AnnotationRect[]): AnnotationRect => {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const r = Math.max(...rects.map((q) => q.x + q.w));
  const b = Math.max(...rects.map((q) => q.y + q.h));
  return { x, y, w: r - x, h: b - y };
};

/**
 * Merges a selection's client rects (one per text span piece) into one box per
 * line: rects whose vertical centres fall within the other's height are the
 * same line. Coordinates are made relative to `page` and empty rects dropped.
 */
export function lineRects(rects: Iterable<Box>, page: Box): Box[] {
  const lines: Box[] = [];
  for (const r of rects) {
    if (r.width < 1 || r.height < 1) continue;
    const box = { left: r.left - page.left, top: r.top - page.top, width: r.width, height: r.height };
    const cy = box.top + box.height / 2;
    const line = lines.find((l) => cy > l.top && cy < l.top + l.height && Math.abs(l.height - box.height) < Math.max(l.height, box.height));
    if (!line) {
      lines.push(box);
      continue;
    }
    const left = Math.min(line.left, box.left);
    const top = Math.min(line.top, box.top);
    line.width = Math.max(line.left + line.width, box.left + box.width) - left;
    line.height = Math.max(line.top + line.height, box.top + box.height) - top;
    line.left = left;
    line.top = top;
  }
  return lines.sort((a, b) => a.top - b.top || a.left - b.left);
}

export const inRect = (r: AnnotationRect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/**
 * X of the vertical leg of a card connector: connectors between the page edge
 * and the card edge spread over lanes 6px apart (6px margin each side), so
 * several cards' lines don't overlap.
 */
export function connectorLane(pageEdge: number, cardEdge: number, index: number) {
  const margin = 6;
  const a = Math.min(pageEdge, cardEdge);
  const b = Math.max(pageEdge, cardEdge);
  const gap = b - a;
  if (gap <= margin * 2) return a + gap / 2;
  const usable = gap - margin * 2;
  const lanes = Math.min(8, Math.max(1, Math.round(usable / margin) + 1));
  const step = lanes > 1 ? usable / (lanes - 1) : 0;
  const offset = lanes > 1 ? (index % lanes) * step - usable / 2 : 0;
  return Math.min(b - margin, Math.max(a + margin, a + gap / 2 + offset));
}

/** Elbow path from a highlight edge to a card edge. */
export const connectorPath = (startX: number, startY: number, laneX: number, endX: number, endY: number) =>
  Math.abs(startY - endY) < 0.5 ? `M ${startX} ${startY} H ${endX}` : `M ${startX} ${startY} H ${laneX} V ${endY} H ${endX}`;
