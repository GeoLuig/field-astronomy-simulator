// One star, one circle: the flat chart of the simulator, with the height of the star in the hand of the visitor.
import { Chart } from '../simulator/js/chart.js';
import { D2R, ll } from '../simulator/js/astro.js';
import { CFG } from '../simulator/js/config.js';
import { THREE, HERE, circle, crossing, measured, meet } from './model.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)'), my = l => Math.asinh(Math.tan(l)) / D2R;
class World extends Chart { // the whole world, or the region of Milan
  frame(ms = 1200) {
    const W = this.c.clientWidth, H = this.c.clientHeight; if (!W || !H) { this.pending = true; return; } this.pending = false;
    const to = this.close ? { x: HERE.lon / D2R, y: my(HERE.lat), k: Math.max(W, H) / 34 } : { x: 8, y: 12, k: Math.max(W / 235, H / 235) };
    if (!this.v || calm.matches || ms < 2) { this.v = to; this.fly = null; } else this.fly = { f: { ...this.v }, to, d: to.x - this.v.x, t: performance.now(), ms }; this.dirty = true;
  }
}
export const state = { n: 1, alt: 62 * D2R, fix: null, circles: [] };
export function mount() {
  const map = new World($('c-map')), sec = $('circle'), slider = $('c-alt'), svg = $('c-arc'), C = [57, 216], R = 192, at = (a, r = R) => [C[0] + r * Math.cos(a), C[1] - r * Math.sin(a)], deg = a => (a / D2R).toFixed(1) + '°'; map.reset(true);
  const T = THREE.map(o => ({ ...o, alt: measured(o.i) })); let raf = 0, anim = 0;
  const loop = p => { raf = 0; map.draw(p); if (map.fly || map.grown || map.dirty) kick(); $('c-milan').hidden = !(map.close && !map.fly); }, kick = () => { raf ||= requestAnimationFrame(loop); };
  const put = (id, a) => $(id).setAttribute('d', a);
  function show() { // the state on the chart, on the arc and in words
    const n = state.n, now = n === 1 ? state.alt : T[n - 1].alt, L = state.circles = T.slice(0, n).map((o, k) => ({ ...circle(o.i, k === 0 && n === 1 ? state.alt : o.alt), name: o.name }));
    state.fix = n === 3 ? meet(L) : null; map.set({ circles: L, pair: n === 2 ? crossing(...L) : [], fix: state.fix }); kick();
    const q = at(now), e = at(now, 58), m = at(now / 2, 84); $('c-star').setAttribute('transform', `translate(${q})`); $('c-tube').setAttribute('transform', `rotate(${-now / D2R} 110 118)`);
    put('c-wedge', `M${C}L${C[0] + 58} ${C[1]}A58 58 0 0 0 ${e}Z`); put('c-ray', `M${at(now, 34)}L${at(now, R - 14)}`); const t = $('c-deg'); t.setAttribute('x', m[0] - 12); t.setAttribute('y', m[1] + 5); t.textContent = Math.round(now / D2R) + '°';
    const N = n === 1 ? [] : T.slice(0, n).map(o => ({ o, p: at(o.alt), y: at(o.alt)[1] })).sort((a, b) => a.y - b.y), mid = N.reduce((a, b) => a + b.y, 0) / N.length; N.forEach((q, k) => { q.y = mid + 19 * (k - (N.length - 1) / 2); }); // the names stand in a column, in the order of the heights
    $('c-more').innerHTML = N.map(({ o, p, y }) => `${o === T[n - 1] ? '' : `<circle cx="${p[0]}" cy="${p[1]}" r="3.6"/>`}<path d="M${p[0] + (o === T[n - 1] ? 11 : 6)} ${p[1]}L${at(T[1].alt)[0] + 16} ${y}" stroke="#a8c4cb88" fill="none"/><text x="${at(T[1].alt)[0] + 21}" y="${y + 4}">${o.name}</text>`).join('');
    const r = Math.PI / 2 - now, km = Math.round(r * CFG.earthR / 1e5) * 100; $('c-name').textContent = T[n - 1].name; $('c-out').textContent = deg(now); slider.value = now / D2R; slider.setAttribute('aria-valuetext', `${deg(now)}, radius of the circle ${deg(r)}`);
    const hit = Math.abs(state.alt - T[0].alt) < .3 * D2R; $('c-rad').textContent = n === 1 ? `Radius of the circle: 90° − ${deg(now)} = ${deg(r)}, ${km.toLocaleString('en-US').replace(',', '\u202f')}\u00a0km. ${hit ? 'Now it passes through Milan.' : `Seen from Milan: ${deg(T[0].alt)}.`}` : n === 2 ? 'Both heights were measured in Milan at the same instant.' : state.fix ? 'Three heights, one place.' : '';
    sec.querySelectorAll('.beats li').forEach((l, k) => l.classList.toggle('on', k === n - 1)); sec.classList.toggle('done', n > 1); slider.hidden = n > 1; $('c-add').textContent = n < 3 ? 'Add a star' : 'Start again';
  }
  { const a = at(T[0].alt, R - 7), b = at(T[0].alt, R + 7), c = at(T[0].alt, R + 12); $('c-tk').innerHTML = `<path d="M${a}L${b}"/><text x="${c[0]}" y="${c[1] + 1}">Milan</text>`; }
  const set = a => { cancelAnimationFrame(anim); state.alt = Math.max(20, Math.min(80, a)) * D2R; show(); };
  slider.oninput = () => set(+slider.value);
  const star = $('c-star'), pull = e => { const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); set(Math.atan2(C[1] - p.y, p.x - C[0]) / D2R); };
  star.addEventListener('pointerdown', e => { if (state.n > 1) return; e.preventDefault(); star.setPointerCapture(e.pointerId); star.onpointermove = pull; }); for (const n of ['pointerup', 'pointercancel']) star.addEventListener(n, () => { star.onpointermove = null; });
  const add = () => { state.n++; $('c-tk').style.display = 'none'; show(); map.grow(state.n - 1); kick(); if (state.n === 3) { clearTimeout(add.t); add.t = setTimeout(() => { map.close = state.n === 3; map.frame(1500); kick(); }, calm.matches ? 0 : 2000); } };
  $('c-add').onclick = () => {
    if (state.n === 3) { clearTimeout(add.t); state.n = 1; state.alt = 62 * D2R; $('c-tk').style.display = ''; map.close = false; show(); map.frame(900); kick(); return; }
    if (state.n === 2 || calm.matches || Math.abs(state.alt - T[0].alt) < 1e-6) { state.alt = T[0].alt; add(); return; }
    const from = state.alt, t0 = performance.now(); $('c-add').disabled = true; const step = p => { const k = Math.max(0, Math.min(1, (p - t0) / 600)); state.alt = from + (T[0].alt - from) * k * k * (3 - 2 * k); show(); if (k < 1) anim = requestAnimationFrame(step); else { $('c-add').disabled = false; add(); } }; anim = requestAnimationFrame(step); // first the height measured in Milan
  };
  new ResizeObserver(() => { map.dirty = true; kick(); }).observe($('c-map')); show(); document.fonts?.ready.then(() => { map.dirty = true; kick(); }); sec.dataset.up = '1';
}
