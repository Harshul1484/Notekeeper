// Smoke-tests a Supabase project against the Notekeeper migration.
// usage: node scripts/supabase-smoke.mjs <SUPABASE_URL> <ANON_KEY>   (works on the local stack and on a hosted project with email confirmations off)
import { createClient } from "@supabase/supabase-js";

const [url, anon] = process.argv.slice(2);
if (!url || !anon) { console.error("usage: node scripts/supabase-smoke.mjs <SUPABASE_URL> <ANON_KEY>"); process.exit(2); }
let failed = 0;
const check = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`); if (!ok) failed++; };
const err = (e) => e?.message ?? JSON.stringify(e);

async function user(tag) {
  const c = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = `smoke-${tag}-${Date.now()}@example.com`, password = "smoke-pass-123456";
  let { data, error } = await c.auth.signUp({ email, password });
  if (error) throw new Error(`signUp(${tag}): ${err(error)}`);
  if (!data.session) ({ data, error } = await c.auth.signInWithPassword({ email, password }));
  if (error || !data.session) throw new Error(`signIn(${tag}): ${err(error)} (is email confirmation disabled?)`);
  return { c, uid: data.user.id };
}

const a = await user("a"), b = await user("b");
const ts = (ms) => new Date(ms).toISOString();
const id = (p) => `${p}-${Math.random().toString(36).slice(2, 10)}`;
const cat = id("cat"), item = id("item");

// 1. plain writes land under the caller's user_id (no user_id sent)
{
  const { error } = await a.c.from("categories").upsert({ id: cat, name: "Smoke", color: "#888", position: 0, updated_at: ts(Date.now()) });
  check("insert category", !error, err(error));
  const { data } = await a.c.from("categories").select("user_id").eq("id", cat).single();
  check("user_id defaults to auth.uid()", data?.user_id === a.uid);
}
// 2. RLS: another user sees nothing and cannot write into it
{
  const { data } = await b.c.from("categories").select("id").eq("id", cat);
  check("RLS hides other users' rows", Array.isArray(data) && data.length === 0);
  const { error } = await b.c.from("items").upsert({ id: item, category_id: cat, title: "x", created_at: ts(Date.now()), updated_at: ts(Date.now()) });
  check("RLS blocks writes referencing another user's rows", !!error);
}
// 3. last write wins: an older updated_at does not overwrite a newer row
{
  const now = Date.now();
  await a.c.from("items").upsert({ id: item, category_id: cat, title: "v2", created_at: ts(now), updated_at: ts(now) });
  const { error } = await a.c.from("items").upsert({ id: item, category_id: cat, title: "v1-stale", created_at: ts(now), updated_at: ts(now - 60_000) });
  const { data } = await a.c.from("items").select("title").eq("id", item).single();
  check("stale upsert is ignored (LWW trigger)", !error && data?.title === "v2", data?.title);
  await a.c.from("items").upsert({ id: item, category_id: cat, title: "v3", created_at: ts(now), updated_at: ts(now + 1000) });
  const { data: d3 } = await a.c.from("items").select("title").eq("id", item).single();
  check("newer upsert applies", d3?.title === "v3");
}
// 4. delta pull by cursor uses the (user_id, updated_at) index path and returns the row
{
  const { data } = await a.c.from("items").select("id,updated_at").gt("updated_at", ts(0)).order("updated_at").order("id").limit(1000);
  check("delta pull returns changed rows", (data ?? []).some((r) => r.id === item));
}
// 5. delete via RPC writes a tombstone and removes the row
{
  const { error } = await a.c.rpc("delete_rows", { p_table: "items", p_ids: [item] });
  const { data: left } = await a.c.from("items").select("id").eq("id", item);
  const { data: tomb } = await a.c.from("tombstones").select("row_id").eq("table_name", "items").eq("row_id", item);
  check("delete_rows removes the row and records a tombstone", !error && left?.length === 0 && tomb?.length === 1, err(error));
  const { error: e2 } = await a.c.rpc("delete_rows", { p_table: "auth_users", p_ids: ["x"] });
  check("delete_rows rejects unknown tables", !!e2);
}
// 6. storage: own folder allowed, another user's folder denied
{
  const blob = new Blob(["%PDF-1.4 smoke"], { type: "application/pdf" });
  const own = await a.c.storage.from("files").upload(`${a.uid}/${id("f")}.pdf`, blob, { upsert: true, contentType: "application/pdf" });
  check("storage upload to own folder", !own.error, err(own.error));
  const other = await a.c.storage.from("files").upload(`${b.uid}/${id("f")}.pdf`, blob, { upsert: true, contentType: "application/pdf" });
  check("storage upload to another user's folder is denied", !!other.error);
  const list = await b.c.storage.from("files").list(a.uid);
  check("storage listing of another user's folder is empty", !list.error && (list.data ?? []).length === 0);
}
// 7. realtime private topic: own topic subscribes, foreign topic is rejected
{
  const sub = (client, topic) => new Promise((resolve) => {
    const ch = client.channel(topic, { config: { private: true } });
    const t = setTimeout(() => { client.removeChannel(ch); resolve("timeout"); }, 8000);
    ch.subscribe((status) => { if (status === "SUBSCRIBED" || status === "CHANNEL_ERROR" || status === "CLOSED") { clearTimeout(t); client.removeChannel(ch); resolve(status); } });
  });
  check("realtime own topic subscribes", (await sub(a.c, `user:${a.uid}`)) === "SUBSCRIBED");
  check("realtime foreign topic is rejected", (await sub(a.c, `user:${b.uid}`)) !== "SUBSCRIBED");
}
await a.c.from("categories").delete().eq("id", cat);
await new Promise((r) => setTimeout(r, 300));
await Promise.all([a.c.removeAllChannels(), b.c.removeAllChannels()]);
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
