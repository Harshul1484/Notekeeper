import { describe, expect, it } from "vitest";
import { buildSummaryPrompt, formatStamp, mdToHtml } from "./helpers";

describe("buildSummaryPrompt", () => {
  it("asks for the template and includes only the facts we have", () => {
    const [system, user] = buildSummaryPrompt("Key findings", { title: "Winter is coming", abstract: null, year: 2013 }, "Page one text");
    expect(system.role).toBe("system");
    expect(user.content).toContain("key findings");
    expect(user.content).toContain("Title: Winter is coming");
    expect(user.content).toContain("Year: 2013");
    expect(user.content).not.toContain("Abstract:");
    expect(user.content).toContain("Opening pages:\nPage one text");
  });

  it("caps the PDF text", () => {
    const [, user] = buildSummaryPrompt("Summary", { title: "t", abstract: "a", year: null }, "x".repeat(20000));
    expect(user.content.length).toBeLessThan(13000);
  });
});

describe("formatStamp", () => {
  it("formats like the desktop: 23 Dec 2026, 9:36 pm", () => {
    expect(formatStamp(new Date(2026, 11, 23, 21, 36).toISOString())).toBe("23 Dec 2026, 9:36 pm");
    expect(formatStamp(new Date(2026, 0, 5, 0, 7).toISOString())).toBe("5 Jan 2026, 12:07 am");
  });
});

describe("mdToHtml", () => {
  it("renders headings, lists, paragraphs and inline marks", () => {
    expect(mdToHtml("## Key points\n- **bold** one\n- two\n\nA *para* with `code` <b>.")).toBe(
      "<h2>Key points</h2><ul><li><p><strong>bold</strong> one</p></li><li><p>two</p></li></ul><p>A <em>para</em> with <code>code</code> &lt;b&gt;.</p>",
    );
    expect(mdToHtml("1. first\n2. second")).toBe("<ol><li><p>first</p></li><li><p>second</p></li></ol>");
  });
});
