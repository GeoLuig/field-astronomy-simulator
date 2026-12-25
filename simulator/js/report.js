// Words of the final report. Pure functions of the numbers computed in observe.js, so that every sentence can be tested.

import { STARS } from '../data/stars.js';
import { compass, metres, sgn } from './format.js';

export const GOOD = 45, FAIR = 60, HUGE = 2000; // m
const nameOf = s => STARS[s.i][1], sec = v => `${Math.abs(v).toFixed(2)} s`, late = v => v < 0 ? 'early' : 'late', dirOf = p => compass(Math.atan2(p.e, p.n));
/** Contributions sorted from the largest, and the one that explains most of the error (or null). */
export function causes(a) {
  const L = Object.entries(a.parts).map(([k, v]) => ({ k, ...v })).sort((x, y) => y.m - x.m), E = a.total.dist, t = L[0], ux = a.total.east / (E || 1), uy = a.total.north / (E || 1);
  return { L, main: E >= GOOD && t && (t.e * ux + t.n * uy) >= .6 * E ? t : null };
}
/** What a correction left of the timing habit: 'over' when it was in the right direction but too large, 'against' when it went the other way, 'left' otherwise. */
const leftBy = a => a.corr * a.delay.mean < 0 && Math.abs(a.delay.mean) > .005 ? 'against' : a.net * a.corr < 0 ? 'over' : 'left';
/** Headline and first sentence. */
export function verdict(a) {
  const E = a.total.dist, P = a.prec.p, { main } = causes(a), to = p => `${metres(p.m)} ${dirOf(p)}`;
  if (E < GOOD) return P <= FAIR ? { tone: 'good', title: 'Good work', text: `Your position is ${metres(E)} from Station A. With a theodolite and a chronograph, this is a good evening of work.` }
    : { tone: 'luck', title: 'Close, with some luck', text: `Your position is ${metres(E)} from Station A, but the precision is only ${metres(P)}. With the same marks on another night, you could end much further away.` };
  const why = !main ? `Several errors added up to ${metres(E)}`
    : main.k === 'delay' ? (!a.corr ? `Marking ${late(a.net)} moved you ${to(main)}` : { over: `Your correction of ${sgn(a.corr, 2)} s was too large and moved you ${to(main)}`, against: `Your correction of ${sgn(a.corr, 2)} s went the wrong way and moved you ${to(main)}`, left: `The timing error left after your correction moved you ${to(main)}` }[leftBy(a)])
    : main.k === 'irregular' ? (a.bad && !a.bad.s.slow ? `The marks on ${nameOf(a.bad.s)} moved you ${to(main)}` : `Irregular marks moved you ${to(main)}`)
    : main.k === 'collimation' ? `A line badly placed on a slow star moved you ${to(main)}` : `The rounding of the circle, with stars badly spread, moved you ${to(main)}`;
  if (main && main.m > 1.3 * E && E < HUGE) return { tone: E < 150 ? 'fair' : 'bad', title: `Errors partly cancelled: ${metres(E)} left`, text: `${why}, but the other errors brought you back: your position is ${metres(E)} from Station A.` };
  return E >= HUGE ? { tone: 'bad', title: 'This night went wrong', text: `${why}. The final error is ${metres(E)}: ${a.bad ? 'one star does not belong with the others' : main?.k === 'delay' ? 'far more than a timing habit can explain' : 'far more than the marks of a normal night can explain'}.` }
    : { tone: E < 150 ? 'fair' : 'bad', title: why, text: `Your position is ${metres(E)} from Station A${main && Math.abs(main.m - E) > .05 * E ? ', because the other errors changed that shift' : ''}.` };
}
export const errorText = a => a.total.dist >= .5 ? `${compass(Math.atan2(a.total.east, a.total.north)).replace(/^./, c => c.toUpperCase())} of the true position.` : 'On the true position.';
export const precisionText = a => `Standard deviation: how well your ${a.nMarks} marks agree.`;
/** What the comparison between error and precision says about constant errors. */
export function honesty(a) {
  const E = a.total.dist, P = a.prec.p, { L, main } = causes(a), d = a.parts.delay, delay = d && d.m >= GOOD ? d : null;
  if (a.bad && E >= GOOD) return `${nameOf(a.bad.s)} does not agree with the other stars, and this makes both numbers worse. The residuals show it.`;
  if (E > 2.5 * P && E >= GOOD) {
    if (main?.k === 'delay') return `The error is ${(E / P).toFixed(E > 9.95 * P ? 0 : 1)} times the precision. Your marks agree with each other, but they are all wrong by about the same time. The measurements alone cannot show it.`;
    return `The error is ${(E / P).toFixed(E > 9.95 * P ? 0 : 1)} times the precision, but a constant timing error does not explain it. The section “How the errors add up” shows where it comes from.`;
  }
  if (delay && delay.m > P) return `There is a constant timing error. Your marks alone cannot show it, because it does not change the residuals.`;
  if (delay) return 'There is also a constant timing error. The precision does not show it: it only measures how much your marks scatter.';
  if (E < GOOD && P <= FAIR) return 'Error and precision are both small. There is no sign of a constant error.';
  return L[0]?.m >= GOOD && L[0].k !== 'irregular' ? 'The error is about as large as the precision suggests, but one cause stands out below.' : 'The error is about as large as the precision suggests: the scatter of the marks explains it. There is no sign of a constant error.';
}
const NAMES = { delay: 'Timing habit', irregular: 'Irregular marks', collimation: 'Red line on slow stars', rounding: 'Rounding of the circle' };
export const shift = p => p.m < .5 ? 'none' : `${metres(p.m)} ${dirOf(p)}`;
export const causeName = k => NAMES[k];
/** One sentence for each bar. */
export function causeText(a, c) {
  const small = c.m < GOOD;
  if (c.k === 'delay') {
    if (Math.abs(a.net) < .005) return a.corr ? `The correction of ${sgn(a.corr, 2)} s removed your timing habit.` : 'You marked on time on average: no timing habit to remove.';
    return a.corr ? `You marked ${sec(a.delay.mean)} ${late(a.delay.mean)} on average; your correction of ${sgn(a.corr, 2)} s leaves ${sec(a.net)} ${late(a.net)}. The position slides ${a.net < 0 ? 'east' : 'west'}.`
      : `You marked ${sec(a.delay.mean)} ${late(a.delay.mean)} on average. All the circles move together, so the position slides ${a.net < 0 ? 'east' : 'west'}.`;
  }
  if (c.k === 'irregular') {
    const w = a.worst, off = w ? w.m.lag - a.delay.mean : 0; if (Math.abs(off) > 10) return `The marks on ${nameOf(w.s)} do not fit that star at all: it was probably another one.`;
    return `Your marks scatter by ± ${a.sdAll.toFixed(2)} s.${Math.abs(off) > .25 && Math.abs(off) > 1.5 * a.sdAll ? ` The worst one was on ${nameOf(w.s)}, ${sec(off)} ${off < 0 ? 'earlier' : 'later'} than usual.` : a.sdAll < .15 ? (small ? ' They were regular enough.' : ' The stars are badly spread, so even a small scatter counts.') : small ? ' Tonight part of the scatter cancelled out.' : ' No single mark stands out.'}`;
  }
  if (c.k === 'collimation') { const w = a.slow.reduce((b, s) => Math.abs(s.marks[0].off) > Math.abs(b.marks[0].off) ? s : b), o = w.marks[0].off; return Math.abs(o) < .5 ? 'The line was well placed on the slow stars.' : `On ${nameOf(w)} the line was ${Math.abs(o).toFixed(1)}″ ${o > 0 ? 'below' : 'above'} the star${Math.abs(o) < 3 ? ': well placed' : ''}.`; }
  return 'The vertical circle is read to 0.1″, which is about 3 m on the ground for a single reading.';
}
/** What to correct, most useful first, at most four: { act, why }. When there is nothing, it says so. */
export function advice(a) {
  const E = a.total.dist, { L } = causes(a), out = [], w = a.worst, off = w ? w.m.lag - a.delay.mean : 0, stands = Math.abs(off) > .25 && Math.abs(off) > 1.5 * a.sdAll, heavy = a.weight && a.weight.gain > .3 * E && E >= GOOD ? a.weight.s : null, shown = new Set();
  const weighs = s => { if (s !== heavy) return ''; shown.add(s); return ` ${nameOf(s)} weighed most: without it the error would have been ${metres(E - a.weight.gain)} instead of ${metres(E)}.`; };
  if (a.bad) out.push({ act: `Repeat ${nameOf(a.bad.s)}, or strike it out`, why: `${nameOf(a.bad.s)} disagrees with the other stars by ${Math.abs(a.bad.v).toFixed(0)}″.${weighs(a.bad.s)}` });
  for (const c of L) {
    if (c.k === 'delay' && c.m >= GOOD) out.push({ act: !a.corr ? 'Remove your timing habit' : leftBy(a) === 'over' ? 'Use a smaller correction' : 'Measure your timing habit again', why: causeText(a, c) });
    if (c.k === 'irregular' && !(a.bad && !a.bad.s.slow)) { if (stands && (c.m >= GOOD || a.sdAll > .2)) out.push({ act: `Repeat ${nameOf(w.s)}`, why: causeText(a, c) + weighs(w.s) }); else if (a.sdAll > .3 || (c.m >= GOOD && a.sdAll >= .15)) out.push({ act: 'Mark with a steadier rhythm', why: causeText(a, c) }); }
    if (c.k === 'collimation' && c.m >= GOOD) out.push({ act: 'Place the red line better on slow stars', why: causeText(a, c) });
  }
  if (heavy && !shown.has(heavy) && !a.bad && causes(a).main?.k !== 'delay' && !out.some(o => o.act.startsWith('Repeat'))) out.push({ act: `Check ${nameOf(heavy)}`, why: weighs(heavy).trim() });
  const three = a.nStars === 3, wide = a.gap > 150, to = compass(a.gapAt), keep = out.slice(0, 3);
  if (three || wide) keep.push({ act: `Observe ${three ? 'a fourth' : 'another'} star${wide ? `, to the ${to}` : ''}`, why: [three && 'With only three stars you cannot tell which observation is wrong.', wide && `You left ${Math.round(a.gap)}° of the horizon without a star. A star there would make the ellipse smaller.`].filter(Boolean).join(' ') });
  if (!keep.length) keep.push(E < GOOD && a.prec.p <= FAIR && L.every(c => c.m < GOOD) ? { act: 'Nothing to correct', why: 'Every error is small.' } : { act: 'Observe more stars', why: E < GOOD ? 'Every error is small tonight, but your marks do not agree well enough to be sure.' : 'No single error stands out: small errors added up. More stars would average them.' });
  return keep;
}
/** Judgement on one star, from the comparison with the true sky. */
export function starNote(a, s) {
  if (s.slow) { const o = s.marks[0].off; return Math.abs(o) < .5 ? { ok: true, text: 'Line on the star.' } : { ok: Math.abs(o) < 3, text: `Line ${Math.abs(o).toFixed(1)}″ ${o > 0 ? 'below' : 'above'} the star${Math.abs(o) < 3 ? ': well placed.' : '.'}` }; }
  const d = s.marks.map(m => m.lag - a.delay.mean); if (d.some(x => Math.abs(x) > 10)) return { ok: false, text: 'Probably another star.' };
  const L = d.map((x, k) => Math.abs(x) > .3 ? k : -1).filter(k => k >= 0); if (!L.length) return { ok: true, text: 'Regular marks.' };
  const say = k => `mark ${k + 1}, ${sec(s.marks[k].lag)} ${late(s.marks[k].lag)}`; return { ok: false, text: `Out of rhythm: ${L.map(say).join('; ')}.` };
}
/** Line under the slider. t: seconds removed; d: difference from the true position with that value. */
export const sliderText = (t, d) => { const part = (v, m, p, q) => Math.abs(m) < .5 ? 'none' : `${sgn(v, 2)}″, ${metres(m)} ${m < 0 ? q : p}`; return `Longitude error: ${part(d.lon, d.east, 'east', 'west')}. Latitude error: ${part(d.lat, d.north, 'north', 'south')}.`; };
export const placeText = p => { const n = p.name, at = n ? p.d < 8 && p.on !== 'building' ? null : `${metres(p.d)} from ${n}` : ''; return at === null ? `It falls on ${n}.` : p.on === 'building' ? `It falls on a building${at ? ', ' + at : ''}.` : p.on === 'water' ? `It falls in the water${at ? ', ' + at : ''}.` : p.on === 'green' ? `It falls on a green area${at ? ', ' + at : ''}.` : `It falls in the open, ${at}.`; };
export const csv = rows => rows.map(r => r.map(v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(',')).join('\r\n') + '\r\n';
export { nameOf, sec, late };
