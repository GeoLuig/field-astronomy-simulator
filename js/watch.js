// Time is longitude: the street map of the final report, and a watch that can be wrong.
import { Chronograph } from '../simulator/js/chrono.js';
import { FinalMap } from '../simulator/js/mapview.js';
import { CFG } from '../simulator/js/config.js';
import { HERE, shifted } from './model.js';

const $ = id => document.getElementById(id), R = CFG.earthR;
class Street extends FinalMap { // the same map, still: the view holds one second to the west and one to the east
  target() { const w = this.el.clientWidth; return { center: [HERE.lon * 180 / Math.PI, HERE.lat * 180 / Math.PI], zoom: Math.log2(2 * Math.PI * R * Math.cos(HERE.lat) / 512 * (w / 2 - Math.min(100, w * .25)) / 326) }; }
  update(d) { this.d0 = d; super.update(d); }
  labels(f, t) { super.labels(f, t); for (const q of this.tagText) q.el.querySelector('b').textContent = q.a === 'Station A' ? 'True position' : 'Found with your watch'; if (Math.abs(this.en[0]) < 1) { this.tags[1]?.remove(); this.tags.splice(1, 1); } }
  idle() {}
}
export const state = { tau: 0, east: 0, north: 0, map: null };
const data = s => ({ got: s.got, truth: HERE, prec: { A: .01, B: .01, th: 0 }, circles: [], delayE: 0 });
export function mount() {
  const s = $('w-tau'), note = t => { $('w-note').textContent = t; $('w-note').hidden = !t; }, map = state.map = new Street($('w-map'), { note, place() {}, snap() {}, settled() {} });
  const styled = new Promise(r => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'simulator/vendor/maplibre/maplibre-gl.css'; l.onload = l.onerror = r; document.head.append(l); }); // the map measures itself: it needs its styles first
  const chron = new Chronograph($('w-chron')); chron.mi.style.display = 'none';
  const show = () => {
    const t = +s.value, d = shifted(t), m = Math.abs(d.east); Object.assign(state, { tau: t, east: d.east, north: d.north });
    chron.se.setAttribute('transform', 'rotate(48 100 112)'); chron.sp.setAttribute('transform', `rotate(${48 + 6 * t} 100 112)`);
    const w = Math.abs(t) < .005 ? 'right' : `${Math.abs(t).toFixed(2)} s ${t > 0 ? 'fast' : 'slow'}`; $('w-out').textContent = w; s.setAttribute('aria-valuetext', w);
    $('w-res').textContent = m < .5 ? 'The position is right.' : `${Math.round(m)} m ${d.east < 0 ? 'west' : 'east'}. Latitude: ${Math.abs(d.north) < .5 ? 'no change' : Math.round(Math.abs(d.north)) + ' m'}.`;
    if (map.map) map.update(data(d));
  };
  s.oninput = show; show(); const c = map.target();
  styled.then(() => map.open(data(shifted(0)), { lon: c.center[0], lat: c.center[1], zoom: c.zoom })).then(() => { if (!map.map) return; map.arrive(); $('w-map').querySelector('canvas').tabIndex = -1; show(); state.kind = map.kind; $('time').dataset.up = '1'; });
  let w = 0; new ResizeObserver(() => { clearTimeout(w); w = setTimeout(() => { if (map.map && map.arrived) { map.map.resize(); map.map.jumpTo(map.target()); } }, 120); }).observe($('w-map'));
}
