// Replaces src/lib/map-style.ts in the artifact: the same colors, drawn from the bundled country shapes.
import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

const TINTS = ["#ff7a5c", "#ffc233", "#6cc28a", "#f48fb1", "#f29a4a"], FONT = ["Atkinson Hyperlegible Next"];
const ink = { "text-color": "#1c2b33", "text-halo-color": "#ffffff", "text-halo-width": 1.6 };
const empty = { type: "geojson" as const, data: { type: "FeatureCollection" as const, features: [] } };
export const visitedFilter = (countries: string[]): ExpressionSpecification => ["in", ["get", "id"], ["literal", countries]];

export function mapStyle(visited: string[]): StyleSpecification {
  return {
    version: 8,
    projection: { type: "globe" },
    sky: { "sky-color": "#8fdcec", "horizon-color": "#e6f7f8", "fog-color": "#eef2ea", "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.9, 5, 0.6, 7, 0] },
    sources: { countries: { ...empty, attribution: "Natural Earth" }, "country-names": empty, towns: { ...empty, attribution: "GeoNames" } },
    layers: [
      { id: "sea", type: "background", paint: { "background-color": "#7fd0dd" } },
      { id: "land", type: "fill", source: "countries", paint: { "fill-color": "#eef2ea" } },
      { id: "visited", type: "fill", source: "countries", filter: visitedFilter(visited), paint: { "fill-color": ["match", ["get", "c"], 0, TINTS[0], 1, TINTS[1], 2, TINTS[2], 3, TINTS[3], TINTS[4]] } },
      { id: "country-line", type: "line", source: "countries", paint: { "line-color": "#6f8380", "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.5, 6, 1.4] } },
      { id: "town-dot", type: "circle", source: "towns", minzoom: 5, filter: [">", ["get", "pop"], ["step", ["zoom"], 1500000, 5, 500000, 6, 150000, 7, 60000, 8, 25000, 9, 8000, 10, 0]] as unknown as ExpressionSpecification, paint: { "circle-radius": 2.5, "circle-color": "#5b6f70", "circle-stroke-color": "#ffffff", "circle-stroke-width": 1 } },
      { id: "town", type: "symbol", source: "towns", minzoom: 3.5, filter: [">", ["get", "pop"], ["step", ["zoom"], 3000000, 5, 500000, 6, 150000, 7, 60000, 8, 25000, 9, 8000, 10, 0]] as unknown as ExpressionSpecification,
        layout: { "text-field": ["get", "name"], "text-font": FONT, "text-size": 14, "text-variable-anchor": ["top", "bottom", "left", "right"], "text-radial-offset": 0.5, "symbol-sort-key": ["-", 0, ["get", "pop"]] }, paint: ink },
      { id: "country", type: "symbol", source: "country-names", maxzoom: 8, layout: { "text-field": ["get", "name"], "text-font": FONT, "text-size": ["interpolate", ["linear"], ["zoom"], 1, 13, 6, 19], "text-max-width": 7, "text-padding": 8, "symbol-sort-key": ["-", 0, ["get", "size"]] }, paint: ink },
    ],
  };
}
