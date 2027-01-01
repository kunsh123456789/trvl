// Replaces src/lib/pin-store.ts in the artifact. Details go to the page's private database and photos to its file
// storage, in the same shape the first version used, so everything saved then is still here.
import { useSyncExternalStore } from "react";
import { byDate, readPin } from "@/lib/mementos";
import { SAVED_WHERE } from "@/lib/platform";
import { countryName } from "@/lib/places";
import type { MapMemento, NewPhoto, SavedPin } from "@/lib/types";

type StoredPhoto = { key: string; full: string | null; thumb: string | null; date?: string; w?: number; h?: number };
type Stored = { title?: string; story?: string; date?: string; lat: number | null; lng: number | null; place?: string; country?: string; photos: StoredPhoto[]; createdAt?: number; [more: string]: unknown };
type Doc = { id: string; data(): Stored | undefined };
type Db = {
  collection(path: string): { onSnapshot(next: (s: { docs: Doc[]; metadata: { fromCache: boolean } }) => void, fail: () => void): () => void };
  doc(path: string): { set(value: unknown): Promise<unknown>; delete(): Promise<unknown> };
};
type Assets = { upload(blob: Blob, options: { type: string }): Promise<{ id: string }>; delete(id: string): Promise<unknown> };

const EMPTY: MapMemento[] = [];
const saved = new Map<string, Stored>();
let placed = EMPTY, unplaced = EMPTY, status: "loading" | "ready" | "unavailable" | "offline" = "loading", started = false;
let db: Db | null = null, assets: Assets | null = null;
const listeners = new Set<() => void>();

const picture = (id?: string | null) => (id ? `/_blob/${encodeURIComponent(id)}` : null);
const pinOf = (id: string, s: Stored) => readPin({ ...s, id });
function shown(id: string, s: Stored): MapMemento[] {
  const pin = pinOf(id, s);
  if (!pin) return [];
  const photos = byDate(pin.photos).map((p) => { const kept = s.photos.find((x) => x.key === p.key); return { ...p, thumb: picture(kept?.thumb ?? kept?.full) }; });
  return [{ ...pin, lat: pin.lat ?? 0, lng: pin.lng ?? 0, unplaced: pin.lat === null, countryName: pin.country ? countryName(pin.country) : "", photos, thumb: photos.at(-1)?.thumb ?? null, demo: false }];
}
function refresh() {
  const all = [...saved].sort((a, b) => (a[1].createdAt ?? 0) - (b[1].createdAt ?? 0)).flatMap(([id, s]) => shown(id, s));
  placed = all.filter((m) => !m.unplaced); unplaced = all.filter((m) => m.unplaced);
  listeners.forEach((l) => l());
}
async function start() {
  const claude = (window as unknown as { claude?: { use(name: string): Promise<unknown> } }).claude;
  if (claude) [db, assets] = (await Promise.all(["db", "assets"].map((n) => claude.use(n).catch(() => null)))) as [Db | null, Assets | null];
  if (!db) { status = "unavailable"; return refresh(); }
  db.collection("mementos").onSnapshot((snap) => {
    saved.clear();
    for (const d of snap.docs) { const s = d.data(); if (s && Array.isArray(s.photos)) saved.set(d.id, s); }
    if (!snap.metadata.fromCache || snap.docs.length) status = assets ? "ready" : "unavailable";
    refresh();
  }, () => { status = "unavailable"; refresh(); });
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) { started = true; void start(); }
  return () => { listeners.delete(listener); };
}
export const useMyPins = () => useSyncExternalStore(subscribe, () => placed);
export const useUnplaced = () => useSyncExternalStore(subscribe, () => unplaced);
export const usePinStatus = () => useSyncExternalStore(subscribe, () => status);

export const useInAccount = () => false;
export const useSavedWhere = () => SAVED_WHERE;
export const reloadPins = async () => {};
export const whyNotSaved = (_: unknown) => "Storage is full, blocked or out of reach.";

const uploaded = new WeakMap<Blob, string>(); // so trying again never uploads the same picture twice
async function upload(blob: Blob) {
  const id = uploaded.get(blob) ?? (await assets!.upload(blob, { type: "image/jpeg" })).id;
  uploaded.set(blob, id);
  return id;
}
// Only once the details are saved are pictures they no longer name removed.
async function drop(photos: StoredPhoto[]) { for (const p of photos) for (const asset of [p.full, p.thumb]) if (asset) await assets?.delete(asset).catch(() => {}); }
/** Throws if it couldn't be saved, so the form can say so and keep what was typed. Anything else the record holds is kept. */
export async function savePin({ id, photos: wanted, date, ...rest }: SavedPin, added: NewPhoto[] = []) {
  if (!db || !assets) throw new Error("no storage");
  const before = saved.get(id), photos: StoredPhoto[] = [];
  for (const { key, date } of wanted) {
    const fresh = added.find((p) => p.key === key), kept = before?.photos.find((p) => p.key === key);
    if (fresh) photos.push({ key, full: await upload(fresh.full), thumb: await upload(fresh.thumb), date: date ?? "" });
    else if (kept) photos.push({ ...kept, date: date ?? "" });
  }
  const next: Stored = { source: "map", demo: false, ...before, ...rest, date: date ?? "", photos, autoTitle: false, updatedAt: Date.now() };
  await db.doc(`mementos/${id}`).set(JSON.parse(JSON.stringify(next)));
  saved.set(id, next); refresh();
  await drop((before?.photos ?? []).filter((p) => !photos.some((q) => q.key === p.key)));
}
export async function getPin(id: string): Promise<SavedPin | undefined> { const s = saved.get(id); return (s && pinOf(id, s)) ?? undefined; }
export async function getPictures(_: string): Promise<{ full: Blob; thumb: Blob } | undefined> { return undefined; } // backups are for the full app
export async function getPhoto(key: string): Promise<{ url: string; release: () => void } | null> {
  const photo = [...saved.values()].flatMap((s) => s.photos).find((p) => p.key === key), url = picture(photo?.full ?? photo?.thumb);
  return url ? { url, release: () => {} } : null;
}
export async function deletePin(id: string) {
  if (!db) throw new Error("no storage");
  const photos = saved.get(id)?.photos ?? [];
  await db.doc(`mementos/${id}`).delete();
  saved.delete(id); refresh();
  await drop(photos);
}
export async function deleteEverything() { for (const id of [...saved.keys()]) await deletePin(id); }
