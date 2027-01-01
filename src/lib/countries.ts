import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { file } from "./platform";

export type Countries = FeatureCollection<Polygon | MultiPolygon, { id: string; c: number }>;
type Shapes = Topology<{ countries: GeometryCollection<{ c: number }> }>;

/** Keeps a border that crosses the date line in one piece by letting it run past 180°, instead of jumping across the whole map. */
function unwrap(ring: Position[]): Position[] {
  let turn = 0;
  const out = ring.map(([lng, lat], i) => {
    if (i) { const step = lng - ring[i - 1][0]; if (step > 180) turn -= 360; else if (step < -180) turn += 360; }
    return [lng + turn, lat];
  });
  // Antarctica goes all the way around, so it is closed off along the pole.
  if (turn) { const pole = out[0][1] < 0 ? -90 : 90; out.push([out[out.length - 1][0], pole], [out[0][0], pole], out[0]); }
  return out;
}
// The pole itself is stored as a ring with no area, which would turn Antarctica's coast into a hole.
const rings = (polygon: Position[][]) => polygon.filter((ring) => ring.some(([, lat]) => lat > -89)).map(unwrap);
const whole = (g: Polygon | MultiPolygon): Polygon | MultiPolygon => (g.type === "Polygon" ? { ...g, coordinates: rings(g.coordinates) } : { ...g, coordinates: g.coordinates.map(rings) });

export function readCountries(topology: Shapes): Countries {
  const all = feature(topology, topology.objects.countries);
  return { type: "FeatureCollection", features: all.features.filter((f) => f.geometry).map((f) => ({ ...f, geometry: whole(f.geometry as Polygon | MultiPolygon), properties: { ...f.properties, id: String(f.id ?? "") } }) as Feature<Polygon | MultiPolygon, { id: string; c: number }>) };
}

let loading: Promise<Countries> | null = null;
export function loadCountries(): Promise<Countries> {
  loading ??= fetch(file("data/world-50m.json"))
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
    if (properties.id && polygons.some(([outer, ...holes]) => [lng, lng + 360, lng - 360].some((x) => inRing(outer, lat, x) && !holes.some((h) => inRing(h, lat, x))))) return properties.id;
  }
  return "";
}
