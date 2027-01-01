// Replaces src/lib/platform.ts in the artifact, which can't load anything from map or address servers.
import type { GeoJSONSource, Map } from "maplibre-gl";

export const FULL_APP: string | null = "https://trvl-pied.vercel.app";
export const file = (path: string) => new URL(path, document.baseURI).href;
export const WORKER = "vendor/maplibre-gl-worker.js";
export const VIEW = { maxZoom: 12, spotZoom: 8, townZoom: 9, spotTilt: 0, streetsFrom: 99 };
export const TILE_SOURCE = "none";
export const SAVED_WHERE = "Saved privately with this page, in your Claude account.";
export const DEVICE_FEATURES = false;
export const ACCOUNTS: { url: string; key: string } | null = null;
export const DEMO_STARTS_HIDDEN = true;

/** Country and town names, made from the app's own lists. */
export async function afterMapLoads(map: Map) {
  const [towns, countries] = await Promise.all([fetch(file("data/cities.csv")).then((r) => r.text()), fetch(file("data/labels.json")).then((r) => r.json())]);
  const features = towns.split("\n").slice(1, 40001).flatMap((line) => {
    const [name, , lat, lng, pop] = line.split(";");
    return name ? [{ type: "Feature" as const, properties: { name, pop: Number(pop) }, geometry: { type: "Point" as const, coordinates: [Number(lng), Number(lat)] } }] : [];
  });
  map.getSource<GeoJSONSource>("towns")?.setData({ type: "FeatureCollection", features });
  map.getSource<GeoJSONSource>("country-names")?.setData(countries);
}
