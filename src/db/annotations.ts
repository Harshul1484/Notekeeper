import { now, uid } from "../lib/util";
import { db, type Annotation, type Comment } from "./schema";

export const HIGHLIGHT_COLORS = [
  { name: "Yellow", value: "#f2c94c" },
  { name: "Green", value: "#57c785" },
  { name: "Blue", value: "#4c8dff" },
  { name: "Pink", value: "#ff6b9a" },
  { name: "Purple", value: "#9b6dff" },
] as const;

export async function createAnnotation(a: Omit<Annotation, "id" | "created_at" | "updated_at" | "comment"> & { comment?: string | null }) {
  const row: Annotation = { id: uid(), comment: null, created_at: now(), updated_at: now(), ...a };
  await db.annotations.add(row);
  return row;
}

export const updateAnnotation = (id: string, patch: Partial<Annotation>) => db.annotations.update(id, { ...patch, updated_at: now() });

export async function deleteAnnotation(id: string) {
  await db.transaction("rw", db.annotations, db.comments, async () => {
    await db.comments.where("annotation_id").equals(id).delete();
    await db.annotations.delete(id);
  });
}

/** Annotations of an item in reading order (page, then top of first rect). */
export const annotationsOf = (itemId: string) =>
  db.annotations
    .where("item_id")
    .equals(itemId)
    .toArray()
    .then((rows) => rows.sort((a, b) => a.position.page - b.position.page || (a.position.bounding?.y ?? 0) - (b.position.bounding?.y ?? 0)));

export async function addComment(annotationId: string, text: string, opts: { is_ai?: boolean; prompt?: string | null; parent_id?: string | null } = {}) {
  const c: Comment = { id: uid(), annotation_id: annotationId, is_ai: !!opts.is_ai, prompt: opts.prompt ?? null, parent_id: opts.parent_id ?? null, content: { text }, created_at: now(), updated_at: now() };
  await db.comments.add(c);
  return c;
}

export const updateComment = (id: string, text: string) => db.comments.update(id, { content: { text }, updated_at: now() });
export const deleteComment = (id: string) => db.comments.delete(id);
