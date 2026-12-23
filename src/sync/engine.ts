import { liveQuery } from "dexie";
import { create } from "zustand";
import { db as appDb, UNCATEGORIZED_NAME, type NotekeeperDB, type StoredFile } from "../db/schema";
import { dropDuplicateStarter } from "../lib/starter";
import { markRemote, outboxId, stamp, SYNC_TABLES, type OutboxRow, type SyncTable } from "./capture";
import { removeFiles, setFileSource, uploadFile, type SyncCtx } from "./files";
import { supabase } from "./supabase";

export type { SyncCtx } from "./files";

type Row = Record<string, any>;
interface Cursor { updated_at: string; id: string }

const PAGE = 1000;
const CHUNK = 500;
const CONFLICT: Partial<Record<SyncTable, string>> = { items_authors: "item_id,author_id", reading_list: "item_id", playlist: "item_id" };
const conflict = (t: SyncTable) => CONFLICT[t] ?? "id";
/** Dexie primary key from an outbox / tombstone id. */
const keyOf = (t: SyncTable, id: string) => (t === "items_authors" ? id.split(":") : id);
const rowKey = (t: SyncTable, r: Row) => (t === "items_authors" ? [r.item_id, r.author_id] : r[conflict(t)]);
const time = (s?: string) => (s ? Date.parse(s) : 0);
const chunks = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const table = (d: NotekeeperDB, t: SyncTable) => d.table(t);
const ok = <T extends { error: unknown }>(res: T) => {
  if (res.error) throw res.error;
  return res;
};

// PostgREST formats timestamps as `2026-01-01T00:00:00+00:00`; the app sorts and compares the ISO `Z` form.
const TS = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/;
function localize({ user_id: _u, ...r }: Row): Row {
  for (const k in r) if (typeof r[k] === "string" && TS.test(r[k])) r[k] = new Date(r[k]).toISOString();
  return r;
}

/** Storage refused the object (too big, type not allowed): retrying can't help. */
const refused = (e: unknown) => [400, 413, 415].includes(Number((e as { status?: number; statusCode?: string })?.status ?? (e as { statusCode?: string })?.statusCode));

/** Queues every local row for push (first sign-in on a device). */
export async function seedOutbox(d: NotekeeperDB) {
  const at = stamp();
  for (const t of SYNC_TABLES) {
    const keys = await table(d, t).toCollection().primaryKeys();
    for (const part of chunks(keys, 5000)) await d.outbox.bulkPut(part.map((k) => ({ table: t, id: outboxId(k), op: "put" as const, at })));
  }
}

/**
 * Sends the outbox: upserts in dependency order, then deletes (children before parents). Upserts go first so a
 * row moved out of a parent is re-pointed before the parent's delete cascades on the server. Returns rows sent.
 */
export async function push(ctx: SyncCtx) {
  const { client, db } = ctx;
  const all = await db.outbox.toArray();
  const of = (t: SyncTable, op: OutboxRow["op"]) => all.filter((o) => o.table === t && o.op === op);
  let failure: unknown;
  let sent = 0;
  // Outbox rows re-captured while we were pushing keep their newer op.
  const ack = (rows: OutboxRow[]) =>
    db.transaction("rw", db.outbox, async () => {
      const cur = await db.outbox.bulkGet(rows.map((o) => [o.table, o.id]));
      await db.outbox.bulkDelete(rows.filter((o, i) => cur[i]?.at === o.at).map((o) => [o.table, o.id]));
    });
  const step = async (rows: OutboxRow[], fn: () => Promise<void>) => {
    try {
      await fn();
      await ack(rows);
      sent += rows.length;
    } catch (e) {
      failure ??= e;
    }
  };

  for (const t of SYNC_TABLES) {
    for (const part of chunks(of(t, "put"), t === "files" ? 4 : CHUNK)) {
      // Rows deleted since the outbox was read are skipped; their delete op follows.
      let values: Row[] = (await table(db, t).bulkGet(part.map((o) => keyOf(t, o.id)))).filter(Boolean);
      let rows = part;
      if (t === "categories") values.sort((a, b) => Number(!!a.parent_category_id) - Number(!!b.parent_category_id));
      if (t === "files") {
        const failed = new Set<string>();
        const skipped = new Set<string>();
        await Promise.all(
          values.map(async (f) => {
            try {
              if (f.blob) await uploadFile(ctx, f as StoredFile);
            } catch (e) {
              if (refused(e)) {
                console.warn(`File ${f.id} stays on this device: cloud storage refused it`, e);
                skipped.add(f.id);
              } else {
                failed.add(f.id);
                failure ??= e;
              }
            }
          }),
        );
        values = values.filter((f) => !failed.has(f.id) && !skipped.has(f.id)).map(({ blob: _b, ...meta }) => meta);
        rows = part.filter((o) => !failed.has(o.id));
      }
      if (rows.length)
        await step(rows, async () => {
          if (values.length) ok(await client.from(t).upsert(values, { onConflict: conflict(t) }));
        });
    }
  }

  for (const t of [...SYNC_TABLES].reverse()) {
    const rows = of(t, "delete");
    if (!rows.length) continue;
    const ids = rows.map((o) => o.id);
    await step(rows, async () => {
      if (t === "items_authors") {
        // The RPC clears every pair of those items; the ones still kept here are re-queued with a fresh stamp,
        // so the next push restores them and they outlive the tombstones on other devices.
        const itemIds = [...new Set(ids.map((id) => id.split(":")[0]))];
        for (const part of chunks(itemIds, 100)) ok(await client.rpc("delete_item_authors", { p_item_ids: part }));
        const kept = await db.items_authors.where("item_id").anyOf(itemIds).toArray();
        if (kept.length) await db.items_authors.bulkPut(kept);
      } else {
        for (const part of chunks(ids, CHUNK)) ok(await client.rpc("delete_rows", { p_table: t, p_ids: part }));
        if (t === "files") await removeFiles(ctx, ids);
      }
    });
  }

  if (failure) throw failure;
  if (sent) await db.sync_state.put({ key: "lastPushAt", value: stamp() });
  return sent;
}

/** A full page may end inside a run of equal stamps; leaving that run for the next page skips nothing. */
function trim(rows: Row[], col: string) {
  if (rows.length < PAGE) return rows;
  const cut = rows.findIndex((r) => r[col] === rows[rows.length - 1][col]);
  return cut > 0 ? rows.slice(0, cut) : rows;
}

/** Brings down rows changed since each table's cursor (last write wins), then applies tombstones. */
export async function pull(ctx: SyncCtx) {
  const { client, db } = ctx;
  const state = (key: string) => db.sync_state.get(key).then((s) => s?.value);

  for (const t of SYNC_TABLES) {
    // File bytes come on demand from Storage (files.ts); metadata-only rows would break backups and the reader.
    if (t === "files") continue;
    const tbl = table(db, t);
    for (;;) {
      const cursor = (await state(`cursor:${t}`)) as Cursor | undefined;
      let q = client.from(t).select("*").order("updated_at").order(conflict(t).split(",")[0]).limit(PAGE);
      if (cursor) q = q.gt("updated_at", cursor.updated_at);
      const data = ok(await q).data as Row[];
      const rows = trim(data, "updated_at");
      if (!rows.length) break;
      await db.transaction("rw", [tbl, db.sync_state], async (tx) => {
        markRemote(tx);
        const local: (Row | undefined)[] = await tbl.bulkGet(rows.map((r) => rowKey(t, r)));
        // A tie is our own write coming back.
        const wins = rows.filter((r, i) => time(r.updated_at) > time(local[i]?.updated_at)).map(localize);
        if (wins.length) await tbl.bulkPut(wins);
        const last = rows[rows.length - 1];
        await db.sync_state.put({ key: `cursor:${t}`, value: { updated_at: last.updated_at, id: outboxId(rowKey(t, last)) } });
      });
      if (data.length < PAGE) break;
    }
  }

  for (;;) {
    const cursor = (await state("tombstones")) as string | undefined;
    let q = client.from("tombstones").select("*").order("deleted_at").order("row_id").limit(PAGE);
    if (cursor) q = q.gt("deleted_at", cursor);
    const data = ok(await q).data as Row[];
    const rows = trim(data, "deleted_at");
    if (!rows.length) break;
    await db.transaction("rw", [...SYNC_TABLES.map((t) => table(db, t)), db.sync_state], async (tx) => {
      markRemote(tx);
      for (const t of SYNC_TABLES) {
        const dead = rows.filter((r) => r.table_name === t);
        if (!dead.length) continue;
        const tbl = table(db, t);
        const local: (Row | undefined)[] = await tbl.bulkGet(dead.map((r) => keyOf(t, r.row_id)));
        // A row edited here after it was deleted elsewhere survives, and the next push restores it.
        await tbl.bulkDelete(dead.filter((r, i) => local[i] && time(local[i].updated_at) <= time(r.deleted_at)).map((r) => keyOf(t, r.row_id)));
      }
      await db.sync_state.put({ key: "tombstones", value: rows[rows.length - 1].deleted_at });
    });
    if (data.length < PAGE) break;
  }

  await db.sync_state.put({ key: "lastPullAt", value: stamp() });
}

// ---------- the running engine ----------

export interface SyncStatus {
  state: "off" | "idle" | "syncing" | "offline" | "error";
  pending: number;
  lastSyncedAt: string | null;
}

export const useSyncStatus = create<SyncStatus>()(() => ({ state: "off", pending: 0, lastSyncedAt: null }));

let active: { push: () => void; pull: () => void } | null = null;
export const syncNow = () => {
  active?.push();
  active?.pull();
};

/** One run at a time; a call during a run queues exactly one more. */
function serial(fn: () => Promise<void>) {
  let running: Promise<void> | null = null;
  let again = false;
  const run = (): Promise<void> =>
    (running ??= fn().finally(() => {
      running = null;
      if (again) {
        again = false;
        void run();
      }
    }));
  return () => {
    if (running) again = true;
    return run();
  };
}

const deviceId = () => {
  let id = localStorage.getItem("notekeeper.device");
  if (!id) localStorage.setItem("notekeeper.device", (id = crypto.randomUUID()));
  return id;
};

/**
 * Every device seeds its own default category, so after the first pull an account can hold several.
 * Keep the oldest, move everything from the others into it and drop them — as ordinary local writes,
 * so the merge syncs like any other change.
 */
export async function mergeDefaultCategories(d: NotekeeperDB) {
  const roots = (await d.categories.filter((c) => c.name === UNCATEGORIZED_NAME && !c.parent_category_id).toArray()).sort(
    (a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id),
  );
  if (roots.length < 2) return;
  const keep = roots[0].id;
  await d.transaction("rw", [d.categories, d.items, d.notebooks, d.canvases, d.threads], async () => {
    for (const c of roots.slice(1)) {
      await d.items.where("category_id").equals(c.id).modify({ category_id: keep });
      await d.notebooks.where("category_id").equals(c.id).modify({ category_id: keep });
      await d.canvases.where("category_id").equals(c.id).modify({ category_id: keep });
      await d.threads.where("category_id").equals(c.id).modify({ category_id: keep });
      await d.categories.where("parent_category_id").equals(c.id).modify({ parent_category_id: keep });
      await d.categories.delete(c.id);
    }
  });
}

/** Runs push/pull for a signed-in user until the returned stop function is called. */
export function startSync(uid: string, client = supabase!, d = appDb) {
  const ctx: SyncCtx = { client, db: d, uid };
  const device = deviceId();
  const set = useSyncStatus.setState;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let busy = 0;
  let error = false;
  let backoff = 1000;
  const refresh = () => set({ state: !navigator.onLine ? "offline" : busy ? "syncing" : error ? "error" : "idle" });
  const debounce = (fn: () => void, ms: number) => {
    let t: ReturnType<typeof setTimeout> | undefined;
    return () => {
      clearTimeout(t);
      timers.add((t = setTimeout(fn, ms)));
    };
  };
  const guarded = (fn: () => Promise<void>, retry: () => void) =>
    serial(async () => {
      if (!navigator.onLine) return refresh();
      busy++;
      refresh();
      try {
        await fn();
        error = false;
        backoff = 1000;
        set({ lastSyncedAt: new Date().toISOString() });
      } catch (e) {
        console.warn("Sync failed", e);
        error = true;
        timers.add(setTimeout(retry, backoff));
        backoff = Math.min(backoff * 2, 60_000);
      } finally {
        busy--;
        refresh();
      }
    });

  // Nothing goes up until the first pull has run: on a new device that is what spots a starter pack the account already has.
  let firstPullDone!: () => void;
  const firstPull = new Promise<void>((r) => (firstPullDone = r));
  const channel = client.channel(`user:${uid}`, { config: { private: true } });
  const doPush = guarded(async () => {
    await firstPull;
    if (await push(ctx)) void channel.send({ type: "broadcast", event: "changed", payload: { type: "changed", device } }).catch(() => undefined);
  }, () => void doPush());
  const doPull = guarded(async () => {
    await pull(ctx);
    // Run after every pull, not just the first: another device can sign in at any time.
    await mergeDefaultCategories(d);
    await dropDuplicateStarter(d);
  }, () => void doPull());
  const schedulePush = debounce(() => void doPush(), 1000);
  const schedulePull = debounce(() => void doPull(), 2000);
  const wake = () => {
    if (document.visibilityState !== "visible") return;
    void doPush();
    void doPull();
  };

  channel.on("broadcast", { event: "changed" }, (msg) => { if (msg.payload?.device !== device) schedulePull(); }).subscribe();
  const outbox = liveQuery(() => d.outbox.count()).subscribe({
    next: (n) => {
      set({ pending: n });
      if (n) schedulePush();
    },
  });
  addEventListener("online", wake);
  document.addEventListener("visibilitychange", wake);
  const interval = setInterval(() => void doPull(), 60_000);
  setFileSource(ctx);
  active = { push: () => void doPush(), pull: () => void doPull() };
  refresh();

  void (async () => {
    // First sign-in on this device (or another account): everything remote comes down, then everything local goes up.
    // Pulling first lets this device drop its own untouched starter pack if the account already has one.
    const owner = (await d.sync_state.get("user"))?.value;
    if (owner !== uid) {
      await d.sync_state.clear();
      await d.sync_state.put({ key: "user", value: uid });
      await doPull();
      await seedOutbox(d);
    } else set({ lastSyncedAt: ((await d.sync_state.get("lastPullAt"))?.value as string | undefined) ?? null });
    firstPullDone();
    await doPush();
    await doPull();
  })();

  return () => {
    outbox.unsubscribe();
    clearInterval(interval);
    timers.forEach(clearTimeout);
    removeEventListener("online", wake);
    document.removeEventListener("visibilitychange", wake);
    void client.removeChannel(channel);
    setFileSource(null);
    active = null;
    set({ state: "off", pending: 0 });
  };
}
