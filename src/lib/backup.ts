import { unzip, Zip, ZipPassThrough } from "fflate";
import { APP_NAME } from "./config";
import { readPin } from "./mementos";
import { getPictures, getPin, savePin } from "@/lib/pin-store";
import type { NewPhoto, SavedPin } from "./types";

type Progress = (done: number, of: number) => void;
const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

/** Everything in one ordinary zip: a readable list of mementos, and every photo as a JPEG. Throws rather than leave a photo out. */
export async function makeBackup(ids: string[], progress: Progress): Promise<Blob> {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let fail: Error | null = null;
  const zip = new Zip((error, chunk) => { if (error) fail = error; else parts.push(new Uint8Array(chunk)); });
  const put = (name: string, data: Uint8Array) => { const f = new ZipPassThrough(name); zip.add(f); f.push(data, true); };
  const pins: SavedPin[] = [];
  for (const [i, id] of ids.entries()) {
    const pin = await getPin(id);
    if (!pin) continue;
    pins.push(pin);
    for (const { key } of pin.photos) {
      const pictures = await getPictures(key);
      if (!pictures) throw new Error("a photo is missing");
      put(`photos/${key}.jpg`, await bytes(pictures.full)); put(`small/${key}.jpg`, await bytes(pictures.thumb));
    }
    progress(i + 1, ids.length);
  }
  put("mementos.json", new TextEncoder().encode(JSON.stringify({ app: APP_NAME, version: 1, mementos: pins }, null, 2)));
  zip.end();
  if (fail) throw fail;
  return new Blob(parts, { type: "application/zip" });
}

const isJpeg = (b?: Uint8Array) => !!b && b[0] === 0xff && b[1] === 0xd8;
export class BackupError extends Error {}
/** Puts back whatever isn't here already. Mementos on this device are never overwritten. */
export async function restoreBackup(file: Blob, have: Set<string>, progress: Progress): Promise<{ added: number; kept: number; photosMissing: number }> {
  let files: Record<string, Uint8Array>, raw: unknown;
  try {
    const data = await bytes(file);
    files = await new Promise((ok, no) => unzip(data, { filter: (f) => f.originalSize < 50e6 }, (e, r) => (e ? no(e) : ok(r))));
    raw = (JSON.parse(new TextDecoder().decode(files["mementos.json"])) as { mementos?: unknown }).mementos;
  } catch { throw new BackupError(`That isn’t a ${APP_NAME} backup, or it’s damaged.`); }
  if (!Array.isArray(raw)) throw new BackupError(`That isn’t a ${APP_NAME} backup.`);
  let added = 0, kept = 0, photosMissing = 0;
  for (const [i, entry] of raw.entries()) {
    const pin = readPin(entry);
    if (pin && have.has(pin.id)) kept++;
    else if (pin) {
      const photos: (NewPhoto & { date: string | null })[] = [];
      for (const { key, date } of pin.photos) {
        const full = files[`photos/${key}.jpg`], thumb = files[`small/${key}.jpg`];
        if (isJpeg(full) && isJpeg(thumb)) photos.push({ key: crypto.randomUUID(), date, full: new Blob([new Uint8Array(full)], { type: "image/jpeg" }), thumb: new Blob([new Uint8Array(thumb)], { type: "image/jpeg" }) });
        else photosMissing++;
      }
      await savePin({ ...pin, photos: photos.map(({ key, date }) => ({ key, date })) }, photos);
      added++;
    }
    progress(i + 1, raw.length);
  }
  return { added, kept, photosMissing };
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a"), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
