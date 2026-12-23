// What a fight does to one who is on foot (gfx/walk.js): how much he can still bear, where the blow came from, and what one sees of it.
//
//   strike(from, much) ─▶ the head is thrown aside, a mark shows whence, the rim of the picture reddens ─▶ true: that was too much, he goes down
//   after CALM seconds without a blow he recovers by himself. Nobody dies here: whoever goes down comes to and gets up again
//   mark(head): one's own shot has struck somebody
import { clamp } from './geo.js?v=15';
import { ear } from './ear.js';

const REST = 4, MEND = 0.3, LOW = 0.45;                  // seconds without a blow; of the whole a second; below it the heart is heard
const STILL = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const CSS = `.afoot-veil{position:fixed;inset:0;z-index:2;pointer-events:none;opacity:0}#afoot-red{background:radial-gradient(ellipse at center,#5a060000 42%,#6d0a04a8 82%,#3d0300e6 100%)}#afoot-dark{z-index:3;background:#000}
.afoot-from{position:fixed;z-index:3;width:260px;height:260px;margin:-130px;pointer-events:none;overflow:visible;filter:drop-shadow(0 0 3px #0008)}.afoot-from path{fill:#e2412c}
#afoot-mark{position:fixed;z-index:3;width:30px;height:30px;margin:-15px;pointer-events:none;opacity:0;overflow:visible;filter:drop-shadow(0 0 1.500px #000)}#afoot-mark path{stroke:#fff;stroke-width:2.200;stroke-linecap:round;fill:none}#afoot-mark.head path{stroke:#ffc95c}`;
const svg = (box, d) => { const s = document.createElement('div'); s.innerHTML = `<svg viewBox="${box}" width="100%" height="100%" style="overflow:visible"><path d="${d}"/></svg>`; return s; };

export class Hurt {
  constructor() {
    Object.assign(this, { life: 1, rest: 0, flash: 0, beat: 0, pitch: 0, roll: 0, vp: 0, vr: 0, from: [], lit: 0, big: 1 }); const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
    const veil = id => { const el = document.createElement('div'); el.id = id; el.className = 'afoot-veil'; document.body.append(el); return el; }; this.red = veil('afoot-red'); this.dark = veil('afoot-dark'); this.cross = svg('0 0 30 30', 'M4 4l6 6M26 4l-6 6M4 26l6-6M26 26l-6-6'); this.cross.id = 'afoot-mark'; document.body.append(this.cross);
  }
  /** all is well again, at once */
  clear() { this.life = 1; this.rest = this.flash = this.pitch = this.roll = this.vp = this.vr = this.lit = 0; for (const f of this.from) f.el.remove(); this.from = []; for (const el of [this.red, this.dark, this.cross]) el.style.opacity = 0; }
  /** from: {x, z} of whoever shot, in metres; side, ahead: where that lies from him, -1 .. 1 */
  strike(from, much, side, ahead) {
    this.life = Math.max(0, this.life - much); this.rest = 0; this.flash = 1; if (!STILL) { this.vp += (0.25 + 0.55 * ahead) * (0.7 + much); this.vr -= side * 1.1 * (0.7 + much); }
    ear('struck', { pan: side * 0.6 }); if (this.life < LOW) ear('ringing'); const old = this.from.length > 3 && this.from.shift(); if (old) old.el.remove();
    const el = svg('-130 -130 260 260', 'M-33-112Q0-129 33-112Q0-118-33-112Z'); el.className = 'afoot-from'; document.body.append(el); this.from.push({ ...from, el, t: 0 }); return this.life <= 0;
  }
  /** a shot goes past close by: one flinches */
  shy(side) { if (!STILL) { this.vr += (side < 0 ? -1 : 1) * 0.16; this.vp -= 0.10; } }
  mark(head) { this.lit = 1; this.big = head ? 1.5 : 1.15; this.cross.classList.toggle('head', !!head); ear(head ? 'head' : 'mark'); }
  /** p, yaw: where he stands and looks; c: the picture's middle; dark: 0 .. 1, his eyes are shut */
  tick(dt, p, yaw, c, dark = 0) {
    this.rest += dt; if (this.rest > REST) this.life = Math.min(1, this.life + MEND * dt); this.flash *= Math.exp(-dt * 3.2);
    for (let n = Math.ceil(dt / 0.012), h = dt / n; n--;) { this.vp += (-210 * this.pitch - 19 * this.vp) * h; this.vr += (-210 * this.roll - 19 * this.vr) * h; this.pitch += this.vp * h; this.roll += this.vr * h; }
    const low = clamp((LOW - this.life) / LOW, 0, 1); this.beat -= dt; if (low > 0 && !dark && this.beat <= 0) { this.beat = 1.05 - 0.4 * low; ear('heart', { gain: 0.5 + low }); this.pulse = 1; } this.pulse = (this.pulse || 0) * Math.exp(-dt * 5);
    const see = (el, v) => { const o = v < 0.004 ? '0' : v.toFixed(3); if (el.o !== o) { el.o = o; el.style.opacity = o; } }; see(this.red, clamp((1 - this.life) * 0.75 + this.flash * 0.55 + this.pulse * low * 0.2, 0, 1)); see(this.dark, dark);
    for (const f of [...this.from]) { f.t += dt; if (f.t > 1.8) { f.el.remove(); this.from.splice(this.from.indexOf(f), 1); continue; } const x = f.x - p.x, z = f.z - p.z, s = Math.sin(yaw), k = Math.cos(yaw), a = Math.atan2(x * k - z * s, -x * s - z * k); f.el.style.left = c[0] + 'px'; f.el.style.top = c[1] + 'px'; f.el.style.transform = `rotate(${a.toFixed(3)}rad) scale(${(1 + 0.25 * Math.exp(-f.t * 14)).toFixed(3)})`; f.el.style.opacity = Math.min(1, (1.8 - f.t) * 1.6).toFixed(2); }
    if (this.lit > 0) { this.lit = Math.max(0, this.lit - dt * 3.4); this.cross.style.left = c[0] + 'px'; this.cross.style.top = c[1] + 'px'; this.cross.style.transform = `scale(${(this.big * (0.85 + 0.35 * this.lit ** 3)).toFixed(3)})`; see(this.cross, Math.min(1, this.lit * 2)); }
  }
}
