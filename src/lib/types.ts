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
  thumb: string | null; // image addresses; null when there's no photo
  photo: string | null; // null for the person's own photos, which load when opened
  hasPhoto: boolean;
  demo: boolean;
  unplaced?: boolean; // still needs a location, so it isn't on the map
};
export type Spot = { lat: number; lng: number };
