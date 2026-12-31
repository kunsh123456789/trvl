import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";

// The scrapbook palette from phase 1, freshened up and applied to street-level map data.
const LAND = "#eef2ea", WATER = "#7fd0dd", INK = "#1c2b33", HALO = "#ffffff", EDGE = "#9fb0ac";
const TINTS = ["#ff7a5c", "#ffc233", "#6cc28a", "#f48fb1", "#f29a4a"];
const REGULAR = ["Noto Sans Regular"], BOLD = ["Noto Sans Bold"], ITALIC = ["Noto Sans Italic"];
const NAME: ExpressionSpecification = ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]];

const byZoom = (...stops: number[]): ExpressionSpecification =>
  ["interpolate", ["exponential", 1.5], ["zoom"], ...stops] as unknown as ExpressionSpecification;
const oneOf = (field: string, ...values: string[]): ExpressionSpecification => ["in", ["get", field], ["literal", values]];
const tiles = (layer: string) => ({ source: "openmaptiles", "source-layer": layer });
const ink = (color = INK) => ({ "text-color": color, "text-halo-color": HALO, "text-halo-width": 1.6 });
const round = { "line-cap": "round", "line-join": "round" } as const;

const MAJOR = oneOf("class", "motorway", "trunk", "primary");
const MIDDLE = oneOf("class", "secondary", "tertiary");
const MINOR = oneOf("class", "minor", "service", "busway");

export const visitedFilter = (countries: string[]): ExpressionSpecification => ["in", ["get", "id"], ["literal", countries]];

export function mapStyle(visited: string[]): StyleSpecification {
  const layers: LayerSpecification[] = [
    { id: "land", type: "background", paint: { "background-color": LAND } },
    { id: "green", type: "fill", ...tiles("landcover"), filter: oneOf("class", "wood", "grass"), minzoom: 6, paint: { "fill-color": "#c6e3bd", "fill-opacity": byZoom(6, 0, 9, 0.6) } },
    { id: "sand", type: "fill", ...tiles("landcover"), filter: oneOf("class", "sand"), minzoom: 7, paint: { "fill-color": "#f8e8ba", "fill-opacity": 0.7 } },
    { id: "ice", type: "fill", ...tiles("landcover"), filter: oneOf("class", "ice"), paint: { "fill-color": "#ffffff", "fill-opacity": 0.85 } },
    { id: "park", type: "fill", ...tiles("park"), minzoom: 8, paint: { "fill-color": "#b5dcaa", "fill-opacity": 0.45 } },
    // Visited countries color in, then fade so streets stay readable. Water is drawn on top, which gives a crisp coast.
    { id: "visited", type: "fill", source: "countries", filter: visitedFilter(visited), maxzoom: 8,
      paint: { "fill-color": ["match", ["get", "c"], 0, TINTS[0], 1, TINTS[1], 2, TINTS[2], 3, TINTS[3], TINTS[4]], "fill-opacity": ["interpolate", ["linear"], ["zoom"], 4.5, 1, 8, 0], "fill-antialias": false } },
    { id: "water", type: "fill", ...tiles("water"), filter: ["!=", ["get", "brunnel"], "tunnel"], paint: { "fill-color": WATER } },
    { id: "river", type: "line", ...tiles("waterway"), filter: ["!=", ["get", "brunnel"], "tunnel"], minzoom: 7, layout: round, paint: { "line-color": WATER, "line-width": byZoom(7, 0.5, 14, 2, 18, 8) } },
    { id: "runway", type: "line", ...tiles("aeroway"), filter: oneOf("class", "runway", "taxiway"), minzoom: 11, paint: { "line-color": "#d5dbd8", "line-width": byZoom(11, 1, 16, 16) } },
    { id: "building", type: "fill", ...tiles("building"), minzoom: 14, maxzoom: 15, paint: { "fill-color": "#fbe6c6", "fill-outline-color": "#e5cda6" } },
    { id: "path", type: "line", ...tiles("transportation"), filter: oneOf("class", "path", "track"), minzoom: 14, paint: { "line-color": "#a3aca0", "line-width": byZoom(14, 0.7, 18, 3), "line-dasharray": [2, 1.5] } },
    { id: "minor-edge", type: "line", ...tiles("transportation"), filter: MINOR, minzoom: 13, layout: round, paint: { "line-color": "#cdd6d2", "line-width": byZoom(13, 1.2, 18, 17) } },
    { id: "middle-edge", type: "line", ...tiles("transportation"), filter: MIDDLE, minzoom: 10, layout: round, paint: { "line-color": "#c3cdc8", "line-width": byZoom(10, 1.2, 18, 24) } },
    { id: "major-edge", type: "line", ...tiles("transportation"), filter: MAJOR, minzoom: 6, layout: round, paint: { "line-color": "#e0a92a", "line-width": byZoom(6, 1, 10, 2.8, 18, 30) } },
    { id: "minor", type: "line", ...tiles("transportation"), filter: MINOR, minzoom: 13, layout: round, paint: { "line-color": "#ffffff", "line-width": byZoom(13, 0.6, 18, 14) } },
    { id: "middle", type: "line", ...tiles("transportation"), filter: MIDDLE, minzoom: 10, layout: round, paint: { "line-color": "#ffffff", "line-width": byZoom(10, 0.6, 18, 20) } },
    { id: "major", type: "line", ...tiles("transportation"), filter: MAJOR, minzoom: 6, layout: round, paint: { "line-color": "#ffd766", "line-width": byZoom(6, 0.5, 10, 1.8, 18, 26) } },
    { id: "rail", type: "line", ...tiles("transportation"), filter: oneOf("class", "rail"), minzoom: 11, paint: { "line-color": "#8f9a99", "line-width": byZoom(11, 0.6, 18, 3), "line-dasharray": [4, 2] } },
    { id: "region-line", type: "line", ...tiles("boundary"), filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]], minzoom: 4, paint: { "line-color": EDGE, "line-width": 0.7, "line-dasharray": [3, 2], "line-opacity": 0.7 } },
    { id: "country-line", type: "line", ...tiles("boundary"), filter: ["all", ["<=", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], paint: { "line-color": "#6f8380", "line-width": byZoom(0, 0.6, 6, 1.6, 12, 3) } },
    { id: "building-3d", type: "fill-extrusion", ...tiles("building"), minzoom: 15, filter: ["!=", ["get", "hide_3d"], true],
      paint: { "fill-extrusion-color": "#ffe9c9", "fill-extrusion-opacity": 0.95, "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 15, 0, 16, ["coalesce", ["get", "render_height"], 6]] } },
    { id: "water-name", type: "symbol", ...tiles("water_name"), minzoom: 2, layout: { "text-field": NAME, "text-font": ITALIC, "text-size": 13, "text-max-width": 7 }, paint: { "text-color": "#22626c", "text-halo-color": "#a9e0e8", "text-halo-width": 1 } },
    { id: "street-name", type: "symbol", ...tiles("transportation_name"), minzoom: 14, layout: { "text-field": NAME, "text-font": REGULAR, "text-size": byZoom(14, 11.5, 18, 15), "symbol-placement": "line" }, paint: ink() },
    { id: "sight-name", type: "symbol", ...tiles("poi"), minzoom: 15, filter: ["all", ["<=", ["get", "rank"], 20], oneOf("class", "attraction", "museum", "monument", "castle", "park", "railway", "place_of_worship", "art_gallery", "theatre", "zoo", "harbor", "beach")],
      layout: { "text-field": NAME, "text-font": ITALIC, "text-size": 13, "text-max-width": 8 }, paint: ink("#7d3510") },
    { id: "small-place", type: "symbol", ...tiles("place"), minzoom: 11, filter: oneOf("class", "village", "hamlet", "suburb", "neighbourhood", "quarter", "island"), layout: { "text-field": NAME, "text-font": REGULAR, "text-size": 13, "text-max-width": 8 }, paint: ink("#48575e") },
    { id: "town", type: "symbol", ...tiles("place"), minzoom: 7, filter: oneOf("class", "town"), layout: { "text-field": NAME, "text-font": REGULAR, "text-size": byZoom(7, 13, 14, 18), "symbol-sort-key": ["get", "rank"] }, paint: ink() },
    { id: "city", type: "symbol", ...tiles("place"), minzoom: 3.5, filter: oneOf("class", "city"), layout: { "text-field": NAME, "text-font": BOLD, "text-size": byZoom(4, 13, 12, 22), "symbol-sort-key": ["get", "rank"], "text-max-width": 8 }, paint: ink() },
    { id: "country", type: "symbol", ...tiles("place"), minzoom: 1, maxzoom: 9, filter: oneOf("class", "country"), layout: { "text-field": NAME, "text-font": BOLD, "text-size": byZoom(1, 12, 6, 19), "text-padding": byZoom(1, 14, 5, 4), "symbol-sort-key": ["get", "rank"], "text-max-width": 7 }, paint: ink() },
  ];
  return {
    version: 8,
    projection: { type: "globe" },
    light: { anchor: "map", color: "#ffffff", intensity: 0.22, position: [1.3, 200, 35] },
    sky: { "sky-color": "#8fdcec", "horizon-color": "#e6f7f8", "fog-color": "#eef2ea", "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.9, 5, 0.6, 7, 0] },
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      openmaptiles: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      countries: { type: "geojson", data: { type: "FeatureCollection", features: [] }, attribution: "Natural Earth" },
    },
    layers,
  };
}
