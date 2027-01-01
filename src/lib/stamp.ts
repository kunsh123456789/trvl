import type { MapMemento } from "./types";
import { niceDate } from "./dates";

// Passport stamps, drawn as SVG. The same memento always gets the same shape, ink and tilt.
const INKS = ["#2a3f9a", "#b01f3e", "#17624a", "#7d3510", "#124a63"];
const ART = [ // peak, waves, sun, compass, palm
  "M-24 14L-6 -14L3 0L9 -8L24 14Z M-6 -14L-1 -4L-6 -1L-11 -5Z",
  "M-26 -6q6.5 -9 13 0t13 0t13 0t13 0M-26 5q6.5 -9 13 0t13 0t13 0t13 0M-26 16q6.5 -9 13 0t13 0t13 0t13 0",
  "M-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M0 -14v-7M0 14v7M-14 0h-7M14 0h7M-10 -10l-5 -5M10 -10l5 -5M-10 10l-5 5M10 10l5 5",
  "M0 -21L5 -5L21 0L5 5L0 21L-5 5L-21 0L-5 -5Z",
  "M-3 20Q2 2 3 -8M3 -8Q-8 -20 -20 -9Q-8 -12 3 -8Q-4 -24 8 -22Q2 -16 3 -8Q14 -20 22 -8Q12 -11 3 -8",
];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const fit = (s: string, base: number, room: number, per = 0.47) => Math.max(8, Math.min(base, room / (Math.max(1, s.length) * per)));
function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
/** Up to two short lines, so titles stay readable at stamp size. */
function lines(text: string, room: number) {
  const out = [""];
  for (const word of text.split(/\s+/)) {
    const last = out[out.length - 1];
    if (!last || `${last} ${word}`.length <= room) out[out.length - 1] = `${last} ${word}`.trim(); else out.push(word);
  }
  if (out.length > 2) out[1] = out.slice(1).join(" ");
  return out.slice(0, 2).map((l) => cut(l, room + 3));
}

/** SVG markup. Everything typed by a person is escaped before it goes in. */
export function stampSvg(m: Pick<MapMemento, "id" | "title" | "date" | "countryName">): string {
  const n = hash(m.id), kind = n % 4, ink = INKS[(n >>> 3) % INKS.length], tilt = ((n >>> 6) % 17) - 8;
  const country = cut(m.countryName || "At sea", 30), land = esc(country.toUpperCase());
  const name = m.title || "Untitled", date = esc(niceDate(m.date).replace(/ ([A-Z][a-z]{2})[a-z]* /, " $1 ").toUpperCase()), art = ART[(n >>> 9) % ART.length];
  const T = (y: number, s: string, size: number, weight = 600, x = "") => `<text y="${y}" font-size="${size}" font-weight="${weight}" ${x}>${s}</text>`;
  const pic = (y: number, s: number) => `<path d="${art}" transform="translate(0 ${y}) scale(${s})" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
  const two = (room: number, size: number, y: number, gap: number, x = "") => { const l = lines(name, room); return l.map((t, i) => T(l.length > 1 ? y + i * gap : y + gap / 2, esc(t), size, 600, x)).join(""); };
  const arc = `arc${n.toString(36)}`;
  let body: string;
  if (kind === 0) body = `<circle r="92"/><circle r="85" stroke-width="1.5"/><circle r="58" stroke-width="1.5"/><path id="${arc}" d="M-66 0A66 66 0 0 1 66 0" stroke="none"/><path id="${arc}b" d="M-78 0A78 78 0 0 0 78 0" stroke="none"/><g class="t"><text font-size="${fit(country, 21, 185, 0.56)}" font-weight="700" letter-spacing="1"><textPath href="#${arc}" startOffset="50%">${land}</textPath></text><text font-size="17" font-weight="600" letter-spacing="1"><textPath href="#${arc}b" startOffset="50%">${date}</textPath></text>${two(13, 19, 12, 19)}</g>${pic(-24, 0.85)}`;
  else if (kind === 1) body = `<rect x="-104" y="-70" width="208" height="140" rx="14"/><rect x="-96" y="-62" width="192" height="124" rx="8" stroke-width="1.5"/><path d="M-96 -24H96M-96 32H96" stroke-width="1.5"/><g class="t">${T(-34, land, fit(country, 30, 180, 0.54), 700)}${two(15, 21, 0, 21, 'x="24"')}${T(53, date, 19, 700)}</g><g transform="translate(-68 4)">${pic(0, 0.85)}</g>`;
  else if (kind === 2) body = `<path d="M-60 -84H60L104 0L60 84H-60L-104 0Z"/><path d="M-55 -76H55L95 0L55 76H-55L-95 0Z" stroke-width="1.5"/><g class="t">${T(-16, land, fit(country, 28, 160, 0.54), 700)}${two(19, 20, 8, 20)}${T(54, date, 19, 700)}</g>${pic(-55, 0.7)}`;
  else body = `<ellipse rx="108" ry="78"/><ellipse rx="100" ry="70" stroke-width="1.5"/><path d="M-94 -14H94M-94 20H94" stroke-width="1.5"/><g class="t">${T(-24, land, fit(country, 25, 146, 0.54), 700)}${T(11, date, 23, 700)}${T(42, esc(cut(name, 20)), 19)}</g>${pic(-54, 0.5)}`;
  return `<svg class="stamp" viewBox="-112 -96 224 192" style="color:${ink};rotate:${tilt}deg" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4">${body}</g></svg>`;
}
