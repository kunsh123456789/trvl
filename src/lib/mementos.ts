import { angle } from "./pins";
import { countryName, fold } from "./places";
import type { MapMemento, PhotoInfo, SavedPin, Spot } from "./types";

export const MAX_PHOTOS = 20, MAX_TAGS = 12, NEAR_METERS = 100;

/** Oldest first. Pictures without a date come before dated ones, in the order they were added. */
export const byDate = <T extends PhotoInfo>(photos: T[]): T[] => [...photos].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));

/** "food, #Family, food" becomes food and Family. */
export function parseTags(text: string): string[] {
  const seen = new Map<string, string>();
  for (const part of text.split(",")) { const tag = part.trim().replace(/^#+/, "").replace(/\s+/g, " ").slice(0, 30).trim(); if (tag && !seen.has(fold(tag))) seen.set(fold(tag), tag); }
  return [...seen.values()].slice(0, MAX_TAGS);
}
/** Most used first. */
export function allTags(mementos: MapMemento[]): string[] {
  const count = new Map<string, { tag: string; n: number }>();
  for (const m of mementos) for (const tag of m.tags) { const c = count.get(fold(tag)); if (c) c.n++; else count.set(fold(tag), { tag, n: 1 }); }
  return [...count.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag)).map((c) => c.tag);
}

/** Every word has to appear somewhere in the memento. */
export function findMementos(mementos: MapMemento[], query: string, tag: string | null): MapMemento[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return mementos.filter((m) => {
    if (tag && !m.tags.some((t) => fold(t) === fold(tag))) return false;
    const text = fold([m.title, m.story, m.place, m.countryName, m.date?.slice(0, 4) ?? "", ...m.tags].join(" "));
    return words.every((w) => text.includes(w));
  });
}
export const newestFirst = (mementos: MapMemento[]) => [...mementos].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || b.createdAt - a.createdAt);

export const metersBetween = (a: Spot, b: Spot) => angle(a, b) * 6371000;
/** The closest memento within 100 m that isn't from today's visit. */
export function beenHere(mementos: MapMemento[], here: Spot & { accuracy: number }, today: string, now: number): MapMemento | null {
  if (here.accuracy > NEAR_METERS * 1.5) return null; // too vague to claim anything
  let best: MapMemento | null = null, nearest = NEAR_METERS;
  for (const m of mementos) {
    if (m.demo || m.unplaced || m.date === today || m.photos.some((p) => p.date === today) || now - m.createdAt < 12 * 3600_000) continue;
    const d = metersBetween(m, here);
    if (d <= nearest) { best = m; nearest = d; }
  }
  return best;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) ? v : null);
/** Checks a stored or restored memento, and brings older ones up to date. Gives back null if it can't be one. */
export function readPin(raw: unknown): SavedPin | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>, id = text(r.id, 80);
  if (!id) return null;
  const on = (v: unknown, max: number) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max;
  const placed = on(r.lat, 90) && on(r.lng, 180);
  const photos = Array.isArray(r.photos)
    ? r.photos.flatMap((p: { key?: unknown; date?: unknown } | null) => (p && text(p.key, 80) ? [{ key: text(p.key, 80), date: day(p.date) }] : []))
    : r.hasPhoto ? [{ key: id, date: day(r.date) }] : []; // before several photos were possible
  return {
    id, title: text(r.title, 120) || "Untitled", story: text(r.story, 20000), date: day(r.date), lat: placed ? (r.lat as number) : null, lng: placed ? (r.lng as number) : null,
    place: text(r.place, 120), country: /^[A-Z]{2}$/.test(text(r.country, 3)) ? text(r.country, 2) : "", tags: Array.isArray(r.tags) ? parseTags(r.tags.filter((t) => typeof t === "string").join(",")) : [],
    photos: photos.slice(0, MAX_PHOTOS), createdAt: on(r.createdAt, 1e14) ? (r.createdAt as number) : 0,
  };
}

/** What the screens show for a stored memento. */
export function showPin(pin: SavedPin, thumb: (key: string) => string | null): MapMemento {
  const photos = byDate(pin.photos).map((p) => ({ ...p, thumb: thumb(p.key) }));
  return { ...pin, lat: pin.lat ?? 0, lng: pin.lng ?? 0, unplaced: pin.lat === null, countryName: pin.country ? countryName(pin.country) : "", photos, thumb: photos.at(-1)?.thumb ?? null, demo: false };
}
