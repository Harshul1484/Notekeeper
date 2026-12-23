import { describe, expect, it } from "vitest";
import { makePdf } from "./minipdf";

const pages = [
  { title: "One (with parens)", paragraphs: ["A paragraph. ".repeat(40).trim(), "- a bullet", "- another bullet that is long enough to wrap onto a second line when it reaches the column limit"] },
  { title: "Two", paragraphs: ["Short."] },
  { title: "Three", paragraphs: [] },
];

describe("makePdf", () => {
  it("writes a PDF whose xref offsets land on its objects", async () => {
    const blob = makePdf(pages);
    expect(blob.type).toBe("application/pdf");
    const text = await blob.text();
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/Count 3");
    expect(text).toContain("(One \\(with parens\\)) Tj");
    const [, table] = text.split("xref\n");
    const offsets = table.split("\n").slice(2).filter((l) => l.endsWith(" n ")).map((l) => Number(l.slice(0, 10)));
    expect(offsets).toHaveLength(2 + 2 + 2 * pages.length); // catalog, pages, 2 fonts, content + page each
    offsets.forEach((o, i) => expect(text.slice(o, o + 20)).toMatch(new RegExp(`^${i + 1} 0 obj\n`)));
    expect(text.slice(Number(text.match(/startxref\n(\d+)/)![1]), text.length)).toMatch(/^xref\n/);
  });

  it("refuses a page that does not fit and non Latin-1 text", () => {
    expect(() => makePdf([{ title: "Long", paragraphs: Array(60).fill("line") }])).toThrow(/overflows/);
    expect(() => makePdf([{ title: "Arrow \u2192", paragraphs: [] }])).toThrow(/Latin-1/);
  });
});
