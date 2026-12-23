import { now, randomColor, uid } from "../lib/util";
import { fetchFile } from "../sync/files";
import { db, UNCATEGORIZED_NAME, uncategorized, type Category, type Item, type NotekeeperDB } from "./schema";

// ---------- categories ----------

export const sortByPosition = <T extends { position: number }>(xs: T[]) => [...xs].sort((a, b) => a.position - b.position);

export async function getUncategorized(d: NotekeeperDB = db) {
  const cat = await d.categories.filter((c) => c.name === UNCATEGORIZED_NAME && !c.parent_category_id).first();
  if (cat) return cat;
  const fresh = uncategorized();
  await d.categories.add(fresh);
  return fresh;
}

/** Where an item goes when none was picked: Uncategorized if it exists, else the first category; Uncategorized is created only in an empty library. */
export async function defaultCategory(d: NotekeeperDB = db) {
  const roots = sortByPosition(await d.categories.filter((c) => !c.parent_category_id).toArray());
  return roots.find((c) => c.name === UNCATEGORIZED_NAME) ?? roots[0] ?? getUncategorized(d);
}

export async function createCategory(patch: Partial<Category> = {}, d: NotekeeperDB = db) {
  const siblings = await d.categories.where("parent_category_id").equals(patch.parent_category_id ?? "").toArray();
  const roots = patch.parent_category_id ? siblings : await d.categories.filter((c) => !c.parent_category_id).toArray();
  const cat: Category = {
    id: uid(),
    name: "New category",
    description: null,
    color: randomColor(),
    count: 0,
    position: roots.length ? Math.max(...roots.map((c) => c.position)) + 1 : 0,
    created_at: now(),
    parent_category_id: null,
    ...patch,
  };
  await d.categories.add(cat);
  return cat;
}

export const updateCategory = (id: string, patch: Partial<Category>, d: NotekeeperDB = db) => d.categories.update(id, patch);

/** Deletes a category; its items move to Uncategorized, its children become roots. */
export async function deleteCategory(id: string, d: NotekeeperDB = db) {
  await d.transaction("rw", d.categories, d.items, d.notebooks, d.canvases, d.threads, async () => {
    const fallback = await getUncategorized(d);
    if (fallback.id === id) return;
    await d.items.where("category_id").equals(id).modify({ category_id: fallback.id });
    await d.notebooks.where("category_id").equals(id).modify({ category_id: fallback.id });
    await d.canvases.where("category_id").equals(id).modify({ category_id: fallback.id });
    await d.threads.where("category_id").equals(id).delete();
    await d.categories.where("parent_category_id").equals(id).modify({ parent_category_id: null });
    await d.categories.delete(id);
  });
}

/** Re-numbers `ids` (siblings under `parentId`) in the order given. */
export async function reorderCategories(ids: string[], parentId: string | null, d: NotekeeperDB = db) {
  await d.transaction("rw", d.categories, async () => {
    for (let i = 0; i < ids.length; i++) await d.categories.update(ids[i], { position: i, parent_category_id: parentId });
  });
}

/** Nests (or with null, un-nests) a category; nesting is one level deep. */
export async function nestCategory(id: string, parentId: string | null, d: NotekeeperDB = db) {
  if (id === parentId) return;
  const parent = parentId ? await d.categories.get(parentId) : null;
  if (parentId && (!parent || parent.parent_category_id)) return;
  const children = await d.categories.where("parent_category_id").equals(id).count();
  if (parentId && children > 0) return;
  const siblings = parentId
    ? await d.categories.where("parent_category_id").equals(parentId).toArray()
    : await d.categories.filter((c) => !c.parent_category_id).toArray();
  const position = siblings.length ? Math.max(...siblings.map((c) => c.position)) + 1 : 0;
  await d.categories.update(id, { parent_category_id: parentId, position });
}

// ---------- items ----------

export const EMPTY_ITEM: Omit<Item, "id" | "category_id" | "created_at"> = {
  year: null, type: "Research Paper", color: null, title: "Untitled", date: null, link: null, doi: null, isbn: null,
  abstract: null, ai_summary: null, publisher: null, catalogue: null, issue: null, pages: null, keywords: null, series: null,
  views: 0, deleted_at: null, time_spent: 0, progress: 0, audio_summary: 0,
};

export async function createItem(categoryId: string, patch: Partial<Item> = {}, d: NotekeeperDB = db) {
  const item: Item = { ...EMPTY_ITEM, id: uid(), category_id: categoryId, created_at: now(), ...patch };
  await d.items.add(item);
  return item;
}

export const updateItem = (id: string, patch: Partial<Item>, d: NotekeeperDB = db) => d.items.update(id, patch);

export const trashItem = (id: string, d: NotekeeperDB = db) => d.items.update(id, { deleted_at: now() });
export const restoreItem = (id: string, d: NotekeeperDB = db) => d.items.update(id, { deleted_at: null });

/** Removes an item and everything hanging off it. */
export async function deleteItemPermanently(id: string, d: NotekeeperDB = db) {
  await d.transaction("rw", d.tables, async () => {
      const atts = await d.attachments.where("item_id").equals(id).toArray();
      await d.files.bulkDelete(atts.map((a) => a.file_path).filter(Boolean));
      await d.attachments.bulkDelete(atts.map((a) => a.id));
      const anns = await d.annotations.where("item_id").equals(id).primaryKeys();
      for (const a of anns) await d.comments.where("annotation_id").equals(a).delete();
      await d.annotations.bulkDelete(anns);
      await d.notes.where("item_id").equals(id).delete();
      await d.reading_list.delete(id);
      await d.playlist.delete(id);
      await d.recents.where("item_id").equals(id).delete();
      await d.items_authors.where("item_id").equals(id).delete();
      await d.page_items.where("item_id").equals(id).delete();
      const threads = await d.threads.where("item_id").equals(id).primaryKeys();
      for (const t of threads) await d.messages.where("thread_id").equals(t).delete();
      await d.threads.bulkDelete(threads);
      const nodes = await d.canvas_nodes.filter((n) => n.type === "item" && n.content.itemId === id).toArray();
      for (const n of nodes) {
        await d.canvas_edges.filter((e) => e.from_node === n.id || e.to_node === n.id).delete();
        await d.canvas_nodes.delete(n.id);
      }
      await d.items.delete(id);
  });
}

export const liveItems = (categoryId: string, d: NotekeeperDB = db) =>
  d.items.where("category_id").equals(categoryId).filter((i) => !i.deleted_at).reverse().sortBy("created_at");

export const trashedItems = (d: NotekeeperDB = db) => d.items.filter((i) => !!i.deleted_at).reverse().sortBy("deleted_at");

// ---------- files & attachments ----------

export async function putFile(blob: Blob, d: NotekeeperDB = db) {
  const id = uid();
  await d.files.add({ id, blob, type: blob.type, size: blob.size });
  return id;
}

/** A stored file; one not on this device yet is fetched from the cloud (when signed in) and cached. */
export async function getFile(id: string, d: NotekeeperDB = db) {
  const f = await d.files.get(id);
  return f?.blob ? f : fetchFile(id, d);
}

export async function addAttachment(itemId: string, a: { file_path?: string; url?: string; type: string; title?: string | null }, d: NotekeeperDB = db) {
  const att = { id: uid(), item_id: itemId, file_path: a.file_path ?? "", url: a.url ?? "", type: a.type, title: a.title ?? null, created_at: now(), updated_at: now() };
  await d.attachments.add(att);
  return att;
}

// ---------- recents ----------

export async function touchRecent(itemId: string, d: NotekeeperDB = db) {
  // One row per item, even when two mounts race (StrictMode, side panel + reader).
  await d.transaction("rw", d.recents, d.items, async () => {
    const existing = await d.recents.where("item_id").equals(itemId).toArray();
    if (existing.length) {
      await d.recents.update(existing[0].id, { viewed_at: now() });
      if (existing.length > 1) await d.recents.bulkDelete(existing.slice(1).map((r) => r.id));
    } else await d.recents.add({ id: uid(), item_id: itemId, position: 0, viewed_at: now() });
    await d.items.where("id").equals(itemId).modify((i) => { i.views += 1; });
  });
}

// ---------- reading list ----------

export async function toggleReadingList(itemId: string, d: NotekeeperDB = db) {
  const entry = await d.reading_list.get(itemId);
  if (entry) {
    await d.reading_list.delete(itemId);
    return false;
  }
  const n = await d.reading_list.count();
  await d.reading_list.add({ item_id: itemId, list_order: n, notes: null, added_at: now(), finished_at: null, deadline_at: null });
  return true;
}
