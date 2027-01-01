import { useSyncExternalStore } from "react";
import { DEMO_STARTS_HIDDEN } from "./platform";

/** A small on/off value shared between parts of the page, optionally remembered on this device. */
function flag(key?: string, start = false) {
  let value: boolean | undefined;
  const listeners = new Set<() => void>();
  const read = () => {
    if (value === undefined) { try { const kept = key ? localStorage.getItem(key) : null; value = kept ? kept === "1" : start; } catch { value = start; } }
    return value;
  };
  return {
    set(next: boolean) {
      value = next;
      if (key) { try { localStorage.setItem(key, next ? "1" : "0"); } catch { /* still applies until the app closes */ } }
      listeners.forEach((l) => l());
    },
    use: () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, read, () => start),
  };
}
export const adding = flag();
export const demoHidden = flag("demo-hidden", DEMO_STARTS_HIDDEN);

/** The memento a passport stamp asked the map to open. Read once. */
let wanted: string | null = null;
export const opening = { set(id: string) { wanted = id; }, take() { const id = wanted; wanted = null; return id; } };
