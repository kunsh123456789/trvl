import { useSyncExternalStore } from "react";
import { byDate, readPin } from "./mementos";
import { countryName } from "./places";
import type { MapMemento, NewPhoto, SavedPin } from "./types";

/**
 * The person's own mementos, kept on this device until accounts exist (then they move to the server).
 * Pictures sit in their own store under their own key, never inside the memento's record.
 */
type Pictures = { full: Blob; thumb: Blob };

const EMPTY: MapMemento[] = [];
let list: MapMemento[] = EMPTY, placed = EMPTY, unplaced = EMPTY, status: "loading" | "ready" | "unavailable" = "loading", started = false;
const thumbs = new Map<string, string>();
const listeners = new Set<() => void>();
const announce = () => {
  placed = list.filter((m) => !m.unplaced); unplaced = list.filter((m) => m.unplaced);
  listeners.forEach((l) => l());
};

let opening: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((ok, no) => {
    const request = indexedDB.open("pins", 1);
    request.onupgradeneeded = () => { request.result.createObjectStore("pins", { keyPath: "id" }); request.result.createObjectStore("photos"); };
    request.onsuccess = () => { request.result.onclose = () => { opening = null; }; ok(request.result); };
    request.onerror = () => no(request.error);
  }).catch((e) => { opening = null; throw e; });
  return opening;
}
const answer = <T,>(request: IDBRequest<T>) => new Promise<T>((ok, no) => { request.onsuccess = () => ok(request.result); request.onerror = () => no(request.error); });
/** Everything in one go: either all of it is saved or none is. */
async function change(work: (pins: IDBObjectStore, photos: IDBObjectStore) => void) {
  const tx = (await open()).transaction(["pins", "photos"], "readwrite");
  await new Promise<void>((ok, no) => {
    tx.oncomplete = () => ok(); tx.onabort = tx.onerror = () => no(tx.error ?? new Error("not saved"));
    work(tx.objectStore("pins"), tx.objectStore("photos"));
  });
}
const shown = (pin: SavedPin): MapMemento => {
  const photos = byDate(pin.photos).map((p) => ({ ...p, thumb: thumbs.get(p.key) ?? null }));
  return { ...pin, lat: pin.lat ?? 0, lng: pin.lng ?? 0, unplaced: pin.lat === null, countryName: pin.country ? countryName(pin.country) : "", photos, thumb: photos.at(-1)?.thumb ?? null, demo: false };
};
const store = async (name: "pins" | "photos") => (await open()).transaction(name).objectStore(name);

async function load() {
  try {
    const pins = (await answer((await store("pins")).getAll() as IDBRequest<unknown[]>)).flatMap((raw) => readPin(raw) ?? []);
    for (const { key } of pins.flatMap((p) => p.photos)) {
      const pictures = await answer((await store("photos")).get(key) as IDBRequest<Pictures | undefined>);
      if (pictures) thumbs.set(key, URL.createObjectURL(pictures.thumb));
    }
    list = pins.sort((a, b) => a.createdAt - b.createdAt).map(shown);
    status = "ready";
  } catch { status = "unavailable"; }
  announce();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) { started = true; void load(); }
  return () => { listeners.delete(listener); };
}
export const useMyPins = () => useSyncExternalStore(subscribe, () => placed, () => EMPTY);
/** Mementos that still need a location. */
export const useUnplaced = () => useSyncExternalStore(subscribe, () => unplaced, () => EMPTY);
export const usePinStatus = () => useSyncExternalStore(subscribe, () => status, () => "loading" as const);

const forget = (keys: string[]) => { for (const key of keys) { const url = thumbs.get(key); thumbs.delete(key); if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); } };
/**
 * Saves a memento exactly as given, along with any new pictures. Pictures it no longer lists are deleted.
 * Throws if it couldn't be saved, so the form can say so and keep what was typed.
 */
export async function savePin(pin: SavedPin, added: NewPhoto[] = []) {
  const keep = new Set(pin.photos.map((p) => p.key));
  const dropped = (list.find((m) => m.id === pin.id)?.photos ?? []).map((p) => p.key).filter((key) => !keep.has(key));
  await change((pins, photos) => {
    pins.put(pin);
    for (const { key, full, thumb } of added) photos.put({ full, thumb }, key);
    for (const key of dropped) photos.delete(key);
  });
  for (const { key, thumb } of added) thumbs.set(key, URL.createObjectURL(thumb));
  list = list.some((m) => m.id === pin.id) ? list.map((m) => (m.id === pin.id ? shown(pin) : m)) : [...list, shown(pin)];
  announce(); forget(dropped);
  void navigator.storage?.persist?.().catch(() => false); // ask the browser not to clear it when space runs low
}
export async function getPin(id: string) { return readPin(await answer((await store("pins")).get(id) as IDBRequest<unknown>)) ?? undefined; }
export async function getPictures(key: string) { return answer((await store("photos")).get(key) as IDBRequest<Pictures | undefined>); }
/** An address for the full picture, and how to let go of it. */
export async function getPhoto(key: string): Promise<{ url: string; release: () => void } | null> {
  const blob = (await getPictures(key))?.full;
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  return { url, release: () => URL.revokeObjectURL(url) };
}
export async function deletePin(id: string) {
  const keys = (list.find((m) => m.id === id)?.photos ?? []).map((p) => p.key);
  await change((pins, photos) => { pins.delete(id); for (const key of keys) photos.delete(key); });
  list = list.filter((m) => m.id !== id); announce(); forget(keys);
}
export async function deleteEverything() {
  await change((pins, photos) => { pins.clear(); photos.clear(); });
  list = EMPTY; announce(); forget([...thumbs.keys()]);
}
