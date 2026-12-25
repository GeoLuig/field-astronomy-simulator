// Night sky of the station: stars, Milky Way, constellations, Moon and planets, hills, clouds and fog. Drawing and choosing only: measurements never use it.
import { CFG } from './config.js';
import { D2R, altaz, apparent, dot, enu, gast, mod, sph, wrap } from './astro.js';
import { STARS, SKY } from '../data/stars.js';
import { FIGS, FIG_OF } from '../data/lines.js';
import { seeded } from './night.js';
import { bodies } from './planets.js';
import { airLoss, compass, helps, tint } from './format.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)'), cl = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
const rnd = seeded('milky way'), GAL = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.4448296300, .7469822445], [-.8676661490, -.1980763734, .4559837762]];
const MW = []; for (let i = 0; i < 2300; i++) { // soft patches, then faint grains, denser towards the centre of the Galaxy
  const l = rnd() * 2 * Math.PI, big = i < 330, c = Math.cos(l) * .5 + .5; if (rnd() > .35 + .65 * c) continue;
  const g = sph(l, (rnd() + rnd() + rnd() - 1.5) * (big ? 7 : 13) * D2R); MW.push([[0, 1, 2].map(k => GAL[0][k] * g[0] + GAL[1][k] * g[1] + GAL[2][k] * g[2]), big, (.4 + .6 * c) * (.5 + .5 * rnd())]);
}
const blob = document.createElement('canvas'); blob.width = blob.height = 64;
{ const x = blob.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#cfe6ee'); g.addColorStop(1, '#cfe6ee00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
const vec = (az, alt) => [Math.cos(alt) * Math.sin(az), Math.cos(alt) * Math.cos(az), Math.sin(alt)]; // east, north, up
// Colour of the sky from the zenith to the horizon, for the altitude of the Sun in degrees: night, twilight, day
const SKIES = [[-14, '071820', '0d3340', '2a6066', '7fa58f'], [-9, '0a2230', '15465a', '41747a', 'b8956f'], [-5, '123a50', '2b6377', '7d8f86', 'e0a56c'], [0, '2a6382', '4a8aa3', '93b3ad', 'f0c48c'], [8, '2f7299', '4f93b3', '86b7c4', 'c3d9d6']], hex = c => [0, 2, 4].map(k => parseInt(c.slice(k, k + 2), 16));
const mix = (a, b, k) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const skyAt = h => { const k = Math.max(1, SKIES.findIndex((s, i) => i && (h < s[0] || i === SKIES.length - 1))), a = SKIES[k - 1], b = SKIES[k], f = cl((h - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3, 4].map(i => mix(a[i], b[i], f)); };
export const FONT = 'Figtree, system-ui, sans-serif';

/** Clouds of a night: the same for everybody with the same code. They drift slowly. */
export function makeClouds(night) {
  if (!night.cond.cloud) return null; const r = seeded(night.code + 'c'), L = Array.from({ length: CFG.clouds }, () => ({ az: r() * 360, alt: 22 + 40 * r(), r: 11 + 7 * r(), s: r() * 98, v: .8 + .6 * r() }));
  const at = (c, ms) => (c.az + c.v * (ms - night.start) / 6e4) * D2R; // about one degree a minute
  return { L, at, hidden: (az, alt, ms) => { const v = vec(az, alt); return L.some(c => dot(v, vec(at(c, ms), c.alt * D2R)) > Math.cos(c.r * D2R * .8)); } };
}
export class SkyView {
  /** get(): { night, clouds, ms, av, hi, free, seen: Set, reserved: [[x0,y0,x1,y1]], figs: constellations on, names: with their names } ; on: { pick(i), hover(i, touch), body(name) } */
  constructor(canvas, get, on) {
    Object.assign(this, { c: canvas, get, on, view: { az: Math.PI, alt: 34 * D2R, fov: 84 * D2R }, hits: [], wander: [], hover: null, focus: null, fly: null });
    const v = this.view, pts = new Map(); let g = null;
    const loc = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, gap = () => { const [a, b] = [...pts.values()]; return Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); };
    const near = (X, Y, lim) => { let b = null; for (const h of this.hits) { const q = Math.hypot(h.x - X, h.y - Y); if (q < lim && (!b || q < b.q)) b = { q, i: h.i }; } return b?.i ?? null; };
    canvas.addEventListener('pointerdown', e => { if (this.fly) return; canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, loc(e)); g = { p: loc(e), az: v.az, alt: v.alt, fov: v.fov, far: pts.size > 1 ? 99 : 0, d: pts.size > 1 ? gap() : 0 }; });
    canvas.addEventListener('pointermove', e => {
      const p = loc(e); if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') { this.focus = null; this.setHover(near(...p, 26)); } return; }
      pts.set(e.pointerId, p); if (!g || this.fly) return; if (pts.size > 1) { this.zoom(g.fov * g.d / gap()); return; }
      const dx = p[0] - g.p[0], dy = p[1] - g.p[1], k = v.fov / this.S; g.far = Math.max(g.far, Math.hypot(dx, dy)); if (g.far < 7) return;
      v.az = mod(g.az - dx * k / Math.max(.35, Math.cos(v.alt)), 2 * Math.PI); v.alt = cl(g.alt + dy * k, 12 * D2R, 78 * D2R);
    });
    const end = e => {
      pts.delete(e.pointerId); const d = g; g = null; if (!d || d.far >= 7 || e.type !== 'pointerup') return;
      const [X, Y] = loc(e), i = near(X, Y, 34), far = i === null ? 1e9 : Math.min(...this.hits.filter(h => h.i === i).map(h => Math.hypot(h.x - X, h.y - Y))), w = this.wander.find(w => Math.hypot(w.x - X, w.y - Y) < Math.min(w.r + 12, far));
      if (w && this.get().free) { this.on.body(w.name); return; } if (i === null) { this.setHover(null); return; }
      if (e.pointerType === 'mouse' || this.hover === i) this.on.pick(i); else this.setHover(i, true); // touch: the first tap tells, the second observes
    };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && this.focus === null) this.setHover(null); });
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom(v.fov * Math.exp(e.deltaY * .001)); }, { passive: false });
    canvas.addEventListener('keydown', e => {
      const s = this.get(); if (!s.free || this.fly) return; const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { // next highlighted star around the horizon; with Shift, every visible star
        e.preventDefault(); const L = (e.shiftKey ? s.av : s.hi).slice().sort((a, b) => a.az - b.az); if (!L.length) return;
        const from = L.find(o => o.i === this.hover)?.az ?? v.az, d = L.map(o => [mod(step * (o.az - from), 2 * Math.PI), o]).filter(o => o[1].i !== this.hover).sort((a, b) => a[0] - b[0]), o = (d[0] || [0, L[0]])[1];
        this.focus = o.i; this.setHover(o.i, true); this.turn(o.az, cl(o.alt - 4 * D2R, 20 * D2R, 60 * D2R), v.fov, 350);
      } else if ((e.key === 'Enter' || e.key === ' ') && this.hover !== null) { e.preventDefault(); this.on.pick(this.hover); }
      else if (e.key === '+') this.zoom(v.fov / 1.2); else if (e.key === '-') this.zoom(v.fov * 1.2);
    });
    canvas.addEventListener('blur', () => { if (this.focus !== null) { this.focus = null; this.setHover(null); } });
  }
  setHover(i, tell = false) { if (i === this.hover && !tell) return; this.hover = i; this.c.style.cursor = i !== null ? 'pointer' : 'grab'; this.on.hover(i, tell); }
  zoom(f) { this.view.fov = cl(f, 35 * D2R, 110 * D2R); }
  turn(az, alt, fov, ms, cb) { const v = this.view; this.fly = { f: { ...v }, d: wrap(az - v.az), alt, fov, t: performance.now(), ms: calm.matches ? 1 : ms, cb }; }
  prepare(night) {
    const E = night.sky.ep(night.start).E; this.key = night.code; this.bg = SKY.map(s => ({ m: s[2], bv: s[3], col: tint(s[3]), q: apparent([0, '', s[0], s[1], 0, 0, 0], E) })); this.main = STARS.map((s, i) => ({ i, m: s[7], col: tint(s[8]), glow: [tint(s[8], .6), tint(s[8], 0)], q: apparent(s, E) }));
    this.wk = null; const V = (a, b) => apparent([0, '', a, b, 0, 0, 0], E);
    this.figs = FIGS.map(([, name, mean, rank, L]) => { const l = L.map(p => Array.from({ length: p.length / 2 }, (_, k) => V(p[2 * k], p[2 * k + 1]))); return { name, mean, rank, L: l, mid: l.flatMap(q => q.slice(1).flatMap((b, k) => [.25, .75].map(t => { const a = q[k], v = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * t), n = Math.hypot(...v); return v.map(x => x / n); }))) }; }); const r = seeded(night.code + 'h'); this.sd = Array.from({ length: 9 }, () => r() * 6.28); this.hover = this.focus = this.fly = null;
  }
  ridge(a, l) { const s = this.sd; return D2R * (l === 0 ? 4.5 + 2.8 * Math.sin(2 * a + s[0]) + 1.9 * Math.sin(5 * a + s[1]) + .8 * Math.abs(Math.sin(11 * a + s[2])) : l === 1 ? 1.3 + 1.6 * Math.sin(3 * a + s[3]) + .9 * Math.sin(7 * a + s[4]) + .4 * Math.sin(23 * a + s[5]) : -4 + 1.3 * Math.sin(2 * a + s[6]) + .5 * Math.sin(13 * a + s[7])); }
  draw(p) {
    const s = this.get(), c = this.c, W = c.clientWidth, H = c.clientHeight, dp = Math.min(2, devicePixelRatio || 1); if (!W || !H || !s.night || this.key !== s.night.code) return;
    if (c.width !== Math.round(W * dp) || c.height !== Math.round(H * dp)) { c.width = Math.round(W * dp); c.height = Math.round(H * dp); }
    const v = this.view;
    if (this.fly) { const f = this.fly, k = Math.min(1, (p - f.t) / f.ms), e = ease(Math.max(0, k)); v.az = mod(f.f.az + f.d * e, 2 * Math.PI); v.alt = f.f.alt + (f.alt - f.f.alt) * e; v.fov = f.f.fov * (f.fov / f.f.fov) ** e; if (k === 1) { this.fly = null; f.cb?.(); } }
    const x = c.getContext('2d'); x.setTransform(dp, 0, 0, dp, 0, 0); const S = this.S = Math.max(W, H * .9), K = S / (4 * Math.tan(v.fov / 4)), cx = W / 2, cy = H / 2, fog = s.night.cond.fog, sunH = s.night.sky.sunAlt(s.ms) / D2R, light = cl((sunH + 14) / 16, 0, 1), lim = sunH < CFG.sunLimit ? 99 : 6.3 - (sunH - CFG.sunLimit) * .62, fade = m => cl((lim - m) / 1.2, 0, 1); // lim: faintest star that the daylight leaves
    this.light = light;
    const f = vec(v.az, v.alt), ri = vec(v.az + Math.PI / 2, 0), up = vec(v.az, v.alt + Math.PI / 2), P = e => { const z = dot(e, f); if (z < -.4) return null; const k = 2 * K / (1 + z); return [cx + k * dot(e, ri), cy - k * dot(e, up)]; }, out = (q, m = 0) => q[0] < -m || q[0] > W + m || q[1] < -m || q[1] > H + m;
    const yh = P(vec(v.az, 0))[1], g = x.createLinearGradient(0, yh - Math.max(H, 500) * 1.1, 0, yh + 8);
    const tones = fog ? ['13262d', '29434a', '4a666a', '7c918f'].map((c, i) => mix(c, ['5b7278', '6f868a', '82989a', '9fb0ae'][i], light)) : skyAt(sunH); [0, .55, .86, 1].forEach((k, i) => g.addColorStop(k, tones[i])); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const sky = s.night.sky, lst = gast(s.ms, sky.ep(s.ms).E) + sky.lon, eq = q => enu(q, lst, sky.lat);
    if (!fog && light < .45) {
      const dim = 1 - light / .45; x.globalCompositeOperation = 'screen';
      for (const [q, big, al] of MW) { const e = eq(q); if (e[2] < -.02) continue; const r = P(e); if (!r || out(r, big ? 90 : 0)) continue; const h = cl(e[2] * 3, 0, 1); if (big) { const w = K * .17; x.globalAlpha = .085 * al * h * dim; x.drawImage(blob, r[0] - w, r[1] - w, 2 * w, 2 * w); } else { x.globalAlpha = .5 * al * h * dim; x.fillStyle = '#dff0f2'; x.fillRect(r[0], r[1], 1.1, 1.1); } }
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    }
    if (!this.wk || Math.abs(this.wk.ms - s.ms) > 2e4) this.wk = { ms: s.ms, L: bodies(s.ms, sky.lat, lst) }; const small = W <= 640, lit = this.hover === null ? -1 : FIG_OF[this.hover], moon = this.wk.L.at(-1);
    { const e = eq(moon.q), q = e[2] > -.1 && P(e), R = K * .8; if (q && !fog) { const g = x.createRadialGradient(...q, 0, ...q, R), a = Math.round(52 * (1 - light) * moon.lit ** 2 * (s.clouds?.hidden(altaz(e).az, altaz(e).alt, s.ms) ? .5 : 1)).toString(16).padStart(2, '0'); g.addColorStop(0, '#d5e8ea' + a); g.addColorStop(1, '#d5e8ea00'); x.fillStyle = g; x.fillRect(q[0] - R, q[1] - R, 2 * R, 2 * R); } } // moonlight
    { const e = eq(this.wk.L[0].q), q = sunH > -13 && P(e); if (q) { // the Sun, and its light on the horizon before it rises and after it sets
      const R = K * (.9 + .3 * light), a = fog ? .28 : sunH < 0 ? cl((sunH + 13) / 13, 0, 1) * .5 : .55, g = x.createRadialGradient(...q, 0, ...q, R); g.addColorStop(0, `rgba(255,${sunH < 4 ? 196 : 240},${sunH < 4 ? 130 : 205},${a})`); g.addColorStop(1, 'rgba(255,214,160,0)'); x.fillStyle = g; x.fillRect(q[0] - R, q[1] - R, 2 * R, 2 * R);
      if (sunH > -1) { const r = Math.max(10, K * .267 * D2R); x.globalAlpha = fog ? .6 : s.clouds?.hidden(altaz(e).az, altaz(e).alt, s.ms) ? .4 : 1; x.fillStyle = sunH < 6 ? '#ffdf9e' : '#fffbe6'; x.beginPath(); x.arc(...q, r, 0, 7); x.fill(); x.globalAlpha = 1; } } }
    const lines = fog || !s.figs ? 0 : cl(1 - light * 2.6, 0, 1);
    if (lines) { // constellations in one path, and only the strokes on the screen: a path for each figure, at every frame, stopped the graphics process of some computers. That of the star under the pointer is lit
      const trace = f => { for (const l of f.L) { let a = null, on = false; for (const q of l) { const e = eq(q), b = e[2] > -.05 ? P(e) : null; if (a && b && Math.max(a[0], b[0]) > 0 && Math.min(a[0], b[0]) < W && Math.max(a[1], b[1]) > 0 && Math.min(a[1], b[1]) < H) { if (!on) x.moveTo(...a); x.lineTo(...b); on = true; } else on = false; a = b; } } };
      x.globalAlpha = lines; x.lineWidth = 1.1; x.strokeStyle = '#cfe6ee4d'; x.beginPath(); this.figs.forEach((f, k) => { if (k !== lit && !(small && f.rank > 1)) trace(f); }); x.stroke();
      if (lit >= 0 && this.figs[lit]) { x.lineWidth = 1.7; x.strokeStyle = '#dff3f8b8'; x.beginPath(); trace(this.figs[lit]); x.stroke(); }
    }
    x.globalAlpha = 1; if (!fog && lim > 0) for (const b of this.bg) { const e = eq(b.q); if (e[2] < 0) continue; const q = P(e); if (!q || out(q)) continue; const m = b.m + airLoss(e[2]); if (m > 6.3 || m > lim) continue; x.globalAlpha = Math.max(.08, Math.min(1, .5 + (5 - m) * .22)) * fade(m); x.fillStyle = b.col; const z = Math.max(1, 2.9 - m * .36); x.fillRect(q[0] - z / 2, q[1] - z / 2, z, z); }
    x.globalAlpha = 1; this.hits = []; const bright = [], av = new Set(s.av.map(o => o.i)), hi = new Set(s.hi.map(o => o.i)), lab = [], R0 = s.reserved || [], inR = (X, Y, m = 0) => R0.some(r => X > r[0] - m && X < r[2] + m && Y > r[1] - m && Y < r[3] + m);
    for (const b of this.main) {
      const e = eq(b.q); if (e[2] < 0) continue; const q = P(e); const see = fade(b.m + airLoss(e[2])); if (!q || out(q, 20) || !see) continue; const h = altaz(e), veil = s.clouds?.hidden(h.az, h.alt, s.ms) || (fog && (b.m > CFG.fog.mag || h.alt < CFG.fog.altMin * D2R));
      const tw = calm.matches ? 1 : 1 + .13 * Math.sin(p / 140 + b.i * 37) + .08 * Math.sin(p / 61 + b.i * 91), z = Math.max(1.2, 3.6 - (b.m + airLoss(e[2])) * .72) * (veil ? .6 : 1), G = z * (fog ? 9 : 5.5) * tw;
      x.globalAlpha = (fog ? (veil ? .12 : .75) : 1) * see; const gl = x.createRadialGradient(...q, 0, ...q, G); gl.addColorStop(0, b.glow[0]); gl.addColorStop(1, b.glow[1]); x.fillStyle = gl; x.beginPath(); x.arc(...q, G, 0, 7); x.fill(); x.fillStyle = b.col; x.beginPath(); x.arc(...q, z * tw, 0, 7); x.fill(); if (b.m < 2.2) bright.push({ x: q[0], y: q[1] });
      if (s.free && av.has(b.i) && !out(q, -8) && !inR(...q)) { this.hits.push({ i: b.i, x: q[0], y: q[1] }); const seen = s.seen.has(b.i), on = b.i === this.hover; if (hi.has(b.i) || seen || on) lab.push({ i: b.i, q, az: h.az, on, seen, m: b.m }); }
    }
    x.globalAlpha = 1; this.wander = []; const wl = [];
    for (const b of this.wk.L) { // the Sun, the Moon and the planets: to be seen, not observed
      const e = eq(b.q); if (e[2] < 0) continue; const q = P(e), sun = b.name === 'Sun', see = sun || b.lit !== undefined ? 1 : fade(b.m + airLoss(e[2])); if (!q || out(q, 40) || !see) continue; const h = altaz(e), veil = s.clouds?.hidden(h.az, h.alt, s.ms) || (fog && (b.m > CFG.fog.mag || h.alt < CFG.fog.altMin * D2R)), full = b.lit !== undefined; let r;
      if (sun) r = Math.max(10, K * .267 * D2R); else if (full) { r = Math.max(9, K * .26 * D2R); this.moon(x, q, r, b.lit, this.limb(P, e, eq(b.sun), q), (veil ? .3 : fog ? .8 : 1) * (1 - .3 * light), 1 - light); }
      else { const z = Math.max(1.4, 3.6 - (Math.max(-3, b.m) + airLoss(e[2])) * .72) * (veil ? .6 : 1), G = z * (fog ? 9 : 5); r = z; x.globalAlpha = (fog ? (veil ? .12 : .75) : 1) * see; const gl = x.createRadialGradient(...q, 0, ...q, G); gl.addColorStop(0, tint(b.bv, .6)); gl.addColorStop(1, tint(b.bv, 0)); x.fillStyle = gl; x.beginPath(); x.arc(...q, G, 0, 7); x.fill(); x.fillStyle = tint(b.bv); x.beginPath(); x.arc(...q, z, 0, 7); x.fill(); }
      if ((sun || !veil) && see > .3 && !out(q, -8) && !inR(...q) && e[2] > Math.sin(this.ridge(h.az, 0))) { this.wander.push({ name: b.name, x: q[0], y: q[1], r }); wl.push({ t: b.name, q, r }); }
    }
    x.globalAlpha = 1;
    if (s.clouds) { for (const c2 of s.clouds.L) for (let i = 0; i < 14; i++) { const an = i * 2.4 + c2.s, d = c2.r * .8 * Math.sqrt(i / 14), q = P(vec(s.clouds.at(c2, s.ms) + d * Math.cos(an) * 1.7 / Math.cos(c2.alt * D2R) * D2R, (c2.alt + d * Math.sin(an) * .5) * D2R)); if (!q) continue; const R = K * c2.r * .75 * D2R * (1 + .3 * Math.sin(i * 5 + c2.s)); x.globalAlpha = .34; x.drawImage(blob, q[0] - R * 1.3, q[1] - R * .8, R * 2.6, R * 1.6); } x.globalAlpha = 1; }
    (fog ? ['3f5a5f', '2b4449', '1b3036'] : ['1b4650', '10303a', '081d25']).map((c, i) => mix(c, ['5a8580', '3f6b60', '26463d'][i], light * .9)).forEach((col, l) => {
      x.fillStyle = col; x.beginPath(); let n = 0; for (let a = -105; a <= 105; a += .8) { const az = v.az + a * D2R, q = P(vec(az, this.ridge(az, l))); if (q) n++ ? x.lineTo(...q) : x.moveTo(...q); } x.lineTo(W + 4e3, H + 4e3); x.lineTo(-4e3, H + 4e3); x.fill();
      if (fog && l < 2) { const m = x.createLinearGradient(0, yh - 90, 0, yh + 70); m.addColorStop(0, '#9fb4b300'); m.addColorStop(.6, '#9fb4b355'); m.addColorStop(1, '#9fb4b300'); x.fillStyle = m; x.fillRect(0, yh - 90, W, 160); }
    });
    const top = x.createLinearGradient(0, 0, 0, 70); top.addColorStop(0, fog ? '#13262d' : '#071820'); top.addColorStop(1, fog ? '#13262d00' : '#07182000'); x.fillStyle = top; x.fillRect(0, 0, W, 70); // joins the instruction line
    // cardinal points, rings and names: a name is drawn only where nothing else is
    const used = []; x.textBaseline = 'middle'; x.textAlign = 'center'; x.font = '600 16px Literata, Georgia, serif'; x.fillStyle = '#d3e3e4';
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((t, i) => { const q = P(vec(i * Math.PI / 4, -7 * D2R)); if (!q) return; const Y = Math.min(q[1], H - 16); if (q[0] < 16 || q[0] > W - 16 || inR(q[0], Y, 16)) return; x.fillText(t, q[0], Y); used.push([q[0] - 14, Y - 11, q[0] + 14, Y + 11]); });
    for (const o of lab) used.push([o.q[0] - 12, o.q[1] - 12, o.q[0] + 12, o.q[1] + 12]);
    x.textAlign = 'left'; this.labels = []; lab.sort((a, b) => b.on - a.on || a.m - b.m);
    for (const o of lab) {
      const [X, Y] = o.q; x.strokeStyle = o.seen ? '#ff8a7d' : '#a8e6f0'; x.lineWidth = o.on ? 2.4 : 1.4; x.globalAlpha = o.on ? 1 : .8; x.beginPath(); x.arc(X, Y, o.on ? 16 : 12, 0, 7); x.stroke(); x.globalAlpha = 1;
      const T = [[STARS[o.i][1], `600 16px ${FONT}`, '#f1f5f4']]; if (o.on) T.push([`${compass(o.az)}, ${helps(o.az)}`, `14px ${FONT}`, '#c6dade']);
      const w = Math.max(...T.map(t => { x.font = t[1]; return x.measureText(t[0]).width; })), h = o.on ? 40 : 20;
      for (const [a, b] of [[20, -h / 2], [-20 - w, -h / 2], [-w / 2, 19], [-w / 2, -19 - h]]) {
        const B = [X + a - 3, Y + b - 1, X + a + w + 3, Y + b + h + 1]; if (B[0] < 4 || B[2] > W - 4 || B[1] < 4 || B[3] > H - 4) continue; if ([...used, ...R0].some(u => B[0] < u[2] && B[2] > u[0] && B[1] < u[3] && B[3] > u[1])) continue;
        used.push(B); this.labels.push(B); T.forEach((t, k) => { x.font = t[1]; x.lineWidth = 3; x.strokeStyle = '#071820a0'; x.strokeText(t[0], X + a, Y + b + 10 + 20 * k); x.fillStyle = t[2]; x.fillText(t[0], X + a, Y + b + 10 + 20 * k); }); break;
      }
    }
    if (!s.names) { this.figLabels = []; return; }
    // faint names, only where nothing else is: Moon and planets, then constellations at the centre of the part that is seen
    const IT = 'italic 15px Literata, Georgia, serif', SM = 'italic 13px Literata, Georgia, serif', wide = (t, f) => { x.font = f; return x.measureText(t).width; }, put = (T, X, Y, on) => { // X, Y: centre of the block
      const w = Math.max(...T.map(t => wide(t, T.indexOf(t) ? SM : IT))), h = T.length > 1 ? 36 : 19, B = [X - w / 2 - 4, Y - h / 2 - 2, X + w / 2 + 4, Y + h / 2 + 2]; if (B[0] < 6 || B[2] > W - 6 || B[1] < 6 || B[3] > H - 6 || [...used, ...R0].some(u => B[0] < u[2] && B[2] > u[0] && B[1] < u[3] && B[3] > u[1])) return false;
      used.push(B); x.textAlign = 'center'; T.forEach((t, k) => { x.font = k ? SM : IT; const y = Y - h / 2 + (k ? 28 : 10); x.lineWidth = 3; x.strokeStyle = light > .3 ? '#0c2a34c0' : '#07182066'; x.strokeText(t, X, y); x.fillStyle = on || light > .3 ? '#f1f7f8' : k ? '#a9c6ce94' : '#bcd5dbb8'; x.fillText(t, X, y); }); this.figLabels.push({ T, B }); return true; };
    for (const h of [...this.hits, ...bright]) used.push([h.x - 6, h.y - 6, h.x + 6, h.y + 6]);
    this.figLabels = []; for (const o of wl) used.push([o.q[0] - o.r - 2, o.q[1] - o.r - 2, o.q[0] + o.r + 2, o.q[1] + o.r + 2]);
    for (const o of wl) { const w = wide(o.t, IT) / 2 + o.r + 9; for (const [a, b] of [[w, 0], [-w, 0], [0, o.r + 15], [0, -o.r - 15]]) if (put([o.t], o.q[0] + a, o.q[1] + b, false)) break; }
    if (lines < .6) return; const C = [];
    this.figs.forEach((f, k) => { if (small && f.rank > 1 && k !== lit) return; let n = 0, X = 0, Y = 0; for (const m of f.mid) { const e = eq(m); if (e[2] < .06) continue; const q = P(e); if (!q) continue; const w = cl(Math.min(q[0], W - q[0], q[1], H - q[1]) / 40, 0, 1) * cl((e[2] - .06) / .06, 0, 1); n += w; X += w * q[0]; Y += w * q[1]; } if (n > .4 * f.mid.length) C.push({ f, on: k === lit, X: X / n, Y: Y / n }); });
    C.sort((a, b) => b.on - a.on || a.f.rank - b.f.rank || b.f.mid.length - a.f.mid.length); for (const c of C) for (const d of c.on ? [0, 22, -22, 44, -44, 66, -66] : [0, 20, -20, 38, -38]) if (put(c.f.mean ? [c.f.name, c.f.mean] : [c.f.name], c.X, c.Y + d, c.on)) break;
  }
  /** Direction on the screen, from the Moon at e towards the Sun. */
  limb(P, e, sun, q) { const k = dot(e, sun), t = [0, 1, 2].map(j => sun[j] - k * e[j]), n = Math.hypot(...t) || 1, v = [0, 1, 2].map(j => e[j] + .01 * t[j] / n), m = Math.hypot(...v), b = P(v.map(a => a / m)); return b ? Math.atan2(b[1] - q[1], b[0] - q[0]) : 0; }
  moon(x, q, r, lit, a, al, dark) { // bright limb towards the Sun, terminator as half an ellipse; by day the dark part is not seen
    x.save(); x.translate(...q); x.rotate(a); x.globalAlpha = al * dark; x.fillStyle = '#23424b'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.globalAlpha = al; x.fillStyle = '#f3efe0'; x.beginPath(); x.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); x.ellipse(0, 0, Math.abs(1 - 2 * lit) * r, r, 0, Math.PI / 2, -Math.PI / 2, lit < .5); x.fill(); x.restore();
  }
}
