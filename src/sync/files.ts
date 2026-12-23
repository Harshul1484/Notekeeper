import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotekeeperDB, StoredFile } from "../db/schema";
import { markRemote } from "./capture";

export interface SyncCtx { client: SupabaseClient; db: NotekeeperDB; uid: string }

const BUCKET = "files";
const path = (ctx: SyncCtx, id: string) => `${ctx.uid}/${id}`;

export async function uploadFile(ctx: SyncCtx, f: StoredFile) {
  const { error } = await ctx.client.storage.from(BUCKET).upload(path(ctx, f.id), f.blob, { upsert: true, contentType: f.type });
  if (error) throw error;
}

/** Best effort: the rows are already gone, an orphaned object only costs storage. */
export const removeFiles = (ctx: SyncCtx, ids: string[]) =>
  ctx.client.storage.from(BUCKET).remove(ids.map((id) => path(ctx, id))).catch(() => undefined);

/** Fetches a file's bytes from the cloud and caches them locally; undefined when there are none. */
export async function downloadFile(ctx: SyncCtx, id: string): Promise<StoredFile | undefined> {
  const { data } = await ctx.client.storage.from(BUCKET).download(path(ctx, id));
  if (!data) return undefined;
  const existing = await ctx.db.files.get(id);
  const row: StoredFile = { ...existing, id, blob: data, type: data.type || existing?.type || "application/octet-stream", size: data.size };
  await ctx.db.transaction("rw", ctx.db.files, (tx) => {
    markRemote(tx);
    return ctx.db.files.put(row);
  });
  return row;
}

let source: SyncCtx | null = null;
/** Set by the sync engine while signed in. */
export const setFileSource = (ctx: SyncCtx | null) => { source = ctx; };

/** The fallback behind `getFile`: nothing unless signed in and the file is in the cloud. */
export const fetchFile = (id: string, d: NotekeeperDB) =>
  source && source.db === d ? downloadFile(source, id).catch(() => undefined) : Promise.resolve(undefined);
