// Split-second chronograph of the observer: the dark hand runs, the red one stops at a mark and then catches up.
import { mod } from './astro.js';
const N = 'http://www.w3.org/2000/svg', pol = (a, r) => `${(100 + r * Math.sin(a * Math.PI / 180)).toFixed(1)} ${(112 - r * Math.cos(a * Math.PI / 180)).toFixed(1)}`;
export class Chronograph {
  constructor(box) {
    const ticks = Array.from({ length: 120 }, (_, i) => `M${pol(i * 3, 74)}L${pol(i * 3, i % 10 ? i % 2 ? 71 : 68 : 63)}`).join(''), nums = Array.from({ length: 12 }, (_, i) => { const [x, y] = pol((i + 1) * 30, 53).split(' '); return `<text x="${x}" y="${+y + 4.5}">${(i + 1) * 5}</text>`; }).join('');
    const sub = Array.from({ length: 10 }, (_, i) => { const a = i * 36 * Math.PI / 180; return `M${(100 + 15 * Math.sin(a)).toFixed(1)} ${(139 - 15 * Math.cos(a)).toFixed(1)}l${(-3 * Math.sin(a)).toFixed(1)} ${(3 * Math.cos(a)).toFixed(1)}`; }).join('');
    box.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 200 206" aria-hidden="true"><defs><linearGradient id="cm" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e4ece7"/><stop offset=".45" stop-color="#8fa39a"/><stop offset="1" stop-color="#4b5d57"/></linearGradient></defs>
<rect x="91" y="2" width="18" height="18" rx="4" fill="url(#cm)"/><rect x="149" y="22" width="14" height="16" rx="4" fill="#c8372d" transform="rotate(38 156 30)"/><circle cx="100" cy="112" r="90" fill="url(#cm)"/><circle cx="100" cy="112" r="81" fill="#2a3a39"/><circle cx="100" cy="112" r="78" fill="#f6f1e2"/>
<path d="${ticks}" stroke="#26343a" stroke-width="1.3"/><g font="600 13px Figtree" fill="#26343a" text-anchor="middle" style="font:600 13px Figtree,sans-serif">${nums}</g><circle cx="100" cy="139" r="17" fill="#ebe4d0"/><path d="${sub}" stroke="#26343a" stroke-width="1"/>
<path class="mi" d="M100 142V126" stroke="#26343a" stroke-width="1.8"/><path class="sp" d="M100 126V42" stroke="#c8372d" stroke-width="1.8"/><path class="se" d="M100 128V40" stroke="#15262c" stroke-width="2.4"/><circle cx="100" cy="112" r="5" fill="#15262c"/></svg>`);
    this.se = box.querySelector('.se'); this.sp = box.querySelector('.sp'); this.mi = box.querySelector('.mi'); this.split = 0;
  }
  mark(ms) { this.split = ms; }
  draw(ms) {
    const a = mod(ms / 1000, 60) * 6, d = ms - this.split; let b = a;
    if (d >= 0 && d < 2600) { const q = mod(this.split / 1000, 60) * 6, k = Math.max(0, (d - 2200) / 400); b = q + mod(a - q, 360) * k; }
    this.se.setAttribute('transform', `rotate(${a.toFixed(2)} 100 112)`); this.sp.setAttribute('transform', `rotate(${b.toFixed(2)} 100 112)`); this.mi.setAttribute('transform', `rotate(${(mod(ms / 60000, 10) * 36).toFixed(2)} 100 139)`);
  }
}
