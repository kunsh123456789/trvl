import { getAccount, removeAllFiles, supabase } from "./account";
import { readPin, showPin } from "./mementos";
import { makeShelf, type Store } from "./store";
import type { NewPhoto, SavedPin } from "./types";

// Mementos in the person's account. The database only ever gives back their own rows and files.
type PhotoRow = { id: string; taken_on: string | null; created_at: string };
type Row = { id: string; title: string; story: string; tags: string[]; taken_on: string | null; lat: number | null; lng: number | null; place: string; country: string; created_at: string; photos: PhotoRow[] };
const PAGE = 500, HOURS_12 = 43200;
const shelf = makeShelf();
const pins = new Map<string, SavedPin>(), thumbs = new Map<string, string>();
let owner = "", signedAt = 0;
const shown = (pin: SavedPin) => showPin(pin, (key) => thumbs.get(key) ?? null);
const at = (key: string, size: "full" | "thumb") => `${owner}/${key}/${size}.jpg`;
const both = (keys: string[]) => keys.flatMap((k) => [at(k, "full"), at(k, "thumb")]);
const table = async (name: "mementos" | "photos") => (await supabase()).from(name);
const files = async () => (await supabase()).storage.from("photos");
const must = <T extends { error: unknown }>(r: T): T => { if (r.error) throw r.error; return r; };

async function load(quiet: boolean) {
  const mine = owner, edits = shelf.view.edits, stale = Date.now() - signedAt > 6 * 3600_000; // links to the small pictures last 12 hours
  if (!quiet) shelf.set([], "loading");
  try {
    const rows: Row[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data } = must(await (await table("mementos")).select("id,title,story,tags,taken_on,lat,lng,place,country,created_at,photos(id,taken_on,created_at)").order("created_at").order("id").range(from, from + PAGE - 1));
      rows.push(...(data as Row[]));
      if (!data || data.length < PAGE) break;
    }
    const keys = rows.flatMap((r) => r.photos.map((p) => p.id)).filter((k) => stale || !thumbs.has(k)), links = new Map<string, string>();
    for (let i = 0; i < keys.length; i += PAGE) {
      const part = keys.slice(i, i + PAGE), { data } = must(await (await files()).createSignedUrls(part.map((k) => at(k, "thumb")), HOURS_12));
      data?.forEach((d, n) => { if (d.signedUrl) links.set(part[n], d.signedUrl); });
    }
    if (mine !== owner) return;
    if (edits !== shelf.view.edits) return load(quiet); // something was saved meanwhile, so look again
    links.forEach((url, k) => thumbs.set(k, url));
    if (stale) signedAt = Date.now();
    pins.clear();
    for (const r of rows) {
      const photos = [...r.photos].sort((a, b) => a.created_at.localeCompare(b.created_at)).filter((p) => thumbs.has(p.id)) // no file means its upload was cut short
        .map((p) => ({ key: p.id, date: p.taken_on }));
      const pin = readPin({ ...r, date: r.taken_on, photos, createdAt: Date.parse(r.created_at) });
      if (pin) pins.set(pin.id, pin);
    }
    shelf.set([...pins.values()].map(shown), "ready");
  } catch { if (mine === owner && (!quiet || shelf.view.status !== "ready")) shelf.set([], "offline"); }
}
let checked = 0;
export const reloadCloud = (quiet = false) => { checked = Date.now(); return owner ? load(quiet) : Promise.resolve(); };
/** Called whenever the signed-in person changes. */
export function openCloud(id: string) {
  if (id === owner) return;
  owner = id; pins.clear(); thumbs.forEach((u) => URL.revokeObjectURL(u)); thumbs.clear(); signedAt = 0;
  if (id) void reloadCloud(); else shelf.set([], "loading");
}
// Pick up what was added on another device when the person comes back to this one.
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (!document.hidden && owner && Date.now() - checked > 20_000) void reloadCloud(true); });

export class LimitError extends Error {}

export const cloudStore: Store = {
  shelf,
  async savePin(pin: SavedPin, added: NewPhoto[] = []) {
    const isNew = !pins.has(pin.id), before = pins.get(pin.id)?.photos ?? [], now = owner;
    const row = { id: pin.id, title: pin.title, story: pin.story, tags: pin.tags, taken_on: pin.date, lat: pin.lat, lng: pin.lng, place: pin.place, country: pin.country, created_at: new Date(pin.createdAt || Date.now()).toISOString() };
    // Inserting, not overwriting, means a memento that hasn't loaded yet can't be replaced by mistake.
    must(isNew ? await (await table("mementos")).insert(row) : await (await table("mementos")).update(row).eq("id", pin.id).select("id").single());
    try {
      for (const p of added) {
        must(await (await table("photos")).insert({ id: p.key, memento_id: pin.id, taken_on: pin.photos.find((x) => x.key === p.key)?.date ?? null }));
        for (const size of ["full", "thumb"] as const) must(await (await files()).upload(at(p.key, size), p[size], { contentType: "image/jpeg", cacheControl: "31536000" })); // the small one last: having it means both arrived
      }
      for (const p of pin.photos) { const old = before.find((x) => x.key === p.key); if (old && old.date !== p.date) must(await (await table("photos")).update({ taken_on: p.date }).eq("id", p.key)); }
    } catch (e) {
      // Leave nothing half-saved behind. The caller still has everything and can try again.
      const keys = added.map((p) => p.key);
      if (now === owner && keys.length) {
        await (await files()).remove(both(keys)).catch(() => {});
        await (isNew ? (await table("mementos")).delete().eq("id", pin.id) : (await table("photos")).delete().in("id", keys));
      }
      throw String((e as Error)?.message).includes("photo_limit_reached") ? new LimitError("photo limit") : e;
    }
    const gone = before.filter((p) => !pin.photos.some((x) => x.key === p.key)).map((p) => p.key);
    if (gone.length) { must(await (await table("photos")).delete().in("id", gone)); await (await files()).remove(both(gone)).catch(() => {}); }
    if (now !== owner) return;
    for (const { key, thumb } of added) thumbs.set(key, URL.createObjectURL(thumb));
    pins.set(pin.id, pin); shelf.put(shown(pin));
  },
  async getPin(id) { return pins.get(id); },
  async getPhoto(key) { return must(await (await files()).download(at(key, "full"))).data ?? undefined; },
  async getPictures(key) {
    const [full, thumb] = await Promise.all([this.getPhoto(key), (await files()).download(at(key, "thumb")).then((r) => must(r).data)]);
    return full && thumb ? { full, thumb } : undefined;
  },
  async deletePin(id) {
    const keys = shelf.photosOf(id).map((p) => p.key);
    must(await (await table("mementos")).delete().eq("id", id));
    pins.delete(id); shelf.drop(id);
    if (keys.length) await (await files()).remove(both(keys)).catch(() => {}); // the folder is swept again when the account goes
  },
  async deleteEverything() {
    const { id } = getAccount();
    await removeAllFiles(id); // files first, so a failure leaves something on screen to try again from
    must(await (await table("mementos")).delete().eq("owner", id));
    pins.clear(); thumbs.clear(); shelf.set([], "ready");
  },
};
