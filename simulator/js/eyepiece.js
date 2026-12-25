// Eyepiece in true scale: the star moves at its real speed times the magnification. 1 CSS px = AS_PER_PX arcseconds.
// The reticle is fixed at the centre of the field, as in a real telescope: the slow-motion screws turn the telescope, and the field moves behind the lines.
import { CFG, AS_PER_PX } from './config.js';
import { AS, around, dot, enu, gast, wrap } from './astro.js';
import { STARS } from '../data/stars.js';
import { pointing, makeMark } from './observe.js';
import { dmsf, tint, utc } from './format.js';

let faint = null; const loadFaint = () => faint ??= import('../data/faint.js').then(m => m.FAINT, () => { faint = null; return {}; }); // without the file the eyepiece shows the star alone
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const gust = (p, k) => Math.sin(p / 310 + k) * Math.sin(p / 1130 + 2 * k) + .5 * Math.sin(p / 97 + 3 * k) * Math.max(0, Math.sin(p / 1900 + k));
export class Eyepiece {
  /** ui: { canvas, mark, up, down, back, name, info } ; on: { now(stamp), say(text, bad), marked(marks), done(marks, slow), back(text) } */
  constructor(ui, on) {
    this.ui = ui; this.on = on; this.open = false; this.wire = this.side = 0; this.glide = null; const c = ui.canvas; let g = null; // pointing of the telescope, px up and right of the initial one: the lines stay at the centre
    c.addEventListener('pointerdown', e => { if (!this.open) return; e.preventDefault(); c.setPointerCapture(e.pointerId); g = [e.clientX, e.clientY]; });
    c.addEventListener('pointermove', e => { if (!g) return; this.turn(g[0] - e.clientX, e.clientY - g[1]); g = [e.clientX, e.clientY]; }); // the field follows the finger
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { g = null; });
    ui.mark.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); this.mark(e.timeStamp); });
    ui.mark.addEventListener('click', e => { if (e.detail === 0) this.mark(e.timeStamp); }); // assistive technology
    for (const [b, s, z = 0] of [[ui.up, 1], [ui.down, -1], [ui.right, 0, 1], [ui.left, 0, -1]]) {
      let h = 0; const stop = () => { clearInterval(h); h = 0; };
      b.addEventListener('pointerdown', e => { if (e.button) return; b.setPointerCapture(e.pointerId); this.nudge(s, z); stop(); const t0 = performance.now(); h = setInterval(() => { const d = performance.now() - t0, f = d > 1300 ? 8 : 2; if (d > 280) this.nudge(s * f, z * f); }, 40); });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, stop);
      b.addEventListener('click', e => { if (e.detail === 0) this.nudge(s, z); });
    }
    for (const [w, up] of [[ui.wv, true], [ui.wh, false]]) { // slow-motion screws: a quarter of a pixel of the field for each pixel of drag
      const r = w.querySelector('i'); let g = null; r.addEventListener('pointerdown', e => { if (!this.open) return; e.preventDefault(); r.setPointerCapture(e.pointerId); g = up ? e.clientY : e.clientX; });
      r.addEventListener('pointermove', e => { if (g === null) return; const q = up ? e.clientY : e.clientX, d = (q - g) * CFG.wireStepPx; g = q; up ? this.turn(0, -d) : this.turn(d, 0); });
      for (const n of ['pointerup', 'pointercancel']) r.addEventListener(n, () => { g = null; });
    }
    c.addEventListener('wheel', e => { if (!this.open) return; e.preventDefault(); this.nudge(-Math.sign(e.deltaY) * (e.shiftKey ? 16 : 4)); }, { passive: false });
    ui.back.addEventListener('click', () => this.on.back());
    addEventListener('keydown', e => {
      if (!this.open || document.querySelector('dialog[open]')) return;
      const other = e.target.closest?.('button') && e.target !== ui.mark;
      if ((e.code === 'Space' || e.code === 'Enter') && !other) { e.preventDefault(); if (!e.repeat) this.mark(e.timeStamp); }
      else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); this.nudge((e.code === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 16 : e.repeat ? 4 : 1)); }
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); this.nudge(0, (e.code === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 16 : e.repeat ? 4 : 1)); }
      else if (e.code === 'Escape') { e.preventDefault(); this.on.back(); }
    });
    addEventListener('keyup', e => { if (this.open && e.code === 'Space' && e.target === ui.mark) e.preventDefault(); });
  }
  /** cond: conditions of the night; veiled(ms): true when a cloud is in front of the star. */
  start(sky, i, cond, veiled) {
    Object.assign(this, { sky, i, cond, veiled, marks: [], late: false, flash: 0, open: true, side: 0, glide: null, hand: Math.random() < .5 ? -1 : 1 });
    const [a, b] = CFG.leadS; Object.assign(this, pointing(sky, i, this.on.now(), a + Math.random() * (b - a)));
    const [u, v] = CFG.slowOffset; this.wire = this.slow ? (Math.random() < .5 ? -1 : 1) * (u + Math.random() * (v - u)) / AS_PER_PX : 0;
    this.fit(); this.side = -this.aside(); const E = sky.ep(this.on.now()).E; this.dust = []; loadFaint().then(F => { if (this.open && this.i === i && this.sky === sky) this.dust = around(STARS[i], F[STARS[i][0]] || [], E); }); // the real stars of that field, to V 10.5
    this.ui.name.textContent = STARS[i][1]; this.pips(); this.fit();
    this.on.say(this.slow ? 'Almost still: turn the telescope until the red line is on the star, then mark.' : 'Mark the star anywhere on the red line, three times.');
    const loop = p => { if (!this.open) return; this.draw(p); this.raf = requestAnimationFrame(loop); }; loop(performance.now());
  }
  pips() { const n = this.slow ? 1 : CFG.marks, d = this.marks.length; this.ui.mark.querySelector('#mark-t').textContent = n > 1 ? `Mark ${Math.min(n, d + 1)} of ${n}` : 'Mark'; this.todo = n === 1 ? 'Mark once' : d ? n - d > 1 ? `${n - d} more marks` : 'Last mark' : `Mark ${n} times`; this.ui.pips.innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < this.marks.length ? 'on' : ''}"></i>`).join(''); this.ui.pips.setAttribute('aria-label', `${this.marks.length} of ${n} marks`); }
  stop() { this.open = false; cancelAnimationFrame(this.raf); }
  fit() { const c = this.ui.canvas, s = c.clientWidth, d = Math.min(3, devicePixelRatio || 1); if (c.width !== Math.round(s * d)) c.width = c.height = Math.round(s * d); this.S = s; }
  /** The star meets the line away from the vertical one: only the altitude counts. Px, always on the same side for one star. */
  aside() { return this.hand * (.14 + .2 * Math.random()) * (this.S || 300) / 2; }
  /** Slow-motion screws: turn the telescope right and up by px of the field. */
  turn(dx, dy) { const m = 450, cl = v => Math.max(-m, Math.min(m, v)); this.glide = null; this.side = cl(this.side + dx); this.wire = cl(this.wire + dy); this.late = false; }
  nudge(up, right = 0) { this.turn(right * CFG.wireStepPx, up * CFG.wireStepPx); }
  /** Pointing on the screen: it glides to the new one after a mark. */
  shown(p) { const g = this.glide; if (!g) return [this.side, this.wire]; const k = (p - g.p) / 450; if (k >= 1) { this.glide = null; return [this.side, this.wire]; } const e = k < 0 ? 0 : k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; return [g.x + (this.side - g.x) * e, g.y + (this.wire - g.y) * e]; }
  /** Altitude of the horizontal line, rad. */
  get wireAlt() { return this.alt + this.wire * AS_PER_PX * AS; }
  /** Star position in CSS px from the centre: right and up. */
  star(ms) { const h = this.sky.at(this.i, ms); return [wrap(h.az - this.az) * Math.cos(h.alt) / AS / AS_PER_PX, (h.alt - this.alt) / AS / AS_PER_PX]; }
  /** Faint stars of the field: CSS px right and up of the star. */
  field(ms) {
    const { q, E } = this.sky.place(this.i, ms), lst = gast(ms, E) + this.sky.lon, v = enu(q, lst, this.sky.lat), h = Math.hypot(v[0], v[1]), r = [v[1] / h, -v[0] / h, 0], u = [-v[2] * v[0] / h, -v[2] * v[1] / h, h];
    return this.dust.map(d => { const w = enu(d.q, lst, this.sky.lat), z = dot(w, v) * AS * AS_PER_PX; return { x: dot(w, r) / z, y: dot(w, u) / z, v: d.v, bv: d.bv }; });
  }
  mark(stamp) {
    if (!this.open || (this.glide && performance.now() - this.glide.p < 450)) return; const now = performance.now(), t = this.on.now(stamp && Math.abs(now - stamp) < 300 ? stamp : now), m = makeMark(this.sky, this.i, t, this.wireAlt, this.slow);
    if (Math.abs(m.off) > CFG.markLimit) { this.on.say('The star was too far from the line: that mark does not count.', true); return; }
    this.flash = now; this.marks.push(m); this.ui.chron.mark(t); this.pips(); this.on.marked(this.marks);
    if (!this.slow && this.marks.length < CFG.marks) { if (!calm.matches) this.glide = { p: now, x: this.side, y: this.wire }; [this.side, this.wire] = this.star(t + CFG.nextS * 1000); this.side -= this.aside(); this.late = false; this.on.say(this.marks.length === 1 ? 'Good. The telescope is ahead of the star again: mark the next crossing.' : 'Once more.'); return; }
    this.stop(); this.on.done(this.marks, this.slow);
  }
  draw(p) {
    this.fit(); if (!this.S) return;
    const c = this.ui.canvas, x = c.getContext('2d'), k = c.width / this.S, R = this.S / 2, F = this.cond.fog, still = calm.matches, ms = this.on.now(p), w = this.cond.wind && !still ? CFG.windPx : 0;
    x.setTransform(k, 0, 0, k, c.width / 2, c.height / 2); x.clearRect(-R, -R, 2 * R, 2 * R);
    x.save(); x.beginPath(); x.arc(0, 0, R - 9, 0, 7); x.clip();
    const g = x.createRadialGradient(0, 0, R * .1, 0, 0, R); g.addColorStop(0, F ? '#2c464c' : '#0e2f39'); g.addColorStop(1, F ? '#1c3238' : '#06151b'); x.fillStyle = g; x.fillRect(-R, -R, 2 * R, 2 * R);
    const [px, py] = this.shown(p), [ax, ay] = this.star(ms), sx = ax - px, sy = ay - py, air = still ? 0 : .35, X = sx + w * gust(p, 1) + air * Math.sin(p / 53), Y = -sy + w * gust(p, 4) + air * Math.sin(p / 47 + 1);
    let al = F ? Math.max(.05, Math.min(1, .55 + .6 * Math.sin(p / 900) * Math.sin(p / 2300 + 1))) : 1; if (this.veiled?.(ms)) al *= .04;
    // the star: bright core, soft halo, light twinkling
    const bv = STARS[this.i][8], r = (F ? 19 : 14) - 1.1 * Math.max(-1.5, Math.min(3.5, STARS[this.i][7])), tw = still ? 1 : 1 + .16 * Math.sin(p / 70) * Math.sin(p / 41); x.globalAlpha = al;
    const s = x.createRadialGradient(X, Y, 0, X, Y, r * tw); s.addColorStop(0, '#fff'); s.addColorStop(.18, '#fffffff0'); s.addColorStop(.3, tint(bv, .75)); s.addColorStop(.45, tint(bv, .35)); s.addColorStop(1, tint(bv, 0)); x.fillStyle = s; x.fillRect(X - 26, Y - 26, 52, 52);
    for (const d of this.dust.length ? this.field(ms) : []) { // the other stars of the field: the brighter, the larger
      const a = X + d.x, b = Y - d.y, z = Math.max(.6, 3.3 - .27 * d.v); if (Math.hypot(a, b) > R) continue; x.globalAlpha = al * Math.max(.25, Math.min(1, 1.45 - .105 * d.v)) * (F ? (d.v < 6 ? .4 : .08) : 1);
      if (d.v < 7) { const g = x.createRadialGradient(a, b, 0, a, b, 3.2 * z); g.addColorStop(0, tint(d.bv, .7)); g.addColorStop(1, tint(d.bv, 0)); x.fillStyle = g; x.fillRect(a - 4 * z, b - 4 * z, 8 * z, 8 * z); }
      x.fillStyle = tint(d.bv * .6); x.beginPath(); x.arc(a, b, z, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
    // reticle: fixed at the centre of the field
    x.fillStyle = '#e8efe9aa'; x.fillRect(-.5, -R, 1, 2 * R); x.fillStyle = '#ff6f61'; x.fillRect(-R, -.6, 2 * R, 1.2);
    // the vertical circle at the red line, the same at every point of it, as it is written in the field book
    const h = this.hand, tx = -h * (R - 24), big = Math.max(14, Math.min(19, R * .075)); x.textAlign = h < 0 ? 'right' : 'left'; x.fillStyle = '#ff9d90';
    x.font = `600 ${big}px Figtree,system-ui,sans-serif`; x.fillText(dmsf(90 * 3600 - this.alt / AS - py * AS_PER_PX), tx, -9);
    x.font = `500 ${Math.max(13, big * .76)}px Figtree,system-ui,sans-serif`; x.fillText('vertical circle', tx, big + 3);
    // how many marks are still to be made
    x.font = `600 ${Math.max(16, Math.min(22, R * .085))}px Figtree,system-ui,sans-serif`; x.textAlign = 'center'; const hw = x.measureText(this.todo).width / 2 + 16, ty = R * .66; x.fillStyle = '#071820d9'; x.beginPath(); x.roundRect(-hw, ty - 18, 2 * hw, 36, 18); x.fill(); x.fillStyle = '#f1f5f4'; x.textBaseline = 'middle'; x.fillText(this.todo, 0, ty + 1); x.textBaseline = 'alphabetic';
    const fl = (p - this.flash) / 500; if (fl >= 0 && fl < 1) { x.strokeStyle = '#fff'; x.globalAlpha = 1 - fl; x.lineWidth = 2; x.beginPath(); x.arc(X, Y, 8 + fl * 46, 0, 7); x.stroke(); x.globalAlpha = 1; }
    x.restore(); x.strokeStyle = '#33433f'; x.lineWidth = 9; x.beginPath(); x.arc(0, 0, R - 5, 0, 7); x.stroke(); x.strokeStyle = '#a9bdb3'; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, R - 1, 0, 7); x.stroke();
    this.ui.chron.draw(ms); this.ui.wv.style.setProperty('--k', `${(-py * 4).toFixed(1)}px`); this.ui.wh.style.setProperty('--k', `${(px * 4).toFixed(1)}px`); const t = `${utc(ms, 0)} UTC`; if (this.ui.info.textContent !== t) this.ui.info.textContent = t;
    if (!this.slow && !this.late && !this.glide && Math.sign(this.rate) * sy * AS_PER_PX > CFG.markLimit) { this.late = true; this.on.say(`The star has crossed the line. Turn the telescope ${this.rate > 0 ? 'up' : 'down'} to get ahead of it.`); }
    if (Math.hypot(sx, sy) > R + 6) this.on.back(`${STARS[this.i][1]} has left the field. Choose it again, or another star.`);
  }
}
