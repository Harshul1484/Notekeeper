import { now } from "../lib/util";
import { db } from "./schema";
import { toast } from "../store/ui";

/** Adds an item to the Listen queue (idempotent) and flags it as having an audio summary. */
export async function addToListenQueue(itemId: string) {
  if (await db.playlist.get(itemId)) return false;
  const last = await db.playlist.orderBy("queue_order").last();
  await db.playlist.add({ item_id: itemId, queue_order: last ? last.queue_order + 1 : 0, play_progress: 0, added_at: now(), played_at: null });
  await db.items.update(itemId, { audio_summary: 1 });
  toast({ type: "success", title: "Added", text: "Item added to listen queue" });
  return true;
}

export async function removeFromListenQueue(itemId: string) {
  await db.playlist.delete(itemId);
  toast({ type: "info", title: "Removed", text: "Item removed from listen queue" });
}

/** Queue entries not yet played, in queue order. */
export const unplayedQueue = () => db.playlist.orderBy("queue_order").filter((p) => !p.played_at).toArray();

/** `progress` is the fraction (0–1) of the summary heard so far. */
export const setPlayProgress = (itemId: string, progress: number) => db.playlist.update(itemId, { play_progress: progress });

export const markPlayed = (itemId: string) => db.playlist.update(itemId, { played_at: now(), play_progress: 0 });

export const clearPlayed = () => db.playlist.filter((p) => !!p.played_at).delete();

/** Re-numbers queue entries in the order given. */
export const reorderListenQueue = (ids: string[]) =>
  db.transaction("rw", db.playlist, async () => {
    for (let i = 0; i < ids.length; i++) await db.playlist.update(ids[i], { queue_order: i });
  });
