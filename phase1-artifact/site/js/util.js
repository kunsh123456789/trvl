// Small DOM and text helpers. Text always goes in as text, never as markup.
export const $ = s => document.querySelector(s);
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'class') e.className = v;
    else if (k in e && k !== 'list' && k !== 'role') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export function hash(s) { let n = 7; for (const c of s) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n; }
export const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Dates are kept as plain YYYY-MM-DD text, so no time zone can shift them.
export function niceDate(d, short) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || '');
  if (!m || !MONTHS[m[2] - 1]) return '';
  return `${+m[3]} ${short ? MONTHS[m[2] - 1].slice(0, 3) : MONTHS[m[2] - 1]} ${m[1]}`;
}
