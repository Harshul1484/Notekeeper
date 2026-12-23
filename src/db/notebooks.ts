import { now, uid } from "../lib/util";
import { db, type Notebook, type Page, type NotekeeperDB } from "./schema";

/** Display title of a page: pages are numbered by position, an empty title shows as "Untitled Page N". */
export const pageTitle = (page: Pick<Page, "title">, index: number) => page.title.trim() || `Untitled Page ${index + 1}`;

export const notebooksIn = (categoryId: string, d: NotekeeperDB = db) =>
  d.notebooks.where("category_id").equals(categoryId).reverse().sortBy("created_at");

export const pagesOf = (notebookId: string, d: NotekeeperDB = db) => d.pages.where("notebook_id").equals(notebookId).sortBy("created_at");

/** A notebook starts with one page called "First Page", like the desktop. */
export async function createNotebook(categoryId: string, d: NotekeeperDB = db) {
  const notebook: Notebook = { id: uid(), title: "New notebook", description: null, category_id: categoryId, created_at: now(), updated_at: now() };
  await d.transaction("rw", d.notebooks, d.pages, async () => {
    await d.notebooks.add(notebook);
    await d.pages.add({ id: uid(), notebook_id: notebook.id, title: "First Page", content: "", created_at: now(), updated_at: now() });
  });
  return notebook;
}

export const updateNotebook = (id: string, patch: Partial<Notebook>, d: NotekeeperDB = db) => d.notebooks.update(id, { ...patch, updated_at: now() });

export async function addPage(notebookId: string, d: NotekeeperDB = db) {
  const page: Page = { id: uid(), notebook_id: notebookId, title: "", content: "", created_at: now(), updated_at: now() };
  await d.pages.add(page);
  await d.notebooks.update(notebookId, { updated_at: now() });
  return page;
}

export const updatePage = (id: string, patch: Partial<Page>, d: NotekeeperDB = db) => d.pages.update(id, { ...patch, updated_at: now() });

/** Removes a page with its sources and AI threads. */
export async function deletePage(id: string, d: NotekeeperDB = db) {
  await d.transaction("rw", d.pages, d.page_items, d.page_threads, d.threads, d.messages, async () => {
    await d.page_items.where("page_id").equals(id).delete();
    await d.page_threads.where("page_id").equals(id).delete();
    const threads = await d.threads.where("page_id").equals(id).primaryKeys();
    for (const t of threads) await d.messages.where("thread_id").equals(t).delete();
    await d.threads.bulkDelete(threads);
    await d.pages.delete(id);
  });
}

export const sourcesOf = (pageId: string, d: NotekeeperDB = db) => d.page_items.where("page_id").equals(pageId).toArray();

export async function addSource(pageId: string, itemId: string, d: NotekeeperDB = db) {
  const dup = await d.page_items.where("page_id").equals(pageId).filter((p) => p.item_id === itemId).first();
  if (!dup) await d.page_items.add({ id: uid(), page_id: pageId, item_id: itemId });
}

export const removeSource = (id: string, d: NotekeeperDB = db) => d.page_items.delete(id);
