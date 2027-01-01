import { file } from "./platform";

export type Place = { name: string; country: string; where: string; lat: number; lng: number; zoom?: number };

export const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const regions = new Intl.DisplayNames(["en"], { type: "region", fallback: "code" });
export const countryName = (code: string) => { try { return regions.of(code) ?? code; } catch { return code; } };

type Row = Place & { key: string; state: string };

/** Reads the bundled town list: name;country;lat;lng;population;state, biggest first. */
export function parsePlaces(csv: string): Row[] {
  return csv.split("\n").slice(1).filter(Boolean).map((line) => {
    const [name, country, lat, lng, , state = ""] = line.trimEnd().split(";");
    return { name, country, lat: Number(lat), lng: Number(lng), state, where: "", key: fold(name) };
  });
}

/** Finds towns by name. "Paris, France" or "Portland, ME" narrows it down. */
export function searchPlaces(rows: Row[], query: string, limit = 8): Place[] {
  const [name, where = ""] = query.split(",").map(fold);
  if (name.length < 2) return [];
  const exact: Row[] = [], starts: Row[] = [], inside: Row[] = [];
  for (const row of rows) {
    const at = row.key.indexOf(name);
    if (at < 0 || (at > 0 && !/[\s\-'’(]/.test(row.key[at - 1]))) continue;
    if (where && !fold(countryName(row.country)).startsWith(where) && !row.state.toLowerCase().startsWith(where)) continue;
    (row.key === name ? exact : at === 0 ? starts : inside).push(row);
  }
  return [...exact, ...starts, ...inside].slice(0, limit)
    .map(({ name, country, state, lat, lng }) => ({ name, country, lat, lng, where: [state, countryName(country)].filter(Boolean).join(", ") }));
}

/** The closest town, and how far away it is. */
export function nearestPlace(rows: Row[], lat: number, lng: number): (Row & { km: number }) | null {
  const shrink = Math.cos((lat * Math.PI) / 180);
  let best: Row | null = null, bestSquare = Infinity;
  for (const row of rows) {
    const dy = row.lat - lat;
    if (Math.abs(dy) > 2) continue;
    const turn = Math.abs(row.lng - lng), dx = Math.min(turn, 360 - turn) * shrink, square = dx * dx + dy * dy;
    if (square < bestSquare) { best = row; bestSquare = square; }
  }
  return best && { ...best, km: Math.sqrt(bestSquare) * 111.2 };
}

let loading: Promise<Row[]> | null = null;
export function loadPlaces(): Promise<Row[]> {
  loading ??= fetch(file("data/cities.csv"))
    .then((r) => { if (!r.ok) throw new Error(`places ${r.status}`); return r.text(); })
    .then(parsePlaces)
    .catch((e) => { loading = null; throw e; });
  return loading;
}
