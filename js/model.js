// What the demonstrations compute, with the engine of the simulator. No DOM here: the tests use the same functions.
import { AS, D2R, DAY } from '../simulator/js/astro.js';
import { CFG, M_PER_AS } from '../simulator/js/config.js';
import { available, darkHours, skyOf, D0, D1 } from '../simulator/js/night.js';
import { circles, fix, good, makeMark, makeStar, stats } from '../simulator/js/observe.js';
import { diff, sight, solve, twoFix } from '../simulator/js/solve.js';
import { readCircle } from '../simulator/js/circle.js';
import { STARS } from '../simulator/data/stars.js';

export const SKY = skyOf({ station: 0 }), HERE = { lat: SKY.lat, lon: SKY.lon }; // Milan, the station of the simulator
const star = name => STARS.findIndex(s => s[1] === name);

// ---- 1. One star, one circle ------------------------------------------------
export const T1 = Date.UTC(2026, 0, 15, 23), THREE = ['Aldebaran', 'Regulus', 'Procyon'].map(name => ({ name, i: star(name) }));
/** Altitude read in Milan at that instant, to the second of arc, rad. */
export const measured = i => (90 * 3600 - readCircle(90 * 3600 - SKY.at(i, T1).alt / AS)) * AS;
/** Circle of equal altitude: s is the point under the star, a the altitude; its radius is 90 degrees minus a. */
export const circle = (i, alt) => { const { q, E } = SKY.place(i, T1); return sight(q, T1, E, alt); };
export const crossing = (a, b) => twoFix(a, b);
export const meet = L => { const f = solve(L); return f && !f.weak ? f : null; };

// ---- 2. Time is longitude ---------------------------------------------------
/** n stars spread around the horizon: in each sector the one nearest to its middle, 30 to 60 degrees high; or null. */
export function programme(sky, t, n) {
  const av = available(sky, t).filter(o => o.alt > 30 * D2R && o.alt < 60 * D2R), w = 360 / n, L = [];
  for (let q = 0; q < n; q++) { const mid = w * (q + .5), o = av.filter(o => Math.floor(o.az / D2R / w) % n === q).sort((a, b) => Math.abs(a.az / D2R - mid) - Math.abs(b.az / D2R - mid))[0]; if (!o) return null; L.push(o.i); }
  return L;
}
/** The synthetic observer of the tests: delay() gives the seconds after the ideal instant; round: circle read to 0.1". */
export function observe({ sky, t, stars }, delay, round = true) {
  return stars.map((i, k) => {
    const t0 = t + k * CFG.stepS * 1000 / 3, slow = Math.abs(sky.rate(i, t0).alt / AS) < CFG.slowRate, M = [];
    for (let j = 0; j < (slow ? 1 : CFG.marks); j++) { const u = t0 + j * CFG.nextS * 1000, m = makeMark(sky, i, u + delay() * 1000, sky.at(i, u).alt, slow); if (!round) m.read = 90 * 3600 - m.alt / AS; M.push(m); }
    return makeStar(sky, i, M, slow);
  });
}
const T2 = (() => { for (let t = Date.UTC(2026, 0, 15, 18); ; t += 6e5) if (programme(SKY, t, 4)) return t; })(), four = { sky: SKY, t: T2, stars: programme(SKY, T2, 4) };
/** Position in Milan when the recorded instants are tau seconds later than the true ones. */
export function shifted(tau) { const got = fix(SKY, observe(four, () => tau, false)); return { got, ...diff(got, HERE, M_PER_AS) }; }
export { circles };

// ---- 3. How close can you get? ----------------------------------------------
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const NIGHTS = 100, TRIALS = 10; // trials: marks used to measure one's own delay, as in the test of the simulator
const made = new Map();
/** A hundred nights in Milan with n stars. The random part of every mark is drawn once, so that the cloud changes smoothly with the controls. */
export function nights(n) {
  if (made.has(n)) return made.get(n); const r = rng(1979 + n), L = [];
  while (L.length < NIGHTS) {
    const h = darkHours(SKY, D0 + Math.floor(r() * ((D1 - D0) / DAY + 1)) * DAY), t = h.dusk + r() * (h.dawn - h.dusk - 45 * 6e4), stars = programme(SKY, t, n); if (!stars) continue;
    L.push({ sky: SKY, t, stars, g: Array.from({ length: n * CFG.marks }, () => gauss(r)), trials: Array.from({ length: TRIALS }, () => gauss(r)) });
  }
  made.set(n, L); return L;
}
/** One error for each night, metres east and north. o: { stars, scatter (s), delay (s), remove } */
export function simulate(o) {
  return nights(o.stars).map(p => { let k = 0; const S = observe(p, () => o.delay + o.scatter * p.g[k++]), corr = o.remove ? stats(p.trials.map(g => o.delay + o.scatter * g)).mean : 0, f = fix(p.sky, S, corr); if (!good(f)) return null; const d = diff(f, HERE, M_PER_AS); return { east: d.east, north: d.north, dist: d.dist }; }).filter(Boolean);
}
/** Typical error (median distance) and centre of the cloud, metres. */
export function summary(L) { const s = L.map(o => o.dist).sort((a, b) => a - b), n = s.length, m = k => L.reduce((t, o) => t + o[k], 0) / n; return { n, typical: (s[(n - 1) >> 1] + s[n >> 1]) / 2, east: m('east'), north: m('north') }; }
/** Rounded as one says it: to 1 m below 20 m, to 5 m below 100 m, then to 10 m. */
export const about = m => { const k = m < 19.5 ? 1 : m < 97.5 ? 5 : 10; return Math.round(m / k) * k; };
