import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { createItem, getUncategorized } from "./repo";
import { NotekeeperDB } from "./schema";
import { addToReadingList, categoryAuthors, itemAuthors, markAsUnread, reorderReadingList, setItemAuthors, splitName } from "./items";

let d: NotekeeperDB;
beforeEach(async () => {
  d = new NotekeeperDB(`test-${Math.random()}`);
  await d.open();
});

describe("items helpers", () => {
  it("splits names and shares author rows between items", async () => {
    expect(splitName("Aidan N. Gomez")).toEqual({ first_name: "Aidan N.", last_name: "Gomez" });
    expect(splitName("Plato")).toEqual({ first_name: "", last_name: "Plato" });
    const cat = await getUncategorized(d);
    const a = await createItem(cat.id, { title: "A" }, d);
    const b = await createItem(cat.id, { title: "B" }, d);
    await setItemAuthors(a.id, [splitName("Noam Shazeer"), splitName("Ashish Vaswani")], d);
    await setItemAuthors(b.id, [splitName("Ashish Vaswani")], d);
    expect(await d.authors.count()).toBe(2);
    expect((await itemAuthors(a.id, d)).map((x) => x.last_name)).toEqual(["Shazeer", "Vaswani"]);
    const chips = await categoryAuthors(cat.id, d);
    expect(chips.map((c) => [c.last_name, c.item_count])).toEqual([["Vaswani", 2], ["Shazeer", 1]]);
  });

  it("orders the reading list and resets reads", async () => {
    const cat = await getUncategorized(d);
    const a = await createItem(cat.id, { views: 3, progress: 0.5 }, d);
    const b = await createItem(cat.id, {}, d);
    await addToReadingList(a.id, d);
    await addToReadingList(b.id, d);
    expect((await d.reading_list.get(b.id))!.list_order).toBe(2);
    await reorderReadingList([b.id, a.id], d);
    expect((await d.reading_list.get(b.id))!.list_order).toBe(1);
    await markAsUnread(a.id, d);
    expect(await d.items.get(a.id)).toMatchObject({ views: 0, progress: 0, time_spent: 0 });
  });
});
