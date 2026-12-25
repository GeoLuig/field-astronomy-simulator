// What an observation is, and what the least squares make of it. No DOM here: the tests use the same functions.
// A star observation: { i, slow, rate ("/s), az (rad), marks: [{ t: marked instant (ms), alt: altitude of the line (rad), read: circle ("), off ("), lag (s) }] }
// off and lag compare the mark with the true star: only the final report and the tests may use them.
import { CFG, M_PER_AS } from './config.js';
import { AS, dot, unit } from './astro.js';
import { altitude, sight, solve, diff } from './solve.js';
import { readCircle } from './circle.js';

/** Alt/az where the instrument is set so that star i reaches the line lead seconds after ms. */
export function pointing(sky, i, ms, lead) {
  const t = ms + lead * 1000, h = sky.at(i, t), rate = sky.rate(i, t).alt / AS;
  return { alt: h.alt, az: h.az, rate, slow: Math.abs(rate) < CFG.slowRate };
}
/** One mark: the line stands at altitude alt when the key is pressed at t. */
export function makeMark(sky, i, t, alt, slow) {
  const off = (sky.at(i, t).alt - alt) / AS, zd = 90 * 3600 - alt / AS, rate = sky.rate(i, t).alt / AS;
  return { t, alt, read: readCircle(zd), off, lag: slow ? 0 : off / rate };
}
export const makeStar = (sky, i, marks, slow) => { const m = marks[marks.length >> 1], h = sky.at(i, m.t); return { i, slow, rate: sky.rate(i, m.t).alt / AS, az: h.az, marks }; };
/** Sights for the adjustment. corr: seconds subtracted from every marked instant. fn(mark, star): altitude in rad, instead of the reading. */
export const sights = (sky, stars, corr = 0, fn = null) => stars.flatMap((s, k) => s.marks.map(m => {
  const t = m.t - corr * 1000, { q, E } = sky.place(s.i, t);
  return { ...sight(q, t, E, fn ? fn(m, s) : (90 * 3600 - m.read) * AS), k };
}));
/** One circle for each star, from the mean of its marks. Given the position f, the circle passes at the mean residual of the star from it,
 *  as in the adjustment, diurnal aberration included. Without a position the marks are simply averaged. */
export const circles = (sky, stars, corr = 0, f = null) => stars.map(s => {
  const L = sights(sky, [s], corr), c = unit([0, 1, 2].map(j => L.reduce((t, o) => t + o.s[j], 0))), mean = g => L.reduce((t, o) => t + g(o), 0) / L.length;
  return { s: c, a: f?.p ? Math.asin(dot(f.p, c)) + mean(o => o.a - altitude(f.p, o.s)) : mean(o => o.a) };
});
export const fix = (sky, stars, corr = 0, fn = null) => stars.length < 3 ? null : solve(sights(sky, stars, corr, fn));
export const stats = v => { const n = v.length, m = v.reduce((a, b) => a + b, 0) / n, sd = n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : 0; return { n, mean: m, sd, se: sd / Math.sqrt(n) }; };
export const good = f => !!f && !f.weak;

/** Precision from the marks alone: standard deviations and 95% ellipse in metres. Q is in east, north. */
export function precision(f) {
  const dof = f.res.length - 2, s0 = Math.max(f.s0, CFG.roundSd), k = s0 * M_PER_AS, [a, b, d] = f.Q, m = (a + d) / 2, q = Math.hypot((a - d) / 2, b);
  const c = Math.sqrt(dof * (.05 ** (-2 / dof) - 1)); // sqrt(2 F(0.95; 2, dof)), closed form
  return { s0, dof, e: k * Math.sqrt(a), n: k * Math.sqrt(d), p: k * Math.sqrt(a + d), A: k * c * Math.sqrt(m + q), B: k * c * Math.sqrt(Math.max(0, m - q)), th: Math.atan2(2 * b, a - d) / 2 }; // th: from east to north
}
/** Stars in disagreement with the others: each is compared with the position obtained without it. */
export function disagreement(sky, stars, corr = 0) {
  const out = stars.map(() => null); if (stars.length < 4) return out;
  stars.forEach((s, k) => {
    const f = fix(sky, stars.filter(x => x !== s), corr); if (!good(f)) return;
    const v = stats(sights(sky, [s], corr).map(o => (Math.asin(dot(f.p, o.s)) - o.a) / AS)).mean;
    // uncertainty of the altitude predicted by the other stars, plus that of the star itself
    const x = Math.sin(s.az), y = Math.cos(s.az), s0 = Math.max(f.s0, CFG.roundSd), u = s0 * Math.sqrt(f.Q[0] * x * x + 2 * f.Q[1] * x * y + f.Q[2] * y * y + 1 / s.marks.length);
    out[k] = { v, ratio: Math.abs(v) / u, bad: Math.abs(v) > Math.max(9, 4 * u) };
  });
  // one wrong star disturbs every comparison: only the worst is blamed
  const w = out.reduce((b, o, k) => o?.bad && (b < 0 || o.ratio > out[b].ratio) ? k : b, -1);
  out.forEach((o, k) => { if (o) o.bad = k === w; });
  return out;
}
const median = v => { const s = [...v].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; };
/** Everything the final report needs. Contributions are vectors in metres that add up to the total error. */
export function analyse(sky, stars, corr = 0) {
  const got = fix(sky, stars, corr); if (!good(got)) return null;
  const here = { lat: sky.lat, lon: sky.lon }, total = diff(got, here, M_PER_AS), prec = precision(got);
  const all = stars.flatMap(s => s.marks.map(m => ({ m, s }))), fast = all.filter(o => !o.s.slow), slow = stars.filter(s => s.slow);
  // the usual delay: mean without the marks far from the median, which count as irregular
  const mid = median(fast.map(o => o.m.lag)), mad = median(fast.map(o => Math.abs(o.m.lag - mid))), lim = Math.max(.5, 5 * mad), used = fast.filter(o => Math.abs(o.m.lag - mid) <= lim);
  const d = used.length ? stats(used.map(o => o.m.lag)) : { n: 0, mean: 0, sd: 0, se: 0 }, sdAll = fast.length > 1 ? Math.sqrt(fast.reduce((a, o) => a + (o.m.lag - d.mean) ** 2, 0) / (fast.length - 1)) : 0;
  const net = d.mean - corr, H = m => (90 * 3600 - m.read) * AS, trueAlt = (m, s) => sky.at(s.i, m.t - corr * 1000).alt; // altitude the star had at the corrected instant
  const e = { // parts of (true altitude - altitude used), in rad
    delay: (m, s) => s.slow ? 0 : s.rate * net * AS,
    irregular: (m, s) => s.slow ? 0 : trueAlt(m, s) - m.alt - s.rate * net * AS,
    collimation: (m, s) => s.slow ? trueAlt(m, s) - m.alt : 0,
    rounding: m => m.alt - H(m),
  };
  const parts = {};
  for (const k of Object.keys(e)) {
    if ((k === 'collimation' && !slow.length) || (k === 'delay' && !fast.length) || (k === 'irregular' && !fast.length)) continue;
    const f = fix(sky, stars, corr, (m, s) => H(m) + e[k](m, s)); if (!good(f)) continue;
    const v = diff(got, f, M_PER_AS); parts[k] = { e: v.east, n: v.north, m: v.dist };
  }
  const worst = fast.reduce((w, o) => !w || Math.abs(o.m.lag - d.mean) > Math.abs(w.m.lag - d.mean) ? o : w, null);
  let weight = null; if (stars.length > 3) stars.forEach(s => { const f = fix(sky, stars.filter(x => x !== s), corr); if (!good(f)) return; const gain = total.dist - diff(f, here, M_PER_AS).dist; if (!weight || gain > weight.gain) weight = { s, gain }; });
  const az = stars.map(s => s.az).sort((a, b) => a - b); let gap = 0, gapAt = 0; az.forEach((a, k) => { const b = k + 1 < az.length ? az[k + 1] : az[0] + 2 * Math.PI; if (b - a > gap) { gap = b - a; gapAt = a + (b - a) / 2; } });
  const dis = disagreement(sky, stars, corr), bad = dis.findIndex(o => o?.bad);
  return { got, total, prec, parts, delay: { ...d, out: fast.length - used.length }, sdAll, net, corr, worst, weight, gap: gap * 180 / Math.PI, gapAt, slow, dis, bad: bad < 0 ? null : { s: stars[bad], v: dis[bad].v }, nStars: stars.length, nMarks: all.length };
}
