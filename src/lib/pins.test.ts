import { describe, expect, it } from "vitest";
import { niceDate } from "./dates";
import { DEMO_TRIP } from "./demo";
import { angle, globeRadius, groupPins, isSameSpot, zoomForRadius } from "./pins";

describe("pins", () => {
  it("measures distance on the globe, across the date line too", () => {
    expect(angle({ lat: 0, lng: 0 }, { lat: 0, lng: 90 })).toBeCloseTo(Math.PI / 2);
    expect(angle({ lat: 0, lng: 179 }, { lat: 0, lng: -179 })).toBeCloseTo((2 * Math.PI) / 180);
  });
  it("groups pins when far out and separates them when close", () => {
    expect(groupPins(DEMO_TRIP, 120).length).toBeLessThan(DEMO_TRIP.length);
    expect(groupPins(DEMO_TRIP, 5000)).toHaveLength(DEMO_TRIP.length);
  });
  it("never loses a pin", () => {
    for (const r of [50, 200, 900, 1e6]) expect(groupPins(DEMO_TRIP, r).flatMap((g) => g.items)).toHaveLength(DEMO_TRIP.length);
  });
  it("knows when a group shares one spot", () => {
    const a = { id: "a", lat: 48.8584, lng: 2.2945 };
    expect(isSameSpot([a, { ...a, id: "b" }], 18)).toBe(true);
    expect(isSameSpot([a, { id: "b", lat: 48.861, lng: 2.3358 }], 18)).toBe(false);
  });
  it("converts between zoom and size", () => {
    expect(globeRadius(zoomForRadius(230, 40), 40)).toBeCloseTo(230);
  });
});

describe("dates", () => {
  it("formats without shifting the day", () => expect(niceDate("2016-05-01")).toBe("1 May 2016"));
  it("copes with missing or bad dates", () => {
    expect(niceDate(null)).toBe("No date");
    expect(niceDate("2016-13-01")).toBe("No date");
  });
});
