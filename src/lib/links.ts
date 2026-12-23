/** Where an "Add link" URL leads: a PDF we can fetch, or a webpage to keep as a link. */
export interface ResolvedLink {
  kind: "pdf" | "webpage";
  archiveUrl: string;
  originalUrl: string;
  arxivId?: string;
  doi?: string;
}

const DOI = /(10\.\d{4,9}\/[^\s?#]+)/;

/** Same rules as the desktop app: arXiv abs/pdf, bioRxiv, PMC and bare .pdf links become PDFs; anything else is a webpage. */
export function resolveLink(input: string): ResolvedLink | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  const path = u.pathname;
  const s = u.toString();
  if (host.endsWith("arxiv.org")) {
    // The canonical PDF url has no ".pdf": the redirect from the suffixed form carries no CORS header.
    const m = path.match(/^\/(?:abs|pdf)\/(.+?)(?:\.pdf)?\/?$/i);
    if (m?.[1]) return { kind: "pdf", archiveUrl: `https://arxiv.org/pdf/${m[1]}`, originalUrl: s, arxivId: m[1] };
  }
  if (path.toLowerCase().endsWith(".pdf")) return { kind: "pdf", archiveUrl: s, originalUrl: s };
  if (host.endsWith("biorxiv.org") && path.includes("/content/")) {
    const id = path.split("/content/")[1]?.replace(/\.full\.pdf$/i, "");
    if (id) return { kind: "pdf", archiveUrl: `https://www.biorxiv.org/content/${id}.full.pdf`, originalUrl: s };
  }
  if (host.endsWith("ncbi.nlm.nih.gov") && path.includes("/pmc/articles/")) {
    const id = path.split("/pmc/articles/")[1]?.split("/")[0];
    if (id) return { kind: "pdf", archiveUrl: `https://www.ncbi.nlm.nih.gov/pmc/articles/${id}/pdf/`, originalUrl: s };
  }
  const doi = host.endsWith("doi.org") || path.includes("/doi/") ? decodeURIComponent(path).match(DOI)?.[1] : undefined;
  return { kind: "webpage", archiveUrl: s, originalUrl: s, doi };
}
