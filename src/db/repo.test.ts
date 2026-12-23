import { beforeEach, describe, expect, it } from "vitest";
import { NotekeeperDB } from "./schema";
import { createCategory, createItem, defaultCategory, deleteCategory, deleteItemPermanently, getUncategorized, nestCategory, reorderCategories, restoreItem, trashItem } from "./repo";

let d: NotekeeperDB;
beforeEach(async () => {
  d = new NotekeeperDB(`test-${Math.random()}`);
  await d.open();
});

describe("categories", () => {
  it("starts without Uncategorized and only creates it when there is nowhere else to put an item", async () => {
    expect(await d.categories.count()).toBe(0);
    const first = await createCategory({ name: "Getting started" }, d);
    await createCategory({ name: "Later" }, d);
    expect((await defaultCategory(d)).id).toBe(first.id);
    const root = await getUncategorized(d);
    expect((await defaultCategory(d)).id).toBe(root.id);
    expect((await defaultCategory(new NotekeeperDB(`test-${Math.random()}`))).name).toBe("Uncategorized");
  });

  it("seeds Uncategorized and nests one level deep", async () => {
    const root = await getUncategorized(d);
    expect(root.name).toBe("Uncategorized");
    const a = await createCategory({ name: "A" }, d);
    const b = await createCategory({ name: "B" }, d);
    await nestCategory(b.id, a.id, d);
    expect((await d.categories.get(b.id))!.parent_category_id).toBe(a.id);
    // a parent can't be nested, and nothing nests under a child
    const c = await createCategory({ name: "C" }, d);
    await nestCategory(a.id, c.id, d);
    await nestCategory(c.id, b.id, d);
    expect((await d.categories.get(a.id))!.parent_category_id).toBeNull();
    expect((await d.categories.get(c.id))!.parent_category_id).toBeNull();
  });

  it("reorders siblings and moves items on delete", async () => {
    const root = await getUncategorized(d);
    const a = await createCategory({ name: "A" }, d);
    const b = await createCategory({ name: "B" }, d);
    await reorderCategories([b.id, a.id, root.id], null, d);
    expect((await d.categories.get(b.id))!.position).toBe(0);
    const item = await createItem(a.id, { title: "Paper" }, d);
    await deleteCategory(a.id, d);
    expect((await d.items.get(item.id))!.category_id).toBe(root.id);
  });
});

describe("items", () => {
  it("trashes, restores and cascades a permanent delete", async () => {
    const root = await getUncategorized(d);
    const item = await createItem(root.id, { title: "Paper" }, d);
    await trashItem(item.id, d);
    expect((await d.items.get(item.id))!.deleted_at).not.toBeNull();
    await restoreItem(item.id, d);
    expect((await d.items.get(item.id))!.deleted_at).toBeNull();
    await d.notes.add({ id: "n1", item_id: item.id, content: "", content_summary: null, created_at: "", updated_at: "" });
    await d.annotations.add({ id: "a1", item_id: item.id, type: "highlight", comment: null, content: { text: "x" }, position: { page: 1, rects: [], bounding: { x: 0, y: 0, w: 0, h: 0 } }, color: "#fff", created_at: "", updated_at: "" });
    await d.comments.add({ id: "c1", annotation_id: "a1", is_ai: false, parent_id: null, prompt: null, content: { text: "hi" }, created_at: "", updated_at: "" });
    await deleteItemPermanently(item.id, d);
    expect(await d.items.count()).toBe(0);
    expect(await d.notes.count()).toBe(0);
    expect(await d.annotations.count()).toBe(0);
    expect(await d.comments.count()).toBe(0);
  });
});
