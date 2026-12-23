/** OpenAlex (https://docs.openalex.org) — the free stand-in for the desktop app's Pro search/feed backend. */
const API = "https://api.openalex.org";
const MAILTO = "notekeeper";

export interface Work {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  date: string | null;
  venue: string | null;
  /** Open-access PDF, when OpenAlex knows one. */
  pdfUrl: string | null;
  doi: string | null;
  url: string;
  abstract: string | null;
}

/** A feed topic: an OpenAlex subfield (picker groups) or any topic found by search. `key` is the works filter. */
export interface Topic {
  key: string;
  name: string;
  group: string | null;
}

/** Rebuilds the abstract text from OpenAlex's `{ word: [positions] }` inverted index. */
export function reconstructAbstract(inv?: Record<string, number[]> | null): string | null {
  if (!inv) return null;
  const slots: [number, string][] = [];
  for (const [word, positions] of Object.entries(inv)) for (const p of positions) slots.push([p, word]);
  const text = slots.sort((a, b) => a[0] - b[0]).map((s) => s[1]).join(" ").trim();
  return text || null;
}

const shortId = (url?: string | null) => (url ? url.replace(/^https?:\/\/(www\.)?openalex\.org\//, "") : "");

async function get<T>(path: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const qs = new URLSearchParams({ ...params, mailto: MAILTO });
  const res = await fetch(`${API}${path}?${qs}`, { signal });
  const body = await res.json().catch(() => null);
  // OpenAlex explains refusals (rate limits, daily budget) in `message`.
  if (!res.ok) throw new Error(body?.message ?? `OpenAlex request failed (${res.status})`);
  return body as T;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function mapWork(raw: any): Work {
  const loc = raw.primary_location ?? {};
  return {
    id: shortId(raw.id),
    title: raw.display_name || raw.title || "Untitled",
    authors: (raw.authorships ?? []).map((a: any) => a.author?.display_name).filter(Boolean),
    year: raw.publication_year ?? null,
    date: raw.publication_date ?? null,
    venue: loc.source?.display_name ?? null,
    pdfUrl: raw.best_oa_location?.pdf_url ?? (raw.open_access?.is_oa ? loc.pdf_url : null) ?? null,
    doi: raw.doi ? raw.doi.replace(/^https?:\/\/doi\.org\//, "") : null,
    url: loc.landing_page_url ?? raw.doi ?? raw.id,
    abstract: reconstructAbstract(raw.abstract_inverted_index),
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */

export async function searchWorks(query: string, signal?: AbortSignal) {
  const j = await get<{ results: unknown[] }>("/works", { search: query, "per-page": "20" }, signal);
  return j.results.map(mapWork);
}

/** Works matching a topic filter, newest first, from the last `days` days (future-dated records excluded). */
export async function latestWorks(filter: string, days = 30, n = 8) {
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const j = await get<{ results: unknown[] }>("/works", {
    filter: `${filter},from_publication_date:${day(Date.now() - days * 86_400_000)},to_publication_date:${day(Date.now())}`,
    sort: "publication_date:desc",
    "per-page": String(n),
  });
  return j.results.map(mapWork);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const subfieldTopic = (r: any): Topic => ({ key: `primary_topic.subfield.id:${shortId(r.id).replace("subfields/", "")}`, name: r.display_name, group: r.field?.display_name ?? null });
const searchedTopic = (r: any): Topic => ({ key: `topics.id:${shortId(r.id)}`, name: r.display_name, group: r.field?.display_name ?? null });
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function searchTopics(query: string, signal?: AbortSignal) {
  const j = await get<{ results: unknown[] }>("/topics", { search: query, "per-page": "16", select: "id,display_name,field" }, signal);
  return j.results.map(searchedTopic);
}

let groupsCache: Promise<{ name: string; topics: Topic[] }[]> | null = null;
/** All 252 OpenAlex subfields grouped under their 26 fields (two requests, cached per session). */
export function topicGroups() {
  groupsCache ??= Promise.all(
    [1, 2].map((page) => get<{ results: unknown[] }>("/subfields", { "per-page": "200", page: String(page), select: "id,display_name,field" })),
  )
    .then((pages) => {
      const groups = new Map<string, Topic[]>();
      for (const t of pages.flatMap((p) => p.results).map(subfieldTopic)) {
        const key = t.group ?? "Other";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(t);
      }
      return [...groups].sort((x, y) => x[0].localeCompare(y[0])).map(([name, topics]) => ({ name, topics }));
    })
    .catch((e) => {
      groupsCache = null;
      throw e;
    });
  return groupsCache;
}

/**
 * Topics are saved by name in settings; the works filter for each name is kept here (and in
 * localStorage) so a reload doesn't spend API budget re-resolving them.
 */
const FILTERS_KEY = "notekeeper.discover.filters";
const filters = new Map<string, string>(Object.entries(JSON.parse(localStorage.getItem(FILTERS_KEY) ?? "{}") as Record<string, string>));
export function rememberTopic(t: Topic, as = t.name) {
  filters.set(as, t.key);
  localStorage.setItem(FILTERS_KEY, JSON.stringify(Object.fromEntries(filters)));
}
export async function filterFor(name: string) {
  const known = filters.get(name);
  if (known) return known;
  const groups = await topicGroups();
  const hit = groups.flatMap((g) => g.topics).find((t) => t.name.toLowerCase() === name.toLowerCase()) ?? (await searchTopics(name))[0];
  if (!hit) throw new Error(`Unknown topic "${name}"`);
  rememberTopic(hit, name);
  return hit.key;
}

/** A stable accent color per topic name (the desktop ships a hand-picked one per category). */
export function topicColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return `hsl(${((h % 360) + 360) % 360} 55% 55%)`;
}
