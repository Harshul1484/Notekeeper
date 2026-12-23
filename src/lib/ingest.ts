import { create } from "zustand";
import { addAttachment, createItem, getFile, putFile, updateItem } from "../db/repo";
import { setItemAuthors, splitName, type AuthorName } from "../db/items";
import { db, type Item } from "../db/schema";
import { dismissToast, toast } from "../store/ui";
import { resolveLink } from "./links";
import { randomPageColor } from "./pageColor";
import { closePdf, firstPagesText, guessMetadata, loadPdf, renderPageToBlob } from "./pdf";
import { useSettings } from "./settings";

export interface Meta {
  title?: string;
  authors?: AuthorName[];
  year?: number;
  date?: string;
  abstract?: string;
  doi?: string;
  link?: string;
  publisher?: string;
  catalogue?: string;
  issue?: string;
  pages?: string;
}

/** Imports in flight per category, so the grid can show skeleton cards. */
export const useImports = create<{ pending: Record<string, number>; bump: (categoryId: string, by: number) => void }>((set) => ({
  pending: {},
  bump: (categoryId, by) => set((s) => ({ pending: { ...s.pending, [categoryId]: Math.max(0, (s.pending[categoryId] ?? 0) + by) } })),
}));

// ---------- metadata sources ----------

const clean = (s: string | null | undefined) => s?.replace(/\s+/g, " ").trim() || undefined;

interface OpenAlexWork {
  title?: string | null;
  authorships?: { raw_author_name?: string | null; author?: { display_name?: string | null } }[];
  publication_year?: number | null;
  publication_date?: string | null;
  doi?: string | null;
  abstract_inverted_index?: Record<string, number[]> | null;
}

/** OpenAlex work (api.openalex.org/works/…) → Meta. arXiv's own API has no CORS headers, so arXiv ids go through here. */
export function openalexToMeta(w: OpenAlexWork): Meta | null {
  const title = clean(w.title);
  if (!title) return null;
  const words: string[] = [];
  for (const [word, positions] of Object.entries(w.abstract_inverted_index ?? {})) for (const p of positions) words[p] = word;
  const doi = w.doi?.replace(/^https?:\/\/doi\.org\//, "");
  return {
    title,
    authors: w.authorships?.map((a) => {
      const raw = (a.raw_author_name ?? "").replace(/\.(?=[A-Za-z])/g, ". "); // "Aidan N.Gomez" → "Aidan N. Gomez"
      if (raw.includes(",")) {
        const [last_name, first_name] = raw.split(",").map((s) => s.trim());
        return { first_name, last_name };
      }
      return splitName(raw || a.author?.display_name || "");
    }),
    year: w.publication_year ?? undefined,
    date: w.publication_date ?? undefined,
    abstract: clean(words.join(" ")),
    // arXiv's DataCite DOIs are not what the desktop stores as the item DOI
    doi: doi && !/^10\.48550\//i.test(doi) ? doi : undefined,
  };
}

interface CrossrefWork {
  title?: string[];
  author?: { given?: string; family?: string }[];
  issued?: { "date-parts"?: number[][] };
  abstract?: string;
  publisher?: string;
  "container-title"?: string[];
  volume?: string;
  page?: string;
  DOI?: string;
  URL?: string;
}

/** `message` of api.crossref.org/works/<doi>. */
export function crossrefToMeta(m: CrossrefWork): Meta {
  const parts = m.issued?.["date-parts"]?.[0];
  return {
    title: clean(m.title?.[0]),
    authors: m.author?.map((a) => ({ first_name: a.given ?? "", last_name: a.family ?? "" })),
    year: parts?.[0],
    date: parts ? parts.map((p, i) => (i ? String(p).padStart(2, "0") : String(p))).join("-") : undefined,
    abstract: clean(m.abstract?.replace(/<[^>]+>/g, "")),
    publisher: clean(m.publisher),
    catalogue: clean(m["container-title"]?.[0]),
    issue: clean(m.volume),
    pages: clean(m.page),
    doi: m.DOI,
    link: m.URL,
  };
}

async function arxivMeta(id: string): Promise<Meta | null> {
  try {
    const r = await fetch(`https://api.openalex.org/works/doi:10.48550/arXiv.${encodeURIComponent(id.replace(/v\d+$/, ""))}?select=title,authorships,publication_year,publication_date,doi,abstract_inverted_index`);
    return r.ok ? openalexToMeta(await r.json()) : null;
  } catch {
    return null;
  }
}

async function crossrefMeta(doi: string): Promise<Meta | null> {
  try {
    const r = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`);
    return r.ok ? crossrefToMeta((await r.json()).message) : null;
  } catch {
    return null;
  }
}

/** Reads the PDF: renders the cover and, when enabled, guesses metadata from the first pages (arXiv id / DOI → their APIs). */
async function identify(blob: Blob, seed: Meta): Promise<{ meta: Meta; cover: Blob | null }> {
  const pdf = await loadPdf(blob);
  try {
    const cover = await renderPageToBlob(pdf, 1, 400).catch(() => null);
    let meta = seed;
    if (useSettings.getState().autoIdentifyItems && !meta.title) {
      const guess = guessMetadata(await firstPagesText(pdf, 2));
      const found = (guess.arxivId && (await arxivMeta(guess.arxivId))) || (guess.doi && (await crossrefMeta(guess.doi))) || null;
      meta = { ...found, title: found?.title ?? guess.title, year: found?.year ?? guess.year, doi: found?.doi ?? guess.doi, ...seed };
    }
    return { meta, cover };
  } finally {
    void closePdf(pdf);
  }
}

const itemPatch = (meta: Meta, fallbackTitle: string): Partial<Item> => ({
  title: meta.title ?? fallbackTitle,
  year: meta.year ?? new Date().getFullYear(),
  date: meta.date ?? null,
  abstract: meta.abstract ?? "We couldn't find a description",
  doi: meta.doi ?? null,
  link: meta.link ?? null,
  publisher: meta.publisher ?? null,
  catalogue: meta.catalogue ?? null,
  issue: meta.issue ?? null,
  pages: meta.pages ?? null,
});

// ---------- imports ----------

async function importPdf(blob: Blob, name: string, categoryId: string, seed: Meta = {}, toastId?: string) {
  const tid = toast({ id: toastId, type: "waiting", sticky: true, title: `Processing ${name}`, text: "Notekeeper AI is parsing & reviewing..." });
  useImports.getState().bump(categoryId, 1);
  try {
    let meta = seed;
    let cover: Blob | null = null;
    try {
      ({ meta, cover } = await identify(blob, seed));
    } catch {
      toast({ type: "failed", title: `Failed to parse ${name}`, text: "A fallback will be used" });
    }
    const item = await createItem(categoryId, { ...itemPatch(meta, name), color: randomPageColor() });
    await addAttachment(item.id, { file_path: await putFile(blob), url: seed.link ?? "", type: "application/pdf", title: name });
    if (cover) await addAttachment(item.id, { file_path: await putFile(cover), type: "image/png", title: "cover" });
    if (meta.authors?.length) await setItemAuthors(item.id, meta.authors);
    toast({ id: tid, type: "success", title: "Added item", text: `${name} as ${item.title}` });
    return item;
  } catch (e) {
    dismissToast(tid);
    toast({ type: "failed", title: "Failed to add file", text: e instanceof Error ? e.message : String(e) });
  } finally {
    useImports.getState().bump(categoryId, -1);
  }
}

/** "Click to select" / drag & drop: each file becomes an item, one after the other. */
export async function addFiles(files: File[], categoryId: string) {
  if (files.length > 1) toast({ type: "waiting", title: `Adding ${files.length} items`, text: "Notekeeper AI is processing" });
  for (const f of files) await importPdf(f, f.name, categoryId);
}

/** "Add link": PDFs are fetched in the browser; anything else is kept as a Webpage item. */
export async function addLink(url: string, categoryId: string) {
  const r = resolveLink(url);
  if (!r) {
    toast({ type: "failed", title: "Invalid URL", text: "Please try another url" });
    return;
  }
  if (r.kind === "pdf") {
    const last = r.archiveUrl.split("/").filter(Boolean).pop() || "document";
    const name = /\.pdf$/i.test(last) ? last : `${last}.pdf`;
    const tid = toast({ type: "waiting", sticky: true, title: `Processing ${name}`, text: "Parsing & reviewing..." });
    const seed: Meta = { ...(r.arxivId ? await arxivMeta(r.arxivId) : null) };
    seed.link ??= r.originalUrl;
    let blob: Blob;
    try {
      const res = await fetch(r.archiveUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      blob = await res.blob();
    } catch (e) {
      // shortcut: most publishers block cross-origin downloads, so keep a link-only item instead of nothing
      dismissToast(tid);
      toast({ type: "failed", title: "Failed to archive PDF from URL", text: `Please try another or download and add file manually (${e instanceof Error ? e.message : e})` });
      const item = await createItem(categoryId, { ...itemPatch(seed, name), color: randomPageColor() });
      await addAttachment(item.id, { url: r.archiveUrl, type: "application/pdf", title: name });
      if (seed.authors?.length) await setItemAuthors(item.id, seed.authors);
      return;
    }
    await importPdf(blob, name, categoryId, seed, tid);
    return;
  }
  const tid = toast({ type: "waiting", sticky: true, title: "Archiving webpage", text: "Downloading and parsing page content..." });
  const host = new URL(r.originalUrl).hostname;
  const meta: Meta = { ...(r.doi ? await crossrefMeta(r.doi) : null), link: r.originalUrl, doi: r.doi };
  const item = await createItem(categoryId, { ...itemPatch(meta, `Webpage: ${host}`), abstract: meta.abstract ?? "No description available", type: "Webpage", color: randomPageColor() });
  await addAttachment(item.id, { url: r.originalUrl, type: "text/html", title: host });
  if (meta.authors?.length) await setItemAuthors(item.id, meta.authors);
  toast({ id: tid, type: "success", title: "Webpage added", text: "The webpage has been successfully archived and added to your collection" });
}

/** Context menu "Regenerate metadata": re-reads the stored PDF and overwrites title, authors, year… */
export async function regenerateMetadata(item: Item) {
  const att = await db.attachments.where("item_id").equals(item.id).filter((a) => a.type === "application/pdf" && !!a.file_path).first();
  const file = att && (await getFile(att.file_path));
  if (!file) {
    toast({ type: "warning", title: "No PDF", text: "This item has no PDF to read metadata from" });
    return;
  }
  const tid = toast({ type: "waiting", sticky: true, title: `Processing ${att.title ?? item.title}`, text: "Notekeeper AI is parsing & reviewing..." });
  try {
    const { meta } = await identify(file.blob, {});
    await updateItem(item.id, itemPatch(meta, item.title));
    if (meta.authors?.length) await setItemAuthors(item.id, meta.authors);
    toast({ id: tid, type: "success", title: "Metadata updated", text: meta.title ?? item.title });
  } catch (e) {
    dismissToast(tid);
    toast({ type: "failed", title: "Failed to regenerate metadata", text: e instanceof Error ? e.message : String(e) });
  }
}
