import { now, uid } from "../lib/util";
import { toast } from "../store/ui";
import { db, type Author, type Category, type Item, type NotekeeperDB } from "./schema";

export interface AuthorName { first_name: string; last_name: string }

/** "Ashish Vaswani" → {first_name: "Ashish", last_name: "Vaswani"}; a single word is a last name. */
export function splitName(name: string): AuthorName {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const last_name = parts.pop() ?? "";
  return { first_name: parts.join(" "), last_name };
}

export const authorsLabel = (as: Pick<Author, "first_name" | "last_name">[]) => as.map((a) => `${a.first_name} ${a.last_name}`.trim()).join(", ");

/** Replaces an item's authors, reusing author rows with the same name. */
export async function setItemAuthors(itemId: string, names: AuthorName[], d: NotekeeperDB = db) {
  await d.transaction("rw", d.authors, d.items_authors, async () => {
    await d.items_authors.where("item_id").equals(itemId).delete();
    for (const n of names) {
      const first = n.first_name.trim();
      const last = n.last_name.trim();
      if (!first && !last) continue;
      let a = await d.authors.filter((x) => x.first_name === first && x.last_name === last).first();
      if (!a) {
        a = { id: uid(), first_name: first, last_name: last, link: null, bio: null };
        await d.authors.add(a);
      }
      await d.items_authors.put({ item_id: itemId, author_id: a.id });
    }
  });
}

export async function itemAuthors(itemId: string, d: NotekeeperDB = db): Promise<Author[]> {
  const links = await d.items_authors.where("item_id").equals(itemId).toArray();
  const as = await d.authors.bulkGet(links.map((l) => l.author_id));
  return as.filter((a): a is Author => !!a);
}

/** Authors of a category's live items with how many of them each wrote; by count, then surname. */
export async function categoryAuthors(categoryId: string, d: NotekeeperDB = db) {
  const items = await d.items.where("category_id").equals(categoryId).filter((i) => !i.deleted_at).primaryKeys();
  const links = await d.items_authors.where("item_id").anyOf(items).toArray();
  const counts = new Map<string, number>();
  for (const l of links) counts.set(l.author_id, (counts.get(l.author_id) ?? 0) + 1);
  const authors = (await d.authors.bulkGet([...counts.keys()])).filter((a): a is Author => !!a);
  return authors
    .map((a) => ({ ...a, item_count: counts.get(a.id) ?? 0 }))
    .sort((a, b) => b.item_count - a.item_count || a.last_name.localeCompare(b.last_name));
}

/** The desktop app's "Mark as unread": forget views, progress and time, so the card shows NEW again. */
export async function markAsUnread(id: string, d: NotekeeperDB = db) {
  await d.recents.where("item_id").equals(id).delete();
  await d.items.update(id, { views: 0, progress: 0, time_spent: 0 });
}

export const moveItem = (id: string, category_id: string, d: NotekeeperDB = db) => d.items.update(id, { category_id });

export async function addToReadingList(itemId: string, d: NotekeeperDB = db) {
  if (await d.reading_list.get(itemId)) return;
  const last = await d.reading_list.orderBy("list_order").last();
  await d.reading_list.add({ item_id: itemId, list_order: (last?.list_order ?? 0) + 1, notes: null, added_at: now(), finished_at: null, deadline_at: null });
  toast({ type: "success", title: "Added", text: "Item added to reading list" });
}

export async function removeFromReadingList(itemId: string, d: NotekeeperDB = db) {
  await d.reading_list.delete(itemId);
  toast({ type: "info", title: "Removed", text: "Item removed from reading list" });
}

/** Re-numbers the queue in the order given (1-based, like the desktop). */
export async function reorderReadingList(ids: string[], d: NotekeeperDB = db) {
  await d.transaction("rw", d.reading_list, async () => {
    for (let i = 0; i < ids.length; i++) await d.reading_list.update(ids[i], { list_order: i + 1 });
  });
}

export const trashedItems = (d: NotekeeperDB = db) => d.items.filter((i) => !!i.deleted_at).reverse().sortBy("deleted_at");

/** All categories flattened parent-first, with their nesting depth, for "Move to category" menus. */
export function flattenCategories(cats: Category[]) {
  const roots = cats.filter((c) => !c.parent_category_id).sort((a, b) => a.position - b.position);
  return roots.flatMap((r) => [
    { cat: r, depth: 0 },
    ...cats.filter((c) => c.parent_category_id === r.id).sort((a, b) => a.position - b.position).map((c) => ({ cat: c, depth: 1 })),
  ]);
}

export const isNew = (item: Item) => item.views === 0;
