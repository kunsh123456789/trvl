import type { Place } from "./places";

/**
 * Street addresses, from OpenStreetMap's Nominatim service. Its rules (operations.osmfoundation.org/policies/nominatim):
 * at most one request a second, results kept rather than asked for again, and never search-as-you-type.
 * So this only runs when the person presses search. A public launch needs a paid or self-hosted service instead.
 */
type Hit = { lat: string; lon: string; name?: string; display_name: string; place_rank?: number; address?: Record<string, string> };
const known = new Map<string, Place[]>();
let queue: Promise<unknown> = Promise.resolve(), last = 0;

export function readHit(hit: Hit): Place {
  const a = hit.address ?? {}, parts = hit.display_name.split(", ");
  const rank = hit.place_rank ?? 30, zoom = rank >= 26 ? 17 : rank >= 16 ? 13 : rank >= 8 ? 7 : 4.5;
  // "10, Downing Street" reads better as "10 Downing Street"; some countries put the number second already.
  const numbered = !hit.name && !!a.house_number && parts[0] === a.house_number && parts.length > 1;
  const name = numbered ? `${parts[0]} ${parts[1]}` : hit.name || parts[0];
  const rest = parts.slice(numbered ? 2 : 1).filter((p) => p !== name);
  return { name, where: rest.join(", "), country: (a.country_code ?? "").toUpperCase(), lat: Number(hit.lat), lng: Number(hit.lon), zoom };
}

export function searchAddresses(query: string): Promise<Place[]> {
  const q = query.trim().replace(/\s+/g, " "), key = q.toLowerCase();
  const kept = known.get(key);
  if (kept) return Promise.resolve(kept);
  const run = queue.then(async () => {
    const pause = last + 1100 - Date.now();
    if (pause > 0) await new Promise((r) => setTimeout(r, pause));
    last = Date.now();
    const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: "jsonv2", addressdetails: "1", limit: "8" })}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`addresses ${response.status}`);
    const places = ((await response.json()) as Hit[]).map(readHit);
    known.set(key, places);
    return places;
  });
  queue = run.catch(() => {});
  return run;
}
