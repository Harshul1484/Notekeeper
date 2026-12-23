import { describe, expect, it } from "vitest";
import { parseSSELines } from "./ai";

describe("parseSSELines", () => {
  it("extracts deltas and ignores DONE / partial lines", () => {
    const lines = [
      'data: {"choices":[{"delta":{"content":"Hel"}}]}',
      "",
      'data: {"choices":[{"delta":{"content":"lo"}}]}',
      'data: {"choices":[{"delta":{"con',
      "data: [DONE]",
    ];
    expect(parseSSELines(lines)).toEqual(["Hel", "lo"]);
  });
});
