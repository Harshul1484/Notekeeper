import { describe, expect, it } from "vitest";
import { mapWork, reconstructAbstract } from "./openalex";

describe("openalex", () => {
  it("rebuilds an abstract from the inverted index", () => {
    expect(reconstructAbstract({ learning: [1], deep: [0], works: [2], "—": [3], mostly: [4] })).toBe("deep learning works — mostly");
    expect(reconstructAbstract(null)).toBeNull();
    expect(reconstructAbstract({})).toBeNull();
  });

  it("maps a raw work to the row shape", () => {
    const w = mapWork({
      id: "https://openalex.org/W1",
      display_name: "A paper",
      publication_year: 2026,
      publication_date: "2026-12-01",
      doi: "https://doi.org/10.1/abc",
      authorships: [{ author: { display_name: "Ada Lovelace" } }, { author: null }],
      primary_location: { landing_page_url: "https://x.org/p", source: { display_name: "Nature" } },
      best_oa_location: { pdf_url: "https://x.org/p.pdf" },
      abstract_inverted_index: { Hello: [0], world: [1] },
    });
    expect(w).toMatchObject({ id: "W1", title: "A paper", year: 2026, doi: "10.1/abc", authors: ["Ada Lovelace"], venue: "Nature", pdfUrl: "https://x.org/p.pdf", url: "https://x.org/p", abstract: "Hello world" });
  });
});
