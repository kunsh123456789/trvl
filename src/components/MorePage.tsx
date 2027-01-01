"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BackupError, download, makeBackup, restoreBackup } from "@/lib/backup";
import { today } from "@/lib/dates";
import { demoHidden } from "@/lib/flags";
import { saveHome, useHome } from "@/lib/home";
import { startLocation, stopLocation, useLocation } from "@/lib/location";
import { deleteEverything, useInAccount, useMyPins, usePinStatus, useUnplaced } from "@/lib/pin-store";
import { ACCOUNTS, DEVICE_FEATURES, SAVED_WHERE } from "@/lib/platform";
import { AccountPanel } from "./AccountPanel";
import { Sheet } from "./Sheet";

const size = (n: number) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : n < 1e9 ? `${Math.round(n / 1e6)} MB` : `${(n / 1e9).toFixed(1)} GB`);
const many = (n: number) => `${n} ${n === 1 ? "memento" : "mementos"}`;

function Switch({ label, note, on, disabled, onChange }: { label: string; note: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span><b className="block text-lg">{label}</b><span className="text-soft">{note}</span></span>
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className="h-8 w-14 shrink-0 rounded-full bg-[#9fb0b0] p-1 transition-colors peer-checked:bg-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-checked:*:translate-x-6"><span className="block size-6 rounded-full bg-white transition-transform" /></span>
    </label>
  );
}

export function MorePage() {
  const mine = useMyPins(), unplaced = useUnplaced(), status = usePinStatus(), hidden = demoHidden.use(), home = useHome(), location = useLocation(), inAccount = useInAccount();
  const all = [...mine, ...unplaced], count = all.length;
  const [space, setSpace] = useState<{ used: number; free: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!DEVICE_FEATURES) return;
    let gone = false;
    navigator.storage?.estimate?.().then((e) => { if (!gone && e.quota) setSpace({ used: e.usage ?? 0, free: e.quota - (e.usage ?? 0) }); }, () => {});
    return () => { gone = true; };
  }, [count]);

  const backUp = async () => {
    setMessage(null); setBusy("Making your backup…");
    try { download(await makeBackup(all.map((m) => m.id), (n, of) => setBusy(`Packing ${n} of ${of}…`)), `memento-backup-${today()}.zip`); setMessage({ text: "Your backup is in your downloads. Keep a copy somewhere other than this device." }); }
    catch { setMessage({ bad: true, text: "The backup wasn’t made because something couldn’t be read. Nothing was changed. Try again." }); }
    setBusy(null);
  };
  const restore = async (file?: File) => {
    if (!file) return;
    setMessage(null); setBusy("Opening your backup…");
    try {
      const r = await restoreBackup(file, new Set(all.map((m) => m.id)), (n, of) => setBusy(`Restoring ${n} of ${of}…`));
      setMessage({ bad: r.photosMissing > 0, text: [`${many(r.added)} restored.`, r.kept ? `${many(r.kept)} already here, left as ${r.kept === 1 ? "it is" : "they are"}.` : "", r.photosMissing ? `${r.photosMissing} photos were missing from the backup.` : ""].filter(Boolean).join(" ") });
    } catch (e) { setMessage({ bad: true, text: e instanceof BackupError ? e.message : "Restoring stopped because no more could be saved. What was already restored is kept." }); }
    setBusy(null);
  };
  const removeAll = async () => {
    setDeleting(false); setBusy("Deleting…");
    try { await deleteEverything(); saveHome(null); setMessage({ text: "All your mementos and photos are deleted." }); }
    catch { setMessage({ bad: true, text: "Not everything could be deleted. Try again." }); }
    setBusy(null);
  };
  return (
    <main className="min-h-dvh bg-paper-sun px-[18px] pt-[calc(20px+env(safe-area-inset-top))] pb-32">
      <div className="mx-auto max-w-xl">
        <h1 className="font-title text-[42px] leading-none">More</h1>
        {ACCOUNTS && <AccountPanel />}
        <section className="panel mt-4">
          <h2 className="font-title text-[26px]">Your mementos</h2>
          <p className="mt-1 text-lg">{status === "loading" ? "Counting…" : status === "offline" ? "Your account couldn’t be reached." : inAccount ? `${many(count)}.` : `${many(count)}${space ? `, using ${size(space.used)}. About ${size(space.free)} free.` : "."}`}</p>
          <p className="mt-2 text-soft">{inAccount ? "They’re private and kept in your account. A backup is your own copy, to keep wherever you like." : DEVICE_FEATURES ? "They’re private and stay on this device. Clearing this browser’s data, or losing the device, loses them, so make a backup now and then." : SAVED_WHERE}</p>
          {(busy || message) && <p role={message?.bad ? "alert" : "status"} className={`mt-4 rounded-2xl p-4 ${message?.bad ? "bg-paper-pink" : "bg-paper-mint"}`}>{busy ?? message?.text}</p>}
          {DEVICE_FEATURES && <>
            <input ref={input} type="file" accept=".zip,application/zip" hidden data-testid="backup-input" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} />
            <button className="btn mt-4 w-full" disabled={!!busy || !count} onClick={() => void backUp()}>Download a backup</button>
            <button className="btn-plain mt-2 w-full" disabled={!!busy || status !== "ready"} onClick={() => input.current?.click()}>Restore a backup</button>
          </>}
          <button className="btn-plain mt-2 w-full text-cherry" disabled={!!busy || !count} onClick={() => setDeleting(true)}>Delete everything</button>
        </section>
        <section className="panel mt-4 grid gap-5">
          {DEVICE_FEATURES && <div>
            <Switch label="Live location" note="Shows you on the map, and tells you when you’re within 100 m of an old memento while the app is open." on={location.status === "on" || location.status === "asking"} onChange={(on) => (on ? startLocation() : stopLocation())} />
            {location.status === "blocked" && <p role="alert" className="mt-3 rounded-2xl bg-paper-pink p-4">Location is blocked. Allow it for this site in your browser’s settings, then turn this on again.</p>}
            {location.status === "unavailable" && <p role="alert" className="mt-3 rounded-2xl bg-paper-pink p-4">This device couldn’t find where it is. Try again outdoors.</p>}
          </div>}
          <Switch label="Demo trip" note="Five made-up stops with drawn pictures." on={!hidden} onChange={(on) => demoHidden.set(!on)} />
          {home && <div className="flex items-center justify-between gap-4"><span><b className="block text-lg">Home</b><span className="text-soft">Saved only on this device.</span></span><button className="btn-plain shrink-0" onClick={() => saveHome(null)}>Remove</button></div>}
        </section>
        {DEVICE_FEATURES && <section className="panel mt-4">
          <h2 className="font-title text-[26px]">What leaves this device</h2>
          <ul className="mt-2 grid list-disc gap-1.5 pl-5">
            <li>{inAccount ? "Your mementos and photos go to your private account. Your live location isn’t uploaded." : "Your photos, stories and live location aren’t uploaded."}</li>
            <li>The map comes from OpenFreeMap, which can see the areas you look at.</li>
            <li>Addresses you search for go to OpenStreetMap.</li>
            <li>A picture you share goes wherever you send it. It shows the photo, title, town and date.</li>
          </ul>
          <p className="mt-4 flex gap-5"><Link href="/privacy" className="inline-flex min-h-11 items-center underline">Privacy policy</Link><Link href="/terms" className="inline-flex min-h-11 items-center underline">Terms</Link></p>
        </section>}
      </div>
      {deleting && (
        <Sheet title={`Delete ${count === 1 ? "your memento" : `all ${count} mementos`}?`} onClose={() => setDeleting(false)}>
          <p className="mt-2 text-lg">This also deletes their photos{inAccount ? " from your account" : ""} and your saved home. You can’t undo it{DEVICE_FEATURES ? ", so download a backup first if you might want them" : ""}.</p>
          <div className="mt-5 grid grid-cols-2 gap-2"><button className="btn-plain px-2!" autoFocus onClick={() => setDeleting(false)}>Keep them</button><button className="btn px-2! bg-cherry!" onClick={() => void removeAll()}>Delete all</button></div>
        </Sheet>
      )}
    </main>
  );
}
