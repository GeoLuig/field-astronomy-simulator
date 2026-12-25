// The line "Night" of the first page: tonight, a night of the 1970s or a chosen date, for the three stations.
import * as N from './night.js';
import { CFG } from './config.js';
import { D2R, DAY } from './astro.js';
import { day, utc } from './format.js';

const $ = id => document.getElementById(id), iso = ms => new Date(ms).toISOString().slice(0, 10), hm = ms => utc(ms, 0).slice(0, 5), MIN = 6e4;
/** Today, inside the dates of the simulator. */
export const today = () => Math.max(N.A0, Math.min(N.A1 + DAY / 2, Date.now()));

export class NightLine {
  /** on(): the choice has changed. */
  constructor(on) {
    Object.assign(this, { on, kind: 'tonight', date: null, tod: null, key: '' }); const d = $('when-i'), t = $('when-t'); d.min = CFG.dateMin; d.max = CFG.dateMax; // tod: minute of the UTC day written by hand
    for (const b of document.querySelectorAll('#when [data-n]')) b.onclick = () => { this.set(b.dataset.n); };
    for (const e of ['input', 'change']) { d.addEventListener(e, () => { const v = N.parseDate(d.value); if (v === this.date || (Number.isNaN(v) && Number.isNaN(this.date))) return; this.date = v; on(); }); t.addEventListener(e, () => { const m = /^(\d\d):(\d\d)/.exec(t.value), v = m ? m[1] * 60 + +m[2] : null; if (v === null || v === this.shown) return; this.tod = v; on(); }); }
  }
  set(kind) { this.kind = kind; for (const b of document.querySelectorAll('#when [data-n]')) b.setAttribute('aria-pressed', b.dataset.n === kind); this.on(); }
  /** The night of the choice, or null with a message that says why and, when it can, offers what to use instead.
   *  where: milan, unknown, own; own: { lat, lon, name } or null while the place is missing. */
  night(where, own, cond) {
    const msg = $('when-msg'), at = $('when-at'), i = $('when-i'), t = $('when-t'), now = today(), secret = where === 'unknown', place = secret ? null : where === 'own' ? own : { station: 0 }, key = JSON.stringify([where, own?.lat, own?.lon]);
    if (key !== this.key) { this.key = key; this.tod = null; } msg.textContent = at.textContent = ''; $('when-d').hidden = this.kind !== 'date'; $('when-tb').hidden = secret || !place;
    const say = (text, u, f) => { msg.textContent = text; if (u) { const b = document.createElement('button'); b.type = 'button'; b.className = 'soft'; b.textContent = `Use ${u}`; b.onclick = f; msg.append(b); } return null; };
    const light = sky => { const d = sky.lat / D2R; return `At ${Math.abs(d).toFixed(0)}° ${d < 0 ? 'south' : 'north'} the summer night stays too bright for the stars. Choose another date, or check the place.`; };
    const near = date => { const d = N.bestDate(N.skyOf(place), date, cond); return [d && day(d), () => { this.date = d; this.tod = null; this.set('date'); i.focus({ preventScroll: true }); }]; };
    if (this.kind === 'seventies') return secret ? N.assignedNight(cond) : place && N.randomNight(place, cond);
    if (this.kind === 'tonight') {
      if (secret) return N.assigned(p => N.tonightNight(p, now, cond)); if (!place) return null;
      return N.tonightNight(place, now, cond) || say(N.tonight(N.skyOf(place), now).start ? 'Too few stars can be seen here tonight.' : light(N.skyOf(place)), ...near(N.eveningOf(N.skyOf(place), now)));
    }
    this.date ??= place ? N.eveningOf(N.skyOf(place), now) : Math.floor(now / DAY) * DAY; if (!Number.isNaN(this.date) && N.parseDate(i.value) !== this.date) i.value = iso(this.date);
    if (!(this.date >= N.A0 && this.date <= N.A1)) return say(`Choose a date from ${day(N.A0)} to ${day(N.A1)}.`);
    if (secret) { at.textContent = 'The hour is chosen at random, so that it does not reveal the place.'; return N.assigned(p => N.drawnNight(p, this.date, cond)) || say('No town has a good sky on this night.'); }
    if (!place) return null; const sky = N.skyOf(place), h = N.darkHours(sky, this.date); if (!h) return say(light(sky), ...near(this.date));
    const best = N.openingOf(sky, this.date, cond).start; if (!best) return say('Too few stars can be seen here on this night.', ...near(this.date));
    let s = best; if (this.tod !== null) { const noon = Math.ceil(N.noonOf(sky, this.date) / MIN) * MIN; s = Math.floor(noon / DAY) * DAY + this.tod * MIN; if (s < noon) s += DAY; } // the instant with that UTC time between noon and noon of the place
    this.shown = Math.round(s % DAY / MIN); if (t.value !== hm(s)) t.value = hm(s);
    const lit = !N.isDark(sky, s), use = () => { this.tod = null; this.on(); t.focus({ preventScroll: true }); }; at.textContent = `${lit || Math.floor(s / DAY) * DAY !== this.date ? day(s) : ''}${lit ? `, ${sky.sunAlt(s) > -.015 ? 'by day' : 'in twilight'}` : ''}${lit || Math.floor(s / DAY) * DAY !== this.date ? '. ' : ''}${h.dawn - h.dusk > DAY - 2 * MIN ? 'Dark all day long.' : `Dark from ${hm(h.dusk)} to ${hm(h.dawn)} UTC.`}`;
    if (!lit && s > N.entry(h)[1]) return say(`Less than ${CFG.minLeftMin} minutes of darkness are left at this hour.`, `${hm(best)} UTC`, use);
    if (!lit && N.quadrants(N.available(sky, s, cond)) < 3) return say('Too few stars can be seen at this hour.', `${hm(best)} UTC`, use);
    const n = N.makeNight({ ...place, start: s, cond }); return n.begin ? n : say('No dark night follows this hour here.', `${hm(best)} UTC`, use);
  }
}
