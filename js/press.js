// Three ways to press: a surprise, a rhythm, a star. Instants: the frame that was shown (requestAnimationFrame) and the stamp of the event.
import { HERE } from './model.js';
import { stats } from '../simulator/js/observe.js';
import { M_PER_AS } from '../simulator/js/config.js';

export const NEED = 8, WINDOW = .6, LATE = 1, TURN = 15.04107; // presses for each trial; s from the true instant; arcseconds of rotation of the Earth in a second
/** Metres to the east in Milan for presses late by t seconds. */
export const eastOf = t => -t * TURN * M_PER_AS * Math.cos(HERE.lat);
export const effect = t => { const m = Math.round(Math.abs(eastOf(t))); return m ? `${m}\u00a0m\u00a0${t > 0 ? 'west' : 'east'}` : 'no shift'; };
const sg = v => `${Math.abs(v) < .005 ? '' : v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)} s`;
const TESTS = { surprise: ['Surprise', 'Press when the light appears.'], rhythm: ['Rhythm', 'Press together with the beats of the second hand.'], star: ['Star', 'Press when the star is on the red line, at any point of it.'] };
export const lab = { kind: 'surprise', run: false, list: {}, away: {}, next: null }; // next: true instant of the event to press, when it is known (ms)

export function mount() {
  const $ = id => document.getElementById(id), stage = $('p-stage'), c = $('p-c'), say = t => { $('p-say').textContent = t; }; let ev = null, raf = 0, got = [], away = 0, flash = -1e9, wait = [];
  const dark = x => { const W = c.clientWidth, H = c.clientHeight, dp = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(W * dp) || c.height !== Math.round(H * dp)) { c.width = Math.round(W * dp); c.height = Math.round(H * dp); } x.setTransform(dp, 0, 0, dp, 0, 0); const g = x.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * .7); g.addColorStop(0, '#0e2f39'); g.addColorStop(1, '#06151b'); x.fillStyle = g; x.fillRect(0, 0, W, H); return [W, H]; };
  const glow = (x, X, Y, r) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#f4fbff'); g.addColorStop(.5, '#cfe6ee66'); g.addColorStop(1, '#cfe6ee00'); x.fillStyle = g; x.fillRect(X - r, Y - r, 2 * r, 2 * r); };
  const now = () => performance.now();
  // ---- the three trials: each has a drawing for the frame p and a way to weigh a press at t
  const make = {
    surprise() { let at = now() + 1500 + 2500 * Math.random(), seen = null; const again = () => { at = now() + 1500 + 2500 * Math.random(); seen = null; lab.next = null; };
      return { draw(x, W, H, p) { if (seen === null && p >= at) seen = lab.next = p; if (seen !== null) glow(x, W / 2, H / 2, 34); }, press(t) { if (seen === null || t < seen) { again(); return drop('Too soon: the light was not there yet.'); } const d = (t - seen) / 1000; again(); d > LATE ? drop('Too late: that press does not count.') : keep(d); } }; },
    rhythm() { const t0 = now() + 1200, seen = new Map(), used = new Set(); let beat = -1;
      return { draw(x, W, H, p) { const k = Math.floor((p - t0) / 1000); if (k >= 0 && k !== beat) { beat = k; seen.set(k, p); wait = wait.filter(q => q.k !== k || (weigh(q), false)); } lab.next = t0 + 1000 * (Math.max(k, -1) + 1); dial(x, W, H, Math.max(0, beat), k >= 0 ? p - seen.get(beat) : 1e3); },
        press(t) { const k = Math.max(0, Math.round((t - t0) / 1000)); if (used.has(k)) return drop('Two presses on the same beat: the second does not count.'); used.add(k); const q = { t, k }; seen.has(k) ? weigh(q) : wait.push(q); } };
      function weigh(q) { const d = (q.t - seen.get(q.k)) / 1000; Math.abs(d) > WINDOW ? drop('Too far from the beat: that press does not count.') : keep(d); } },
    star() { let s = null; const pass = () => { const H = c.clientHeight, v = 42 + 58 * Math.random(), up = Math.random() < .5 ? 1 : -1, lead = Math.min(1700 + 1300 * Math.random(), (H / 2 - 14) / v * 1000); s = { v, up, slope: (Math.random() - .5) * .5, x: (Math.random() - .5) * 60, at: now() + lead + 250, hit: false }; lab.next = s.at; }; pass(); // the star is on the line at the instant s.at
      return { draw(x, W, H, p) { const d = (p - s.at) / 1000, y = d * s.v; if (Math.abs(y) < H / 2 + 20) glow(x, W / 2 + s.x + y * s.slope, H / 2 - s.up * y, 17); x.fillStyle = '#e8efe988'; x.fillRect(W / 2 - .5, 0, 1, H); x.fillStyle = '#ff6f61'; x.fillRect(0, H / 2 - .75, W, 1.5); if (d > (s.hit ? .9 : 1.6)) pass(); },
        press(t) { if (s.hit) return; const d = (t - s.at) / 1000; s.hit = true; if (d < -WINDOW) { s.hit = false; pass(); } Math.abs(d) > WINDOW ? drop('Too far from the line: that press does not count.') : keep(d); } }; },
  };
  const dial = (x, W, H, k, since) => { const r = Math.min(W, H) * .38, X = W / 2, Y = H / 2; x.fillStyle = '#8fa39a'; x.beginPath(); x.arc(X, Y, r + 9, 0, 7); x.fill(); x.fillStyle = since < 110 ? '#fffdf7' : '#f3eedf'; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.strokeStyle = '#26343a'; for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, l = i % 5 ? .94 : .87; x.lineWidth = i % 5 ? 1 : 2; x.beginPath(); x.moveTo(X + r * .98 * Math.sin(a), Y - r * .98 * Math.cos(a)); x.lineTo(X + r * l * Math.sin(a), Y - r * l * Math.cos(a)); x.stroke(); } const a = k * Math.PI / 30; x.strokeStyle = '#c8372d'; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(X - r * .16 * Math.sin(a), Y + r * .16 * Math.cos(a)); x.lineTo(X + r * .84 * Math.sin(a), Y - r * .84 * Math.cos(a)); x.stroke(); x.fillStyle = '#c8372d'; x.beginPath(); x.arc(X, Y, 5, 0, 7); x.fill(); };
  const keep = d => { got.push(d); flash = now(); if (got.length >= NEED) finish(); else say(`${got.length} of ${NEED}.`); }, drop = t => { away++; say(`${t} ${got.length} of ${NEED}.`); };
  const still = () => { const x = c.getContext('2d'), [W, H] = dark(x); if (lab.kind === 'surprise') glow(x, W / 2, H / 2 - 24, 30); else if (lab.kind === 'rhythm') dial(x, W, H, 0, 1e3); else { x.fillStyle = '#e8efe988'; x.fillRect(W / 2 - .5, 0, 1, H); x.fillStyle = '#ff6f61'; x.fillRect(0, H / 2 - .75, W, 1.5); glow(x, W / 2 - 34, H / 2 - 62, 17); } };
  const loop = p => { if (!lab.run) return; const x = c.getContext('2d'), [W, H] = dark(x); ev.draw(x, W, H, p); if (!lab.run) return; for (let i = 0; i < NEED; i++) { x.fillStyle = i < got.length ? '#ff6f61' : '#a8c4cb44'; x.beginPath(); x.arc(18 + 15 * i, H - 16, 4, 0, 7); x.fill(); } if (p - flash < 160) { x.strokeStyle = '#ffffff99'; x.lineWidth = 4; x.strokeRect(2, 2, W - 4, H - 4); } raf = requestAnimationFrame(loop); };
  const start = () => { got = []; away = 0; wait = []; lab.run = true; lab.next = null; ev = make[lab.kind](); stage.classList.add('run'); label(); say(`${TESTS[lab.kind][1]} Click, tap or space bar, ${NEED} times.`); raf = requestAnimationFrame(loop); };
  const stop = () => { lab.run = false; lab.next = null; cancelAnimationFrame(raf); stage.classList.remove('run'); label(); still(); };
  const finish = () => { lab.list[lab.kind] = got; lab.away[lab.kind] = away; stop(); $('p-go').textContent = 'Again'; plot(); const left = Object.keys(TESTS).filter(k => !lab.list[k]); say(left.length ? `Done. ${left.map(k => TESTS[k][0]).join(' and ')} still to try, if you like.` : 'Done: compare the three lines.'); };
  const label = () => stage.setAttribute('aria-label', lab.run ? `${TESTS[lab.kind][0]}: press` : `Start the trial: ${TESTS[lab.kind][0]}`);
  const choose = k => { stop(); lab.kind = k; for (const b of document.querySelectorAll('#press .tabs button')) b.setAttribute('aria-pressed', b.dataset.t === k); $('p-go').textContent = lab.list[k] ? 'Again' : 'Start'; label(); still(); say(TESTS[k][1]); };
  for (const b of document.querySelectorAll('#press .tabs button')) b.onclick = () => choose(b.dataset.t);
  let begun = 0; stage.addEventListener('pointerdown', e => { if (e.button || !lab.run) return; ev.press(e.timeStamp); });
  stage.addEventListener('click', () => { if (!lab.run && now() - begun > 700 && now() - flash > 700) { begun = now(); start(); } });
  stage.addEventListener('keydown', e => { if (e.key !== ' ' && e.key !== 'Enter' || e.repeat) { if (e.key === ' ') e.preventDefault(); return; } e.preventDefault(); if (lab.run) ev.press(e.timeStamp); else if (now() - flash > 700) start(); });
  stage.addEventListener('blur', () => { if (lab.run) { stop(); say('Stopped. Start again when you like.'); } }); document.addEventListener('visibilitychange', () => { if (document.hidden && lab.run) { stop(); say('Stopped. Start again when you like.'); } });
  /** Three lines on the same axis of time: every press, the mean and the scatter. */
  function plot() {
    const all = Object.values(lab.list).flat(), m = Math.max(.6, Math.ceil(Math.max(0, ...all.map(Math.abs)) * 5) / 5), W = Math.max(300, $('p-plot').clientWidth), X = v => W / 2 + v / m * (W / 2 - 14), row = 76, st = m > 1.2 ? .5 : m > .8 ? .4 : .2; let s = '';
    for (let v = -Math.floor(m / st + 1e-6) * st; v <= m + 1e-6; v += st) s += `<path d="M${X(v)} 26V${26 + 3 * row}" stroke="${Math.abs(v) < 1e-6 ? '#f1f5f4' : '#a8c4cb33'}" stroke-width="${Math.abs(v) < 1e-6 ? 1.6 : 1}"/><text x="${X(v)}" y="${46 + 3 * row}" text-anchor="middle">${Math.abs(v) < 1e-6 ? '0' : (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1)}</text>`;
    s += `<text x="0" y="14">early</text><text x="${W}" y="14" text-anchor="end">late, seconds</text>`;
    Object.entries(TESTS).forEach(([k, [name]], i) => { const y = 26 + row * i + 52, L = lab.list[k], q = L && stats(L); s += `<text class="n" x="0" y="${y - 28}">${name}</text>`; if (!q) { s += `<text x="${W}" y="${y - 28}" text-anchor="end">not tried yet</text>`; return; }
      s += `<text x="${W}" y="${y - 28}" text-anchor="end">mean ${sg(q.mean)}, scatter ± ${q.sd.toFixed(2)} s${lab.away[k] ? `, ${lab.away[k]} discarded` : ''}</text><path d="M${X(q.mean - q.sd)} ${y}H${X(q.mean + q.sd)}" stroke="#a8e6f055" stroke-width="16"/>${L.map(v => `<circle cx="${X(v)}" cy="${y}" r="4.6" fill="#a8e6f0" fill-opacity=".8"/>`).join('')}<path d="M${X(q.mean)} ${y - 13}v26" stroke="#ff6f61" stroke-width="3"/>`; });
    $('p-plot').innerHTML = `<svg viewBox="0 0 ${W} ${50 + 3 * row}" role="img" aria-label="${Object.entries(TESTS).map(([k, [n]]) => lab.list[k] ? `${n}: mean ${sg(stats(lab.list[k]).mean)}` : `${n}: not tried`).join('; ')}">${s}</svg>`;
    const a = lab.list.star, b = lab.list.rhythm; if (a && b) { const d = lab.diff = stats(a).mean - stats(b).mean; $('p-dif').innerHTML = `<b>Star minus Rhythm: ${sg(d)}.</b> ${Math.abs(d) < .005 ? 'The longitude in Milan does not move' : `In Milan this moves the longitude: ${effect(d)}`}.`; } else $('p-dif').textContent = 'Star minus Rhythm: try both, and here is what the difference does to a longitude in Milan.';
  }
  new ResizeObserver(() => { plot(); if (!lab.run) still(); }).observe($('p-plot')); choose('surprise'); $('press').dataset.up = '1'; document.fonts?.ready.then(plot);
}
