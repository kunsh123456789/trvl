"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { countryAt, loadCountries } from "@/lib/countries";
import { demoHidden } from "@/lib/flags";
import { preparePhoto, PhotoError, type ReadyPhoto } from "@/lib/photo";
import { SAVED_WHERE } from "@/lib/platform";
import { savePin, type SavedPin } from "@/lib/pin-store";
import { loadPlaces, nearestPlace } from "@/lib/places";
import type { Spot } from "@/lib/types";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

/** What to call a spot: the closest town and the country it's in. Works, with less detail, if a list didn't load. */
export async function describe({ lat, lng }: Spot): Promise<{ place: string; country: string }> {
  const [rows, countries] = await Promise.all([loadPlaces().catch(() => null), loadCountries().catch(() => null)]);
  const near = rows && nearestPlace(rows, lat, lng);
  const country = (countries && countryAt(countries, lat, lng)) || (near && near.km < 60 ? near.country : "");
  return { country, place: near && near.km < 80 ? (near.km < 12 ? near.name : `Near ${near.name}`) : country ? "" : "Open water" };
}

export function StartAdding({ onReady, onClose }: { onReady: (photo: ReadyPhoto | null) => void; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const hidden = demoHidden.use();
  const choose = async (file?: File) => {
    if (!file) return;
    setBusy(true); setProblem("");
    try { onReady(await preparePhoto(file)); }
    catch (e) { setProblem(e instanceof PhotoError ? e.message : "That photo couldn’t be opened. Try another one."); setBusy(false); }
  };
  return (
    <Sheet title="Add a memento" onClose={onClose}>
      <p className="mt-2 text-soft">If your photo knows where it was taken, the pin goes there for you.</p>
      {problem && <p role="alert" className="mt-4 rounded-2xl bg-paper-pink p-4">{problem}</p>}
      <input ref={input} type="file" accept="image/*" hidden data-testid="photo-input" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
      <button className="btn mt-5 w-full" disabled={busy} onClick={() => input.current?.click()}><Icon name="photo" />{busy ? "Getting your photo ready…" : "Choose a photo"}</button>
      <button className="btn-plain mt-2 w-full" disabled={busy} onClick={() => onReady(null)}><Icon name="pin" />Drop a pin without a photo</button>
      {hidden && <button className="mt-4 min-h-11 w-full underline" onClick={() => { demoHidden.set(false); onClose(); }}>Show the demo trip again</button>}
    </Sheet>
  );
}

export type Draft = { pin?: SavedPin; spot: Spot; photo: ReadyPhoto | null };

export function MementoForm({ draft, onSaved, onClose }: { draft: Draft; onSaved: (id: string) => void; onClose: () => void }) {
  const { pin, photo, spot } = draft;
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const touched = useRef(!pin);
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo.full);
    queueMicrotask(() => setPreview(url));
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const [leaving, setLeaving] = useState(false);
  const close = () => { if (saving) return; if (touched.current) setLeaving(true); else onClose(); };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget), text = (name: string) => String(form.get(name) ?? "").trim();
    setSaving(true); setFailed(false);
    try {
      const where = pin && pin.lat === spot.lat && pin.lng === spot.lng ? { place: pin.place, country: pin.country } : await describe(spot);
      const id = pin?.id ?? crypto.randomUUID();
      await savePin({ id, ...spot, ...where, title: text("title") || where.place || "Untitled", story: text("story"), date: text("date") || null, hasPhoto: pin?.hasPhoto ?? !!photo, createdAt: pin?.createdAt ?? Date.now() }, photo);
      onSaved(id);
    } catch { setFailed(true); setSaving(false); }
  };
  return (
    <Sheet title={pin ? "Edit memento" : "What happened here?"} onClose={close} keepOpen
      // eslint-disable-next-line @next/next/no-img-element -- a picture still in memory, so there's nothing to optimize
      hero={preview && <img src={preview} alt="Your photo" className="h-[30dvh] w-full object-cover" />}>
      {leaving && (
        <div role="alertdialog" aria-label="Leave without saving?" className="fixed inset-0 z-20 grid place-items-center bg-[#062028]/60 p-6">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6">
            <p className="font-title text-2xl">{pin ? "Leave without saving your changes?" : "Leave without saving this memento?"}</p>
            <div className="mt-5 grid grid-cols-2 gap-2"><button className="btn-plain px-2!" onClick={onClose}>Leave</button><button className="btn px-2!" autoFocus onClick={() => setLeaving(false)}>Keep editing</button></div>
          </div>
        </div>
      )}
      <form onSubmit={submit} onChange={() => { touched.current = true; }}>
        <label className="field-label" htmlFor="title">Title</label>
        <input id="title" name="title" maxLength={120} defaultValue={pin?.title} autoComplete="off" className="field" />
        <label className="field-label" htmlFor="date">Date</label>
        <input id="date" name="date" type="date" defaultValue={pin?.date ?? photo?.date ?? ""} className="field" />
        <label className="field-label" htmlFor="story">What you did and saw</label>
        <textarea id="story" name="story" rows={4} maxLength={20000} defaultValue={pin?.story} className="field py-3" />
        {failed && <p role="alert" className="mt-4 rounded-2xl bg-paper-pink p-4"><b>This wasn’t saved.</b> Storage is full, blocked or out of reach. Everything you typed is still here, so you can try again.</p>}
        <button className="btn mt-5 w-full" disabled={saving}>{saving ? "Saving…" : pin ? "Save changes" : "Save memento"}</button>
        <p className="mt-3 text-soft">{SAVED_WHERE}</p>
      </form>
    </Sheet>
  );
}
