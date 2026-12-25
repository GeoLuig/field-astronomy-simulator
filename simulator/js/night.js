// Choice of place and date, dark hours, highlighted stars, night code for the URL.
import { CFG } from './config.js';
import { D2R, DAY, Sky, leapAfter } from './astro.js';
import { STARS } from '../data/stars.js';
import { STATIONS } from '../data/stations.js';

const LIM = CFG.sunLimit * D2R, MIN = 6e4;
const bisect = (f, a, b) => { while (b - a > 500) { const m = (a + b) / 2; f(m) ? b = m : a = m; } return b; };

/** Dark hours of the night that begins on the evening of date (UTC midnight ms of the local calendar date). */
export function darkHours(sky, date) {
  const noon = date + DAY / 2 - sky.lon / Math.PI * DAY / 2, dark = t => sky.sunAlt(t) < LIM, st = 5 * MIN;
  let a = null, b = null;
  for (let t = noon + st; t <= noon + DAY; t += st) {
    if (a === null) { if (dark(t)) a = bisect(dark, t - st, t); } else if (!dark(t)) { b = bisect(x => !dark(x), t - st, t); break; }
  }
  if (a !== null) b ??= noon + DAY;          // polar night: dark from noon to noon
  return a === null || b - a < CFG.minDarkMin * MIN ? null : { dusk: a, dawn: b };
}
/** End of the dark hours that contain ms, one day later at most. */
export function dawnAfter(sky, ms) {
  const lit = t => !isDark(sky, t); if (lit(ms)) return ms;
  for (let t = ms; t < ms + DAY; t += 5 * MIN) if (lit(t + 5 * MIN)) return bisect(lit, t, t + 5 * MIN);
  return ms + DAY;
}
export const isDark = (sky, ms) => sky.sunAlt(ms) < LIM + 1.5e-4; // the place of the Sun is renewed every ten minutes, with a step of 0.007 degrees
/** Local date (UTC midnight) of the evening whose night contains ms, from noon to noon of the place. */
export const eveningOf = (sky, ms) => Math.floor((ms + sky.lon / Math.PI * DAY / 2 - DAY / 2) / DAY) * DAY;
export const noonOf = (sky, date) => date + DAY / 2 - sky.lon / Math.PI * DAY / 2;
export const parseDate = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); if (!m) return NaN; const t = Date.UTC(+m[1], m[2] - 1, +m[3]); return new Date(t).toISOString().slice(0, 10) === s ? t : NaN; };
export const D0 = parseDate(CFG.drawFrom), D1 = parseDate(CFG.drawTo), A0 = parseDate(CFG.dateMin), A1 = parseDate(CFG.dateMax); // by lot, and allowed
/** Selectable stars now: magnitude up to 3.5 and altitude in the limits, which are narrower with fog. hidden(az, alt): behind a cloud. */
export function available(sky, ms, cond = {}, hidden = null) {
  const out = [], lo = (cond.fog ? CFG.fog.altMin : CFG.altMin) * D2R, hi = CFG.altMax * D2R, mag = cond.fog ? CFG.fog.mag : 99;
  for (let i = 0; i < STARS.length; i++) { if (STARS[i][7] > mag) break; const h = sky.at(i, ms); if (h.alt >= lo && h.alt <= hi && !(hidden && hidden(h.az, h.alt))) out.push({ i, ...h, mag: STARS[i][7], quad: Math.floor(h.az / (Math.PI / 2)) % 4 }); }
  return out;
}
/** The three brightest of each azimuth quadrant (STARS is sorted by magnitude). */
export function highlighted(av) { const n = [0, 0, 0, 0]; return av.filter(o => n[o.quad]++ < CFG.magHighlight); }
export const quadrants = av => new Set(av.map(o => o.quad)).size;

const roundUp = t => Math.ceil(t / MIN) * MIN;
export const COND = ['cloud', 'fog', 'wind'];
/** o: { station } or { lat, lon, name } in degrees; start ms; assigned; cond { cloud, fog, wind }.
 *  Adds dusk, begin (first moment with stars enough) and end. For a start in the dark dusk and begin are the start itself; by day they belong to the next nightfall, or are null. */
export function makeNight(o) {
  const s = o.station != null ? STATIONS[o.station] : null, lat = s ? s[3] : o.lat, lon = s ? s[4] : o.lon, sky = new Sky(lat * D2R, lon * D2R), cond = o.cond || {}, code = encode({ ...o, cond, lat, lon });
  if (isDark(sky, o.start)) return { ...o, cond, lat, lon, sky, dusk: o.start, begin: o.start, end: dawnAfter(sky, o.start), code };
  const e = eveningOf(sky, o.start); for (const d of [e, e + DAY]) { const h = darkHours(sky, d); if (h && h.dusk > o.start) return { ...o, cond, lat, lon, sky, dusk: h.dusk, begin: openingOf(sky, d, cond).start ?? roundUp(h.dusk), end: h.dawn, code }; }
  return { ...o, cond, lat, lon, sky, dusk: null, begin: null, end: o.start, code };
}
/** Random date and hour for a place: dark, with stars in every quadrant (three with fog) and time left to observe. */
export function randomNight(place, cond = {}, rnd = Math.random) {
  const s = place.station != null ? STATIONS[place.station] : null, sky = new Sky((s ? s[3] : place.lat) * D2R, (s ? s[4] : place.lon) * D2R);
  for (let k = 0; k < 4000; k++) {
    const h = darkHours(sky, D0 + Math.floor(rnd() * ((D1 - D0) / DAY + 1)) * DAY); if (!h) continue;
    const start = roundUp(h.dusk + rnd() * Math.max(0, h.dawn - h.dusk - 180 * MIN));
    if (start > D1 + DAY) continue;
    if (quadrants(available(sky, start, cond)) >= (cond.fog ? 3 : 4)) return makeNight({ ...place, start, cond });
  }
  return null;
}
export const skyOf = place => { const s = place.station != null ? STATIONS[place.station] : null; return new Sky((s ? s[3] : place.lat) * D2R, (s ? s[4] : place.lon) * D2R); };
const LEFT = CFG.minLeftMin * MIN;
/** Hours at which a dark interval can be entered: whole minutes, with time left to observe. */
export const entry = h => { const a = roundUp(h.dusk); return [a, Math.max(a, Math.floor((h.dawn - LEFT) / MIN) * MIN)]; };
/** First hour of the chosen night with stars in every quadrant (or in three of them), and 45 minutes left. { dark, start }: what is missing is null. */
export function openingOf(sky, date, cond = {}) {
  const h = darkHours(sky, date); if (!h) return { dark: null, start: null }; const [a, b] = entry(h), T = []; for (let t = a; T.length === 0 || t < b; t += 20 * MIN) T.push(t);
  let three = null; for (const t of T) { const n = quadrants(available(sky, t, cond)); if (n === 4) return { dark: h, start: t }; if (n === 3) three ??= t; } return { dark: h, start: three };
}
/** Nearest date on which the sky is dark and there are stars enough, or null. */
export function bestDate(sky, date, cond = {}) {
  for (let k = 0; k < 370; k++) for (const g of k ? [-k, k] : [0]) { const d = date + g * DAY; if (d >= A0 && d <= A1 && openingOf(sky, d, cond).start) return d; }
  return null;
}
/** Night of a chosen place and date, or null. */
export function chosenNight(place, date, cond = {}, at = null) { const start = at ?? openingOf(skyOf(place), date, cond).start; return start ? makeNight({ ...place, start, cond }) : null; }
/** The night in progress at that place, or the next one: { date, start } from now when it is already dark, otherwise from the first dark moment. start is null when it does not get dark. */
export function tonight(sky, ms) {
  const date = eveningOf(sky, ms);
  for (const d of [date, date + DAY]) { const h = darkHours(sky, d); if (!h) { if (d === date && ms > d + DAY * 1.25 - sky.lon / Math.PI * DAY / 2) continue; return { date: d, start: null, now: false }; } const [a, b] = entry(h); if (ms <= b) return { date: d, start: Math.max(a, Math.floor(ms / MIN) * MIN), now: ms >= a }; }
  return { date: date + DAY, start: null, now: false };
}
/** A random hour in the night of that date, with stars in every quadrant (three with fog) and time left to observe; or null. */
export function drawnNight(place, date, cond = {}, rnd = Math.random) {
  const sky = skyOf(place), h = darkHours(sky, date); if (!h) return null;
  for (let k = 0; k < 40; k++) { const start = roundUp(h.dusk + rnd() * Math.max(0, h.dawn - h.dusk - 180 * MIN)); if (quadrants(available(sky, start, cond)) >= (cond.fog ? 3 : 4)) return makeNight({ ...place, start, cond }); }
  return chosenNight(place, date, cond);
}
/** Tonight at that place: from now when it is dark, otherwise from a random hour of the next night; or null. */
export function tonightNight(place, ms, cond = {}, rnd = Math.random) {
  const sky = skyOf(place), q = tonight(sky, ms); if (!q.start) return null;
  if (q.now) { const last = entry(darkHours(sky, q.date))[1]; for (let t = q.start; t <= last; t += 5 * MIN) if (quadrants(available(sky, t, cond)) >= 3) return makeNight({ ...place, start: t, cond }); return drawnNight(place, q.date + DAY, cond, rnd); }
  return drawnNight(place, q.date, cond, rnd);
}
/** A town drawn by lot among those where f(place) finds a night. */
export function assigned(f, rnd = Math.random) { for (let k = 0; k < 600; k++) { const n = f({ station: Math.floor(rnd() * STATIONS.length), assigned: true }); if (n) return n; } return null; }
export const assignedNight = (cond = {}, rnd = Math.random) => randomNight({ station: Math.floor(rnd() * STATIONS.length), assigned: true }, cond, rnd);
export const stationName = n => n.station != null ? `${STATIONS[n.station][2]}, ${STATIONS[n.station][0]}` : n.name || 'My own place';
/** Small seeded generator: clouds and landscape are the same for everybody who opens the same code. */
export function seeded(code) { let a = 0; for (const c of code) a = Math.imul(a, 31) + c.charCodeAt(0) | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- code: bytes [check, flags (assigned, station, cloud, fog, wind, long), minutes(3, or 4 after 2003 when long is set), station(2) | lat(4) lon(4)], scrambled, base64url
const T0 = Date.UTC(1971, 11, 31);
function stream(seed, n) { let x = (seed + 1) * 2654435761 >>> 0; const o = []; for (let i = 0; i < n; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; o.push(x >>> 11 & 255); } return o; }
const check = b => b.reduce((h, v) => (h * 31 + v + 7) % 251, 17);
export function encode(n) {
  const m = Math.round((n.start - T0) / MIN), b = [(n.assigned ? 1 : 0) | (n.station != null ? 2 : 0) | (n.cond?.cloud ? 4 : 0) | (n.cond?.fog ? 8 : 0) | (n.cond?.wind ? 16 : 0) | (m > 0xffffff ? 32 : 0), ...(m > 0xffffff ? [m >>> 24 & 255] : []), m >> 16 & 255, m >> 8 & 255, m & 255]; // the links of the first years stay the same
  const put = v => b.push(v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255);
  if (n.station != null) b.push(n.station >> 8, n.station & 255); else { put(Math.round((n.lat + 90) * 1e6)); put(Math.round((n.lon + 180) * 1e6)); }
  const c = check(b), s = stream(c, b.length);
  return btoa(String.fromCharCode(c, ...b.map((v, i) => v ^ s[i]))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}
export function decode(code) {
  try {
    const r = [...atob(code.replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0)), s = stream(r[0], r.length - 1), b = r.slice(1).map((v, i) => v ^ s[i]);
    if (check(b) !== r[0]) return null;
    const start = T0 + ((b[0] & 32 ? b.splice(1, 1)[0] * 16777216 : 0) + (b[1] << 16 | b[2] << 8 | b[3])) * MIN, assigned = !!(b[0] & 1), cond = { cloud: !!(b[0] & 4), fog: !!(b[0] & 8), wind: !!(b[0] & 16) }, get = i => (b[i] * 16777216 + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3]) / 1e6;
    if (start < T0 || start > A1 + 3 * DAY) return null;
    if (b[0] & 2) { const station = b[4] << 8 | b[5]; return b.length === 6 && station < STATIONS.length ? { station, start, assigned, cond } : null; }
    const lat = Math.round((get(4) - 90) * 1e6) / 1e6, lon = Math.round((get(8) - 180) * 1e6) / 1e6;
    return b.length === 12 && lat >= CFG.ownLatMin && lat <= CFG.ownLatMax && Math.abs(lon) <= 180 ? { lat, lon, start, assigned, cond } : null;
  } catch { return null; }
}
/** Opening instant for the eyepiece: moved past midnight when a leap second would fall inside the pointing. */
export function safeOpen(ms) { const m = Math.ceil(ms / DAY) * DAY; return leapAfter(ms) && m - ms < 2.5 * MIN ? m + 1000 : ms; }
