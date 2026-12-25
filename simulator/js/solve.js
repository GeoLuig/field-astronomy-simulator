// Position from timed altitudes. A sight is { s: geographic position of the star (unit vector), a: altitude in rad }.
import { AS, D2R, cross, dot, ll, unit, gast, Rz, diurnal } from './astro.js';
import { CFG } from './config.js';

/** Geographic position of a star with apparent place q at instant ms. */
export const sight = (q, ms, E, alt) => ({ s: Rz(q, gast(ms, E)), a: alt });

/** Altitude seen from p of a star above s, with the diurnal aberration of that latitude. */
export function altitude(p, s) { const cf = Math.hypot(p[0], p[1]) || 1e-12, E = (p[0] * s[1] - p[1] * s[0]) / cf, h = dot(p, s), No = (s[2] - h * p[2]) / cf; return Math.atan2(h, Math.hypot(E + diurnal * cf, No)); }

/** The two intersections of two circles of equal altitude (or none). */
export function twoFix(A, B) {
  const c = dot(A.s, B.s), a = Math.sin(A.a), b = Math.sin(B.a), d = 1 - c * c;
  if (d < 1e-12) return [];
  const x = (a - b * c) / d, y = (b - a * c) / d, n = cross(A.s, B.s), h = (1 - x * x - y * y - 2 * x * y * c) / d;
  if (h < 0) return [];
  const k = Math.sqrt(h);
  return [1, -1].map(g => unit([0, 1, 2].map(i => x * A.s[i] + y * B.s[i] + g * k * n[i])));
}
function adjust(S, p) {
  let N, res, step = 1;
  for (let it = 0; it < 40 && step > 1e-13; it++) {
    const { lon } = ll(p), e = [-Math.sin(lon), Math.cos(lon), 0], no = cross(p, e), cf = Math.hypot(p[0], p[1]);
    let a = 0, b = 0, c = 0, u = 0, w = 0; res = [];
    for (const q of S) {
      const E = dot(e, q.s), No = dot(no, q.s), h = Math.hypot(E, No) || 1e-12, x = E / h, y = No / h;
      const E1 = E + diurnal * cf, alt = Math.atan2(dot(p, q.s), Math.hypot(E1, No)); // diurnal aberration at the current latitude
      const v = q.a - alt;
      a += x * x; b += x * y; c += y * y; u += x * v; w += y * v; res.push(v / AS);
    }
    const d = a * c - b * b; if (d < 1e-14) return null;
    let de = (c * u - b * w) / d, dn = (a * w - b * u) / d; N = [c / d, -b / d, a / d];
    step = Math.hypot(de, dn); const f = step > .2 ? .2 / step : 1; de *= f; dn *= f;
    p = unit([0, 1, 2].map(i => p[i] + de * e[i] + dn * no[i]));
  }
  return step > 1e-9 ? null : { p, res, Q: N, rms: Math.sqrt(res.reduce((t, v) => t + v * v, 0) / S.length) };
}
/** Least squares on latitude and longitude, started from the pairwise intersections.
 *  Returns null when there is none; `weak` holds the reason when the geometry cannot support a position. */
export function solve(S) {
  const n = S.length; if (n < 3) return null;
  const cand = [];
  // k is the star of a sight: marks of one star give nearly coincident circles, so one mark per star starts the search
  const one = S.map((q, i) => i).filter(i => S[i].k === undefined || S.findIndex(q => q.k === S[i].k) === i), many = Math.sqrt(n / one.length);
  for (const i of one) for (const j of one) if (j > i) for (const p of twoFix(S[i], S[j]))
    cand.push({ p, r: S.reduce((t, q) => t + (Math.asin(Math.max(-1, Math.min(1, dot(p, q.s)))) - q.a) ** 2, 0) });
  if (!cand.length) return { weak: 'none' };
  cand.sort((a, b) => a.r - b.r);
  const sol = []; let tried = [];
  for (const c of cand) {
    if (tried.length >= 6) break;
    if (tried.some(p => dot(p, c.p) > Math.cos(.01))) continue;
    tried.push(c.p);
    const g = adjust(S, c.p);
    if (g && !sol.some(o => dot(o.p, g.p) > Math.cos(1e-4))) sol.push(g);
  }
  if (!sol.length) return { weak: 'geometry' };
  sol.sort((a, b) => a.rms - b.rms);
  const g = sol[0], [qe, qen, qn] = g.Q, m = (qe + qn) / 2, k = Math.hypot((qe - qn) / 2, qen);
  const s0 = Math.sqrt(g.res.reduce((t, v) => t + v * v, 0) / (n - 2));
  const out = { ...ll(g.p), p: g.p, res: g.res, s0, Q: g.Q, major: s0 * Math.sqrt(m + k), minor: s0 * Math.sqrt(Math.max(0, m - k)),
    dir: Math.atan2(2 * qen, qn - qe) / 2 }; // azimuth of the major axis
  if (many * Math.sqrt(m + k) > CFG.weakAxis) out.weak = 'geometry';
  else if (sol[1] && sol[1].rms < 3 * g.rms + 10) out.weak = 'ambiguous';
  return out;
}
/** Longitude and latitude (degrees) of a point e, n metres from g (radians). */
export const shift = (g, e, n) => [(g.lon + e / CFG.earthR / Math.cos(g.lat)) / D2R, (g.lat + n / CFG.earthR) / D2R];
/** Line of a circle { s, a } for the map: longitudes and latitudes in degrees, with points closer together near the position g (rad). */
export function trace(o, g) {
  const near = [Math.cos(g.lat) * Math.cos(g.lon), Math.cos(g.lat) * Math.sin(g.lon), Math.sin(g.lat)], z = Math.PI / 2 - o.a, q = dot(near, o.s), u = unit([0, 1, 2].map(j => near[j] - q * o.s[j])), w = cross(o.s, u), T = [0], pts = []; let at = 0;
  for (let e = .5; e < 6.9; e += .1) T.push(10 ** e); // metres along the circle from its point nearest to g
  for (const L of [...T.slice(1).reverse().map(v => -v), ...T]) {
    const th = L / CFG.earthR / Math.sin(z); if (Math.abs(th) > Math.PI) continue; const a = Math.cos(th), b = Math.sin(th), p = ll([0, 1, 2].map(i => o.s[i] * Math.cos(z) + Math.sin(z) * (a * u[i] + b * w[i])));
    let lo = p.lon / D2R; lo -= 360 * Math.round((lo - (pts.length ? pts[pts.length - 1][0] : g.lon / D2R)) / 360); if (L === 0) at = lo; if (Math.abs(p.lat) < 85 * D2R) pts.push([lo, p.lat / D2R]);
  }
  const k = 360 * Math.round((at - g.lon / D2R) / 360); return k ? pts.map(q => [q[0] - k, q[1]]) : pts; // a circle around a pole turns once: the stretch near g is the one that counts
}
/** Difference of position a - b: arcseconds of latitude and longitude, metres north and east. */
export function diff(a, b, mPerAs) {
  let dl = a.lon - b.lon; dl -= 2 * Math.PI * Math.round(dl / 2 / Math.PI);
  const lat = (a.lat - b.lat) / AS, lon = dl / AS, north = lat * mPerAs, east = lon * mPerAs * Math.cos(b.lat);
  return { lat, lon, north, east, dist: Math.hypot(north, east) };
}
