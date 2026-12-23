import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./schema";
import { addToListenQueue, clearPlayed, markPlayed, reorderListenQueue, unplayedQueue } from "./playlist";

beforeEach(async () => {
  await db.playlist.clear();
  await db.items.clear();
});

describe("listen queue", () => {
  it("appends in order, is idempotent, and flags the item", async () => {
    await db.items.bulkAdd([{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }] as never);
    expect(await addToListenQueue("a")).toBe(true);
    expect(await addToListenQueue("b")).toBe(true);
    expect(await addToListenQueue("a")).toBe(false);
    expect((await db.playlist.orderBy("queue_order").toArray()).map((p) => [p.item_id, p.queue_order])).toEqual([["a", 0], ["b", 1]]);
    expect((await db.items.get("a"))!.audio_summary).toBe(1);
    // after a removal the next entry still lands at the end
    await db.playlist.delete("b");
    await addToListenQueue("c");
    expect((await db.playlist.get("c"))!.queue_order).toBe(1);
  });

  it("reorders, splits played from up-next, and clears played", async () => {
    await addToListenQueue("a");
    await addToListenQueue("b");
    await addToListenQueue("c");
    await reorderListenQueue(["c", "a", "b"]);
    expect((await unplayedQueue()).map((p) => p.item_id)).toEqual(["c", "a", "b"]);
    await markPlayed("a");
    expect((await unplayedQueue()).map((p) => p.item_id)).toEqual(["c", "b"]);
    expect((await db.playlist.get("a"))!.played_at).toBeTruthy();
    await clearPlayed();
    expect(await db.playlist.count()).toBe(2);
  });
});
