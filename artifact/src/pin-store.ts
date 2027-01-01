// Replaces src/lib/pin-store.ts in the artifact. Details go to the page's private database and photos to its file
// storage, in the same shape the first version used, so everything saved then is still here.
import { useSyncExternalStore } from "react";
import { countryName } from "@/lib/places";
import type { MapMemento } from "@/lib/types";

export type SavedPin = { id: string; title: string; story: string; date: string | null; lat: number; lng: number; place: string; country: string; hasPhoto: boolean; createdAt: number };
type Pictures = { full: Blob; thumb: Blob };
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
let placed = EMPTY, unplaced = EMPTY, status: "loading" | "ready" | "unavailable" = "loading", started = false;
let db: Db | null = null, assets: Assets | null = null;
const listeners = new Set<() => void>();

const picture = (id?: string | null) => (id ? `/_blob/${encodeURIComponent(id)}` : null);
// A memento can hold several photos of the same place; show the newest.
const best = (s: Stored) => [...s.photos].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))[0] as StoredPhoto | undefined;
function shown(id: string, s: Stored): MapMemento {
  const photo = best(s), country = s.country ?? "", nowhere = s.lat == null || s.lng == null;
  return { id, title: s.title || "Untitled", story: s.story ?? "", date: s.date || null, place: s.place ?? "", country, countryName: country ? countryName(country) : "", lat: s.lat ?? 0, lng: s.lng ?? 0, thumb: picture(photo?.thumb ?? photo?.full), photo: null, hasPhoto: !!photo, demo: false, unplaced: nowhere };
}
function refresh() {
  const all = [...saved].sort((a, b) => (a[1].createdAt ?? 0) - (b[1].createdAt ?? 0)).map(([id, s]) => shown(id, s));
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

const uploaded = new WeakMap<Blob, string>(); // so trying again never uploads the same picture twice
async function upload(blob: Blob) {
  const id = uploaded.get(blob) ?? (await assets!.upload(blob, { type: "image/jpeg" })).id;
  uploaded.set(blob, id);
  return id;
}
/** Throws if it couldn't be saved, so the form can say so and keep what was typed. */
export async function savePin({ id, hasPhoto: _, date, ...rest }: SavedPin, pictures?: Pictures | null) {
  if (!db || !assets) throw new Error("no storage");
  const before = saved.get(id), photos = [...(before?.photos ?? [])];
  if (pictures) photos.push({ key: crypto.randomUUID(), full: await upload(pictures.full), thumb: await upload(pictures.thumb), date: date ?? "" });
  const next: Stored = { tags: [], source: "map", demo: false, ...before, ...rest, date: date ?? "", photos, autoTitle: false, updatedAt: Date.now() };
  await db.doc(`mementos/${id}`).set(JSON.parse(JSON.stringify(next)));
  saved.set(id, next); refresh();
}
export async function getPin(id: string): Promise<SavedPin | undefined> {
  const s = saved.get(id);
  return s && { id, title: s.title ?? "", story: s.story ?? "", date: s.date || null, lat: s.lat ?? 0, lng: s.lng ?? 0, place: s.place ?? "", country: s.country ?? "", hasPhoto: s.photos.length > 0, createdAt: s.createdAt ?? Date.now() };
}
export async function getPhoto(id: string): Promise<{ url: string; release: () => void } | null> {
  const s = saved.get(id), photo = s && best(s), url = picture(photo?.full ?? photo?.thumb);
  return url ? { url, release: () => {} } : null;
}
export async function deletePin(id: string) {
  if (!db) throw new Error("no storage");
  const photos = saved.get(id)?.photos ?? [];
  await db.doc(`mementos/${id}`).delete();
  saved.delete(id); refresh();
  // Only once the details are gone are the pictures themselves removed.
  for (const p of photos) for (const asset of [p.full, p.thumb]) if (asset) await assets?.delete(asset).catch(() => {});
}
