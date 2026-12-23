import { useLiveQuery } from "dexie-react-hooks";
import { db, type Author, type Category, type Item } from "../../db/schema";

/** Everything a card or row shows besides the item row itself, fetched once per list. */
export interface ItemMeta {
  authors: Record<string, Author[]>;
  annotations: Record<string, number>;
  reading: Set<string>;
  categories: Record<string, Category>;
  lastViewed: Record<string, string>;
}

export function useItemMeta(items: Item[]): ItemMeta | undefined {
  const key = items.map((i) => i.id).join(",");
  return useLiveQuery(async () => {
    const ids = items.map((i) => i.id);
    const [links, reading, recents, cats, counts] = await Promise.all([
      db.items_authors.where("item_id").anyOf(ids).toArray(),
      db.reading_list.toArray(),
      db.recents.where("item_id").anyOf(ids).toArray(),
      db.categories.toArray(),
      Promise.all(ids.map((id) => db.annotations.where("item_id").equals(id).count())),
    ]);
    const rows = await db.authors.bulkGet([...new Set(links.map((l) => l.author_id))]);
    const byId = new Map(rows.filter((a): a is Author => !!a).map((a) => [a.id, a]));
    const authors: Record<string, Author[]> = {};
    // shortcut: items_authors has no order column, so authors sort by their (time-based) id — creation order
    for (const l of [...links].sort((a, b) => a.author_id.localeCompare(b.author_id))) {
      const a = byId.get(l.author_id);
      if (a) (authors[l.item_id] ??= []).push(a);
    }
    const lastViewed: Record<string, string> = {};
    for (const r of recents) if (!lastViewed[r.item_id] || r.viewed_at > lastViewed[r.item_id]) lastViewed[r.item_id] = r.viewed_at;
    return {
      authors,
      annotations: Object.fromEntries(ids.map((id, i) => [id, counts[i]])),
      reading: new Set(reading.map((r) => r.item_id)),
      categories: Object.fromEntries(cats.map((c) => [c.id, c])),
      lastViewed,
    };
  }, [key]);
}
