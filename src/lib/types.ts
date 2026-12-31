export type MapMemento = {
  id: string;
  title: string;
  date: string | null; // YYYY-MM-DD
  place: string;
  country: string; // ISO two-letter code
  countryName: string;
  lat: number;
  lng: number;
  thumb: string;
  photo: string;
  demo: boolean;
};
