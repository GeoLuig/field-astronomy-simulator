// Final map: OpenStreetMap vector tiles from OpenFreeMap, drawn with MapLibre GL JS.
// Reserves: the standard tiles of OpenStreetMap, asked for only when the zoom is still, and without network a metric grid.
import { D2R } from './astro.js';
import { CFG } from './config.js';
import { shift, trace } from './solve.js';
import { metres, compass, esc } from './format.js';
import { LAND } from '../data/land.js';

const TILEJSON = 'https://tiles.openfreemap.org/planet', GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', OSM = 'https://tile.openstreetmap.org';
const RED = '#c8372d', BLUE = '#1d5fa0', GREEN = '#1c7a55', INK = '#26343a', R = CFG.earthR, calm = matchMedia('(prefers-reduced-motion: reduce)');
let lib = null; export const load = () => lib ??= import('../vendor/maplibre/maplibre-gl.mjs');
const FC = (f = []) => ({ type: 'FeatureCollection', features: f }), feat = (type, coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type, coordinates } });
const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), k = v / p; return (k >= 5 ? 5 : k >= 2 ? 2 : 1) * p; };

const name = ['coalesce', ['get', 'name:latin'], ['get', 'name']], W = (...a) => ['interpolate', ['exponential', 1.6], ['zoom'], ...a], cls = (...c) => ['match', ['get', 'class'], c, true, false], poly = ['==', ['geometry-type'], 'Polygon'], line = ['==', ['geometry-type'], 'LineString'];
/** Light, low-saturation street style on the paper tones of the application. */
function streetStyle(tj) {
  const L = (id, type, sl, filter, paint, layout = {}, z = {}) => ({ id, type, source: 'osm', 'source-layer': sl, ...(filter ? { filter } : {}), paint, layout, ...z }), round = { 'line-cap': 'round', 'line-join': 'round' };
  const MAJ = cls('motorway', 'trunk', 'primary'), MID = cls('secondary', 'tertiary'), MIN = cls('minor', 'service', 'track', 'raceway', 'busway'), PATH = cls('path', 'pedestrian');
  const txt = (font, size, col, extra = {}) => [{ 'text-color': col, 'text-halo-color': '#fbf8f0', 'text-halo-width': 1.4 }, { 'text-field': name, 'text-font': [font], 'text-size': size, ...extra }], street = (id, f, z, s) => L(id, 'symbol', 'transportation_name', f, ...txt('Noto Sans Regular', s, '#5b5a50', { 'symbol-placement': 'line', 'symbol-spacing': 420 }), { minzoom: z });
  return { version: 8, glyphs: GLYPHS, sources: { osm: { type: 'vector', tiles: tj.tiles, maxzoom: tj.maxzoom, minzoom: tj.minzoom || 0, attribution: tj.attribution } }, layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#f6f1e4' } },
    L('residential', 'fill', 'landuse', cls('residential', 'suburb', 'neighbourhood'), { 'fill-color': '#f1ebdc' }), L('campus', 'fill', 'landuse', cls('university', 'college', 'school', 'hospital'), { 'fill-color': '#ece6d3' }),
    L('green', 'fill', 'landcover', cls('grass', 'wood', 'farmland', 'wetland'), { 'fill-color': ['match', ['get', 'class'], 'wood', '#d3dfc2', 'farmland', '#f0ecd9', '#dde6cb'], 'fill-opacity': .9 }), L('park', 'fill', 'park', null, { 'fill-color': '#dbe5c8', 'fill-opacity': .55 }), L('pitch', 'fill', 'landuse', cls('pitch', 'playground', 'stadium', 'cemetery'), { 'fill-color': '#d5e1c6' }),
    L('water', 'fill', 'water', null, { 'fill-color': '#c3d8dc' }), L('stream', 'line', 'waterway', null, { 'line-color': '#c3d8dc', 'line-width': W(10, .6, 18, 6) }, round),
    L('plaza', 'fill', 'transportation', poly, { 'fill-color': '#efe8d8', 'fill-outline-color': '#ddd3bd' }, {}, { minzoom: 13 }),
    L('path', 'line', 'transportation', ['all', line, PATH], { 'line-color': '#d9ceb6', 'line-width': W(14, .6, 17, 1.6, 20, 9) }, round, { minzoom: 14 }),
    ...[['min', MIN, [12, .5, 15, 3.4, 17, 9.6, 20, 58], 12], ['mid', MID, [9, .8, 14, 4.8, 17, 14, 20, 84], 9], ['maj', MAJ, [5, .6, 12, 3.6, 17, 18.5, 20, 108], 5]].map(([i, f, w, z]) => L(i + '-edge', 'line', 'transportation', ['all', line, f], { 'line-color': '#d8cdb5', 'line-width': W(...w) }, round, { minzoom: z })),
    ...[['min', MIN, [13, .4, 15, 2.2, 17, 8, 20, 55], 13], ['mid', MID, [11, .7, 14, 3.6, 17, 12, 20, 80], 11], ['maj', MAJ, [9, 1, 12, 2.4, 17, 16, 20, 103], 9]].map(([i, f, w, z]) => L(i, 'line', 'transportation', ['all', line, f], { 'line-color': i === 'min' ? '#ffffff' : i === 'mid' ? '#fffaf0' : '#fbeecb', 'line-width': W(...w) }, round, { minzoom: z })),
    L('rail', 'line', 'transportation', ['all', line, cls('rail', 'transit')], { 'line-color': '#a9a79c', 'line-width': W(12, .6, 17, 1.4, 20, 4) }, {}, { minzoom: 12 }),
    L('building', 'fill', 'building', null, { 'fill-color': '#e2d8c4', 'fill-outline-color': '#c5b89e', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, 1] }, {}, { minzoom: 13 }),
    L('border', 'line', 'boundary', ['==', ['get', 'admin_level'], 2], { 'line-color': '#b9ac93', 'line-width': 1 }),
    street('n-min', cls('minor', 'service'), 15, W(15, 11, 18, 13.5)), street('n-path', PATH, 16, W(16, 11, 18, 13)), street('n-maj', cls('motorway', 'trunk', 'primary', 'secondary', 'tertiary'), 13, W(13, 11, 18, 15)),
    L('n-poi', 'symbol', 'poi', ['all', cls('park', 'college', 'school', 'hospital', 'museum', 'library', 'stadium', 'railway', 'place_of_worship', 'town_hall'), ['<=', ['get', 'rank'], 24]], ...txt('Noto Sans Italic', 12, '#6b7a62', { 'text-max-width': 8, 'text-padding': 12 }), { minzoom: 16 }),
    L('n-town', 'symbol', 'place', cls('town', 'village', 'suburb'), ...txt('Noto Sans Regular', 12, '#6d6a5d'), { minzoom: 9, maxzoom: 15 }), L('n-city', 'symbol', 'place', cls('city'), ...txt('Noto Sans Bold', W(4, 11, 12, 18), '#4d5c61'), { minzoom: 4, maxzoom: 14 }), L('n-country', 'symbol', 'place', cls('country'), ...txt('Noto Sans Regular', 13, '#8a8472', { 'text-letter-spacing': .1 }), { maxzoom: 7 }),
  ] };
}
/** Coastlines for the wide views when there are no street tiles. */
let coast = null; const land = () => coast ??= FC([feat('MultiPolygon', LAND.map(p => p.map(r => { let a = 0, b = 0; const o = []; for (let i = 0; i < r.length; i += 2) { a += r[i]; b += r[i + 1]; o.push([a / 100, b / 100]); } o.push(o[0]); return o; })))]);
const plain = (max = 24) => ({ version: 8, sources: { land: { type: 'geojson', data: land(), tolerance: .5 } }, layers: [{ id: 'sea', type: 'background', maxzoom: max, paint: { 'background-color': '#cfdedb' } }, { id: 'land', type: 'fill', source: 'land', maxzoom: max, paint: { 'fill-color': '#f8f3e4', 'fill-outline-color': '#8fa8a3' } }] });
const tileUrl = (z, x, y) => `${OSM}/${z}/${x}/${y}.png`, get = async (url, ms, signal) => { const c = new AbortController(), h = setTimeout(() => c.abort(), ms); signal?.addEventListener('abort', () => c.abort()); try { return await fetch(url, { signal: c.signal }); } finally { clearTimeout(h); } };
/** Tiles of openstreetmap.org, as its usage policy asks: only those of the view, never in advance nor while the zoom changes; the browser keeps them in its cache. */
const rasterStyle = () => { const p = plain(8); return { ...p, sources: { ...p.sources, raster: { type: 'raster', tiles: ['osmstill://{z}/{x}/{y}'], tileSize: 256, maxzoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Report a map issue</a>' } }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#f6f1e4' } }, ...p.layers, { id: 'raster', type: 'raster', source: 'raster', paint: { 'raster-saturation': -.45, 'raster-opacity': .85 } }] }; };
let still = () => true; const rasterTile = async (q, abort) => {
  const gone = () => { if (abort.signal.aborted) throw new DOMException('not needed any more', 'AbortError'); }; do { await new Promise(r => setTimeout(r, 160)); gone(); } while (!still());
  const r = await get(tileUrl(...q.url.slice(11).split('/')), 15000, abort.signal); if (!r.ok) throw new Error('tile ' + r.status); return { data: await r.arrayBuffer() };
};
/** Description of the vector tiles, or null when the service does not answer. */
const tilejson = async () => { try { const r = await get(TILEJSON, 5000); return r.ok ? await r.json() : null; } catch { return null; } };
/** Map to choose a place: streets when there is network, coastlines otherwise. */
export async function placeMap(el, o) { const [M, tj] = await Promise.all([load(), tilejson()]), m = new M.Map({ container: el, style: tj ? streetStyle(tj) : plain(), maxZoom: tj ? 18 : 9, minZoom: 0, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, renderWorldCopies: true, ...o }); m.touchZoomRotate.disableRotation(); if (tj) m.addControl(new M.AttributionControl({ compact: false }), 'bottom-right'); m.on('error', () => {}); return { M, m }; }
const gridStyle = { version: 8, sources: { grid: { type: 'geojson', data: FC() } }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#f6f1e4' } }, { id: 'grid', type: 'line', source: 'grid', paint: { 'line-color': '#9fb7b5', 'line-width': 1, 'line-opacity': .7 } }] };

export class FinalMap {
  /** el: container ; on: { note(text), place(result), snap(), settled() } */
  constructor(el, on) { this.el = el; this.on = on; this.tags = []; this.show = { circles: true, ellipse: true, delay: true }; }
  /** d: { got, truth, prec, circles, delayE } positions in rad; from: { lon, lat, k } view of the worksheet chart. */
  async open(d, from) {
    this.d = this.d0 = d; this.arrived = false; const run = this.run = (this.run || 0) + 1; let M; const tj = await tilejson(); if (run !== this.run) return; this.kind = tj ? 'vector' : await this.reserve(); if (run !== this.run) return;
    try { M = this.M = await load(); if (run !== this.run) return; if (!this.proto) { this.proto = true; M.addProtocol('osmstill', rasterTile); } still = () => !this.map || (this.arrived && !this.map.isZooming()); this.map = new M.Map({ container: this.el, style: tj ? streetStyle(tj) : this.kind === 'raster' ? rasterStyle() : gridStyle, center: [from.lon, from.lat], zoom: from.zoom, maxZoom: 21, minZoom: 1, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, renderWorldCopies: true, fadeDuration: 150, canvasContextAttributes: { preserveDrawingBuffer: true } }); }
    catch (e) { this.map = null; this.fault = e; this.on.note('This browser cannot draw the map (WebGL is not available). The report is complete without it.'); this.on.settled(); return; }
    const m = this.map; m.touchZoomRotate.disableRotation(); m.keyboard.disableRotation?.(); m.addControl(new M.AttributionControl({ compact: false }), 'bottom-right'); m.addControl(new M.ScaleControl({ maxWidth: 110 }), 'bottom-left');
    let deep = -1; m.on('data', e => { if (e.sourceId === 'osm' && e.tile) deep = Math.max(deep, e.tile.tileID.canonical.z); }); m.on('error', () => { /* a missing tile is not an error for the user */ });
    if (tj) setTimeout(() => { if (run === this.run && this.map === m && deep < Math.min(tj.maxzoom, Math.floor(this.target().zoom))) this.second(run); }, 14000); else if (this.grid) this.gridNote();
    await new Promise(r => { m.loaded() ? r() : m.once('load', r); setTimeout(r, 4000); }); if (run !== this.run) return;
    if (!m.isStyleLoaded()) await new Promise(r => { m.once('styledata', r); setTimeout(r, 1500); }); if (run !== this.run) return;
    this.layers(); this.update(d); m.on('moveend', () => { this.drawGrid(); this.tidy(); }); m.on('resize', () => this.tidy()); this.drawGrid();
    m.on('idle', () => { if (this.arrived) this.idle(); });
    const f = this.target(); if (calm.matches) { this.arrive(); return; }
    m.flyTo({ center: f.center, zoom: Math.min(f.zoom, 11.5), duration: 2500, curve: 1.2, essential: true });
    m.once('moveend', () => { if (this.arrived || run !== this.run) return; m.easeTo({ ...f, duration: 3100, essential: true }); m.once('moveend', () => { if (run === this.run) this.arrive(); }); });
  }
  arrive() { if (this.arrived || !this.map) return; this.arrived = true; this.map.stop(); this.map.jumpTo(this.target()); this.tidy(); this.map.triggerRepaint(); this.on.settled(); }
  close() { this.run = (this.run || 0) + 1; for (const t of this.tags) t.remove(); this.tags = []; this.map?.remove(); this.map = null; }
  get grid() { return this.kind === 'grid'; }
  /** What to use when OpenFreeMap does not answer: one tile of the final view tells whether openstreetmap.org does. */
  async reserve() { const t = this.target(), z = Math.min(19, Math.round(t.zoom) + 1), n = 2 ** z, la = t.center[1] * D2R, x = Math.floor(((t.center[0] + 180) / 360 % 1 + 1) % 1 * n), y = Math.floor((1 - Math.asinh(Math.tan(la)) / Math.PI) / 2 * n); try { return (await get(tileUrl(z, x, y), 5000)).ok ? 'raster' : 'grid'; } catch { return 'grid'; } }
  gridNote() { this.on.note('No connection to the street map. The positions are drawn on a metric grid.'); }
  async second(run) { const k = await this.reserve(); if (run !== this.run || !this.map) return; this.kind = k; this.map.setStyle(k === 'raster' ? rasterStyle() : gridStyle); if (this.grid) this.gridNote(); this.map.once('styledata', () => { this.layers(); this.update(this.d); this.drawGrid(); }); }
  /** View that holds the two positions and the ellipse. */
  target() {
    const { got, truth, prec } = this.d0, w = this.el.clientWidth, h = this.el.clientHeight, dl = got.lon - truth.lon, e = (dl - 2 * Math.PI * Math.round(dl / 2 / Math.PI)) * Math.cos(truth.lat) * R, n = (got.lat - truth.lat) * R, dist = Math.hypot(e, n), M = Math.max(95, dist / 2 + Math.max(25, Math.min(prec.A * 1.1, 3 * dist + 150)));
    return { center: shift(truth, e / 2, n / 2), zoom: Math.max(1.2, Math.min(19.5, Math.log2(2 * Math.PI * R * Math.cos(truth.lat) / 512 * (Math.min(w * .5, w * .28 + 60, h * .5) * .8) / M))) };
  }
  fit() { this.map?.easeTo({ ...this.target(), duration: calm.matches ? 0 : 700 }); }
  zoom(k) { this.map?.easeTo({ zoom: this.map.getZoom() + k, duration: 250 }); }
  layers() {
    const m = this.map, S = 26, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#b3541e'; x.beginPath(); x.moveTo(S - 2, S / 2); x.lineTo(5, 3); x.lineTo(5, S - 3); x.fill();
    if (!m.hasImage('head')) m.addImage('head', x.getImageData(0, 0, S, S), { pixelRatio: 2 });
    for (const s of ['circles', 'ellipse', 'link', 'delay', 'old', 'points']) if (!m.getSource(s)) m.addSource(s, { type: 'geojson', data: FC(), tolerance: 0 });
    const add = l => { if (!m.getLayer(l.id)) m.addLayer(l); };
    add({ id: 'circles', type: 'line', source: 'circles', paint: { 'line-color': ['case', ['get', 'bad'], RED, BLUE], 'line-width': 1.8, 'line-opacity': .85 } });
    if (this.kind === 'vector') add({ id: 'circle-names', type: 'symbol', source: 'circles', minzoom: 12, layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-offset': [0, -.8] }, paint: { 'text-color': BLUE, 'text-halo-color': '#fbf8f0', 'text-halo-width': 1.6 } });
    add({ id: 'ellipse-fill', type: 'fill', source: 'ellipse', paint: { 'fill-color': RED, 'fill-opacity': .13 } }); add({ id: 'ellipse', type: 'line', source: 'ellipse', paint: { 'line-color': RED, 'line-width': 1.6 } });
    add({ id: 'trail', type: 'line', source: 'old', paint: { 'line-color': RED, 'line-width': 3, 'line-opacity': .4 } }); add({ id: 'old', type: 'circle', source: 'old', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-color': RED, 'circle-opacity': .45, 'circle-radius': 5 } });
    add({ id: 'link', type: 'line', source: 'link', paint: { 'line-color': INK, 'line-width': 2, 'line-dasharray': [2.5, 2] } });
    add({ id: 'delay', type: 'line', source: 'delay', filter: line, paint: { 'line-color': '#b3541e', 'line-width': 3.2, 'line-translate': [0, 17] } }); add({ id: 'delay-head', type: 'symbol', source: 'delay', filter: ['==', ['geometry-type'], 'Point'], layout: { 'icon-image': 'head', 'icon-rotate': ['get', 'rot'], 'icon-allow-overlap': true, 'icon-ignore-placement': true }, paint: { 'icon-translate': [0, 17] } });
    add({ id: 'points', type: 'circle', source: 'points', paint: { 'circle-color': ['get', 'color'], 'circle-radius': 7, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.4 } }); this.toggle();
  }
  toggle(k, on) { if (k) this.show[k] = on; const m = this.map, s = this.show; if (!m) return; for (const [k2, ids] of Object.entries({ circles: ['circles', 'circle-names'], ellipse: ['ellipse', 'ellipse-fill'], delay: ['delay', 'delay-head'] })) for (const i of ids) if (m.getLayer(i)) m.setLayoutProperty(i, 'visibility', s[k2] ? 'visible' : 'none'); }
  /** New position on the same map, for the slider of the timing habit. */
  update(d) {
    this.d = d; const m = this.map; if (!m?.getSource('points')) return; const { got, truth, prec, circles } = d, set = (s, f) => m.getSource(s).setData(FC(f)), g = p => shift(p, 0, 0), t = g(truth); let f = g(got); f = [f[0] - 360 * Math.round((f[0] - t[0]) / 360), f[1]];
    const gp = { lat: got.lat, lon: f[0] * D2R }; set('circles', circles.map(o => feat('LineString', trace(o, gp), { name: o.name, bad: !!o.bad })));
    set('ellipse', [feat('Polygon', [Array.from({ length: 73 }, (_, i) => { const a = i * Math.PI / 36, X = prec.A * Math.cos(a), Y = prec.B * Math.sin(a), c = Math.cos(prec.th), s = Math.sin(prec.th); return shift(gp, X * c - Y * s, X * s + Y * c); })])]);
    set('link', [feat('LineString', [f, t])]); set('points', [feat('Point', t, { color: GREEN }), feat('Point', f, { color: RED })]);
    const o0 = this.d0, old = d !== o0, q = g(o0.got), q0 = [q[0] - 360 * Math.round((q[0] - t[0]) / 360), q[1]]; set('old', old ? [feat('LineString', [q0, f]), feat('Point', q0)] : []);
    const de = old ? 0 : d.delayE || 0; set('delay', Math.abs(de) >= 3 ? [feat('LineString', [shift(gp, -de, 0), f]), feat('Point', f, { rot: de < 0 ? 180 : 0 })] : []);
    this.labels(f, t);
  }
  /** Labels of the two positions. That of the measured one stays clear of the ellipse: beyond its edge, on the first free side. */
  labels(f, t) {
    for (const k of this.tags) k.remove(); this.key = ''; const { got, truth } = this.d, dl = got.lon - truth.lon, e = (dl - 2 * Math.PI * Math.round(dl / 2 / Math.PI)) * Math.cos(truth.lat) * R, n = (got.lat - truth.lat) * R, dist = Math.hypot(e, n);
    this.tagText = [{ at: t, a: 'Station A', b: '', col: GREEN }, { at: f, a: 'Your position', b: Math.round(dist) ? `${metres(dist)} ${compass(Math.atan2(e, n))}` : 'on the station', col: RED }]; this.en = [e, n]; this.tags = [];
    this.tagText.forEach((q, i) => { const el = q.el = document.createElement('div'); el.className = 'tag ' + (i ? 'you' : 'sta'); el.innerHTML = `<b>${esc(q.a)}</b>${q.b ? `<span>${esc(q.b)}</span>` : ''}`; el.style.cssText = 'position:absolute;width:max-content'; this.el.append(el); q.w = el.offsetWidth; q.h = el.offsetHeight; el.remove(); el.style.cssText = ''; });
    this.tidy();
  }
  tidy() {
    const m = this.map, Q = this.tagText; if (!m || !Q) return; const [e, n] = this.en, w = this.el.clientWidth, h = this.el.clientHeight, { prec, truth } = this.d, side = Math.abs(e) > Math.abs(n) && Math.abs(e) > 12 && w > 700, v = this.target(), z = this.arrived ? m.getZoom() : v.zoom, k = 512 * 2 ** z / (2 * Math.PI * R * Math.cos(truth.lat));
    const my = l => Math.asinh(Math.tan(l * D2R)) / D2R, S = 512 * 2 ** z / 360, px = c => { if (this.arrived) { const q = m.project(c); return [q.x, q.y]; } return [w / 2 + (c[0] - v.center[0]) * S, h / 2 - (my(c[1]) - my(v.center[1])) * S]; }, P = Q.map(q => px(q.at));
    const c = Math.cos(prec.th), s = Math.sin(prec.th), A = prec.A * k, B = prec.B * k, ex = Math.hypot(A * c, B * s), ey = Math.hypot(A * s, B * c), ring = Array.from({ length: 48 }, (_, i) => { const a = i * Math.PI / 24, X = A * Math.cos(a), Y = B * Math.sin(a); return [P[1][0] + X * c - Y * s, P[1][1] - X * s - Y * c]; });
    const inE = (x, y) => { const X = x - P[1][0], Y = P[1][1] - y; return ((X * c + Y * s) / A) ** 2 + ((-X * s + Y * c) / B) ** 2 < 1; }, over = r => ring.some(q => q[0] > r[0] && q[0] < r[2] && q[1] > r[1] && q[1] < r[3]) || inE(r[0], r[1]) || inE(r[2], r[1]) || inE(r[0], r[3]) || inE(r[2], r[3]) || inE((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
    const NEAR = { left: 14, right: 14, top: 28, bottom: 14 }, rect = (i, a, d) => { const [x, y] = P[i], q = Q[i], X = a === 'left' ? x + d : a === 'right' ? x - d - q.w : x - q.w / 2, Y = a === 'top' ? y + d : a === 'bottom' ? y - d - q.h : y - q.h / 2; return [X, Y, X + q.w, Y + q.h]; }, hit = (a, b, g = 3) => a[0] < b[2] + g && a[2] > b[0] - g && a[1] < b[3] + g && a[3] > b[1] - g;
    const f = this.el.getBoundingClientRect(), fixed = [...this.el.parentElement.querySelectorAll('#legend,#mz')].map(q => q.getBoundingClientRect()).filter(q => q.width).map(q => [q.left - f.left, q.top - f.top, q.right - f.left, q.bottom - f.top]), low = h - 30;
    const sa = side ? (e < 0 ? 'left' : 'right') : n < 0 ? 'bottom' : 'top', other = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }, turn = a => [a, ...(a === 'left' || a === 'right' ? ['top', 'bottom'] : ['right', 'left']), other[a]], dot = i => [P[i][0] - 9, P[i][1] - 9, P[i][0] + 9, P[i][1] + 9];
    const list = (i, a0, far) => turn(a0).flatMap((a, j) => [NEAR[a], ...(far ? [Math.max(NEAR[a], (a === 'left' || a === 'right' ? ex : ey) + 7)] : [])].map(d => { const r = rect(i, a, d); return { a, d, r, clear: !over(r), cost: (r[0] < 4 || r[2] > w - 4 || r[1] < 4 || r[3] > low ? 100 : 0) + (hit(r, dot(1 - i), 0) ? 60 : 0) + (fixed.some(b => hit(r, b)) ? 40 : 0) + (over(r) ? (i ? 20 : 10) : 0) + j + d / 400 }; }));
    let best = null; for (const s of list(0, sa, false)) for (const y of list(1, other[sa], true)) { const cost = s.cost + y.cost + (hit(s.r, y.r) ? 60 : 0); if (!best || cost < best.cost) best = { cost, s, y, clear: y.clear }; }
    this.best = best; const put = [best.s, best.y].map(o => [o.a, o.d]), key = put.map(q => q[0] + Math.round(q[1])).join(); this.clear = best.clear; if (key === this.key) return; this.key = key; for (const t of this.tags) t.remove();
    this.tags = Q.map((q, i) => { const [a, d] = put[i]; q.anchor = a; q.off = { left: [d, 0], right: [-d, 0], top: [0, d], bottom: [0, -d] }[a]; return new this.M.Marker({ element: q.el, anchor: a, offset: q.off }).setLngLat(q.at).addTo(m); });
  }
  drawGrid() {
    const m = this.map; if (!this.grid || !m?.getSource('grid')) return; const c = m.getCenter(), w = this.el.clientWidth, h = this.el.clientHeight, mpp = 2 * Math.PI * R * Math.cos(c.lat * D2R) / 512 / 2 ** m.getZoom(), s = nice(110 * mpp), t = this.d.truth, g = { lat: t.lat, lon: t.lon }; if (s > 5e5) { m.getSource('grid').setData(FC()); return; }
    const dl = c.lng * D2R - t.lon, e0 = (dl - 2 * Math.PI * Math.round(dl / 2 / Math.PI)) * Math.cos(t.lat) * R, n0 = (c.lat * D2R - t.lat) * R, X = w * mpp, Y = h * mpp, F = []; for (let e = Math.ceil((e0 - X) / s) * s; e < e0 + X; e += s) F.push(feat('LineString', [shift(g, e, n0 - Y), shift(g, e, n0 + Y)])); for (let n = Math.ceil((n0 - Y) / s) * s; n < n0 + Y; n += s) F.push(feat('LineString', [shift(g, e0 - X, n), shift(g, e0 + X, n)]));
    m.getSource('grid').setData(FC(F)); if (this.arrived) this.on.note(`No connection to the street map. The positions are drawn on a metric grid: each square is ${s >= 1000 ? s / 1000 + ' km' : s + ' m'}.`);
  }
  idle() { if (this.d === this.d0 && this.kind === 'vector' && this.map.getZoom() >= 14.5 && !this.found) { this.found = this.where(); if (this.found) this.on.place(this.found); } if (this.d === this.d0) this.on.snap(); }
  /** What the measured position falls on, from the map data. */
  where() {
    const m = this.map, g = this.d0.got, k = Math.cos(g.lat) * R * D2R, x0 = g.lon / D2R, y0 = g.lat / D2R, X = c => [(c[0] - x0) * k, (c[1] - y0) * R * D2R], q = (l, f) => m.querySourceFeatures('osm', { sourceLayer: l, ...(f ? { filter: f } : {}) });
    const inside = r => { let s = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = X(r[i]), b = X(r[j]); if ((a[1] > 0) !== (b[1] > 0) && 0 < (b[0] - a[0]) * -a[1] / (b[1] - a[1]) + a[0]) s = !s; } return s; };
    const polys = f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [], hit = (l, f) => q(l, f).some(o => polys(o).some(p => inside(p[0]) && !p.slice(1).some(inside)));
    let best = null; for (const f of q('transportation_name')) { const n = f.properties['name:latin'] || f.properties.name, L = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : []; if (!n) continue; for (const l of L) for (let i = 1; i < l.length; i++) { const a = X(l[i - 1]), b = X(l[i]), dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a[0] + u * dx, a[1] + u * dy); if (!best || d < best.d) best = { d, n }; } }
    const on = hit('building') ? 'building' : hit('water') ? 'water' : hit('landcover', cls('grass', 'wood')) || hit('park') ? 'green' : 'open'; return best && best.d < 400 ? { on, name: best.n, d: best.d } : on === 'open' ? null : { on };
  }
  /** Picture of the current view, 2:1, with labels, scale and attribution: used for printing. */
  picture() {
    const m = this.map; if (!m) return null; const c = m.getCanvas(), w = this.el.clientWidth, h = this.el.clientHeight, cw = Math.min(w, h * 2), ch = cw / 2, s = 1500 / cw, o = document.createElement('canvas'), x = o.getContext('2d'), k = c.width / w; o.width = 1500; o.height = 750;
    x.drawImage(c, (w - cw) / 2 * k, (h - ch) / 2 * k, cw * k, ch * k, 0, 0, 1500, 750); const F = 25;
    for (const q of this.tagText || []) { const p = m.project(q.at), X = (p.x - (w - cw) / 2) * s, Y = (p.y - (h - ch) / 2) * s, t = q.a + (q.b ? ', ' + q.b : ''); x.font = `600 ${F}px Figtree, sans-serif`; const tw = x.measureText(t).width + 24, H = 42, a = q.anchor, ox = q.off[0] * s, oy = q.off[1] * s, L = a === 'left' ? X + ox : a === 'right' ? X + ox - tw : X - tw / 2, T = a === 'top' ? Y + oy : a === 'bottom' ? Y + oy - H : Y - H / 2; x.fillStyle = '#fffdf7f2'; x.strokeStyle = q.col; x.lineWidth = 3; x.beginPath(); x.roundRect(Math.max(6, Math.min(1494 - tw, L)), T, tw, H, 8); x.fill(); x.stroke(); x.fillStyle = INK; x.textBaseline = 'middle'; x.fillText(t, Math.max(6, Math.min(1494 - tw, L)) + 12, T + H / 2 + 1); }
    const mpp = 2 * Math.PI * R * Math.cos(m.getCenter().lat * D2R) / 512 / 2 ** m.getZoom() / s, u = nice(300 * mpp), px = u / mpp; x.fillStyle = '#fffdf7d8'; x.fillRect(0, 686, px + 60, 64); x.strokeStyle = x.fillStyle = INK; x.lineWidth = 3; x.beginPath(); x.moveTo(30, 718); x.lineTo(30, 732); x.lineTo(30 + px, 732); x.lineTo(30 + px, 718); x.stroke(); x.font = `600 22px Figtree, sans-serif`; x.textBaseline = 'alphabetic'; x.fillText(u >= 1000 ? u / 1000 + ' km' : u + ' m', 40, 718);
    if (!this.grid) { x.font = '20px Figtree, sans-serif'; const t = this.kind === 'raster' ? '© OpenStreetMap contributors' : 'OpenFreeMap © OpenMapTiles, data from OpenStreetMap', tw = x.measureText(t).width; x.fillStyle = '#fffdf7d8'; x.fillRect(1500 - tw - 24, 714, tw + 24, 36); x.fillStyle = INK; x.fillText(t, 1500 - tw - 12, 739); }
    try { return o.toDataURL('image/jpeg', .9); } catch { return null; }
  }
}
