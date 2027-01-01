import { download } from "./backup";
import { APP_NAME } from "./config";
import { niceDate } from "./dates";
import type { MapMemento } from "./types";

const W = 1080, H = 1350, STRIP = 300;
function lines(g: CanvasRenderingContext2D, text: string, width: number, most: number) {
  const out = [""];
  for (const word of text.split(/\s+/)) { const next = `${out[out.length - 1]} ${word}`.trim(); if (g.measureText(next).width <= width) out[out.length - 1] = next; else out.push(word); }
  const kept = out.filter(Boolean).slice(0, most);
  if (out.length > most) kept[most - 1] += "…";
  for (const [i, l] of kept.entries()) { let t = l; while (t.length > 2 && g.measureText(t).width > width) t = `${t.replace(/…$/, "").slice(0, -1)}…`; kept[i] = t; }
  return kept;
}
/** One picture to send: the photo, its title, the town and the date. Never the story, the tags or the exact spot. */
export async function makePostcard(m: MapMemento, photoUrl: string): Promise<Blob> {
  const img = new Image();
  img.src = photoUrl; await img.decode();
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d")!, root = getComputedStyle(document.documentElement), h = H - STRIP;
  const title = `${root.getPropertyValue("--font-funnel") || "sans-serif"}, sans-serif`, body = `${root.getPropertyValue("--font-atkinson") || "sans-serif"}, sans-serif`;
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  const s = Math.max(W / img.naturalWidth, h / img.naturalHeight), sw = W / s, sh = h / s;
  g.imageSmoothingQuality = "high"; g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, W, h);
  g.fillStyle = "#1c2b33"; g.font = `700 64px ${title}`;
  const t = lines(g, m.title, W - 128, 2);
  t.forEach((l, i) => g.fillText(l, 64, h + 92 + i * 68));
  g.fillStyle = "#48575e"; g.font = `400 36px ${body}`;
  const date = m.photos.at(-1)?.date ?? m.date; // the date of the photo that's shown
  const where = [[m.place, m.countryName].filter(Boolean).join(", "), date ? niceDate(date) : ""].filter(Boolean).join(", ");
  g.fillText(lines(g, where, W - 330, 1)[0] ?? "", 64, H - 50);
  g.textAlign = "right"; g.fillStyle = "#1c2b33"; g.font = `700 34px ${title}`; g.fillText(APP_NAME, W - 64, H - 50);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.9));
}
/** Opens the phone's share menu, or saves the picture where there isn't one. */
export async function sharePostcard(blob: Blob): Promise<"shared" | "saved" | "cancelled"> {
  const file = new File([blob], "memento.jpg", { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return "shared"; } catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; }
  }
  download(blob, "memento.jpg");
  return "saved";
}
