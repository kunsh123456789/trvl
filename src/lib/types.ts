/** One picture of a place. `url` is only set for the demo; the person's own pictures load when opened. */
export type ShownPhoto = { key: string; date: string | null; thumb: string | null; url?: string };
export type MapMemento = {
  id: string;
  title: string;
  story: string;
  date: string | null; // YYYY-MM-DD
  place: string;
  country: string; // ISO two-letter code, or "" at sea
  countryName: string;
  lat: number;
  lng: number;
  tags: string[];
  photos: ShownPhoto[]; // oldest first
  thumb: string | null; // the newest photo's small copy
  createdAt: number;
  demo: boolean;
  unplaced?: boolean; // still needs a location, so it isn't on the map
};
export type Spot = { lat: number; lng: number };

/** What is stored for a memento. Pictures are kept apart and only named here. */
export type PhotoInfo = { key: string; date: string | null };
export type SavedPin = { id: string; title: string; story: string; date: string | null; lat: number | null; lng: number | null; place: string; country: string; tags: string[]; photos: PhotoInfo[]; createdAt: number };
export type NewPhoto = { key: string; full: Blob; thumb: Blob };
