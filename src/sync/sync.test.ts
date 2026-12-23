import type { SupabaseClient } from "@supabase/supabase-js";
import Dexie from "dexie";
import { Blob as NodeBlob } from "node:buffer";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setItemAuthors } from "../db/items";
import { createCategory, createItem, deleteCategory, deleteItemPermanently, getFile, getUncategorized, putFile, updateItem } from "../db/repo";
import { NotekeeperDB, STORES } from "../db/schema";
import { markRemote } from "./capture";
import { seedFirstRun } from "../lib/starter";
import { mergeDefaultCategories, pull, push, seedOutbox, startSync, type SyncCtx } from "./engine";
import { setFileSource } from "./files";

// pdf.js needs a real canvas for the starter pack's cover; stand in with a stub PNG.
vi.mock("../lib/pdf", () => ({
  loadPdf: async () => ({}),
  renderPageToBlob: async () => new Blob(["png"], { type: "image/png" }),
  closePdf: () => undefined,
}));

type Row = Record<string, any>;
const UID = "u1";

/** In-memory stand-in for the parts of the Supabase client the engine touches. */
function fakeCloud() {
  const tables = new Map<string, Map<string, Row>>();
  const tombstones: Row[] = [];
  const objects = new Map<string, Blob>();
  const calls: string[] = [];
  const tbl = (t: string) => tables.get(t) ?? tables.set(t, new Map()).get(t)!;
  const key = (t: string, r: Row) => (t === "items_authors" ? `${r.item_id}:${r.author_id}` : t === "reading_list" || t === "playlist" ? r.item_id : r.id);
  const select = (t: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    const orders: string[] = [];
    let limit = Infinity;
    const q = {
      gt: (col: string, v: string) => (filters.push((r) => r[col] > v), q),
      order: (col: string) => (orders.push(col), q),
      limit: (n: number) => ((limit = n), q),
      then: (resolve: (v: { data: Row[]; error: null }) => void) => {
        calls.push(`select:${t}`);
        const rows = [...(t === "tombstones" ? tombstones : tbl(t).values())].filter((r) => filters.every((f) => f(r)));
        rows.sort((a, b) => {
          for (const o of orders) if (a[o] !== b[o]) return a[o] < b[o] ? -1 : 1;
          return 0;
        });
        resolve({ data: rows.slice(0, limit).map((r) => ({ ...r })), error: null });
      },
    };
    return q;
  };
  const client = {
    from: (t: string) => ({
      select: () => select(t),
      upsert: async (rows: Row[], { onConflict }: { onConflict: string }) => {
        calls.push(`upsert:${t}:${rows.length}:${onConflict}`);
        for (const r of rows) {
          const old = tbl(t).get(key(t, r));
          // mirrors lww_guard: an older row is ignored
          if (!old || old.updated_at <= r.updated_at) tbl(t).set(key(t, r), { ...r, user_id: UID });
        }
        return { error: null };
      },
    }),
    rpc: async (fn: string, args: Row) => {
      const at = new Date().toISOString();
      if (fn === "delete_rows") {
        calls.push(`rpc:delete_rows:${args.p_table}:${args.p_ids.length}`);
        for (const id of args.p_ids) {
          tbl(args.p_table).delete(id);
          tombstones.push({ table_name: args.p_table, row_id: id, deleted_at: at });
        }
      } else {
        calls.push(`rpc:${fn}:${args.p_item_ids.length}`);
        for (const [k, r] of tbl("items_authors"))
          if (args.p_item_ids.includes(r.item_id)) {
            tbl("items_authors").delete(k);
            tombstones.push({ table_name: "items_authors", row_id: k, deleted_at: at });
          }
      }
      return { error: null };
    },
    storage: {
      from: () => ({
        upload: async (path: string, blob: Blob) => (calls.push(`upload:${path}`), objects.set(path, blob), { error: null }),
        download: async (path: string) => (calls.push(`download:${path}`), { data: objects.get(path) ?? null, error: objects.has(path) ? null : { message: "not found" } }),
        remove: async (paths: string[]) => (calls.push(`remove:${paths.join(",")}`), paths.forEach((p) => objects.delete(p)), { data: [], error: null }),
      }),
    },
    channel: () => {
      const ch = { on: () => ch, subscribe: () => ch, send: async () => "ok" };
      return ch;
    },
    removeChannel: async () => "ok",
  };
  return { client: client as unknown as SupabaseClient, tbl, tombstones, objects, calls };
}

let d: NotekeeperDB;
let cloud: ReturnType<typeof fakeCloud>;
let ctx: SyncCtx;
beforeEach(async () => {
  d = new NotekeeperDB(`test-${Math.random()}`);
  await d.open();
  cloud = fakeCloud();
  ctx = { client: cloud.client, db: d, uid: UID };
});

const outboxOf = (table: string) => d.outbox.where("table").equals(table).toArray();
// fake-indexeddb clones Node blobs but not jsdom's
const blob = (text: string) => new NodeBlob([text], { type: "application/pdf" }) as unknown as Blob;

describe("capture", () => {
  it("stamps updated_at and keeps one outbox row per table+id, latest op winning", async () => {
    const root = await getUncategorized(d);
    const item = await createItem(root.id, { title: "A" }, d);
    const stored = (await d.items.get(item.id))!;
    expect(stored.updated_at).toMatch(/^\d{4}-/);
    expect(await outboxOf("items")).toMatchObject([{ id: item.id, op: "put" }]);

    await updateItem(item.id, { title: "B" }, d);
    const bumped = (await d.items.get(item.id))!;
    expect(bumped.updated_at! > stored.updated_at!).toBe(true);
    expect(await outboxOf("items")).toHaveLength(1);

    await setItemAuthors(item.id, [{ first_name: "Ada", last_name: "Lovelace" }], d);
    const [link] = await d.items_authors.toArray();
    expect(await outboxOf("items_authors")).toMatchObject([{ id: `${item.id}:${link.author_id}`, op: "put" }]);

    await d.items.delete(item.id);
    expect(await outboxOf("items")).toMatchObject([{ id: item.id, op: "delete" }]);
    // clear() goes through deleteRange and still records every key
    await d.authors.clear();
    expect(await outboxOf("authors")).toMatchObject([{ id: link.author_id, op: "delete" }]);
  });

  it("stores remote writes as given, outside the outbox", async () => {
    const root = await getUncategorized(d);
    await d.outbox.clear();
    await d.transaction("rw", d.items, async (tx) => {
      markRemote(tx);
      await d.items.put({ ...(await createItem(root.id, {}, d)), id: "remote", updated_at: "2020-01-01T00:00:00.000Z" });
    });
    expect((await d.items.get("remote"))!.updated_at).toBe("2020-01-01T00:00:00.000Z");
    expect((await outboxOf("items")).map((o) => o.id)).not.toContain("remote");
  });

  it("back-fills updated_at when upgrading a version 1 database, without queueing anything", async () => {
    const name = `test-${Math.random()}`;
    const v1 = new Dexie(name);
    v1.version(1).stores(STORES);
    await v1.table("items").add({ id: "old", title: "Old", category_id: "c" });
    v1.close();
    const v2 = new NotekeeperDB(name);
    await v2.open();
    expect((await v2.items.get("old"))!.updated_at).toMatch(/^\d{4}-/);
    expect(await v2.outbox.count()).toBe(0);
  });
});

describe("push", () => {
  it("upserts in dependency order, in chunks of 500, and clears the outbox", async () => {
    const root = await getUncategorized(d);
    await d.items.bulkAdd(Array.from({ length: 1200 }, (_, i) => ({ ...(EMPTY as Row), id: `i${i}`, category_id: root.id, title: `#${i}`, created_at: "2026-01-01T00:00:00.000Z" })) as any);
    await d.notes.add({ id: "n1", item_id: "i1", content: "", content_summary: null, created_at: "2026-01-01T00:00:00.000Z", updated_at: "" });
    expect(await push(ctx)).toBe(1202);
    expect(cloud.calls).toEqual(["upsert:categories:1:id", "upsert:items:500:id", "upsert:items:500:id", "upsert:items:200:id", "upsert:notes:1:id"]);
    expect(cloud.tbl("items").size).toBe(1200);
    expect(cloud.tbl("items").get("i3")!.user_id).toBe(UID);
    expect(await d.outbox.count()).toBe(0);
  });

  it("deletes through the RPCs, children first, and keeps rows that failed", async () => {
    const root = await getUncategorized(d);
    const item = await createItem(root.id, { title: "Gone" }, d);
    await d.notes.add({ id: "n1", item_id: item.id, content: "", content_summary: null, created_at: "", updated_at: "" });
    await setItemAuthors(item.id, [{ first_name: "A", last_name: "B" }], d);
    await push(ctx);
    cloud.calls.length = 0;
    await deleteItemPermanently(item.id, d);
    await push(ctx);
    // the repo deletes reading_list/playlist keys unconditionally, so those go up too (no-ops on the server)
    expect(cloud.calls).toEqual(["rpc:delete_rows:playlist:1", "rpc:delete_rows:reading_list:1", "rpc:delete_rows:notes:1", "rpc:delete_item_authors:1", "rpc:delete_rows:items:1"]);
    expect(cloud.tbl("items").size).toBe(0);
    expect(cloud.tombstones.map((t) => t.table_name).sort()).toEqual(["items", "items_authors", "notes", "playlist", "reading_list"]);
    expect(await d.outbox.count()).toBe(0);

    const boom = await createItem(root.id, { title: "Boom" }, d);
    cloud.client.from = ((t: string) => ({ upsert: async () => ({ error: t === "items" ? { message: "nope" } : null }) })) as any;
    await expect(push(ctx)).rejects.toMatchObject({ message: "nope" });
    expect((await d.outbox.toArray()).map((o) => o.id)).toEqual([boom.id]);
  });

  it("re-points rows before deleting their parent, and restores author pairs the RPC swept away", async () => {
    const root = await getUncategorized(d);
    const cat = await createCategory({ name: "Temp" }, d);
    const item = await createItem(cat.id, {}, d);
    await setItemAuthors(item.id, [{ first_name: "A", last_name: "1" }], d);
    await push(ctx);
    cloud.calls.length = 0;

    await deleteCategory(cat.id, d);
    await setItemAuthors(item.id, [{ first_name: "B", last_name: "2" }], d);
    await push(ctx);
    expect(cloud.calls.indexOf("upsert:items:1:id")).toBeLessThan(cloud.calls.indexOf("rpc:delete_rows:categories:1"));
    expect(cloud.tbl("items").get(item.id)!.category_id).toBe(root.id);
    // the by-item RPC removed the new pair as well; it is queued again and lands on the next push
    expect(cloud.tbl("items_authors").size).toBe(0);
    expect((await d.outbox.toArray()).map((o) => o.table)).toEqual(["items_authors"]);
    await push(ctx);
    const [pair] = [...cloud.tbl("items_authors").values()];
    expect((await d.authors.get(pair.author_id))!.first_name).toBe("B");
    expect(await d.outbox.count()).toBe(0);
  });

  it("uploads file bytes before the metadata, and removes them on delete", async () => {
    const root = await getUncategorized(d);
    const item = await createItem(root.id, {}, d);
    const id = await putFile(blob("%PDF"), d);
    await push(ctx);
    expect(cloud.calls.filter((c) => c.includes("file") || c.startsWith("upload"))).toEqual([`upload:${UID}/${id}`, "upsert:files:1:id"]);
    expect(cloud.tbl("files").get(id)).not.toHaveProperty("blob");
    expect(cloud.objects.has(`${UID}/${id}`)).toBe(true);
    await d.files.delete(id);
    await deleteItemPermanently(item.id, d);
    await push(ctx);
    expect(cloud.calls).toContain(`remove:${UID}/${id}`);
    expect(cloud.objects.size).toBe(0);
  });

  it("seeds the outbox with every local row on first sign-in", async () => {
    const root = await getUncategorized(d);
    await createItem(root.id, {}, d);
    await d.outbox.clear();
    await seedOutbox(d);
    expect((await d.outbox.toArray()).map((o) => o.table).sort()).toEqual(["categories", "items"]);
  });
});

describe("pull", () => {
  const remote = (t: string, rows: Row[]) => rows.forEach((r) => cloud.tbl(t).set(r.id, { user_id: UID, ...r }));
  const stamp = (i: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, 0, i)).toISOString();

  it("pages with a cursor, converts timestamps, and lets the newer side win", async () => {
    const root = await getUncategorized(d);
    // rows 990..1010 share a stamp across the page boundary
    remote("items", Array.from({ length: 1200 }, (_, i) => ({ ...EMPTY, id: `r${i}`, category_id: root.id, title: `#${i}`, created_at: "2026-01-01T00:00:00+00:00", updated_at: stamp(i < 990 || i > 1010 ? i : 990).replace("Z", "+00:00") })));
    const mine = await createItem(root.id, { title: "mine" }, d);
    remote("items", [{ ...(await d.items.get(mine.id)), title: "older remote", updated_at: "2020-01-01T00:00:00+00:00" }]);
    await pull(ctx);
    expect(await d.items.count()).toBe(1201);
    expect((await d.items.get("r5"))!.created_at).toBe("2026-01-01T00:00:00.000Z");
    expect((await d.items.get(mine.id))!.title).toBe("mine");
    expect(await d.sync_state.get("cursor:items")).toMatchObject({ value: { updated_at: stamp(1199).replace("Z", "+00:00"), id: "r1199" } });
    // page 1 stops before the shared stamp (991 rows), page 2 brings the rest
    expect(cloud.calls.filter((c) => c === "select:items")).toHaveLength(2);

    remote("items", [{ ...cloud.tbl("items").get(mine.id), title: "newer remote", updated_at: "2030-01-01T00:00:00+00:00" }]);
    await pull(ctx);
    expect((await d.items.get(mine.id))!.title).toBe("newer remote");
    // pulled rows are not queued for push
    expect((await d.outbox.toArray()).map((o) => o.id)).toEqual([root.id, mine.id]);
  });

  it("applies tombstones unless the local row was edited later", async () => {
    const root = await getUncategorized(d);
    const gone = await createItem(root.id, { title: "gone" }, d);
    const kept = await createItem(root.id, { title: "kept" }, d);
    cloud.tombstones.push({ table_name: "items", row_id: gone.id, deleted_at: "2030-01-01T00:00:00+00:00" }, { table_name: "items", row_id: kept.id, deleted_at: "2020-01-01T00:00:00+00:00" });
    await pull(ctx);
    expect((await d.items.toArray()).map((i) => i.title)).toEqual(["kept"]);
    expect(await d.sync_state.get("tombstones")).toMatchObject({ value: "2030-01-01T00:00:00+00:00" });
  });
});

describe("files", () => {
  it("fetches a missing file from the cloud once and caches it", async () => {
    cloud.objects.set(`${UID}/F1`, blob("%PDF-1.4"));
    setFileSource(ctx);
    try {
      const f = await getFile("F1", d);
      expect(f?.size).toBe(8);
      expect((await d.files.get("F1"))!.type).toBe("application/pdf");
      await getFile("F1", d);
      expect(cloud.calls.filter((c) => c.startsWith("download"))).toHaveLength(1);
      expect(await outboxOf("files")).toEqual([]);
      expect(await getFile("missing", d)).toBeUndefined();
    } finally {
      setFileSource(null);
    }
  });
});

const EMPTY = {
  year: null, type: "Research Paper", color: null, date: null, link: null, doi: null, isbn: null, abstract: null, ai_summary: null,
  publisher: null, catalogue: null, issue: null, pages: null, keywords: null, series: null, views: 0, deleted_at: null, time_spent: 0, progress: 0, audio_summary: 0,
};

describe("merge", () => {
  it("folds duplicate default categories into the oldest one after the first pull", async () => {
    const mine = await getUncategorized(d);
    const myItem = await createItem(mine.id, { title: "mine" }, d);
    const older = "01OLDER000000000000000000A";
    const at = "2020-01-01T00:00:00+00:00";
    cloud.tbl("categories").set(older, { id: older, user_id: UID, name: "Uncategorized", description: null, color: "#888", count: 0, position: 0, created_at: at, parent_category_id: null, updated_at: at });
    cloud.tbl("items").set("r1", { ...EMPTY, id: "r1", user_id: UID, category_id: older, title: "theirs", created_at: at, updated_at: at });
    await seedOutbox(d);
    await push(ctx);
    await pull(ctx);
    expect(await d.categories.count()).toBe(2);
    await mergeDefaultCategories(d);
    expect((await d.categories.toArray()).map((c) => c.id)).toEqual([older]);
    expect((await d.items.get(myItem.id))!.category_id).toBe(older);
    expect((await d.items.get("r1"))!.category_id).toBe(older);
    // the merge is pushed like any other change: item re-pointed, duplicate deleted with a tombstone
    await push(ctx);
    expect(cloud.tbl("items").get(myItem.id)!.category_id).toBe(older);
    expect(cloud.tbl("categories").has(mine.id)).toBe(false);
    expect(cloud.tombstones.some((x) => x.table_name === "categories" && x.row_id === mine.id)).toBe(true);
  });
});

describe("first sign-in", () => {
  it("pulls before anything goes up, so a new device's untouched starter pack never reaches an account that has one", async () => {
    // Device A seeded Getting started and synced it.
    const a = new NotekeeperDB(`test-${Math.random()}`);
    await a.open();
    const kept = (await seedFirstRun(a))!;
    await seedOutbox(a);
    await push({ client: cloud.client, db: a, uid: UID });
    cloud.calls.length = 0;

    // Device B seeds its own copy, then signs in to the same account.
    await new Promise((r) => setTimeout(r, 5));
    const dropped = (await seedFirstRun(d))!;
    const stop = startSync(UID, cloud.client, d);
    await vi.waitFor(async () => {
      expect(cloud.calls.some((c) => c.startsWith("upsert:"))).toBe(true);
      expect(await d.outbox.count()).toBe(0);
    }, { timeout: 10_000 });
    stop();

    const firstUpsert = cloud.calls.findIndex((c) => c.startsWith("upsert:"));
    expect(cloud.calls.findIndex((c) => c.startsWith("select:"))).toBeLessThan(firstUpsert);
    expect([...cloud.tbl("categories").keys()]).toEqual([kept]);
    expect(await d.categories.toCollection().primaryKeys()).toEqual([kept]);
    expect(cloud.calls.some((c) => c.startsWith("upload:") && c.includes(dropped))).toBe(false);
  }, 15_000);
});
