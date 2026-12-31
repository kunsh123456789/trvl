// The globe: D3 projection on a canvas, with photo pins as real buttons on top.
import { world, getPlaces } from './geo.js';
import { calm } from './util.js';

const DEG = 180 / Math.PI, HALF = Math.PI / 2;
const MIN_K = .72, MAX_K = 900, GROUP_PX = 58;
const TINTS = ['#ef7f62', '#f2b83a', '#8bb866', '#e795ad', '#dc9152'];
const LAND = '#f3ecdb', EDGE = '#a79f8a', INK = '#1c2b33';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Globe {
  constructor(root, { onOpen, onGroup, onPick }) {
    Object.assign(this, { root, onOpen, onGroup, onPick });
    this.canvas = root.querySelector('canvas'); this.g = this.canvas.getContext('2d'); this.layer = root.querySelector('.pins');
    this.lng = 12; this.lat = 34; this.k = 1; this.items = []; this.groups = []; this.visited = new Set(); this.nodes = new Map();
    this.picking = false; this.pick = null; this.shift = 0; this.labels = [];
    this.proj = d3.geoOrthographic().clipAngle(90).precision(.6);
    this.net = d3.geoGraticule().step([20, 20])();
    this.listen();
    new ResizeObserver(() => this.resize()).observe(root); this.resize();
  }
  get R() { return this.base * this.k; }
  resize() {
    const w = this.root.clientWidth, h = this.root.clientHeight; if (!w || !h) return;
    this.w = w; this.h = h; this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = w * this.dpr; this.canvas.height = h * this.dpr;
    this.base = Math.min(w * .58, h * .42); this.group(true); this.settle();
  }
  setItems(items, visited) { this.items = items; this.visited = visited; this.group(true); this.settle(); }
  setPicking(on, spot) { this.picking = on; this.pick = spot || null; this.shift = on ? -20 : 0; this.layer.classList.toggle('dim', on); this.group(true); this.settle(); }
  movePick(lat, lng) { this.pick = { lat, lng }; this.request(); }

  /* ---- motion ---- */
  turn(dx, dy) {  // move the surface by this many pixels
    const r = this.R;
    this.lng -= dx / r * DEG / Math.max(.25, Math.cos(this.lat / DEG)); this.lat = clamp(this.lat + dy / r * DEG, -86, 86);
    this.lng = ((this.lng + 540) % 360) - 180;
  }
  zoom(f, x = this.w / 2, y = this.cy) {  // keep the spot under the fingers where it is
    const k = clamp(this.k * f, MIN_K, MAX_K); f = k / this.k; this.k = k;
    const ox = clamp(x - this.w / 2, -this.R, this.R), oy = clamp(y - this.cy, -this.R, this.R);
    this.turn(-(f - 1) * ox, -(f - 1) * oy); this.moving();
  }
  step(f) { this.fly(this.lat, this.lng, clamp(this.k * f, MIN_K, MAX_K), 260); }
  stop() { cancelAnimationFrame(this.anim); this.anim = 0; }
  fly(lat, lng, k = this.k, ms) {
    this.stop(); k = clamp(k, MIN_K, MAX_K);
    if (calm() || !this.w) { Object.assign(this, { lat: clamp(lat, -86, 86), lng, k }); this.group(); this.settle(); return; }
    const a = [this.lng, this.lat], b = [lng, lat], go = d3.geoInterpolate(a, b), dist = d3.geoDistance(a, b);
    const k0 = Math.log(this.k), k1 = Math.log(k);
    // pull back for long hops so the motion reads as travel
    const top = Math.min(0, Math.log(clamp(.9 / Math.max(dist, .001), .8, 1e6)) - Math.max(k0, k1));
    ms ||= clamp(500 + dist * 700 + Math.abs(k1 - k0) * 160 - top * 180, 500, 2400);
    const t0 = performance.now();
    const tick = now => {
      const t = clamp((now - t0) / ms, 0, 1), e = t < .5 ? 4 * t ** 3 : 1 - ((2 - 2 * t) ** 3) / 2;
      if (dist > 1e-9) { const p = go(e); this.lng = p[0]; this.lat = clamp(p[1], -86, 86); }
      this.k = Math.exp(k0 + (k1 - k0) * e + top * Math.sin(Math.PI * e)); 
      if (t < 1) { this.moving(); this.anim = requestAnimationFrame(tick); } else { this.anim = 0; this.group(); this.settle(); }
    };
    this.anim = requestAnimationFrame(tick);
  }
  fit(list, max = 60) {
    if (!list.length) return this.fly(24, 12, 1);
    const c = d3.geoCentroid({ type: 'MultiPoint', coordinates: list.map(i => [i.lng, i.lat]) });
    const r = Math.max(...list.map(i => d3.geoDistance(c, [i.lng, i.lat])));
    this.fly(c[1], c[0], clamp(r > 1.2 ? 1 : Math.min(this.w, this.h * .7) * .36 / Math.max(Math.sin(r), 1e-9) / this.base, 1, max));
  }
  moving() { this.busy = true; clearTimeout(this.idle); this.idle = setTimeout(() => this.settle(), 160); this.group(); this.request(); }
  settle() { this.busy = false; this.findLabels(); this.request(); }
  request() { this.frame ||= requestAnimationFrame(() => { this.frame = 0; this.draw(); }); }

  /* ---- touch, mouse, wheel, keys ---- */
  listen() {
    const el = this.root, live = new Map(); let moved = 0, vx = 0, vy = 0, last = 0, lastTap = 0, tapTimer, dragPick = false, multi = false;
    const at = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    el.addEventListener('pointerdown', e => {
      if (e.button) return;
      this.stop(); const p = at(e); live.set(e.pointerId, p);
      if (live.size === 1) { moved = 0; vx = vy = 0; multi = false; dragPick = this.picking && !!e.target.closest('.pick'); } else { multi = true; dragPick = false; }
      last = performance.now();
    });
    addEventListener('pointermove', e => {
      const o = live.get(e.pointerId); if (!o) return;
      const p = at(e), dx = p[0] - o[0], dy = p[1] - o[1];
      if (live.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy); live.set(e.pointerId, p); if (moved < 7) return;
        if (dragPick) { const s = this.unproject(p[0], p[1] - 26); if (s) { this.pick = s; this.onPick?.(s, false); this.request(); } return; }
        const now = performance.now(), dt = Math.max(1, now - last); last = now;
        vx = vx * .6 + dx / dt * .4; vy = vy * .6 + dy / dt * .4; this.turn(dx, dy); this.moving();
      } else {
        const other = [...live].find(([id]) => id !== e.pointerId)[1];
        const d0 = Math.hypot(o[0] - other[0], o[1] - other[1]), d1 = Math.hypot(p[0] - other[0], p[1] - other[1]);
        live.set(e.pointerId, p); moved = 99;
        this.turn(dx / 2, dy / 2); if (d0 > 8 && d1 > 8) this.zoom(d1 / d0, (p[0] + other[0]) / 2, (p[1] + other[1]) / 2); else this.moving();
      }
    });
    const up = e => {
      const p = live.get(e.pointerId); if (!p) return; live.delete(e.pointerId); if (live.size) return;
      if (e.type === 'pointercancel') return;
      if (moved < 7 && !multi) {
        if (e.target.closest?.('.pin')) return;
        const now = performance.now(), twice = now - lastTap < 300; lastTap = twice ? 0 : now; clearTimeout(tapTimer);
        if (twice) { this.zoomTo(2.2, p); return; }
        const s = this.picking && this.unproject(...p);
        if (s) tapTimer = setTimeout(() => { this.pick = s; this.onPick?.(s, true); this.request(); }, 220);
      } else if (dragPick) { this.onPick?.(this.pick, true); }
      else if (!multi && performance.now() - last < 60 && Math.hypot(vx, vy) > .08 && !calm()) {
        let t = performance.now();
        const glide = now => { const dt = Math.min(40, now - t); t = now; this.turn(vx * dt, vy * dt); const f = Math.exp(-dt / 280); vx *= f; vy *= f; this.moving(); this.anim = Math.hypot(vx, vy) > .015 ? requestAnimationFrame(glide) : 0; };
        this.anim = requestAnimationFrame(glide);
      }
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    el.addEventListener('click', e => { if (moved >= 7 && e.detail) { e.stopPropagation(); e.preventDefault(); } moved = 0; }, true);
    el.addEventListener('wheel', e => { e.preventDefault(); this.stop(); this.zoom(Math.exp(-clamp(e.deltaY, -80, 80) * (e.ctrlKey ? .012 : .004)), ...at(e)); }, { passive: false });
    this.canvas.addEventListener('keydown', e => {
      const m = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
      if (m) { this.turn(...m); this.moving(); } else if (e.key === '+' || e.key === '=') this.step(1.6); else if (e.key === '-') this.step(1 / 1.6);
      else if (e.key === 'Enter' && this.picking) { const s = { lat: this.lat, lng: this.lng }; this.pick = s; this.onPick?.(s, true); this.request(); } else return;
      e.preventDefault();
    });
  }
  zoomTo(f, [x, y]) { const s = this.unproject(x, y); s ? this.fly(s.lat, s.lng, this.k * f, 420) : this.step(f); }
  unproject(x, y) {
    if (Math.hypot(x - this.w / 2, y - this.cy) >= this.R) return null;
    this.aim(); const p = this.proj.invert([x, y]); return p && Number.isFinite(p[0]) ? { lat: p[1], lng: p[0] } : null;
  }
  aim() { this.cy = this.h * .5 + this.shift; this.proj.rotate([-this.lng, -this.lat]).scale(this.R).translate([this.w / 2, this.cy]).clipExtent([[-20, -20], [this.w + 20, this.h + 20]]); }

  /* ---- grouping: depends on zoom only, so groups stay put while the globe turns ---- */
  group(force) {
    if (!force && this.gk && Math.abs(Math.log(this.k / this.gk)) < .12) return; this.gk = this.k;
    const near = GROUP_PX / (this.R || 1), out = [];
    for (const it of this.items) {
      const p = [it.lng, it.lat]; let best = null, bd = near;
      for (const g of out) { if (Math.abs(g.lat - it.lat) > near * DEG) continue; const d = d3.geoDistance([g.lng, g.lat], p); if (d < bd) { bd = d; best = g; } }
      if (best) best.list.push(it); else out.push({ lat: it.lat, lng: it.lng, list: [it] });
    }
    this.groups = out; const seen = new Set();
    for (const g of out) {
      const id = g.list[0].id + ':' + g.list.length + ':' + g.list[0].thumb; seen.add(id); g.node = this.nodes.get(id);
      if (!g.node) { g.node = this.pin(g); this.nodes.set(id, g.node); this.layer.append(g.node); }
      g.node.onclick = () => this.open(g);
    }
    for (const [id, n] of this.nodes) if (!seen.has(id)) { n.remove(); this.nodes.delete(id); }
  }
  pin(g) {
    const b = document.createElement('button'), n = g.list.length, first = g.list[0];
    b.className = 'pin' + (n > 1 ? ' many' : ''); b.type = 'button'; b.style.setProperty('--tilt', first.tilt + 'deg');
    b.setAttribute('aria-label', n > 1 ? `${n} mementos near ${first.place}` : first.title);
    for (const it of g.list.slice(0, n > 1 ? 2 : 1).reverse()) { const i = document.createElement('img'); i.alt = ''; i.draggable = false; i.src = it.thumb; b.append(i); }
    if (n > 1) { const c = document.createElement('span'); c.textContent = n; b.append(c); }
    return b;
  }
  open(g) {
    if (this.picking) return;
    if (g.list.length === 1) return this.onOpen(g.list[0].id);
    const c = d3.geoCentroid({ type: 'MultiPoint', coordinates: g.list.map(i => [i.lng, i.lat]) });
    const spread = Math.max(...g.list.map(i => d3.geoDistance(c, [i.lng, i.lat])));
    if (spread * this.base * MAX_K < GROUP_PX || this.k > MAX_K * .9) return this.onGroup(g.list.map(i => i.id));
    this.fly(c[1], c[0], Math.max(this.k * 1.8, Math.min(this.w, this.h) * .3 / (spread * this.base)));
  }

  /* ---- drawing ---- */
  findLabels() {
    this.labels = []; if (!this.w) return; this.aim();
    const c = [this.lng, this.lat], view = Math.asin(Math.min(1, Math.hypot(this.w, this.h) / 2 / this.R)), taken = [], g = this.g;
    const add = (name, lng, lat, size, dot) => {
      const d = d3.geoDistance(c, [lng, lat]); if (d > Math.min(view, 1.2)) return false;
      const p = this.proj([lng, lat]); g.font = `${dot ? 500 : 600} ${size}px "Atkinson Hyperlegible Next", sans-serif`;
      const w = g.measureText(name).width / 2 + 6, y = p[1] + (dot ? 12 : 0), box = [p[0] - w, y - 10, p[0] + w, y + 10];
      if (box[0] < 0 || box[2] > this.w || taken.some(t => t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1])) return false;
      taken.push(box); this.labels.push({ name, at: [lng, lat], size, dot }); return true;
    };
    if (this.k < 14) for (const l of world.labels) { if (this.labels.length > 26 || l.r * this.R < 46) break; add(l.name, l.c[0], l.c[1], 13); }
    const P = this.k > 3.2 && getPlaces(); if (!P) return;
    const dLat = view * DEG, dLng = dLat / Math.max(.1, Math.cos(this.lat / DEG));
    for (let i = 0, n = 0; i < P.n && n < 22 && i < (this.k > 20 ? P.n : 2500); i++) {
      if (Math.abs(P.lat[i] - this.lat) > dLat) continue; const dx = Math.abs(P.lng[i] - this.lng); if (Math.min(dx, 360 - dx) > dLng) continue;
      if (add(P.name[i], P.lng[i], P.lat[i], 13, true)) n++;
    }
  }
  draw() {
    if (!this.w) return; this.aim();
    const { g, w, h, dpr, R, proj } = this, cx = w / 2, cy = this.cy, c = [this.lng, this.lat];
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const whole = R < Math.hypot(w, h);
    if (whole) {
      g.beginPath(); g.arc(cx + R * .03, cy + R * .06, R * 1.015, 0, 7); g.fillStyle = 'rgba(3,24,31,.35)'; g.fill();
      g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = '#7cc0c1'; g.fill();
    } else { g.fillStyle = '#7cc0c1'; g.fillRect(0, 0, w, h); }
    const path = d3.geoPath(proj, g);
    if (this.k < 12) { g.beginPath(); path(this.net); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = .8; g.stroke(); }
    const view = Math.asin(Math.min(1, Math.hypot(w, h) / 2 / R)), fills = new Map();
    for (const p of (this.busy && this.k < 4.5 ? world.lo : world.hi)) {
      if (p.r * R < .5 || d3.geoDistance(c, p.c) > view + p.r + .02) continue;
      const f = this.visited.has(p.id) ? TINTS[p.tint] : LAND; let l = fills.get(f); if (!l) fills.set(f, l = []); l.push(p.geom);
    }
    g.lineJoin = 'round'; g.lineWidth = this.k > 4 ? 1.1 : .7;
    for (const [f, l] of fills) { g.beginPath(); for (const geom of l) path(geom); g.fillStyle = f; g.fill(); g.strokeStyle = f === LAND ? EDGE : '#6d4b36'; g.stroke(); }
    if (whole) {
      const s = g.createRadialGradient(cx - R * .35, cy - R * .4, R * .2, cx, cy, R);
      s.addColorStop(0, 'rgba(255,255,255,.2)'); s.addColorStop(.55, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(10,60,74,.42)');
      g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = s; g.fill();
    }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.5;
    for (const l of this.labels) {
      if (d3.geoDistance(c, l.at) > 1.3) continue; const p = proj(l.at); if (!p) continue;
      g.font = `${l.dot ? 500 : 600} ${l.size}px "Atkinson Hyperlegible Next", sans-serif`; g.strokeStyle = 'rgba(255,252,243,.85)'; g.fillStyle = INK;
      if (l.dot) { g.beginPath(); g.arc(p[0], p[1], 2.4, 0, 7); g.fill(); }
      const y = p[1] + (l.dot ? 12 : 0); g.strokeText(l.name, p[0], y); g.fillText(l.name, p[0], y);
    }
    const place = (n, lng, lat) => {
      const d = d3.geoDistance(c, [lng, lat]); let p; const on = d < HALF - .06 && (p = proj([lng, lat])) && p[0] > -50 && p[0] < w + 50 && p[1] > -10 && p[1] < h + 80;
      n.hidden = !on; if (on) { n.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; n.style.zIndex = Math.round(p[1]) + 100; }
    };
    for (const q of this.groups) place(q.node, q.lng, q.lat);
    const m = this.root.querySelector('.pick'); if (this.picking && this.pick) { place(m, this.pick.lng, this.pick.lat); m.style.zIndex = 5000; } else m.hidden = true;
  }
}
