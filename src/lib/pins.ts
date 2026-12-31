type Spot = { id: string; lat: number; lng: number };
export type PinGroup<T extends Spot> = { key: string; lat: number; lng: number; items: T[] };

const RAD = Math.PI / 180;
export const GROUP_PX = 58;

/** Angle in radians between two spots on the globe. */
export function angle(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const s = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lng - a.lng) * RAD) / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** The globe's radius in screen pixels. MapLibre's zoom is measured at the center's latitude. */
export const globeRadius = (zoom: number, lat: number) => (512 * 2 ** zoom) / (2 * Math.PI) / Math.cos(Math.min(85, Math.abs(lat)) * RAD);

/** The zoom that makes the globe this many pixels in radius. */
export const zoomForRadius = (radius: number, lat: number) => Math.log2((radius * 2 * Math.PI * Math.cos(lat * RAD)) / 512);

/** Gathers pins that would overlap on screen. Depends on zoom only, so groups hold still while the globe turns. */
export function groupPins<T extends Spot>(items: T[], radius: number): PinGroup<T>[] {
  const near = GROUP_PX / radius;
  const groups: PinGroup<T>[] = [];
  for (const item of items) {
    let best: PinGroup<T> | null = null;
    let bestDistance = near;
    for (const group of groups) {
      if (Math.abs(group.lat - item.lat) * RAD > near) continue;
      const d = angle(group, item);
      if (d < bestDistance) { best = group; bestDistance = d; }
    }
    if (best) best.items.push(item);
    else groups.push({ key: "", lat: item.lat, lng: item.lng, items: [item] });
  }
  for (const g of groups) g.key = g.items.map((i) => i.id).join("|");
  return groups;
}

/** True when zooming all the way in still couldn't separate the group. */
export function isSameSpot(items: Spot[], maxZoom: number): boolean {
  const first = items[0];
  const spread = Math.max(...items.map((i) => angle(first, i)));
  return spread * globeRadius(maxZoom, first.lat) < GROUP_PX;
}
