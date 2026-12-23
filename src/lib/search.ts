import { db, type Category, type Item, type NotekeeperDB } from "../db/schema";
import { htmlToText } from "./util";

export interface SearchResult {
  item: Item;
  category: Category | null;
  /** Set when the query only matched an annotation or a note of the item. */
  via?: "annotation" | "note";
}

/** Case-insensitive match: every whitespace-separated token must appear in the text. */
export function matches(query: string, text: string): boolean {
  const hay = text.toLowerCase();
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((t) => hay.includes(t));
}

/**
 * Items whose title, authors, abstract, keywords or DOI match, then items whose
 * annotations or notes match. Title hits sort first, like the desktop's fuzzy search.
 */
export async function searchLibrary(query: string, d: NotekeeperDB = db, limit = 50): Promise<SearchResult[]> {
  if (!query.trim()) return [];
  const [items, categories, authors, links, annotations, notes] = await Promise.all([
    d.items.filter((i) => !i.deleted_at).toArray(),
    d.categories.toArray(),
    d.authors.toArray(),
    d.items_authors.toArray(),
    d.annotations.toArray(),
    d.notes.toArray(),
  ]);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const authorById = new Map(authors.map((a) => [a.id, `${a.first_name} ${a.last_name}`]));
  const authorsOf = new Map<string, string[]>();
  for (const l of links) authorsOf.set(l.item_id, [...(authorsOf.get(l.item_id) ?? []), authorById.get(l.author_id) ?? ""]);
  const annotationText = new Map<string, string>();
  for (const a of annotations) annotationText.set(a.item_id, `${annotationText.get(a.item_id) ?? ""} ${a.content.text ?? ""} ${a.comment ?? ""}`);
  const noteText = new Map<string, string>();
  for (const n of notes) noteText.set(n.item_id, `${noteText.get(n.item_id) ?? ""} ${htmlToText(n.content)}`);

  const scored: (SearchResult & { score: number })[] = [];
  for (const item of items) {
    const category = catById.get(item.category_id) ?? null;
    if (matches(query, `${item.title} ${item.year ?? ""} ${item.type}`)) scored.push({ item, category, score: 0 });
    else if (matches(query, [authorsOf.get(item.id)?.join(" "), item.abstract, item.keywords, item.doi].join(" ")))
      scored.push({ item, category, score: 1 });
    else if (matches(query, annotationText.get(item.id) ?? "")) scored.push({ item, category, via: "annotation", score: 2 });
    else if (matches(query, noteText.get(item.id) ?? "")) scored.push({ item, category, via: "note", score: 2 });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.item.title.localeCompare(b.item.title))
    .slice(0, limit)
    .map(({ score: _s, ...r }) => r);
}
