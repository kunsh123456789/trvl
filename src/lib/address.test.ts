import { expect, it } from "vitest";
import { readHit } from "./address";

it("turns an address into something readable", () => {
  expect(readHit({ lat: "51.5034", lon: "-0.1276", name: "", display_name: "10, Downing Street, Westminster, London, SW1A 2AA, United Kingdom", place_rank: 30, address: { house_number: "10", road: "Downing Street", country_code: "gb" } }))
    .toEqual({ name: "10 Downing Street", where: "Westminster, London, SW1A 2AA, United Kingdom", country: "GB", lat: 51.5034, lng: -0.1276, zoom: 17 });
  expect(readHit({ lat: "52.5", lon: "13.4", name: "Berlin", display_name: "Berlin, Deutschland", place_rank: 8, address: { country_code: "de" } })).toMatchObject({ name: "Berlin", where: "Deutschland", zoom: 7 });
});
