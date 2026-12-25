// The flat chart of the worksheet: Mercator, circles of equal altitude, towns still possible.
import { AS, D2R, cross, dot, ll, sph, unit } from './astro.js';
import { CFG } from './config.js';
import { LAND } from '../data/land.js';
import { STATIONS } from '../data/stations.js';
import { FONT } from './skyview.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)'), ease = k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const my = lat => Math.asinh(Math.tan(cl(lat, -84, 84) * D2R)) / D2R, wrap180 = d => d - 360 * Math.round(d / 360); // Mercator ordinate, in degrees
const land = new Path2D(); for (const p of LAND) for (const r of p) { let a = 0, b = 0; for (let i = 0; i < r.length; i += 2) { a += r[i]; b += r[i + 1]; const X = a / 100, Y = -my(b / 100); i ? land.lineTo(X, Y) : land.moveTo(X, Y); } land.closePath(); }
// Towns of the game: one for each station
export const TOWNS = STATIONS.map(([n, , , lat, lon]) => ({ n, lat, lon, p: sph(lon * D2R, lat * D2R), on: true, k: 1 }));

export class Chart {
  constructor(canvas) { Object.assign(this, { c: canvas, v: null, d: { circles: [] }, fly: null, grown: null, dirty: true, left: TOWNS.length }); canvas.addEventListener('contextrestored', () => { this.dirty = true; }); }
  /** free: the station is not one of the towns, which are not drawn. */
  reset(free = false) { this.free = free; this.v = null; this.fly = this.grown = null; this.set({ circles: [] }); for (const t of TOWNS) t.k = free ? 0 : 1; }
  /** d: { circles: [{ s, a, name, bad }], pair: [positions], fix, names } */
  set(d) { this.d = d; for (const t of TOWNS) t.on = !this.free && d.circles.every(o => Math.abs(Math.asin(cl(dot(t.p, o.s), -1, 1)) - o.a) < CFG.townDeg * D2R); this.left = TOWNS.filter(t => t.on).length; this.dirty = true; }
  grow(k) { this.grown = { k, t: performance.now() }; this.frame(1500); }
  /** Closes in on the zone still possible. */
  frame(ms = 1200) {
    const W = this.c.clientWidth, H = this.c.clientHeight; if (!W || !H) { this.pending = true; return; } this.pending = false;
    const n = this.d.circles.length, f = this.d.fix, P = this.d.pair || []; let to;
    if (f) { const span = n > 4 ? 16 : n > 3 ? 24 : 36, g = ll(f.p); to = { x: g.lon / D2R, y: my(g.lat / D2R), k: Math.max(W, H) / span }; }
    else if (n) {
      const L = P.length ? P.map(p => { const g = ll(p); return [g.lon / D2R, my(g.lat / D2R)]; }) : this.ring(this.d.circles[0], 90).map(p => { const g = ll(p); return [g.lon / D2R, my(cl(g.lat / D2R, -72, 76))]; });
      const x0 = P.length ? L[0][0] : ll(this.d.circles[0].s).lon / D2R, X = L.map(q => wrap180(q[0] - x0)), Y = L.map(q => q[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), e = Math.max(...Y), m = P.length ? 22 : 6;
      to = { x: x0 + (a + b) / 2, y: (c + e) / 2, k: Math.min(W / (b - a + 2 * m), H / (e - c + 2 * m)) };
    } else to = { x: 12, y: 18, k: W / 360 };
    to.k = Math.max(to.k, W / 360, H / 300); const lim = 150 - H / 2 / to.k; to.y = cl(to.y, -Math.max(0, lim), Math.max(0, lim));
    if (!this.v || calm.matches || ms < 2) { this.v = to; this.fly = null; } else this.fly = { f: { ...this.v }, to, d: wrap180(to.x - this.v.x), t: performance.now(), ms };
    this.dirty = true;
  }
  /** Points of a circle of equal altitude, denser near the centre of the view. */
  ring(o, n, z = Math.PI / 2 - o.a) {
    const c = this.v ? sph(this.v.x * D2R, Math.atan(Math.sinh(this.v.y * D2R))) : [1, 0, 0], q = dot(c, o.s), u = unit([0, 1, 2].map(j => c[j] - q * o.s[j])), w = cross(o.s, u), out = [];
    for (let j = -n; j <= n; j++) { const th = Math.PI * Math.sign(j) * Math.abs(j / n) ** 1.8, a = Math.cos(th), b = Math.sin(th); out.push([0, 1, 2].map(i => o.s[i] * Math.cos(z) + Math.sin(z) * (a * u[i] + b * w[i]))); }
    return out;
  }
  draw(p) {
    const c = this.c, W = c.clientWidth, H = c.clientHeight; if (!W || !H) return; if (this.pending || !this.v) this.frame(1);
    const dp = Math.min(3, devicePixelRatio || 1); if (c.width !== Math.round(W * dp) || c.height !== Math.round(H * dp)) { c.width = Math.round(W * dp); c.height = Math.round(H * dp); this.frame(1); }
    const v = this.v; if (this.fly) { const f = this.fly, k = Math.min(1, (p - f.t) / f.ms), e = ease(Math.max(0, k)); v.x = f.f.x + f.d * e; v.y = f.f.y + (f.to.y - f.f.y) * e; v.k = f.f.k * (f.to.k / f.f.k) ** e; if (k === 1) this.fly = null; this.dirty = true; }
    const gk = this.grown ? cl((p - this.grown.t) / (calm.matches ? 1 : 1700), 0, 1) : 1; if (this.grown) this.dirty = true;
    for (const t of TOWNS) { const g = t.on ? 1 : 0; if (t.k !== g && (gk > .6 || g)) { t.k = calm.matches ? g : t.k + cl(g - t.k, -.07, .07); this.dirty = true; } }
    if (!this.dirty) return; this.dirty = false; if (gk === 1) this.grown = null;
    const x = c.getContext('2d'), P = (lo, la) => [W / 2 + wrap180(lo - v.x) * v.k, H / 2 - (my(la) - v.y) * v.k], Q = q => { const g = ll(q); return P(g.lon / D2R, g.lat / D2R); };
    x.setTransform(dp, 0, 0, dp, 0, 0); x.fillStyle = '#cfdedb'; x.fillRect(0, 0, W, H);
    for (const o of [-360, 0, 360]) { const X = W / 2 + (o - v.x) * v.k; if (X + 180 * v.k < 0 || X - 180 * v.k > W) continue; x.setTransform(dp * v.k, 0, 0, dp * v.k, dp * X, dp * (H / 2 + v.y * v.k)); x.fillStyle = '#f8f3e4'; x.fill(land, 'evenodd'); x.strokeStyle = '#8fa8a3'; x.lineWidth = .8 / v.k; x.stroke(land); }
    x.setTransform(dp, 0, 0, dp, 0, 0);
    const st = [30, 20, 10, 5, 2].find(s => s * v.k < Math.max(70, W / 5)) || 2; x.strokeStyle = '#26343a1c'; x.lineWidth = 1; x.beginPath();
    for (let l = Math.ceil((v.x - W / 2 / v.k) / st) * st; l <= v.x + W / 2 / v.k; l += st) { const X = W / 2 + (l - v.x) * v.k; x.moveTo(X, 0); x.lineTo(X, H); } for (let l = -80; l <= 80; l += st) { const Y = H / 2 - (my(l) - v.y) * v.k; x.moveTo(0, Y); x.lineTo(W, Y); } x.stroke();
    const n = this.d.circles.length, few = n && this.left <= 5 && this.d.names, used = [], clash = B => B[0] < 3 || B[2] > W - 3 || B[1] < 3 || B[3] > H - 3 || used.some(u => B[0] < u[2] && B[2] > u[0] && B[1] < u[3] && B[3] > u[1]);
    for (const t of TOWNS) { if (t.k < .02) continue; const q = P(t.lon, t.lat); x.globalAlpha = t.k; x.fillStyle = '#0f3d46'; x.beginPath(); x.arc(...q, n ? 3 : 1.5, 0, 7); x.fill(); } x.globalAlpha = 1;
    const line = (o, col, w, z) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); let a = null; for (const q of this.ring(o, 260, z)) { const b = Q(q); if (Math.abs(b[1]) > 2e4) { a = null; continue; } a && Math.abs(a[0] - b[0]) < 180 * v.k ? x.lineTo(...b) : x.moveTo(...b); a = b; } x.stroke(); };
    this.d.circles.forEach((o, i) => { const nw = this.grown?.k === i && gk < 1, last = i === n - 1; line(o, o.bad ? '#c8372d' : last ? '#c8372d' : '#0f3d46b0', last ? 2.2 : 1.5, nw ? (Math.PI / 2 - o.a) * ease(gk) : undefined); });
    const label = (t, q, font, col, r) => { x.font = font; const w = x.measureText(t).width; for (const [a, b] of [[r + 4, -9], [-r - 4 - w, -9], [-w / 2, r + 3], [-w / 2, -r - 21]]) { const B = [q[0] + a - 2, q[1] + b, q[0] + a + w + 2, q[1] + b + 18]; if (clash(B)) continue; used.push(B); x.textAlign = 'left'; x.textBaseline = 'middle'; x.strokeStyle = '#f8f3e4e0'; x.lineWidth = 4; x.lineJoin = 'round'; x.strokeText(t, q[0] + a, q[1] + b + 9); x.fillStyle = col; x.fillText(t, q[0] + a, q[1] + b + 9); return; } };
    // points under the stars, positions, names
    const gp = this.d.circles.map(o => [o, Q(o.s)]).filter(([, q]) => q[0] > 0 && q[0] < W && q[1] > 0 && q[1] < H); for (const [, q] of gp) used.push([q[0] - 6, q[1] - 6, q[0] + 6, q[1] + 6]);
    if (gk === 1) { if (this.d.fix) used.push((q => [q[0] - 9, q[1] - 9, q[0] + 9, q[1] + 9])(Q(this.d.fix.p))); for (const q of [...(n === 2 ? this.d.pair || [] : []), ...(this.d.fix ? [this.d.fix.p] : [])]) { x.fillStyle = '#c8372d'; x.strokeStyle = '#fff'; x.lineWidth = 2.2; x.beginPath(); x.arc(...Q(q), this.d.fix ? 6.5 : 5, 0, 7); x.fill(); x.stroke(); } }
    if (few && gk > .9) for (const t of TOWNS) if (t.on) label(t.n, P(t.lon, t.lat), `600 14px ${FONT}`, '#26343a', 7);
    for (const [o, q] of gp) { x.fillStyle = '#26343a'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.3 : 5.5, a = i * Math.PI / 5 - Math.PI / 2; x.lineTo(q[0] + r * Math.cos(a), q[1] + r * Math.sin(a)); } x.fill(); label(o.name, q, `13px ${FONT}`, '#4d5c61', 6); }
    x.strokeStyle = '#26343a55'; x.lineWidth = 1; x.strokeRect(.5, .5, W - 1, H - 1);
  }
}
