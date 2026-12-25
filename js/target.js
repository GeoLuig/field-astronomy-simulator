// How close can you get? A hundred simulated nights around the true position.
import { about, nights, simulate, summary } from './model.js';
const $ = id => document.getElementById(id), HALF = 222; // m from the centre to the edge
export const state = {};
export function mount() {
  const c = $('t-c'), read = () => ({ stars: +$('t-n').value, scatter: +$('t-s').value, delay: +$('t-d').value, remove: $('t-r').checked });
  function draw() {
    const W = c.clientWidth, dp = Math.min(2, devicePixelRatio || 1); if (!W) return; c.width = c.height = Math.round(W * dp); const x = c.getContext('2d'), k = W / 2 / HALF, m = W / 2; x.scale(dp, dp); x.fillStyle = '#f3eedf'; x.fillRect(0, 0, W, W);
    x.font = '14px Figtree, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
    for (const r of [200, 150, 100, 50]) { x.fillStyle = r % 100 ? '#e7dfc8' : '#efe8d5'; x.strokeStyle = '#26343a40'; x.lineWidth = 1; x.beginPath(); x.arc(m, m, r * k, 0, 7); x.fill(); x.stroke(); }
    x.strokeStyle = '#26343a33'; x.beginPath(); x.moveTo(m, 0); x.lineTo(m, W); x.moveTo(0, m); x.lineTo(W, m); x.stroke();
    x.fillStyle = '#4d5c61'; for (const r of W < 460 ? [50, 100, 150] : [50, 100, 150, 200]) { const t = r + ' m', w = x.measureText(t).width + 8; x.fillStyle = r % 100 ? '#e7dfc8' : '#efe8d5'; x.fillRect(m - w / 2, m + r * k - 19, w, 17); x.fillStyle = '#4d5c61'; x.fillText(t, m, m + r * k - 10); }
    x.font = '600 16px Literata, Georgia, serif'; x.fillStyle = '#26343a'; for (const [t, a, b] of [['N', m, 13], ['S', m, W - 13], ['W', 13, m - 13], ['E', W - 13, m - 13]]) x.fillText(t, a, b);
    const L = state.L; x.fillStyle = '#0f3d46a6'; for (const o of L) { x.beginPath(); x.arc(m + o.east * k, m - o.north * k, W < 420 ? 3.2 : 4.2, 0, 7); x.fill(); }
    x.strokeStyle = '#1c7a55'; x.lineWidth = 3; x.beginPath(); x.moveTo(m - 9, m); x.lineTo(m + 9, m); x.moveTo(m, m - 9); x.lineTo(m, m + 9); x.stroke();
    const s = state.sum, X = m + s.east * k, Y = m - s.north * k; x.strokeStyle = '#fffdf7'; x.lineWidth = 6; const cross = () => { x.beginPath(); x.moveTo(X - 7, Y - 7); x.lineTo(X + 7, Y + 7); x.moveTo(X + 7, Y - 7); x.lineTo(X - 7, Y + 7); x.stroke(); }; cross(); x.strokeStyle = '#c8372d'; x.lineWidth = 3; cross();
  }
  function run() {
    const o = read(), d = o.delay, L = simulate(o), s = summary(L); Object.assign(state, { o, L, sum: s });
    $('t-no').textContent = o.stars; $('t-so').textContent = `± ${o.scatter.toFixed(2)} s`; const t = Math.abs(d) < .005 ? 'on time, on average' : `${Math.abs(d).toFixed(2)} s ${d > 0 ? 'late' : 'early'}, on average`; $('t-do').textContent = t; $('t-d').setAttribute('aria-valuetext', t); $('t-s').setAttribute('aria-valuetext', `${o.scatter.toFixed(2)} seconds`);
    const off = Math.hypot(s.east, s.north), out = L.filter(q => Math.max(Math.abs(q.east), Math.abs(q.north)) > HALF).length; draw();
    $('t-out').innerHTML = `<b>Typical error: about ${about(s.typical)} m.</b> Half of these ${s.n} nights are closer than that. ${off < 10 ? 'The centre of the cloud is on the true position.' : `The centre of the cloud is ${about(off)} m ${s.east < 0 ? 'west' : 'east'} of the true position.`}${out ? ` ${out} ${out > 1 ? 'nights fall' : 'night falls'} outside the target.` : ''}`;
  }
  let busy = 0; const ask = () => { busy ||= requestAnimationFrame(() => { busy = 0; run(); }); }; for (const i of ['t-n', 't-s', 't-d', 't-r']) $(i).oninput = ask;
  nights(4); run(); new ResizeObserver(draw).observe(c); document.fonts?.ready.then(draw); $('target').dataset.up = '1';
}
