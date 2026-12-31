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
};
export type Spot = { lat: number; lng: number };
