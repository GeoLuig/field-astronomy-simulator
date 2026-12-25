// Geographic coordinates written by hand: decimal degrees, or degrees, minutes and seconds, with a letter or a sign, with a point or a decimal comma.
import { CFG } from './config.js';
const tidy = t => t.replace(/[′’‘´`ʹ]/g, "'").replace(/[″“”ʺ]|''/g, '"').replace(/[º˚]/g, '°').replace(/[−–]/g, '-').replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/\b(latitude|longitude|lat|lon|lng|long)\b\.?\s*[:=]?/gi, ' ').replace(/^[\s([]+|[\s)\],;]+$/g, '').toUpperCase();
const NUM = '(\\d+(?:[.,]\\d+)?)', RE = new RegExp(`^([+-]?)\\s*${NUM}(?:\\s*[°:]\\s*|\\s+|$)(?:${NUM}(?:\\s*[':]\\s*|\\s+|$)(?:${NUM}\\s*"?)?)?$`), val = t => t === undefined ? 0 : +t.replace(',', '.');
/** One coordinate. axis: 'lat' or 'lon'. Returns { v (degrees, 6 decimals), dms (written with minutes) } or { error }; error 'form' means that it is not a coordinate. */
export function parseCoord(text, axis) {
  let t = tidy(text), s = 1; const L = axis === 'lat' ? 'NS' : 'EW', how = { error: 'form', say: axis === 'lat' ? 'Write it as 45.478 or 45 28 41 N.' : 'Write it as 9.2262 or 9 13 34 E.' };
  const l = /^([NSEW])\s*(.*)$/.exec(t) || (m => m && [0, m[2], m[1]])(/^(.*?)\s*([NSEW])$/.exec(t)); if (l) { if (!L.includes(l[1])) return { error: 'form', say: axis === 'lat' ? 'The latitude is north or south: N or S.' : 'The longitude is east or west: E or W.' }; if (/^[+-]/.test(l[2])) return how; t = l[2]; if (l[1] === L[1]) s = -1; }
  const m = RE.exec(t); if (!m) return how; const [, sg, d, mi, se] = m; if ((mi !== undefined && /[.,]/.test(d)) || (se !== undefined && /[.,]/.test(mi))) return how; if (val(mi) >= 60 || val(se) >= 60) return { error: 'form', say: 'Minutes and seconds go up to 59.' };
  const v = s * (sg === '-' ? -1 : 1) * (val(d) + val(mi) / 60 + val(se) / 3600);
  if (axis === 'lat' && (v < CFG.ownLatMin || v > CFG.ownLatMax)) return { error: 'range', say: `Choose a latitude between ${-CFG.ownLatMin}° south and ${CFG.ownLatMax}° north.` }; if (axis === 'lon' && Math.abs(v) > 180) return { error: 'range', say: 'The longitude goes from 180° west to 180° east.' };
  return { v: Math.round(v * 1e6) / 1e6 + 0, dms: mi !== undefined };
}
/** A whole pair, as copied from a map: [latitude, longitude] as texts, or null when the text is a single coordinate. */
export function splitPair(text) {
  const t = tidy(text), ok = (a, b) => { if (/[EW]/.test(a) || /[NS]/.test(b)) [a, b] = [b, a]; a = a.trim().replace(/,$/, ''); b = b.trim(); return a && b && parseCoord(a, 'lat').error !== 'form' && parseCoord(b, 'lon').error !== 'form' ? [a, b] : null; };
  let m = /^([^;\n\t]+)[;\n\t]+([^;\n\t]+)$/.exec(t) || /^(.*?\d.*?[NSEW])[\s,]*(.*\d.*[NSEW])$/.exec(t) || /^([NSEW].*?\d[^NSEW]*?)[\s,]*([NSEW].*\d.*)$/.exec(t) || /^([^,]*(?:,\d+)?),\s+(.+)$/.exec(t); let r = m && ok(m[1], m[2]); if (r) return r;
  const c = t.split(','); if (c.length === 2 && (/[.°'"]/.test(c[0]) && /[.°'"]/.test(c[1]))) return ok(c[0], c[1]); if (c.length === 4) return ok(c[0] + ',' + c[1], c[2] + ',' + c[3]);
  m = /^([+-]?\d+[.,]\d+)°?\s+([+-]?\d+[.,]\d+)°?$/.exec(t); return m ? ok(m[1], m[2]) : null;
}
export const decimal = v => v.toFixed(6);
