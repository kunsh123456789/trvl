import { isAtLeast } from "./dates";
import { expect, it } from "vitest";
import { allTags, beenHere, byDate, findMementos, parseTags, readPin } from "./mementos";
import type { MapMemento } from "./types";

const m = (over: Partial<MapMemento>): MapMemento => ({ id: "a", title: "Soup", story: "", date: "2019-04-03", place: "Kyoto", country: "JP", countryName: "Japan", lat: 35, lng: 135.77, tags: [], photos: [], thumb: null, createdAt: 0, demo: false, ...over });

it("tidies and counts tags", () => {
  expect(parseTags(" food, #Family ,FOOD,, two  words")).toEqual(["food", "Family", "two words"]);
  expect(allTags([m({ tags: ["rain", "Food"] }), m({ tags: ["food"] })])).toEqual(["Food", "rain"]);
});
it("finds mementos by any words, and by tag", () => {
  const all = [m({ id: "1", tags: ["Food"] }), m({ id: "2", title: "Café", countryName: "France", place: "Paris" })];
  expect(findMementos(all, "japan 2019", null).map((x) => x.id)).toEqual(["1"]);
  expect(findMementos(all, "cafe", null).map((x) => x.id)).toEqual(["2"]);
  expect(findMementos(all, "", "food").map((x) => x.id)).toEqual(["1"]);
});
it("knows you've been here within 100 m, but not today or from a vague location", () => {
  const at = (meters: number, accuracy = 20) => ({ lat: 35 + meters / 111195, lng: 135.77, accuracy });
  const now = 1e12, today = "2026-01-02";
  expect(beenHere([m({})], at(95), today, now)?.id).toBe("a");
  expect(beenHere([m({})], at(110), today, now)).toBeNull();
  expect(beenHere([m({})], at(10, 900), today, now)).toBeNull();
  expect(beenHere([m({ date: today })], at(10), today, now)).toBeNull();
  expect(beenHere([m({ createdAt: now - 1000 })], at(10), today, now)).toBeNull();
  expect(beenHere([m({ demo: true })], at(10), today, now)).toBeNull();
});
it("reads older and damaged records safely", () => {
  expect(readPin({ id: "x", title: "Old", date: "2019-04-03", lat: 1, lng: 2, hasPhoto: true })).toMatchObject({ photos: [{ key: "x", date: "2019-04-03" }], tags: [], lat: 1 });
  expect(readPin({ id: "x", lat: 999, lng: 2, tags: [1, "a"], country: "<b>", date: "soon" })).toMatchObject({ lat: null, lng: null, tags: ["a"], country: "", date: null, title: "Untitled" });
  expect(readPin({ title: "no id" })).toBeNull();
  expect(byDate([{ key: "n", date: "2020-01-01" }, { key: "t", date: "2010-01-01" }]).map((p) => p.key)).toEqual(["t", "n"]);
});

it("the age check turns on the birthday itself", () => {
  expect(isAtLeast(13, "2014-01-01", "2027-01-01")).toBe(true);
  expect(isAtLeast(13, "2014-01-02", "2027-01-01")).toBe(false);
  expect(isAtLeast(13, "2012-02-29", "2025-03-01")).toBe(true);
  for (const bad of ["", "soon", "0014-01-01"]) expect(isAtLeast(13, bad, "2027-01-01")).toBe(false);
});
