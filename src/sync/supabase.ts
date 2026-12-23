import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** null until a project is configured; the app then runs local-only. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key, { auth: { storageKey: "notekeeper.auth" } }) : null;
export const cloudEnabled = supabase !== null;
