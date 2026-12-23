import type { Session, User } from "@supabase/supabase-js";
import { create } from "zustand";
import { startSync } from "./engine";
import { supabase } from "./supabase";

interface AuthState {
  session: Session | null;
  user: User | null;
  /** "loading" until the client has read the stored session (or the sign-in redirect). */
  status: "loading" | "signed-out" | "signed-in";
}

export const useAuth = create<AuthState>()(() => ({ session: null, user: null, status: supabase ? "loading" : "signed-out" }));

const client = () => {
  if (!supabase) throw new Error("Cloud sync is not configured");
  return supabase;
};

export async function signInWithEmail(email: string) {
  const { error } = await client().auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin } });
  if (error) throw error;
}

export async function signInWithGoogle() {
  const { error } = await client().auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin } });
  if (error) throw error;
}

export async function signOut() {
  // A global sign-out needs the network; offline, drop the session on this device only.
  const { error } = await client().auth.signOut();
  if (error) await client().auth.signOut({ scope: "local" });
}

// The client reads the stored session, or the magic-link / OAuth redirect, and reports it here first
// (INITIAL_SESSION). Sync runs exactly while a user is signed in.
let running: string | undefined;
let stop: (() => void) | undefined;
supabase?.auth.onAuthStateChange((_event, session) => {
  const user = session?.user ?? null;
  useAuth.setState({ session, user, status: user ? "signed-in" : "signed-out" });
  // Deferred: the client still holds its session lock while notifying, and the engine goes on to use it.
  setTimeout(() => {
    const uid = useAuth.getState().user?.id;
    if (uid === running) return;
    stop?.();
    running = uid;
    stop = uid ? startSync(uid) : undefined;
  });
});
