import { APP_NAME, PAPERS } from './config.js';
import { $, h, uid, hash, fold, plural, niceDate } from './util.js';
import * as geo from './geo.js';
import * as store from './store.js';
import { process as readPhoto } from './photo.js';
import { Globe } from './globe.js';
import { stamp, grunge } from './stamps.js';

const page = $('#page'), sheet = $('#sheet');
$('#app-name').textContent = APP_NAME;
grunge();
const paperOf = id => PAPERS[hash(id) % PAPERS.length];
const placed = r => Number.isFinite(r.lat) && Number.isFinite(r.lng);
// Oldest first; a photo without a date sorts after the original, in the order it was added.
const photosOf = r => r.photos.map((p, i) => ({ ...p, date: i ? p.date : r.date, i })).sort((a, b) => a.date && b.date ? a.date.localeCompare(b.date) || a.i - b.i : a.i - b.i);
const whereText = r => placed(r) ? [r.place, geo.countryName(r.country)].filter((x, i, a) => x && a.indexOf(x) === i).join(', ') : 'No location yet';
const listAll = () => store.all().sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || a.createdAt - b.createdAt);

/* ---------- small helpers ---------- */
let toastTimer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 4200); }
let sheetDone = null;
function openSheet(...kids) { sheet.replaceChildren(...kids.filter(Boolean)); if (!sheet.open) sheet.showModal(); }
function closeSheet(v) { const f = sheetDone; sheetDone = null; if (sheet.open) sheet.close(); f?.(v); }
sheet.addEventListener('cancel', e => { if (sheet.dataset.busy) e.preventDefault(); else { e.preventDefault(); closeSheet(false); } });
sheet.addEventListener('click', e => { if (e.target === sheet && !sheet.dataset.busy) closeSheet(false); });
function ask(title, text, yes, no = 'Cancel', danger = true) {
  return new Promise(ok => { openSheet(h('h2', {}, title), h('p', {}, text), h('div', { class: 'stack' },
    h('button', { class: 'main' + (danger ? ' danger' : ''), id: 'ask-yes', onclick: () => closeSheet(true) }, yes), h('button', { class: 'plain', id: 'ask-no', onclick: () => closeSheet(false) }, no))); sheetDone = ok; });
}
// What to say after a save, honestly.
function report(ok, good) {
  if (ok) return toast(good);
  toast(store.unsaved().some(e => e.onDevice) ? 'Not saved to your map yet. It’s kept on this device.' : 'Not saved yet. Keep this page open so it isn’t lost.');
}

/* ---------- the map ---------- */
const globe = new Globe($('#globe'), {
  onOpen: id => go('m-' + id),
  onGroup: ids => openSheet(h('h2', {}, `${ids.length} mementos here`), h('ul', { class: 'rows' }, ids.map(store.get).filter(Boolean).map(r =>
    h('li', {}, h('img', { src: store.photoUrl(r.photos[0], 'thumb'), alt: '' }), h('div', {}, h('a', { href: '#m-' + r.id, onclick: () => closeSheet() }, h('b', {}, r.title)), h('small', {}, niceDate(r.date) || 'No date')))))),
  onPick: (s, final) => picked(s, final),
});
$('#zoom-in').onclick = () => globe.step(1.9); $('#zoom-out').onclick = () => globe.step(1 / 1.9);
let framed = false;
function drawMap() {
  const list = listAll(), on = list.filter(placed), lands = new Set(on.map(r => r.country).filter(Boolean));
  globe.setItems(on.map(r => ({ id: r.id, lat: r.lat, lng: r.lng, title: r.title, place: r.place, thumb: store.photoUrl(photosOf(r).at(-1), 'thumb'), tilt: hash(r.id) % 11 - 5 })), lands);
  if (!framed && on.length) { framed = true; const here = on.find(r => route() === 'm-' + r.id); if (here) Object.assign(globe, { lat: here.lat, lng: here.lng, k: 1.45 }).group(true), globe.settle(); else globe.fit(on, 1.45); }
  const nations = [...lands].filter(geo.isSovereign).length;
  $('#tally').textContent = list.length ? `${plural(list.length, 'memento')}${nations ? ` in ${plural(nations, 'country', 'countries')}` : ''}`
    : store.status.phase === 'connecting' ? 'Loading your map…' : store.status.phase === 'off' ? 'Saved mementos can’t be shown in this view.' : 'Tap + to add your first photo';
  notes(list);
}
const reload = async () => { if (store.unsaved().some(e => !e.onDevice)) return toast('Some work is only in this open page, so it wasn’t reloaded.'); location.reload(); };
function notes(list) {
  const out = [], s = store.status, waiting = store.unsaved(), failed = waiting.filter(e => e.error);
  const note = (cls, text, ...b) => out.push(h('div', { class: 'note ' + cls }, h('p', {}, text), ...b));
  const safe = waiting.length ? waiting.every(e => e.onDevice) : s.device;
  if (s.phase === 'off') note('bad', `Saving isn’t available in this view. ${safe ? 'Anything you add is kept on this device only.' : 'Anything you add is lost when you close this page.'}`, h('button', { id: 'reconnect', onclick: () => store.canReconnect() || !waiting.length ? reload() : store.retry() }, 'Try again'));
  else if (failed.length) note('bad', `${plural(failed.length, 'change')} not saved. ${failed[0].error} ${safe ? 'Everything is kept on this device until then.' : 'Keep this page open so nothing is lost.'}`, h('button', { id: 'retry', disabled: s.busy > 0, onclick: () => store.retry() }, 'Try again'));
  else if (s.slow) note('bad', 'Your saved mementos are taking a long time to load. They haven’t been deleted.', h('button', { onclick: reload }, 'Reload'));
  else if (s.busy > 1) note('', `Saving… ${s.busy} left`);
  if (draftWaiting) note('', 'You have an unfinished memento.', h('button', { id: 'resume', onclick: resume }, 'Continue'));
  const lost = list.filter(r => !placed(r)).length;
  if (lost) note('', `${plural(lost, 'photo')} ${lost === 1 ? 'needs' : 'need'} a location`, h('a', { href: '#unplaced', id: 'go-unplaced' }, 'Place'));
  if (list.some(r => r.demo)) note('demo', 'Demo trip, with drawn pictures', h('button', { id: 'clear-demo', onclick: clearDemo }, 'Clear'));
  $('#notes').replaceChildren(...out);
}
async function clearDemo() {
  const demo = store.all().filter(r => r.demo);
  if (!await ask('Clear the demo trip?', `This deletes the ${demo.length} demo mementos and their stamps. Mementos you added stay.`, 'Clear demo trip')) return;
  if (route() !== 'map') go('map');
  report((await Promise.all(demo.map(r => store.remove(r.id)))).every(Boolean), 'Demo trip cleared. The map is yours.');
}

/* ---------- choosing a spot ---------- */
let picking = null, describing = 0;
function pickSpot(rec) {  // resolves {lat,lng,place,country,source} or null
  return new Promise(done => {
    const start = placed(rec) ? { lat: rec.lat, lng: rec.lng } : null;
    picking = { done, spot: start && { ...start, place: rec.place, country: rec.country, source: rec.source }, back: page.hidden ? null : { full: page.classList.contains('full'), top: page.scrollTop } };
    page.hidden = true; document.body.classList.add('picking'); $('#pick-top').hidden = $('#pick-bar').hidden = false;
    $('#place-search').value = ''; $('#place-hits').hidden = true;
    const src = store.photoUrl(rec.photos[0], 'thumb'); if (src) $('#pick-photo').src = src; else $('#pick-photo').removeAttribute('src');
    globe.setPicking(true, start); if (start) globe.fly(start.lat, start.lng, Math.max(globe.k, 12)); showPick();
  });
}
function showPick() {
  const s = picking?.spot; $('#pick-ok').disabled = !s || !s.place;
  $('#pick-text').replaceChildren(...(s ? [h('b', {}, s.place ? whereText(s) : 'Finding the place…'), 'Drag the pin or tap to move it. Zoom in for the exact spot.'] : [h('b', {}, 'Where was this?'), 'Search above, or tap the map.']));
}
async function picked(s, final) {
  if (!picking) return; const mine = ++describing; const mode = picking;
  picking.spot = { lat: +s.lat.toFixed(6), lng: +s.lng.toFixed(6), place: '', country: '', source: 'map' }; showPick(); if (!final) return;
  $('#place-hits').hidden = true; const d = await geo.describe(s.lat, s.lng); if (mine === describing && picking === mode) { Object.assign(picking.spot, d); showPick(); }
}
function endPick(v) {
  const p = picking; if (!p) return; picking = null; describing++; globe.setPicking(false); document.body.classList.remove('picking'); $('#pick-top').hidden = $('#pick-bar').hidden = true;
  if (p.back) { page.hidden = false; page.scrollTop = p.back.top; } p.done(v);
}
$('#pick-ok').onclick = () => endPick(picking.spot); $('#pick-cancel').onclick = () => endPick(null);
let searchTimer;
$('#place-search').oninput = e => { clearTimeout(searchTimer); searchTimer = setTimeout(() => search(e.target.value), 120); };
$('#place-search').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#place-hits button')?.click(); } };
async function search(q) {
  const ul = $('#place-hits'); if (fold(q.trim()).length < 2) { ul.hidden = true; return; } ul.hidden = false;
  if (!geo.getPlaces()) { ul.replaceChildren(h('li', {}, h('p', {}, 'Loading the place list…'))); try { await geo.placesReady; } catch { ul.replaceChildren(h('li', {}, h('p', {}, 'The place list didn’t load. Tap the map instead.'))); return; } if ($('#place-search').value !== q) return; }
  const hits = geo.searchPlaces(q, fold);
  ul.replaceChildren(...(hits.length ? hits.map(x => h('li', {}, h('button', { type: 'button', onclick: () => {
    if (!picking) return; describing++; picking.spot = { lat: x.lat, lng: x.lng, place: x.name, country: x.country, source: 'search' }; ul.hidden = true; $('#place-search').value = x.name; $('#place-search').blur();
    globe.movePick(x.lat, x.lng); globe.fly(x.lat, x.lng, 40); showPick(); } }, h('b', {}, x.name), h('small', {}, x.where))))
    : [h('li', {}, h('p', {}, 'No match. Try a nearby town, or tap the map.'))]));
}

/* ---------- adding ---------- */
const one = $('#pick-one'), many = $('#pick-many'); let oneTarget = null;
// Android's photo picker removes GPS from pictures it hands to a web page; its file chooser usually keeps it.
if (!/Android/i.test(navigator.userAgent)) one.accept = many.accept = 'image/*';
$('#add').onclick = () => openSheet(h('h2', {}, 'Add to your map'), h('p', {}, 'A photo’s date and location are filled in when the photo has them.'), h('div', { class: 'stack' },
  h('button', { class: 'main', id: 'add-one', onclick: () => { closeSheet(); oneTarget = null; one.click(); } }, 'Add one photo'),
  h('button', { class: 'plain', id: 'add-many', onclick: () => { closeSheet(); many.click(); } }, 'Import many photos'),
  h('button', { class: 'link', onclick: () => closeSheet() }, 'Cancel')));
const working = text => { sheet.dataset.busy = 1; openSheet(h('h2', {}, text), h('progress', {})); };
const idle = () => { delete sheet.dataset.busy; closeSheet(); };
one.onchange = async () => {
  const file = one.files[0]; one.value = ''; if (!file) return; const target = oneTarget; oneTarget = null; working('Reading your photo…');
  let p; try { p = await readPhoto(file); } catch (e) { idle(); return problem(e); }
  if (target) { idle(); return addNewer(target, p); }
  const { rec, blobs } = await fresh(p); idle(); edit(rec, blobs, true, !placed(rec));
};
const problem = e => { openSheet(h('h2', {}, 'That photo didn’t work'), h('p', {}, e?.message || 'Try another photo.'), h('div', { class: 'stack' }, h('button', { class: 'main', onclick: () => closeSheet() }, 'OK'))); };
async function fresh(p) {
  const key = uid(), blobs = { [key]: { full: p.full, thumb: p.thumb } }; store.hold(key, blobs[key]);
  const rec = { id: uid(), title: '', date: p.meta.date, story: '', tags: [], lat: p.meta.lat, lng: p.meta.lng, place: '', country: '', source: '', demo: false, createdAt: Date.now(), photos: [{ key, full: null, thumb: null, w: p.w, h: p.h, date: p.meta.date }] };
  if (placed(rec)) { Object.assign(rec, await geo.describe(rec.lat, rec.lng)); rec.source = 'photo'; }
  return { rec, blobs };
}
many.onchange = async () => {
  const files = [...many.files]; many.value = ''; if (!files.length) return;
  let stop = false, pinned = 0, lost = 0; const bad = [], saves = [];
  const bar = h('progress', { max: files.length, value: 0 }), line = h('p', {});
  sheet.dataset.busy = 1; openSheet(h('h2', {}, `Importing ${plural(files.length, 'photo')}`), line, bar, h('div', { class: 'stack' }, h('button', { class: 'plain', onclick: () => { stop = true; } }, 'Stop here')));
  for (const [i, f] of files.entries()) {
    if (stop) break; line.textContent = `Photo ${i + 1} of ${files.length}`; bar.value = i;
    try { const { rec, blobs } = await fresh(await readPhoto(f)); rec.title = rec.place || (rec.date ? `Photo from ${niceDate(rec.date)}` : 'Untitled photo'); rec.autoTitle = true;
      placed(rec) ? pinned++ : lost++; saves.push(store.save(rec, blobs)); } catch (e) { bad.push(e?.message || `“${f.name}” couldn’t be read.`); }
    // don't let photos pile up in a phone's memory faster than they save
    if (saves.length > 5) await Promise.race([saves[saves.length - 5], new Promise(r => setTimeout(r, 8000))]);
  }
  delete sheet.dataset.busy;
  openSheet(h('h2', {}, stop ? 'Import stopped' : 'Photos imported'), h('p', {}, `${pinned} pinned to the map. ${lost ? `${plural(lost, 'photo')} had no location.` : ''}`),
    bad.length > 0 && h('div', {}, h('p', {}, `${bad.length} couldn’t be added:`), h('ul', { class: 'problems' }, bad.map(b => h('li', {}, b)))),
    h('div', { class: 'stack' }, lost > 0 && h('button', { class: 'main', id: 'place-now', onclick: () => { closeSheet(); go('unplaced'); } }, 'Place them now'), h('button', { class: lost ? 'plain' : 'main', id: 'import-done', onclick: () => { closeSheet(); go('map'); globe.fit(listAll().filter(placed)); } }, 'See the map')));
  if (!(await Promise.all(saves)).every(Boolean)) report(false);
};

/* ---------- editor ---------- */
let draft = null, draftWaiting = null, draftTimer;
const keepDraft = () => { clearTimeout(draftTimer); draftTimer = setTimeout(() => draft && store.putDraft(draft), 350); };
async function closeDraft() { draft = draftWaiting = null; clearTimeout(draftTimer); await store.dropDraft(); }
function resume() { const d = draftWaiting; draftWaiting = null; for (const k in d.blobs) store.hold(k, d.blobs[k]); edit(d.rec, d.blobs, d.isNew, false); }
function edit(rec, blobs = {}, isNew = false, tip = false) {
  draft = { rec: structuredClone(rec), blobs, isNew, changed: isNew }; draftWaiting = null; const r = draft.rec; if (isNew) keepDraft();
  const touch = () => { draft.changed = true; keepDraft(); };
  const spot = h('div', { class: 'spot' }), tagList = h('ul', { class: 'tags' }), pics = h('div', { class: r.photos.length > 1 ? 'editphotos' : '' });
  const drawSpot = () => spot.replaceChildren(h('p', {}, placed(r) ? whereText(r) : 'No location yet', h('small', {}, !placed(r) ? 'Search for a city or tap the map' : r.source === 'photo' ? 'From the photo’s GPS' : 'Pin placed by you')),
    h('button', { type: 'button', id: 'edit-spot', onclick: async () => { const s = await pickSpot(r); if (s) { Object.assign(r, s); touch(); drawSpot(); } $('#edit-spot')?.focus({ preventScroll: true }); } }, placed(r) ? 'Move pin' : 'Set location'));
  const drawTags = () => { tagList.replaceChildren(...r.tags.map(t => h('li', {}, t, h('button', { type: 'button', 'aria-label': `Remove tag ${t}`, onclick: () => { r.tags = r.tags.filter(x => x !== t); touch(); drawTags(); } }, '×')))); tagList.hidden = !r.tags.length; };
  const drawPics = () => { const solo = r.photos.length < 2; pics.className = solo ? '' : 'editphotos';
    pics.replaceChildren(...r.photos.map((p, i) => h('figure', { class: 'photo' }, h('img', { src: store.photoUrl(p), alt: i ? 'Newer photo' : 'Your photo' }), !solo && i > 0 && h('div', {}, h('label', { htmlFor: 'pd-' + p.key }, 'Photo date'), h('input', { type: 'date', id: 'pd-' + p.key, value: p.date || '', onchange: e => { p.date = e.target.value; touch(); } })),
      !solo && h('button', { type: 'button', class: 'link danger', onclick: () => { r.photos.splice(i, 1); if (!i) { r.date = r.photos[0].date || r.date; $('#f-date').value = r.date; } touch(); drawPics(); } }, 'Remove photo')))); };
  const addTag = el => { for (const t of el.value.split(',').map(s => s.trim().replace(/^#/, '').slice(0, 40)).filter(Boolean)) if (!r.tags.some(x => fold(x) === fold(t))) { r.tags.push(t); touch(); } el.value = ''; drawTags(); };
  const known = [...new Set(store.all().flatMap(x => x.tags || []))].slice(0, 60);
  const form = h('form', { onsubmit: async e => {
    e.preventDefault(); addTag($('#f-tag')); const btn = form.querySelector('.savebar .main'); if (btn.disabled) return; btn.disabled = true; btn.textContent = 'Saving…';
    r.autoTitle = !r.title.trim(); r.title = r.title.trim() || r.place || 'Untitled'; r.story = r.story.trim(); r.photos[0].date = r.date;
    const wasNew = isNew, ok = await store.save(r, blobs); await closeDraft(); go('m-' + r.id, wasNew); report(ok, wasNew ? 'Saved to your map' : 'Changes saved');
  } }, pics, tip && h('p', { class: 'flag', style: 'margin-top:14px' }, 'This photo has no location in it. Phones often remove it when a photo is shared or sent. On iPhone, look for Options in the photo picker and turn on Location.'),
    h('label', { htmlFor: 'f-title' }, 'Title'), h('input', { id: 'f-title', maxLength: 120, value: r.autoTitle ? '' : r.title, placeholder: r.place || 'Name this memory', oninput: e => { r.title = e.target.value; r.autoTitle = false; touch(); } }),
    h('label', { htmlFor: 'f-date' }, 'Date'), h('input', { id: 'f-date', type: 'date', value: r.date || '', oninput: e => { r.date = e.target.value; touch(); } }), isNew && !r.date && h('p', { class: 'help' }, 'This photo doesn’t say when it was taken.'),
    h('div', { class: 'label' }, 'Location'), spot,
    h('label', { htmlFor: 'f-story' }, 'Story'), h('textarea', { id: 'f-story', maxLength: 20000, value: r.story, placeholder: 'What did you do and see here?', oninput: e => { r.story = e.target.value; touch(); } }),
    h('label', { htmlFor: 'f-tag' }, 'Tags'), h('input', { id: 'f-tag', list: 'known-tags', autocomplete: 'off', enterKeyHint: 'done', placeholder: 'food, with Sam, hiking', onkeydown: e => { if (e.key === 'Enter' && e.target.value.trim()) { e.preventDefault(); addTag(e.target); } }, oninput: e => { if (e.target.value.includes(',')) addTag(e.target); }, onblur: e => addTag(e.target) }), h('datalist', { id: 'known-tags' }, known.map(t => h('option', { value: t }))), tagList,
    h('div', { class: 'savebar' }, h('button', { type: 'button', class: 'plain', id: 'edit-cancel', onclick: cancel }, 'Cancel'), h('button', { class: 'main', id: 'edit-save' }, isNew ? 'Save memento' : 'Save changes')));
  async function cancel() { if (draft?.changed && !await ask(isNew ? 'Discard this memento?' : 'Discard your changes?', isNew ? 'The photo and anything you wrote won’t be saved.' : 'The memento stays as it was.', 'Discard', 'Keep editing')) return; await closeDraft(); show(); }
  if (r.autoTitle) r.title = '';
  drawPics(); drawSpot(); drawTags();
  present('full edit', paperOf(r.id), h('div', { class: 'wrap' }, h('div', { class: 'bar' }, h('h1', { tabIndex: -1 }, isNew ? 'New memento' : 'Edit memento')), form));
}
async function addNewer(id, p) {
  const rec = store.get(id); if (!rec) return; const key = uid(); store.hold(key, p); let date = p.meta.date;
  openSheet(h('h2', {}, 'Then and now'), h('p', {}, `Add this photo to “${rec.title}”.`), h('figure', { class: 'photo' }, h('img', { src: store.photoUrl({ key }), alt: 'The photo you picked' })), h('form', { onsubmit: async e => {
    e.preventDefault(); closeSheet(); const next = structuredClone(store.get(id) || rec); next.photos.push({ key, full: null, thumb: null, w: p.w, h: p.h, date });
    const saving = store.save(next, { [key]: { full: p.full, thumb: p.thumb } }); show(); page.scrollTop = 0; report(await saving, 'Newer photo added'); } },
    h('label', { htmlFor: 'newer-date' }, 'When was it taken?'), h('input', { type: 'date', id: 'newer-date', value: date, oninput: e => { date = e.target.value; } }), h('div', { class: 'stack' }, h('button', { class: 'main', id: 'newer-save' }, 'Add to memento'), h('button', { type: 'button', class: 'plain', onclick: () => closeSheet() }, 'Cancel'))));
}

/* ---------- pages ---------- */
function present(cls, paper, ...kids) { page.className = cls; page.style.setProperty('--paper', paper || ''); if (!paper) page.style.removeProperty('--paper'); page.replaceChildren(...kids); page.hidden = !!picking; page.scrollTop = 0; if (navigator.userActivation?.hasBeenActive ?? true) page.querySelector('h1')?.focus({ preventScroll: true }); }
const back = (href, text) => h('a', { class: 'round', href }, h('span', { 'aria-hidden': 'true', style: 'font-size:28px;line-height:1' }, '‹'), text);
const svg = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild; };

function slider(a, b) {
  let x = 50; const box = h('div', { class: 'tn', tabIndex: 0, role: 'slider', 'aria-label': 'Compare then and now', 'aria-valuemin': 0, 'aria-valuemax': 100, style: `aspect-ratio:${a.w || 4}/${a.h || 5};max-height:72vh;width:100%` },
    h('img', { src: store.photoUrl(a), alt: `Then: ${niceDate(a.date) || 'date unknown'}`, draggable: false }), h('img', { class: 'new', src: store.photoUrl(b), alt: `Now: ${niceDate(b.date) || 'date unknown'}`, draggable: false }), h('i'),
    h('b', { class: 'l' }, a.date?.slice(0, 4) || 'Then'), h('b', { class: 'r' }, b.date?.slice(0, 4) || 'Now'));
  const set = v => { x = Math.min(100, Math.max(0, v)); box.style.setProperty('--x', x + '%'); box.setAttribute('aria-valuenow', Math.round(x)); };
  const from = e => { const r = box.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
  let on = false; box.onpointerdown = e => { on = true; box.setPointerCapture(e.pointerId); from(e); }; box.onpointermove = e => on && from(e); box.onpointerup = box.onpointercancel = () => { on = false; };
  box.onkeydown = e => { const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key]; if (d) { e.preventDefault(); set(x + d); } }; set(50); return box;
}
function memento(id, thump) {
  const r = store.get(id);
  if (!r) return present('', PAPERS[1], h('div', { class: 'wrap' }, h('div', { class: 'bar' }, back('#map', 'Map')), h('h1', { tabIndex: -1 }, store.status.phase === 'connecting' ? 'Opening…' : 'This memento isn’t here'), h('p', { style: 'margin-top:10px' }, store.status.phase === 'connecting' ? '' : 'It may have been deleted.')));
  const ph = photosOf(r), frame = h('figure', { class: 'photo' }, [0, 1, 2, 3].map(() => h('span', { class: 'corner' }))), strip = h('div', { class: 'strip' }); let now = ph.length - 1;
  const paint = () => { frame.querySelector('.tn,img')?.remove(); frame.prepend(ph.length > 1 ? slider(ph[0], ph[now]) : h('img', { src: store.photoUrl(ph[0]), alt: r.title, style: ph[0].w ? `aspect-ratio:${ph[0].w}/${ph[0].h}` : '' }));
    strip.replaceChildren(...ph.slice(1).map((p, i) => h('button', { type: 'button', 'aria-pressed': String(i + 1 === now), onclick: () => { now = i + 1; paint(); } }, h('img', { src: store.photoUrl(p, 'thumb'), alt: '' }), niceDate(p.date, true) || 'No date'))); strip.hidden = ph.length < 3; };
  paint();
  present('memento' + (thump ? ' thump' : ''), paperOf(id), h('div', { class: 'wrap' }, h('div', { class: 'bar' }, back('#map', 'Map'), r.demo && h('span', { class: 'demo-tag' }, 'Demo')),
    store.isPending(id) && store.status.busy === 0 && h('p', { class: 'flag' }, store.unsaved().find(e => e.id === id)?.error || 'Not saved yet.'),
    h('div', {}, frame, strip), h('div', {}, h('div', { class: 'head' }, svg(stamp(r)), h('h1', { tabIndex: -1 }, r.title), h('p', {}, whereText(r)), h('p', { class: r.date ? '' : 'quiet' }, niceDate(r.date) || 'No date')),
      r.story && h('p', { class: 'story' }, r.story), r.tags?.length > 0 && h('ul', { class: 'tags', 'aria-label': 'Tags' }, r.tags.map(t => h('li', {}, t))),
      h('div', { class: 'acts' }, h('button', { class: 'main', id: 'newer', onclick: () => { oneTarget = id; one.click(); } }, 'Add a newer photo'),
        placed(r) ? h('button', { class: 'plain', id: 'on-map', onclick: () => { go('map'); globe.fly(r.lat, r.lng, Math.max(globe.k, 14)); } }, 'See on map') : h('button', { class: 'plain', id: 'set-spot', onclick: () => place(r) }, 'Set location'),
        h('button', { class: 'plain', id: 'edit', onclick: () => edit(r) }, 'Edit'), h('button', { class: 'plain danger', id: 'delete', onclick: async () => {
          if (!await ask('Delete this memento?', `“${r.title}”, its story and ${ph.length > 1 ? `${ph.length} photos` : 'its photo'} will be gone for good.`, 'Delete memento')) return;
          const p = store.remove(id); go('map'); report(await p, 'Memento deleted'); } }, 'Delete')))));
}
async function place(r) {
  const s = await pickSpot(r); if (!s) return false; const next = { ...structuredClone(store.get(r.id) || r), ...s }; if (next.autoTitle) next.title = s.place || next.title;
  const p = store.save(next); show(); report(await p, `Pinned in ${s.place}`); return true;
}
function unplaced() {
  const list = listAll().filter(r => !placed(r));
  present('', PAPERS[3], h('div', { class: 'wrap' }, h('div', { class: 'bar' }, back('#map', 'Map')), h('h1', { tabIndex: -1, style: 'font-size:36px' }, 'Needs a location'),
    h('p', { style: 'margin-top:8px' }, list.length ? 'These photos didn’t say where they were taken. Place one and its pin appears on the map.' : 'Every memento has a place on the map.'),
    list.length ? h('ul', { class: 'rows' }, list.map(r => h('li', {}, h('img', { src: store.photoUrl(r.photos[0], 'thumb'), alt: '' }), h('div', {}, h('a', { href: '#m-' + r.id }, h('b', {}, r.title)), h('small', {}, niceDate(r.date) || 'No date')), h('button', { class: 'main', onclick: () => place(r) }, 'Place'))))
      : h('div', { class: 'acts' }, h('button', { class: 'main', onclick: () => go('map') }, 'See the map'))));
}
function passport() {
  const list = listAll(), lands = new Map(); for (const r of list) if (placed(r) && r.country) lands.set(r.country, (lands.get(r.country) || 0) + 1);
  const ids = [...lands.keys()].sort((a, b) => geo.countryName(a).localeCompare(geo.countryName(b))), own = ids.filter(geo.isSovereign), other = ids.length - own.length;
  let d = ''; for (let i = 0; i < 15; i++) { d += `M-20 ${60 + i * 26}`; for (let x = 0; x < 9; x++) d += `q60 ${(i % 2 ? -1 : 1) * (70 - i * 3)} 120 0t120 0`; }
  const box = h('div', { class: 'wrap', style: 'position:relative' }, svg(`<svg class="guilloche" viewBox="0 0 980 560" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="${d}" fill="none" stroke="#d98474" stroke-width="1.100"/></svg>`),
    h('div', { class: 'bar', style: 'position:relative' }, h('h1', { tabIndex: -1 }, 'Passport'), list.some(r => r.demo) && h('span', { class: 'demo-tag' }, 'Includes demo trip')),
    h('div', { class: 'count' }, h('p', {}, h('b', {}, own.length), own.length === 1 ? 'country' : 'countries'), h('p', {}, h('b', {}, list.length), list.length === 1 ? 'stamp' : 'stamps'), other > 0 && h('p', {}, h('b', {}, other), other === 1 ? 'territory' : 'territories')),
    list.length ? h('ul', { class: 'stamps' }, list.map(r => h('li', {}, h('a', { href: '#m-' + r.id, 'aria-label': `${r.title}, ${whereText(r)}, ${niceDate(r.date) || 'no date'}${r.demo ? ', demo' : ''}` }, svg(stamp(r)), r.demo && h('small', {}, 'Demo'))))) : h('p', { style: 'position:relative;margin-top:24px;font-size:19px' }, 'No stamps yet. Every memento you add gets one.'),
    ids.length > 0 && h('h2', {}, 'Where you’ve been'), ids.length > 0 && h('ul', { class: 'lands' }, ids.map(id => h('li', {}, h('b', {}, geo.countryName(id)), plural(lands.get(id), 'memento')))),
    h('p', { class: 'help', style: 'position:relative;margin-top:34px' }, 'Map: Natural Earth. Places: GeoNames, CC BY 4.0. Country data: world-countries, ODbL.'));
  present('passport', null, box);
}
const route = () => decodeURIComponent(location.hash.slice(1)) || 'map';
let sig = '';
function signature() {
  const r = route(); if (!r.startsWith('m-')) return r + store.all().map(x => x.id + x.updatedAt).join();
  const id = r.slice(2); return r + JSON.stringify([store.get(id)?.updatedAt, store.status.phase, store.isPending(id) && store.status.busy === 0]);
}
function go(to, thump) { if (route() === to) return show(thump); thumping = thump; location.hash = to; }
let thumping = false;
function show(thump) {
  const r = route(); sig = signature(); document.body.classList.toggle('on-map', r === 'map');
  for (const [id, on] of [['#nav-map', r !== 'passport'], ['#nav-passport', r === 'passport']]) on ? $(id).setAttribute('aria-current', 'page') : $(id).removeAttribute('aria-current');
  if (r === 'passport') passport(); else if (r === 'unplaced') unplaced(); else if (r.startsWith('m-')) memento(r.slice(2), thump); else { page.hidden = true; page.className = ''; page.replaceChildren(); drawMap(); }
}
addEventListener('hashchange', async () => {
  if (picking) endPick(null);
  if (sheet.open && !sheet.dataset.busy) closeSheet(false);
  if (draft) { if (draft.changed) { await store.putDraft(draft); draftWaiting = draft; } draft = null; }  // the back button keeps unfinished work
  const t = thumping; thumping = false; show(t);
});

/* ---------- start ---------- */
store.onChange(() => {
  drawMap(); if (picking || draft || page.hidden) return;
  // redraw an open page only when what it shows has changed
  if (signature() !== sig) { const top = page.scrollTop; show(); page.scrollTop = top; }
});
addEventListener('beforeunload', e => { if (store.unsaved().some(x => !x.onDevice) || (draft?.changed && !store.status.device)) e.preventDefault(); });
(async () => {
  try { await geo.loadWorld(); } catch { $('#tally').textContent = 'The map didn’t load. Reload to try again.'; }
  globe.group(true); globe.request(); show();
  geo.loadDetail().then(() => globe.settle()).catch(() => {}).then(() => geo.loadPlaces(fold)).then(() => globe.settle()).catch(() => {});
  document.fonts?.ready.then(() => globe.settle());
  await store.start().catch(() => { store.status.phase = 'off'; drawMap(); });
  const d = await store.getDraft(); if (d && !draft) { draftWaiting = d; drawMap(); }
})();
