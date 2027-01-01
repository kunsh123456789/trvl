import type { MapMemento, NewPhoto, SavedPin } from "./types";

export type Pictures = { full: Blob; thumb: Blob };
export type Status = "loading" | "ready" | "unavailable" | "offline";
/** A place mementos are kept: this device, or the person's account. Anything that saves or deletes throws if it didn't work. */
export type Store = {
  shelf: Shelf;
  savePin(pin: SavedPin, added?: NewPhoto[]): Promise<void>; // saves it as given, with any new pictures; pictures it no longer lists are deleted
  getPin(id: string): Promise<SavedPin | undefined>;
  getPictures(key: string): Promise<Pictures | undefined>;
  getPhoto(key: string): Promise<Blob | undefined>;
  deletePin(id: string): Promise<void>;
  deleteEverything(): Promise<void>;
};
export const EMPTY: MapMemento[] = [];

/** What's currently loaded, for the screens to follow. `begin` runs when something first looks. */
export function makeShelf(begin?: () => void) {
  let list = EMPTY;
  const view = { placed: EMPTY, unplaced: EMPTY, status: "loading" as Status, edits: 0 };
  const listeners = new Set<() => void>();
  const announce = () => { view.placed = list.filter((m) => !m.unplaced); view.unplaced = list.filter((m) => m.unplaced); listeners.forEach((l) => l()); };
  return {
    view,
    subscribe(l: () => void) { listeners.add(l); begin?.(); return () => { listeners.delete(l); }; },
    set(next: MapMemento[], status: Status) { list = [...next].sort((a, b) => a.createdAt - b.createdAt); view.status = status; announce(); },
    put(m: MapMemento) { view.edits++; list = list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? m : x)) : [...list, m]; announce(); },
    drop(id: string) { view.edits++; list = list.filter((m) => m.id !== id); announce(); },
    has: (id: string) => list.some((m) => m.id === id),
    ids: () => list.map((m) => m.id),
    photosOf: (id: string) => list.find((m) => m.id === id)?.photos ?? [],
  };
}
export type Shelf = ReturnType<typeof makeShelf>;
