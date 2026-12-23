import { describe, expect, it } from "vitest";
import { resolveLink } from "./links";

describe("resolveLink", () => {
  it("turns arXiv abs and pdf pages into the PDF url with the id", () => {
    expect(resolveLink("https://arxiv.org/abs/1706.03762")).toEqual({ kind: "pdf", archiveUrl: "https://arxiv.org/pdf/1706.03762", originalUrl: "https://arxiv.org/abs/1706.03762", arxivId: "1706.03762" });
    expect(resolveLink("https://arxiv.org/pdf/1304.0445v1")?.archiveUrl).toBe("https://arxiv.org/pdf/1304.0445v1");
    expect(resolveLink("https://arxiv.org/pdf/1304.0445.pdf")).toMatchObject({ kind: "pdf", archiveUrl: "https://arxiv.org/pdf/1304.0445", arxivId: "1304.0445" });
  });
  it("handles bioRxiv, PMC and plain pdf links", () => {
    expect(resolveLink("https://www.biorxiv.org/content/10.1101/2020.01.01.123456v2")?.archiveUrl).toBe("https://www.biorxiv.org/content/10.1101/2020.01.01.123456v2.full.pdf");
    expect(resolveLink("https://www.ncbi.nlm.nih.gov/pmc/articles/PMC123456/")?.archiveUrl).toBe("https://www.ncbi.nlm.nih.gov/pmc/articles/PMC123456/pdf/");
    expect(resolveLink("https://example.org/paper.PDF")).toMatchObject({ kind: "pdf", archiveUrl: "https://example.org/paper.PDF" });
  });
  it("keeps other urls as webpages, picking up a DOI from doi.org", () => {
    expect(resolveLink("https://doi.org/10.1038/s41586-020-2649-2")).toMatchObject({ kind: "webpage", doi: "10.1038/s41586-020-2649-2" });
    expect(resolveLink("https://en.wikipedia.org/wiki/Transformer")).toMatchObject({ kind: "webpage", doi: undefined });
    expect(resolveLink("not a url")).toBeNull();
  });
});
