import { countryAt, loadCountries } from "./countries";
import { loadPlaces, nearestPlace } from "./places";
import type { Spot } from "./types";

/** What to call a spot: the closest town and the country it's in. Works, with less detail, if a list didn't load. */
export async function describe({ lat, lng }: Spot): Promise<{ place: string; country: string }> {
  const [rows, countries] = await Promise.all([loadPlaces().catch(() => null), loadCountries().catch(() => null)]);
  const near = rows && nearestPlace(rows, lat, lng);
  const country = (countries && countryAt(countries, lat, lng)) || (near && near.km < 60 ? near.country : "");
  return { country, place: near && near.km < 80 ? (near.km < 12 ? near.name : `Near ${near.name}`) : country ? "" : "Open water" };
}
