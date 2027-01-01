"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AccountError, deleteAccount, enterCode, finishAccount, sendCode, signOut, useAccount } from "@/lib/account";
import { today, isAtLeast } from "@/lib/dates";
import { moveToAccount, useLeftBehind, useMyPins, usePinStatus, useUnplaced, whyNotSaved } from "@/lib/pin-store";
import { Sheet } from "./Sheet";

const TOO_YOUNG = "too-young";
const said = (e: unknown) => (e instanceof AccountError ? e.message : "That didn’t go through. Check your connection and try again.");
const Problem = ({ text }: { text: string }) => (text ? <p role="alert" className="mt-4 rounded-2xl bg-paper-pink p-4">{text}</p> : null);

/** Birth date and terms. The date is checked here and goes no further. */
function AgeAndTerms() {
  return <>
    <label className="field-label" htmlFor="born">Your birth date</label>
    <input id="born" name="born" type="date" required max={today()} className="field" />
    <p className="mt-2 text-soft">Used once to check your age. We don’t keep it.</p>
    <label className="mt-4 flex min-h-11 items-center gap-3"><input type="checkbox" name="agree" required className="size-6 shrink-0 accent-ink" /><span>I agree to the <Link href="/terms" target="_blank" className="underline">terms</Link> and <Link href="/privacy" target="_blank" className="underline">privacy policy</Link>.</span></label>
  </>;
}
/** An answer that's too young holds for the day, so the date can't simply be changed until it passes. */
function oldEnough(born: string) {
  try {
    if (localStorage.getItem(TOO_YOUNG) === today()) return false;
    if (!isAtLeast(13, born)) { localStorage.setItem(TOO_YOUNG, today()); return false; }
    return true;
  } catch { return isAtLeast(13, born); }
}

function SignIn() {
  const [step, setStep] = useState<"in" | "join" | "code">("in");
  const [joining, setJoining] = useState(false), [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState(""), [sentAgain, setSentAgain] = useState(false);
  useEffect(() => {
    // An emailed link that has expired comes back here with an error in its address.
    if (!/[#&]error/.test(location.hash)) return;
    history.replaceState(null, "", location.pathname);
    queueMicrotask(() => setProblem("That sign-in link has expired or was already used. Ask for a new one."));
  }, []);
  const run = async (job: () => Promise<void>) => { setBusy(true); setProblem(""); try { await job(); } catch (e) { setProblem(said(e)); } setBusy(false); };
  const ask = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget), join = step === "join", address = email.trim();
    if (join && !oldEnough(String(form.get("born")))) return setProblem("You need to be 13 or older to have an account. You can still keep mementos on this device.");
    void run(async () => {
      try { await sendCode(address, join); setJoining(join); setStep("code"); }
      catch (err) { if (err instanceof AccountError && err.noAccount) setStep("join"); throw err; }
    });
  };
  const enter = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code")).replace(/\D/g, "");
    void run(() => enterCode(email.trim(), code));
  };
  if (step === "code") return (
    <form onSubmit={enter}>
      <p className="mt-2 text-lg wrap-anywhere">We sent an email to <b>{email.trim()}</b>. Open its link, or type the code here if it has one.</p>
      <label className="field-label" htmlFor="code">Code from the email</label>
      <input id="code" name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,12}" title="The number in the email" className="field text-center text-2xl! tracking-[.2em]" />
      <Problem text={problem} />
      {sentAgain && !problem && <p role="status" className="mt-4 rounded-2xl bg-paper-mint p-4">A new email is on its way.</p>}
      <button className="btn mt-4 w-full" disabled={busy}>{busy ? "One moment…" : "Sign in"}</button>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" className="btn-plain px-2!" disabled={busy} onClick={() => void run(async () => { setSentAgain(false); await sendCode(email.trim(), joining); setSentAgain(true); })}>Send again</button>
        <button type="button" className="btn-plain px-2!" disabled={busy} onClick={() => { setStep(joining ? "join" : "in"); setProblem(""); setSentAgain(false); }}>Change email</button>
      </div>
    </form>
  );
  const join = step === "join";
  return (
    <form onSubmit={ask}>
      <p className="mt-2">{join ? "Your mementos will be kept in your account and show up on every device you sign in on. Only you can see them." : "Sign in to keep your mementos safe if you lose this device, and to see them on your other ones."}</p>
      <label className="field-label" htmlFor="email">Email</label>
      <input id="email" type="email" required maxLength={254} autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} className="field" />
      {join && <AgeAndTerms />}
      <Problem text={problem} />
      <button className="btn mt-4 w-full" disabled={busy}>{busy ? "One moment…" : join ? "Create account" : "Email me a sign-in code"}</button>
      <button type="button" className="btn-plain mt-2 w-full" disabled={busy} onClick={() => { setStep(join ? "in" : "join"); setProblem(""); }}>{join ? "I already have an account" : "Create an account"}</button>
    </form>
  );
}

function Finish({ email }: { email: string }) {
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState("");
  const [young, setYoung] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!oldEnough(String(new FormData(e.currentTarget).get("born")))) { setYoung(true); return; }
    setBusy(true); setProblem("");
    try { await finishAccount(); } catch (err) { setProblem(said(err)); setBusy(false); }
  };
  const erase = async () => { setBusy(true); setProblem(""); try { await deleteAccount(); } catch { setProblem("Your email couldn’t be removed just now. Check your connection and try again."); setBusy(false); } };
  if (young) return <>
    <p className="mt-2 text-lg">You need to be 13 or older to have an account. You can still keep mementos on this device.</p>
    <Problem text={problem} />
    <button className="btn mt-4 w-full" disabled={busy} onClick={() => void erase()}>Remove my email and sign out</button>
  </>;
  return (
    <form onSubmit={submit}>
      <p className="mt-2 text-lg wrap-anywhere">One last step for <b>{email}</b>.</p>
      <AgeAndTerms />
      <Problem text={problem} />
      <button className="btn mt-4 w-full" disabled={busy}>{busy ? "One moment…" : "Finish"}</button>
      <button type="button" className="btn-plain mt-2 w-full" disabled={busy} onClick={() => void signOut()}>Sign out</button>
    </form>
  );
}

function MoveIn() {
  const left = useLeftBehind(), ready = usePinStatus() === "ready";
  const [progress, setProgress] = useState<[number, number] | null>(null), [problem, setProblem] = useState("");
  const move = async () => {
    setProblem(""); setProgress([0, left]);
    try { await moveToAccount((n, of) => setProgress([n, of])); }
    catch (e) { setProblem(`Moving stopped. ${whyNotSaved(e)} What’s left is still safe on this device.`); }
    setProgress(null);
  };
  if (!left && !progress) return null;
  return (
    <div className="mt-4 rounded-2xl bg-paper-sun p-4">
      <p className="text-lg"><b>{left === 1 ? "1 memento is" : `${left} mementos are`} still only on this device.</b></p>
      <Problem text={problem} />
      {progress ? <p role="status" className="mt-2">Moving {Math.min(progress[0] + 1, progress[1])} of {progress[1]}. Keep this page open.</p>
        : <button className="btn mt-3 w-full" disabled={!ready} onClick={() => void move()}>Move {left === 1 ? "it" : "them"} to my account</button>}
    </div>
  );
}

function SignedIn({ email, photoLimit }: { email: string; photoLimit: number }) {
  const photos = [...useMyPins(), ...useUnplaced()].reduce((n, m) => n + m.photos.length, 0), ready = usePinStatus() === "ready";
  const [asking, setAsking] = useState(false), [busy, setBusy] = useState(false), [problem, setProblem] = useState("");
  const remove = async () => {
    setBusy(true); setProblem("");
    try { await deleteAccount(); } catch { setProblem("Your account wasn’t deleted, though some photos may be gone already. Check your connection and try again."); setBusy(false); }
  };
  return <>
    <p className="mt-2 text-lg wrap-anywhere">Signed in as <b>{email}</b>.</p>
    {ready && <p className="text-soft">{photos} of {photoLimit} photos used.</p>}
    <MoveIn />
    <button className="btn-plain mt-4 w-full" onClick={() => void signOut()}>Sign out</button>
    <button className="btn-plain mt-2 w-full text-cherry" onClick={() => setAsking(true)}>Delete my account</button>
    {asking && (
      <Sheet title="Delete your account?" onClose={() => { if (!busy) setAsking(false); }}>
        <p className="mt-2 text-lg">This deletes your account, every memento in it and all their photos, on every device. You can’t undo it, so download a backup first if you might want them.</p>
        <Problem text={problem} />
        <div className="mt-5 grid grid-cols-2 gap-2"><button className="btn-plain px-2!" autoFocus disabled={busy} onClick={() => setAsking(false)}>Keep it</button><button className="btn px-2! bg-cherry!" disabled={busy} onClick={() => void remove()}>{busy ? "Deleting…" : "Delete account"}</button></div>
      </Sheet>
    )}
  </>;
}

export function AccountPanel() {
  const account = useAccount();
  return (
    <section className="panel mt-6" aria-label="Your account">
      <h2 className="font-title text-[26px]">Your account</h2>
      {account.status === "loading" ? <p className="mt-2 text-lg">Checking…</p>
        : account.status === "in" ? <SignedIn email={account.email} photoLimit={account.photoLimit} />
        : account.status === "unfinished" ? <Finish email={account.email} /> : <SignIn />}
    </section>
  );
}
