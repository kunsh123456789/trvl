import { useSyncExternalStore } from "react";
import type { Spot } from "./types";

/** Live location. It stays in the app: nothing here sends it anywhere, and it is only kept if the person pins a memento. */
export type Here = Spot & { accuracy: number; at: number };
type State = { status: "off" | "asking" | "on" | "blocked" | "unavailable"; here: Here | null };
const KEY = "live-location", OFF: State = { status: "off", here: null };
let state: State = OFF, watch: number | null = null, checked = false;
const listeners = new Set<() => void>();
const set = (next: State) => { state = next; listeners.forEach((l) => l()); };
const remember = (on: boolean) => { try { if (on) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch { /* it just won't restart by itself */ } };
const read = (p: GeolocationPosition): Here => ({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: p.timestamp });

export function startLocation() {
  if (watch !== null) return;
  if (!("geolocation" in navigator)) return set({ status: "unavailable", here: null });
  set({ status: "asking", here: null }); remember(true);
  watch = navigator.geolocation.watchPosition((p) => set({ status: "on", here: read(p) }), (e) => {
    if (e.code === e.PERMISSION_DENIED) { stopLocation(); set({ status: "blocked", here: null }); }
    else if (!state.here) { stopLocation(); set({ status: "unavailable", here: null }); } // otherwise keep the last good spot
  }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
}
export function stopLocation() {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null; remember(false); set(OFF);
}
/** Starts again by itself only if it was on last time and the browser already allows it, so opening the app never asks. */
async function resume() {
  try { if (localStorage.getItem(KEY) === "1" && (await navigator.permissions.query({ name: "geolocation" })).state === "granted") startLocation(); } catch { /* stays off */ }
}
function subscribe(l: () => void) {
  listeners.add(l);
  if (!checked) { checked = true; void resume(); }
  return () => { listeners.delete(l); };
}
export const useLocation = () => useSyncExternalStore(subscribe, () => state, () => OFF);

/** Where the person is right now, for a photo they're taking. Null if unknown or not allowed. */
export const whereNow = () => new Promise<Here | null>((done) => {
  if (state.here) return done(state.here);
  if (!("geolocation" in navigator)) return done(null);
  navigator.geolocation.getCurrentPosition((p) => done(read(p)), () => done(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 });
});
