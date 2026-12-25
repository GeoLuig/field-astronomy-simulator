// The field book, booked as in Bennett and Freislich (1979), section 9.81: a heading, then for every star
// all the readings with face, watch and vertical circle. Hours and degrees are repeated only where needed.
// A wrong observation is struck out and stays legible: nothing is erased.
import { AS, D2R, UT1_END, dut1, mod } from './astro.js';
import { STARS } from '../data/stars.js';
import { day, esc, p2, sgn } from './format.js';

export const quadrant = az => ['NE', 'SE', 'SW', 'NW'][Math.floor(mod(az, 2 * Math.PI) / (Math.PI / 2)) % 4];
const cell = (v, u, first) => `<i>${v}${first && v !== '' ? `<sup>${u}</sup>` : ''}</i>`;
const cond = c => { const L = [c.cloud && 'clouds', c.fog && 'fog', c.wind && 'wind'].filter(Boolean); return L.join(', ') || 'clear'; };
/** Watch time to 0.1 s and circle to 0.1″, split into the figures that are written. */
const watch = ms => { const t = mod(Math.round(ms / 100), 864000); return [Math.floor(t / 36000), p2(Math.floor(t % 36000 / 600)), p2(t % 600 / 10, 1)]; };
const circle = as => { const s = Math.round(as * 10); return [Math.floor(s / 36000), p2(Math.floor(s % 36000 / 600)), p2(s % 600 / 10, 1)]; };
/** Apparent right ascension and declination at the first mark, as taken from a star almanac. */
export function almanac(sky, s) {
  const { q } = sky.place(s.i, s.marks[0]?.t ?? s.t), ra = mod(Math.round(mod(Math.atan2(q[1], q[0]), 2 * Math.PI) / D2R / 15 * 36000), 864000), d = Math.atan2(q[2], Math.hypot(q[0], q[1])), a = Math.round(Math.abs(d) / AS);
  return { ra: `${Math.floor(ra / 36000)}<sup>h</sup>${p2(Math.floor(ra % 36000 / 600))}<sup>m</sup>${p2(ra % 600 / 10, 1)}<sup>s</sup>`, dec: `${p2(Math.floor(a / 3600))}°${p2(Math.floor(a % 3600 / 60))}′${p2(a % 60)}″ ${d < 0 ? 'S' : 'N'}` };
}
export const heading = (night, station, observer) => `<dl class="fhead"><div><dt>Station</dt><dd>${esc(station)}</dd></div><div><dt>Date</dt><dd>${day(night.begin)}</dd></div>
  <div><dt><label for="obs">Observer</label></dt><dd><input id="obs" maxlength="40" autocomplete="off" spellcheck="false" placeholder="your name" value="${esc(observer)}"></dd></div><div><dt>Theodolite</dt><dd>1″, tenths estimated</dd></div>
  <div><dt>Watch</dt><dd>mean time, UTC</dd></div><div><dt>DUT1</dt><dd>${sgn(dut1(night.begin), 1)}<sup>s</sup>${night.begin >= UT1_END ? ' assumed' : ''}</dd></div><div><dt>Sky</dt><dd>${cond(night.cond)}</dd></div></dl>`;
/** One star. out: struck out. acts: buttons, already as HTML. */
export function starHTML(sky, s, { out = false, bad = false, acts = '', rows = 0 } = {}) { // rows: lines of the star being observed, still to be filled
  const n = s.marks.length, N = Math.max(rows, n), al = almanac(sky, s), W = s.marks.map(m => watch(m.t)), C = s.marks.map(m => circle(m.read)), lead = (L, j) => j === 0 || j === N - 1 || L[j][0] !== L[j - 1][0] ? L[j][0] : '';
  return `<div class="fstar${rows ? ' live' : ''}${out ? ' out' : ''}${bad ? ' bad' : ''}"${out ? ' aria-label="Struck out"' : ''}><div class="ftop"><p><span>Star</span> <b>${esc(STARS[s.i][1])} (${quadrant(s.az)})</b></p>${acts}</div><p class="falm"><span>RA</span> <b>${al.ra}</b> <span>δ</span> <b>${al.dec}</b></p>
  <table><thead><tr><th>Face</th><th>Watch</th><th>Vertical circle</th></tr></thead><tbody>${s.marks.map((m, j) => `<tr${rows && j === n - 1 ? ' class="new"' : ''}>${j ? '' : `<td rowspan="${N}" title="Circle left">CL</td>`}<td class="fw">${cell(lead(W, j), 'h', !j)}${cell(W[j][1], 'm', !j)}${cell(W[j][2], 's', !j)}</td><td class="fw fc">${cell(lead(C, j), '°', !j)}${cell(C[j][1], '′', !j)}${cell(C[j][2], '″', !j)}</td></tr>`).join('')}${Array.from({ length: N - n }, (_, j) => `<tr>${n || j ? '' : `<td rowspan="${N}">CL</td>`}<td class="fw">&nbsp;</td><td class="fw fc"></td></tr>`).join('')}</tbody></table></div>`;
}
/** Used and struck out stars in the order in which they were observed. */
export const pages = (stars, struck) => [...stars.map((s, k) => ({ s, k })), ...struck.map(s => ({ s, k: -1 }))].sort((a, b) => a.s.marks[0].t - b.s.marks[0].t);
