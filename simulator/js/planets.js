// The Sun, the Moon and the five planets visible to the naked eye. Only for drawing: they are never observed and never enter the measurements.
// Orbital elements and main perturbations from P. Schlyter, "How to compute planetary positions" (stjarnhimlen.se/comp/ppcomp.html),
// mean equinox of date. Checked against DE421: tests/t9_planets.py.
import { D2R, DAY, dot, taiUtc, unit } from './astro.js';

const S = x => Math.sin(x * D2R), C = x => Math.cos(x * D2R), D0 = Date.UTC(1999, 11, 31);
/** Name, elements [value, change per day] N, i, w, a, e, M, and magnitude from distances and phase angle. */
const EL = [
  ['Mercury', [48.3313, 3.24587e-5], [7.0047, 5e-8], [29.1241, 1.01444e-5], .387098, [.205635, 5.59e-10], [168.6562, 4.0923344368], (d, f) => -.36 + d + .027 * f + 2.2e-13 * f ** 6, .9],
  ['Venus', [76.6799, 2.4659e-5], [3.3946, 2.75e-8], [54.891, 1.38374e-5], .72333, [.006773, -1.302e-9], [48.0052, 1.6021302244], (d, f) => -4.34 + d + .013 * f + 4.2e-7 * f ** 3, .75],
  ['Mars', [49.5574, 2.11081e-5], [1.8497, -1.78e-8], [286.5016, 2.92961e-5], 1.523688, [.093405, 2.516e-9], [18.6021, .5240207766], (d, f) => -1.51 + d + .016 * f, 1.5],
  ['Jupiter', [100.4542, 2.76854e-5], [1.303, -1.557e-7], [273.8777, 1.64505e-5], 5.20256, [.048498, 4.469e-9], [19.895, .0830853001], (d, f) => -9.25 + d + .014 * f, .8],
  ['Saturn', [113.6634, 2.3898e-5], [2.4886, -1.081e-7], [339.3939, 2.97661e-5], 9.55475, [.055546, -9.499e-9], [316.967, .0334442282], (d, f) => -9 + d + .044 * f, 1],
];
/** Place on an orbit: longitude, latitude (degrees) and distance. */
function orbit(N, i, w, a, e, M) {
  let E = M + e / D2R * S(M) * (1 + e * C(M)); for (let k = 0; k < 6; k++) E -= (E - e / D2R * S(E) - M) / (1 - e * C(E));
  const x = a * (C(E) - e), y = a * Math.sqrt(1 - e * e) * S(E), r = Math.hypot(x, y), v = Math.atan2(y, x) / D2R + w;
  const X = r * (C(N) * C(v) - S(N) * S(v) * C(i)), Y = r * (S(N) * C(v) + C(N) * S(v) * C(i)), Z = r * S(v) * S(i); return [Math.atan2(Y, X) / D2R, Math.asin(Z / r) / D2R, r];
}
const xyz = ([l, b, r]) => [r * C(b) * C(l), r * C(b) * S(l), r * S(b)];
/** Bodies seen from a place at an instant, the Sun first and the Moon last. lat, lst: rad. Each one: name, q (unit vector, equator of date), m (magnitude), bv; for the Moon also lit (illuminated part) and sun (direction of the Sun). */
export function bodies(ms, lat, lst) {
  const d = (ms + (taiUtc(ms) + 32.184) * 1000 - D0) / DAY, ec = 23.4393 - 3.563e-7 * d, eq = v => [v[0], C(ec) * v[1] - S(ec) * v[2], S(ec) * v[1] + C(ec) * v[2]], at = p => Array.isArray(p) ? p[0] + p[1] * d : p, out = [];
  const Ms = 356.047 + .9856002585 * d, ws = 282.9404 + 4.70935e-5 * d, sun = orbit(0, 0, ws, 1, .016709 - 1.151e-9 * d, Ms), s = xyz(sun), mj = 19.895 + .0830853001 * d, mt = 316.967 + .0334442282 * d;
  out.push({ name: 'Sun', q: unit(eq(s)), m: -26.7, bv: .65 });
  for (const [name, N, i, w, a, e, M, mag, bv] of EL) {
    const p = orbit(at(N), at(i), at(w), a, at(e), at(M));
    if (name === 'Jupiter') p[0] += -.332 * S(2 * mj - 5 * mt - 67.6) - .056 * S(2 * mj - 2 * mt + 21) + .042 * S(3 * mj - 5 * mt + 21) - .036 * S(mj - 2 * mt) + .022 * C(mj - mt) + .023 * S(2 * mj - 3 * mt + 52) - .016 * S(mj - 5 * mt - 69);
    if (name === 'Saturn') { p[0] += .812 * S(2 * mj - 5 * mt - 67.6) - .229 * C(2 * mj - 4 * mt - 2) + .119 * S(mj - 2 * mt - 3) + .046 * S(2 * mj - 6 * mt - 69) + .014 * S(mj - 3 * mt + 32); p[1] += -.02 * C(2 * mj - 4 * mt - 2) + .018 * S(2 * mj - 6 * mt - 49); }
    const h = xyz(p), g = h.map((v, k) => v + s[k]), R = Math.hypot(...g), f = Math.acos(Math.max(-1, Math.min(1, dot(h, g) / p[2] / R))) / D2R; let m = mag(5 * Math.log10(p[2] * R), f);
    if (name === 'Saturn') { const l = Math.atan2(g[1], g[0]) / D2R, b = Math.asin(g[2] / R) / D2R, B = Math.abs(S(b) * C(28.06) - C(b) * S(28.06) * S(l - 169.51 - 3.82e-5 * d)); m += -2.6 * B + 1.2 * B * B; } // rings
    out.push({ name, q: unit(eq(g)), m, bv });
  }
  const Mm = 115.3654 + 13.0649929509 * d, Nm = 125.1228 - .0529538083 * d, wm = 318.0634 + .1643573223 * d, L = Mm + wm + Nm, D = L - Ms - ws, F = L - Nm, p = orbit(Nm, 5.1454, wm, 60.2666, .0549, Mm);
  p[0] += -1.274 * S(Mm - 2 * D) + .658 * S(2 * D) - .186 * S(Ms) - .059 * S(2 * Mm - 2 * D) - .057 * S(Mm - 2 * D + Ms) + .053 * S(Mm + 2 * D) + .046 * S(2 * D - Ms) + .041 * S(Mm - Ms) - .035 * S(D) - .031 * S(Mm + Ms) - .015 * S(2 * F - 2 * D) + .011 * S(Mm - 4 * D);
  p[1] += -.173 * S(F - 2 * D) - .055 * S(Mm - F - 2 * D) - .046 * S(Mm + F - 2 * D) + .033 * S(F + 2 * D) + .017 * S(2 * Mm + F); p[2] += -.58 * C(Mm - 2 * D) - .46 * C(2 * D);
  const u = Math.atan(.99664719 * Math.tan(lat)), o = [Math.cos(u) * Math.cos(lst), Math.cos(u) * Math.sin(lst), .99664719 * Math.sin(u)], g = eq(xyz(p)), q = unit(g.map((v, k) => v - o[k])), su = unit(eq(s)); // seen from the place, not from the centre of the Earth
  out.push({ name: 'Moon', q, m: -12, bv: .9, lit: (1 - dot(unit(g), su)) / 2, sun: su }); return out;
}
export const say = name => name === 'Moon' || name === 'Sun' ? `This is the ${name}. You can observe only the stars.` : `This is ${name}, a planet. You can observe only the stars.`;
