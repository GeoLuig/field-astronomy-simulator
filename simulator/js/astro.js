// Apparent places: IAU 2006 precession with frame bias, IAU 2000B nutation, annual and diurnal aberration,
// proper motion, annual parallax, light deflection by the Sun. Extended from prototipo/astro.js. No refraction, no polar motion.
import { STARS } from '../data/stars.js';
import { DUT1, DUT1_MJD0, UT1, UT1_MJD0, LEAPS } from '../data/dut1.js';
import { NUT } from '../data/nutation.js';

export const D2R = Math.PI / 180, AS = D2R / 3600, J2000 = Date.UTC(2000, 0, 1, 12), DAY = 864e5;
export const mod = (a, n) => ((a % n) + n) % n;
export const wrap = a => mod(a + Math.PI, 2 * Math.PI) - Math.PI;
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = a => { const n = Math.hypot(a[0], a[1], a[2]); return [a[0] / n, a[1] / n, a[2] / n]; };
export const sph = (lon, lat) => [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
export const ll = p => ({ lat: Math.atan2(p[2], Math.hypot(p[0], p[1])), lon: Math.atan2(p[1], p[0]) });
export const Rz = (v, t) => { const c = Math.cos(t), s = Math.sin(t); return [c * v[0] + s * v[1], -s * v[0] + c * v[1], v[2]]; };
export const Ry = (v, t) => { const c = Math.cos(t), s = Math.sin(t); return [c * v[0] - s * v[2], v[1], s * v[0] + c * v[2]]; };
export const Rx = (v, t) => { const c = Math.cos(t), s = Math.sin(t); return [v[0], c * v[1] + s * v[2], -s * v[1] + c * v[2]]; };

// Diurnal aberration at the equator: rotation speed of the Earth's surface over the speed of light
const DIURNAL = 465.1011 / 299792458;
const OMEGA = 2 * Math.PI * 1.00273781191135448 / DAY; // rad per ms

export const mjd = ms => ms / DAY + 40587;
/** TAI-UTC in seconds, from 1972. No leap second is invented after the last one announced. */
export const taiUtc = ms => { const m = mjd(ms); let n = 10; for (const l of LEAPS) { if (l > m) break; n++; } return n; };
const FIVE = []; UT1.reduce((a, d) => (FIVE.push((a + d) * 1e-4), a + d), 0);
/** Last instant with a value of UT1, measured or predicted by the IERS. After it the last DUT1 is kept: assumed. */
export const UT1_END = (UT1_MJD0 + 5 * (FIVE.length - 1) - 40587) * DAY;
/** UT1-UTC in seconds. Daily IERS values to 1977; the leap second at the end of a day is removed before interpolating. Later UT1-TAI every 5 days, which has no steps. */
export function dut1(ms) {
  const x = mjd(ms) - DUT1_MJD0, i = Math.floor(x);
  if (i < 0) return DUT1[0] * 1e-5;
  if (i + 1 >= DUT1.length) {
    if (ms >= UT1_END) return FIVE.at(-1) + taiUtc(UT1_END);
    const y = (mjd(ms) - UT1_MJD0) / 5, k = Math.floor(y); return FIVE[k] + (FIVE[k + 1] - FIVE[k]) * (y - k) + taiUtc(ms);
  }
  const a = DUT1[i] * 1e-5; let b = DUT1[i + 1] * 1e-5;
  if (b - a > .5) b -= 1; else if (b - a < -.5) b += 1;
  return a + (b - a) * (x - i);
}
/** True when a leap second falls at the end of the UTC day containing ms. */
export const leapAfter = ms => LEAPS.includes(Math.floor(mjd(ms)) + 1);

/** Everything that depends on the date only. TT = UTC + (TAI-UTC) + 32.184 s. */
export function epoch(ms) {
  const T = (ms + (taiUtc(ms) + 32.184) * 1e3 - J2000) / DAY / 36525;
  const el = (485868.249036 + 1717915923.2178 * T) * AS, elp = (1287104.79305 + 129596581.0481 * T) * AS,
    F = (335779.526232 + 1739527262.8478 * T) * AS, D = (1072260.70369 + 1602961601.2090 * T) * AS, Om = (450160.398036 - 6962890.5431 * T) * AS;
  let dp = 0, de = 0;
  for (const [a, b, c, d, e, ps, pst, pc, ec, ect, es] of NUT) {
    const g = a * el + b * elp + c * F + d * D + e * Om, s = Math.sin(g), k = Math.cos(g);
    dp += (ps + pst * T) * s + pc * k; de += (ec + ect * T) * k + es * s;
  }
  const dpsi = dp * 1e-7 - .000135, deps = de * 1e-7 + .000388;
  const eps = 84381.406 - 46.836769 * T - .0001831 * T * T;
  // Sun and Earth orbit, for aberration, parallax and twilight
  const d = x => x * D2R, L = d(280.46646 + 36000.76983 * T + .0003032 * T * T), M = d(357.52911 + 35999.05029 * T - .0001537 * T * T);
  const C = (1.914602 - .004817 * T) * Math.sin(M) + (.019993 - .000101 * T) * Math.sin(2 * M) + .000289 * Math.sin(3 * M);
  const sun = L + d(C), ecc = .016708634 - .000042037 * T, p = d(102.93735 + 1.71946 * T), K = 20.49552 * AS;
  const R = 1.000001018 * (1 - ecc * ecc) / (1 + ecc * Math.cos(M + d(C)));
  const E = {
    ms, T, dpsi, deps, eps,
    v: Rx([K * (Math.sin(sun) - ecc * Math.sin(p)), -K * (Math.cos(sun) - ecc * Math.cos(p)), 0], -eps * AS),
    earth: Rx(sph(sun, 0), -eps * AS).map(x => -x * R),
    z: [(2.650545 + 2306.083227 * T + .2988499 * T * T + .01801828 * T ** 3) * AS, (2004.191903 * T - .4294934 * T * T - .04182264 * T ** 3) * AS,
      (-2.650545 + 2306.077181 * T + 1.0927348 * T * T + .01826837 * T ** 3) * AS],
    ee: dpsi * Math.cos(eps * AS) + .00264096 * Math.sin(Om) + .00006352 * Math.sin(2 * Om),
  };
  E.sun = nutate(Rx(sph(sun - 20.4955 * AS / R, 0), -eps * AS), E);
  return E;
}
const nutate = (q, E) => Rx(Rz(Rx(q, E.eps * AS), -E.dpsi * AS), -(E.eps + E.deps) * AS);
// GCRS to mean equator and equinox of J2000.0
const bias = v => Rx(Ry(Rz(v, -.0146 * AS), -.016617 * AS), .0068192 * AS);

/** Unit vector of the apparent place (true equator and equinox of date). Star row as in data/stars.js, ICRS, epoch J1991.25. */
export function apparent(star, E) {
  const [, , ra0, de0, pr, pd, plx] = star, ra = ra0 * D2R, de = de0 * D2R, y = E.T * 100 + 8.75, m = 1e-3 * AS;
  const s = sph(ra, de), e = [-Math.sin(ra), Math.cos(ra), 0], n = cross(s, e);
  let q = bias(unit([0, 1, 2].map(i => s[i] + y * m * (pr * e[i] + pd * n[i]))));
  q = Rz(Ry(Rz(q, -E.z[0]), E.z[1]), -E.z[2]);                           // mean equator and equinox of date
  q = unit([0, 1, 2].map(i => q[i] - plx * m * E.earth[i]));             // annual parallax
  const R = Math.hypot(...E.earth), h = E.earth.map(x => x / R), g = dot(q, h);
  const w = 1.97412574336e-8 / R / Math.max(g + 1, 1e-6);                // light deflection by the Sun: q x (h x q)
  q = unit([0, 1, 2].map(i => q[i] + w * (h[i] - g * q[i]) + E.v[i]));   // and annual aberration
  return nutate(q, E);
}
/** Apparent places of the faint stars around a star. L: [east, north ("), V, B-V, proper motion east, north (10 mas/yr), ...] on its tangent plane, ICRS, epoch 1975.0 (data/faint.js). */
export function around(star, L, E) {
  const y = 1975 - 1991.25, z = (E.T * 100 + 25) * .01, de = (star[3] + star[5] * y / 3.6e6) * D2R, ra = (star[2] + star[4] * y / 3.6e6 / Math.cos(de)) * D2R, s = sph(ra, de), e = [-Math.sin(ra), Math.cos(ra), 0], n = cross(s, e), out = [];
  for (let k = 0; k < L.length; k += 6) { const a = L[k] + L[k + 4] * z, b = L[k + 1] + L[k + 5] * z, g = ll(unit([0, 1, 2].map(i => s[i] + AS * (a * e[i] + b * n[i])))); out.push({ q: apparent([0, '', g.lon / D2R, g.lat / D2R, 0, 0, 0], E), v: L[k + 2], bv: L[k + 3] }); }
  return out;
}
/** Greenwich apparent sidereal time, radians. ut = UT1-UTC in s (default: IERS table). */
export function gast(ms, E, ut = dut1(ms)) {
  const D = (ms - J2000) / DAY + ut / 86400, T = E.T;
  return 2 * Math.PI * (.779057273264 + .00273781191135448 * D + mod(D, 1)) + (.014506 + 4612.156534 * T + 1.3915817 * T * T - .00000044 * T ** 3 + E.ee) * AS;
}
/** East, north, up components for local sidereal time and latitude, with diurnal aberration. */
export function enu(q, lst, lat) {
  const c = Math.cos(lst), s = Math.sin(lst), x = c * q[0] + s * q[1], y = s * q[0] - c * q[1], sf = Math.sin(lat), cf = Math.cos(lat);
  return unit([-y + DIURNAL * cf, cf * q[2] - sf * x, sf * q[2] + cf * x]);
}
export const altaz = v => ({ alt: Math.atan2(v[2], Math.hypot(v[0], v[1])), az: mod(Math.atan2(v[0], v[1]), 2 * Math.PI) });
export const diurnal = DIURNAL;

/** Sky of one place. Apparent places are recomputed every 10 minutes (they change by less than 0.003" in between). */
export class Sky {
  constructor(lat, lon) { this.lat = lat; this.lon = lon; this.cache = new Map(); } // radians
  ep(ms) {
    const k = Math.round(ms / 6e5); let c = this.cache.get(k);
    if (!c) { if (this.cache.size > 60) this.cache.clear(); this.cache.set(k, c = { E: epoch(k * 6e5), q: [] }); }
    return c;
  }
  /** Apparent place of star i and epoch data. */
  place(i, ms) { const c = this.ep(ms); return { q: c.q[i] ??= apparent(STARS[i], c.E), E: c.E }; }
  /** Star i at instant ms: altitude, azimuth (rad). */
  at(i, ms) { const { q, E } = this.place(i, ms); return altaz(enu(q, gast(ms, E) + this.lon, this.lat)); }
  /** Rates in rad/s: altitude, and azimuth on the sphere (times cos altitude). */
  rate(i, ms) {
    const { q, E } = this.place(i, ms), g = gast(ms, E) + this.lon, w = OMEGA * 500;
    const a = altaz(enu(q, g - w, this.lat)), b = altaz(enu(q, g + w, this.lat));
    return { alt: b.alt - a.alt, az: wrap(b.az - a.az) * Math.cos((a.alt + b.alt) / 2) };
  }
  /** Instant near ms when star i has altitude alt (Newton). Null when the star does not get there. */
  crossing(i, alt, ms) {
    let t = ms;
    for (let k = 0; k < 20; k++) {
      const r = this.rate(i, t).alt; if (Math.abs(r) < 1e-9) return null;
      const d = (alt - this.at(i, t).alt) / r; t += d * 1000;
      if (Math.abs(t - ms) > 6e5) return null;
      if (Math.abs(d) < 1e-7) return t;
    }
    return t;
  }
  sunAt(ms) { const { E } = this.ep(ms); return altaz(enu(E.sun, gast(ms, E) + this.lon, this.lat)); }
  sunAlt(ms) { return this.sunAt(ms).alt; }
}
/** Sun altitude in radians, any date. */
export function sunAltitude(ms, lat, lon) { const E = epoch(ms); return altaz(enu(E.sun, gast(ms, E) + lon, lat)).alt; }
