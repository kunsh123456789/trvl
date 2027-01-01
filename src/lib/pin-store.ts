import { useSyncExternalStore } from "react";
import { countryName } from "./places";
import type { MapMemento } from "./types";

/**
 * The person's own pins, kept on this device until accounts exist (stage 2 and 3 move them to the server).
 * Photos sit in their own store, never inside the pin's record.
 */
export type SavedPin = { id: string; title: string; story: string; date: string | null; lat: number; lng: number; place: string; country: string; hasPhoto: boolean; createdAt: number };
type Pictures = { full: Blob; thumb: Blob };

const EMPTY: MapMemento[] = [];
let list: MapMemento[] = EMPTY, status: "loading" | "ready" | "unavailable" = "loading", started = false;
const thumbs = new Map<string, string>();
const listeners = new Set<() => void>();
const announce = () => listeners.forEach((l) => l());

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
const shown = (pin: SavedPin): MapMemento => ({ ...pin, countryName: pin.country ? countryName(pin.country) : "", thumb: thumbs.get(pin.id) ?? null, photo: null, demo: false });

async function load() {
  try {
    const db = await open();
    const pins = await answer(db.transaction("pins").objectStore("pins").getAll() as IDBRequest<SavedPin[]>);
    for (const pin of pins) if (pin.hasPhoto) {
      const pictures = await answer(db.transaction("photos").objectStore("photos").get(pin.id) as IDBRequest<Pictures | undefined>);
      if (pictures) thumbs.set(pin.id, URL.createObjectURL(pictures.thumb));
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
export const useMyPins = () => useSyncExternalStore(subscribe, () => list, () => EMPTY);
/** Mementos that still need a location. Every pin made in this app has one. */
export const useUnplaced = (): MapMemento[] => EMPTY;
export const usePinStatus = () => useSyncExternalStore(subscribe, () => status, () => "loading" as const);

/** Throws if it couldn't be saved, so the form can say so and keep what was typed. */
export async function savePin(pin: SavedPin, pictures?: Pictures | null) {
  await change((pins, photos) => { pins.put(pin); if (pictures) photos.put({ full: pictures.full, thumb: pictures.thumb }, pin.id); });
  if (pictures) thumbs.set(pin.id, URL.createObjectURL(pictures.thumb));
  list = list.some((m) => m.id === pin.id) ? list.map((m) => (m.id === pin.id ? shown(pin) : m)) : [...list, shown(pin)];
  announce();
  void navigator.storage?.persist?.().catch(() => false); // ask the browser not to clear it when space runs low
}
export async function getPin(id: string) { return answer((await open()).transaction("pins").objectStore("pins").get(id) as IDBRequest<SavedPin | undefined>); }
/** An address for the full picture, and how to let go of it. */
export async function getPhoto(id: string): Promise<{ url: string; release: () => void } | null> {
  const blob = (await answer((await open()).transaction("photos").objectStore("photos").get(id) as IDBRequest<Pictures | undefined>))?.full;
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  return { url, release: () => URL.revokeObjectURL(url) };
}
export async function deletePin(id: string) {
  await change((pins, photos) => { pins.delete(id); photos.delete(id); });
  const url = thumbs.get(id);
  list = list.filter((m) => m.id !== id); thumbs.delete(id); announce();
  if (url) URL.revokeObjectURL(url);
}
