// Saving. Photos go to the artifact's asset storage, details to its database.
// Every change is first written to an outbox on this device, and leaves it only once
// the save is confirmed, so a failed save never loses work.
import { wait } from './util.js';

const COLLECTION = 'mementos';
const DEVICE = 'memento-outbox';
let db = null, assets = null, idb = null;
const server = new Map();       // id -> saved record
const outbox = new Map();       // id -> {id, op:'set'|'delete', rec, blobs:{key:{full,thumb}}, trash:[assetId], error}
const urls = new Map();         // photo key + size -> local object URL
const uploaded = new Map();     // photo key + size -> asset id, so nothing is uploaded twice
const listeners = new Set();
export const status = { phase: 'connecting', slow: false, device: false, busy: 0 };

const emit = () => listeners.forEach(f => f());
export const onChange = f => listeners.add(f);

/* ---- this device's own copy (IndexedDB), when the browser allows it ---- */
function openDevice() {
  return new Promise(ok => {
    try {
      const r = indexedDB.open(DEVICE, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('outbox', { keyPath: 'id' }); r.result.createObjectStore('draft', { keyPath: 'id' }); };
      r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null);
      setTimeout(() => ok(null), 3000);
    } catch { ok(null); }
  });
}
function device(store, mode, act) {
  if (!idb) return Promise.resolve(null);
  return new Promise(ok => {
    try {
      const t = idb.transaction(store, mode), r = act(t.objectStore(store));
      t.oncomplete = () => ok(r.result ?? true); t.onerror = t.onabort = () => ok(null);
    } catch { ok(null); }
  });
}
const keep = async e => { e.onDevice = !!(await device('outbox', 'readwrite', s => s.put({ id: e.id, op: e.op, rec: e.rec, blobs: e.blobs, trash: e.trash }))); };
export const putDraft = d => device('draft', 'readwrite', s => s.put({ ...d, id: 'draft' })).then(Boolean);
export const getDraft = () => device('draft', 'readonly', s => s.get('draft')).then(d => d === true ? null : d);
export const dropDraft = () => device('draft', 'readwrite', s => s.delete('draft'));

/* ---- reading ---- */
export function all() {
  const out = [];
  for (const [id, rec] of server) if (!outbox.has(id)) out.push(rec);
  for (const e of outbox.values()) if (e.op === 'set') out.push(e.rec);
  return out;
}
export const get = id => { const e = outbox.get(id); return e ? (e.op === 'set' ? e.rec : null) : server.get(id) || null; };
export const isPending = id => outbox.has(id);
export const unsaved = () => [...outbox.values()];
export function photoUrl(p, size = 'full') {
  if (!p) return '';
  const local = urls.get(p.key + size); if (local) return local;
  return p[size] ? '/_blob/' + encodeURIComponent(p[size]) : '';
}
export function hold(key, blobs) {  // show a photo before it is uploaded
  for (const s of ['full', 'thumb']) if (blobs[s] && !urls.has(key + s)) urls.set(key + s, URL.createObjectURL(blobs[s]));
}

/* ---- connecting ---- */
export async function start() {
  idb = await openDevice(); status.device = !!idb;
  for (const e of await device('outbox', 'readonly', s => s.getAll()) || []) {
    outbox.set(e.id, { ...e, onDevice: true }); for (const k in e.blobs || {}) hold(k, e.blobs[k]);
  }
  emit();
  const slow = setTimeout(() => { status.slow = true; emit(); }, 10000);
  if (!window.claude?.use) { clearTimeout(slow); status.phase = 'off'; emit(); return; }
  [db, assets] = await Promise.all(['db', 'assets'].map(n => window.claude.use(n).catch(() => null)));
  if (!db) { clearTimeout(slow); status.phase = 'off'; status.slow = false; emit(); return; }
  db.collection(COLLECTION).onSnapshot(snap => {
    server.clear();
    for (const d of snap.docs) { const r = d.data(); if (r && Array.isArray(r.photos)) server.set(d.id, { ...r, id: d.id }); }
    if (!snap.metadata.fromCache) { clearTimeout(slow); status.slow = false; }
    if (status.phase === 'connecting') { status.phase = assets ? 'ready' : 'off'; retry(); }
    emit();
  }, () => { clearTimeout(slow); status.phase = 'off'; status.slow = false; emit(); });
}

/* ---- writing ---- */
let chain = Promise.resolve();
const TRY_AGAIN = new Set(['rate_limited', 'store_unavailable', 'unavailable', 'resource_exhausted']);
async function patient(f) {
  for (let i = 0; ; i++) {
    try { return await f(); } catch (e) { if (i > 2 || !TRY_AGAIN.has(e?.code)) throw e; await wait([1500, 4000, 9000][i] + Math.random() * 500); }
  }
}
function why(e) {
  switch (e?.code) {
    case 'quota_or_state': case 'quota_exceeded': return 'Storage for this map is full. Delete some mementos, then try again.';
    case 'invalid_argument': case 'not_granted': case 'capability_disabled': case 'revoked': return 'This view isn’t allowed to save. Open the map from your own Claude account, then try again.';
    case 'upstream_auth': return 'Claude needs you to sign in again. Reload, then try again.';
    case 'too_large': return 'A photo is too large to store.';
    default: return 'The connection to storage failed. Try again in a moment.';
  }
}
async function push(e) {
  if (!db || !assets) throw { code: 'not_granted' };
  if (e.op === 'set') {
    for (const p of e.rec.photos) for (const size of ['full', 'thumb']) {
      p[size] ||= uploaded.get(p.key + size) || null;
      if (p[size] || !e.blobs[p.key]?.[size]) continue;
      p[size] = (await patient(() => assets.upload(e.blobs[p.key][size], { type: 'image/jpeg' }))).id;
      uploaded.set(p.key + size, p[size]);
      await keep(e);  // so a retry never uploads the same photo twice
    }
    if (e.rec.photos.some(p => !p.full)) throw { code: 'upstream_error' };
    const { id, ...body } = e.rec;
    await patient(() => db.doc(`${COLLECTION}/${id}`).set(JSON.parse(JSON.stringify(body))));
    if (outbox.get(e.id) === e) server.set(id, e.rec);
  } else {
    await patient(() => db.doc(`${COLLECTION}/${e.id}`).delete());
    server.delete(e.id);
    for (const k of e.keys || []) if (uploaded.has(k)) e.trash.push(uploaded.get(k));
  }
  // Only after the details no longer mention a photo is the photo itself removed.
  for (const a of new Set(e.trash || [])) await assets.delete(a).catch(() => {});
}
function flush(id) {
  status.busy++; emit();
  return chain = chain.catch(() => {}).then(async () => {
    const e = outbox.get(id); if (!e) return true;
    try {
      await push(e); e.error = '';
      if (outbox.get(id) === e) { outbox.delete(id); await device('outbox', 'readwrite', s => s.delete(id)); }
      return true;
    } catch (err) { e.error = why(err); return false; }
  }).finally(() => { status.busy--; emit(); });
}
const assetIds = rec => (rec?.photos || []).flatMap(p => [p.full, p.thumb]).filter(Boolean);

// Resolves true once it is really saved, false if it is only kept on this device.
export async function save(rec, blobs = {}) {
  const old = outbox.get(rec.id), before = old?.rec || server.get(rec.id);
  rec = { ...structuredClone(rec), updatedAt: Date.now() };
  // an earlier version of this memento may have uploaded some of these photos already
  for (const p of rec.photos) { const q = before?.photos?.find(x => x.key === p.key); if (q) { p.full ||= q.full; p.thumb ||= q.thumb; } }
  const now = new Set(assetIds(rec));
  const e = { id: rec.id, op: 'set', rec, blobs: { ...old?.blobs, ...blobs }, trash: [...(old?.trash || []), ...assetIds(before).filter(a => !now.has(a))], error: '' };
  for (const k in blobs) hold(k, blobs[k]);
  outbox.set(rec.id, e); emit(); await keep(e);
  return flush(rec.id);
}
export async function remove(id) {
  const old = outbox.get(id), before = old?.rec || server.get(id);
  const e = { id, op: 'delete', rec: null, blobs: {}, trash: [...new Set([...(old?.trash || []), ...assetIds(before)])], error: '',
    keys: (before?.photos || []).flatMap(p => [p.key + 'full', p.key + 'thumb']) };
  outbox.set(id, e); emit(); await keep(e);
  return flush(id);
}
export function retry() { return Promise.all([...outbox.keys()].map(flush)); }
export const canReconnect = () => !db || !assets;
