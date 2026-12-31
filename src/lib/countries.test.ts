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
  const rows = parsePlaces(readFileSync("public/data/cities.csv", "utf8"));
  expect(nearestPlace(rows, 64.14, -21.9)).toMatchObject({ country: "IS" });
  expect(nearestPlace(rows, 30, -40)!.km).toBeGreaterThan(1000);
});
