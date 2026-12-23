import { describe, expect, it } from "vitest";
import { crossrefToMeta, openalexToMeta } from "./ingest";

describe("metadata mapping", () => {
  it("maps an OpenAlex work (arXiv lookups), rebuilding the abstract and skipping the arXiv DOI", () => {
    expect(
      openalexToMeta({
        title: '"Winter is coming"',
        authorships: [{ raw_author_name: "Kostov, Veselin" }, { raw_author_name: "", author: { display_name: "Aidan N. Gomez" } }],
        publication_year: 2013,
        publication_date: "2013-04-01",
        doi: "https://doi.org/10.48550/arxiv.1304.0445",
        abstract_inverted_index: { Those: [0], that: [1], do: [2], not: [3], sow: [4] },
      }),
    ).toEqual({
      title: '"Winter is coming"',
      authors: [
        { first_name: "Veselin", last_name: "Kostov" },
        { first_name: "Aidan N.", last_name: "Gomez" },
      ],
      year: 2013,
      date: "2013-04-01",
      abstract: "Those that do not sow",
      doi: undefined,
    });
    expect(openalexToMeta({ title: null })).toBeNull();
    expect(openalexToMeta({ title: "X", doi: "https://doi.org/10.1038/nature14539" })?.doi).toBe("10.1038/nature14539");
  });

  it("maps a Crossref work", () => {
    expect(
      crossrefToMeta({
        title: ["Deep learning"],
        author: [{ given: "Yann", family: "LeCun" }],
        issued: { "date-parts": [[2015, 5, 27]] },
        abstract: "<jats:p>Deep learning allows…</jats:p>",
        publisher: "Springer",
        "container-title": ["Nature"],
        volume: "521",
        page: "436-444",
        DOI: "10.1038/nature14539",
        URL: "https://doi.org/10.1038/nature14539",
      }),
    ).toEqual({
      title: "Deep learning",
      authors: [{ first_name: "Yann", last_name: "LeCun" }],
      year: 2015,
      date: "2015-05-27",
      abstract: "Deep learning allows…",
      publisher: "Springer",
      catalogue: "Nature",
      issue: "521",
      pages: "436-444",
      doi: "10.1038/nature14539",
      link: "https://doi.org/10.1038/nature14539",
    });
  });
});
