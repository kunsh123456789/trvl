/**
 * What differs between the full app and the copy that runs inside a Claude artifact.
 * artifact/src/platform.ts replaces this file there.
 */
export const FULL_APP: string | null = null; // set in the copy, where maps and addresses link out to the full app
export const file = (path: string) => `/${path}`;
export const WORKER = "vendor/maplibre-gl-worker.mjs";
export const VIEW = { maxZoom: 18.5, spotZoom: 16.6, townZoom: 14, spotTilt: 52, streetsFrom: 13 };
export const TILE_SOURCE = "openmaptiles";
export const SAVED_WHERE = "Saved on this device for now. It moves to your account once accounts are ready.";
/** Camera, live location and file downloads, none of which a Claude page is allowed. */
export const DEVICE_FEATURES = true;
export const DEMO_STARTS_HIDDEN = false;
/** Extra map data to add once the map is up. The full app needs none. */
export const afterMapLoads: (map: import("maplibre-gl").Map) => Promise<void> = async () => {};
/** Where accounts live. Both values are public; the database's own rules keep people's things apart. Null hides accounts. */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const ACCOUNTS: { url: string; key: string } | null = url && key ? { url, key } : null;
