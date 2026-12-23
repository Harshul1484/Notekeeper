import { beforeEach, describe, expect, it } from "vitest";
import { NotekeeperDB } from "./schema";
import { addPage, addSource, createNotebook, deletePage, pagesOf, pageTitle } from "./notebooks";

let d: NotekeeperDB;
beforeEach(async () => {
  d = new NotekeeperDB(`test-${Math.random()}`);
  await d.open();
});

describe("notebook pages", () => {
  it("starts with First Page and numbers untitled pages by position", async () => {
    const nb = await createNotebook("cat", d);
    expect(nb.title).toBe("New notebook");
    await addPage(nb.id, d);
    await addPage(nb.id, d);
    const pages = await pagesOf(nb.id, d);
    expect(pages.map(pageTitle)).toEqual(["First Page", "Untitled Page 2", "Untitled Page 3"]);
    // Deleting the middle page renumbers the last one.
    await deletePage(pages[1].id, d);
    expect((await pagesOf(nb.id, d)).map(pageTitle)).toEqual(["First Page", "Untitled Page 2"]);
  });

  it("deletes a page's sources with it and ignores duplicate sources", async () => {
    const nb = await createNotebook("cat", d);
    const [page] = await pagesOf(nb.id, d);
    await addSource(page.id, "item1", d);
    await addSource(page.id, "item1", d);
    expect(await d.page_items.count()).toBe(1);
    await deletePage(page.id, d);
    expect(await d.page_items.count()).toBe(0);
    expect(await d.pages.count()).toBe(0);
  });
});
