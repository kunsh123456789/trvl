// The bundled world: countries, places, and "what is at this spot?"
const { geoContains, geoDistance, geoCentroid, geoBounds } = d3;

export const world = { lo: [], hi: [], countries: new Map(), labels: [] };
let places = null, folded = null, resolvePlaces, rejectPlaces;
export const placesReady = new Promise((a, b) => { resolvePlaces = a; rejectPlaces = b; });
placesReady.catch(() => {});

async function get(path, as) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r[as]();
}
// One entry per landmass, each with a bounding circle so off-screen land can be skipped.
function parts(topology) {
  const out = [];
  for (const f of topojson.feature(topology, topology.objects.countries).features) {
    if (!f.geometry) continue;
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const coordinates of polys) {
      const geom = { type: 'Polygon', coordinates }, c = geoCentroid(geom);
      let r = 0;
      for (const p of coordinates[0]) { const d = geoDistance(c, p); if (d > r) r = d; }
      out.push({ id: f.id || '', tint: f.properties.c, geom, c, r });
    }
  }
  return out;
}
export async function loadWorld() {
  const [names, lo] = await Promise.all([get('data/countries.json', 'json'), get('data/world-110m.json', 'json')]);
  for (const c of names) world.countries.set(c.id, c);
  world.lo = world.hi = parts(lo);
}
export async function loadDetail() {
  world.hi = parts(await get('data/world-50m.json', 'json'));
  for (const p of world.hi) p.box = geoBounds(p.geom);
  const biggest = new Map();
  for (const p of world.hi) if (p.id && !(biggest.get(p.id)?.r > p.r)) biggest.set(p.id, p);
  world.labels = [...biggest.values()].map(p => ({ id: p.id, c: p.c, r: p.r, name: countryName(p.id) })).sort((a, b) => b.r - a.r);
}
export async function loadPlaces(fold) {
  try {
    const lines = (await get('data/cities.csv', 'text')).split('\n');
    const n = lines.length - 1;
    const p = { n, name: new Array(n), cc: new Array(n), state: new Array(n), lat: new Float32Array(n), lng: new Float32Array(n), pop: new Float32Array(n) };
    folded = new Array(n);
    for (let i = 0; i < n; i++) {
      const f = lines[i + 1].split(';');
      p.name[i] = f[0]; p.cc[i] = f[1]; p.lat[i] = +f[2]; p.lng[i] = +f[3]; p.pop[i] = +f[4]; p.state[i] = f[5] || '';
      folded[i] = fold(f[0]);
      if (i % 9000 === 8999) await new Promise(r => setTimeout(r));  // keep the globe moving
    }
    places = p; resolvePlaces(p);
  } catch (e) { rejectPlaces(e); throw e; }
}
export const getPlaces = () => places;
export const countryName = id => world.countries.get(id)?.name || '';
export const isSovereign = id => !!world.countries.get(id)?.sovereign;

const rad = Math.PI / 180;
export function km(aLat, aLng, bLat, bLng) { return geoDistance([aLng, aLat], [bLng, bLat]) * 6371; }

export function nearestPlace(lat, lng, minPop = 0) {
  if (!places) return null;
  const cos = Math.cos(lat * rad); let best = -1, bd = Infinity;
  for (let i = 0; i < places.n && places.pop[i] >= minPop; i++) {
    const dy = places.lat[i] - lat; if (dy > 2 || dy < -2) continue;
    let dx = Math.abs(places.lng[i] - lng); if (dx > 180) dx = 360 - dx; dx *= cos;
    const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; }
  }
  return best < 0 ? null : { i: best, name: places.name[best], cc: places.cc[best], km: Math.sqrt(bd) * 111.2 };
}
function inBox([[w, s], [e, n]], lat, lng) {
  return lat >= s - .01 && lat <= n + .01 && (w <= e ? lng >= w - .01 && lng <= e + .01 : lng >= w - .01 || lng <= e + .01);
}
export function countryAt(lat, lng) {
  for (const p of world.hi) if (p.id && (!p.box || inBox(p.box, lat, lng)) && geoContains(p.geom, [lng, lat])) return p.id;
  // The coast is simplified, so a harbour can fall "in the sea": use the closest place instead.
  const near = nearestPlace(lat, lng);
  return near && near.km < 60 ? near.cc : '';
}
// {place, country} for a pin. Waits for the place list, but works without it.
export async function describe(lat, lng) {
  await placesReady.catch(() => {});
  const country = countryAt(lat, lng), near = nearestPlace(lat, lng);
  let place = '';
  if (near && near.km < 80) place = near.km < 12 ? near.name : `Near ${near.name}`;
  return { place: place || countryName(country) || 'Open water', country };
}
export function searchPlaces(q, fold, limit = 12) {
  q = fold(q.trim()); if (!places || q.length < 2) return [];
  // "paris, france" narrows by country
  const [name, where = ''] = q.split(',').map(s => s.trim());
  const a = [], b = [];
  for (let i = 0; i < places.n && a.length < limit; i++) {
    const at = folded[i].indexOf(name);
    if (at < 0 || (at > 0 && !/[\s\-'’(]/.test(folded[i][at - 1]))) continue;
    if (where && !fold(countryName(places.cc[i])).startsWith(where) && places.state[i].toLowerCase() !== where) continue;
    if (at === 0) a.push(i); else if (b.length < limit) b.push(i);
  }
  const exact = a.filter(i => folded[i] === name), rest = a.filter(i => folded[i] !== name);
  const hits = [...exact, ...rest, ...b].slice(0, limit).map(i => ({
    name: places.name[i], country: places.cc[i], lat: +places.lat[i].toFixed(4), lng: +places.lng[i].toFixed(4),
    where: [places.state[i], countryName(places.cc[i])].filter(Boolean).join(', ') }));
  // tell twins apart by the nearest big city
  for (const x of hits) if (hits.some(y => y !== x && y.name === x.name && y.where === x.where)) {
    const big = nearestPlace(x.lat, x.lng, 100000); if (big && big.name !== x.name) x.where += `, near ${big.name}`;
  }
  return hits;
}
