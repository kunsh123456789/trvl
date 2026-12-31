import { expect, it } from "vitest";
import { parseHome } from "./home";

it("reads a saved home and rejects anything damaged", () => {
  expect(parseHome('{"lat":51.5,"lng":-0.1}')).toEqual({ lat: 51.5, lng: -0.1 });
  for (const bad of [null, "", "{", "5", '{"lat":95,"lng":0}', '{"lat":"1","lng":2}']) expect(parseHome(bad)).toBeNull();
});
