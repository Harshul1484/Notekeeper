import { beforeEach, describe, expect, it } from "vitest";
import { NotekeeperDB } from "../db/schema";
import { createItem, getUncategorized } from "../db/repo";
import { matches, searchLibrary } from "./search";
import { now, uid } from "./util";

let d: NotekeeperDB;
beforeEach(async () => {
  d = new NotekeeperDB(`test-${Math.random()}`);
  await d.open();
});

describe("matches", () => {
  it("needs every token, ignoring case", () => {
    expect(matches("winter COMING", 'A "Winter is coming" paper')).toBe(true);
    expect(matches("winter summer", "Winter is coming")).toBe(false);
    expect(matches("   ", "anything")).toBe(false);
  });
});

describe("searchLibrary", () => {
  it("matches items by fields, annotations and notes, title hits first", async () => {
    const cat = await getUncategorized(d);
    const a = await createItem(cat.id, { title: "Attention is all you need", doi: "10.1/abc", year: 2017 }, d);
    const b = await createItem(cat.id, { title: "Winter is coming", abstract: "about attention spans" }, d);
    const c = await createItem(cat.id, { title: "Unrelated" }, d);
    const gone = await createItem(cat.id, { title: "Attention deleted", deleted_at: now() }, d);
    await d.annotations.add({
      id: uid(),
      type: "highlight",
      comment: null,
      content: { text: "pay attention here" },
      position: { page: 1, rects: [], bounding: { x: 0, y: 0, w: 0, h: 0 } },
      item_id: c.id,
      color: "#0f0",
      created_at: now(),
      updated_at: now(),
    });
    const noted = await createItem(cat.id, { title: "Noted" }, d);
    await d.notes.add({
      id: uid(),
      item_id: noted.id,
      content: "<p>Attention in <b>notes</b></p>",
      content_summary: null,
      created_at: now(),
      updated_at: now(),
    });

    const res = await searchLibrary("attention", d);
    expect(res.map((r) => r.item.id)).toEqual([a.id, b.id, noted.id, c.id]);
    expect(res.map((r) => r.via)).toEqual([undefined, undefined, "note", "annotation"]);
    expect(res[0].category?.name).toBe("Uncategorized");
    expect(res.find((r) => r.item.id === gone.id)).toBeUndefined();
    expect((await searchLibrary("10.1/abc", d)).map((r) => r.item.id)).toEqual([a.id]);
    expect(await searchLibrary("", d)).toEqual([]);
  });
});
