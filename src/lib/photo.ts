import type { Spot } from "./types";

export type ReadyPhoto = { full: Blob; thumb: Blob; date: string | null; spot: Spot | null };
export class PhotoError extends Error {}
const PHOTO_EDGE = 1600, THUMB_EDGE = 320;

async function readMeta(file: File): Promise<Pick<ReadyPhoto, "date" | "spot">> {
  try {
    const { default: exifr } = await import("exifr");
    const x = await exifr.parse(file, { tiff: true, exif: true, gps: true, xmp: false, icc: false, iptc: false, reviveValues: false } as object);
    const d = /^(\d{4})[:-](\d\d)[:-](\d\d)/.exec(String(x?.DateTimeOriginal ?? x?.CreateDate ?? ""));
    const date = d && Number(d[1]) > 1825 && Number(d[2]) >= 1 && Number(d[2]) <= 12 && Number(d[3]) >= 1 && Number(d[3]) <= 31 ? `${d[1]}-${d[2]}-${d[3]}` : null;
    const lat = x?.latitude, lng = x?.longitude;
    const spot = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat || lng) ? { lat, lng } : null;
    return { date, spot };
  } catch { return { date: null, spot: null }; } // unreadable details are the same as none
}

function draw(source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = "high"; g.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
  return canvas;
}
const toJpeg = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob>((ok, no) =>
  canvas.toBlob((b) => (b ? ok(b) : no(new PhotoError("This photo is too large for this browser to resize."))), "image/jpeg", quality));

/** Reads the date and place, then redraws smaller copies from pixels, so no location or camera details survive in them. */
export async function preparePhoto(file: File): Promise<ReadyPhoto> {
  const meta = await readMeta(file), url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url;
    try { await img.decode(); } catch {
      throw new PhotoError(/hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name)
        ? "This browser can’t open HEIC photos. Save it as a JPEG first, or add it from an iPhone or Safari."
        : "This file isn’t a photo this browser can open. Try a JPEG or PNG.");
    }
    const w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, PHOTO_EDGE / Math.max(w, h));
    const big = draw(img, 0, 0, w, h, Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
    const m = Math.min(big.width, big.height), t = Math.min(m, THUMB_EDGE);
    const small = draw(big, (big.width - m) / 2, (big.height - m) / 2, m, m, t, t);
    const ready = { ...meta, full: await toJpeg(big, 0.85), thumb: await toJpeg(small, 0.8) };
    big.width = small.width = 0; // give phones their memory back
    return ready;
  } finally { URL.revokeObjectURL(url); }
}
