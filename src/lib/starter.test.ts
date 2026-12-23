import { beforeEach, describe, expect, it, vi } from "vitest";
import { pagesOf } from "../db/notebooks";
import { NotekeeperDB } from "../db/schema";
import { markRemote } from "../sync/capture";
import { makePdf } from "./minipdf";
import { applyTemplate, dropDuplicateStarter, seedFirstRun, TEMPLATES } from "./starter";

// pdf.js needs a real canvas for the cover; stand in with a stub PNG.
vi.mock("./pdf", () => ({
  loadPdf: async () => ({}),
  renderPageToBlob: async () => new Blob(["png"], { type: "image/png" }),
  closePdf: () => undefined,
}));

let d: NotekeeperDB;
beforeEach(async () => {
  d = new NotekeeperDB(`test-${Math.random()}`);
  await d.open();
});

describe("applyTemplate", () => {
  it("builds the tour: category, notebook pages in order, canvas cards, welcome item with PDF and cover", async () => {
    const cat = await applyTemplate("getting-started", d);
    expect(cat.name).toBe("Getting started");
    expect(cat.color).toBe("#62cf30");
    const [nb] = await d.notebooks.where("category_id").equals(cat.id).toArray();
    expect(nb.title).toBe("How Notekeeper works");
    expect((await pagesOf(nb.id, d)).map((p) => p.title)).toEqual(["Library", "Reader & annotations", "Notebooks & canvas", "AI and sync"]);
    const [canvas] = await d.canvases.where("category_id").equals(cat.id).toArray();
    expect(canvas.name).toBe("Ideas board");
    const nodes = await d.canvas_nodes.where("canvas_id").equals(canvas.id).toArray();
    expect(nodes.map((n) => n.type).sort()).toEqual(["item", "note", "note", "note", "note"]);
    const [item] = await d.items.where("category_id").equals(cat.id).toArray();
    expect(item.title).toBe("Welcome to Notekeeper");
    expect(nodes.find((n) => n.type === "item")!.content.itemId).toBe(item.id);
    expect(await d.reading_list.get(item.id)).toBeTruthy();
    const atts = await d.attachments.where("item_id").equals(item.id).toArray();
    expect(atts.map((a) => a.type).sort()).toEqual(["application/pdf", "image/png"]);
    const stored = (await d.files.get(atts.find((a) => a.type === "application/pdf")!.file_path))!;
    expect(stored.type).toBe("application/pdf");
    // The stored blob survives IndexedDB only in a browser; check the generated document itself.
    const pdf = makePdf(TEMPLATES[0].item!.pdf);
    expect(stored.size).toBe(pdf.size);
    expect(await pdf.text()).toMatch(/^%PDF-1\.4[\s\S]*\/Count 4/);
    expect(pdf.size).toBeLessThan(6 * 1024);
  });

  it("applied twice makes two categories and one file per attachment, never duplicates", async () => {
    await applyTemplate("getting-started", d);
    await applyTemplate("getting-started", d);
    expect(await d.categories.filter((c) => c.name === "Getting started").count()).toBe(2);
    expect(await d.items.count()).toBe(2);
    expect(await d.files.count()).toBe(await d.attachments.filter((a) => !!a.file_path).count());
  });

  it("builds every other template without an item", async () => {
    for (const t of TEMPLATES.filter((t) => !t.item)) {
      const cat = await applyTemplate(t.id, d);
      const [nb] = await d.notebooks.where("category_id").equals(cat.id).toArray();
      expect((await pagesOf(nb.id, d)).map((p) => p.title)).toEqual(t.pages.map((p) => p[0]));
      const [canvas] = await d.canvases.where("category_id").equals(cat.id).toArray();
      expect(await d.canvas_nodes.where("canvas_id").equals(canvas.id).count()).toBe(t.notes.length);
    }
    expect(await d.items.count()).toBe(0);
  });
});

describe("seedFirstRun", () => {
  it("seeds only an empty library", async () => {
    const id = await seedFirstRun(d);
    expect(id).toBeTruthy();
    expect(await seedFirstRun(d)).toBeNull();
    expect(await d.categories.filter((c) => c.name === "Getting started").count()).toBe(1);
    const e = new NotekeeperDB(`test-${Math.random()}`);
    await e.open();
    await e.canvases.add({ id: "c", name: "x", description: null, category_id: "k", created_at: "", updated_at: "" });
    expect(await seedFirstRun(e)).toBeNull();
    expect(await e.categories.filter((c) => c.name === "Getting started").count()).toBe(0);
  });
});

describe("dropDuplicateStarter", () => {
  /** Another device's Getting started, as a pull would bring it in: older than this device's own copy. */
  const pulledOlderCopy = async () => {
    const other = await applyTemplate("getting-started", d);
    await d.categories.update(other.id, { created_at: "2026-01-01T00:00:00.000Z" });
    return other.id;
  };
  const gettingStarted = () => d.categories.filter((c) => c.name === "Getting started").primaryKeys();
  beforeEach(() => localStorage.clear());

  it("removes this device's untouched copy, with its paper, notebook and canvas, when an older one exists", async () => {
    const own = (await seedFirstRun(d))!;
    const other = await pulledOlderCopy();
    expect(await dropDuplicateStarter(d)).toBe(true);
    expect(await gettingStarted()).toEqual([other]);
    expect([await d.items.count(), await d.notebooks.count(), await d.canvases.count(), await d.reading_list.count()]).toEqual([1, 1, 1, 1]);
    expect(await d.categories.get(own)).toBeUndefined();
    // Removals go out like any other change.
    expect(await d.outbox.where("[table+id]").equals(["categories", own]).first()).toMatchObject({ op: "delete" });
    expect(await dropDuplicateStarter(d)).toBe(false);
  });

  it("keeps a copy that has been worked in, and stops checking", async () => {
    const own = (await seedFirstRun(d))!;
    const [nb] = await d.notebooks.where("category_id").equals(own).toArray();
    const [page] = await pagesOf(nb.id, d);
    await d.pages.update(page.id, { content: "<p>My notes</p>" });
    await pulledOlderCopy();
    expect(await dropDuplicateStarter(d)).toBe(false);
    expect((await gettingStarted()).length).toBe(2);
    expect(localStorage.getItem("notekeeper.starter")).toBeNull();
  });

  it("keeps this device's copy when it is the older one, or when it is the only one", async () => {
    const own = (await seedFirstRun(d))!;
    expect(await dropDuplicateStarter(d)).toBe(false);
    // Backdate without stamping, so the copy still counts as untouched.
    await d.transaction("rw", d.categories, (tx) => {
      markRemote(tx);
      return d.categories.update(own, { created_at: "2025-01-01T00:00:00.000Z" });
    });
    await pulledOlderCopy();
    expect(await dropDuplicateStarter(d)).toBe(false);
    expect((await gettingStarted()).length).toBe(2);
    expect(localStorage.getItem("notekeeper.starter")).toContain(own);
  });
});
