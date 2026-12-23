import { describe, expect, it } from "vitest";
import { estimateDuration, formatTime, nextSpeed, SPEEDS, waveform } from "./audio";

describe("audio", () => {
  it("cycles the speed through the desktop's steps and wraps", () => {
    let s = 1;
    const seen = [s];
    for (let i = 0; i < SPEEDS.length; i++) seen.push((s = nextSpeed(s)));
    expect(seen).toEqual([1, 1.25, 1.5, 2, 0.5, 0.75, 1]);
  });

  it("estimates and formats time", () => {
    const text = Array(150).fill("word").join(" ");
    expect(estimateDuration(text, 1)).toBe(60);
    expect(estimateDuration(text, 2)).toBe(30);
    expect(formatTime(65)).toBe("1:05");
    expect(formatTime(NaN)).toBe("0:00");
  });

  it("draws the same waveform for the same title", () => {
    const a = waveform("Paper");
    expect(a).toHaveLength(80);
    expect(a).toEqual(waveform("Paper"));
    expect(a).not.toEqual(waveform("Other"));
    expect(a.every((h) => h >= 0.2 && h <= 1)).toBe(true);
  });
});
