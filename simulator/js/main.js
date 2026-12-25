// The application: state of the night, worksheet, and passage to the final report.
import { CFG, REPORT_URL } from './config.js';
import { D2R, mod } from './astro.js';
import { STARS } from '../data/stars.js';
import * as N from './night.js';
import { twoFix } from './solve.js';
import { analyse, circles, disagreement, fix, good, makeStar, precision } from './observe.js';
import { Eyepiece } from './eyepiece.js';
import { SkyView, makeClouds } from './skyview.js';
import { Chart, TOWNS } from './chart.js';
import { FinalMap, load as loadMap } from './mapview.js';
import { NOTES, REFS, render } from './reportview.js';
import { heading, pages, starHTML } from './fieldbook.js';
import { compass, day, helps, lat, lon, metres, plural, sgn, utc } from './format.js';
import { archive, equation, figures, observer, session } from './store.js';
import { say as sayBody } from './planets.js';
import { Chronograph } from './chrono.js';
import { OwnPlace } from './place.js';
import { NightLine, today } from './date.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 640px) and (orientation: portrait)');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };

// ---- state ---------------------------------------------------------------
export const app = { screen: 'home', night: null, clouds: null, stars: [], struck: [], booked: 0, draft: null, corr: 0, done: null, base: { ms: 0, p: 0 }, warp: null, av: [], hi: [], cond: {}, slew: false, where: 'milan', figs: figures.get(true) };
const ease = k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
export function now(stamp = performance.now()) {
  let w = 0; if (app.warp) { const k = (stamp - app.warp.p) / app.warp.ms; w = app.warp.add * (k >= 1 ? 1 : ease(Math.max(0, k))); if (k >= 1 && stamp <= performance.now()) { app.base.ms += app.warp.add; app.warp = null; w = 0; } }
  return app.base.ms + (stamp - app.base.p) + w;
}
const setClock = (ms, p = performance.now()) => { app.base = { ms, p }; app.warp = null; };
document.addEventListener('visibilitychange', () => { if (!app.night) return; if (document.hidden) app.pausedAt = now(); else if (app.pausedAt) { setClock(app.pausedAt); app.pausedAt = 0; } });
const over = () => app.night && now() >= app.night.end;
/** Daylight or twilight before the first dark moment of a night that was opened by day. */
const bright = () => !!app.night?.dusk && now() < app.night.dusk;
const save = () => app.night && app.screen !== 'home' && session.set({ code: app.night.code, name: app.night.name, stars: app.stars, struck: app.struck, ms: now(), corr: app.corr, done: !!app.done });
const say = (t, bad = false) => { for (const i of ['say', 'esay']) { $(i).textContent = t; $(i).classList.toggle('bad', bad); } };
function screen(s) { app.screen = s; document.body.dataset.screen = s; scrollTo(0, 0); }

// ---- views ---------------------------------------------------------------
const box = (e, m = 6) => { const r = e.getBoundingClientRect(), f = $('field').getBoundingClientRect(); return r.width ? [r.left - f.left - m, r.top - f.top - m, r.right - f.left + m, r.bottom - f.top + m] : [0, 0, 0, 0]; };
export const sky = new SkyView($('sky'), () => ({ night: app.night, clouds: app.clouds, ms: now(), av: app.av, hi: app.hi, free: app.screen === 'night' && !eye.open && !app.slew && !over(), seen: new Set(app.stars.map(s => s.i)), reserved: app.screen === 'night' ? [box($('th'))] : [], figs: app.figs, names: app.screen === 'night' && !eye.open }), { body: t => tell(sayBody(t)), pick: i => observe(i), hover: (i, tell) => hover(i, tell) });
const chart = new Chart($('chart'));
export const eye = new Eyepiece({ canvas: $('ec'), mark: $('mark'), up: $('up'), down: $('dn'), left: $('lf'), right: $('rt'), wv: $('wv'), wh: $('wh'), pips: $('pips'), chron: new Chronograph($('chron')), back: $('bk'), name: $('en'), info: $('et') }, { now, say, marked: m => { app.draft.marks = m; book(); }, done: (m, slow) => record(m, slow), back: t => { closeEye(); guide(); if (t) say(t); } });
export const map = new FinalMap($('map'), { note: t => { $('mnote').textContent = t; $('mnote').hidden = !t; }, place: p => app.report?.place(p), snap: () => snap(), settled: () => $('mapbox').classList.add('settled') });

// ---- night ---------------------------------------------------------------
function figButton() { $('b-fig').setAttribute('aria-pressed', app.figs && !app.night.cond.fog); }
function setNight(night) { app.night = night; figButton(); document.body.classList.toggle('fog', !!night.cond.fog); app.clouds = makeClouds(night); sky.prepare(night); setClock(night.start); app.stars = []; app.struck = []; app.booked = 0; app.done = null; app.slew = false; see(); }
function see() { const n = app.night, t = now(); app.av = over() || bright() ? [] : N.available(n.sky, t, n.cond, app.clouds && ((az, alt) => app.clouds.hidden(az, alt, t))); app.hi = N.highlighted(app.av); }
function begin(night, old) {
  closeEye(false); map.close(); setNight(night); app.corr = old ? old.corr : equation.get(null)?.on ? equation.get(null).value : 0;
  if (location.hash !== '#night=' + night.code) history.pushState(null, '', '#night=' + night.code);
  document.title = 'Field Astronomy Simulator'; screen('night'); tab('chart'); chart.reset(night.station == null); sheet(false); if (old) { app.stars = old.stars; app.struck = old.struck || []; setClock(old.ms); see(); }
  Object.assign(sky.view, { fov: 84 * D2R, alt: 34 * D2R }); const s = app.hi[0], sun = bright() && night.sky.sunAt(now()); if (s) sky.view.az = s.az; else if (sun) Object.assign(sky.view, { az: sun.az, alt: Math.max(26, Math.min(60, sun.alt / D2R)) * D2R }); $('tel').style.transform = 'rotate(-30deg)';
  refresh(); chart.frame(1); loadMap().catch(() => {}); if (old?.done) finish(false);
}
function observe(i) {
  if (app.screen !== 'night' || eye.open || app.slew) return; see(); const o = app.av.find(o => o.i === i); if (!o) { say(`${STARS[i][1]} is not visible now.`); return; }
  setClock(N.safeOpen(now())); app.slew = true; clearTimeout(app.growT); sheet(false); say(`Turning to ${STARS[i][1]}.`); $('tel').style.transform = `rotate(${-o.alt / D2R}deg)`; $('cmp').hidden = true;
  sky.turn(o.az, o.alt, 15 * D2R, 1100, () => { if (!app.slew || app.screen !== 'night') return; app.slew = false; $('eye').hidden = false; document.body.classList.add('eyeing'); const n = app.night; eye.start(n.sky, i, n.cond, app.clouds && (t => { const h = n.sky.at(i, t); return app.clouds.hidden(h.az, h.alt, t); })); app.draft = { i, az: o.az, t: now(), marks: [], rows: eye.slow ? 1 : CFG.marks }; tab('book'); book(); $('mark').focus({ preventScroll: true }); });
}
function closeEye(back = true) { eye.stop(); $('eye').hidden = true; document.body.classList.remove('eyeing'); app.slew = false; if (app.draft) { app.draft = null; if (app.night) book(); tab('chart'); } if (back) { sky.turn(sky.view.az, 36 * D2R, 84 * D2R, 900); $('sky').focus({ preventScroll: true }); } }
function record(marks, slow) {
  app.draft = null;
  const s = makeStar(app.night.sky, eye.i, marks, slow), k = app.stars.findIndex(q => q.i === s.i); if (k >= 0) { app.struck.push(app.stars[k]); app.stars[k] = s; } else app.stars.push(s);
  setClock(marks[marks.length - 1].t); app.warp = { p: performance.now(), ms: calm.matches ? 1 : 1700, add: CFG.stepS * 1000 }; closeEye();
  refresh(); save(); const g = () => { if (app.screen !== 'night') return; tab('chart'); chart.grow(k >= 0 ? k : app.stars.length - 1); }; // first the readings on the page, then the circle on the chart
  clearTimeout(app.growT); if (both.matches || calm.matches) g(); else app.growT = setTimeout(g, 1500);
  if (phone.matches) { sheet(true); clearTimeout(app.peekT); app.peekT = setTimeout(() => sheet(false), 5000); }
}
/** Observed star or removed star: everything that depends on the observations. */
function refresh() {
  const none = !app.stars.length ? '0' : ''; if ($('sheet').dataset.stars !== none) { $('sheet').dataset.stars = none; chart.dirty = true; }
  const n = app.night, S = app.stars; app.fix = fix(n.sky, S, app.corr); app.dis = disagreement(n.sky, S, app.corr); const C = circles(n.sky, S, app.corr, app.fix).map((o, k) => ({ ...o, name: STARS[S[k].i][1], bad: !!app.dis[k]?.bad })), ok = good(app.fix);
  chart.set({ circles: C, pair: S.length === 2 ? twoFix(...C) : null, fix: ok ? app.fix : null, names: !n.assigned }); book(); guide();
}
function guide() {
  const n = app.stars.length, ok = good(app.fix), two = app.stars.length === 2 && chart.d.pair?.length, lit = bright(); $('cmp').textContent = lit ? 'Go to nightfall' : over() && !ok ? 'New night' : 'Compare with the true position'; $('cmp').hidden = !(ok || over() || lit);
  $('hint').hidden = ok || over() || lit; $('hint').textContent = n < 3 ? `Observe ${n ? plural(3 - n, 'more star') : 'three stars'} to obtain a position.` : 'Observe one more star.';
  if (ok) { const p = precision(app.fix); $('left').replaceChildren(el('b', { textContent: `${lat(app.fix.lat, 1)}, ${lon(app.fix.lon, 1)}` }), el('span', { textContent: `Precision: ± ${metres(p.n)} north, ± ${metres(p.e)} east` })); } else $('left').textContent = chart.free ? (!n ? 'Station A can be anywhere on the Earth.' : n === 1 ? 'Station A is on this circle.' : two ? 'Station A is where the circles cross.' : '') : !n ? `${TOWNS.length} towns: Station A is near one of them.` : chart.left ? `${chart.left} of ${TOWNS.length} towns still possible.` : 'No town fits all the circles.';
  $('sum').textContent = !n ? 'Worksheet: no star yet' : `${plural(n, 'star')} · ${ok ? '± ' + metres(precision(app.fix).p) : chart.free ? (n === 1 ? 'on this circle' : two ? 'two places possible' : 'no position yet') : plural(chart.left, 'town') + ' possible'}`;
  say(lit ? 'Too bright to observe the stars.' : over() ? 'Dawn is near: no more stars tonight.' : !n ? 'Choose a star.' : n === 1 ? 'You stand on this circle. Choose another star.' : n === 2 ? (two ? 'Two places fit both circles. A third star decides.' : 'These circles do not cross. Choose another star.') : ok ? 'You have a position. More stars all around improve it.' : app.fix?.weak === 'ambiguous' ? 'Two positions still fit. Choose a star in another direction.' : 'The circles cross too flatly. Choose a star in another direction.'); peek();
}
let told = false, tellT = 0;
/** A line that gives way to the instructions after a few seconds. */
function tell(t) { say(t); told = true; clearTimeout(tellT); tellT = setTimeout(() => { if (told && app.screen === 'night' && !eye.open && !app.slew) { told = false; guide(); } }, 3500); }
function hover(i, tell) { // on touch and with the keyboard the direction is also written in the instruction line
  if (i === null) { if (told) { told = false; guide(); } return; } if (!tell) return; const o = app.av.find(o => o.i === i); if (!o) return;
  told = true; say(`${STARS[i][1]}, ${compass(o.az)}: ${helps(o.az)}. ${sky.focus !== null ? 'Enter' : 'Tap again'} to observe.`);
}

// ---- worksheet: chart and field book ----------------------------------------
const both = matchMedia('(min-width: 641px) and (max-width: 960px) and (orientation: portrait)');
function tab(t) { $('sheet').dataset.tab = t; $('t-chart').setAttribute('aria-selected', t === 'chart'); $('t-book').setAttribute('aria-selected', t === 'book'); chart.dirty = true; if (t === 'book') $('book').scrollTop = $('book').scrollHeight; }
$('t-chart').onclick = () => { clearTimeout(app.growT); tab('chart'); }; $('t-book').onclick = () => { clearTimeout(app.growT); tab('book'); };

// ---- field book ----------------------------------------------------------
function book() {
  const S = app.stars, n = app.night, B = $('book'), k0 = document.activeElement?.dataset?.k, many = S.length + app.struck.length; B.innerHTML = heading(n, 'A', observer.get(''));
  $('obs').onchange = e => observer.set(e.target.value.trim());
  $('nb').textContent = S.length || ''; if (!many && !app.draft) B.append(el('p', { className: 'fine', textContent: 'Every reading is written here. A wrong star is struck out, never erased.' }));
  for (const { s, k } of pages(S, app.struck)) {
    const name = STARS[s.i][1], b = (t, a, f) => { const e = el('button', { type: 'button', textContent: t, ariaLabel: `${t} ${name}`, onclick: f }); e.dataset.k = a + k; return e; };
    B.insertAdjacentHTML('beforeend', starHTML(n.sky, s, { out: k < 0, bad: !!app.dis[k]?.bad }));
    if (k >= 0) B.lastElementChild.querySelector('.ftop').append(el('div', { className: 'acts' }, b('Repeat', 'r', () => observe(s.i)), b('Strike out', 'd', () => { if (eye.open || app.slew) return; app.struck.push(...S.splice(k, 1)); chart.grown = null; refresh(); chart.frame(); save(); ($('book').querySelector('button') || $('sky')).focus({ preventScroll: true }); })));
  }
  if (app.draft) { B.insertAdjacentHTML('beforeend', starHTML(n.sky, app.draft, { rows: app.draft.rows })); B.scrollTop = B.scrollHeight; return; }
  const w = app.dis.findIndex(o => o?.bad); if (w >= 0) B.append(el('p', { className: 'warn', textContent: `${STARS[S[w].i][1]} disagrees with the other stars by about ${Math.abs(app.dis[w].v).toFixed(0)}″. Repeat it or strike it out.` }));
  drawPe(B); if (k0) B.querySelector(`[data-k="${k0}"]`)?.focus({ preventScroll: true }); if (many !== app.booked) { app.booked = many; B.scrollTop = many ? B.scrollHeight : 0; }
}
function drawPe(B) { // the personal equation never comes from the night in progress, and acts only when switched on
  const q = equation.get(null); if (!q) return; const c = el('input', { type: 'checkbox', checked: app.corr !== 0, onchange: () => { app.corr = c.checked ? q.value : 0; equation.set({ ...q, on: c.checked }); refresh(); save(); } });
  B.append(el('label', { className: 'chk' }, c, `Remove my timing habit (${sgn(q.value, 2)} s)`));
}

// ---- worksheet as a panel on the phone -------------------------------------
const openH = () => Math.round(Math.min(innerHeight - $('bar').offsetHeight - $('grip').offsetHeight - $('act').offsetHeight, 640));
function sheet(open) { const s = $('sheet'); clearTimeout(app.peekT); s.classList.toggle('open', open); s.style.setProperty('--open', open ? openH() + 'px' : '0px'); $('grip').setAttribute('aria-expanded', open); if (open) chart.dirty = true; }
function peek() { if (phone.matches) requestAnimationFrame(() => document.body.style.setProperty('--peek', $('grip').offsetHeight + ($('act').offsetHeight || 0) + 'px')); }
{ const g = $('grip'); let d = null;
  g.addEventListener('pointerdown', e => { g.setPointerCapture(e.pointerId); clearTimeout(app.peekT); d = { y: e.clientY, h: $('sheet').classList.contains('open') ? openH() : 0, far: 0 }; });
  g.addEventListener('pointermove', e => { if (!d) return; const m = d.y - e.clientY; d.far = Math.max(d.far, Math.abs(m)); if (d.far < 6) return; $('sheet').classList.add('drag'); d.now = Math.max(0, Math.min(openH(), d.h + m)); $('sheet').style.setProperty('--open', d.now + 'px'); });
  const end = () => { if (!d) return; $('sheet').classList.remove('drag'); if (d.far >= 6) { sheet(d.h ? d.now > openH() * .75 : d.now > openH() * .22); d.skip = true; } const s = d.skip; d = null; g.dataset.skip = s ? '1' : ''; };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end); g.addEventListener('click', () => { if (g.dataset.skip) { g.dataset.skip = ''; return; } sheet(!$('sheet').classList.contains('open')); }); }

$('stage').addEventListener('pointerdown', () => { if (phone.matches && $('sheet').classList.contains('open')) sheet(false); });

// ---- final report ----------------------------------------------------------
const mapData = (corr, got) => ({ got, truth: { lat: app.night.sky.lat, lon: app.night.sky.lon }, prec: precision(got), circles: circles(app.night.sky, app.stars, corr, got).map((o, k) => ({ ...o, name: STARS[app.stars[k].i][1], bad: !!app.dis[k]?.bad })), delayE: app.done.parts.delay?.e || 0 });
function finish(store) {
  const n = app.night, a = analyse(n.sky, app.stars, app.corr); if (!a) return; closeEye(false); app.done = a; const v = chart.v || { x: 12, y: 18, k: 1.2 }, name = N.stationName(n);
  if (store) { archive.set([...archive.get([]), { name, code: n.code, night: n.begin, east: a.total.east, north: a.total.north, dist: a.total.dist, stars: a.nStars }].slice(-60)); }
  screen('final'); document.title = `Survey report, ${name}`; $('mapbox').classList.remove('settled'); $('mnote').hidden = true; app.pic = null; map.found = null;
  const hist = archive.get([]); app.report = render($('report'), { night: n, name, stars: app.stars, struck: app.struck, a, corr: app.corr, history: hist.length ? hist : [{ name, ...a.total }] }, {
    slide: (t, g) => map.update(t === app.corr ? map.d0 : mapData(t, g)), use: t => equation.set({ value: Math.round(t * 100) / 100, on: true }), observer: t => observer.set(t), writer: observer.get(''), print, printBook, again: () => home() });
  const pm = el('figure', { id: 'print-map' }, el('img', { alt: 'Map of the measured and true positions' }), new Date(n.begin).getUTCFullYear() !== new Date().getUTCFullYear() ? el('figcaption', { className: 'fine', textContent: 'Map: OpenStreetMap, present day.' }) : null); $('report').querySelector('.out').after(pm); $('report').scrollTop = 0; $('report').querySelector('h1').tabIndex = -1; $('report').querySelector('h1').focus({ preventScroll: true });
  save(); map.open(mapData(app.corr, a.got), { lon: v.x, lat: Math.atan(Math.sinh(v.y * D2R)) / D2R, zoom: Math.max(1, Math.log2(360 * v.k / 512)) });
}
function snap() { clearTimeout(app.snapT); app.snapT = setTimeout(() => { if (app.screen !== 'final' || map.d !== map.d0) return; const u = map.picture(), i = document.querySelector('#print-map img'); if (u && i) { i.src = u; app.pic = u; } }, 120); }
async function print() {
  if (map.map) { map.arrive(); map.update(map.d0); map.map.jumpTo(map.target()); app.pic = null; map.map.triggerRepaint(); for (let k = 0; k < 40 && !app.pic; k++) await new Promise(r => setTimeout(r, 100)); if (app.pic) await document.querySelector('#print-map img').decode().catch(() => {}); app.report && document.getElementById('tau').oninput(); }
  document.querySelector('#print-map').hidden = !app.pic; window.print();
}
function printBook() { // the field book alone, on its own pages
  const t = document.title; document.title = `Field book, ${N.stationName(app.night)}, ${day(app.night.begin)}`; document.body.classList.add('only-book');
  addEventListener('afterprint', () => { document.body.classList.remove('only-book'); document.title = t; }, { once: true }); window.print();
}
addEventListener('beforeprint', () => { document.querySelectorAll('#report details').forEach(d => { d.open = true; }); const f = document.querySelector('#print-map'); if (f) f.hidden = !app.pic; });

// ---- first page ------------------------------------------------------------
function home() { closeEye(false); map.close(); app.done = null; if (location.hash) history.pushState(null, '', location.pathname + location.search); document.title = 'Field Astronomy Simulator'; app.stars = []; screen('home'); fresh(); $('tel').style.transform = 'rotate(-38deg)'; }
/** Night for the choice on the first page. A place that is not complete leaves the sky of Milan behind the sheet and the button off. */
const fresh = () => { const n = nights.night(app.where, app.own, app.cond); $('go').disabled = !n; setNight(n || N.tonightNight({ station: 0 }, today(), app.cond) || N.randomNight({ station: 0 }, app.cond)); app.wasOver = undefined; sky.view.fov = 84 * D2R; sky.view.alt = 34 * D2R; };
function chips() {
  const F = $('cond'), L = [[null, 'Clear sky'], ['cloud', 'Clouds'], ['fog', 'Fog'], ['wind', 'Wind']], any = () => N.COND.some(k => app.cond[k]); F.querySelectorAll('button').forEach(b => b.remove());
  for (const [k, t] of L) { const b = el('button', { type: 'button', textContent: t, onclick: () => { app.cond = k ? { ...app.cond, [k]: !app.cond[k] } : {}; fresh(); F.querySelectorAll('button').forEach((q, i) => q.setAttribute('aria-pressed', L[i][0] ? !!app.cond[L[i][0]] : !any())); } }); b.setAttribute('aria-pressed', k ? !!app.cond[k] : !any()); F.append(b); }
}
const nights = new NightLine(() => fresh()), place = new OwnPlace(p => { app.own = p; if (app.where === 'own' && app.screen === 'home') fresh(); });
/** milan, unknown or own: the last one opens its page inside the same sheet. */
function where(w) {
  app.where = w; for (const b of document.querySelectorAll('#where button')) b.setAttribute('aria-pressed', b.dataset.w === w); const own = w === 'own'; $('own').hidden = !own; $('where').hidden = own; $('card').classList.toggle('owning', own); if (own) place.open(); else fresh();
}
for (const b of document.querySelectorAll('#where button')) b.onclick = () => { where(b.dataset.w); if (b.dataset.w === 'own') { $('card').scrollTop = 0; (matchMedia('(hover: hover)').matches ? $('own-q') : $('own-t')).focus({ preventScroll: true }); } };
$('own-back').onclick = () => { where('milan'); $('where').querySelector('[data-w=own]').focus({ preventScroll: true }); };
$('go').onclick = () => { if (nights.kind === 'tonight') fresh(); if ($('go').disabled) return; begin(app.night); // the page may have stayed open since yesterday
  $('sky').focus({ preventScroll: true }); };
$('cmp').onclick = () => bright() ? nightfall() : good(app.fix) ? finish(true) : home();
/** The sky turns to the first moment with stars enough. */
function nightfall() { const add = app.night.begin - now(); $('cmp').hidden = true; say('The night is coming.'); app.warp = { p: performance.now(), ms: calm.matches ? 1 : 3200, add }; $('sky').focus({ preventScroll: true }); }
$('b-home').onclick = () => { save(); home(); };
$('b-link').onclick = async () => { let t = 'Link copied: it opens the same station and night.'; try { await navigator.clipboard.writeText(location.href); } catch { t = 'The link could not be copied. Copy the address of this page: it opens the same night.'; } tell(t); };
$('b-fig').onclick = () => { // in the fog the button stays off and says why
  const say = t => { if (!eye.open && !app.slew) tell(t); }; if (app.night.cond.fog) { say('No constellations in the fog: choose a clear sky.'); return; }
  app.figs = !app.figs; figures.set(app.figs); figButton(); if (app.figs && bright()) say('Too bright for the constellations: wait for the night.'); };
for (const b of document.querySelectorAll('[data-dlg]')) b.onclick = () => { about(); $('dlg').showModal(); $('dlg').scrollTop = 0; };
$('dlg-b').innerHTML = `<p id="about" hidden><a href="../">About this project</a></p><ol><li><b>Choose a star.</b> Every quarter of the horizon shows the names of its three brightest stars. You can also choose any other bright star.</li><li><b>Mark three crossings.</b> The eyepiece opens and the star moves towards the red line. Press Mark, or the space bar, when it is on the line. Any point of the line will do: the vertical circle has the same reading all along it. After each mark the telescope moves ahead of the star. A star that is almost still needs only one mark: turn the telescope until the red line is on it.</li><li><b>Look at the circle.</b> The height of the star at that instant puts you on a circle on the Earth. Two circles usually cross in two places. A third star, in another direction, decides.</li><li><b>Compare.</b> The map shows your position and the true one, and the report explains the error.</li></ol><p><b>The vertical circle</b> counts from the zenith, the point above your head: the height of the star is 90° minus the reading.</p><p><b>Keyboard:</b> arrows and Enter to choose a star, space bar to mark, arrows to turn the telescope.</p><p hidden>Something wrong, or an idea? <a data-rep target="_blank" rel="noopener">Report a problem</a> (opens a Google Form).</p><h3>Notes</h3>${NOTES}<h3>References and sources</h3>${REFS}`;
if (REPORT_URL) for (const a of document.querySelectorAll('[data-rep]')) { a.href = REPORT_URL; a.closest('p').hidden = false; }
/** The link to the home page of the project appears only where that page exists: the application also runs alone. */
async function about() { const u = new URL('../', location.href); if ($('about').dataset.tried || !/^http/.test(u.protocol) || u.pathname === new URL('./', location.href).pathname) return; $('about').dataset.tried = '1'; try { const r = await fetch(u); $('about').hidden = !(r.ok && (await r.text()).includes('name="field-astronomy-home"')); } catch { /* alone */ } }
$('skip').onclick = () => map.arrive(); $('mi').onclick = () => map.zoom(1); $('mo').onclick = () => map.zoom(-1); $('mf').onclick = () => map.fit();
for (const b of document.querySelectorAll('[data-l]')) b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); map.toggle(b.dataset.l, on); };
let rsz = 0; addEventListener('resize', () => { peek(); chart.dirty = true; clearTimeout(rsz); rsz = setTimeout(() => { if (app.screen === 'final') app.report?.draw(); }, 200); });

function fromUrl() {
  if (location.hash === '#start') { const n = N.tonightNight({ station: 0 }, today()) || N.randomNight({ station: 0 }); history.replaceState(null, '', '#night=' + n.code); begin(n); return; } // Milan, tonight, clear sky: the link of the home page of the project
  const m = /^#night=([\w-]+)$/.exec(location.hash); if (!m) { if (app.screen !== 'home' || !app.night) home(); return; } if (app.screen !== 'home' && app.night?.code === m[1]) return;
  const d = N.decode(m[1]); if (!d) { history.replaceState(null, '', location.pathname + location.search); home(); return; } const s = session.get(null); begin(N.makeNight({ ...d, name: s?.code === m[1] ? s.name : undefined }), s?.code === m[1] && Array.isArray(s.stars) ? s : null);
}
addEventListener('popstate', fromUrl); addEventListener('hashchange', fromUrl); addEventListener('pagehide', save);

let l0 = 0, l1 = 0;
function loop(p) {
  requestAnimationFrame(loop); if (!app.night || app.screen === 'final') return; const covered = eye.open && phone.matches; if (!covered && p - l0 > (sky.fly || app.warp ? 12 : 30)) { l0 = p; if (app.screen === 'home' && !calm.matches) sky.view.az = mod(sky.view.az + .0005, 2 * Math.PI); sky.draw(p); }
  if (app.screen !== 'night') return; if (!covered) chart.draw(p);
  if (p - l1 > 400) { l1 = p; const was = bright() ? 2 : +over(); if (!eye.open) see(); const t = `Station A, ${day(now())}, ${utc(now(), 0).slice(0, 5)} UTC`; if ($('clock').textContent !== t) $('clock').textContent = t; if (was !== app.wasOver) { const came = app.wasOver; app.wasOver = was; if (!eye.open && !app.slew) { const s = came === 2 && app.hi[0]; if (s && !sky.fly) sky.turn(s.az, 34 * D2R, 84 * D2R, 900); guide(); } } }
}
$('first').append($('steps').cloneNode(true)); $('first').firstChild.removeAttribute('id'); chips(); fromUrl(); requestAnimationFrame(loop); document.body.dataset.ready = '1'; document.fonts?.ready.then(() => { chart.dirty = true; });
export { refresh, chart, place };
