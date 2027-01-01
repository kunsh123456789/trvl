import type { AuthError, Session, SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { TERMS_VERSION } from "./config";
import { ACCOUNTS } from "./platform";

/**
 * Who is signed in. "unfinished" means the email is confirmed but the age question and terms aren't done,
 * and the database saves nothing for them until they are.
 */
export type Account = { status: "off" | "loading" | "out" | "unfinished" | "in"; id: string; email: string; photoLimit: number };
const nobody = (status: Account["status"]): Account => ({ status, id: "", email: "", photoLimit: 500 });
const FIRST = nobody(ACCOUNTS ? "loading" : "off"), AGREED = "agreed";
let account = FIRST, client: Promise<SupabaseClient> | null = null, started = false;
const listeners = new Set<() => void>();
const set = (next: Account) => { account = next; listeners.forEach((l) => l()); };
export const getAccount = () => account;

export function supabase(): Promise<SupabaseClient> {
  if (!ACCOUNTS) return Promise.reject(new Error("accounts are off"));
  const { url, key } = ACCOUNTS;
  // "implicit" lets the emailed link work in whichever browser the mail app opens.
  return client ??= import("@supabase/supabase-js").then((s) => s.createClient(url, key, { auth: { flowType: "implicit" }, db: { retry: false } }));
}

async function follow(session: Session | null) {
  if (!session) return set(nobody("out"));
  const { id, email = "" } = session.user;
  if (account.id === id && account.status === "in") return;
  const db = await supabase(), { data, error } = await db.from("profiles").select("photo_limit").eq("id", id).maybeSingle();
  // Offline? Treat them as signed in, and let the mementos say they couldn't load.
  if (data || error) return set({ status: "in", id, email, photoLimit: (data?.photo_limit as number) ?? 500 });
  let agreed = false;
  try { agreed = localStorage.getItem(AGREED) === email.toLowerCase(); } catch { /* they'll be asked again */ }
  set({ ...nobody("unfinished"), id, email });
  if (agreed) await finishAccount().catch(() => {});
}
function start() {
  if (started || !ACCOUNTS) return;
  started = true;
  // Supabase must not be called from inside its own callback, so step out of it first.
  supabase().then((s) => s.auth.onAuthStateChange((_, session) => { setTimeout(() => void follow(session), 0); }), () => set(nobody("out")));
}
export function onAccount(l: () => void) { listeners.add(l); start(); return () => { listeners.delete(l); }; }
export const useAccount = () => useSyncExternalStore(onAccount, getAccount, () => FIRST);

export class AccountError extends Error { constructor(message: string, readonly noAccount = false) { super(message); } }
function explain(e: AuthError | Error): AccountError {
  switch ((e as AuthError).code) {
    case "otp_disabled": case "signup_disabled": case "user_not_found": return new AccountError("There’s no account with that email yet.", true);
    case "over_email_send_rate_limit": case "over_request_rate_limit": return new AccountError("Too many emails were asked for just now. Wait a little, then try again.");
    case "email_address_not_authorized": return new AccountError("Sign-up isn’t open to this email address yet.");
    case "email_address_invalid": case "validation_failed": return new AccountError("That email address doesn’t look right.");
    case "otp_expired": return new AccountError("That code is wrong or too old. Check it, or ask for a new one.");
    default: return new AccountError("That didn’t go through. Check your connection and try again.");
  }
}
/** Emails a sign-in link and code. `create` is only used once the age question and terms are done. */
export async function sendCode(email: string, create: boolean) {
  const s = await supabase().catch((e) => { throw explain(e); });
  const { error } = await s.auth.signInWithOtp({ email, options: { shouldCreateUser: create, emailRedirectTo: `${location.origin}/more` } });
  if (error) throw explain(error);
  if (create) { try { localStorage.setItem(AGREED, email.toLowerCase()); } catch { /* they'll be asked again */ } }
}
export async function enterCode(email: string, token: string) {
  const { error } = await (await supabase()).auth.verifyOtp({ email, token, type: "email" });
  if (error) throw explain(error);
}
/** Records that they're 13 or over and agreed to the terms. The birth date itself is never sent or kept. */
export async function finishAccount() {
  const { id, email } = account, db = await supabase();
  const { error } = await db.from("profiles").insert({ id, age_confirmed_at: new Date().toISOString(), terms_version: TERMS_VERSION });
  if (error && error.code !== "23505") throw explain(error as unknown as Error);
  try { localStorage.removeItem(AGREED); } catch { /* harmless */ }
  const { data } = await db.from("profiles").select("photo_limit").eq("id", id).maybeSingle();
  set({ status: "in", id, email, photoLimit: (data?.photo_limit as number) ?? 500 });
}
export async function signOut() { await (await supabase()).auth.signOut({ scope: "local" }); set(nobody("out")); }

/** Removes every photo file in the person's own folder, including any left over from an interrupted upload. */
export async function removeAllFiles(id: string) {
  const files = (await supabase()).storage.from("photos");
  for (let round = 0; round < 100; round++) {
    const { data, error } = await files.list(id, { limit: 400 });
    if (error) throw error;
    if (!data.length) return;
    const gone = await files.remove(data.flatMap((d) => [`${id}/${d.name}/full.jpg`, `${id}/${d.name}/thumb.jpg`]));
    if (gone.error || !gone.data.length) throw gone.error ?? new Error("files left");
  }
  throw new Error("files left");
}
export async function deleteAccount() {
  const { id } = account;
  await removeAllFiles(id);
  const { error } = await (await supabase()).rpc("delete_my_account");
  if (error) throw error;
  await signOut();
}
