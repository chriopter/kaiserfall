// The effects: one pooled sprite system and the battle choreography built on it. Purely cosmetic: nothing here
// touches the game state or makes the player wait; every effect runs on the frame clock beside the game.
//
//   attack()  ── muzzle flashes ─ shells on arcs with a trail ─▶ explosion(): flash, fireball, debris, sparks,
//                                                                 smoke column, shockwave ring, scorch, camera shake
//   conquest() a bigger blast + a sweep in the new owner's colour     eliminated() the fall of a player
//   place() a parachute drop and a dust puff     fortify() a moving column     fountain() gold over a captured continent
//
//   sprites: assets/fx.png, 32 px cells. A fireball and a smoke puff are flip-books of 8 frames played over the
//            sprite's life; the rest are single pictures. Each sprite faces the camera with a random turn. What
//            glows is drawn additively (it fades by brightness), what is matter (smoke, dust, debris) with alpha.
//   budget: PARTICLES sprites (the oldest is reused), RINGS shockwaves, SCORCH ground marks, 64 shells
//   level:  2 = high, 1 = low (fewer sprites, no shell smoke), 0 = off
//
// === sprites ===  === pools ===  === effects ===
import * as THREE from '../vendor/three.module.min.js';
import { asset } from './geo.js?v=15';

export const PARTICLES = 2400, RINGS = 24, SCORCH = 48, SHELLS = 64;
export const PSCALE = { value: 600 };      // the screen's height in pixels / (2 tan(fov / 2)): world size -> point size
// the cells of the sprite sheet: FIRE and SMOKE are flip-books (8 frames), the others single cells (row * 8 + column)
export const SPR = { FIRE: -1, SMOKE: -2, flash: 16, spark: 17, soft: 18, ring: 19, chunk: 20, chute: 21, dust: 22, glow: 23, cloud: 24 };

/** a visual moment that wants a sound: a 'bollwerk:fx' event for the sound module ({t, x, z, size 0..1}) */
export function cue(t, x, z, size = 0.5) {
  if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent !== 'undefined')
    window.dispatchEvent(new CustomEvent('bollwerk:fx', { detail: { t, x, z, size: Math.min(1, Math.max(0, size)) } }));
}

// === sprites ===
let _blank = null;
/** camera-facing sprites out of the sheet, premultiplied: `padd` 1 = additive (fire), 0 = normal (smoke, dust) */
export function particleMaterial() {
  _blank = _blank || new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  _blank.needsUpdate = true;
  const map = asset('fx.png', { mip: false });
  return new THREE.ShaderMaterial({
    uniforms: { uScale: PSCALE, uMap: { value: map || _blank } },
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `
      attribute vec4 pcolor; attribute float psize, padd, ptile, prot;
      uniform float uScale;
      varying vec4 vColor; varying float vAdd, vTile; varying vec2 vRot;
      void main() {
        vColor = pcolor; vAdd = padd; vTile = ptile; vRot = vec2(cos(prot), sin(prot));
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(420.0, psize * uScale / max(0.1, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec4 vColor; varying float vAdd, vTile; varying vec2 vRot;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        p = vec2(p.x * vRot.x - p.y * vRot.y, p.x * vRot.y + p.y * vRot.x) * 1.3;     // the sprite, turned, inside its square
        if (abs(p.x) > 0.48 || abs(p.y) > 0.48) discard;
        float t = floor(vTile + 0.5);
        vec2 uv = (vec2(mod(t, 8.0), floor(t / 8.0)) + p + 0.5) / vec2(8.0, 4.0);
        vec4 s = texture2D(uMap, vec2(uv.x, 1.0 - uv.y));
        float a = s.a * vColor.a;
        if (a < 0.004) discard;
        gl_FragColor = vec4(s.rgb * vColor.rgb, 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vAdd));
      }`,
  });
}

const C = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const WHITE = C('#ffffff'), FLASH = C('#fff3c0'), HOT = C('#ffe9c8'), EMBER = C('#ff9a6a'), SPARK = C('#ffd866'), SOOT = C('#4a443e'),
      SMOKE = C('#b9b4ac'), ASH = C('#dedad2'), DUST = C('#c7b58a'), DIRT = C('#5a4630'), GOLD = C('#ffd24a'), SILK = C('#f4f1e6'), FIRE = C('#ff9a2e');
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const arr = c => c.isColor ? [c.r, c.g, c.b] : c;

export class FX {
  constructor(scene) {
    const N = PARTICLES, f = n => new Float32Array(n);
    this.N = N; this.next = 0; this.level = 2; this.time = 0; this.shake = 0; this.S = 1; this.groundAt = () => ({ y: 0 });
    this.vel = f(N * 3); this.life = f(N); this.age = f(N); this.s0 = f(N); this.s1 = f(N); this.c0 = f(N * 3); this.c1 = f(N * 3);
    this.alpha = f(N); this.grav = f(N); this.drag = f(N); this.spr = f(N);
    const g = new THREE.BufferGeometry(), dyn = (n, k) => new THREE.BufferAttribute(f(n * k), k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', dyn(N, 3)); g.setAttribute('pcolor', dyn(N, 4)); g.setAttribute('psize', dyn(N, 1));
    g.setAttribute('padd', dyn(N, 1)); g.setAttribute('ptile', dyn(N, 1)); g.setAttribute('prot', dyn(N, 1));
    const at = g.attributes;
    this.pos = at.position.array; this.col = at.pcolor.array; this.size = at.psize.array; this.add = at.padd.array; this.tile = at.ptile.array; this.rot = at.prot.array;
    this.points = new THREE.Points(g, particleMaterial());
    this.points.frustumCulled = false; this.points.renderOrder = 6;

    // === pools ===
    const ringGeo = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, forceSinglePass: true }), RINGS);
    this.ring = Array.from({ length: RINGS }, () => ({ life: 0, age: 0, x: 0, y: 0, z: 0, r0: 0, r1: 1, c: WHITE }));
    this.ringNext = 0;
    // the scorch marks darken the ground: dst * src, the centre dark, the rim white
    const disc = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), dc = [];
    for (let i = 0; i < disc.attributes.position.count; i++) { const v = i === 0 ? 0.1 : 1; dc.push(v, v, v); }
    disc.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
    this.scorches = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, fog: false }), SCORCH);
    this.scorch = Array.from({ length: SCORCH }, () => ({ life: 0, age: 0, x: 0, y: 0, z: 0, r: 1 }));
    this.scorchNext = 0;
    const m = new THREE.Matrix4().makeScale(0, 0, 0), w = new THREE.Color(1, 1, 1);
    for (let i = 0; i < RINGS; i++) { this.rings.setMatrixAt(i, m); this.rings.setColorAt(i, w); }
    for (let i = 0; i < SCORCH; i++) { this.scorches.setMatrixAt(i, m); this.scorches.setColorAt(i, w); }
    this.rings.frustumCulled = this.scorches.frustumCulled = false; this.rings.renderOrder = 5; this.scorches.renderOrder = 2;
    this.shells = Array.from({ length: SHELLS }, () => ({ on: false }));
    this.live = 0;                                    // sprites alive after the last tick (0: nothing to upload)
    this.queue = [];
    scene.add(this.scorches, this.rings, this.points);
    this._m = new THREE.Matrix4(); this._c = new THREE.Color(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }

  /** what wants a sound says so here; a picture without sound (the film's) puts an empty function in its place */
  cue(t, x, z, size) { cue(t, x, z, size); }
  /** sea: what lies between the lands when it is not water (a fictional map's theme.sea): there nothing splashes (warfx.js) */
  setLand(groundAt, S, sea = null) { this.groundAt = groundAt; this.S = S; this.sea = sea; }
  setLevel(l) { this.level = l; this.rings.visible = this.scorches.visible = l > 0; if (!l) { this.life.fill(0); this.size.fill(0); this.points.visible = false; } }
  /** how many of `k` sprites this quality level spawns */
  n(k) { return k <= 0 ? 0 : this.level === 2 ? k : this.level === 1 ? Math.max(1, Math.round(k * 0.45)) : 0; }
  after(delay, fn) { if (this.level > 0 && this.queue.length < 400) this.queue.push({ t: this.time + delay, fn }); }

  /** one sprite: position, velocity, life (s), size from s0 to s1 (world units), colour from c0 to c1, alpha, additive,
   *  gravity, drag, its cell of the sheet (SPR), turned at random unless `turn` is false */
  spawn(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, alpha = 1, add = 0, grav = 0, drag = 0, spr = SPR.soft, turn = true) {
    if (this.level === 0) return;
    const i = this.next; this.next = (i + 1) % this.N;
    const j = i * 3;
    this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z; this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
    this.c0[j] = c0[0]; this.c0[j + 1] = c0[1]; this.c0[j + 2] = c0[2]; this.c1[j] = c1[0]; this.c1[j + 1] = c1[1]; this.c1[j + 2] = c1[2];
    this.life[i] = life; this.age[i] = 0; this.s0[i] = s0; this.s1[i] = s1; this.alpha[i] = alpha; this.add[i] = add; this.grav[i] = grav; this.drag[i] = drag;
    this.spr[i] = spr; this.rot[i] = turn ? Math.random() * 6.283 : 0;
  }

  addRing(x, y, z, r0, r1, life, c) {
    if (this.level === 0) return;
    const o = this.ring[this.ringNext]; this.ringNext = (this.ringNext + 1) % RINGS;
    o.x = x; o.y = y; o.z = z; o.r0 = r0; o.r1 = r1; o.life = life; o.age = 0; o.c = arr(c);
  }
  addScorch(x, y, z, r, life = 7) {
    if (this.level === 0) return;
    const o = this.scorch[this.scorchNext]; this.scorchNext = (this.scorchNext + 1) % SCORCH;
    o.x = x; o.y = y; o.z = z; o.r = r; o.life = life; o.age = 0;
  }
  /** something flying on an arc from a to b, leaving a trail; `hit` runs on arrival */
  shell(a, b, h, dur, delay, c, size, hit) {
    if (this.level === 0) return;
    const o = this.shells.find(s => !s.on);
    if (!o) { if (hit) this.after(delay + dur, hit); return; }
    o.on = true; o.ax = a.x; o.ay = a.y; o.az = a.z; o.bx = b.x; o.by = b.y; o.bz = b.z; o.h = h; o.dur = dur; o.t = -delay; o.c = arr(c); o.size = size; o.hit = hit;
  }

  tick(dt) {
    this.time += dt;
    this.shake *= Math.exp(-dt * 7);
    if (this.level === 0) { this.queue.length = 0; return; }
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].t <= this.time) { const e = this.queue[i]; this.queue.splice(i, 1); e.fn(); }
    for (const o of this.shells) {
      if (!o.on) continue;
      o.t += dt;
      if (o.t < 0) continue;
      const u = Math.min(1, o.t / o.dur), x = o.ax + (o.bx - o.ax) * u, z = o.az + (o.bz - o.az) * u, y = o.ay + (o.by - o.ay) * u + o.h * 4 * u * (1 - u);
      this.spawn(x, y, z, 0, 0, 0, 0.28, o.size, o.size * 0.2, o.c, o.c, 0.95, 1, 0, 0, SPR.glow);
      if (this.level === 2) this.spawn(x, y, z, rnd(-0.2, 0.2), 0.2, rnd(-0.2, 0.2), 0.7, o.size * 0.7, o.size * 1.8, ASH, SMOKE, 0.3, 0, 0, 0, SPR.SMOKE);
      if (u >= 1) { o.on = false; o.hit?.(); }
    }
    const { pos, vel, col, size, life, age, N, spr, tile } = this;
    let live = 0, lo = N, hi = -1;                       // lo .. hi: the sprites that changed, only they go to the graphics card
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue;
      live++; if (i < lo) lo = i; hi = i;
      const a = (age[i] += dt);
      if (a >= life[i]) { life[i] = 0; size[i] = 0; continue; }
      const k = a / life[i], j = i * 3, damp = Math.max(0, 1 - this.drag[i] * dt), e = 1 - (1 - k) * (1 - k);
      vel[j] *= damp; vel[j + 1] = vel[j + 1] * damp - this.grav[i] * dt; vel[j + 2] *= damp;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * e;
      const q = i * 4, s = spr[i], book = s < 0;
      // a flip-book plays its 8 frames over the sprite's life and fades inside its pictures
      tile[i] = book ? (s === SPR.FIRE ? 0 : 8) + Math.min(7, Math.floor(k * 8)) : s;
      col[q] = this.c0[j] + (this.c1[j] - this.c0[j]) * k; col[q + 1] = this.c0[j + 1] + (this.c1[j + 1] - this.c0[j + 1]) * k;
      col[q + 2] = this.c0[j + 2] + (this.c1[j + 2] - this.c0[j + 2]) * k;
      col[q + 3] = this.alpha[i] * (book ? Math.min(1, (1 - k) * 6) : Math.min(1, k * 12) * (1 - k));
    }
    if (live || this.live) {                             // an empty sky uploads nothing
      const g = this.points.geometry; g.setDrawRange(Math.max(0, hi < 0 ? 0 : lo), Math.max(0, hi - lo + 1));
      if (hi >= 0) for (const a of Object.values(g.attributes)) { a.addUpdateRange(lo * a.itemSize, (hi - lo + 1) * a.itemSize); a.needsUpdate = true; }
    }
    this.live = live; this.points.visible = live > 0;

    const { _m, _c, _q, _p, _s } = this;
    let marks = false;
    this.ring.forEach((o, i) => {
      if (o.life <= 0) return;
      marks = true;
      o.age += dt;
      const k = o.age / o.life;
      if (k >= 1) { o.life = 0; this.rings.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; }
      const r = o.r0 + (o.r1 - o.r0) * (1 - (1 - k) * (1 - k)), f = (1 - k) * (1 - k);
      this.rings.setMatrixAt(i, _m.compose(_p.set(o.x, o.y, o.z), _q.identity(), _s.set(r, 1, r)));
      this.rings.setColorAt(i, _c.setRGB(o.c[0] * f, o.c[1] * f, o.c[2] * f));
    });
    this.scorch.forEach((o, i) => {
      if (o.life <= 0) return;
      marks = true;
      o.age += dt;
      const k = o.age / o.life;
      if (k >= 1) { o.life = 0; this.scorches.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; }
      const v = 1 + 9 * k * k * k * k;                    // the centre (0.1) brightens to white: the mark stays, then fades
      this.scorches.setMatrixAt(i, _m.compose(_p.set(o.x, o.y, o.z), _q.identity(), _s.set(o.r, 1, o.r)));
      this.scorches.setColorAt(i, _c.setRGB(v, v, v));
    });
    if (marks) {
      this.rings.instanceMatrix.needsUpdate = this.rings.instanceColor.needsUpdate = true;
      this.scorches.instanceMatrix.needsUpdate = this.scorches.instanceColor.needsUpdate = true;
    }
  }

  // === effects ===
  /** a shell bursts at (x, y, z); s is its size in world units */
  explosion(x, y, z, s) {
    this.spawn(x, y + 0.3 * s, z, 0, 0, 0, 0.16, 3 * s, 5.5 * s, FLASH, FIRE, 1, 1, 0, 0, SPR.flash);
    for (let i = this.n(6); i > 0; i--)
      this.spawn(x + rnd(-0.35, 0.35) * s, y + rnd(0.2, 0.6) * s, z + rnd(-0.35, 0.35) * s, rnd(-0.9, 0.9) * s, rnd(0.5, 1.8) * s, rnd(-0.9, 0.9) * s,
        rnd(0.45, 0.8), 1.5 * s, 3.2 * s, HOT, EMBER, 1, 1, 0, 2.5, SPR.FIRE);
    for (let i = this.n(9); i > 0; i--) {
      const a = rnd(6.283), v = rnd(1.5, 3.6) * s;
      this.spawn(x, y + 0.2, z, Math.cos(a) * v, rnd(3, 6.5) * Math.sqrt(s), Math.sin(a) * v, rnd(0.7, 1.2), 0.42 * s, 0.24 * s, DIRT, SOOT, 1, 0, 11, 0.4, SPR.chunk);
    }
    for (let i = this.n(8); i > 0; i--) {
      const a = rnd(6.283), v = rnd(2, 5) * s;
      this.spawn(x, y + 0.2, z, Math.cos(a) * v, rnd(2, 6) * Math.sqrt(s), Math.sin(a) * v, rnd(0.4, 0.8), 0.5 * s, 0.14 * s, SPARK, FIRE, 1, 1, 9, 0.6, SPR.spark);
    }
    for (let i = this.n(6); i > 0; i--)
      this.after(0.12 + i * 0.09, () => this.spawn(x + rnd(-0.3, 0.3) * s, y + 0.4 * s, z + rnd(-0.3, 0.3) * s, rnd(0.25, 0.6), rnd(0.9, 1.7) * Math.sqrt(s), rnd(-0.15, 0.15),
        rnd(2.2, 3.6), 1.4 * s, 4.2 * s, SOOT, SMOKE, 0.75, 0, 0, 0.25, SPR.SMOKE));
    this.addRing(x, y + 0.25, z, 0.3 * s, 2.8 * s, 0.5, FLASH);
    this.addScorch(x, y + 0.2, z, 1.25 * s, 75);         // the crater stays for some turns
    this.shake = Math.min(1, this.shake + 0.1 * s / this.S);
    this.cue('explosion', x, z, s / this.S / 1.6);
  }

  /** the first blow of an attack, the moment it is ordered: more bursts, and larger ones, the more men come (1 man: a puff; hundreds: a
   *  barrage). powder: shells burst; before gunpowder it is the charge that hits: dust, earth and sparks of steel. far: larger, for a camera
   *  that sees the whole map */
  strike(x, y, z, force, powder = true, far = 1) {
    const much = Math.min(1, Math.log2(1 + force) / 8), bursts = 1 + Math.round(much * 8), S = this.S * far;
    for (let i = 0; i < bursts; i++) this.after(i * 0.075, () => {
      const a = rnd(6.283), d = i ? rnd(0.3, 0.9 + 1.3 * much) * S : 0, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, s = (0.42 + 0.75 * much) * (i ? rnd(0.6, 1) : 1.15) * S;
      if (powder) return this.explosion(bx, y, bz, s);
      this.dirt(bx, y, bz, 1.5 * s);
      for (let k = this.n(5); k > 0; k--) this.spawn(bx + rnd(-0.4, 0.4) * s, y + 0.2 * s, bz + rnd(-0.4, 0.4) * s, rnd(-0.8, 0.8) * s, rnd(0.3, 1) * s, rnd(-0.8, 0.8) * s, rnd(0.7, 1.3), 1.1 * s, 3.4 * s, DIRT, SMOKE, 0.6, 0, 0, 1.6, SPR.SMOKE);
      for (let k = this.n(6); k > 0; k--) { const b = rnd(6.283), v = rnd(2, 4.5) * s; this.spawn(bx, y + 0.5 * s, bz, Math.cos(b) * v, rnd(1.5, 4) * Math.sqrt(s), Math.sin(b) * v, rnd(0.25, 0.5), 0.4 * s, 0.1 * s, SPARK, FIRE, 1, 1, 9, 0.6, SPR.spark); }
      this.addRing(bx, y + 0.2, bz, 0.3 * s, 2.2 * s, 0.4, DIRT); this.shake = Math.min(1, this.shake + 0.06 * s / S); if (i % 2 === 0) this.cue('impact', bx, bz, 0.3 + 0.6 * much);
    });
  }

  /** a rifle shot: a streak of light from a to b, there at once and gone in a blink */
  tracer(ax, ay, az, bx, by, bz, c = SPARK) {
    if (this.level === 0) return;
    const n = this.level === 2 ? 5 : 3;
    for (let i = 0; i < n; i++) { const u = (i + Math.random()) / n; this.spawn(ax + (bx - ax) * u, ay + (by - ay) * u + 0.05, az + (bz - az) * u, 0, 0, 0, 0.09 + 0.05 * u, 0.3 * this.S, 0.12 * this.S, arr(c), FIRE, 0.9, 1, 0, 0, SPR.glow); }
  }
  /** earth thrown up by a hit */
  dirt(x, y, z, s) {
    for (let i = this.n(5); i > 0; i--) { const a = rnd(6.283), v = rnd(0.6, 1.6) * s; this.spawn(x, y + 0.1, z, Math.cos(a) * v, rnd(2, 4) * Math.sqrt(s), Math.sin(a) * v, rnd(0.5, 0.9), 0.3 * s, 0.16 * s, DIRT, SOOT, 1, 0, 10, 0.4, SPR.chunk); }
    this.spawn(x, y + 0.2, z, 0, 0.6, 0, 0.8, 0.6 * s, 1.5 * s, DUST, DUST, 0.5, 0, 0, 1, SPR.dust);
  }
  /** the nuclear strike at (x, y, z): a blinding flash, a rising stem, a cap that rolls out with a ring around the
   *  stem, a shockwave that sweeps the ground, a long glow and smoke that hangs, a scorched place for minutes. tid: the
   *  territory (for the view's flash on the land). Level 1 shows a reduced version. */
  nuke(x, y, z, tid = null) {
    if (this.level === 0) return;
    const S = this.S, full = this.level === 2, n = k => this.n(k);
    this.cue('nuke_flash', x, z, 1);
    if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') window.dispatchEvent(new CustomEvent('bollwerk:nuke', { detail: { x, z, terr: tid } }));
    this.spawn(x, y + 1.5 * S, z, 0, 0, 0, 0.55, 14 * S, 26 * S, WHITE, FLASH, 1, 1, 0, 0, SPR.glow, false);
    this.spawn(x, y + 1.2 * S, z, 0, 0, 0, 6.5, 9 * S, 13 * S, FIRE, EMBER, 0.55, 1, 0, 0, SPR.glow, false);          // the long glow
    this.shake = 1;
    this.after(0.25, () => {
      this.cue('nuke_blast', x, z, 1);
      this.shake = 1;
      this.addRing(x, y + 0.3, z, S, 14 * S, 1.9, WHITE); this.addRing(x, y + 0.3, z, 0.5 * S, 9 * S, 2.4, FLASH);
      this.addScorch(x, y + 0.25, z, 5.5 * S, 260);
      for (let i = n(34); i > 0; i--) { const a = rnd(6.283), v = rnd(4, 9) * S; this.spawn(x, y + 0.3, z, Math.cos(a) * v, rnd(0.3, 1.2), Math.sin(a) * v, rnd(1.2, 2.2), 1.2 * S, 3.2 * S, DUST, ASH, 0.55, 0, 0, 1.3, SPR.dust); }
    });
    // the stem: fire below, smoke above, rising for three seconds
    for (let t = 0.2; t < 3.2; t += full ? 0.09 : 0.2) this.after(t, () => {
      const h = Math.min(1, t / 2.6) * 5.2 * S;
      this.spawn(x + rnd(-0.35, 0.35) * S, y + h * rnd(0.2, 1), z + rnd(-0.35, 0.35) * S, 0, rnd(1.2, 2.4) * S, 0, rnd(1.4, 2.4), 1.6 * S, 2.6 * S, HOT, EMBER, 0.9, t < 1.6 ? 1 : 0, 0, 0.3, t < 1.6 ? SPR.FIRE : SPR.SMOKE);
      this.shake = Math.max(this.shake, 0.55);
    });
    // the cap: it forms at the top of the stem, rolls outwards and turns from fire to smoke; a ring around the stem below it
    this.after(1.1, () => {
      const top = y + 5.4 * S;
      for (let i = n(18); i > 0; i--) { const a = rnd(6.283), r = rnd(0, 1.6) * S; this.spawn(x + Math.cos(a) * r, top + rnd(-0.4, 0.6) * S, z + Math.sin(a) * r, Math.cos(a) * rnd(0.4, 1.1) * S, rnd(0.3, 0.8) * S, Math.sin(a) * rnd(0.4, 1.1) * S, rnd(1.6, 2.6), 2.6 * S, 5.2 * S, HOT, EMBER, 0.95, 1, 0, 0.5, SPR.FIRE); }
      for (let i = n(16); i > 0; i--) this.after(rnd(0.8, 2.4), () => { const a = rnd(6.283), r = rnd(0.4, 2.6) * S; this.spawn(x + Math.cos(a) * r, top + rnd(-0.2, 0.9) * S, z + Math.sin(a) * r, Math.cos(a) * 0.3 * S, rnd(0.15, 0.4) * S, Math.sin(a) * 0.3 * S, rnd(5, 8), 3.4 * S, 6.5 * S, SOOT, SMOKE, 0.85, 0, 0, 0.15, SPR.SMOKE); });
      this.addRing(x, y + 3.6 * S, z, 0.8 * S, 3.4 * S, 2.6, ASH);
    });
    if (full) for (let t = 3; t < 11; t += 0.7) this.after(t, () => this.haze(x, y, z, 2.2 * S));
    this.fire(x, y, z, 1.6 * S, full ? 12 : 0);
  }

  /** a fire that burns on for `secs` seconds at a place: flames and a thin smoke */
  fire(x, y, z, s, secs = 6) {
    if (this.level < 2) return;
    for (let t = 0; t < secs; t += 0.22) this.after(t, () => {
      this.spawn(x + rnd(-0.2, 0.2) * s, y + 0.2 * s, z + rnd(-0.2, 0.2) * s, 0, rnd(0.5, 1.1) * s, 0, rnd(0.45, 0.7), 0.9 * s, 1.5 * s, HOT, EMBER, 0.9, 1, 0, 0.5, SPR.FIRE);
      if (Math.random() < 0.35) this.spawn(x, y + 0.9 * s, z, rnd(0.1, 0.4), rnd(0.6, 1.1), 0, rnd(2, 3.2), 0.9 * s, 2.6 * s, SOOT, SMOKE, 0.5, 0, 0, 0.2, SPR.SMOKE);
    });
  }
  /** smoke that hangs over a battlefield */
  haze(x, y, z, s) { this.spawn(x + rnd(-1, 1) * s, y + rnd(0.4, 1) * s, z + rnd(-1, 1) * s, rnd(0.1, 0.3), rnd(0.1, 0.3), rnd(-0.1, 0.1), rnd(4, 6.5), 1.6 * s, 3.4 * s, ASH, SMOKE, 0.32, 0, 0, 0.1, SPR.SMOKE); }
  /** dust under running feet and tracks */
  puff(x, y, z, s) { this.spawn(x, y + 0.1, z, rnd(-0.2, 0.2), rnd(0.2, 0.5), rnd(-0.2, 0.2), rnd(0.5, 0.9), 0.3 * s, 0.9 * s, DUST, DUST, 0.35, 0, 0, 1.2, SPR.dust); }

  muzzle(x, y, z, tx, tz) {
    const dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz) || 1, s = this.S;
    this.spawn(x + dx / l * 0.5 * s, y, z + dz / l * 0.5 * s, 0, 0, 0, 0.1, 1.3 * s, 0.5 * s, FLASH, FIRE, 1, 1, 0, 0, SPR.flash);
    for (let i = this.n(2); i > 0; i--)
      this.spawn(x + dx / l * 0.5 * s, y, z + dz / l * 0.5 * s, dx / l * rnd(0.5, 1.5), rnd(0.3, 0.8), dz / l * rnd(0.5, 1.5), rnd(0.5, 0.9), 0.5 * s, 1.2 * s, ASH, SMOKE, 0.5, 0, 0, 1.5, SPR.SMOKE);
  }

  /** a (the attacker) fires on b: {banner: {x, y, z}, figs: [{x, y, z}]}. k: 1 one roll, larger a barrage (blitz). */
  attack(a, b, { k = 1, conquered = false, color = null, lossA = 0 } = {}) {
    if (this.level === 0) return;
    const S = this.S, T = b.banner, n = this.n(Math.round(2 + 2 * k));
    const from = i => a.figs.length ? a.figs[i % a.figs.length] : a.banner;
    for (let i = 0; i < n; i++) {
      const s = from(i), ang = rnd(6.283), rad = rnd(0.2, 1) * S, tx = T.x + Math.cos(ang) * rad, tz = T.z + Math.sin(ang) * rad;
      const g = this.groundAt(tx, tz), t = { x: tx, y: g.y, z: tz }, dist = Math.hypot(tx - s.x, tz - s.z);
      const delay = i * 0.08 + rnd(0.04), dur = Math.min(0.85, 0.36 + dist * 0.012), size = S * (0.5 + 0.12 * k) * (i === 0 ? 1.25 : 0.85);
      this.after(delay, () => this.muzzle(s.x, s.y + 0.45 * S, s.z, tx, tz));
      this.shell({ x: s.x, y: s.y + 0.45 * S, z: s.z }, t, Math.min(9, 1 + dist * 0.22), dur, delay, SPARK, 0.5 * S, () => this.explosion(t.x, t.y, t.z, size));
    }
    if (lossA > 0 && b.figs.length && a.figs.length) for (let i = 0; i < Math.min(2, this.n(2)); i++) {
      const s = b.figs[i % b.figs.length], t = a.figs[Math.floor(rnd(a.figs.length))], dist = Math.hypot(t.x - s.x, t.z - s.z), delay = 0.14 + i * 0.1;
      this.after(delay, () => this.muzzle(s.x, s.y + 0.45 * S, s.z, t.x, t.z));
      this.shell({ x: s.x, y: s.y + 0.45 * S, z: s.z }, t, Math.min(9, 1 + dist * 0.22), Math.min(0.85, 0.36 + dist * 0.012), delay, FIRE, 0.4 * S, () => this.explosion(t.x, t.y, t.z, 0.45 * S));
    }
    if (conquered) this.after(0.55, () => this.conquest(T.x, T.y, T.z, color));
  }

  /** a territory falls: a big blast and a sweep in the new owner's colour */
  conquest(x, y, z, color) {
    const S = this.S, c = color ? arr(color) : GOLD;
    this.explosion(x, y, z, 1.35 * S);
    this.addRing(x, y + 0.3, z, 0.4 * S, 4.2 * S, 0.95, c);
    for (let i = this.n(26); i > 0; i--) {
      const a = rnd(6.283), v = rnd(2.2, 3.6) * S;
      this.spawn(x, y + 0.4, z, Math.cos(a) * v, rnd(0.2, 1), Math.sin(a) * v, rnd(0.6, 1), 0.7 * S, 0.2 * S, c, c, 1, 1, 0, 1.6, SPR.glow);
    }
    for (let i = this.n(12); i > 0; i--)
      this.spawn(x + rnd(-1, 1) * S, y + 0.3, z + rnd(-1, 1) * S, 0, rnd(1.5, 3.5), 0, rnd(0.9, 1.5), 0.6 * S, 0.2 * S, c, WHITE, 1, 1, -0.5, 0.5, SPR.spark);
    this.shake = Math.min(1, this.shake + 0.25);
  }

  /** a player's last territory falls: three blasts, a wide slow ring, the colours going up and raining down */
  eliminated(x, y, z, color) {
    const S = this.S, c = arr(color);
    this.cue('rout', x, z, 1);
    for (let i = 0; i < 3; i++) this.after(0.5 + i * 0.22, () => {
      const px = x + rnd(-1.4, 1.4) * S, pz = z + rnd(-1.4, 1.4) * S;
      this.explosion(px, this.groundAt(px, pz).y, pz, 1.5 * S);
    });
    this.after(0.5, () => {
      this.addRing(x, y + 0.3, z, S, 9 * S, 1.6, WHITE);
      this.addRing(x, y + 0.3, z, 0.5 * S, 6 * S, 1.3, c);
      for (let i = this.n(54); i > 0; i--) {
        const a = rnd(6.283), v = rnd(0.5, 2.6) * S;
        this.spawn(x, y + 0.5, z, Math.cos(a) * v, rnd(5, 10) * Math.sqrt(S), Math.sin(a) * v, rnd(1.3, 2.2), 0.7 * S, 0.3 * S, c, c, 1, 1, 9, 0.3, SPR.spark);
      }
      for (let i = this.n(10); i > 0; i--)
        this.spawn(x + rnd(-1, 1) * S, y + 0.6 * S, z + rnd(-1, 1) * S, rnd(0.2, 0.7), rnd(1, 2.2), rnd(-0.2, 0.2), rnd(3, 4.5), 2.4 * S, 6 * S, SOOT, SMOKE, 0.85, 0, 0, 0.2, SPR.SMOKE);
      this.shake = 1;
    });
  }

  /** reinforcements arrive: parachutes come down, dust where they land, a ring in the owner's colour */
  place(x, y, z, color, n = 1) {
    if (this.level === 0) return;
    const S = this.S, c = arr(color), fall = 0.6, h = 4.5 * S;
    if (n > 0) { this.cue('parachute', x, z, Math.min(1, n / 5)); this.after(fall * 0.85, () => this.cue('place', x, z, Math.min(1, n / 5))); }
    for (let i = Math.min(3, this.n(Math.min(3, n))); i > 0; i--)
      this.spawn(x + rnd(-0.7, 0.7) * S, y + h, z + rnd(-0.7, 0.7) * S, 0, -h / fall * 0.92, 0, fall, 1.1 * S, 1.0 * S, SILK, SILK, 2.2, 0, 0, 0, SPR.chute, false);
    this.after(fall * 0.85, () => {
      for (let i = this.n(9); i > 0; i--) {
        const a = rnd(6.283), v = rnd(0.8, 1.8) * S;
        this.spawn(x, y + 0.2, z, Math.cos(a) * v, rnd(0.2, 0.7), Math.sin(a) * v, rnd(0.6, 1), 0.7 * S, 1.6 * S, DUST, DUST, 0.6, 0, 0, 2.2, SPR.dust);
      }
      for (let i = this.n(6); i > 0; i--)
        this.spawn(x + rnd(-0.6, 0.6) * S, y + 0.3, z + rnd(-0.6, 0.6) * S, 0, rnd(1.2, 2.6), 0, rnd(0.6, 1), 0.5 * S, 0.15 * S, c, WHITE, 1, 1, 0, 0, SPR.spark);
      this.addRing(x, y + 0.25, z, 0.3 * S, 1.7 * S, 0.6, c);
    });
  }

  /** troops move: a column of lights in the owner's colour runs from a to b */
  fortify(a, b, color) {
    if (this.level === 0) return;
    const S = this.S, c = arr(color), dist = Math.hypot(b.x - a.x, b.z - a.z), dur = Math.min(1.3, 0.5 + dist * 0.03), n = this.n(10);
    this.cue('march', a.x, a.z, 0.5);
    for (let i = 0; i < n; i++)
      this.shell({ x: a.x, y: a.y + 0.3, z: a.z }, { x: b.x, y: b.y + 0.3, z: b.z }, Math.min(5, 0.6 * S + dist * 0.08), dur, i * 0.07, c, 0.7 * S,
        i === n - 1 ? () => this.place(b.x, b.y, b.z, color, 0) : null);
    this.addRing(a.x, a.y + 0.25, a.z, 1.4 * S, 0.3 * S, 0.5, c);
  }

  /** gold rising over a territory (a continent was captured) */
  fountain(x, y, z, color) {
    const S = this.S, c = arr(color);
    for (let i = this.n(9); i > 0; i--) {
      const a = rnd(6.283), v = rnd(0.3, 1.2) * S;
      this.spawn(x, y + 0.4, z, Math.cos(a) * v, rnd(3.5, 6.5) * Math.sqrt(S), Math.sin(a) * v, rnd(1, 1.7), 0.6 * S, 0.2 * S, i % 3 ? GOLD : c, GOLD, 1, 1, 6, 0.3, SPR.spark);
    }
    this.addRing(x, y + 0.25, z, 0.3 * S, 2.4 * S, 0.9, GOLD);
  }
}
