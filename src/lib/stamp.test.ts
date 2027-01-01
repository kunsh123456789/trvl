import { expect, it } from "vitest";
import { stampSvg } from "./stamp";

it("escapes whatever a person typed, for every stamp shape", () => {
  const shapes = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const svg = stampSvg({ id: `x${i}`, title: `<img src=x onerror=1>"'`, date: "2016-05-01", countryName: "Peru" });
    expect(svg).not.toContain("<img");
    expect(svg).toContain("1 MAY 2016");
    shapes.add(svg.match(/<g fill[^>]*><(\w+)/)![1]);
  }
  expect(shapes.size).toBe(4);
});
