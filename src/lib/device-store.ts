import { readPin, showPin } from "./mementos";
import { makeShelf, type Pictures, type Store } from "./store";
import type { NewPhoto, SavedPin } from "./types";

// Mementos kept on this device, for anyone without an account. Pictures sit in their own store under their own key,
// never inside the memento's record.
const shelf = makeShelf(() => { loading ??= load(); });
const thumbs = new Map<string, string>();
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
const shown = (pin: SavedPin) => showPin(pin, (key) => thumbs.get(key) ?? null);
const store = async (name: "pins" | "photos") => (await open()).transaction(name).objectStore(name);

let loading: Promise<void> | null = null;
async function load() {
  try {
    const pins = (await answer((await store("pins")).getAll() as IDBRequest<unknown[]>)).flatMap((raw) => readPin(raw) ?? []);
    for (const { key } of pins.flatMap((p) => p.photos)) {
      const pictures = await answer((await store("photos")).get(key) as IDBRequest<Pictures | undefined>);
      if (pictures) thumbs.set(key, URL.createObjectURL(pictures.thumb));
    }
    shelf.set(pins.map(shown), "ready");
  } catch { shelf.set([], "unavailable"); }
}
const forget = (keys: string[]) => { for (const key of keys) { const url = thumbs.get(key); thumbs.delete(key); if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); } };
/**
 * Saves a memento exactly as given, along with any new pictures. Pictures it no longer lists are deleted.
 * Throws if it couldn't be saved, so the form can say so and keep what was typed.
 */
async function savePin(pin: SavedPin, added: NewPhoto[] = []) {
  const keep = new Set(pin.photos.map((p) => p.key));
  const dropped = shelf.photosOf(pin.id).map((p) => p.key).filter((key) => !keep.has(key));
  await change((pins, photos) => {
    pins.put(pin);
    for (const { key, full, thumb } of added) photos.put({ full, thumb }, key);
    for (const key of dropped) photos.delete(key);
  });
  for (const { key, thumb } of added) thumbs.set(key, URL.createObjectURL(thumb));
  shelf.put(shown(pin)); forget(dropped);
  void navigator.storage?.persist?.().catch(() => false); // ask the browser not to clear it when space runs low
}

export const deviceStore: Store = {
  shelf, savePin,
  async getPin(id) { return readPin(await answer((await store("pins")).get(id) as IDBRequest<unknown>)) ?? undefined; },
  async getPictures(key) { return answer((await store("photos")).get(key) as IDBRequest<Pictures | undefined>); },
  async getPhoto(key) { return (await this.getPictures(key))?.full; },
  async deletePin(id) {
    const keys = shelf.photosOf(id).map((p) => p.key);
    await change((pins, photos) => { pins.delete(id); for (const key of keys) photos.delete(key); });
    shelf.drop(id); forget(keys);
  },
  async deleteEverything() {
    await change((pins, photos) => { pins.clear(); photos.clear(); });
    shelf.set([], "ready"); forget([...thumbs.keys()]);
  },
};
