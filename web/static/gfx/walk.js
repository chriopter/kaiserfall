// "Stiefel an!": one becomes a person down there, with a weapon of the time in the hands, and goes about in the land until one takes the boots off.
//
//   offer(): from HIGH metres down a button stands in the middle below (F) ─▶ enter(): from high up host.descend() first flies down to spot(), where somebody
//     stands; then the eye glides to the ground, a hop, one stands
//     keys and mouse (a finger: left half goes, right half looks; the arrows left and right turn) ─▶ drive(): the view's camera is led from here, in metres, instead of by gfx/view.js
//     click ─▶ shoot(): what flies is followed step by step, Play.hit() says what it meets, Play.blow() what that does; the right button looks over the sights,
//     C: down on one knee
//     fired(): somebody shoots back ─▶ the same flight ─▶ _near(): past the ear, or _struck() ─▶ gfx/hurt.js; too much of it: one falls, all is dark, one comes to
//     E ─▶ what stands before one: a man is spoken to, a tree shaken, a chair taken (host.use)
//   off(): Esc, F or the button: the eye rises to where one had come from, and everything belongs to the game again
//   While one is on foot no key reaches the game (a space ends no turn); its bars stand back.
//   seat(): for the table (gfx/table.js): the same eye, held by somebody else
//
// === where to ===  === walk ===
import * as THREE from '../vendor/three.module.min.js';
import { $t } from '../lang/t.js';
import { clamp, smooth } from './geo.js?v=15';
import { cue } from './fx.js?v=15';
import { FLOOR } from './rubble.js';
import { ARMS, HOLD, AIM, armOf, weapon, missile } from './arms.js';
import { ear, OWN } from './ear.js';
import { Hurt } from './hurt.js';
import { CELL, cellAt } from './patrols.js';
import { curves } from './near.js';

export const HIGH = 5000, NEAR = 45;                     // metres: from so high the boots are offered; from so near one steps down at once, else one flies there first
const EYE = 1.7, GO = 3.4, RUN = 6.8, G = 12.5, HOP = 4.7, AHEAD = 16, OUT = 4.2, FIGHT = 14, UP = new THREE.Vector3(0, 1, 0), ease = t => t * t * (3 - 2 * t), rnd = (a, b) => a + Math.random() * (b - a);
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), CALM = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const BOOT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h6.500v9.500c0 1 .6 1.500 1.600 1.900l3.600 1.300c1.500.6 2.300 1.600 2.300 3.300v1H7zM7 17.500h13.500M7 6h6.500"/></svg>';
const CSS = `#boots{position:fixed;left:50%;bottom:calc(var(--hud-h,0px) + 26px);z-index:4;transform:translate(-50%,10px);opacity:0;transition:opacity .35s,transform .35s;pointer-events:none;display:flex;align-items:center;gap:9px;padding:11px 20px 11px 16px;font:600 18px/1.1 var(--sans,sans-serif);color:#201606;background:linear-gradient(#f6d596,#e0ab58);border:1px solid #ffe3ab;border-radius:24px;box-shadow:0 4px 18px #0009;cursor:pointer}
#boots.there{opacity:1;transform:translate(-50%,0);pointer-events:auto}#boots svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.700;stroke-linejoin:round;stroke-linecap:round}#boots kbd{font:600 12px/1 var(--sans,sans-serif);padding:3px 6px;border:1px solid #20160688;border-radius:4px}
.afoot #boots{bottom:auto;top:12px;left:auto;right:12px;transform:none;font-size:15px;padding:8px 14px 8px 11px;background:#101c27d9;color:#f6ecd6;border-color:#b38a53}.afoot #boots kbd{border-color:#f6ecd666}
body:is(.afoot,.landed) :is(#bar,#hud,#hand,#scale,#climb,#tip,#overlay,#signs){transition:opacity .5s}body.afoot :is(#bar,#hud,#hand,#scale,#climb,#tip,#overlay,#signs){opacity:0!important;pointer-events:none!important}body.afoot :is(#hand,#hud,#bar) *{pointer-events:none!important}
#aim{position:fixed;z-index:3;width:18px;height:18px;margin:-9px;pointer-events:none;background:linear-gradient(#fff,#fff) 50% 0/1.500px 6px no-repeat,linear-gradient(#fff,#fff) 50% 100%/1.500px 6px no-repeat,linear-gradient(#fff,#fff) 0 50%/6px 1.500px no-repeat,linear-gradient(#fff,#fff) 100% 50%/6px 1.500px no-repeat;filter:drop-shadow(0 0 1.500px #000);opacity:.85}#aim.busy{opacity:.35}#aim.over{opacity:0}#aim.dot{width:5px!important;height:5px!important;margin:-2.500px!important;background:#fff;border-radius:50%;opacity:.8}
#afoot-say{position:fixed;left:50%;bottom:9%;z-index:3;transform:translateX(-50%);max-width:92vw;pointer-events:none;color:#f6ecd6;font:600 15px/1.4 var(--sans,sans-serif);text-align:center;text-shadow:0 1px 2px #000,0 0 7px #000;transition:opacity .6s}#afoot-use{position:fixed;z-index:3;transform:translate(-50%,26px);pointer-events:none;color:#fff;font:600 15px/1.3 var(--sans,sans-serif);text-shadow:0 1px 2px #000,0 0 6px #000;white-space:nowrap}#afoot-use kbd{font:700 13px/1 var(--sans,sans-serif);color:#201606;background:#f3cc87;border-radius:4px;padding:2px 6px;margin-right:6px}
.afoot-pad{position:fixed;z-index:4;width:72px;height:72px;border-radius:50%;border:1.500px solid #f6ecd6aa;background:#101c2788;color:#f6ecd6;font:700 20px/1 var(--sans,sans-serif);touch-action:none}#afoot-fire{right:22px;bottom:34px}#afoot-e{right:108px;bottom:22px;width:58px;height:58px}#afoot-aim{right:34px;bottom:122px;width:54px;height:54px}#afoot-stick{left:26px;bottom:30px;width:112px;height:112px;pointer-events:none;background:#101c2755}#afoot-stick i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border-radius:50%;background:#f6ecd688}`;

// === where to ===
/** a good place to land near (x, z), all in units: on land, some steps before the men of a squad that stands there, if there is one within a mile or so;
 *  in the water: the nearest land. {x, z}, or null: there is none */
export function spot(near, x, z, dist) {
  const { M, land, earth, patrols: P } = near, dry = (a, b) => { const t = land.tidAt(a, b); return t !== null && t >= 0 && earth.height(a * M, b * M) > 3 && earth.cover(a * M, b * M).river > 40; };
  if (!dry(x, z)) { const step = Math.max(250 / M, dist * 0.04); let found = false; for (let i = 1; i < 3500 && !found; i++) { const a = i * 2.4, r = step * Math.exp(i * 0.004), u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; if (dry(u, v)) { x = u; z = v; found = true; } } if (!found) return null; }
  const C = CELL, i0 = Math.floor(x * M / C), j0 = Math.floor(z * M / C); let best = null;
  for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) {
    const key = cellAt(i0 + i, j0 + j); if (!P.made.has(key)) { const q = P._make(i0 + i, j0 + j); if (q) q.born = near.U.uNow.value; P.made.set(key, q); } const q = P.made.get(key); if (!q || q.sort === 'fleet' || q.sort === 'horse') continue; let { x: sx, z: sz } = q;
    if (q.path) { const way = (q.start + q.path.v * near.U.uNow.value) % (2 * q.path.long), at = P._on(q.path, way > q.path.long ? 2 * q.path.long - way : way, {}); sx = at.x; sz = at.z; } const a = sx / M, b = (sz + 9) / M; if (!dry(a, b)) continue;
    const cost = Math.hypot(sx - x * M, sz - z * M) + (q.path ? 500 : 0) + (earth.cover(sx, sz + 9).forest > -0.1 ? 900 : 0); if (!best || cost < best.cost) best = { cost, x: a, z: b };
  }
  return best ? { x: best.x, z: best.z } : { x, z };
}

// === walk ===
export class Walk {
  /** host: play (gfx/play.js), near(), camera, controls, canvas, colour(), map, lens(k): 0 the board's glass .. 1 a person's, settle(): the view takes over again, descend(): fly down first, then enter() is called again; high(): metres from what one looks at, below(): is there a ground at all, may(), stir(), use(what): for E, what(): something else to use, or null */
  constructor(host) {
    Object.assign(this, { host, on: false, glide: null, p: new THREE.Vector3(), v: new THREE.Vector3(), yaw: 0, pitch: 0, keys: new Set(), step: 0, air: false, fall: 0, roll: 0, kick: 0, out: 0, hot: 0, safe: 0, low: 0, sight: 0, fast: 0, wide: 0, aim: false, trig: false, foot: 0, lag: [0, 0], wait: 0, way: 1, flies: [], stuck: [], seat: null, held: 0 }); this.eye = new THREE.Vector3();
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); const make = (tag, id, html = '', cls = '') => { const el = document.createElement(tag); el.id = id; el.className = cls; el.innerHTML = html; el.hidden = true; document.body.append(el); return el; };
    const touch = this.touch = !!globalThis.matchMedia?.('(pointer: coarse)').matches;
    const b = this.button = make('button', 'boots'); b.type = 'button'; b.hidden = false; b.onclick = () => { b.blur(); this.on ? this.seat ? this.seat.leave() : this.off() : this.enter(); }; this._label(); this.cross = make('div', 'aim'); this.say = make('div', 'afoot-say'); this.use = make('div', 'afoot-use');
    this.fireB = make('button', 'afoot-fire', '✦', 'afoot-pad'); this.useB = make('button', 'afoot-e', 'E', 'afoot-pad'); this.aimB = make('button', 'afoot-aim', '◎', 'afoot-pad'); this.hurt = new Hurt(); this.stick = make('div', 'afoot-stick', '<i></i>', 'afoot-pad'); this.fireB.onpointerdown = e => { e.preventDefault(); this.trig = true; this.shoot(); }; this.fireB.onpointerup = this.fireB.onpointercancel = this.fireB.onpointerleave = () => { this.trig = false; }; this.aimB.onpointerdown = e => { e.preventDefault(); this.aim = !this.aim; host.stir(); }; this.useB.onpointerdown = e => { e.preventDefault(); this._use(); };
    const at = (t, f) => addEventListener(t, f, { capture: true, passive: false }); at('keydown', e => this._key(e, true)); at('keyup', e => this._key(e, false)); at('pointerdown', e => this._down(e)); at('pointermove', e => this._move(e)); at('pointerup', e => this._up(e)); at('pointercancel', e => this._up(e)); at('mousedown', e => this._press(e, true)); at('mouseup', e => this._press(e, false)); at('contextmenu', e => { if (this.on && e.target === host.canvas) e.preventDefault(); }); at('wheel', e => { if (this.on && !this.seat && e.target === host.canvas) { e.preventDefault(); e.stopImmediatePropagation(); } });
    document.addEventListener('pointerlockchange', () => { const mine = document.pointerLockElement === host.canvas; if (mine && !this.wants) return this._unlock();      // asked for while one still stood, given when one already sat
      if (this.locked && !mine && !this.freed && this.on && !this.seat && document.hasFocus()) this.off(); this.locked = mine; this.freed = false; }); addEventListener('blur', () => { this.keys.clear(); this.aim = this.trig = false; }); addEventListener('resize', () => { this.rect = null; });
  }
  _label() { this.rect = null; this.button.innerHTML = BOOT + `<span>${this.on ? $t`Stiefel aus` : $t`Stiefel an!`}</span>` + (this.touch ? '' : `<kbd>${this.on ? 'Esc' : 'F'}</kbd>`); this.button.setAttribute('aria-label', this.on ? $t`Stiefel aus` : $t`Stiefel an!`); }
  /** the boots stand there or not */
  offer(there) { if (this.on) there = true; if (there !== this.there) { this.there = there; this.button.classList.toggle('there', there); this.rect = null; this.button.tabIndex = there ? 0 : -1; } }
  get play() { return this.host.play; }
  /** where "Stiefel aus" stands, for what must not lie under it */
  corner() { return this.on ? this.rect ||= this.button.getBoundingClientRect() : null; }

  // --- in and out ---
  /** down to where one looks; a little hop on landing. quiet: no weapon, no words (somebody led him here) */
  enter(quiet = false) {
    const { play, host } = this; if (this.on) return; if (!play.live || !quiet && host.high() > NEAR) return quiet ? undefined : host.descend(); const near = this.near = host.near(), { M } = near, t = host.controls.target, c = host.camera.position, o = play.o; this.on = true; near.afoot = true; near.U.uLens.value = 0.1; near.touch(); document.body.classList.add('afoot'); host.canvas.blur?.(); this._label(); globalThis.Event && dispatchEvent(new Event('bollwerk:film-park'));      // the film beside the game waits
    const to = _v.set(t.x * M - o.x, 0, t.z * M - o.z), yaw = Math.atan2(-(t.x - c.x), -(t.z - c.z)); this.p.set(to.x, 0, to.z); for (let i = 0; i < 24 && this._blocked(this.p.x, this.p.z, 0.5); i++) { const a = i * 2.4, r = 1 + i * 0.7; this.p.set(to.x + Math.cos(a) * r, 0, to.z + Math.sin(a) * r); } this.p.y = this.floor(this.p.x, this.p.z); this.yaw = yaw; this.pitch = -0.04; this.v.set(0, 0, 0); this.air = false; this.roll = this.fall = this.out = this.hot = this.low = this.sight = this.fast = 0; this.aim = this.trig = false; this.hurt.clear(); this.keys.clear();
    this._glide(() => this._pose(), 1.1, 1, () => { this.v.y = 2.6; this.air = true; }); if (!quiet) { this.arm(); this._lock(); this._hint(this.touch ? $t`Links gehen, rechts umsehen` : $t`WASD gehen · ⇧ rennen · Leertaste springen · C ducken · Klick schießen · rechts zielen · E ansprechen · Esc Stiefel aus`, 7); } host.stir();
  }
  /** up from the chair: one stands there, the weapon in the hands again */
  stand(x, z, turn) { this.p.set(x, this.floor(x, z), z); this.yaw = turn; this.pitch = -0.15; this.v.set(0, 0, 0); this.air = false; this.roll = 0; this._glide(() => this._pose(), 0.8, 1); this.arm(); this._lock(); }
  /** from the overview back onto the chair (gfx/table.js back()) */
  resume(seat) { const near = this.near = this.host.near(); near.on = true; near.now = curves(AHEAD / near.M, near.M); /* the ground as it is down there, before the first picture of it */ this.on = true; this.seat = seat; this.glide = null; near.afoot = true; near.U.uLens.value = 0.1; near.touch(); document.body.classList.add('afoot'); this._label(); }
  /** the eye has gone through the board: the view has its camera again, at once */
  through() { const near = this.near; this._unlock(); this.hurt.clear(); this.seat = null; this.on = false; this.glide = null; near.afoot = false; near.U.uLens.value = 1; near.touch(); document.body.classList.add('landed'); document.body.classList.remove('afoot'); setTimeout(() => document.body.classList.remove('landed'), 900); this._label(); this.keys.clear(); }
  /** the weapon of the time */
  arm() { this.disarm(); const n = this.name = armOf(this.host.map); this.A = ARMS[n]; this.gun = weapon(n, this.host.colour()); this.play.group.add(this.gun.group); this.cross.hidden = false; this.fireB.hidden = this.useB.hidden = this.stick.hidden = this.aimB.hidden = !this.touch; this.wait = 0.4; this.draw = 1; }
  disarm() { this.out = this.roll = this.dark = 0; if (this.gun) { this.play.group.remove(this.gun.group); this.gun = null; } this.cross.hidden = this.use.hidden = this.fireB.hidden = this.useB.hidden = this.aimB.hidden = this.stick.hidden = true; this.aim = this.trig = false; this.hurt.clear(); }
  /** the boots off: up again, to where the view goes on as ever. at once: nothing glides (the overview, a new board) */
  off(at = false) {
    if (!this.on) return; const { host, play } = this, near = this.near, { M } = near, o = play.o; if (this.seat) { const s = this.seat; this.seat = null; s.on = false; s.left = 60; } this.disarm(); this._unlock(); this.keys.clear(); this.say.hidden = true; for (const f of [...this.flies, ...this.stuck]) f.mesh && play.group.remove(f.mesh); this.flies = []; this.stuck = [];
    const done = () => { this.on = false; this.glide = null; near.afoot = false; near.U.uLens.value = 1; near.touch(); document.body.classList.remove('afoot'); this._label(); host.lens(0); host.settle(); }; if (at) return done();
    const d = 30, phi = 1.16, x = this.p.x, z = this.p.z, y = this.floor(x, z), eye = new THREE.Vector3(x + Math.sin(this.yaw) * Math.sin(phi) * d, y + Math.cos(phi) * d, z + Math.cos(this.yaw) * Math.sin(phi) * d); eye.y = Math.max(eye.y, this.floor(eye.x, eye.z) + 2.5); const m = new THREE.Matrix4().lookAt(eye, _v.set(x, y, z), UP), q = new THREE.Quaternion().setFromRotationMatrix(m);
    this._glide(() => ({ p: eye, q, t: _w.set(x, y, z) }), 1, 0, () => { host.controls.target.set((x + o.x) / M, y / M, (z + o.z) / M); done(); });
  }
  _lock() { if (this.touch) return; this.wants = true; try { this.host.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* then one drags */ } }
  _unlock() { this.wants = false; if (document.pointerLockElement === this.host.canvas) { this.freed = true; document.exitPointerLock(); } }
  /** the pointer is free for a while (somebody asks something) */
  free(on) { if (on) this._unlock(); else this._lock(); this.asked = on; this.cross.hidden = on || !this.gun; }
  _hint(text, secs) { this.say.textContent = text; this.say.hidden = false; this.say.style.opacity = 1; clearTimeout(this.hintT); this.hintT = setTimeout(() => { this.say.style.opacity = 0; setTimeout(() => { if (this.say.style.opacity === '0') this.say.hidden = true; }, 700); }, secs * 1000); }
  /** from the eye as it is to a pose() ─▶ {p, q} in metres, in `secs` seconds; glass: what the lens is in the end */
  _glide(pose, secs, glass, then) { const { M } = this.near, o = this.play.o, c = this.host.camera; this.glide = { pose, secs: CALM ? Math.min(secs, 0.5) : secs, t: 0, from: new THREE.Vector3(c.position.x * M - o.x, c.position.y * M, c.position.z * M - o.z), q: c.quaternion.clone(), g0: this.glass || 0, g1: glass, then }; }

  // --- the ground and what stands on it ---
  /** where one's feet are: the ground, in the shallows up to the knee */
  floor(x, z) { const { earth } = this.near, h = earth.height(x + this.play.o.x, z + this.play.o.z), y = this.play.ground(x, z); return h < 0 ? y + Math.max(h, -0.55) : y; }
  /** is there no way on: -> a push out of it [x, z], true: deep water, or null */
  _blocked(x, z, r = 0.32) {
    const { play, near } = this, o = play.o; if (near.earth.height(x + o.x, z + o.z) < -0.5) return true; let out = null;
    play._houses(x, z, 18, (kind, hx, hy, hz, yaw, wide) => { const c = Math.cos(yaw), s = Math.sin(yaw), dx = x - hx, dz = z - hz, a = (c * dx - s * dz) / wide, b = (s * dx + c * dz) / wide; for (const [mx, mz, w, d] of FLOOR[play.shape(kind)] || []) { const R = r / wide, u = a - mx, v = b - mz, pu = w + R - Math.abs(u), pv = d + R - Math.abs(v); if (pu <= 0 || pv <= 0) continue; const [lu, lv] = pu < pv ? [Math.sign(u) * pu, 0] : [0, Math.sign(v) * pv]; out = [(c * lu + s * lv) * wide, (c * lv - s * lu) * wide]; } }); if (out) return out;
    play._things(x, z, 6, (kind, tx, ty, tz, p, k) => { const w = kind === 'bush' || kind === 'stone' ? 0 : kind === 'fence' ? 0.5 : kind === 'rock' || kind === 'slab' ? p[k + 5] > 0.7 ? p[k + 4] * 0.7 : 0 : 0.034 * p[k + 5]; if (!w) return; const dx = x - tx, dz = z - tz, d = Math.hypot(dx, dz); if (d < w + r && d > 1e-4) out = [dx / d * (w + r - d), dz / d * (w + r - d)]; }); if (out) return out;
    const f = near.castle?.visible && play._castle(); if (f) { const u = x - f.x, v = z - f.z, pu = f.w + r - Math.abs(u), pv = f.d + r - Math.abs(v); if (pu > 0 && pv > 0) return pu < pv ? [Math.sign(u) * pu, 0] : [0, Math.sign(v) * pv]; } return null;
  }
  _go(dx, dz) { let x = this.p.x + dx, z = this.p.z + dz; for (let i = 0; i < 3; i++) { const b = this._blocked(x, z); if (!b) break; if (b === true) { x = this.p.x; z = this.p.z; break; } x += b[0]; z += b[1]; } const up = this.floor(x, z) - this.p.y; if (up > Math.hypot(x - this.p.x, z - this.p.z) * 1.7 + 0.25) return; this.p.x = x; this.p.z = z; }

  // --- the hands ---
  _ours(e) { return this.on && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') && !e.target?.closest?.('dialog'); }
  _key(e, down) {
    const c = e.code; if (!this.on) { if (down && c === 'KeyF' && (this.there || this.host.below()) && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') && this.host.may()) { e.preventDefault(); e.stopImmediatePropagation(); this.enter(); } return; }
    if (!this._ours(e) || e.metaKey || /^(F\d+|KeyM|Tab)$/.test(c)) return; e.stopImmediatePropagation(); if (!e.ctrlKey) e.preventDefault(); if (this.host.key?.(c, down)) return; if (this.seat) { if (down && (c === 'Escape' || c === 'KeyF' || c === 'KeyE')) this.seat.leave(); else if (down && (c === 'Space' || c === 'Enter')) this.seat.skip(); return; }
    if (!down) return void this.keys.delete(c); if (e.repeat) return; if (c === 'Escape' || c === 'KeyF') return this.off(); if (c === 'KeyE' || c === 'Enter') return this._use(); if (!this.locked && !this.asked) this._lock();      // (after a long flight down the browser refuses it: with the next key it is given)
    if (c === 'Space' && !this.air && !this.glide && !this.roll) { this.v.y = HOP; this.air = true; } this.keys.add(c); this.host.stir();
  }
  _down(e) {
    if (!this.on || e.target !== this.host.canvas) return; e.stopPropagation(); if (!this.locked) e.preventDefault(); this.host.pressed?.();      // (prevented, the buttons after the first would not be told: _press()) if (this.seat) return this.seat.press?.(e); if (this.asked) return;
    if (e.pointerType === 'touch') { if (e.clientX < innerWidth * 0.42 && !this.thumb) this.thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; else this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    if (this.locked) return; this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: 0 };
  }
  /** the mouse's buttons while it is ours: each by itself, also both at once */
  _press(e, down) { if (!this.on || this.seat || !down && !this.aim && !this.trig || down && (!this.locked || this.asked)) return; if (down) { e.stopPropagation(); e.preventDefault(); } if (e.button === 2) this.aim = down; else if (e.button === 0) { this.trig = down; if (down) this.shoot(); } this.host.stir(); }
  _move(e) {
    if (!this.on) return; if (this.seat) { this.seat.move?.(e); return; } const turn = (dx, dy, k) => { if (this.glide || this.roll) return; k *= 1 - 0.55 * this.sight; this.lag[0] = clamp(this.lag[0] + dx * k * 0.35, -0.07, 0.07); this.lag[1] = clamp(this.lag[1] + dy * k * 0.35, -0.05, 0.05); this.yaw -= dx * k; this.pitch = clamp(this.pitch - dy * k, -1.35, 1.35); this.host.stir(); };
    if (this.locked || e.pointerType === 'mouse' && !this.look && !this.asked && e.target === this.host.canvas) { e.stopPropagation(); return turn(clamp(e.movementX, -200, 200), clamp(e.movementY, -200, 200), 0.0023); } const l = this.look, t = this.thumb;
    if (l?.id === e.pointerId) { e.stopPropagation(); turn(e.clientX - l.x, e.clientY - l.y, e.pointerType === 'touch' ? 0.0065 : 0.0042); l.far += Math.hypot(e.clientX - l.x, e.clientY - l.y); l.x = e.clientX; l.y = e.clientY; } else if (t?.id === e.pointerId) { e.stopPropagation(); t.dx = clamp((e.clientX - t.x) / 48, -1, 1); t.dy = clamp((e.clientY - t.y) / 48, -1, 1); this.stick.firstChild.style.transform = `translate(${t.dx * 34}px,${t.dy * 34}px)`; this.host.stir(); }
  }
  _up(e) {
    if (!this.on) return; if (this.seat) return void this.seat.up?.(e); if (this.look?.id === e.pointerId) { e.stopPropagation(); if (e.pointerType !== 'touch' && this.look.far < 5 && !this.asked) { this.shoot(); this._lock(); } this.look = null; } else if (this.thumb?.id === e.pointerId) { e.stopPropagation(); this.thumb = null; this.stick.firstChild.style.transform = ''; } }

  // --- shooting ---
  shoot() {
    if (!this.gun || this.wait > 0 || this.glide || this.roll || this.asked) return; const A = this.A, { play, near } = this, d = _v.set(0, 0, -1).applyQuaternion(this.q).clone(), p = this.eye.clone().addScaledVector(d, 0.3); this.wait = A.load; this.kick = 1; this.drawn = 0; this.hot = play.time + FIGHT; this.fast = 0; const [own, ...then] = OWN[this.name]; ear(own); for (const [n, wait] of then) ear(n, { wait }); if (!CALM) this.hurt.vp += 0.5 * A.kick * (1 - 0.35 * this.low);
    { const a = Math.random() * 6.3, r = this._spread() * Math.sqrt(Math.random()); d.addScaledVector(_w.set(1, 0, 0).applyQuaternion(this.q), Math.cos(a) * r).addScaledVector(_w.set(0, 1, 0).applyQuaternion(this.q), Math.sin(a) * r).normalize(); } if (A.sticks) p.addScaledVector(_w.set(1, 0, 0).applyQuaternion(this.q), 0.05 * (1 - this.sight)); this._send(p, d.multiplyScalar(A.v));
    const m = this.gun.group.localToWorld(this.gun.muzzle.clone()); play.group.worldToLocal(m); const f = _w.set(0, 0, -1).applyQuaternion(this.q); for (let i = 0; i < (A.smoke || 0); i++) { const k = i / Math.max(1, A.smoke), s = rnd(0.5, 2.6) * (1 - k * 0.5); play.bits.put(0, m.x + f.x * k * 0.5, m.y + f.y * k * 0.5, m.z + f.z * k * 0.5, f.x * s + rnd(-0.3, 0.3), f.y * s + rnd(0, 0.4), f.z * s + rnd(-0.3, 0.3), rnd(0.2, 0.5), rnd(0.9, A.smoke > 8 ? 2.6 : 1.2), [0.62, 0.61, 0.58], 0.4); }
    if (A.smoke || this.name === 'blaster') this._flash(m); const [t, v, size] = A.sound, x = (this.p.x + play.o.x) / near.M, z = (this.p.z + play.o.z) / near.M; if (v) dispatchEvent(new CustomEvent('bollwerk:fx', { detail: { t, v, x, z, size } })); else cue(t, x, z, size); if (A.smoke > 8 || this.name === 'rifle') play.alarm(this.p.x, this.p.z, null, 14); this.host.stir();
  }
  /** how far a shot may go astray, in radians: standing hardly, running widely, over the sights not at all */
  _spread() { return (0.004 + 0.016 * Math.min(1, Math.hypot(this.v.x, this.v.z) / RUN) + (this.air ? 0.02 : 0)) * (1 - 0.92 * this.sight) * (1 - 0.35 * this.low) + 0.0004; }
  _flash(m, big = 1) { if (!this.spark) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext?.('2d'); if (!g) return; const r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, '#fffbe0'); r.addColorStop(0.25, '#ffd25acc'); r.addColorStop(0.6, '#ff7a1e55'); r.addColorStop(1, '#ff5a0000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); this.spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); this.spark.renderOrder = 7; } this.play.group.add(this.spark); this.spark.position.copy(m); this.spark.scale.setScalar(rnd(0.4, 0.55) * big); this.sparkT = 0.07; }
  _fly(dt) {
    for (const f of [...this.flies]) {
      f.t += dt; let left = dt, gone = f.t > 4; for (let i = 0; i < 24 && left > 0 && !gone; i++) {
        const v = f.v.length(), h = Math.min(left, Math.max(dt / 12, 4 / v)), d = _v.copy(f.v).divideScalar(v); left -= h; const s = this.play.hit(f.p, d, v * h + 0.02), me = f.foe && this.on && !this.seat && this._near(f, d, v * h); if (me && (!s || me < s.t)) { this._struck(f, d.clone()); gone = true; break; } if (s && !f.foe && ['man', 'rider'].includes(s.what)) this._mark(s, f.p.y + d.y * s.t);
        if (s) { const at = f.p.clone().addScaledVector(d, s.t), dir = d.clone(), stays = this.play.blow(s, at, dir, this.A); gone = true; if (f.mesh && this.A.sticks && stays) { f.mesh.position.copy(at).addScaledVector(dir, this.name === 'spear' ? 1.25 : this.name === 'bow' ? 0.62 : 0.28).addScaledVector(dir, -(this.name === 'spear' ? 2.45 : 1.2) * (this.name === 'crossbow' ? 0.4 : 1)); f.mesh.quaternion.setFromUnitVectors(_w.set(0, 0, -1), dir); this.stuck.push(f); if (this.stuck.length > 24) this.play.group.remove(this.stuck.shift().mesh); f.kept = true; } else if (f.mesh && s.what === 'castle' || s.n && stays === false && this.A.sticks) this.play.bits.put(2, at.x, at.y, at.z, s.n.x * 2, 2, s.n.z * 2, 0.08, 1.5, [0.4, 0.3, 0.2]); }
        else { f.p.addScaledVector(f.v, h); f.v.y -= 9.81 * this.A.fall * h; }
      }
      if (gone) { this.flies.splice(this.flies.indexOf(f), 1); if (f.mesh && !f.kept) this.play.group.remove(f.mesh); } else if (f.mesh) { f.mesh.position.copy(f.p); f.mesh.quaternion.setFromUnitVectors(_w.set(0, 0, -1), _v.copy(f.v).normalize()); f.mesh.visible = !!f.foe || !this.A?.smoke || f.t * f.v.length() > 8; }      // (one's own streak would begin in one's eye)
    }
  }
  /** one has struck somebody at the height y: a sign for it, a better one for the head */
  _mark(s, y) { const h = s.hit, b = h.body, low = b ? b.p.y - b.mid : h.y, tall = b ? b.size : h.size; this.hurt.mark(s.what === 'man' && (!b || b.state !== 'lie') && y - low > tall * 0.8); }
  /** for whom there is somebody to fight (gfx/play.js): where one stands, how long a weapon takes, where a man can stand; null: it is over */
  foe() { if (!this.on || this.seat || this.asked || this.out || this.play.time > this.hot) return null; return this.foes ||= { get x() { return this.w.p.x; }, get z() { return this.w.p.z; }, get load() { return ARMS[this.w.name]?.load || 1; }, free: (x, z) => !this._blocked(x, z, 0.4), w: this }; }
  /** somebody shoots back (gfx/play.js): what he shoots flies like one's own, so whatever stands between keeps it off. The first goes wide; the farther, the faster and the lower one is, the less he hits */
  fired(x, y, z, s, c, b) {
    const { play, near } = this, A = ARMS[this.name || armOf(this.host.map)], old = !A.smoke; for (let i = 0; i < (A.smoke ? 6 : 0); i++) play.bits.put(0, x, y, z, s * rnd(0.4, 2), rnd(0, 0.5), c * rnd(0.4, 2), rnd(0.2, 0.4), rnd(0.8, 1.6), [0.62, 0.61, 0.58], 0.4); if (A.smoke || this.name === 'blaster') this._flash(_v.set(x, y, z), 0.9);
    dispatchEvent(new CustomEvent('bollwerk:fx', { detail: { t: old ? 'volley' : 'shot', ...(old ? { v: 'arrows' } : {}), x: (x + play.o.x) / near.M, z: (z + play.o.z) / near.M, size: 0.2 } })); if (!this.foe() || this.glide) return;
    const to = new THREE.Vector3(this.p.x, this.p.y + this._tall() * 0.68, this.p.z), far = Math.hypot(to.x - x, to.z - z), t = far / A.v, wide = (0.16 + far * 0.012) * (1 + Math.min(1, Math.hypot(this.v.x, this.v.z) / RUN) * 0.9), a = Math.random() * 6.3, r = b && !b.shots ? rnd(0.7, 1.4) : wide * Math.sqrt(-2 * Math.log(1 - Math.random() * 0.98)); if (b) b.shots = (b.shots || 0) + 1;
    to.x += Math.cos(a) * r * c; to.z -= Math.cos(a) * r * s; to.y += Math.sin(a) * r * 0.5 + 0.5 * 9.81 * A.fall * t * t; const from = new THREE.Vector3(x, y, z); this._send(from, to.sub(from).normalize().multiplyScalar(A.v), { x, z });
  }
  /** something flies; foe: whoever sent it, if it was not oneself */
  _send(p, v, foe = null) { const mesh = missile(this.name || armOf(this.host.map)); if (mesh) { mesh.frustumCulled = false; mesh.position.copy(p); this.play.group.add(mesh); } this.flies.push({ p, v, t: 0, mesh, foe }); }
  _tall() { return 1.78 - 0.62 * this.low; }
  /** a foreign shot goes the way d, h metres: -> how far to where it strikes one, or 0. What goes by close is heard */
  _near(f, d, h) {
    const x = this.p.x - f.p.x, z = this.p.z - f.p.z, k = d.x * d.x + d.z * d.z, t = k > 1e-6 ? (x * d.x + z * d.z) / k : -1; if (t < 0 || t > h) return 0; const y = f.p.y + d.y * t - this.p.y, side = Math.hypot(d.x * t - x, d.z * t - z), tall = this._tall(); if (side < 0.3 && y > 0 && y < tall) return Math.max(t, 1e-3);
    if (!f.past && side < 2.6 && y > -1 && y < tall + 2) { f.past = true; const l = (d.x * t - x) * Math.cos(this.yaw) - (d.z * t - z) * Math.sin(this.yaw); ear(this.name === 'blaster' ? 'light' : this.A?.sticks ? 'arrow' : 'ball', { pan: l, gain: 1.1 - side * 0.3 }); if (side < 1.2) this.hurt.shy(l); } return 0;
  }
  /** struck: d: which way it flew */
  _struck(f, d) {
    if (this.out || this.play.time < this.safe) return; const x = f.foe.x - this.p.x, z = f.foe.z - this.p.z, l = Math.hypot(x, z) || 1, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.play.bits.dust(this.p.x + d.x * -0.5, this.p.y + 1.1, this.p.z + d.z * -0.5, 2, 0.3, 0.3); this.host.stir();
    if (!this.hurt.strike(f.foe, ARMS[this.name].hurt, (x * c - z * s) / l, (-x * s - z * c) / l)) return; this.out = OUT; this.roll = 0.001; this.v.set(d.x * 2.6, 1.8, d.z * 2.6); this.air = true; this.aim = this.trig = false; this.hot = 0; ear('ringing', { gain: 1.6 });
  }

  // --- E ---
  /** what stands before one within an arm's length or three */
  _before() {
    if (this.asked || this.glide || this.roll) return null; const own = this.host.what?.(this.eye, this.q); if (own) return own; const d = _v.set(0, 0, -1).applyQuaternion(this.q).clone(), h = this._man(d) || this.play.pick({ o: this.eye.clone(), d }, 5.5, 0.05); if (!h) return null;
    return ['man', 'rider'].includes(h.kind) ? { what: 'man', text: $t`Ansprechen`, hit: h } : ['leaf', 'fir', 'acacia', 'palm', 'bush'].includes(h.kind) && !h.body ? { what: 'tree', text: this.shaken && this.play.time - this.shaken.t < 6 && this.shaken.put === h.put && this.shaken.at === h.at ? $t`Ausreißen` : $t`Rütteln`, hit: h } : null;
  }
  /** whoever stands nearest within four steps and roughly where one looks: men walk about, nobody should have to aim at them to speak */
  _man(d) {
    const p = this.p, f = Math.hypot(d.x, d.z) || 1; let best = null, top = 1e9; const seen = (x, z) => { const a = x - p.x, b = z - p.z, l = Math.hypot(a, b); return l < 4.2 && (a * d.x + b * d.z) / f > l * 0.88; };
    this.play._figures((kind, x, y, z, yaw, size, seed, walk, man, data, at, tid, g, b) => { const l = Math.hypot(x - p.x, z - p.z); if (['man', 'rider'].includes(kind) && size > 0.9 && l < top) { top = l; best = { t: l, kind, x, y, z, yaw, size, seed, walk, man, data, at, own: man ? new THREE.Color(tid, g, b) : this.near.colour(tid).clone() }; } }, seen);
    for (const b of this.play.bodies) { const l = Math.hypot(b.p.x - p.x, b.p.z - p.z); if (['man', 'rider'].includes(b.kind) && l < top && seen(b.p.x, b.p.z)) { top = l; best = { t: l, body: b, kind: b.kind }; } } return best;
  }
  _use() {
    const b = this._before(); if (!b) return; this.host.stir(); if (b.use) return b.use(); if (b.what === 'man') return this.play._click(b.hit); const last = this.shaken;
    if (last && this.play.time - last.t < 6 && last.put === b.hit.put && last.at === b.hit.at) { this.shaken = null; const t = this.play.take(b.hit); if (!t) return; t.foot = t.p.clone(); t.foot.y -= t.mid; t.stood = t.q.clone(); this.play._uproot(t); const f = _v.set(0, 0, -1).applyQuaternion(this.q).setY(0).normalize(); t.v.addScaledVector(f, 2.6); t.w.copy(UP).cross(f).multiplyScalar(0.9); this.kick = 1; return; }
    this.shaken = { put: b.hit.put, at: b.hit.at, t: this.play.time }; this.play._click(b.hit); this.kick = 0.5;
  }

  // --- once a picture ---
  _pose() { return { p: _w.set(this.p.x, this.p.y + EYE, this.p.z), q: _q.setFromEuler(_e.set(this.pitch, this.yaw, 0)) }; }
  /** the camera is led from here; false: it is not ours */
  drive(dt) {
    if (!this.on) return false; const { play, host, near } = this; if (!play.live || host.near() !== near) { this.off(true); return false; }
    if (this.seat) { const s = this.seat.pose(dt); if (!s) return this.on; this._set(s.p, s.q, s.ahead || 6, s.glass ?? 1); this._hands(dt); return true; }
    if (this.glide) { const g = this.glide, k = ease(Math.min(1, (g.t += dt) / g.secs)), to = g.pose(), p = _v.copy(g.from).lerp(to.p, k), q = new THREE.Quaternion().slerpQuaternions(g.q, to.q, k); p.y = Math.max(p.y, play.ground(p.x, p.z) + Math.min(1.2, EYE)); this._set(p, q, AHEAD, g.g0 + (g.g1 - g.g0) * k); if (g.t >= g.secs) { this.glide = null; g.then?.(); } this._hands(dt); return true; }
    const k = this.keys, has = (...c) => c.some(x => k.has(x)) ? 1 : 0, T = this.thumb; const about = has('ArrowLeft') - has('ArrowRight'); if (about && !this.roll && !this.asked) this.yaw += about * dt * 2.3 * (1 - 0.55 * this.sight);      // (many a touchpad is dead while a key is down)
    let fx = has('KeyD') - has('KeyA') + (T?.dx || 0), fz = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp') + (T?.dy || 0); const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; } if (this.roll || this.asked) fx = fz = 0; const run = (has('ShiftLeft', 'ShiftRight') || T && l > 0.97) && !this.aim && !this.trig && fz < 0.3, knee = has('KeyC') && !this.air && !this.roll;
    const wet = near.earth.height(this.p.x + play.o.x, this.p.z + play.o.z) < -0.05, speed = (run ? RUN : GO) * (wet ? 0.5 : 1) * (1 - 0.45 * this.low) * (1 - 0.4 * this.sight), s = Math.sin(this.yaw), c = Math.cos(this.yaw), vx = (c * fx + s * fz) * speed, vz = (c * fz - s * fx) * speed, grip = 1 - Math.exp(-dt * (this.air ? 2 : 11)); if (!this.roll) { this.v.x += (vx - this.v.x) * grip; this.v.z += (vz - this.v.z) * grip; } else if (!this.air) { this.v.x *= Math.exp(-dt * 5); this.v.z *= Math.exp(-dt * 5); }
    const n = Math.max(1, Math.ceil(Math.hypot(this.v.x, this.v.z) * dt / 0.25)); for (let i = 0; i < n; i++) this._go(this.v.x * dt / n, this.v.z * dt / n); const low = this.floor(this.p.x, this.p.z);
    if (this.air) { this.v.y -= G * dt; this.p.y += this.v.y * dt; if (this.p.y <= low) { ear('land', { gain: clamp(-this.v.y / 7, 0.2, 1) }); this.p.y = low; this.air = false; this.fall = clamp(-this.v.y / 9, 0, 0.5); play.bits.dust(this.p.x, low, this.p.z, 4, 0.5, 0.5); } } else { const d = low - this.p.y; if (d < -0.5) { this.air = true; this.v.y = 0; } else this.p.y += d * (1 - Math.exp(-dt * 18)); }
    const v = Math.hypot(this.v.x, this.v.z); if (!this.air) this.step += dt * v * 1.75; const tread = Math.floor(this.step / Math.PI); if (tread !== this.foot) { this.foot = tread; if (v > 0.8) { const g = near.earth.cover(this.p.x + play.o.x, this.p.z + play.o.z); ear(wet ? 'water' : g.town && !(g.forest > 0) ? 'stone' : 'grass', { pan: tread % 2 ? 0.25 : -0.25, gain: (0.35 + 0.65 * Math.min(1, v / RUN)) * (1 - 0.6 * this.low) }); if (v > 5) play.bits.dust(this.p.x, low, this.p.z, 1, 0.3, 0.35); } }
    this._ease(dt, run && v > 4.5, knee); if (v > 5) this._bump(); this.fall *= Math.exp(-dt * 7); let tip = 0, sink = this.fall * 0.5; if (this.roll) { this.roll += dt; const u = Math.min(1, this.roll / (this.out || 2.1)), w = ease(clamp(u * 4, 0, 1)) * (1 - ease(clamp((u - 0.55) / 0.45, 0, 1))); tip = CALM ? 0.2 * w : w; sink += 1.25 * w; if (this.out) this.dark = smooth(0.12, 0.3, u) * (1 - smooth(0.5, 0.72, u)); if (this.out && u > 0.4 && this.hurt.life < 1) { this.hurt.clear(); this.pitch = 0; this._hint($t`Kurz weggetreten.`, 2.5); } if (u >= 1) { this.roll = this.out = this.dark = 0; this.safe = play.time + 3; } }
    sink += 0.62 * this.low; const H = this.hurt, lean = CALM ? 0 : -(this.v.x * c - this.v.z * s) * 0.0035 * (1 - this.sight), bob = CALM || this.air ? 0 : Math.min(1.5, v / 3) * 0.032 * (1 - 0.75 * this.sight), p = _v.set(this.p.x + c * Math.sin(this.step) * bob * 0.5, this.p.y + EYE - sink + Math.abs(Math.cos(this.step)) * bob - bob * 0.5, this.p.z - s * Math.sin(this.step) * bob * 0.5), q = new THREE.Quaternion().setFromEuler(_e.set(this.pitch + tip * 1.15 + H.pitch, this.yaw, tip * 0.35 + H.roll + lean)); this._set(p, q, AHEAD, 1); this._hands(dt); return true;
  }
  /** what does not change at once: kneeling, looking over the sights, running with the weapon lowered; and the glass goes with it */
  _ease(dt, run, knee) {
    const A = this.A, go = (k, to, by) => { this[k] += (to - this[k]) * (1 - Math.exp(-dt * by)); if (Math.abs(to - this[k]) < 0.002) this[k] = to; }, long = this.name === 'musket' || this.name === 'crossbow'; go('low', knee ? 1 : 0, 11); go('fast', run && !this.wait ? 1 : 0, 9);
    go('sight', this.gun && this.aim && !this.roll && !this.asked && !(long && this.wait > 0 && this.wait < A.load - 0.25) ? 1 : 0, 13); this.wide = CALM ? 0 : 5 * this.fast; if (A) this.wide -= A.zoom * this.sight; if (this.trig && !this.wait) this.shoot();
  }
  /** whoever runs into somebody knocks him over */
  _bump() { const p = this.p, L = []; this.play._figures((kind, x, y, z, yaw, size, seed, walk, man, data, at, tid, g, b) => { if (kind === 'man' && Math.hypot(x - p.x, z - p.z) < 0.6) L.push({ kind, x, y, z, yaw, size, seed, walk, man, data, at, own: man ? new THREE.Color(tid, g, b) : this.near.colour(tid).clone() }); }, (x, z) => Math.hypot(x - p.x, z - p.z) < 0.6); for (const h of L.slice(0, 2)) { const b = this.play.take(h); if (b) { b.sign = this.play.cry(b, '?!', 1); this.play.knock(b, _w.copy(this.v).setY(0).multiplyScalar(0.55).clone()); this.v.multiplyScalar(0.6); } } }
  /** the view's camera and the point it looks at, from metres; glass: 0 the board's lens .. 1 a person's */
  _set(p, q, ahead, glass) {
    const { M } = this.near, o = this.play.o, { camera, controls } = this.host; this.eye.copy(p); (this.q ||= new THREE.Quaternion()).copy(q); camera.position.set((p.x + o.x) / M, p.y / M, (p.z + o.z) / M); camera.quaternion.copy(q); const f = _w.set(0, 0, -1).applyQuaternion(q), l = Math.hypot(f.x, f.z) || 1, r = Math.min(1, 0.25 + l); controls.target.set((p.x + f.x / l * ahead * r + o.x) / M, 0, (p.z + f.z / l * ahead * r + o.z) / M); controls.target.y = this.near.groundY(controls.target.x, controls.target.z); this.glass = glass; this.host.lens(glass, 0.1 / M, this.on && !this.seat && !this.glide ? this.wide : 0);
  }
  /** the weapon in the hands: it sways with the step, jumps back with the shot, sinks while it is loaded */
  _hands(dt) {
    this.kick *= Math.exp(-dt * 7); this.wait = Math.max(0, this.wait - dt); if (this.sparkT > 0 && (this.sparkT -= dt) <= 0) this.play.group.remove(this.spark); this._fly(dt); const c = this.host.centre(); if (!this.seat) this.hurt.tick(dt, this.p, this.yaw, c, this.out ? this.dark || 0 : 0); if (!this.gun) return; const A = this.A, g = this.gun.group, [ha, hr] = HOLD[this.name], [aa, ar, bare] = AIM[this.name], n = ease(this.sight), F = this.fast, at = ha.map((v, i) => v + (aa[i] - v) * n), rot = hr.map((v, i) => v + (ar[i] - v) * n), u = A.load ? 1 - this.wait / A.load : 1, load = this.wait > 0 ? Math.sin(Math.PI * smooth(0.08, 0.95, u)) : 0; this.draw = Math.max(this.glide ? 1 : 0, this.draw - dt * 2.4);
    const slow = this.name === 'musket' || this.name === 'crossbow', thrown = this.name === 'spear', k = this.kick, sw = CALM ? 0 : Math.min(1.7, Math.hypot(this.v.x, this.v.z) / 4) * 0.011 * (1 - 0.85 * n), breath = CALM ? 0 : Math.sin(this.play.time * 1.6) * 0.0012, ram = this.name === 'musket' && load > 0.5 ? Math.sin(this.play.time * 9) * 0.035 : this.name === 'rifle' && load ? Math.sin(u * Math.PI * 2) * 0.02 : 0;
    this.lag[0] *= Math.exp(-dt * 9); this.lag[1] *= Math.exp(-dt * 9); const [lx, ly] = CALM ? [0, 0] : this.lag.map(v => v * (1 - 0.8 * n));
    _v.set(at[0] - lx * 0.5 - 0.05 * F + Math.sin(this.step) * sw - load * (slow ? 0.05 : 0), at[1] + ly * 0.5 + breath - 0.05 * F - (this.air ? 0.012 * (1 - n) : 0) - Math.abs(Math.cos(this.step)) * sw - load * (slow ? 0.10 : 0.035) - this.draw * 0.35 - (this.asked || this.roll ? 0.4 : 0) * 1, at[2] + (thrown ? -0.55 * k : 0.075 * k * A.kick) + ram).applyQuaternion(this.q).add(this.eye); g.position.copy(_v); g.quaternion.copy(this.q).multiply(_q.setFromEuler(_e.set(rot[0] + (thrown ? -0.35 * k : 0.16 * k * A.kick * (1 - 0.6 * n)) - ly * 0.8 - 0.22 * F * (thrown ? 0 : 1) + load * (slow ? 0.62 : 0.12), rot[1] + lx * 0.9 + 0.55 * F * (thrown ? 0 : 1) + load * (slow ? 0.35 : 0), rot[2] + load * (slow ? -0.25 : 0))));
    if (this.gun.shot) this.gun.shot.visible = this.wait < A.load * 0.35; const host = this.host, gap = this._spread() * innerHeight / Math.tan((this.host.camera.fov || 60) * Math.PI / 360); this.gap = (this.gap || 0) + (gap + 14 * k * A.kick - (this.gap || 0)) * (1 - Math.exp(-dt * 18)); const w = 13 + this.gap; this.cross.style.width = this.cross.style.height = w.toFixed(1) + 'px'; this.cross.style.margin = (-w / 2).toFixed(1) + 'px'; this.cross.classList.toggle('over', !bare && n > 0.5 || F > 0.6 || !!this.roll); this.cross.classList.toggle('dot', !!bare && n > 0.5); this.cross.style.left = c[0] + 'px'; this.cross.style.top = c[1] + 'px'; this.cross.classList.toggle('busy', this.wait > 0); const b = this._before(); this.use.hidden = !b; if (b) { const t = (this.touch ? '' : '<kbd>E</kbd>') + b.text; if (t !== this.useT) this.use.innerHTML = this.useT = t; this.use.style.left = c[0] + 'px'; this.use.style.top = c[1] + 'px'; }
  }
}
