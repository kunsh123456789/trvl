"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { describe } from "@/lib/describe";
import { demoHidden } from "@/lib/flags";
import { preparePhoto, PhotoError, type ReadyPhoto } from "@/lib/photo";
import { DEVICE_FEATURES } from "@/lib/platform";
import { allTags, MAX_PHOTOS, parseTags } from "@/lib/mementos";
import { savePin, useMyPins, useSavedWhere, whyNotSaved } from "@/lib/pin-store";
import type { MapMemento, NewPhoto, SavedPin, Spot } from "@/lib/types";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

export function StartAdding({ onReady, onCamera, onMany, onClose }: { onReady: (photo: ReadyPhoto | null) => void; onCamera: () => void; onMany: (files: File[]) => void; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null), lots = useRef<HTMLInputElement>(null);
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
      {DEVICE_FEATURES && <button className="btn-plain mt-2 w-full" disabled={busy} onClick={onCamera}><Icon name="camera" />Take a photo</button>}
      <input ref={lots} type="file" accept="image/*" multiple hidden data-testid="many-input" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) onMany(files); }} />
      <button className="btn-plain mt-2 w-full" disabled={busy} onClick={() => lots.current?.click()}><Icon name="album" />Add many photos at once</button>
      <button className="btn-plain mt-2 w-full" disabled={busy} onClick={() => onReady(null)}><Icon name="pin" />Drop a pin without a photo</button>
      {hidden && <button className="mt-4 min-h-11 w-full underline" onClick={() => { demoHidden.set(false); onClose(); }}>Show the demo trip again</button>}
    </Sheet>
  );
}

/** Puts a picture next to a memento's other ones. The new one is stored under its own key. */
export const withPhoto = (pin: SavedPin, photo: ReadyPhoto, date: string | null): [SavedPin, NewPhoto[]] => {
  const key = crypto.randomUUID();
  return [{ ...pin, photos: [...pin.photos, { key, date }] }, [{ key, full: photo.full, thumb: photo.thumb }]];
};

/** One more photo of a place that's already a memento. */
export function AddPhoto({ memento, pin, photo, onSaved, onClose }: { memento: MapMemento; pin: SavedPin; photo: ReadyPhoto; onSaved: () => void; onClose: () => void }) {
  const preview = usePreview(photo);
  const [date, setDate] = useState(photo.date ?? "");
  const [state, setState] = useState<"" | "saving">("");
  const [failed, setFailed] = useState("");
  const full = pin.photos.length >= MAX_PHOTOS;
  const save = async (e: FormEvent) => {
    e.preventDefault(); setState("saving"); setFailed("");
    try { await savePin(...withPhoto(pin, photo, date || null)); onSaved(); } catch (err) { setFailed(whyNotSaved(err)); setState(""); }
  };
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a picture still in memory, so there's nothing to optimize
    <Sheet title={`Add to “${memento.title}”`} onClose={onClose} keepOpen hero={preview && <img src={preview} alt="The new photo" className="h-[40dvh] w-full object-cover" />}>
      {full ? <p className="mt-3">This memento already has {MAX_PHOTOS} photos, which is the most it can hold. Remove one in Edit first.</p> : (
        <form onSubmit={save}>
          <label className="field-label" htmlFor="taken">When was it taken?</label>
          <input id="taken" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field" />
          <p className="mt-2 text-soft">The oldest photo becomes “then”.</p>
          {failed && <p role="alert" className="mt-4 rounded-2xl bg-paper-pink p-4"><b>This wasn’t saved.</b> {failed} Try again.</p>}
          <button className="btn mt-5 w-full" disabled={state === "saving"}>{state === "saving" ? "Saving…" : "Add photo"}</button>
        </form>
      )}
    </Sheet>
  );
}

function usePreview(photo: ReadyPhoto | null) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo.full);
    queueMicrotask(() => setPreview(url));
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return preview;
}

export type Draft = { pin?: SavedPin; shown?: MapMemento; spot: Spot | null; photo: ReadyPhoto | null };

export function MementoForm({ draft, onSaved, onClose }: { draft: Draft; onSaved: (id: string) => void; onClose: () => void }) {
  const { pin, photo, spot } = draft;
  const preview = usePreview(photo), mine = useMyPins();
  const [photos, setPhotos] = useState(draft.shown?.photos ?? []);
  const [tags, setTags] = useState(pin?.tags.join(", ") ?? "");
  const unused = allTags(mine).filter((t) => !parseTags(tags).some((x) => x.toLowerCase() === t.toLowerCase())).slice(0, 8);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(""), savedWhere = useSavedWhere();
  const touched = useRef(!pin);
  const [leaving, setLeaving] = useState(false);
  const close = () => { if (saving) return; if (touched.current) setLeaving(true); else onClose(); };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget), text = (name: string) => String(form.get(name) ?? "").trim();
    setSaving(true); setFailed("");
    try {
      const where = spot && !pin ? await describe(spot) : { place: pin?.place ?? "", country: pin?.country ?? "" };
      const id = pin?.id ?? crypto.randomUUID(), date = text("date") || null, key = crypto.randomUUID();
      // A lone photo goes by the memento's date; several keep their own.
      const kept = photos.map((p) => ({ key: p.key, date: photos.length === 1 ? date : p.date }));
      await savePin({ id, lat: spot?.lat ?? null, lng: spot?.lng ?? null, ...where, title: text("title") || where.place || "Untitled", story: text("story"), date, tags: parseTags(tags), photos: photo ? [{ key, date }] : kept, createdAt: pin?.createdAt ?? Date.now() }, photo ? [{ key, full: photo.full, thumb: photo.thumb }] : []);
      onSaved(id);
    } catch (err) { setFailed(whyNotSaved(err)); setSaving(false); }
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
        <label className="field-label" htmlFor="tags">Tags</label>
        <input id="tags" value={tags} onChange={(e) => setTags(e.target.value)} maxLength={400} placeholder="food, family" autoComplete="off" autoCapitalize="none" className="field" />
        {unused.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{unused.map((t) => <button key={t} type="button" aria-label={`Add tag ${t}`} className="chip bg-[#e9efec]!" onClick={() => { touched.current = true; setTags([...parseTags(tags), t].join(", ")); }}>{t}</button>)}</div>}
        {photos.length > 0 && <fieldset>
          <legend className="field-label">Photos</legend>
          <ul className="grid grid-cols-4 gap-2">{photos.map((p) => (
            <li key={p.key} className="relative aspect-square">
              {/* eslint-disable-next-line @next/next/no-img-element -- a small stored picture, already the right size */}
              {p.thumb && <img src={p.thumb} alt={p.date ?? "No date"} className="h-full w-full rounded-2xl object-cover" />}
              <button type="button" aria-label="Remove this photo" onClick={() => { touched.current = true; setPhotos(photos.filter((x) => x !== p)); }} className="absolute -top-1 -right-1 grid size-11 place-items-center rounded-full bg-white shadow-float"><Icon name="close" size={18} /></button>
            </li>))}</ul>
          {photos.length < (pin?.photos.length ?? 0) && <p className="mt-2">Removed photos are deleted when you save.</p>}
        </fieldset>}
        {failed && <p role="alert" className="mt-4 rounded-2xl bg-paper-pink p-4"><b>This wasn’t saved.</b> {failed} Everything you typed is still here, so you can try again.</p>}
        <button className="btn mt-5 w-full" disabled={saving}>{saving ? "Saving…" : pin ? "Save changes" : "Save memento"}</button>
        <p className="mt-3 text-soft">{savedWhere}</p>
      </form>
    </Sheet>
  );
}
