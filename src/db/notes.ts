import { htmlToText, now, uid } from "../lib/util";
import { db, type Note } from "./schema";

/** The item's single notes row (`null` when none yet). */
export const noteOf = (itemId: string) => db.notes.where("item_id").equals(itemId).first().then((n) => n ?? null);

/** Upserts the item's note; the row is created on the first keystroke. */
export const saveNote = (itemId: string, content: string) =>
  db.transaction("rw", db.notes, async () => {
    const content_summary = htmlToText(content).slice(0, 300) || null;
    const existing = await noteOf(itemId);
    if (existing) return db.notes.update(existing.id, { content, content_summary, updated_at: now() });
    const n: Note = { id: uid(), item_id: itemId, content, content_summary, created_at: now(), updated_at: now() };
    await db.notes.add(n);
  });
