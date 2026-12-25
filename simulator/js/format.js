// Numbers and words, the same everywhere. Angles in radians unless the name says otherwise.
import { AS, mod } from './astro.js';
export const p2 = (v, n = 0) => v.toFixed(n).padStart(n ? 3 + n : 2, '0');
/** Signed number; what rounds to zero has no sign. */
export const sgn = (v, n = 1) => { const t = Math.abs(v).toFixed(n); return (+t === 0 ? '' : v < 0 ? '−' : '+') + t; };
export const utc = (ms, n = 1) => { const t = Math.round(ms * 10 ** n / 1000) / 10 ** n, s = mod(t, 86400); return `${p2(Math.floor(s / 3600))}:${p2(Math.floor(s % 3600 / 60))}:${p2(mod(t, 60), n)}`; };
export const day = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const dms = as => { const s = Math.round(as); return `${Math.floor(s / 3600)}° ${p2(Math.floor(s % 3600 / 60))}′ ${p2(s % 60)}″`; };
/** Degrees, minutes and seconds with one decimal. */
export const dmsf = as => { const s = Math.round(as * 10); return `${Math.floor(s / 36000)}° ${p2(Math.floor(s % 36000 / 600))}′ ${p2(s % 600 / 10, 1)}″`; };
export const geo = (rad, pos, neg, n = 2) => { const k = 10 ** n, s = Math.round(Math.abs(rad) / AS * k); return `${Math.floor(s / 3600 / k)}° ${p2(Math.floor(s % (3600 * k) / 60 / k))}′ ${p2(s % (60 * k) / k, n)}″ ${rad < 0 ? neg : pos}`; };
export const lat = (r, n) => geo(r, 'N', 'S', n), lon = (r, n) => geo(r, 'E', 'W', n);
/** Distances: whole metres below 10 km, then kilometres. */
export const metres = m => { const a = Math.abs(m); return a < 9999.5 ? `${Math.round(a)} m` : a < 99950 ? `${(a / 1000).toFixed(1)} km` : `${Math.round(a / 1000)} km`; };
export const smetres = m => { const t = metres(m); return (/^0 m$/.test(t) ? '' : m < 0 ? '−' : '+') + t; };
const W8 = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass = az => W8[Math.round(mod(az, 2 * Math.PI) / (Math.PI / 4)) % 8];
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const helps = az => { const e = Math.abs(Math.sin(az)); return e > .8 ? 'good for longitude' : e < .45 ? 'good for latitude' : 'helps both'; };
/** Soft colour of a star from its B-V index: blue-white, white, yellow, orange. The eye sees it only on bright stars. */
const TINT = [[-.3, 176, 204, 255], [0, 214, 228, 255], [.35, 250, 250, 255], [.65, 255, 244, 222], [1, 255, 222, 176], [1.5, 255, 190, 130], [2, 255, 168, 104]];
export const tint = (bv, a = 1) => { const k = Math.max(1, TINT.findIndex((t, i) => i && (bv <= t[0] || i === TINT.length - 1))), p = TINT[k - 1], q = TINT[k], f = Math.max(0, Math.min(1, (bv - p[0]) / (q[0] - p[0]))); return `rgba(${[1, 2, 3].map(i => Math.round(p[i] + (q[i] - p[i]) * f)).join(',')},${a})`; };
/** Magnitudes lost in the air at a given altitude (sine), 0.25 per air mass more than at the zenith. */
export const airLoss = z => .25 * (1 / Math.max(.09, z) - 1);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
