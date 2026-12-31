import { useSyncExternalStore } from "react";

/** A small on/off value shared between parts of the page, optionally remembered on this device. */
function flag(key?: string) {
  let value: boolean | undefined;
  const listeners = new Set<() => void>();
  const read = () => {
    if (value === undefined) { try { value = !!key && localStorage.getItem(key) === "1"; } catch { value = false; } }
    return value;
  };
  return {
    set(next: boolean) {
      value = next;
      if (key) { try { localStorage.setItem(key, next ? "1" : "0"); } catch { /* still applies until the app closes */ } }
      listeners.forEach((l) => l());
    },
    use: () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, read, () => false),
  };
}
export const adding = flag();
export const demoHidden = flag("demo-hidden");
