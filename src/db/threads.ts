import { now, uid } from "../lib/util";
import { db, type Message, type Thread } from "./schema";

/** Where a thread hangs: exactly one of these ids. */
export type ThreadScope = { item_id: string } | { category_id: string } | { page_id: string };

export const threadsIn = (scope: ThreadScope) => {
  if ("item_id" in scope) return db.threads.where("item_id").equals(scope.item_id);
  if ("page_id" in scope) return db.threads.where("page_id").equals(scope.page_id);
  return db.threads.where("category_id").equals(scope.category_id);
};

export async function createThread(scope: ThreadScope) {
  const t: Thread = { id: uid(), title: null, category_id: null, item_id: null, page_id: null, created_at: now(), updated_at: now(), ...scope };
  await db.threads.add(t);
  if ("page_id" in scope) await db.page_threads.add({ id: uid(), page_id: scope.page_id, thread_id: t.id });
  return t;
}

export async function deleteThread(id: string) {
  await db.transaction("rw", db.threads, db.messages, db.page_threads, async () => {
    await db.messages.where("thread_id").equals(id).delete();
    await db.page_threads.where("thread_id").equals(id).delete();
    await db.threads.delete(id);
  });
}

export async function addMessage(threadId: string, content: string, isAI: boolean) {
  const m: Message = { id: uid(), thread_id: threadId, is_ai: isAI, content, created_at: now() };
  await db.messages.add(m);
  await db.threads.update(threadId, { updated_at: now() });
  return m;
}

export const updateMessage = (id: string, content: string) => db.messages.update(id, { content });
