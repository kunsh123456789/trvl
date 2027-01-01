"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { type GeoJSONSource, Map as MapLibre, Marker, setWorkerUrl } from "maplibre-gl";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { loadCountries } from "@/lib/countries";
import { mapStyle, visitedFilter } from "@/lib/map-style";
import { angle, globeRadius, groupPins, isSameSpot, zoomForRadius, type PinGroup } from "@/lib/pins";
import { afterMapLoads, file, FULL_APP, TILE_SOURCE, VIEW, WORKER } from "@/lib/platform";
import type { MapMemento, Spot } from "@/lib/types";
import { saveHome, useHome } from "@/lib/home";
import type { Place } from "@/lib/places";
import { FindTown } from "./FindTown";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

const { maxZoom: MAX_ZOOM, spotZoom: STREET_ZOOM, streetsFrom: STREETS_FROM, spotTilt: STREET_TILT } = VIEW;

type PickRequest = { title: string; confirm: string; start?: Spot | null; thumb?: Blob };
type Picking = PickRequest & { kind: "home" | "memento"; firstStep: boolean; done: (spot: Spot | null) => void };
export type TravelMapHandle = {
  showStreets: (spot: Spot) => void;
  showPlace: (place: Place) => void;
  /** Lets the person place a pin. Gives back null if they cancel. */
  pickSpot: (request: PickRequest) => Promise<Spot | null>;
};
const PIN_SHAPE = "M12 21s7-6.5 7-11.5a7 7 0 1 0-14 0C5 14.5 12 21 12 21ZM12 9.5h.01", HOME_SHAPE = "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5";
const drawing = (path: string) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
// Where the map was left, so switching pages and back doesn't lose your place.
let lastView: { center: [number, number]; zoom: number; pitch: number } | null = null;

function pinElement(group: PinGroup<MapMemento>, onTap: () => void) {
  const first = group.items[0], many = group.items.length > 1;
  const button = document.createElement("button");
  button.type = "button";
  button.className = many ? "pin pin-many" : "pin";
  for (const item of group.items.slice(0, many ? 2 : 1).reverse()) {
    if (item.thumb) {
      const img = document.createElement("img");
      img.src = item.thumb; img.alt = ""; img.draggable = false; img.className = "pin-face";
      button.append(img);
    } else {
      const face = document.createElement("div");
      face.className = "pin-face pin-plain"; face.innerHTML = drawing(PIN_SHAPE);
      button.append(face);
    }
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
const wholeGlobe = (box: HTMLElement, lat: number) => zoomForRadius(Math.max(60, Math.min(box.clientWidth * 0.6, (box.clientHeight - 230) * 0.5)), lat);

function roundPin(shape: string, onTap?: () => void) {
  const el = document.createElement(onTap ? "button" : "div");
  el.className = onTap ? "home-pin" : "home-pin home-pin-placing";
  el.innerHTML = drawing(shape);
  if (onTap) el.addEventListener("click", (e) => { e.stopPropagation(); onTap(); });
  return el;
}

export function TravelMap({ mementos, onOpen, found, me, raised, onFindMe, ref }: { mementos: MapMemento[]; found?: Spot | null; me?: Spot | null; raised?: boolean; onFindMe?: () => void; onOpen: (items: MapMemento[]) => void; ref?: Ref<TravelMapHandle> }) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed" | "unsupported">("loading");
  const [attempt, setAttempt] = useState(0);
  const [streets, setStreets] = useState((lastView?.zoom ?? 0) >= STREETS_FROM);

  const home = useHome();
  const [streetsNote, setStreetsNote] = useState(false);
  const [homeSheet, setHomeSheet] = useState<"manage" | "not-kept" | null>(null);
  // Placing any pin works the same way: find the town, then slide the map until the pin sits on the spot.
  const [picking, setPicking] = useState<Picking | null>(null);
  const [finding, setFinding] = useState(false);
  const placing = !!picking && !(finding && picking.firstStep);

  const pick = (request: PickRequest, kind: Picking["kind"]) => new Promise<Spot | null>((done) => {
    const map = mapRef.current;
    if (!map) return done(null);
    picking?.done(null);
    const { start } = request;
    // Already looking at streets? Then the pin starts right here, with no search first.
    const search = !start && (kind === "home" || map.getZoom() < STREETS_FROM);
    if (start) map.flyTo({ center: [start.lng, start.lat], zoom: Math.max(STREET_ZOOM, Math.min(map.getZoom(), MAX_ZOOM)), pitch: 0, maxDuration: 4000 });
    else if (!search) map.easeTo({ pitch: 0 });
    setFinding(search);
    setPicking({ ...request, kind, firstStep: search, done });
  });
  const finish = (spot: Spot | null) => { picking?.done(spot); setPicking(null); setFinding(false); };
  const placeHere = () => {
    const map = mapRef.current;
    if (!map) return;
    map.stop();
    const { lng, lat } = map.getCenter().wrap();
    finish({ lat, lng });
  };
  const foundTown = (town: Place | null) => {
    setFinding(false);
    setPicking((p) => p && { ...p, firstStep: false });
    if (town) mapRef.current?.flyTo({ center: [town.lng, town.lat], zoom: Math.min(town.zoom ?? VIEW.townZoom, MAX_ZOOM), pitch: 0, maxDuration: 5000 });
  };
  const chooseHome = async (start?: Spot | null) => {
    setHomeSheet(null);
    const spot = await pick({ title: "Slide the map to your home", confirm: "Set home", start }, "home");
    if (spot && !saveHome(spot)) setHomeSheet("not-kept");
  };
  const goHome = () => { if (home) showStreets(home); else void chooseHome(); };

  const showStreets = useCallback((m: Spot) => {
    mapRef.current?.flyTo({ center: [m.lng, m.lat], zoom: STREET_ZOOM, pitch: STREET_TILT, maxDuration: 5000 });
  }, []);
  const showPlace = ({ lat, lng, zoom = 13 }: Place) => {
    const to = Math.min(zoom, STREET_ZOOM);
    mapRef.current?.flyTo({ center: [lng, lat], zoom: to, pitch: to >= 16 ? STREET_TILT : 0, maxDuration: 5000 });
  };
  useImperativeHandle(ref, () => ({ showStreets, showPlace, pickSpot: (request) => pick(request, "memento") }));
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
    setWorkerUrl(new URL(file(WORKER), location.href).href);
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
      afterMapLoads(map).catch(() => {});
    });
    // The map "loads" even when no tile arrives, so watch the tiles themselves.
    map.on("error", (e) => { if ((e as { sourceId?: string }).sourceId === TILE_SOURCE && !tiles) { broken = true; settle(); } });
    map.on("sourcedata", (e) => { if (!tiles && e.sourceId === TILE_SOURCE && e.tile && (e.tile as { state?: string }).state === "loaded") { tiles = true; settle(); } });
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
    const color = () => map.setFilter("visited", visitedFilter([...new Set(mementos.map((m) => m.country).filter(Boolean))]));
    draw();
    map.on("zoom", draw);
    if (map.isStyleLoaded()) color(); else map.once("load", color);
    return () => { map.off("zoom", draw); map.off("load", color); for (const m of markers.values()) m.remove(); };
  }, [mementos, onOpen, attempt]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !found || placing) return;
    const el = roundPin(PIN_SHAPE);
    el.classList.add("found-pin");
    const marker = new Marker({ element: el, anchor: "bottom", offset: [0, -9], opacityWhenCovered: "0" }).setLngLat(found).addTo(map);
    el.setAttribute("aria-label", "The place you searched for");
    return () => { marker.remove(); };
  }, [found, placing, attempt]);

  const meLat = me?.lat, meLng = me?.lng;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || meLat === undefined || meLng === undefined) return;
    const el = document.createElement("div");
    el.className = "me";
    const marker = new Marker({ element: el, opacityWhenCovered: "0" }).setLngLat([meLng, meLat]).addTo(map);
    el.setAttribute("aria-label", "You are here");
    return () => { marker.remove(); };
  }, [meLat, meLng, attempt]);

  const kind = picking?.kind, thumb = picking?.thumb;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !home || (placing && kind === "home")) return;
    const el = roundPin(HOME_SHAPE, () => setHomeSheet("manage"));
    const marker = new Marker({ element: el, anchor: "bottom", offset: [0, -9], opacityWhenCovered: "0" }).setLngLat(home).addTo(map);
    el.setAttribute("aria-label", "Your home");
    return () => { marker.remove(); };
  }, [home, placing, kind, attempt]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !placing) return;
    const el = roundPin(kind === "home" ? HOME_SHAPE : PIN_SHAPE);
    const url = thumb && URL.createObjectURL(thumb);
    if (url) { const img = document.createElement("img"); img.src = url; img.alt = ""; el.replaceChildren(img); }
    const marker = new Marker({ element: el, anchor: "bottom", offset: [0, -9] }).setLngLat(map.getCenter()).addTo(map);
    el.setAttribute("aria-label", "The pin goes here");
    const follow = () => { marker.setLngLat(map.getCenter()); };
    map.on("move", follow);
    return () => { map.off("move", follow); marker.remove(); if (url) URL.revokeObjectURL(url); };
  }, [placing, kind, thumb, attempt]);

  return (
    <div className="absolute inset-0">
      <div ref={box} className="h-full w-full" data-state={state} data-testid="map" />
      {!placing && <button aria-label={home ? "Go home" : "Set your home"} onClick={goHome} className={`absolute right-4 ${raised ? "bottom-[calc(406px+env(safe-area-inset-bottom))]" : "bottom-[calc(266px+env(safe-area-inset-bottom))]"} grid size-12 place-items-center rounded-full bg-white shadow-float`}><Icon name="home" /></button>}
      {!placing && onFindMe && <button aria-label="Show where I am" onClick={onFindMe} className={`absolute right-4 ${raised ? "bottom-[calc(466px+env(safe-area-inset-bottom))] [@media(max-height:720px)]:hidden" : "bottom-[calc(326px+env(safe-area-inset-bottom))]"} grid size-12 place-items-center rounded-full bg-white shadow-float`}><Icon name="locate" /></button>}
      <div className={`absolute right-4 ${placing || raised ? "bottom-[calc(290px+env(safe-area-inset-bottom))]" : "bottom-[calc(150px+env(safe-area-inset-bottom))]"} grid overflow-hidden rounded-full bg-white shadow-float`}>
        <button className="grid h-13 w-12 place-items-center" aria-label="Zoom in" onClick={() => mapRef.current?.zoomIn()}><Icon name="plus" /></button>
        <button className="grid h-13 w-12 place-items-center" aria-label="Zoom out" onClick={() => mapRef.current?.zoomOut()}><Icon name="minus" /></button>
      </div>
      {!placing && <div role="group" aria-label="Map view" className="absolute bottom-[calc(100px+env(safe-area-inset-bottom))] left-4 flex rounded-full bg-white p-1 font-bold shadow-float">
        <button aria-pressed={!streets} onClick={showGlobe} className="segment"><Icon name="globe" />Globe</button>
        {FULL_APP
          ? <button onClick={() => setStreetsNote(true)} className="segment"><Icon name="streets" />Streets</button>
          : <button aria-pressed={streets} onClick={nearestStreets} className="segment"><Icon name="streets" />Streets</button>}
      </div>}
      {picking && placing && (
        <div className="absolute inset-x-4 bottom-[calc(100px+env(safe-area-inset-bottom))] z-10 mx-auto max-w-[400px] rounded-[28px] bg-white p-5 shadow-float">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-[22px] leading-tight">{picking.title}</h2>
            <button aria-label="Search for a place" onClick={() => setFinding(true)} className="-my-1 grid size-12 shrink-0 place-items-center rounded-full bg-paper-mint"><Icon name="search" /></button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className="btn-plain px-2!" onClick={() => finish(null)}>Cancel</button>
            <button className="btn px-2!" onClick={placeHere}>{picking.confirm}</button>
          </div>
        </div>
      )}
      {picking && finding && (
        <FindTown title={picking.kind === "home" ? "Where’s home?" : "Where was this?"} onPick={foundTown}
          note={picking.kind === "home" ? "Search, then place the pin exactly. Your home is saved only on this device." : "Search, then slide the map to the exact spot."}
          onClose={() => (picking.firstStep ? finish(null) : setFinding(false))} />
      )}
      {FULL_APP && streetsNote && (
        <Sheet title="Street maps are in the full app" onClose={() => setStreetsNote(false)}>
          <p className="mt-2">Claude pages can’t load street maps, so this version shows countries and towns. The full app has every street. Mementos you add here don’t show up there yet.</p>
          <a className="btn mt-5 w-full" href={FULL_APP} target="_blank" rel="noreferrer"><Icon name="streets" />Open the full app</a>
        </Sheet>
      )}
      {homeSheet === "manage" && (
        <Sheet title="Your home" onClose={() => setHomeSheet(null)}>
          <p className="mt-2 text-soft">Saved only on this device. Nobody else can see it.</p>
          <button className="btn mt-5 w-full" onClick={() => void chooseHome(home)}>Move the pin</button>
          <button className="btn-plain mt-2 w-full" onClick={() => void chooseHome()}>Choose another town</button>
          <button className="btn-plain mt-2 w-full text-cherry" onClick={() => { saveHome(null); setHomeSheet(null); }}>Remove home</button>
        </Sheet>
      )}
      {homeSheet === "not-kept" && <Sheet title="Home isn’t saved" onClose={() => setHomeSheet(null)}><p className="mt-2">This browser is blocking storage, so your home will be forgotten when you close the app. Private browsing often causes this.</p></Sheet>}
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
