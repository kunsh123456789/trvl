"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { GeoJSONSource, Map as MapLibre, Marker, setWorkerUrl } from "maplibre-gl";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { mapStyle, visitedFilter } from "@/lib/map-style";
import { angle, globeRadius, groupPins, isSameSpot, zoomForRadius, type PinGroup } from "@/lib/pins";
import type { MapMemento } from "@/lib/types";
import { Icon } from "./Icon";

const MAX_ZOOM = 18.5, STREET_ZOOM = 16.6, STREETS_FROM = 13, STREET_TILT = 52;
export type TravelMapHandle = { showStreets: (memento: MapMemento) => void };
// Where the map was left, so switching pages and back doesn't lose your place.
let lastView: { center: [number, number]; zoom: number; pitch: number } | null = null;

async function loadCountries() {
  const response = await fetch("/data/world-50m.json");
  if (!response.ok) throw new Error(`countries ${response.status}`);
  const topology = (await response.json()) as Topology<{ countries: GeometryCollection<{ c: number }> }>;
  const all = feature(topology, topology.objects.countries);
  for (const f of all.features) f.properties = { ...f.properties, id: f.id } as { c: number };
  return all;
}

function pinElement(group: PinGroup<MapMemento>, onTap: () => void) {
  const first = group.items[0], many = group.items.length > 1;
  const button = document.createElement("button");
  button.type = "button";
  button.className = many ? "pin pin-many" : "pin";
  for (const item of group.items.slice(0, many ? 2 : 1).reverse()) {
    const img = document.createElement("img");
    img.src = item.thumb; img.alt = ""; img.draggable = false;
    button.append(img);
  }
  if (many) {
    const count = document.createElement("span");
    count.textContent = String(group.items.length);
    button.append(count);
  }
  button.addEventListener("click", (e) => { e.stopPropagation(); onTap(); });
  return { button, label: many ? `${group.items.length} mementos near ${first.place}` : first.title };
}

/** The zoom that fits the whole globe between the floating header and the dock. */
const wholeGlobe = (box: HTMLElement, lat: number) => zoomForRadius(Math.min(box.clientWidth * 0.6, (box.clientHeight - 230) * 0.5), lat);

export function TravelMap({ mementos, onOpen, ref }: { mementos: MapMemento[]; onOpen: (items: MapMemento[]) => void; ref?: Ref<TravelMapHandle> }) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed" | "unsupported">("loading");
  const [attempt, setAttempt] = useState(0);
  const [streets, setStreets] = useState((lastView?.zoom ?? 0) >= STREETS_FROM);

  const showStreets = useCallback((m: MapMemento) => {
    mapRef.current?.flyTo({ center: [m.lng, m.lat], zoom: STREET_ZOOM, pitch: STREET_TILT, maxDuration: 5000 });
  }, []);
  useImperativeHandle(ref, () => ({ showStreets }), [showStreets]);
  const nearestStreets = () => {
    const map = mapRef.current;
    if (!map || !mementos.length) return;
    const c = map.getCenter();
    showStreets(mementos.reduce((a, b) => (angle(b, c) < angle(a, c) ? b : a)));
  };
  const showGlobe = () => {
    const map = mapRef.current;
    if (!map || !box.current) return;
    const { lng, lat } = map.getCenter();
    map.flyTo({ center: [lng, lat], zoom: wholeGlobe(box.current, lat), pitch: 0, maxDuration: 5000 });
  };

  useEffect(() => {
    if (!box.current) return;
    setWorkerUrl(new URL("/vendor/maplibre-gl-worker.mjs", location.href).href);
    const lat = 40, start = lastView ?? { center: [12, lat] as [number, number], zoom: wholeGlobe(box.current, lat) };
    let map: MapLibre;
    try {
      map = new MapLibre({
        container: box.current, style: mapStyle([]), ...start, minZoom: 0, maxZoom: MAX_ZOOM,
        dragRotate: false, pitchWithRotate: false, attributionControl: { compact: true },
      });
    } catch {
      queueMicrotask(() => setState("unsupported"));
      return;
    }
    mapRef.current = map;
    map.setPadding({ top: 96, bottom: 104, left: 0, right: 0 });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    let gone = false, drawn = false, tiles = false, broken = false;
    const settle = () => { if (!gone) setState(broken && !tiles ? "failed" : drawn ? "ready" : "loading"); };
    const slow = setTimeout(() => !drawn && setState("failed"), 15000);
    map.once("load", () => {
      drawn = true; clearTimeout(slow); settle();
      map.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      loadCountries().then((data) => { if (!gone) map.getSource<GeoJSONSource>("countries")?.setData(data); }).catch(() => {});
    });
    // The map "loads" even when no tile arrives, so watch the tiles themselves.
    map.on("error", (e) => { if ((e as { sourceId?: string }).sourceId === "openmaptiles" && !tiles) { broken = true; settle(); } });
    map.on("sourcedata", (e) => { if (!tiles && e.sourceId === "openmaptiles" && e.tile && (e.tile as { state?: string }).state === "loaded") { tiles = true; settle(); } });
    map.on("moveend", () => { const c = map.getCenter(); lastView = { center: [c.lng, c.lat], zoom: map.getZoom(), pitch: map.getPitch() }; });
    map.on("zoom", () => setStreets(map.getZoom() >= STREETS_FROM));
    // The tilt belongs to street level; lay the map flat again once you've zoomed out.
    map.on("zoomend", () => { if (map.getZoom() < STREETS_FROM && map.getPitch() > 0) map.easeTo({ pitch: 0 }); });
    return () => { gone = true; clearTimeout(slow); mapRef.current = null; map.remove(); };
  }, [attempt]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = new Map<string, Marker>();
    const tap = (group: PinGroup<MapMemento>) => {
      if (group.items.length === 1 || isSameSpot(group.items, MAX_ZOOM)) return onOpen(group.items);
      const first = group.items[0];
      // Measure longitudes from the first pin so a group across the date line stays together.
      const lngs = group.items.map((i) => first.lng + ((((i.lng - first.lng) % 360) + 540) % 360) - 180), lats = group.items.map((i) => i.lat);
      const before = map.getZoom();
      const to = map.cameraForBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 60, maxZoom: MAX_ZOOM });
      map.flyTo({ center: to?.center ?? [first.lng, first.lat], zoom: Math.min(MAX_ZOOM, Math.max(before + 0.8, to?.zoom ?? 0)) });
    };
    let lastRadius = 0;
    const draw = () => {
      const radius = globeRadius(map.getZoom(), map.getCenter().lat);
      if (lastRadius && Math.abs(Math.log(radius / lastRadius)) < 0.12) return;
      lastRadius = radius;
      const groups = groupPins(mementos, radius), keep = new Set(groups.map((g) => g.key));
      for (const [key, marker] of markers) if (!keep.has(key)) { marker.remove(); markers.delete(key); }
      for (const g of groups) {
        if (markers.has(g.key)) continue;
        const { button, label } = pinElement(g, () => tap(g));
        markers.set(g.key, new Marker({ element: button, anchor: "bottom", opacityWhenCovered: "0" }).setLngLat([g.lng, g.lat]).addTo(map));
        button.setAttribute("aria-label", label); // after addTo, which sets its own
      }
    };
    const color = () => map.setFilter("visited", visitedFilter([...new Set(mementos.map((m) => m.country))]));
    draw();
    map.on("zoom", draw);
    if (map.isStyleLoaded()) color(); else map.once("load", color);
    return () => { map.off("zoom", draw); map.off("load", color); for (const m of markers.values()) m.remove(); };
  }, [mementos, onOpen, attempt]);

  return (
    <div className="absolute inset-0">
      <div ref={box} className="h-full w-full" data-state={state} data-testid="map" />
      <div className="absolute right-4 bottom-[calc(150px+env(safe-area-inset-bottom))] grid overflow-hidden rounded-full bg-white shadow-float">
        <button className="grid h-13 w-12 place-items-center" aria-label="Zoom in" onClick={() => mapRef.current?.zoomIn()}><Icon name="plus" /></button>
        <button className="grid h-13 w-12 place-items-center" aria-label="Zoom out" onClick={() => mapRef.current?.zoomOut()}><Icon name="minus" /></button>
      </div>
      <div role="group" aria-label="Map view" className="absolute bottom-[calc(100px+env(safe-area-inset-bottom))] left-4 flex rounded-full bg-white p-1 font-bold shadow-float">
        <button aria-pressed={!streets} onClick={showGlobe} className="segment"><Icon name="globe" />Globe</button>
        <button aria-pressed={streets} onClick={nearestStreets} className="segment"><Icon name="streets" />Streets</button>
      </div>
      {(state === "failed" || state === "unsupported") && (
        <div role="alert" className="absolute inset-x-4 top-1/3 mx-auto max-w-sm rounded-3xl bg-white p-6 shadow-float">
          <h2 className="font-title text-2xl">The map didn’t load</h2>
          <p className="mt-2">{state === "failed" ? "Check your connection, then try again." : "This browser can’t draw the 3D globe. Try updating it, or use another browser."}</p>
          {state === "failed" && <button className="btn mt-4 w-full" onClick={() => { setState("loading"); setAttempt((n) => n + 1); }}>Try again</button>}
        </div>
      )}
    </div>
  );
}
