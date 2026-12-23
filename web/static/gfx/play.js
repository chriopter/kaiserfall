// What stands near the ground can be taken in the hand: men, horses, tents, trees, stones. Only a joke of the picture on this one screen:
// the game, its numbers and the other players know nothing of it.
//
//   pointer ─▶ pick(): the instance under it, out of the buffers that are drawn anyway (gfx/patrols.js, gfx/crowd.js, the tiles of gfx/near.js)
//     over it: a hand and a soft light      a click: a man answers, a tree is shaken      Shift and a click, or a quick nudge: a kick
//     a pull: take() ─▶ the instance hides, a Body of its own takes its place ─▶ held by a spring ─▶ let go: it flies, strikes, rolls, lies
//   whoever is struck becomes a Body too and falls like a skittle. A man gets up again: rise ─▶ dust ─▶ look ─▶ run home ─▶ give(): the instance is
//   back. Things lie where they lie until somebody leaves the ground (far()): then all of it stands again
//   who walks there himself (gfx/walk.js) shoots through the same: hit() ─▶ blow(): men fall, trees shake, a house gets holes and comes down (gfx/rubble.js),
//   and alarm(): the comrades duck, some shoot back (gfx/walk.js fired()): duck ─▶ dash to another place ─▶ aim ─▶ shoot ─▶ duck, for as long as host.foe() says
//
// Bodies are stiff, with a few balls on them that touch the ground (earth.height, one plane a body and frame); everything here is in metres from
// `o`, a place taken once when somebody comes near, so the numbers stay small. At most MOST of them; who lies still costs nothing.
//
// === kinds ===  === looks ===  === bits ===  === play ===
import * as THREE from '../vendor/three.module.min.js';
import { clamp, smooth, modelMaterial } from './geo.js?v=15';
import { CLOTH } from './crowd.js?v=1';
import { foliage, roots, hole } from './wood.js';
import { cue } from './fx.js?v=15';
import { OLD } from './near.js';
import { SOLID, FLOOR, HOLY, BEARS, strike, shards, heap } from './rubble.js';

export const REACH = 70;                                 // metres: from so far one can take things
const MOST = 60, G = 9.81, STEP = 1 / 90, EDGE = 5;      // EDGE: pixels that make a click a pull
const V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), ease = t => t * t * (3 - 2 * t);
const _a = V(), _b = V(), _c = V(), _d = V(), _r = V(), _n = V(), _t = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();

// === kinds ===
// figures: the weight in kilos, the middle's height, its size (both in figure heights), the balls that touch [x, y, z, r]
const four = (x, y, z, r) => [[x, y, z, r], [-x, y, z, r], [x, y, -z, r], [-x, y, -z, r]];
const FIGURE = {
  man: { m: 80, mid: 0.5, box: [0.34, 1, 0.26], at: [[0, 0.06, 0.02, 0.06], [0, 0.42, 0, 0.13], [0, 0.66, 0, 0.14], [0, 0.9, 0, 0.1], [0.19, 0.6, 0, 0.06], [-0.19, 0.6, 0, 0.06]] },
  rider: { m: 480, mid: 0.72, box: [0.5, 1.3, 1.5], at: [...four(0.11, 0.06, 0.42, 0.06), [0, 0.75, 0.3, 0.2], [0, 0.75, -0.35, 0.2], [0, 1.25, 0.05, 0.13], [0, 1.1, 0.62, 0.1]] },
  gun: { m: 600, mid: 0.4, box: [1.2, 0.7, 1.6], at: [...four(0.5, 0.1, 0.25, 0.1), [0, 0.1, -0.9, 0.08], [0, 0.75, 0.7, 0.08]] },
  tent: { m: 45, mid: 0.45, box: [1.5, 1.3, 2.2], at: [...four(0.72, 0.04, 1.1, 0.04), [0, 1.3, 1.1, 0.05], [0, 1.3, -1.1, 0.05]] },
  flag: { m: 14, mid: 0.9, box: [0.2, 2, 0.5], at: [[0, 0.03, 0, 0.03], [0, 1, 0, 0.04], [0, 2, 0, 0.06], [0, 1.6, -0.6, 0.04]] },
};
/** where a thing of the ground can be taken: balls [height, radius] in its own height and width; trunk: its thickness */
const TREE = { leaf: { trunk: 0.034, crown: [[0.62, 0.21]] }, fir: { trunk: 0.026, crown: [[0.28, 0.17], [0.52, 0.12], [0.74, 0.07]] }, acacia: { trunk: 0.034, crown: [[0.74, 0.24]] }, palm: { trunk: 0.03, crown: [[0.9, 0.2]] }, bush: { trunk: 0.02, crown: [[0.15, 0.19]] } };
const STONE = new Set(['rock', 'slab', 'stone', 'fence']), MEN = new Set(['man', 'rider']);
const CRY = ['!', '?!', '#@%!', '!!', '…!'];

// === looks ===
/** a figure as the crowd wears it (gfx/patrols.js has the same step), but its own: uStep: where in its step and how far, uBend: how the back bends from the hips [forward, sideways], uSit: [he sits, his knees before him; his weapon is put down] */
function figureMaterial(own, map) {
  const m = map ? modelMaterial() : new THREE.MeshLambertMaterial({ vertexColors: true }), U = m.userData.U = { uOwn: { value: own.clone() }, uStep: { value: new THREE.Vector2() }, uBend: { value: new THREE.Vector2() }, uSit: { value: new THREE.Vector2() }, uCloth: { value: 1 } };
  m.customProgramCacheKey = () => 'play-figure-3' + !!map; m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `attribute vec3 aPart; uniform vec3 uOwn; uniform vec2 uStep, uBend; uniform vec2 uSit; uniform float uCloth; ${CLOTH}\n` + sh.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = color.rgb * mix(vec3(1.0), uCloth > 0.5 ? cloth(uOwn, position, 1.0) : uOwn, aPart.x);')
      .replace('#include <begin_vertex>', `vec3 pb = position; if (aPart.z > 0.5) pb = vec3(0.0); float low_ = 1.0 - smoothstep(0.0, 0.45, pb.y);
      pb.z += low_ * 0.2 * uStep.y * sin(uStep.x) * sign(pb.x + 0.001); pb.y += low_ * 0.06 * uStep.y * max(0.0, cos(uStep.x) * sign(pb.x + 0.001));
      { float k = smoothstep(0.34, 0.52, pb.y), h = pb.y - 0.43; vec2 b = uBend * k; pb.yz = mix(pb.yz, vec2(0.43 + h * cos(b.x) - pb.z * sin(b.x), h * sin(b.x) + pb.z * cos(b.x)), k); h = pb.y - 0.43; pb.xy = mix(pb.xy, vec2(pb.x * cos(b.y) + h * sin(b.y), 0.43 + h * cos(b.y) - pb.x * sin(b.y)), k); }
      if (uSit.y > 0.5) { pb.z = min(pb.z, 0.25); pb.y = min(pb.y, 1.12); }
      if (uSit.x > 0.0) {
        if (pb.y < 0.43) { float d_ = 0.43 - pb.y, th_ = min(d_, 0.21), a_ = uSit.x * 1.5708, on_ = 1.0 - step(0.2101, d_); pb.y = 0.43 - th_ * cos(a_) - (d_ - th_) + on_ * pb.z * sin(a_); pb.z = pb.z * mix(1.0, cos(a_), on_) + th_ * sin(a_); }
      }
      vec3 transformed = pb;`);
  };
  return m;
}
/** leaves, bark, earth and stone, lit as they are where they stood (gfx/near.js) */
function leafyMaterial(hue) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: foliage(), alphaTest: 0.42, side: THREE.DoubleSide }); if (hue) m.color.setRGB(...hue);
  m.customProgramCacheKey = () => 'play-leafy-1'; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); };
  return m;
}
/** the light on what lies under the hand: the same thing once more, added */
function glowMaterial(leafy, figure) {
  const m = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false, ...(leafy ? { map: foliage(), alphaTest: 0.42, side: THREE.DoubleSide } : {}) });
  if (figure) { const U = m.userData.U = { uStep: { value: new THREE.Vector2() } }; m.customProgramCacheKey = () => 'play-glow-figure'; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = 'attribute vec3 aPart; uniform vec2 uStep;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = aPart.z > 0.5 ? vec3(0.0) : position; transformed.z += (1.0 - smoothstep(0.0, 0.45, position.y)) * 0.17 * uStep.y * sin(uStep.x) * sign(position.x + 0.001);'); }; }
  return m;
}
/** an instanced body's own vertices, without its instances */
const bare = new WeakMap();
function plain(g) {
  if (!bare.has(g)) { const n = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) if (!a.isInterleavedBufferAttribute) n.setAttribute(k, a); n.index = g.index; n.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 2); bare.set(g, n); }
  return bare.get(g);
}
/** a bird that flies off: two wings and a body, one unit from tip to tip */
function bird() {
  const g = new THREE.BufferGeometry(), P = [0, 0, 0.28, -0.5, 0.02, -0.02, -0.04, 0, -0.12, 0, 0, 0.28, 0.04, 0, -0.12, 0.5, 0.02, -0.02, 0, 0.02, 0.34, 0.045, 0, 0, -0.045, 0, 0, 0.045, 0, 0, 0, 0, -0.34, -0.045, 0, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  const U = { uWing: { value: 0 } }, m = new THREE.MeshLambertMaterial({ color: '#2b2622', side: THREE.DoubleSide }); m.userData.U = U; m.customProgramCacheKey = () => 'play-bird'; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = 'uniform float uWing;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += abs(position.x) * uWing;'); };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; return mesh;
}

// === bits ===
// what flies about: dust, leaves, crumbs of earth; one draw call of points, each a small picture worked out in the shader
const BITS = 420;
class Bits {
  constructor() {
    const g = this.g = new THREE.BufferGeometry(), at = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(BITS * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.p = at('position', 3); this.c = at('aTint', 4); this.s = at('aSort', 3); this.list = Array.from({ length: BITS }, () => ({ life: 0 })); this.next = 0; this.n = 0;      // aSort: kind (0 dust, 1 a leaf, 2 a crumb), size, turn
    this.U = { uScale: { value: 1 }, uSun: { value: new THREE.Color(1, 1, 1) } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 aTint; attribute vec3 aSort; uniform float uScale; varying vec4 vTint; varying vec2 vSort; void main() { vTint = aTint; vSort = aSort.xz; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(380.0, aSort.y * uScale / max(1e-9, gl_Position.w)); }',
      fragmentShader: `uniform vec3 uSun; varying vec4 vTint; varying vec2 vSort; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float c = cos(vSort.y), s = sin(vSort.y); p = vec2(c * p.x + s * p.y, c * p.y - s * p.x); float a, l = 1.0;
        if (vSort.x < 0.5) { float r = length(p); a = vTint.a * (1.0 - smoothstep(0.1, 1.0, r)) * (0.75 + 0.25 * sin(p.x * 5.0 + vSort.y * 9.0) * sin(p.y * 4.0 + vSort.y * 5.0)); }
        else if (vSort.x < 1.5) { a = vTint.a * step(abs(p.y), 0.42 * (1.0 - p.x * p.x)); l = p.y > 0.0 ? 1.12 : 0.86; }
        else { float r = length(p * vec2(1.0, 1.25)) + 0.12 * sin(atan(p.y, p.x) * 3.0 + vSort.y * 7.0); a = vTint.a * step(r, 0.9); l = 0.75 - 0.45 * gl_PointCoord.y + 0.5 * (1.0 - r); }
        if (a < 0.01) discard; gl_FragColor = vec4(vTint.rgb * uSun * l, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  put(sort, x, y, z, vx, vy, vz, size, life, rgb, alpha = 1) { const b = this.list[this.next = (this.next + 1) % BITS]; Object.assign(b, { sort, x, y, z, vx, vy, vz, size, life, full: life, rgb, alpha, turn: Math.random() * 6.3, spin: rnd(-5, 5), low: -1e9 }); this.n = 1; return b; }
  dust(x, y, z, n, wide = 0.5, size = 0.7, rgb = [0.36, 0.30, 0.21]) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = rnd(0.2, 1.2) * wide; this.put(0, x + Math.cos(a) * wide * 0.4, y + rnd(0, 0.3) * wide, z + Math.sin(a) * wide * 0.4, Math.cos(a) * v, rnd(0.2, 0.9) * wide, Math.sin(a) * v, size * rnd(0.6, 1.3), rnd(0.7, 1.6), rgb, 0.42); } }
  leaves(x, y, z, n, wide, rgb) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * wide, v = rnd(0.7, 1.3); this.put(1, x + Math.cos(a) * r, y + rnd(-0.5, 0.5) * wide, z + Math.sin(a) * r, rnd(-0.6, 0.6), rnd(-0.3, 0.8), rnd(-0.6, 0.6), rnd(0.14, 0.26), rnd(3, 6.5), rgb.map(c => c * v), 1); } }
  crumbs(x, y, z, n, wide, up, size = 0.14) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = rnd(0.2, 1) * wide * 1.6, k = rnd(0.6, 1.2); this.put(2, x + Math.cos(a) * wide * 0.5, y, z + Math.sin(a) * wide * 0.5, Math.cos(a) * v, rnd(0.4, 1) * up, Math.sin(a) * v, size * rnd(0.5, 1.8), rnd(1.6, 3.2), [0.115 * k, 0.076 * k, 0.046 * k]); } }
  tick(dt, ground, scale, sun) {
    if (!this.n) { this.mesh.visible = false; return false; } let n = 0; this.U.uScale.value = scale; this.U.uSun.value.copy(sun).multiplyScalar(1.7);
    for (const b of this.list) {
      if (b.life <= 0) continue; b.life -= dt; if (b.life <= 0) continue;
      const drag = Math.exp(-dt * [1.8, 2.2, 0.1][b.sort]); b.vx *= drag; b.vz *= drag; b.vy = b.sort === 0 ? b.vy * drag + 0.12 * dt : b.sort === 1 ? b.vy * drag - 2.6 * dt : b.vy - G * dt; if (b.sort === 1) { b.vx += Math.sin(b.life * 3 + b.turn) * 1.4 * dt; b.vz += Math.cos(b.life * 2.6 + b.turn) * 1.4 * dt; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.turn += b.spin * dt; if (b.sort === 0) b.size += dt * 0.7;
      if (b.sort) { if (b.low < -1e8) b.low = ground(b.x, b.z) + b.size * 0.25; if (b.y < b.low) { b.y = b.low; b.vy *= -0.25; b.vx *= 0.4; b.vz *= 0.4; b.spin *= 0.2; } }
      const u = b.life / b.full; this.p.array.set([b.x, b.y, b.z], n * 3); this.c.array.set([...b.rgb, b.alpha * (b.sort ? Math.min(1, b.life * 2) : Math.min(1, (1 - u) * 8) * u)], n * 4); this.s.array.set([b.sort, b.size, b.turn], n * 3); n++;
    }
    this.n = n; this.g.setDrawRange(0, n); for (const a of [this.p, this.c, this.s]) a.needsUpdate = true; this.mesh.visible = n > 0; return n > 0;
  }
}

// === play ===
export class Play {
  /** host: the view's side: near() (gfx/near.js), camera, canvas, controls, sun: the light's colour, on(): may he play now, shadow(), stir(), drop(): the press is ours, pressed(), make(object): its shaders, talk(body): a man was spoken to */
  constructor(host) {
    Object.assign(this, { host, near: null, o: { x: 0, z: 0 }, bodies: [], holes: [], birds: [], gone: [], piles: [], walls: new Map(), doomed: [], under: null, hand: null, live: false, over: false, time: 0, rest: 0, gx: 0, gz: 0, mouse: null });
    this.group = new THREE.Group(); this.bits = new Bits(); this.group.add(this.bits.mesh); this.glows = {}; this.ray = new THREE.Raycaster(); this.signs = [];
    this.rootG = roots(); this.holeG = hole(); this.earthM = leafyMaterial(); this.holeM = leafyMaterial(); Object.assign(this.holeM, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const c = host.canvas, on = (t, f) => addEventListener(t, f, true);
    on('pointerdown', e => e.target === c && this._down(e)); on('pointermove', e => this._move(e)); on('pointerup', e => this._up(e)); on('pointercancel', e => { if (this.hand?.id === e.pointerId) this._let(false); });
    c.addEventListener('pointerleave', () => { this.mouse = null; }); addEventListener('blur', () => { if (this.hand) this._let(false); });
    const css = document.createElement('style'); css.textContent = '.cry{position:fixed;left:0;top:0;z-index:2;pointer-events:none;padding:2px 9px 3px;background:#fbf6e6;color:#1d1a14;border:1.5px solid #1d1a14;border-radius:12px;font:700 15px/1.2 system-ui,sans-serif;white-space:nowrap}.cry::after{content:"";position:absolute;left:50%;bottom:-6px;width:8px;height:8px;margin-left:-5px;background:inherit;border:solid #1d1a14;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}canvas#board.hand{cursor:grab}canvas#board.hold{cursor:grabbing}'; document.head.append(css);
  }
  /** somebody is down here: where everything is measured from; its shaders are made before the first thing is taken */
  _arrive(near) {
    this.near = near; const { M, earth } = near, e = this.host.camera.position; this.o = { x: Math.round(e.x * M), z: Math.round(e.z * M) }; this.live = true; near.group.add(this.group); near.patrols.taken = this.taken = new Map();
    if (this.ready) return; this.ready = true; const g = this._figure('man'), lay = new THREE.Group(); lay.add(new THREE.Mesh(g, figureMaterial(new THREE.Color(), true)), new THREE.Mesh(this.rootG, this.earthM), new THREE.Mesh(g, this._glow(false, true)), new THREE.Mesh(this.rootG, this._glow(true, false)), this.bits.mesh.clone()); this.host.make(lay);
  }
  _figure(kind) { const [p, f] = this.near.patrols.meshes[kind]; return plain((f || p).mesh.geometry); }
  _glow(leafy, figure) { return this.glows[leafy + '' + figure] ||= glowMaterial(leafy, figure); }
  ground(x, z) { const { near, o } = this, M = near.M; return near.groundY((x + o.x) / M, (z + o.z) / M) * M; }
  /** he has left the ground: everything stands again where it stood */
  far() {
    if (!this.live) return; this.host.gone?.(); this._let(false); for (const b of [...this.bodies]) this.give(b); for (const h of this.holes) this.group.remove(h); for (const b of this.birds) this.group.remove(b.mesh);
    for (const p of this.piles) this.group.remove(p.mesh || p); this.piles = []; this.walls.clear(); this.doomed = []; for (const g of this.gone) { g.put[g.at + 4] = g.wide; g.put[g.at + 5] = g.high; g.sort.dirty = true; } for (const s of this.signs) s.el.remove();
    this.holes = []; this.birds = []; this.gone = []; this.signs = []; this.bits.n = 0; this.bits.mesh.visible = false; this.near.patrols.taken = null; this.near.group.remove(this.group); this.live = this.over = false; this.under = null; this._light(null); this._cursor('');
  }
  _cursor(c) { if (c === this._c) return; this._c = c; this.host.canvas.classList.toggle('hand', c === 'hand'); this.host.canvas.classList.toggle('hold', c === 'hold'); }

  // --- who is there ---
  /** every figure near by, as it is drawn now: visit(a candidate); they are one object each, made anew */
  _figures(visit, want = null) {      // want(x, z): only those; the ground under a man is asked for then
    const on = (kind, x, z, ...rest) => { if (!want || want(x, z)) visit(kind, x, this.ground(x, z), z, ...rest); };
    const { near, o } = this, { earth, M, patrols, army } = near, ax = earth.anchor.x * M - o.x, az = earth.anchor.z * M - o.z;
    for (const kind of Object.keys(FIGURE)) for (const m of patrols.meshes[kind] || []) if (m?.mesh.visible) { const A = m.buf.array; for (let i = 0, k = 0; i < m.n; i++, k += 12) if (m.who?.[i] && !this.taken.has(m.who[i])) on(kind, A[k] + ax, A[k + 2] + az, A[k + 3], A[k + 4], A[k + 5], A[k + 6], m.who[i], null, 0, A[k + 8], A[k + 9], A[k + 10]); }
    army.crowd?.each((kind, x, z, yaw, size, seed, data, at, tid) => { if (FIGURE[kind] && !data[at + 11]) on(kind, x * M - o.x, z * M - o.z, yaw, size * M, seed, 0, null, data, at, tid); });
  }
  /** trees and stones around a place */
  _things(x, z, far, visit, want = null) {
    const { near, o } = this, X = x + o.x, Z = z + o.z;
    for (const s of near.sorts) {
      if (!s.kinds.some(k => TREE[k] || STONE.has(k)) || !s.count) continue; const T = s.tile, R = s.kinds.includes('stone') ? Math.min(far, 24) : far;
      for (let j = Math.floor((Z - R) / T); j <= (Z + R) / T; j++) for (let i = Math.floor((X - R) / T); i <= (X + R) / T; i++) {
        const tile = s.tiles.get(i + ',' + j); if (!tile) continue;
        for (const kind in tile.put) if (TREE[kind] || STONE.has(kind)) { const p = tile.put[kind]; for (let k = 0; k < p.length; k += 9) { const tx = p[k] - o.x, tz = p[k + 2] - o.z; if (p[k + 4] && Math.abs(p[k] - X) < R && Math.abs(p[k + 2] - Z) < R && (!want || want(tx, tz, p[k + 4]))) visit(kind, tx, this.ground(tx, tz) + p[k + 1], tz, p, k, s); } }
      }
    }
  }
  /** a point of the window -> a ray in metres */
  _ray(x, y) {
    const { near, o, host, ray } = this, M = near.M; host.camera.updateMatrixWorld(); ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, host.camera);
    const p = host.camera.position; return { o: V().set(p.x * M - o.x, p.y * M, p.z * M - o.z), d: ray.ray.direction.clone() };
  }
  /** what a ray meets first: {kind, t, x, y, z, yaw, size | wide, high ...}, or a Body that lies about, or null */
  pick(r, far = REACH * 1.5, least = 1) {
    const { o: e, d } = r, slack = 0.004; let best = null, top = far;
    // an upright line of the height h over a place, r thick: -> how far along the ray, or nothing
    const line = (x, y, z, h, w) => { const ax = x - e.x, az = z - e.z, t = ax * d.x + az * d.z + (y + h / 2 - e.y) * d.y; if (t < least || t > top + 4) return 0; const cy = clamp(e.y + d.y * t, y, y + h), u = ax * d.x + (cy - e.y) * d.y + az * d.z, q = Math.hypot(e.x + d.x * u - x, e.y + d.y * u - cy, e.z + d.z * u - z); return q < w + slack * u ? u - w * 0.5 : 0; };
    const flat = Math.hypot(d.x, d.z) || 1e-9, beside = (x, z, w = 2.6) => { const ax = x - e.x, az = z - e.z, u = Math.max(0, (ax * d.x + az * d.z) / flat); return u < far + w && Math.hypot(ax - d.x / flat * u, az - d.z / flat * u) < w + slack * u; };      // whoever stands off the ray's way is not asked
    const take = (t, make) => { if (t > 0 && t < top) { top = t; best = make(t); } };
    this._figures((kind, x, y, z, yaw, size, seed, walk, man, data, at, tid, g, b) => { if (size < 0.9) return; const F = FIGURE[kind], w = Math.min(F.box[0], F.box[2]) * size * 0.55, long = kind === 'rider' ? 0.45 * size : 0, s = Math.sin(yaw) * long, c = Math.cos(yaw) * long; let t = line(x, y, z, F.box[1] * size, w); if (long) t = Math.max(t, line(x + s, y, z + c, size * 1.2, w), line(x - s, y, z - c, size * 0.9, w)); take(t, t => ({ t, kind, x, y, z, yaw, size, seed, walk, man, data, at, own: man ? new THREE.Color(tid, g, b) : this.near.colour(tid).clone() })); }, beside);
    this._things(e.x + d.x * 25, e.z + d.z * 25, far * 0.6, (kind, x, y, z, p, k, sort) => {
      const wide = p[k + 4], high = p[k + 5]; let t = 0; if (TREE[kind]) { const K = TREE[kind]; if (high > 5 && !this.near.afoot && Math.hypot(x - e.x, z - e.z) < 2.5 + 0.35 * wide) return; t = line(x, y, z, high * 0.6, Math.max(0.15, K.trunk * high)); for (const [h, w] of K.crown) { const u = line(x, y + (h - w * 0.4) * high, z, w * 0.8 * high, w * wide * 0.7); if (u && (!t || u < t)) t = u; } } else t = line(x, y, z, high * 0.5, wide * 0.8);      // (a fence counts as a post in its middle)
     
      take(t, t => ({ t, kind, x, y, z, yaw: p[k + 3], wide, high, put: p, at: k, sort, hue: [p[k + 6], p[k + 7], p[k + 8]] }));
    }, (x, z, wide) => beside(x, z, 0.6 + wide));
    for (const b of this.bodies) { _a.copy(b.p).sub(e); const t = _a.dot(d), q = Math.sqrt(Math.max(0, _a.lengthSq() - t * t)); if (q < b.R * 0.6) for (const c of b.at) { this._spot(b, c, _b).sub(e); const u = _b.dot(d), w = Math.sqrt(Math.max(0, _b.lengthSq() - u * u)); if (u > 0 && w < c[3] + 0.18 + slack * u) take(u, t => ({ t, body: b, kind: b.kind })); } }
    if (!best) return null; if (least < 1) return best;      // a shot asks for the ground itself
    // a hill before it hides it
    for (let i = 1; i < 12; i++) { const t = (top - 1) * i / 12; if (e.y + d.y * t < this.ground(e.x + d.x * t, e.z + d.z * t) - 0.3) return null; }
    return best;
  }
  _spot(b, c, out) { return out.set(c[0], c[1], c[2]).applyQuaternion(b.q).add(b.p); }

  // --- bodies ---
  /** an instance becomes a body of its own; null: too many already */
  take(hit) {
    if (hit.body) { const b = hit.body; b.state = 'fly'; b.still = 0; return b; }
    if (this.bodies.length >= MOST) { const old = this.bodies.find(b => b.state === 'lie' && !MEN.has(b.kind)) || this.bodies.find(b => ['run', 'look', 'dust'].includes(b.state)); if (!old) return null; this.give(old); }
    const F = FIGURE[hit.kind], T = TREE[hit.kind], b = { kind: hit.kind, hit, p: V(), q: new THREE.Quaternion().setFromAxisAngle(UP, hit.yaw), v: V(), w: V(), state: 'fly', t: 0, still: 0, gy: 0, gx: 0, gz: 0, seen: 0, lives: true, bend: new THREE.Vector2(), step: new THREE.Vector2() }; let box, mesh;
    if (F) {
      const s = b.size = Math.max(hit.size, 1.7);      // (one who has only just come still grows; in the hand he is a whole man)
      b.mid = F.mid * s; box = F.box.map(v => v * s); b.m = F.m; b.at = F.at.map(([x, y, z, r]) => [x * s, y * s - b.mid, z * s, r * s]); b.scale = [s, s, s]; const g = this._figure(hit.kind);
      mesh = new THREE.Mesh(g, figureMaterial(hit.own, !!g.attributes.uv)); mesh.material.userData.U.uCloth.value = ['man', 'rider', 'gun'].includes(hit.kind) ? 1 : 0;
      if (hit.man) { b.home = { x: hit.x + this.o.x, z: hit.z + this.o.z, yaw: hit.yaw }; this.taken.set(hit.man, b.home); } else { hit.data[hit.at + 11] = 1; this.near.army.crowd.recompose = true; b.home = { x: hit.x + this.o.x, z: hit.z + this.o.z, yaw: hit.yaw, still: true }; }
    } else {
      const { wide, high } = hit, sort = hit.sort, [p, f] = sort.meshes[sort.kinds.indexOf(hit.kind)]; b.wide = wide; b.high = high;
      if (T) { const bush = hit.kind === 'bush', r = b.ball = bush ? 0.1 * wide : 0.05 * high + 0.25; b.mid = high * 0.3; box = [wide * 0.4, high, wide * 0.4]; b.m = 5 * high * high + 20; b.at = [[0, -b.mid - r * 0.3, 0, r * 0.8], [0, -b.mid * 0.3, 0, Math.max(0.1, T.trunk * high)]]; for (const [h, w] of T.crown) for (let i = 0; i < 4; i++) { const a = i * 1.571 + h * 7; b.at.push([Math.cos(a) * w * wide * 0.62, h * high - b.mid, Math.sin(a) * w * wide * 0.62, w * wide * 0.3]); } b.at.push([0, high * 0.9 - b.mid, 0, 0.06 * wide]); b.root = !hit.loose; }
      else if (hit.kind === 'fence') { b.mid = 0.5; box = [3, 1, 0.2]; b.m = 25; b.at = [[-1.4, -0.45, 0, 0.05], [1.4, -0.45, 0, 0.05], [-1.4, 0.5, 0, 0.05], [1.4, 0.5, 0, 0.05]]; }
      else { b.mid = high * 0.15; box = [wide * 1.7, high, wide * 1.5]; b.m = 900 * wide * wide * high + 4; b.at = [[0, 0.35 * high, 0, 0.35 * high], [0, -0.1 * high, 0, 0.4 * high], ...[0, 1.26, 2.51, 3.77, 5.03].map(a => [Math.cos(a) * wide * 0.55, 0.05 * high, Math.sin(a) * wide * 0.45, 0.28 * Math.min(wide, high)])]; }
      b.scale = [wide, high, wide]; const g = (f || p).mesh.geometry, leafy = !!g.attributes.uv && (f || p).mesh.material.side === THREE.DoubleSide; mesh = new THREE.Mesh(plain(g), leafy ? leafyMaterial(hit.hue) : Object.assign(modelMaterial(), { color: new THREE.Color(...hit.hue) }));
      hit.put[hit.at + 4] = hit.put[hit.at + 5] = 0; sort.dirty = true; this.gone.push({ put: hit.put, at: hit.at, wide, high, sort });
    }
    const [x, y, z] = box; b.i = [12 / (b.m * (y * y + z * z)), 12 / (b.m * (x * x + z * z)), 12 / (b.m * (x * x + y * y))]; b.R = Math.max(...b.at.map(c => Math.hypot(c[0], c[1], c[2]) + c[3])); b.p.set(hit.x, hit.y + b.mid, hit.z);
    mesh.scale.set(...b.scale); mesh.frustumCulled = false; mesh.castShadow = true; b.mesh = mesh; this.group.add(mesh); this.bodies.push(b); this._place(b); return b;
  }
  /** the instance is there again, the body is gone */
  give(b) {
    const i = this.bodies.indexOf(b); if (i < 0) return; this.bodies.splice(i, 1); this.group.remove(b.mesh); b.mesh.material.dispose(); b.lives = false; this.host.shadow();
    if (b.hit?.man) this.taken?.delete(b.hit.man); else if (b.hit?.data) { b.hit.data[b.hit.at + 11] = 0; this.near.army.crowd.recompose = true; }
  }
  _place(b) { const m = b.mesh; m.quaternion.copy(b.q); m.position.set(0, -b.mid, 0).applyQuaternion(b.q).add(b.p); const U = m.material.userData.U; if (U) { U.uBend.value.copy(b.bend); U.uStep.value.copy(b.step); U.uSit.value.set(b.sit || 0, b.state === 'post' && b.t > 0.4 ? 1 : 0); } }
  /** how quickly a blow along n at the arm r sets the body going there (1 / mass, with the turning) */
  _give(b, r, n) { _c.copy(r).cross(n); this._turn(b, _c).cross(r); return 1 / b.m + _c.dot(n); }
  /** a moment about the middle -> the turning it makes, in place */
  _turn(b, v) { _q2.copy(b.q).conjugate(); v.applyQuaternion(_q2); v.x *= b.i[0]; v.y *= b.i[1]; v.z *= b.i[2]; return v.applyQuaternion(b.q); }
  push(b, j, r) { b.v.addScaledVector(j, 1 / b.m); b.w.add(this._turn(b, _c.copy(r).cross(j))); }
  _speed(b, r, out) { return out.copy(b.w).cross(r).add(b.v); }
  /** one short step of a body that moves */
  _step(b, h) {
    const held = this.hand?.body === b; b.v.y -= G * h; let touch = 0;
    if (held) {                                          // the spring at the place where it was taken
      const H = this.hand; _r.copy(H.arm).applyQuaternion(b.q); _a.copy(b.p).add(_r); _b.copy(H.to).sub(_a); const heavy = clamp(Math.log10(b.m / 60) * 0.5, 0, 1), l = _b.length(); _b.multiplyScalar(Math.min(14 - 7 * heavy, (26 - 10 * heavy) / Math.max(l, 1e-6))); _b.y += G * h; _b.sub(this._speed(b, _r, _d)); const s = _b.length();
      if (s > 1e-6) { _n.copy(_b).divideScalar(s); this.push(b, _b.multiplyScalar(0.35 / this._give(b, _r, _n)), _r); } b.w.multiplyScalar(Math.exp(-h * 3.5)); }
    _n.set(-b.gx, 1, -b.gz).normalize();
    for (const c of b.at) {
      _r.set(c[0], c[1], c[2]).applyQuaternion(b.q); const X = b.p.x + _r.x, Y = b.p.y + _r.y, Z = b.p.z + _r.z, deep = b.gy + b.gx * (X - b.px) + b.gz * (Z - b.pz) + c[3] - Y; if (deep <= 0) continue; touch++;
      _r.addScaledVector(_n, -c[3]); this._speed(b, _r, _a); const vn = _a.dot(_n);
      if (vn < 0) {
        const e = -vn > 1.4 ? 0.32 : 0, jn = -(1 + e) * vn / this._give(b, _r, _n); if (-vn > 2.2) b.hitAt = Math.max(b.hitAt || 0, -vn);
        _t.copy(_a).addScaledVector(_n, -vn); const s = _t.length(); this.push(b, _b.copy(_n).multiplyScalar(jn), _r); if (s > 1e-4) { _t.divideScalar(s); this.push(b, _b.copy(_t).multiplyScalar(-Math.min(0.62 * jn, s / this._give(b, _r, _t))), _r); }
      }
      b.p.addScaledVector(_n, Math.min(deep, 0.5) * 0.35);
    }
    b.w.multiplyScalar(Math.exp(-h * (touch ? 2.6 : 0.25))); if (touch) b.v.multiplyScalar(Math.exp(-h * 0.5)); const w = b.w.length(); if (w > 16) b.w.multiplyScalar(16 / w);
    b.p.addScaledVector(b.v, h); const a = b.w.length() * h; if (a > 1e-7) b.q.premultiply(_q.setFromAxisAngle(_a.copy(b.w).normalize(), a)).normalize(); b.touch = touch;
  }
  /** trunks, houses and the castle stand in the way of what flies */
  _walls(b) {
    if (b.wallAt && Math.hypot(b.p.x - b.wallAt.x, b.p.z - b.wallAt.z) < 6) { /* the same as before */ } else {
      b.wallAt = { x: b.p.x, z: b.p.z }; b.walls = []; const { near, o } = this; this._things(b.p.x, b.p.z, 14, (kind, x, y, z, p, k) => { if (TREE[kind] && kind !== 'bush') b.walls.push([x, z, TREE[kind].trunk * p[k + 5], y + p[k + 5] * 0.8]); });
      const s = near.sorts[1], T = s.tile, X = b.p.x + o.x, Z = b.p.z + o.z; for (let j = Math.floor((Z - 16) / T); j <= (Z + 16) / T; j++) for (let i = Math.floor((X - 16) / T); i <= (X + 16) / T; i++) { const t = s.tiles.get(i + ',' + j); for (const kind in t?.put) { const p = t.put[kind]; for (let k = 0; k < p.length; k += 9) if (p[k + 4] && Math.hypot(p[k] - X, p[k + 2] - Z) < 16) b.walls.push([p[k] - o.x, p[k + 2] - o.z, (kind === 'church' ? 6 : 4) * p[k + 4], this.ground(p[k] - o.x, p[k + 2] - o.z) + 7 * p[k + 5]]); } }
    }
    const r = TREE[b.kind] ? 0.3 : Math.min(0.5, b.R * 0.4);
    for (const [x, z, w, top] of b.walls) { const dx = b.p.x - x, dz = b.p.z - z, d = Math.hypot(dx, dz), k = w + r; if (d >= k || d < 0.01 || b.p.y > top) continue; const nx = dx / d, nz = dz / d, vn = b.v.x * nx + b.v.z * nz; b.p.x += nx * (k - d); b.p.z += nz * (k - d); if (vn < 0) { b.v.x -= 1.45 * vn * nx; b.v.z -= 1.45 * vn * nz; b.w.y += rnd(-2, 2); if (vn < -3) { b.hitAt = -vn; this.bits.dust(b.p.x - nx * r, b.p.y, b.p.z - nz * r, 4, 0.5, 0.6); } } }
  }
  /** bodies strike each other, and whoever stands in their way */
  _strike(fast) {
    for (const b of fast) for (const c of this.bodies) {
      if (c === b || c.kind === 'shard' && b.kind === 'shard' || fast.includes(c) && fast.indexOf(c) < fast.indexOf(b) || c.state === 'root' || b.p.distanceTo(c.p) > b.R + c.R) continue;
      let deep = 0, B = null, C = null; for (const x of b.at) { this._spot(b, x, _a); for (const y of c.at) { const d = x[3] + y[3] - _a.distanceTo(this._spot(c, y, _b)); if (d > deep) { deep = d; B = _a.clone(); C = _b.clone(); } } } if (!B) continue;
      const n = B.clone().sub(C).normalize(), at = B.clone().add(C).multiplyScalar(0.5), rb = at.clone().sub(b.p), rc = at.clone().sub(c.p), v = this._speed(b, rb, V()).sub(this._speed(c, rc, V())).dot(n), share = c.m / (b.m + c.m); b.p.addScaledVector(n, deep * 0.5 * share); if (c.state === 'fly') c.p.addScaledVector(n, -deep * 0.5 * (1 - share));
      if (v < 0) { const j = -1.3 * v / (this._give(b, rb, n) + this._give(c, rc, n)); this.push(b, _b.copy(n).multiplyScalar(j), rb); if (v < -1 || c.state === 'fly') { this._fell(c); this.push(c, _b.copy(n).multiplyScalar(-j), rc); } }
    }
    if (!fast.length) return; const hits = [], by = (x, z) => fast.some(b => Math.abs(b.p.x - x) < b.R + 2 && Math.abs(b.p.z - z) < b.R + 2);
    this._figures((kind, x, y, z, yaw, size, seed, walk, man, data, at, tid, g, bl) => {
      const F = FIGURE[kind], h = F.box[1] * size, w = Math.min(F.box[0], F.box[2]) * size * 0.45;
      for (const b of fast) { if (Math.abs(b.p.x - x) > b.R + 2 || Math.abs(b.p.z - z) > b.R + 2) continue; for (const c of b.at) { this._spot(b, c, _a); if (_a.y < y - 0.3 || _a.y > y + h + c[3] || Math.hypot(_a.x - x, _a.z - z) > w + c[3]) continue; hits.push([b, { kind, x, y, z, yaw, size, seed, walk, man, data, at, own: man ? new THREE.Color(tid, g, bl) : this.near.colour(tid).clone() }, _a.clone()]); return; } }
    }, by);
    for (const [b, hit, at] of hits) { const c = this.take(hit); if (!c) break; const v = this._speed(b, _r.copy(at).sub(b.p), V()), k = Math.min(1, 1.5 * b.m / (b.m + c.m)); this.knock(c, v.multiplyScalar(k), at); b.v.multiplyScalar(1 - 0.35 * Math.min(1, c.m / b.m)); }
  }
  /** a blow: he falls over, head over heels if it was a strong one */
  knock(b, v, at = b.p) {
    this._fell(b); const s = v.length(); b.v.copy(v); b.v.y += 0.8 + 0.14 * s; b.w.copy(UP).cross(v).multiplyScalar(at.y < b.p.y ? -0.5 : 0.55).addScaledVector(UP, rnd(-1.5, 1.5)); cue('place', (b.p.x + this.o.x) / this.near.M, (b.p.z + this.o.z) / this.near.M, 0.4); return b;
  }
  /** whatever he was doing: now he flies */
  _fell(b) { if (b.state !== 'root') { b.state = 'fly'; b.still = b.sit = 0; b.step.y = 0; b.sign?.(); } }

  // --- what a man does when he lies there --- each state: how long, what goes on in it (u: 0 .. 1), what comes next
  _man(b, dt) {
    b.t += dt; const eye = this.eye, to = Math.atan2(eye.x - b.p.x, eye.z - b.p.z), horse = b.kind === 'rider', next = s => { b.state = s; b.t = 0; }, stand = () => { b.p.y = this.ground(b.p.x, b.p.z) + b.mid; b.q.setFromAxisAngle(UP, b.yaw); };
    if (b.state === 'lie') { const u = b.t / b.wait; b.step.set(b.t * 9, u > 0.72 ? 0.5 : 0); if (u < 1) return u > 0.72; b.from = { p: b.p.clone(), q: b.q.clone() }; b.yaw = to; next('rise'); return true; }
    if (b.state === 'rise') { const u = Math.min(1, b.t / (horse ? 1.6 : 1.15)), k = ease(u), y = this.ground(b.from.p.x, b.from.p.z) + b.mid; b.q.slerpQuaternions(b.from.q, _q.setFromAxisAngle(UP, b.yaw), k); b.p.set(b.from.p.x, b.from.p.y + (y - b.from.p.y) * k + Math.sin(u * Math.PI) * 0.12, b.from.p.z); b.bend.set(Math.sin(u * Math.PI) * 0.9, 0); b.step.set(u * 5, (1 - k) * 0.8); if (u === 1) { next('dust'); stand(); } return true; }
    if (b.state === 'dust') { const u = b.t / 1.3; b.bend.set(0.28 + 0.22 * Math.sin(b.t * 15), 0.16 * Math.sin(b.t * 7.5)).multiplyScalar(Math.min(1, 5 * (1 - u))); if (Math.random() < dt * 14) this.bits.dust(b.p.x, b.p.y + rnd(-0.5, 0.3), b.p.z, 1, 0.35, 0.4); if (u >= 1) { next('look'); b.calm = Math.random() < 0.4; b.sign = this.host.scold?.(b, b.calm) || this.cry(b, b.calm ? '…' : CRY[Math.floor(Math.random() * CRY.length)], 1.5); } return true; }
    if (b.state === 'look') {                            // he salutes, stiff as a post, or he jumps up and down with anger
      const u = b.t / 1.6; b.bend.set(b.calm ? -0.1 * Math.min(1, 6 * u, 6 * (1 - u)) : 0.12 * Math.sin(b.t * 18), b.calm ? 0 : 0.1 * Math.sin(b.t * 13)); stand(); if (!b.calm) b.p.y += Math.abs(Math.sin(b.t * 9)) * 0.16 * (u < 0.75 ? 1 : 0); if (u >= 1) { if (this.host.foe?.() && !horse) { b.foe = true; b.shots ||= 0; b.wait = 0.4; b.to = to; next('duck'); return true; } next('run'); if (Math.hypot(b.home.x - this.o.x - b.p.x, b.home.z - this.o.z - b.p.z) > 4) cue('rout', (b.p.x + this.o.x) / this.near.M, (b.p.z + this.o.z) / this.near.M, 0.3); } return true; }
    const face = (want, k) => { b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * (1 - Math.exp(-dt * k)); stand(); };
    if (b.state === 'talk') { face(to, 8); const l = b.mouth || 0; b.step.set(0, 0); b.bend.set(-0.05 + 0.17 * l, 0.03 * Math.sin(b.t * 1.7) + 0.05 * l * Math.sin(b.t * 5)); b.p.y += 0.02 * l; return Math.abs(Math.sin((to - b.yaw) / 2)) > 0.01 || 'calm'; }
    if (b.state === 'post') {                            // his weapon is laid down meanwhile; sent somewhere: he goes there and stays until he is let go: b.to: {x, z, yaw, sit}
      const g = b.to, x = g.x - b.p.x, z = g.z - b.p.z, d = Math.hypot(x, z); b.sit = (b.sit || 0) + ((g.sit && d < 0.3 ? 1 : 0) - (b.sit || 0)) * (1 - Math.exp(-dt * 5)); if (d > 0.06) { const v = Math.min(d / dt, g.fast || 2.4); b.yaw += Math.atan2(Math.sin(Math.atan2(x, z) - b.yaw), Math.cos(Math.atan2(x, z) - b.yaw)) * (1 - Math.exp(-dt * (d > 0.5 ? 9 : 1))); b.p.x += x / d * v * dt; b.p.z += z / d * v * dt; b.step.set(b.step.x + dt * 9, d > 0.25 ? 1 : 0.4); stand(); b.there = false; } else { b.step.y *= Math.exp(-dt * 9); face(g.yaw ?? to, 7); b.there = true; }
      const l = b.mouth || 0, k = 1 - Math.exp(-dt * 7); b.bend.x += ((g.bend || 0) + 0.14 * l - b.bend.x) * k; b.bend.y += (0.04 * Math.sin(b.t * 1.3) + 0.05 * l * Math.sin(b.t * 5) - b.bend.y) * k; b.p.y -= (b.sit || 0) * (g.low || 0); return !b.there || Math.abs(b.sit - (g.sit ? 1 : 0)) > 0.01 || Math.abs((g.bend || 0) - b.bend.x) > 0.12 || Math.abs(Math.sin(((g.yaw ?? to) - b.yaw) / 2)) > 0.01 || 'calm'; }
    if (b.state === 'duck') { const u = Math.min(1, Math.max(0, b.t) * 5, Math.max(0, b.wait + 0.2 - b.t) * 4); face(b.to, 9); b.bend.set(0.95 * u + 0.05 * Math.sin(b.t * 9) * u, 0.1 * u * Math.sin(b.t * 5)); b.p.y -= 0.1 * u; if (b.t > b.wait) { b.bend.set(0, 0); this._on(b, next); } return true; }
    if (b.state === 'dash') {                            // bent low he runs to where he will shoot from
      const x = b.dash.x - b.p.x, z = b.dash.z - b.p.z, d = Math.hypot(x, z); if (d < 0.2 || b.t > 2.5) { b.step.set(0, 0); next('aim'); return true; } const v = Math.min(4.6, d / dt); face(Math.atan2(x, z), 12); b.p.x += x / d * v * dt; b.p.z += z / d * v * dt; b.bend.set(0.42, 0); b.step.set(b.step.x + dt * 15, 1.25); stand(); return true; }
    if (b.state === 'aim') {
      face(to, 10); b.bend.set(0.1, 0); if (b.t > (b.eyed ||= rnd(0.75, 1.35)) && !b.fired) { b.fired = true; const s = Math.sin(b.yaw), c = Math.cos(b.yaw), x = b.p.x + s * 1.2, y = b.p.y + 0.35, z = b.p.z + c * 1.2; this.host.fired?.(x, y, z, s, c, b); } if (b.fired) b.bend.x = 0.1 - 0.3 * Math.exp(-(b.t - b.eyed) * 6); if (b.t > b.eyed + 0.6) { b.fired = false; b.eyed = 0; b.wait = rnd(0.7, 1.7) + (this.host.foe?.()?.load || 0) * 0.6; b.to = to; next('duck'); } return true; }
    if (b.state === 'run') {
      b.sit = 0; const h = b.home, x = h.x - this.o.x - b.p.x, z = h.z - this.o.z - b.p.z, far = Math.hypot(x, z), v = (horse ? 6 : 3.4) * clamp(0.25 + far / 2.5, 0, 1) * (far > 40 ? far / 40 : 1);
      if (far < 0.25 || b.t > 25) { const d = Math.atan2(Math.sin(h.yaw - b.yaw), Math.cos(h.yaw - b.yaw)); b.step.y *= Math.exp(-dt * 8); b.yaw += d * (1 - Math.exp(-dt * 9)); if (h.man !== null && !h.still) { b.p.x += x; b.p.z += z; } stand(); if (Math.abs(d) < 0.06 || b.t > 25) { this.give(b); } return true; }
      const d = Math.atan2(Math.sin(Math.atan2(x, z) - b.yaw), Math.cos(Math.atan2(x, z) - b.yaw)); b.yaw += d * (1 - Math.exp(-dt * 8)); b.p.x += x / far * Math.min(far, v * dt); b.p.z += z / far * Math.min(far, v * dt); b.bend.set(0.12, 0); b.step.set(b.step.x + dt * (4 + v * 2.4), 1.25); stand(); b.p.y += Math.abs(Math.sin(b.step.x)) * 0.05; return true;
    }
    return false;
  }
  /** he has ducked long enough: he shoots, from here or from some steps farther on, or it is over and he goes home */
  _on(b, next) {
    const f = b.foe && b.kind === 'man' && this.host.foe?.(); if (!f || Math.hypot(f.x - b.p.x, f.z - b.p.z) > 95) { b.foe = false; b.shots = 0; return next('run'); } if (b.shots && Math.random() < 0.35) return next('aim');
    const x = f.x - b.p.x, z = f.z - b.p.z, d = Math.hypot(x, z) || 1; for (let i = 0; i < 5; i++) { const side = rnd(2.5, 6) * (Math.random() < 0.5 ? -1 : 1), on = d > 28 ? rnd(2, 6) : d < 9 ? -rnd(2, 4) : rnd(-1, 2), u = b.p.x + (x * on - z * side) / d, v = b.p.z + (z * on + x * side) / d; if (f.free(u, v) && f.free((u + b.p.x) / 2, (v + b.p.z) / 2)) { b.dash = { x: u, z: v }; return next('dash'); } } next('aim');
  }
  /** a short word over his head; -> what takes it away */
  cry(b, text, secs) { const el = document.createElement('div'); el.className = 'cry'; el.textContent = text; document.body.append(el); const s = { el, b, until: this.time + secs }; this.signs.push(s); return () => { s.until = 0; }; }

  // --- the hand ---
  _down(e) {
    if (!this.live || this.hand || !this.host.on() || e.button !== 0 || e.ctrlKey) return; const hit = this.pick(this._ray(e.clientX, e.clientY)); if (!hit) return;
    const touch = e.pointerType === 'touch'; this.hand = { id: e.pointerId, hit, touch, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: this.time, at: performance.now(), shift: e.shiftKey, body: null };
    if (touch) { const h = this.hand; setTimeout(() => { if (this.hand === h && !h.body) { this.host.drop(); this._grab(); } }, 210); } else { e.stopPropagation(); e.preventDefault(); this.host.pressed(); } this.host.stir();
  }
  _move(e) {
    if (e.pointerType === 'mouse') this.mouse = e.target === this.host.canvas ? [e.clientX, e.clientY] : null; const h = this.hand; if (!h || e.pointerId !== h.id) return; const t = performance.now();
    h.x = e.clientX; h.y = e.clientY; const far = Math.hypot(h.x - h.x0, h.y - h.y0);
    if (!h.body) { if (h.touch) { if (far > 10) { this.hand = null; } return; } if (far > EDGE) this._grab(); } else if (h.touch) e.preventDefault();
    (h.way ||= []).push([t, h.x, h.y]); while (h.way.length > 2 && t - h.way[0][0] > 90) h.way.shift(); this.host.stir(); if (!h.touch) e.stopPropagation();
  }
  _up(e) {
    const h = this.hand; if (!h || e.pointerId !== h.id) return; if (h.touch) this.host.drop(); else e.stopPropagation(); h.x = e.clientX; h.y = e.clientY; const t = performance.now() - h.at, dx = h.x - h.x0, dy = h.y - h.y0;
    if (!h.body || h.shift || t < 170 && Math.hypot(dx, dy) > 12 && !h.body.root) { const b = h.body; this.hand = null; this.host.held(false); if (h.shift || Math.hypot(dx, dy) > 12) this.kick(b ? { ...h.hit, body: b } : h.hit, h.shift ? null : [dx, dy]); else this._click(h.hit); } else this._let(true);
    this._cursor(''); this.host.stir();
  }
  /** it is in the hand: a tree holds on to the ground at first */
  _grab() {
    const h = this.hand, r = this._ray(h.x0, h.y0), hit = h.hit; const b = this.take(hit); if (!b) { this.hand = null; return; } h.body = b; h.deep = hit.t; h.point = r.o.clone().addScaledVector(r.d, hit.t); h.arm = h.point.clone().sub(b.p).applyQuaternion(_q.copy(b.q).conjugate()); h.arm.clampLength(0, b.R); if (hit.kind === 'man') h.arm.set(0, 0.28 * b.size, -0.05); h.to = h.point.clone();      // a man is held by his collar
    h.lift = 0;
    this.host.held(true); this._cursor('hold'); if (b.root) { b.state = 'root'; b.foot = b.p.clone(); b.foot.y -= b.mid; b.stood = b.q.clone(); b.pull = 0; } else { b.state = 'fly'; b.sign?.(); if (MEN.has(b.kind)) b.sign = this.cry(b, '!', 1); cue('rout', (b.p.x + this.o.x) / this.near.M, (b.p.z + this.o.z) / this.near.M, 0.2); }
  }
  /** where the hand wants it: under the pointer, as far off as it was taken, a little lifted */
  _reach(dt) {
    const h = this.hand, r = this._ray(h.x, h.y), f = _a.set(0, 0, -1).applyQuaternion(this.host.camera.quaternion), deep = h.deep * h.dot || (h.dot = this._ray(h.x0, h.y0).d.dot(f), h.deep * h.dot); h.lift = Math.min(1, h.lift + dt * 3); h.to.copy(r.o).addScaledVector(r.d, deep / Math.max(0.2, r.d.dot(f))); h.to.y += (MEN.has(h.body.kind) ? 0.55 : 0.3) * h.lift; h.to.y = Math.max(h.to.y, this.ground(h.to.x, h.to.z) + 0.5);
  }
  /** let go; thrown: with the speed of the hand, and the faster it went upwards, the farther away */
  _let(thrown) {
    const h = this.hand; if (!h) return; this.hand = null; this.host.held(false); this._cursor(''); const b = h.body; if (!b) return;
    if (b.state === 'root') { this._settle(b); return; }
    if (thrown && h.way?.length > 1) { const [t0, x0, y0] = h.way[0], dt = Math.max(16, performance.now() - t0) / 1000, px = 2 * h.deep * Math.tan(this.host.camera.fov * Math.PI / 360) / innerHeight, vx = (h.x - x0) / dt * px, vy = (y0 - h.y) / dt * px, k = clamp(1 - Math.log10(b.m / 80) * 0.16, 0.45, 1); _a.set(1, 0, 0).applyQuaternion(this.host.camera.quaternion); _b.set(0, 0, -1).applyQuaternion(this.host.camera.quaternion).setY(0).normalize(); b.v.copy(_a).multiplyScalar(vx).addScaledVector(UP, vy * 0.75).addScaledVector(_b, Math.max(-4, vy * 0.6)).multiplyScalar(k).clampLength(0, 30); b.w.copy(UP).cross(b.v).multiplyScalar(0.22).addScaledVector(UP, rnd(-2, 2)); }
    b.still = 0;
  }
  /** a tree in the hand: it leans and shakes; pulled hard enough it comes out with its roots */
  _root(b, dt) {
    const h = this.hand, up = (h.y0 - h.y) / innerHeight, pull = Math.hypot(h.x - h.x0, (h.y - h.y0) * 1.4) / innerHeight; b.pull += (Math.min(1, pull * 5.5) - b.pull) * (1 - Math.exp(-dt * 7)); h.worn = (h.worn || 0) + dt * Math.max(0, b.pull - 0.35) * (up > 0.02 ? 1.5 : 0.6);
    _a.copy(h.to).sub(b.foot).setY(0); const l = _a.length(); if (l > 0.01) _a.divideScalar(l); const lean = Math.min(0.26, b.pull * 0.2 + h.worn * 0.12), shake = Math.sin(this.time * 31) * 0.014 * b.pull; _q.setFromAxisAngle(_b.copy(UP).cross(_a).normalize(), Math.min(lean, l / b.high) + shake); b.q.copy(b.stood).premultiply(_q); b.p.set(0, b.mid, 0).applyQuaternion(b.q).add(b.foot); b.p.y += h.worn * 0.5 * b.ball;
    if (Math.random() < dt * 26 * b.pull) { this.bits.crumbs(b.foot.x, b.foot.y + 0.1, b.foot.z, 1, b.ball, 2.4); } if (Math.random() < dt * 18 * b.pull) this._leaves(b, 1);
    if (h.worn > clamp(0.12 + b.high * 0.022, 0.12, 0.6)) this._uproot(b);
  }
  _uproot(b) {
    b.root = false; b.state = 'fly'; const { x, y, z } = b.foot, r = b.ball, ball = new THREE.Mesh(this.rootG, this.earthM); ball.castShadow = true; ball.frustumCulled = false; ball.scale.set(r * 1.25 / b.scale[0], r * 1.1 / b.scale[1], r * 1.25 / b.scale[2]); b.mesh.add(ball); this._hole(x, z, r * 1.15); b.v.y = 3.5; b.p.y += r * 0.4;
    this.bits.crumbs(x, y + 0.2, z, 46, r * 1.2, 6.5, 0.13 + r * 0.12); this.bits.dust(x, y, z, 16, r * 1.8, 1.4 + r); this._leaves(b, 22); cue('stone', (x + this.o.x) / this.near.M, (z + this.o.z) / this.near.M, 0.5); this._bird(b); this.host.shadow(); }
  _hole(x, z, r) { const h = new THREE.Mesh(this.holeG, this.holeM), y = this.ground(x, z), gx = (this.ground(x + 0.6, z) - y) / 0.6, gz = (this.ground(x, z + 0.6) - y) / 0.6; h.scale.set(r, r, r); h.position.set(x, y + 0.04, z); h.quaternion.setFromUnitVectors(UP, _a.set(-gx, 1, -gz).normalize()).multiply(_q.setFromAxisAngle(UP, x * 3)); h.frustumCulled = false; h.receiveShadow = false; h.renderOrder = 3; this.group.add(h); this.holes.push(h); }
  _leaves(b, n) { const K = TREE[b.kind]; if (!K || b.kind === 'palm') return; const c = K.crown[0], h = b.hit.hue, f = b.kind === 'fir' ? [0.075, 0.12, 0.062] : b.kind === 'leaf' ? [0.17, 0.26, 0.09] : [0.2, 0.24, 0.1]; _d.set(0, c[0] * b.high - b.mid, 0).applyQuaternion(b.q).add(b.p); this.bits.leaves(_d.x, _d.y, _d.z, n, c[1] * b.wide, f.map((v, i) => v * h[i])); }
  _bird(b) { if (b.kind === 'bush' || b.flown || this.birds.length > 5) return; b.flown = true; const mesh = bird(), a = Math.atan2(b.p.x - this.eye.x, b.p.z - this.eye.z) + rnd(-1.2, 1.2); mesh.visible = true; mesh.scale.setScalar(rnd(0.55, 0.8)); mesh.position.set(b.p.x, b.p.y + b.high * 0.5, b.p.z); this.group.add(mesh); this.birds.push({ mesh, a, t: 0, seed: Math.random() * 9 }); }
  /** the tree was not torn out: it swings back and stands as before */
  _settle(b) { b.state = 'sway'; b.t = 0; b.by = b.pull || 0.5; b.sway = b.sway || _a.set(0, 0, -1).applyQuaternion(this.host.camera.quaternion).setY(0).normalize().clone(); }
  /** a click: whoever lives answers, a tree is shaken, a stone stays a stone */
  _click(hit) {
    if (hit.body && !MEN.has(hit.kind)) return; if (MEN.has(hit.kind)) return this.host.talk?.(hit) || this._greet(hit);
    if (!TREE[hit.kind]) return; const b = this.take(hit); if (!b) return; b.foot = b.p.clone(); b.foot.y -= b.mid; b.stood = b.q.clone(); b.pull = 0.6; this._settle(b); this._leaves(b, 14); this._bird(b); cue('place', (b.p.x + this.o.x) / this.near.M, (b.p.z + this.o.z) / this.near.M, 0.15);
  }
  // --- a blow from afar ---
  /** what a short way from o along d meets: {t, what: 'ground' | 'house' | 'castle' | a kind of pick(), hit, n} or null */
  hit(o, d, far) {
    const { near } = this; let best = null; const p = this.pick({ o, d }, far, 0.05); if (p) best = { t: p.t, what: p.kind, hit: p }; const h = this.house(o, d, best ? best.t : far); if (h) best = h;
    const n = Math.ceil(far / 1.5), under = t => o.y + d.y * t < this.ground(o.x + d.x * t, o.z + d.z * t); for (let i = 1; i <= n; i++) { const t = far * i / n; if (best && far * (i - 1) / n > best.t) break; if (!under(t)) continue; let lo = far * (i - 1) / n, hi = t; for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (under(m)) hi = m; else lo = m; } if (!best || hi < best.t) best = { t: hi, what: 'ground', n: V().set(0, 1, 0) }; break; }
    const f = near.castle?.visible && this._castle(); if (f) { const x = o.x - f.x, z = o.z - f.z, c = Math.cos(0), s = strike([[[c, 0, 0, f.w], [-c, 0, 0, f.w], [0, 0, 1, f.d], [0, 0, -1, f.d], [0, 1, 0, f.h]]], { x, y: o.y - f.y, z }, d, best ? best.t : far); if (s) best = { t: s.t, what: 'castle', n: s.n }; }
    return best;
  }
  /** the castle as a block: its middle and half its size, in metres */
  _castle() { const { near, o } = this, b = near.spots?.[near.home]?.banner; if (!b || !near.castle) return null; const g = near.castle.geometry, k = near.castleU.uSize.value; if (!g.boundingBox) g.computeBoundingBox(); const B = g.boundingBox; return { x: b.x * near.M - o.x, y: near.castleU.uFoot.value.y, z: b.z * near.M - o.z, w: Math.max(-B.min.x, B.max.x) * k * 0.92, d: Math.max(-B.min.z, B.max.z) * k * 0.92, h: B.max.y * k * 0.7 }; }
  /** the houses around a place: visit(kind, x, y, z, yaw, wide, high, put, at, sort) */
  _houses(x, z, far, visit) { const { near, o } = this, s = near.sorts[1], T = s.tile, X = x + o.x, Z = z + o.z; for (let j = Math.floor((Z - far) / T); j <= (Z + far) / T; j++) for (let i = Math.floor((X - far) / T); i <= (X + far) / T; i++) { const tile = s.tiles.get(i + ',' + j); for (const kind in tile?.put) { const p = tile.put[kind]; for (let k = 0; k < p.length; k += 9) if (p[k + 4] && Math.abs(p[k] - X) < far && Math.abs(p[k + 2] - Z) < far) visit(kind, p[k] - o.x, this.ground(p[k] - o.x, p[k + 2] - o.z) + p[k + 1], p[k + 2] - o.z, p[k + 3], p[k + 4], p[k + 5], p, k, s); } } }
  /** the holy house of the old wars is a temple (gfx/near.js) */
  shape(kind) { return kind === 'church' && OLD.includes(this.near.id) ? 'temple' : kind; }
  house(o, d, far) {
    let best = null; this._houses(o.x + d.x * Math.min(far, 60) / 2, o.z + d.z * Math.min(far, 60) / 2, Math.min(far, 60) / 2 + 20, (kind, x, y, z, yaw, wide, high, put, at, sort) => {
      const c = Math.cos(yaw), s = Math.sin(yaw), ax = o.x - x, az = o.z - z, solid = SOLID[this.shape(kind)] || SOLID.cottage, r = strike(solid, { x: (c * ax - s * az) / wide, y: (o.y - y) / high, z: (c * az + s * ax) / wide }, { x: (c * d.x - s * d.z) / wide, y: d.y / high, z: (c * d.z + s * d.x) / wide }, best ? best.t : far);
      if (r) { const n = V().set((c * r.n.x + s * r.n.z) / wide, r.n.y / high, (c * r.n.z - s * r.n.x) / wide).normalize(); best = { t: r.t, what: 'house', kind, n, x, y, z, yaw, wide, high, put, at, sort }; }
    }); return best;
  }
  /** something strikes there: at: where, dir: its way, arm: how (gfx/arms.js ARMS); -> does it stick there? */
  blow(h, at, dir, arm) {
    const { x, y, z } = at, n = h.n || _d.copy(dir).negate(), X = (x + this.o.x) / this.near.M, Z = (z + this.o.z) / this.near.M;
    if (h.what === 'ground') { const wet = this.near.earth.height(x + this.o.x, z + this.o.z) < 0; if (wet) { this.bits.dust(x, y, z, 7, 0.5, 0.5, [0.5, 0.6, 0.66]); cue('impact', X, Z, 0.1); return false; } this.bits.dust(x, y, z, 4, 0.5, 0.6); this.bits.crumbs(x, y + 0.05, z, 6, 0.3, 3, 0.07); return true; }
    if (h.what === 'castle') { this.bits.dust(x, y, z, 5, 0.6, 0.6, [0.5, 0.47, 0.42]); cue('impact', X, Z, 0.2); return false; }
    if (h.what === 'house') { this._wall(h, at, n, arm); return !HOLY.has(h.kind); }
    const hit = h.hit; if (hit.kind in TREE) { if (!hit.body) { const b = this.take(hit); if (b) { b.foot = b.p.clone(); b.foot.y -= b.mid; b.stood = b.q.clone(); b.pull = 0.7; b.sway = _a.copy(dir).setY(0).normalize().clone(); this._settle(b); this._leaves(b, 12); this._bird(b); } } return true; }
    const b = this.take(hit); if (!b) return false; const k = clamp(1.1 - Math.log10(b.m / 80) * 0.35, 0.15, 1.6), v = V().copy(dir).setY(0).normalize().multiplyScalar(arm.push * k); v.y = 1.6 * k; this.knock(b, v, at); this.bits.dust(x, y, z, 4, 0.5, 0.5); if (MEN.has(b.kind)) { b.sign?.(); b.sign = this.cry(b, '!', 0.9); b.shot = true; this.host.cry?.(b); } this.alarm(x, z, b); return false;
  }
  /** a wall is struck: a hole, splinters; after some blows it all comes down. What is holy stands */
  _wall(h, at, n, arm) {
    const { x, y, z } = at, pale = [0.46, 0.42, 0.35]; this.bits.dust(x + n.x * 0.2, y, z + n.z * 0.2, 6, 0.8, 0.8, pale); cue('stone', (x + this.o.x) / this.near.M, (z + this.o.z) / this.near.M, 0.3); if (HOLY.has(h.kind)) return;
    for (let i = 0; i < 12; i++) this.bits.put(2, x + n.x * 0.1, y, z + n.z * 0.1, n.x * rnd(1, 4) + rnd(-1.5, 1.5), rnd(0.5, 3), n.z * rnd(1, 4) + rnd(-1.5, 1.5), rnd(0.07, 0.2), rnd(1.5, 3), [[0.38, 0.14, 0.08], [0.5, 0.45, 0.36], [0.15, 0.1, 0.06]][i % 3]);
    const key = h.put, all = this.walls.get(key) || this.walls.set(key, new Map()).get(key), w = all.get(h.at) || all.set(h.at, { worn: 0, holes: [] }).get(h.at); if (w.down) return; w.worn += arm.blow;
    const m = new THREE.Mesh(this.holeG, this.holeM), s = rnd(0.17, 0.26) * Math.min(1.5, arm.blow); m.scale.set(s, s * 0.35, s); m.position.copy(at).addScaledVector(n, 0.03); m.quaternion.setFromUnitVectors(UP, n).multiply(_q.setFromAxisAngle(UP, Math.random() * 6)); m.frustumCulled = false; m.renderOrder = 3; this.group.add(m); this.holes.push(m); w.holes.push(m);
    if (w.worn >= (BEARS[h.kind] || 4)) { w.down = true; this.doomed.push({ ...h, t: 0.35, way: _a.set(-n.x, 0, -n.z).clone(), holes: w.holes }); }      // it groans for a moment
  }
  /** it falls into its pieces */
  _crash(h) {
    const M = h.sort.meshes[h.sort.kinds.indexOf(h.kind)], g = (M[1] || M[0]).mesh.geometry, all = shards(h.kind, plain(g)), q = new THREE.Quaternion().setFromAxisAngle(UP, h.yaw), tint = new THREE.Color(h.put[h.at + 6], h.put[h.at + 7], h.put[h.at + 8]), mat = modelMaterial(); mat.side = THREE.DoubleSide; mat.color = tint;
    for (const m of h.holes) { this.group.remove(m); this.holes.splice(this.holes.indexOf(m), 1); } for (const b of [...this.bodies]) if (this.bodies.length + all.length > MOST && b.state !== 'root' && b !== this.hand?.body) this.give(b);
    h.put[h.at + 4] = h.put[h.at + 5] = 0; h.sort.dirty = true; this.gone.push({ put: h.put, at: h.at, wide: h.wide, high: h.high, sort: h.sort }); const A = FLOOR[h.kind]?.[0] || [0, 0, 4, 4];
    for (const s of all) {
      const b = { kind: 'shard', p: V(), q: q.clone(), v: V(), w: V(), state: 'fly', t: 0, still: 0, lives: true, bend: new THREE.Vector2(), step: new THREE.Vector2(), size: 1, mid: 0, scale: [h.wide, h.high, h.wide] }, [x, y, z] = [s.half[0] * h.wide, s.half[1] * h.high, s.half[2] * h.wide]; b.m = 40 + 260 * x * y * z; const flat = [x, y, z].indexOf(Math.min(x, y, z)), e = [x, y, z].map((v, k) => k === flat ? 0 : v * 0.85); b.at = [...four(e[0], -e[1], e[2], 0.07), ...four(e[0], e[1], e[2], 0.07)].filter((c, i, all) => all.findIndex(o => o.every((v, k) => Math.abs(v - c[k]) < 1e-9)) === i);      // thin as it is it stands on an edge for no longer than it must
      const L = [2 * x + 0.3, 2 * y + 0.3, 2 * z + 0.3];
      b.i = [12 / (b.m * (L[1] ** 2 + L[2] ** 2)), 12 / (b.m * (L[0] ** 2 + L[2] ** 2)), 12 / (b.m * (L[0] ** 2 + L[1] ** 2))]; b.R = Math.hypot(x, y, z) + 0.1; _a.set(s.at[0] * h.wide, s.at[1] * h.high, s.at[2] * h.wide).applyQuaternion(q); b.p.set(h.x, h.y, h.z).add(_a); const out = _b.copy(_a).setY(0).normalize().clone().multiplyScalar(Math.random() < 0.68 ? -1 : 1); b.v.copy(out).multiplyScalar(rnd(0.4, 1.6)).addScaledVector(h.way, rnd(0, 1)); b.v.y = rnd(-1, 0.6); b.w.copy(UP).cross(out).multiplyScalar(rnd(0.9, 2)).addScaledVector(UP, rnd(-0.5, 0.5));      // inwards the most of it
     
      b.mesh = new THREE.Mesh(s.geometry, mat); b.mesh.scale.set(...b.scale); b.mesh.castShadow = true; b.mesh.frustumCulled = false; this.group.add(b.mesh); this.bodies.push(b); this._place(b);
    }
    const pile = new THREE.Mesh(heap(), Object.assign(modelMaterial(), { color: tint })); pile.position.set(h.x, this.ground(h.x, h.z) - 0.1, h.z); pile.quaternion.copy(q); pile.frustumCulled = false; pile.castShadow = true; pile.scale.set(A[2] * h.wide * 0.85, 0.01, A[3] * h.wide * 0.85); this.group.add(pile); this.piles.push({ mesh: pile, high: 1.5 + 0.12 * A[2], t: 0 });
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * A[2] * h.wide; this.bits.dust(h.x + Math.cos(a) * r, h.y + rnd(0, 4), h.z + Math.sin(a) * r, 1, 2.2, 3.4, [0.44, 0.39, 0.32]); } this.bits.crumbs(h.x, h.y + 2.5, h.z, 50, A[2] * h.wide * 0.6, 4, 0.26); cue('collapse', (h.x + this.o.x) / this.near.M, (h.z + this.o.z) / this.near.M, 0.7); this.alarm(h.x, h.z, null, 30); this.host.shadow();
  }
  /** it bangs: those who stand near look there and duck, and a few shoot back; nobody is hurt by it */
  alarm(x, z, but = null, far = 18) {
    if (this.bodies.length > 44 || this.deaf > this.time) return; this.deaf = this.time + 0.8; const L = []; this._figures((kind, X, Y, Z, yaw, size, seed, walk, man, data, at, tid, g, b) => { if (kind !== 'man') return; const d = Math.hypot(X - x, Z - z); if (d < far) L.push([d, { kind, x: X, y: Y, z: Z, yaw, size, seed, walk, man, data, at, own: man ? new THREE.Color(tid, g, b) : this.near.colour(tid).clone() }]); }, (X, Z) => Math.hypot(X - x, Z - z) < far);
    L.sort((a, b) => a[0] - b[0]).slice(0, 8).forEach(([, hit], i) => { const b = this.take(hit); if (!b) return; b.yaw = hit.yaw; b.foe = this.near.afoot && i % 2 === 1 && this.bodies.filter(c => c.foe).length < 4; b.shots = 0; b.state = 'duck'; b.t = -0.12 * i; b.wait = b.foe ? rnd(0.5, 1.6) : rnd(1.8, 3.4); b.to = Math.atan2(x - b.p.x, z - b.p.z); });
  }
  /** he turns round and salutes */
  _greet(hit) { if (hit.body) return; const b = this.take(hit); if (!b) return; b.yaw = hit.yaw; b.state = 'greet'; b.t = 0; b.sign = this.cry(b, '!', 1.4); }
  /** a kick: away from the one who looks, or where the nudge went */
  kick(hit, way) {
    const b = this.take(hit); if (!b) return; _a.set(1, 0, 0).applyQuaternion(this.host.camera.quaternion); _b.set(0, 0, -1).applyQuaternion(this.host.camera.quaternion).setY(0).normalize(); const k = clamp(1 - Math.log10(b.m / 80) * 0.3, 0.12, 1.15);
    if (b.root) { b.foot = b.p.clone(); b.foot.y -= b.mid; b.stood = b.q.clone(); b.pull = 1; this._settle(b); this._leaves(b, 18); this._bird(b); return; }
    const v = way ? _a.clone().multiplyScalar(way[0] * 0.16).addScaledVector(_b, 3 - way[1] * 0.1) : _b.clone().multiplyScalar(8.5).addScaledVector(_a, rnd(-1, 1)); v.setY(0).clampLength(0, 11).multiplyScalar(k); v.y = 3.2 * k; b.sign?.(); this.knock(b, v, _c.copy(b.p).setY(b.p.y - 0.4)); this.bits.dust(b.p.x, b.p.y - b.mid, b.p.z, 5, 0.5, 0.6);
  }
  /** the pointer is over something: the view shows no land's box then */
  hover() { return this.live && this.over; }
  _look() {
    const at = this.mouse, hit = !this.hand && at && this.host.on() ? this.pick(this._ray(...at)) : null; this.under = hit; this.over = !!hit || !!this.hand?.body; if (!this.hand?.body) this._cursor(hit ? 'hand' : ''); this._light(hit);
  }
  _light(hit) {
    if (!hit) { if (this.lamp) this.lamp.visible = false; return; } const figure = !!FIGURE[hit.kind], b = hit.body; let g, leafy = false, s; if (b) { g = b.mesh.geometry; s = b.scale; leafy = b.kind !== 'shard' && b.mesh.material.side === THREE.DoubleSide; } else if (figure) { g = this._figure(hit.kind); s = [hit.size, hit.size, hit.size]; } else { const [p, f] = hit.sort.meshes[hit.sort.kinds.indexOf(hit.kind)], m = (f || p).mesh; g = plain(m.geometry); leafy = !!g.attributes.uv && m.material.side === THREE.DoubleSide; s = [hit.wide, hit.high, hit.wide]; }
    const m = this._glow(leafy, figure), same = this.lamp?.visible && this.lampOf === (b || hit.man || hit.put || hit.data); this.lampOf = b || hit.man || hit.put || hit.data; if (!this.lamp) { this.lamp = new THREE.Mesh(g, m); this.lamp.frustumCulled = false; this.lamp.renderOrder = 4; this.group.add(this.lamp); }
    this.lamp.geometry = g; this.lamp.material = m; this.lamp.visible = true; this.lamp.scale.set(...s); m.opacity = same ? m.opacity + (0.2 - m.opacity) * 0.2 : 0.05;
    if (b) { this.lamp.quaternion.copy(b.mesh.quaternion); this.lamp.position.copy(b.mesh.position); } else { this.lamp.quaternion.setFromAxisAngle(UP, hit.yaw); this.lamp.position.set(hit.x, hit.y, hit.z); } if (m.userData.U) m.userData.U.uStep.value.set(b ? b.step.x : this.near.U.uNow.value * 6.8 + (hit.seed || 0) * 6.28, b ? b.step.y : hit.walk ? 1 : 0);
  }

  // --- once a picture ---
  /** close: somebody is near the ground. -> is anything in motion */
  tick(dt, close) {
    const near = this.host.near(); if (this.near && near !== this.near) { if (this.live) { this.near.group.remove(this.group); this.bodies = []; this.gone = []; this.taken = null; this.live = false; } this.near = null; }
    if (!close) { this.far(); return false; } if (!this.live) this._arrive(near);
    const { earth, M } = near, e = this.host.camera.position, o = this.o; this.time += dt; this.group.position.set(o.x - earth.anchor.x * M, 0, o.z - earth.anchor.z * M); this.eye = V().set(e.x * M - o.x, e.y * M, e.z * M - o.z);
    this._look(); const fast = []; let busy = !!this.hand?.body, calm = false;      // calm: somebody breathes or speaks, and his shadow may stay as it is
    if (this.hand?.body) { this._reach(dt); if (this.hand.body.state === 'root') this._root(this.hand.body, dt); }
    const n = Math.max(1, Math.min(12, Math.ceil(dt / STEP))), h = dt / n;
    for (const b of [...this.bodies]) {
      if (b.state === 'fly') {
        b.gy = this.ground(b.p.x, b.p.z); b.px = b.p.x; b.pz = b.p.z; b.gx = (this.ground(b.p.x + 0.8, b.p.z) - b.gy) / 0.8; b.gz = (this.ground(b.p.x, b.p.z + 0.8) - b.gy) / 0.8; b.hitAt = 0; for (let k = 0; k < n; k++) this._step(b, h);
        const v = b.v.length(), held = this.hand?.body === b; if (v > 1.2) { fast.push(b); this._walls(b); } busy = true;
        if (MEN.has(b.kind)) { const air = held || !b.touch, k = 1 - Math.exp(-dt * 6); b.step.x += dt * (held ? 17 : 12); b.step.y += ((air ? 1.5 : 0.15) - b.step.y) * k; b.bend.x += ((held ? 0.35 * Math.sin(this.time * 7.3) : air ? 0.4 : 0.05) - b.bend.x) * k; b.bend.y += ((air ? 0.25 * Math.sin(this.time * 5.1 + b.m) : 0) - b.bend.y) * k; }
        if (b.hitAt > 2.5) { const s = clamp(b.hitAt / 12, 0.15, 1) * clamp(Math.log10(b.m) / 2.2, 0.5, 1.6); this.bits.dust(b.p.x, b.gy + 0.1, b.p.z, Math.ceil(5 * s), 0.8 * s + 0.2, 0.9 * s + 0.2); if (TREE[b.kind]) this._leaves(b, Math.ceil(9 * s)); if (!(this.thud > this.time)) { this.thud = this.time + 0.12; cue('place', (b.p.x + o.x) / M, (b.p.z + o.z) / M, clamp(s, 0.1, 0.9)); } }
        // it lies still
        if (!held && b.touch && v < 0.35 && b.w.length() < 0.5) { b.still += dt; if (b.still > 0.35) { if (b.kind === 'shard') { this.bodies.splice(this.bodies.indexOf(b), 1); b.lives = false; this.piles.push(b.mesh); this._place(b); continue; } b.state = 'lie'; b.t = 0; b.wait = rnd(1.8, 3.8); b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.bend.set(0, 0); b.step.set(0, 0); } } else b.still = 0;
        if (b.touch && !held) b.slow = (b.slow || 0) + dt; else b.slow = 0; if (b.slow > (b.kind === 'shard' ? 2.5 : 6)) { b.v.multiplyScalar(0.9); b.w.multiplyScalar(0.9); }      // on a slope it would roll for ever
      } else if (b.state === 'root') busy = true;
      else if (b.state === 'sway') { b.t += dt; const a = Math.sin(b.t * 13) * 0.05 * b.by * Math.exp(-b.t * 2.2); b.q.copy(b.stood).premultiply(_q.setFromAxisAngle(_b.copy(UP).cross(b.sway).normalize(), a)); b.p.set(0, b.mid, 0).applyQuaternion(b.q).add(b.foot); busy = true; if (b.t > 2.2) { const g = this.gone.findIndex(g => g.put === b.hit.put && g.at === b.hit.at); if (g >= 0) { const q = this.gone.splice(g, 1)[0]; q.put[q.at + 4] = q.wide; q.put[q.at + 5] = q.high; q.sort.dirty = true; } this.give(b); continue; } }
      else if (b.state === 'greet') { b.t += dt; const to = Math.atan2(this.eye.x - b.p.x, this.eye.z - b.p.z), want = b.t < 2.6 ? to : b.home.yaw; b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * (1 - Math.exp(-dt * 7)); b.q.setFromAxisAngle(UP, b.yaw); const u = b.t - 0.6; b.bend.set(u > 0 && u < 1.4 ? -0.1 * Math.min(1, u * 8, (1.4 - u) * 8) : 0, 0); b.p.y = this.ground(b.p.x, b.p.z) + b.mid + (u > 0 && u < 0.22 ? Math.sin(u / 0.22 * Math.PI) * 0.07 : 0); busy = true; if (b.t > 3.3) { b.state = 'run'; b.t = 0; } }
      else if (MEN.has(b.kind)) { const m = this._man(b, dt); if (m === true) busy = true; else if (m) calm = true; else busy ||= b.state === 'lie'; if (!b.lives) continue; }
      this._place(b);
    }
    for (const h of [...this.doomed]) { h.t -= dt; this.bits.dust(h.x + rnd(-4, 4), h.y + rnd(1, 4), h.z + rnd(-4, 4), 1, 0.8, 1, [0.44, 0.39, 0.32]); if (h.t <= 0) { this.doomed.splice(this.doomed.indexOf(h), 1); this._crash(h); } busy = true; }
    for (const p of this.piles) if (p.mesh && p.t < 1) { p.t = Math.min(1, p.t + dt * 1.1); p.mesh.scale.y = Math.max(0.01, ease(p.t) * p.high); busy = true; }
    this._strike(fast); if (busy) this.host.shadow(); this.wild = busy; busy ||= calm;      // wild: what stands does not stay as it is
    for (const q of [...this.birds]) { q.t += dt; const v = 4 + q.t * 1.5, m = q.mesh; q.a += Math.sin(q.t * 1.3 + q.seed) * dt * 0.5; m.position.x += Math.sin(q.a) * v * dt; m.position.z += Math.cos(q.a) * v * dt; m.position.y += (2.6 - q.t * 0.25) * dt; m.quaternion.setFromEuler(_e.set(-0.25, q.a, Math.sin(q.t * 2) * 0.2)); m.material.userData.U.uWing.value = Math.sin(q.t * 22) * 0.75; if (q.t > 9) { this.group.remove(m); this.birds.splice(this.birds.indexOf(q), 1); } }
    const cam = this.host.camera; if (this.bits.tick(dt, (x, z) => this.ground(x, z), this.host.canvas.height / Math.tan(cam.fov * Math.PI / 360) / 2 / M, this.host.sun)) busy = true;
    for (const s of [...this.signs]) { if (this.time > s.until || !s.b.lives) { s.el.remove(); this.signs.splice(this.signs.indexOf(s), 1); continue; } const p = this.screen(s.b.p.x, s.b.p.y + s.b.size * (1.12 - FIGURE[s.b.kind].mid) + 0.25, s.b.p.z); s.el.hidden = !p; if (p) { s.size ??= [s.el.offsetWidth / 2 + 8 || 8, s.el.offsetHeight + 12 || 12]; const [w, h] = s.size, x = clamp(p[0], w, Math.max(w, innerWidth - w)), b = this.host.corner?.(), low = b && x + w > b.left && b.top < h ? b.bottom + 6 : 0; s.el.style.transform = `translate(${x.toFixed(1)}px,${Math.max(p[1], low + h).toFixed(1)}px) translate(-50%,-100%)`; }      // (whole in the window, and below the button in its corner)
      busy = true; }
    return this.busy = busy || this.birds.length > 0;
  }
  /** a place in metres -> the window's pixels, null: behind one */
  screen(x, y, z) { const M = this.near.M; _a.set((x + this.o.x) / M, y / M, (z + this.o.z) / M).project(this.host.camera); return _a.z > 1 ? null : [(_a.x + 1) / 2 * innerWidth, (1 - _a.y) / 2 * innerHeight]; }
}
