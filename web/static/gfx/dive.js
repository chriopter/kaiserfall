// The hand on the zoom: every notch of the wheel the same factor, with a little swing, towards the place under the pointer;
// that place stays under it, and turning back leads the same way out. Two keys fly the whole way down and up. Plus the scale:
// a bar of true length and the height above the ground.
//
//   wheel ─▶ goal (a distance) ─▶ tick(): a spring draws the view after it, so that notch upon notch becomes one even speed; eye and target move on rays through the place held, until the goal is reached
//
// === hold ===  === scale ===
import * as THREE from '../vendor/three.module.min.js';
import { clamp } from './geo.js?v=15';

const NOTCH = 0.0026, SPRING = 13, FLIGHT = 3.4;         // doublings a wheel unit; how taut the spring is that follows the goal; doublings a second in flight

// === hold ===
export class Dive {
  /** near: gfx/near.js; limits() -> [nearest, farthest] distance in units */
  constructor(camera, controls, near, limits, waits = () => false) { Object.assign(this, { camera, controls, near, limits, waits, goal: null, hold: new THREE.Vector3(), speed: 0, pull: 0, flying: false, x: 0, y: 0, was: 0, stuck: 0, meant: 0 }); this._ray = new THREE.Raycaster(); this._p = new THREE.Vector3(); this._q = new THREE.Vector3(); this._at = new THREE.Vector3(); }
  // was, meant: the last distance and the last step: whether the ground lets one through
  get dist() { return this.camera.position.distanceTo(this.controls.target); }
  /** where a ray meets the ground as it is seen, or null (the sky) */
  hit(ray, out = this._p) {
    const { origin: o, direction: d } = ray, { near } = this, dist = this.dist; let t = 0, step = dist * 0.02, last = 0;
    for (let i = 0; i < 160; i++) {
      last = t; t += step; step *= 1.07; out.copy(d).multiplyScalar(t).add(o); if (d.y >= 0 && out.y > near.ceiling) return null;
      if (out.y > near.groundY(out.x, out.z)) continue;
      let lo = last, hi = t; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; out.copy(d).multiplyScalar(m).add(o); if (out.y > near.groundY(out.x, out.z)) lo = m; else hi = m; }
      return out.copy(d).multiplyScalar(hi).add(o);
    }
    return null;
  }
  /** the place under a point of the window (its own measure -1 .. 1) */
  under(x, y, out = this._p) { this.camera.updateMatrixWorld(); this._ray.setFromCamera({ x, y }, this.camera); return this.hit(this._ray.ray, out); }
  /** the same in a rough way: where the ray meets the level `y`, then the ground's own height there */
  glance(x, y, level) {
    this._ray.setFromCamera({ x, y }, this.camera); const { origin: o, direction: d } = this._ray.ray; if (d.y > -0.02) return null; const p = this._p;
    for (let k = 0; k < 2; k++) { p.copy(d).multiplyScalar((level - o.y) / d.y).add(o); if (!k) level = Math.min(o.y, this.near.groundY(p.x, p.z)); } return p;
  }
  /** the same for the zoom: in the sky or far off it is the ground that way, twice as far as one looks now at most */
  aim(x, y) {
    const { hold, camera } = this, o = camera.position, far = 2 * this.dist; if (!this.under(x, y, hold) || hold.distanceTo(o) > far) { const d = this._ray.ray.direction, k = far * 0.85 / Math.max(1e-9, Math.hypot(d.x, d.z)); hold.set(o.x + d.x * k, 0, o.z + d.z * k); hold.y = this.near.groundY(hold.x, hold.z); }
    this._at.copy(hold).project(camera);
  }
  /** after the view has tilted: the place held back to where it was in the picture */
  keep() {
    if (this.goal === null) return; const { hold, camera, controls } = this, p = this._q; camera.updateMatrixWorld(); this._ray.setFromCamera(this._at, camera); const { origin: o, direction: d } = this._ray.ray; if (d.y > -0.02) return;
    p.copy(d).multiplyScalar((hold.y - o.y) / d.y).add(o); const dx = hold.x - p.x, dz = hold.z - p.z; if (Math.hypot(dx, dz) > this.dist * 0.5) return; camera.position.x += dx; camera.position.z += dz; controls.target.x += dx; controls.target.z += dz;
  }
  wheel(units, x, y) {
    const [lo, hi] = this.limits(), held = this.goal !== null && !this.flying && Math.hypot(x - this.x, y - this.y) < 0.004; this.flying = false; if (!held) { this.x = x; this.y = y; }
    this.goal = clamp((this.goal ?? this.dist) * 2 ** (clamp(units, -400, 400) * NOTCH), lo, hi);
    if (!held) this.aim(x, y);                          // the place held stays under the pointer: it is looked for anew only when that has moved (a trackpad sends a hundred of these a second)
  }
  /** two fingers: at once, by the factor they have moved */
  pinch(factor, x, y) {
    const [lo, hi] = this.limits(), dist = this.dist; this.stop(); this.aim(x, y);
    this._scale(clamp(dist * factor, lo, hi) / dist);
  }
  _scale(s) { const { camera, controls, hold } = this; camera.position.sub(hold).multiplyScalar(s).add(hold); controls.target.sub(hold).multiplyScalar(s).add(hold); }
  /** the whole way: down to the ground under (x, y), or up to the overview */
  fly(down, x = 0, y = 0) { const [lo, hi] = this.limits(); if (down) this.aim(x, y); else { this.hold.copy(this.controls.target); this._at.copy(this.hold).project(this.camera); } this.goal = down ? lo : hi; this.down = down; this.flying = true; this.speed = 0; }
  stop() { this.goal = null; this.flying = false; this.pull = this.meant = this.stuck = 0; }
  /** -> whether the view is moving */
  tick(dt) {
    if (this.goal === null) return false;
    if (this.flying && this.down) this.goal = this.limits()[0];
    this.hold.y = this.near.groundY(this.hold.x, this.hold.z);      // the heights change with the distance: the place held stays on the ground
    const dist = this.dist, way = Math.log2(this.goal / dist);
    // the ground holds the eye up: there the way ends
    this.stuck = this.meant && Math.abs(Math.log2(dist / this.was)) < 0.25 * Math.abs(this.meant) ? this.stuck + 1 : 0; this.was = dist;
    if (this.flying && this.down && this.waits() && Math.abs(way) < 0.004) { this.meant = this.stuck = 0; return true; }      // below it is not ready yet: he hovers until it is
    if (Math.abs(way) < 0.004 && Math.abs(this.pull) < 0.15 || this.stuck > 8) { this.stop(); return false; }
    // critically damped, reckoned exactly: the same way at 60 and at 144 pictures a second. Turned round, it turns at once; it never swings past its goal
    if (this.pull * way < 0) this.pull = 0;
    const e = Math.exp(-SPRING * dt), t = (this.pull - SPRING * way) * dt; let by = way + (t - way) * e; this.pull = (this.pull - SPRING * t) * e; if (Math.abs(by) > Math.abs(way)) by = way;
    if (this.flying) { this.speed = Math.min(FLIGHT, this.speed + dt * 2.5, 0.35 + Math.abs(way) * 1.6); by = Math.sign(way) * Math.min(Math.abs(way), this.speed * dt); this.pull = by / Math.max(dt, 1e-3); }
    this.meant = by; this._scale(2 ** by);
    return true;
  }
}

// === scale ===
const FULL = [1, 2, 5], NUMBER = new Intl.NumberFormat();      // (made once: toLocaleString() makes one every time)
/** metres -> [a round length that fits, its words] */
export function round(most) { const p = 10 ** Math.floor(Math.log10(most)), n = FULL.filter(f => f * p <= most).pop() * p; return [n, words(n)]; }
export const words = m => m >= 1000 ? NUMBER.format(m >= 10000 ? Math.round(m / 1000) : +(m / 1000).toFixed(1)) + ' km' : m >= 10 ? Math.round(m) + ' m' : m >= 1 ? +m.toFixed(1) + ' m' : Math.round(m * 100) + ' cm';
export class Scale {
  /** back: [the words, what the button does] */
  constructor(back, parent = document.body) {
    const el = this.el = document.createElement('div'); el.id = 'scale'; el.hidden = true; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;pointer-events:none;color:#f2ead2;font:600 12px/1.3 system-ui,sans-serif;text-shadow:0 1px 3px #000,0 0 2px #000;font-variant-numeric:tabular-nums';
    el.innerHTML = '<i style="display:block;height:5px;border:solid #f2ead2;border-width:0 1.500px 1.500px;box-shadow:0 1px 2px #0009;margin-bottom:3px"></i><span></span>'; parent.append(el); this.bar = el.firstChild; this.text = el.lastChild; this.key = '';
    const b = this.button = document.createElement('button'); b.type = 'button'; b.id = 'climb'; b.hidden = true; b.textContent = '↥ ' + back[0]; b.onclick = () => { b.blur(); back[1](); };
    b.style.cssText = 'position:fixed;color:#f2ead2;background:rgba(10,20,30,.72);border:1px solid #b9974f;border-radius:6px;font:600 13px/1.2 system-ui,sans-serif;cursor:pointer'; parent.append(b);
  }
  /** px: metres a pixel covers where one looks; high: metres above the ground */
  show(px, high, down) {
    this._see(true, !!down);
    const [n, w] = round(px * 120), key = w + words(high) + Math.round(n / px); if (key === this.key) return; this.key = key;
    this.bar.style.width = Math.round(n / px) + 'px'; this.text.textContent = `${w}  ·  ↥ ${words(high)}`;
  }
  hide() { this._see(false, false); }
  /** written only when it changes: this is asked with every picture */
  _see(bar, button) { if (this.el.hidden === bar) this.el.hidden = !bar; if (this.button.hidden === button) this.button.hidden = !button; }
}
