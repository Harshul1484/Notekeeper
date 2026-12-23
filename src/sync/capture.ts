import type { DBCore, DBCoreMutateRequest, DBCoreTable, DBCoreTransaction, Middleware } from "dexie";

/** Synced tables in push order: parents before children. */
export const SYNC_TABLES = [
  "categories", "items", "authors", "items_authors", "files", "attachments", "annotations", "comments", "notes",
  "notebooks", "pages", "threads", "messages", "page_items", "page_threads", "canvases", "canvas_nodes", "canvas_edges",
  "reading_list", "playlist", "recents",
] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];
const SYNCED = new Set<string>(SYNC_TABLES);

export interface OutboxRow { table: SyncTable; id: string; op: "put" | "delete"; at: string }

/** Outbox ids are the primary key as text; items_authors pairs are `item:author`, like the server's tombstones. */
export const outboxId = (key: unknown) => (Array.isArray(key) ? key.join(":") : String(key));

type Tx = DBCoreTransaction & { remote?: boolean };
/** Writes in a marked transaction (pull, upgrade) are stored as given: no stamp, no outbox entry. */
export const markRemote = (tx: { idbtrans: IDBTransaction }) => { (tx.idbtrans as Tx).remote = true; };

// Strictly increasing per row so a bulk write pages cleanly on pull.
// shortcut: a 10k-row import stamps up to 10 s ahead of the clock, switch to a (time, id) keyset cursor if that ever matters
let last = 0;
export const stamp = () => {
  last = Math.max(Date.now(), last + 1);
  return new Date(last).toISOString();
};

/** Dexie middleware: stamps `updated_at` on every write to a synced table and queues the row in the outbox. */
export const capture: Middleware<DBCore> = {
  stack: "dbcore",
  name: "notekeeper-capture",
  create: (down) => ({
    ...down,
    // Every write transaction can reach the outbox, whatever tables the caller listed.
    transaction: (stores, mode, options) =>
      down.transaction(
        mode === "readwrite" && !stores.includes("outbox") && down.schema.tables.some((t) => t.name === "outbox") ? [...stores, "outbox"] : stores,
        mode,
        options,
      ),
    table: (name) => {
      const table = down.table(name);
      return SYNCED.has(name) ? { ...table, mutate: (req) => mutate(table, down.table("outbox"), req) } : table;
    },
  }),
};

async function mutate(table: DBCoreTable, outbox: DBCoreTable, req: DBCoreMutateRequest) {
  if ((req.trans as Tx).remote) return table.mutate(req);
  const key = table.schema.primaryKey;
  let ids: string[];
  if (req.type === "add" || req.type === "put") {
    const values = req.values.map((v) => ({ ...v, updated_at: stamp() }));
    ids = values.map((v) => outboxId(key.extractKey!(v)));
    req = { ...req, values };
  } else if (req.type === "delete") ids = req.keys.map(outboxId);
  else ids = (await table.query({ trans: req.trans, query: { index: key, range: req.range }, values: false })).result.map(outboxId);
  const res = await table.mutate(req);
  if (ids.length) {
    const op = req.type === "add" || req.type === "put" ? "put" : "delete";
    const at = stamp();
    await outbox.mutate({ type: "put", trans: req.trans, values: ids.map((id) => ({ table: table.name, id, op, at })) });
  }
  return res;
}
