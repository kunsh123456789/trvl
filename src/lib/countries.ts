import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";

export type Countries = FeatureCollection<Polygon | MultiPolygon, { id: string; c: number }>;
type Shapes = Topology<{ countries: GeometryCollection<{ c: number }> }>;

export function readCountries(topology: Shapes): Countries {
  const all = feature(topology, topology.objects.countries);
  return { type: "FeatureCollection", features: all.features.filter((f) => f.geometry).map((f) => ({ ...f, properties: { ...f.properties, id: String(f.id ?? "") } }) as Feature<Polygon | MultiPolygon, { id: string; c: number }>) };
}

let loading: Promise<Countries> | null = null;
export function loadCountries(): Promise<Countries> {
  loading ??= fetch("/data/world-50m.json")
    .then((r) => { if (!r.ok) throw new Error(`countries ${r.status}`); return r.json(); })
    .then(readCountries)
    .catch((e) => { loading = null; throw e; });
  return loading;
}

function inRing(ring: Position[], lat: number, lng: number) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j];
    if (ay > lat !== by > lat && lng < ((bx - ax) * (lat - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
export function countryAt(countries: Countries, lat: number, lng: number): string {
  for (const { geometry, properties } of countries.features) {
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    if (properties.id && polygons.some(([outer, ...holes]) => inRing(outer, lat, lng) && !holes.some((h) => inRing(h, lat, lng)))) return properties.id;
  }
  return "";
}
