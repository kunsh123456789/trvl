// Reads a photo's date and GPS, then makes clean, smaller copies.
// The copies are redrawn from pixels, so no metadata (GPS, camera, time) survives in them.
import { PHOTO_EDGE, THUMB_EDGE } from './config.js';

export class PhotoError extends Error {}

export async function readMeta(file) {
  const meta = { date: '', lat: null, lng: null };
  try {
    const x = await exifr.parse(file, { tiff: true, ifd0: true, exif: true, gps: true, xmp: false, icc: false, iptc: false, jfif: false, ihdr: false, reviveValues: false });
    if (!x) return meta;
    const m = /^(\d{4})[:\-](\d\d)[:\-](\d\d)/.exec(String(x.DateTimeOriginal || x.CreateDate || ''));
    if (m && +m[1] > 1825 && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) meta.date = `${m[1]}-${m[2]}-${m[3]}`;
    const { latitude: a, longitude: b } = x;
    if (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 && (a || b)) {
      meta.lat = +a.toFixed(6); meta.lng = +b.toFixed(6);
    }
  } catch { /* no readable metadata: the same as none */ }
  return meta;
}
const toBlob = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new PhotoError('This photo is too large for this browser to resize.')), 'image/jpeg', q));

function draw(img, sx, sy, sw, sh, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high'; g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return c;
}
export async function process(file) {
  const meta = await readMeta(file), url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url;
    try { await img.decode(); } catch {
      const heic = /hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
      throw new PhotoError(heic ? `“${file.name}” is a HEIC photo, which this browser can’t open. Save it as a JPEG first, or add it from an iPhone or Safari.`
        : `“${file.name}” isn’t a photo this browser can open. Try a JPEG or PNG.`);
    }
    const W = img.naturalWidth, H = img.naturalHeight, s = Math.min(1, PHOTO_EDGE / Math.max(W, H));
    const big = draw(img, 0, 0, W, H, Math.max(1, Math.round(W * s)), Math.max(1, Math.round(H * s)));
    const m = Math.min(big.width, big.height), t = Math.min(m, THUMB_EDGE);
    const small = draw(big, (big.width - m) / 2, (big.height - m) / 2, m, m, t, t);
    const out = { meta, w: big.width, h: big.height, full: await toBlob(big, .85), thumb: await toBlob(small, .8) };
    big.width = small.width = 0;  // give phones their memory back
    return out;
  } finally { URL.revokeObjectURL(url); img.removeAttribute('src'); }
}
