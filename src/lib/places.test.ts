import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parsePlaces, searchPlaces } from "./places";

const rows = parsePlaces(readFileSync("public/data/cities.csv", "utf8"));

it("finds towns, biggest first, whatever the accents", () => {
  expect(searchPlaces(rows, "paris")[0]).toMatchObject({ name: "Paris", country: "FR", where: "France" });
  expect(searchPlaces(rows, "zurich")[0]).toMatchObject({ country: "CH" });
});
it("narrows by country, and ignores very short searches", () => {
  expect(searchPlaces(rows, "paris, united states")[0].country).toBe("US");
  expect(searchPlaces(rows, "p")).toEqual([]);
});
