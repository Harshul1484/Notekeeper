import { describe, expect, it } from "vitest";
import { bounding, connectorLane, connectorPath, fromFraction, lineRects, toFraction, zoomIn, zoomOut } from "./reader-geometry";

describe("rect ↔ fraction", () => {
  it("round-trips through any page size", () => {
    const frac = toFraction({ left: 102.8, top: 351, width: 426.5, height: 14 }, 632, 817);
    expect(frac.x).toBeCloseTo(0.1627, 3);
    const back = fromFraction(frac, 760, 983);
    expect(back.left).toBeCloseTo((102.8 / 632) * 760, 6);
    expect(back.height).toBeCloseTo((14 / 817) * 983, 6);
  });
  it("bounding wraps every rect", () => {
    const b = bounding([{ x: 0.1, y: 0.1, w: 0.2, h: 0.05 }, { x: 0.05, y: 0.2, w: 0.5, h: 0.05 }]);
    expect(b.x).toBe(0.05);
    expect(b.y).toBe(0.1);
    expect(b.w).toBeCloseTo(0.5, 10);
    expect(b.h).toBeCloseTo(0.15, 10);
  });
});

describe("lineRects", () => {
  const page = { left: 100, top: 200, width: 600, height: 800 };
  it("merges pieces on one line and keeps lines apart", () => {
    const lines = lineRects(
      [
        { left: 120, top: 300, width: 50, height: 14 },
        { left: 170, top: 301, width: 80, height: 13 },
        { left: 120, top: 320, width: 200, height: 14 },
      ],
      page,
    );
    expect(lines).toEqual([
      { left: 20, top: 100, width: 130, height: 14 },
      { left: 20, top: 120, width: 200, height: 14 },
    ]);
  });
  it("drops empty rects", () => {
    expect(lineRects([{ left: 0, top: 0, width: 0, height: 10 }], page)).toEqual([]);
  });
});

describe("zoom", () => {
  it("steps ×1.18 and back", () => {
    expect(zoomIn(1)).toBe(1.18);
    expect(zoomOut(1.18)).toBe(1);
    expect(zoomOut(0.5)).toBe(0.5);
  });
});

describe("connectors", () => {
  it("spreads lanes between page and card", () => {
    expect(connectorLane(632, 666, 0)).toBeCloseTo(638, 0);
    expect(connectorLane(632, 666, 1)).toBeCloseTo(643.5, 0);
    expect(connectorLane(632, 640, 3)).toBe(636);
  });
  it("draws a straight line when level", () => {
    expect(connectorPath(0, 10, 5, 20, 10)).toBe("M 0 10 H 20");
    expect(connectorPath(0, 10, 5, 20, 30)).toBe("M 0 10 H 5 V 30 H 20");
  });
});
