import { useSyncExternalStore } from "react";

/** Where the person lives. Kept on this device only. The map tiles requested still show the tile host which area is being viewed. */
export type Home = { lat: number; lng: number };
const KEY = "home";
const listeners = new Set<() => void>();
let current: Home | null | undefined;

export function parseHome(text: string | null): Home | null {
  try {
    const { lat, lng } = JSON.parse(text ?? "null") ?? {};
    return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
  } catch { return null; }
}
function read(): Home | null {
  if (current === undefined) { try { current = parseHome(localStorage.getItem(KEY)); } catch { current = null; } }
  return current;
}
/** Returns false if this device wouldn't keep it; it still works until the app closes. */
export function saveHome(home: Home | null): boolean {
  current = home;
  let kept = true;
  try { if (home) localStorage.setItem(KEY, JSON.stringify(home)); else localStorage.removeItem(KEY); } catch { kept = false; }
  listeners.forEach((l) => l());
  return kept;
}
export const useHome = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, read, () => null);
