import { describe, expect, it } from "vitest";
import { initialView, MAX_SCALE, toScreen, toWorld, zoomAt } from "./view";

describe("canvas view", () => {
  it("opens centered at 0.8 like the desktop (X -39500, Y -39600 for a 1000×800 window)", () => {
    const v = initialView(1000, 800);
    expect(v).toEqual({ scale: 0.8, x: -39500, y: -39600 });
    // A right-click at (420, 320) lands a card at world (49900, 49900), as measured.
    expect(toWorld(v, 420, 320)).toEqual({ x: 49900, y: 49900 });
  });

  it("round-trips screen ↔ world", () => {
    const v = { scale: 1.37, x: -123.4, y: 77 };
    const w = toWorld(v, 300, 200);
    const s = toScreen(v, w.x, w.y);
    expect(s.x).toBeCloseTo(300);
    expect(s.y).toBeCloseTo(200);
  });

  it("zooms around the cursor and clamps the scale", () => {
    const v = initialView(1000, 800);
    const before = toWorld(v, 250, 600);
    const z = zoomAt(v, 1.5, 250, 600);
    expect(z.scale).toBeCloseTo(1.2);
    const after = toWorld(z, 250, 600);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    expect(zoomAt(v, 100, 0, 0).scale).toBe(MAX_SCALE);
  });
});
