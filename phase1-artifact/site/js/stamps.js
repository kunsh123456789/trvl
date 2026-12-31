// Passport stamps, drawn as SVG. The same memento always gets the same shape, ink and tilt.
import { INKS } from './config.js';
import { esc, hash, niceDate } from './util.js';
import { countryName } from './geo.js';

const ART = [ // small motifs: peak, waves, sun, compass, palm
  'M-24 14L-6 -14L3 0L9 -8L24 14Z M-6 -14L-1 -4L-6 -1L-11 -5Z',
  'M-26 -6q6.500 -9 13 0t13 0t13 0t13 0M-26 5q6.500 -9 13 0t13 0t13 0t13 0M-26 16q6.500 -9 13 0t13 0t13 0t13 0',
  'M-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M0 -14v-7M0 14v7M-14 0h-7M14 0h7M-10 -10l-5 -5M10 -10l5 -5M-10 10l-5 5M10 10l5 5',
  'M0 -21L5 -5L21 0L5 5L0 21L-5 5L-21 0L-5 -5Z',
  'M-3 20Q2 2 3 -8M3 -8Q-8 -20 -20 -9Q-8 -12 3 -8Q-4 -24 8 -22Q2 -16 3 -8Q14 -20 22 -8Q12 -11 3 -8'];
// Up to two short lines, so titles stay readable at stamp size.
function lines(s, room) {
  const out = ['']; for (const w of s.split(/\s+/)) { const last = out[out.length - 1]; if (!last || (last + ' ' + w).length <= room) out[out.length - 1] = (last + ' ' + w).trim(); else out.push(w); }
  if (out.length > 2) out[1] = cut(out.slice(1).join(' ') , room); return out.slice(0, 2).map(l => cut(l, room + 3));
}
const fit = (s, base, room, per = .47) => Math.max(8, Math.min(base, room / (Math.max(1, s.length) * per)));
const cut = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;

export function stamp(rec) {
  const n = hash(rec.id), kind = n % 4, ink = INKS[(n >>> 3) % INKS.length], tilt = ((n >>> 6) % 17) - 8;
  const land = esc(cut((countryName(rec.country) || (rec.lat == null ? 'No place yet' : 'At sea')).toUpperCase(), 30)), rawLand = cut(countryName(rec.country) || 'No place yet', 30);
  const name = rec.title || 'Untitled', date = (niceDate(rec.date, true) || 'No date').toUpperCase(), art = ART[(n >>> 9) % ART.length];
  const T = (y, s, size, w = 600, x = '') => `<text y="${y}" font-size="${size}" font-weight="${w}" ${x}>${s}</text>`;
  const pic = (y, s = 1) => `<path d="${art}" transform="translate(0 ${y}) scale(${s})" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"/>`;
  const two = (room, size, y, gap, x = '') => { const l = lines(name, room); return l.map((t, i) => T(l.length > 1 ? y + i * gap : y + gap / 2, esc(t), size, 600, x)).join(''); };
  const id = 'a' + rec.id.replace(/\W/g, '') + Math.random().toString(36).slice(2, 6);
  let body;
  if (kind === 0) body = `<circle r="92"/><circle r="85" stroke-width="1.500"/><circle r="58" stroke-width="1.500"/>
    <path id="${id}" d="M-66 0A66 66 0 0 1 66 0" stroke="none"/><path id="${id}b" d="M-78 0A78 78 0 0 0 78 0" stroke="none"/>
    <g class="t"><text font-size="${fit(rawLand, 21, 185, .56)}" font-weight="700" letter-spacing="1"><textPath href="#${id}" startOffset="50%">${land}</textPath></text>
    <text font-size="17" font-weight="600" letter-spacing="1"><textPath href="#${id}b" startOffset="50%">${date}</textPath></text>${two(13, 19, 12, 19)}</g>${pic(-24, .85)}`;
  else if (kind === 1) body = `<rect x="-104" y="-70" width="208" height="140" rx="14"/><rect x="-96" y="-62" width="192" height="124" rx="8" stroke-width="1.500"/><path d="M-96 -24H96M-96 32H96" stroke-width="1.500"/>
    <g class="t">${T(-34, land, fit(rawLand, 30, 180, .54), 700)}${two(15, 21, 0, 21, 'x="24"')}${T(53, date, 19, 700)}</g><g transform="translate(-68 4)">${pic(0, .85)}</g>`;
  else if (kind === 2) body = `<path d="M-60 -84H60L104 0L60 84H-60L-104 0Z"/><path d="M-55 -76H55L95 0L55 76H-55L-95 0Z" stroke-width="1.500"/>
    <g class="t">${T(-16, land, fit(rawLand, 28, 160, .54), 700)}${two(19, 20, 8, 20)}${T(54, date, 19, 700)}</g>${pic(-55, .7)}`;
  else body = `<ellipse rx="108" ry="78"/><ellipse rx="100" ry="70" stroke-width="1.500"/><path d="M-94 -14H94M-94 20H94" stroke-width="1.500"/>
    <g class="t">${T(-24, land, fit(rawLand, 25, 146, .54), 700)}${T(11, date, 23, 700)}${T(42, esc(cut(name, 20)), 19)}</g>${pic(-54, .5)}`;
  return `<svg class="stamp" viewBox="-112 -96 224 192" style="color:${ink};--tilt:${tilt}deg" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4">${body}</g></svg>`;
}
// Worn, uneven ink: one small mask shared by every stamp (SVG filters would stall phones).
export function grunge() {
  const c = document.createElement('canvas'); c.width = c.height = 240; const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,.93)'; g.fillRect(0, 0, 240, 240); g.globalCompositeOperation = 'destination-out'; let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) { g.globalAlpha = r() * .75; g.beginPath(); g.arc(r() * 240, r() * 240, r() ** 3 * 2.300 + .3, 0, 7); g.fill(); }
  for (let i = 0; i < 9; i++) { const x = r() * 240, y = r() * 240, q = 20 + r() * 34, a = g.createRadialGradient(x, y, 0, x, y, q); a.addColorStop(0, 'rgba(0,0,0,.42)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 1; g.fillStyle = a; g.fillRect(0, 0, 240, 240); }
  document.documentElement.style.setProperty('--grunge', `url(${c.toDataURL()})`);
}
