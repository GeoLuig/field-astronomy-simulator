// Skies of the page, drawn once by the engine for tonight in Milan: nothing moves here.
import { D2R, enu, gast } from '../simulator/js/astro.js';
import { darkHours, eveningOf, makeNight, tonightNight, skyOf } from '../simulator/js/night.js';
import { SkyView } from '../simulator/js/skyview.js';

let night = null; const place = { station: 0 };
/** The night in progress in Milan, or the coming one, not too early in the evening. */
const get = () => night ??= tonightNight(place, Date.now(), {}, () => .35);
const redraw = (c, f) => { let t = 0; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(f, 80); }).observe(c); f(); };
const view = (c, n, v) => { const s = new SkyView(c, () => ({ night: n, clouds: null, ms: n.start, av: [], hi: [], free: false, seen: new Set(), reserved: [[-9e3, -9e3, 9e3, 9e3]], figs: false, names: false }), { pick() {}, hover() {}, body() {} }); s.prepare(n); Object.assign(s.view, { az: v.az * D2R, alt: (v.alt || 30) * D2R, fov: v.fov * D2R }); return s; };
export function tonight(c, v) { const n = get(), s = view(c, n, v); redraw(c, () => { const W = c.clientWidth, H = c.clientHeight, K = Math.max(W, H * .9) / (4 * Math.tan(s.view.fov / 4)); s.view.alt = 2 * Math.atan(Math.max(20, H / 2 - 34) / (2 * K)); /* the hills stay at the foot of the sky, whatever the window */ s.draw(0); }); c.dataset.drawn = '1'; }

/** A long exposure towards the north: the paths of the stars in three hours of tonight. */
export function trails(c) {
  const sky = skyOf(place), h = darkHours(sky, eveningOf(sky, get().start)), mid = h ? (h.dusk + h.dawn) / 2 : get().start, H3 = Math.min(1.5 * 36e5, h ? (h.dawn - h.dusk) / 2 : 1e9), n = makeNight({ ...place, start: Math.round((mid - H3) / 6e4) * 6e4 + 6e4, cond: {} }), s = view(c, n, { az: 0, alt: 36, fov: 80 });
  redraw(c, () => {
    const W = c.clientWidth, H = c.clientHeight, dp = Math.min(2, devicePixelRatio || 1); if (!W || !H) return; c.width = Math.round(W * dp); c.height = Math.round(H * dp); const x = c.getContext('2d'); x.scale(dp, dp);
    const off = W > 900 ? -W * .2 : 0, K = Math.max(H * .62, W * .42), al = s.view.alt, vec = (a, b) => [Math.cos(b) * Math.sin(a), Math.cos(b) * Math.cos(a), Math.sin(b)], f = vec(0, al), up = vec(0, al + Math.PI / 2), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const P = e => { const z = dot(e, f); if (z < -.35) return null; const k = 2 * K / (1 + z); return [W / 2 - off + k * e[0], H * .44 - k * dot(e, up)]; }, hor = P(vec(0, 0))[1];
    const g = x.createLinearGradient(0, 0, 0, hor); g.addColorStop(0, '#071820'); g.addColorStop(.6, '#0b2a37'); g.addColorStop(1, '#235158'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.lineCap = 'round';
    const T = Array.from({ length: 46 }, (_, k) => { const t = mid - H3 + 2 * H3 * k / 45; return gast(t, sky.ep(t).E) + sky.lon; });
    for (const b of [...s.bg.filter(b => b.m < 5.4), ...s.main]) { x.strokeStyle = b.col; x.globalAlpha = Math.max(.1, Math.min(.85, .74 - .125 * b.m)); x.lineWidth = Math.max(.7, 2.5 - .37 * b.m); x.beginPath(); let on = false; for (const t of T) { const e = enu(b.q, t, sky.lat), q = e[2] > 0 ? P(e) : null; if (!q || q[0] < -60 || q[0] > W + 60 || q[1] < -60) { on = false; continue; } on ? x.lineTo(...q) : x.moveTo(...q); on = true; } x.stroke(); }
    x.globalAlpha = 1; ['#1b4650', '#10303a', '#081d25'].forEach((col, l) => { x.fillStyle = col; x.beginPath(); x.moveTo(-10, H + 10); for (let a = -110; a <= 110; a += .8) { const q = P(vec(a * D2R, s.ridge(a * D2R, l))); if (q) x.lineTo(...q); } x.lineTo(W + 10, H + 10); x.fill(); });
  }); c.dataset.drawn = '1';
}
