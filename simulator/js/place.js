// "My own place": a page of the same sheet. Coordinates written by hand, position of the device, search of a town or click on the map: changing one changes the others.
import { CFG } from './config.js';
import { D2R } from './astro.js';
import { decimal, parseCoord, splitPair } from './coords.js';
import { placeMap } from './mapview.js';
import { esc, lat, lon, metres } from './format.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)');
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`-]/g, ' ');
let list = null; const places = () => list ??= import('../data/places.js').then(m => m.PLACES.map(p => ({ p, k: plain(p[0]) })), () => { list = null; return []; });
/** Largest towns first; a name that begins with the text comes before one that contains it. */
export async function search(text, n = 6) { const t = plain(text.trim()); if (t.length < 2) return []; const L = await places(), a = L.filter(o => o.k.startsWith(t)); return [...a, ...(a.length < n ? L.filter(o => !o.k.startsWith(t) && o.k.includes(' ' + t)) : [])].slice(0, n).map(o => o.p); }

export class OwnPlace {
  /** on(place): { lat, lon, name } in degrees, or null while the place is missing or wrong. */
  constructor(on) {
    Object.assign(this, { on, at: null, name: '', L: [], k: -1 }); const q = $('own-q');
    let run = 0; q.addEventListener('input', async () => { const r = ++run, L = await search(q.value); if (r === run) this.show(L, q.value.trim().length > 1); });
    q.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!this.L.length) return; e.preventDefault(); this.k = (this.k + (e.key === 'ArrowDown' ? 1 : -1) + this.L.length) % this.L.length; this.light(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (this.L.length) this.pick(this.L[Math.max(0, this.k)]); } else if (e.key === 'Escape' && !$('own-r').hidden) { e.stopPropagation(); this.show([]); }
    });
    q.addEventListener('blur', () => setTimeout(() => this.show([]), 150));
    $('own-r').addEventListener('pointerdown', e => { const li = e.target.closest('li[data-k]'); if (li) { e.preventDefault(); this.pick(this.L[+li.dataset.k]); } });
    for (const id of ['own-lat', 'own-lon']) { const e = $(id); e.addEventListener('input', () => { const p = splitPair(e.value); if (p) { $('own-lat').value = p[0]; $('own-lon').value = p[1]; } this.typed(false); }); e.addEventListener('blur', () => this.typed(true)); }
    $('own-gps').onclick = () => this.locate();
  }
  /** Reads the two fields. An unfinished number is not called wrong until the field is left. */
  typed(left) {
    const V = ['lat', 'lon'].map(a => { const e = $('own-' + a), t = e.value.trim(), r = t ? parseCoord(t, a) : null, bad = r?.error && (left || r.error === 'range' || document.activeElement !== e); $(`own-${a}-e`).textContent = bad ? r.say : ''; e.setAttribute('aria-invalid', !!bad); return r; });
    if (left && this.at && V[0]?.v === this.at.lat && V[1]?.v === this.at.lon) return; const ok = V.every(r => r && !r.error);
    if (ok && this.at?.lat === V[0].v && this.at.lon === V[1].v) return; this.dms = V.some(r => r?.dms); if (!ok) { if (this.at) { this.at = null; this.mark?.remove(); $('own-at').textContent = ''; this.on(null); } return; }
    this.drop(); this.name = $('own-q').value = ''; $('own-gm').textContent = ''; this.at = { lat: V[0].v, lon: V[1].v }; this.done(true);
  }
  /** Position of the device: asked for only when the button is pressed, and used only here. The map goes at once to the place already known; the answer of the device can take some seconds. */
  locate() {
    const m = $('own-gm'), b = $('own-gps'), run = this.ask = (this.ask || 0) + 1, no = t => { b.disabled = false; m.textContent = t; }; if (!navigator.geolocation) return no('This browser does not give a position: use one of the other ways.');
    const known = this.dev || this.at; if (known) this.set(known.lat, known.lon, '', true);
    b.disabled = true; m.textContent = 'Asking the device for its position. If the browser asks, allow it.';
    const slow = setTimeout(() => { if (run === this.ask) no('No answer yet. Look near the address bar: the browser may be waiting for your permission.'); }, 9000);
    navigator.geolocation.getCurrentPosition(p => { clearTimeout(slow); if (run !== this.ask) return; b.disabled = false; const { latitude: a, longitude: o, accuracy: r } = p.coords; if (a < CFG.ownLatMin || a > CFG.ownLatMax) return no(parseCoord(String(a), 'lat').say || 'This latitude cannot be used.'); this.dev = { lat: a, lon: o }; this.set(a, o, '', true); m.textContent = `Position of this device, ± ${metres(Math.max(1, r))}.`; },
      e => { clearTimeout(slow); if (run !== this.ask) return; no(e.code === 1 ? 'The position was not allowed. Write the coordinates, search a town or click on the map.' : 'The device did not give a position. Write the coordinates, search a town or click on the map.'); }, { enableHighAccuracy: matchMedia('(pointer: coarse)').matches, timeout: 15000, maximumAge: 3e5 });
  }
  async open() {
    places(); this.on(this.at && { ...this.at, name: this.name }); if (this.m || this.loading) { this.m?.resize(); return; } this.loading = true;
    try { const { M, m } = await placeMap($('own-m'), { center: [12, 30], zoom: .4 }); this.M = M; this.m = m; m.getCanvas().setAttribute('aria-label', 'Map. Click to choose the place; with the keyboard, move with the arrows and press Enter to choose the centre.');
      for (const n of ['mousedown', 'touchstart', 'wheel']) m.on(n, () => clearTimeout(this.end)); m.on('click', e => { this.drop(); this.set(e.lngLat.lat, e.lngLat.lng, ''); }); m.getCanvas().addEventListener('keydown', e => { if (e.key === 'Enter') { const c = m.getCenter(); this.set(c.lat, c.lng, ''); } }); if (this.at) this.pin(true); } catch { $('own-m').textContent = 'The map is not available: write the coordinates or search a town.'; } this.loading = false;
  }
  show(L, asked = false) { this.L = L; this.k = -1; const r = $('own-r'); r.hidden = !L.length && !asked; $('own-q').setAttribute('aria-expanded', !r.hidden); r.innerHTML = L.length ? L.map((p, i) => `<li role="option" id="own-r${i}" data-k="${i}" aria-selected="false"><b>${esc(p[0])}</b> <span>${esc([p[1], p[2]].filter((t, i, a) => t && t !== p[0] && a.indexOf(t) === i).join(', '))}</span></li>`).join('') : '<li>No town with this name: click on the map.</li>'; this.light(); }
  light() { [...$('own-r').children].forEach((e, i) => e.setAttribute('aria-selected', i === this.k)); if (this.k >= 0) $('own-q').setAttribute('aria-activedescendant', 'own-r' + this.k); else $('own-q').removeAttribute('aria-activedescendant'); }
  /** Another choice was made: a late answer of the device no longer counts. */
  drop() { this.ask = (this.ask || 0) + 1; $('own-gps').disabled = false; }
  pick(p) { this.drop(); $('own-q').value = p[0]; this.show([]); this.set(p[3], p[4], p[0], true); }
  /** Place from the map, the search or the device: fills the two fields. */
  set(la, lo, name, fly = false) {
    lo -= 360 * Math.round(lo / 360); $('own-lat').value = decimal(la); $('own-lon').value = decimal(lo); if (!name) $('own-q').value = ''; $('own-gm').textContent = ''; this.dms = false; const r = parseCoord($('own-lat').value, 'lat');
    for (const a of ['lat', 'lon']) { $(`own-${a}-e`).textContent = ''; $('own-' + a).setAttribute('aria-invalid', false); } if (r.error) { this.at = null; this.typed(true); this.mark?.remove(); $('own-at').textContent = ''; return this.on(null); }
    this.name = name; this.at = { lat: r.v, lon: parseCoord($('own-lon').value, 'lon').v }; this.done(fly);
  }
  /** The same position in the other format, the pin, and the news to the page. */
  done(fly) { const { lat: a, lon: o } = this.at; $('own-at').textContent = this.dms ? `${decimal(a)}, ${decimal(o)}`.replace(/-/g, '−') : `${lat(a * D2R, 1)}, ${lon(o * D2R, 1)}`; this.pin(fly); this.on({ ...this.at, name: this.name }); }
  pin(fly) { if (!this.m) return; const c = [this.at.lon, this.at.lat]; if (!this.mark) { const e = document.createElement('div'); e.className = 'pin'; this.mark = new this.M.Marker({ element: e }); } this.mark.setLngLat(c).addTo(this.m); if (fly) { const o = { center: c, zoom: Math.max(11, this.m.getZoom()) }; if (calm.matches) { this.m.jumpTo(o); return; } this.m.flyTo({ ...o, duration: 1400, essential: true }); clearTimeout(this.end); this.end = setTimeout(() => { if (this.at?.lon === c[0] && this.at.lat === c[1] && !this.m.isMoving()) this.m.jumpTo(o); }, 1600); } }
}
