import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { countryAt, readCountries } from "./countries";
import { nearestPlace, parsePlaces } from "./places";

it("knows which country and town a spot is in", () => {
  const countries = readCountries(JSON.parse(readFileSync("public/data/world-50m.json", "utf8")));
  expect(countryAt(countries, 48.86, 2.35)).toBe("FR");
  expect(countryAt(countries, 35.01, 135.77)).toBe("JP");
  expect(countryAt(countries, -29.6, 28.2)).toBe("LS"); // a country inside another
  expect(countryAt(countries, 30, -40)).toBe("");
  // Both sides of the date line, and the pole.
  expect(countryAt(countries, 66.5, -173)).toBe("RU");
  expect(countryAt(countries, 66.5, 175)).toBe("RU");
  expect(countryAt(countries, 75, -40)).toBe("GL");
  expect(countryAt(countries, 82, 0)).toBe("");
  expect(countryAt(countries, -85, 10)).toBe("AQ");
  for (const f of countries.features) for (const poly of f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) for (const ring of poly)
    ring.forEach((p, i) => { if (i && Math.abs(p[1]) < 89) expect(Math.abs(p[0] - ring[i - 1][0])).toBeLessThan(180); });
  const rows = parsePlaces(readFileSync("public/data/cities.csv", "utf8"));
  expect(nearestPlace(rows, 64.14, -21.9)).toMatchObject({ country: "IS" });
  expect(nearestPlace(rows, 30, -40)!.km).toBeGreaterThan(1000);
});
