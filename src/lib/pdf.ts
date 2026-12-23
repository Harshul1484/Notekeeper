import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type PDFDocument = pdfjs.PDFDocumentProxy;
export type PDFPage = pdfjs.PDFPageProxy;

/** Opens a PDF from a blob, bytes or URL. Callers `destroy()` the document when done. */
export async function loadPdf(src: Blob | ArrayBuffer | string): Promise<PDFDocument> {
  const data = src instanceof Blob ? await src.arrayBuffer() : src;
  const task = typeof data === "string" ? pdfjs.getDocument({ url: data }) : pdfjs.getDocument({ data: new Uint8Array(data) });
  return task.promise;
}

/** Renders a page to a PNG blob `width` CSS pixels wide (cover thumbnails). */
export async function renderPageToBlob(doc: PDFDocument, pageNumber = 1, width = 400): Promise<Blob> {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / base.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"));
}

/** Text of one page, with line breaks where the layout breaks lines. */
export async function pageText(doc: PDFDocument, pageNumber: number): Promise<string> {
  const page = await doc.getPage(pageNumber);
  const content = await page.getTextContent();
  let out = "";
  let lastY: number | null = null;
  for (const it of content.items) {
    if (!("str" in it)) continue;
    const y = it.transform[5];
    if (lastY !== null && Math.abs(y - lastY) > 2) out += "\n";
    out += it.str + (it.hasEOL ? "\n" : " ");
    lastY = y;
  }
  return out.replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
}

/** Text of the first `n` pages, joined. */
export async function firstPagesText(doc: PDFDocument, n = 2) {
  const pages = Math.min(n, doc.numPages);
  const parts: string[] = [];
  for (let p = 1; p <= pages; p++) parts.push(await pageText(doc, p));
  return parts.join("\n");
}

export interface GuessedMetadata {
  title?: string;
  doi?: string;
  arxivId?: string;
  year?: number;
}

const DOI_RE = /\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)/;
const ARXIV_RE = /arXiv:\s?(\d{4}\.\d{4,5}(?:v\d+)?)/i;
const YEAR_RE = /\b(19[5-9]\d|20[0-4]\d)\b/;

/** Best-effort metadata from a PDF's opening text: title = first substantial line, plus DOI / arXiv id / year. */
export function guessMetadata(text: string): GuessedMetadata {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const title = lines.find((l) => l.length >= 12 && l.length <= 200 && !/^(arxiv|doi|abstract|preprint|journal|vol\.?|©|copyright|www\.|http)/i.test(l) && /[a-z]/.test(l));
  const doi = text.match(DOI_RE)?.[1]?.replace(/[.,;)]+$/, "");
  const arxivId = text.match(ARXIV_RE)?.[1];
  const year = text.match(YEAR_RE)?.[1];
  return { title, doi, arxivId, year: year ? Number(year) : undefined };
}

/** Frees a document's worker resources (pdf.js 6 puts `destroy()` on the loading task). */
export const closePdf = (doc: PDFDocument) => doc.loadingTask.destroy();
