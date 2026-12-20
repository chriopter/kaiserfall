// The soldier's table. On his board lies the very game one is playing: the board is a window into the same scene, seen from above. Whoever leans over it
// and goes on into it is back at the overview of his own game, without a cut.
//
//   Likeness A: board ─▶ map, one shift, one turn, one measure k (map units a metre). The camera at the table being C, the window shows the scene through A·C:
//     so every height, every slant is right at every moment, and where A·C is the overview's own camera O, both pictures are one and the same
//       a place p (metres, from play.o) ─▶ mid + k · R⁻¹(p − c)      a camera: its place so, its turning R⁻¹·q, near and far times k
//   one number leads the way: w, 0 on the chair .. 1 at the overview (pose()): the eye goes on a round way about the board's middle, reckoned in the map's
//     units; the wheel, two fingers or the ride by itself move w. At 1 the rim is out of the picture: host.through() makes O the view's own camera
//   who then zooms out again within a minute is back on his chair (back())
//
//   begin(him): he walks to a level place, unfolds table and chairs, lays the board down, sits, says "Setz dich." ─▶ one sits ─▶ a breath ─▶ the ride
//   view.js draws: inside() the scene through inner(), kept as a picture (gfx/still.js keep()); then the ground with the table, whose board shows that picture at
//   the very same place of the window
//
// === likeness ===  === joinery ===  === table ===
import * as THREE from '../vendor/three.module.min.js';
import { clamp, smooth, part, merge, tube, bevelBox, lathe, modelMaterial, TILE } from './geo.js?v=15';

const UP = new THREE.Vector3(0, 1, 0), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, HP = Math.PI / 2;

// === likeness ===
/** board ─▶ map. c: the board's middle (metres), turn: its turning about the upright, mid: what of the map lies there (units), k: units a metre; all in doubles */
export class Likeness {
  constructor(c, turn, mid, k) { this.c = c.clone(); this.mid = mid.clone(); this.k = k; this.r = new THREE.Quaternion().setFromAxisAngle(UP, turn); this.back = this.r.clone().conjugate(); }
  into(p, out = new THREE.Vector3()) { return out.copy(p).sub(this.c).applyQuaternion(this.back).multiplyScalar(this.k).add(this.mid); }
  out(p, out = new THREE.Vector3()) { return out.copy(p).sub(this.mid).multiplyScalar(1 / this.k).applyQuaternion(this.r).add(this.c); }
  turnInto(q, out = new THREE.Quaternion()) { return out.copy(this.back).multiply(q); }
  turnOut(q, out = new THREE.Quaternion()) { return out.copy(this.r).multiply(q); }
}
/** a camera that looks at (x, 0, z) from the distance d, phi from the upright, from the south: {p, q}, as gfx/view.js lookAt() has it */
export function orbit(x, z, d, phi) { const p = new THREE.Vector3(x, d * Math.cos(phi), z + d * Math.sin(phi)); return { p, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), phi - HP) }; }
/** what of the map's plane a camera sees: [x0, z0, x1, z1]; far: no farther off than this */
export function footprint(o, fov, aspect, shift = 0, far = 1e9) {
  const t = Math.tan(fov * Math.PI / 360), out = [1e9, 1e9, -1e9, -1e9], v = new THREE.Vector3(); for (const x of [-1, 1]) for (const y of [-1, 1]) { v.set(x * t * aspect, (y - shift) * t, -1).applyQuaternion(o.q); const s = v.y < -1e-6 ? Math.min(-o.p.y / v.y, far) : far, X = o.p.x + v.x * s, Z = o.p.z + v.z * s; out[0] = Math.min(out[0], X); out[1] = Math.min(out[1], Z); out[2] = Math.max(out[2], X); out[3] = Math.max(out[3], Z); } return out;
}

// === joinery ===
const OAK = '#8a5f38', DARK = '#5c3d22', BRASS = '#c39a4a', CANVAS = '#a98f63', IRON = '#55595c', P = (g, c, at = [0, 0, 0], rot = [0, 0, 0], tile = TILE.planks) => part(g, c, at, rot, [1, 1, 1], false, tile), bar = (a, b, r, c = DARK) => P(tube([[...a, r], [...b, r]], 6, true), c);
export const HIGH = 0.72, SEAT = 0.43;                   // metres: the table's top, a chair's seat
/** the table's leaf w wide, d deep, its top at y = 0; and its crossed legs, h high, hanging from y = 0 */
function leaf(w, d) { const n = 5, l = []; for (let i = 0; i < n; i++) l.push(P(bevelBox(w, 0.022, d / n - 0.004, 0.003), i % 2 ? '#8f6540' : OAK, [0, -0.011, (i + 0.5) / n * d - d / 2])); for (const s of [-1, 1]) { l.push(P(bevelBox(0.05, 0.022, d - 0.06, 0.003), DARK, [s * (w / 2 - 0.1), -0.033, 0])); for (const q of [-1, 1]) l.push(P(bevelBox(0.05, 0.026, 0.05, 0.004), BRASS, [s * (w / 2 - 0.021), -0.011, q * (d / 2 - 0.021)], [0, 0, 0], TILE.plate)); } return merge(l); }
function legs(w, d, h, s) { const x = w / 2 - 0.12, z = d / 2 - 0.05; return merge([-1, 1].flatMap(q => [bar([q * x, -0.03, -s * z], [q * x, -h + 0.005, s * z], 0.0155), P(lathe([[0.02, 0], [0.02, 0.02], [0.012, 0.026]], 8), IRON, [q * x, -h, s * z], [0, 0, 0], TILE.plate)]).concat([bar([-x, -h * 0.82, s * z * 0.62], [x, -h * 0.82, s * z * 0.62], 0.011), ...(s > 0 ? [-1, 1].map(q => P(lathe([[0.014, -0.02], [0.014, 0.02]], 8), BRASS, [q * x, -h / 2 - 0.012, 0], [0, 0, HP], TILE.plate)) : [])])); }
/** a camp chair: crossed legs, a seat of canvas that hangs through a little, a low back; looking along +z */
function chair() {
  const w = 0.22, d = 0.19, l = [], sag = new THREE.PlaneGeometry(2 * w, 2 * d, 8, 6).rotateX(-HP), S = sag.attributes.position; for (let i = 0; i < S.count; i++) S.setY(i, SEAT - 0.035 * (1 - (S.getX(i) / w) ** 2)); sag.computeVertexNormals(); const under = sag.clone(); { const I = under.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } under.computeVertexNormals(); }
  for (const z of [-d, d]) { l.push(bar([-w, 0.01, z], [w, SEAT, z], 0.0135), bar([w, 0.01, z * 0.94], [-w, SEAT, z * 0.94], 0.0135)); } for (const x of [-w, w]) { l.push(bar([x, SEAT, -d - 0.03], [x, SEAT, d + 0.03], 0.0145, OAK), bar([x, 0.012, -d - 0.01], [x, 0.012, d + 0.01], 0.012), bar([x, SEAT, -d], [x * 1.02, 0.86, -d - 0.09], 0.0125, OAK)); }
  const back = s => { const g = new THREE.PlaneGeometry(2 * w, 0.17, 8, 1), Q = g.attributes.position; for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i); Q.setXYZ(i, x * s, 0.76 + y, -d - 0.068 - y * 0.2 - 0.03 * (1 - (x / w) ** 2)); } g.computeVertexNormals(); return g; };
  l.push(P(sag, CANVAS, [0, 0, 0], [0, 0, 0], TILE.cloth), P(under, '#8a7450', [0, -0.002, 0], [0, 0, 0], TILE.cloth), P(back(1), CANVAS, [0, 0, 0], [0, 0, 0], TILE.cloth), P(back(-1), '#8a7450', [0, 0, 0], [0, 0, 0], TILE.cloth)); return merge(l);
}
/** the board's frame around a window w x d, its inner face up at y = 0 */
function frame(w, d) { const b = 0.028, h = 0.022, l = [P(bevelBox(w + 0.01, 0.012, d + 0.01, 0.002), DARK, [0, -0.014, 0])]; for (const s of [-1, 1]) l.push(P(bevelBox(w + 2 * b, h, b, 0.004), DARK, [0, -0.006, s * (d + b) / 2]), P(bevelBox(b, h, d, 0.004), DARK, [s * (w + b) / 2, -0.006, 0]), ...[-1, 1].map(q => P(bevelBox(0.05, h + 0.004, 0.05, 0.003), BRASS, [s * (w / 2 + 0.012), -0.006, q * (d / 2 + 0.012)], [0, 0, 0], TILE.plate))); return merge(l); }
/** what else lies there: dice, a tin cup, two little men of wood beside the board */
function odds(w, d, y) { const l = [], die = (x, z, a) => l.push(P(bevelBox(0.016, 0.016, 0.016, 0.002), '#efe6d0', [x, y + 0.008, z], [0, a, 0], TILE.plate)), man = (x, z, c, lie) => l.push(P(lathe([[0.0105, 0], [0.011, 0.004], [0.006, 0.01], [0.0052, 0.022], [0.0075, 0.026], [0.004, 0.029], [0.0075, 0.036], [0.005, 0.043], [0.0005, 0.045]], 14), c, lie ? [x, y + 0.009, z] : [x, y, z], lie ? [HP, 0, lie] : [0, 0, 0], TILE.plate)); const e = w / 2 - 0.045; die(-e, d * 0.2, 0.4); die(-e + 0.022, d * 0.2 + 0.024, 1.1); die(-e - 0.008, d * 0.2 + 0.05, 0.1); man(e, d * 0.28, '#a33227'); man(e + 0.012, d * 0.36, '#2f5f9e'); man(e - 0.004, d * 0.18, '#c99a2e', 0.6); l.push(P(lathe([[0.001, 0.004], [0.028, 0.004], [0.031, 0.006], [0.034, 0.062], [0.036, 0.064], [0.0345, 0.066], [0.031, 0.062], [0.028, 0.012], [0.001, 0.012]], 18), '#8f969c', [-e, y, -d * 0.3], [0, 0, 0], TILE.plate), P(tube([[0.034, 0.05, 0, 0.003], [0.052, 0.046, 0, 0.003], [0.054, 0.028, 0, 0.003], [0.033, 0.018, 0, 0.003]].map(([a, b, c, r]) => [a - e, b + y, c - d * 0.3, r]), 6), '#8f969c', [0, 0, 0], [0, 0, 0], TILE.plate)); return merge(l); }

// === table ===
const WAIT = 60, UNFOLD = 3.1, EYE = [0.50, 0.98];        // seconds the table stands after one has gone through; how long he works; the eye on the chair: over the board, before its middle (metres)
export class Table {
  /** host: play, foot() (gfx/walk.js), talk() (gfx/talk.js), overview() ─▶ {x, z, d, phi, fov, aspect, shift}: the view above as it would stand, glass(k) ─▶ fov of the person's lens, mine(): is it one's own turn, through(o, way): the view goes on there, home(): nobody sits here any more, stir() */
  constructor(host) { Object.assign(this, { host, on: false, state: '', t: 0, w: 0, goal: 0, speed: 0, until: 0, left: 0, him: null, fresh: 0, shot: null }); this.group = new THREE.Group(); this.eye = new THREE.Vector3(); }

  /** he has been asked and has said yes */
  begin(him) {
    const { play } = this.host; if (this.him) this.clear(); const foot = this.host.foot(); this.him = him; this.came = foot.on; this.on = true; this.state = 'fetch'; this.t = this.shade = 0; this.key = null; this.w = this.goal = this.over = 0; this.until = 0; this.hand = this.hurry = this.stay = this.last = false; this.work = undefined;
    const e = play.eye, far = Math.hypot(e.x - him.p.x, e.z - him.p.z), ux = (e.x - him.p.x) / (far || 1), uz = (e.z - him.p.z) / (far || 1), at = this._level(him.p.x + ux * Math.min(1.6, far / 2), him.p.z + uz * Math.min(1.6, far / 2), Math.atan2(ux, uz)); Object.assign(this, at);      // x, y, z, turn: from him to us
    const o = this.o = this.host.overview(), O = orbit(o.x, o.z, o.d, o.phi), f = footprint(O, o.fov, o.aspect, o.shift, o.d * 2.4), air = 0.07, X = (f[2] - f[0]) * (1 + 2 * air), Z = (f[3] - f[1]) * (1 + 2 * air), k = Math.max(X / 0.98, Z / 0.62); this.size = [X / k, Z / k]; this.A = new Likeness(new THREE.Vector3(at.x, at.y + HIGH + 0.016, at.z), at.turn, new THREE.Vector3((f[0] + f[2]) / 2, 0, (f[1] + f[3]) / 2), k); this.O = O;
    this._build(); him.state = 'post'; him.t = 0; const s = Math.sin(at.turn), c = Math.cos(at.turn), r = this.reach = this.size[1] / 2 + 0.52; him.to = { x: at.x - s * r, z: at.z - c * r, yaw: at.turn, fast: 3.2, sit: false };
    this._friends(); if (!foot.on) foot.enter(true); foot.disarm(); foot._unlock(); foot.seat = this; foot.glide = null; this.from = this._now(); this.host.stir();
  }
  /** a level place near by, nothing in the way: {x, y, z, turn} */
  _level(x, z, turn) {
    const { play } = this.host, foot = this.host.foot(); foot.near = play.near; let best = null;
    for (let i = 0; i < 40; i++) { const a = i * 2.4, r = i * 0.32, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, s = Math.sin(turn), c = Math.cos(turn); let hi = -1e9, lo = 1e9, shut = 0; for (const [u, v] of [[0, 0], [0, 1.15], [0, -1.15], [0.6, 0], [-0.6, 0], [0.6, 1], [-0.6, -1]]) { const p = X + c * u + s * v, q = Z - s * u + c * v, y = play.ground(p, q); hi = Math.max(hi, y); lo = Math.min(lo, y); if (foot._blocked(p, q, 0.3)) shut++; } const cost = shut * 5 + (hi - lo) * 4 + r * 0.12; if (!best || cost < best.cost) best = { cost, x: X, y: play.ground(X, Z) + 0.01, z: Z, turn }; } return best;
  }
  _build() {
    const g = this.group; g.clear(); g.position.set(this.x, this.y, this.z); g.rotation.set(0, this.turn, 0); const mat = this.mat ||= modelMaterial(), [w, d] = this.size, put = (geo, x = 0, y = 0, z = 0, to = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; m.castShadow = true; to.add(m); return m; }, W = w + 0.22, D = d + 0.12;
    this.top = new THREE.Group(); this.top.position.y = HIGH; g.add(this.top); put(leaf(W, D), 0, 0, 0, this.top); this.legA = put(legs(W, D, HIGH, 1), 0, 0, 0, this.top); this.legB = put(legs(W, D, HIGH, -1), 0, 0, 0, this.top); this.board = new THREE.Group(); this.board.position.y = 0.016; this.top.add(this.board); put(frame(w, d), 0, 0, 0, this.board); this.odds = put(odds(W, D, 0), 0, 0, 0, this.top);
    const r = this.size[1] / 2 + 0.52, seat = this.seatG ||= chair(); this.chairs = [put(seat, 0, 0, -r), put(seat, 0, 0, r)]; this.chairs[1].rotation.y = Math.PI;
    this.U ||= { uInside: { value: null }, uWas: { value: new THREE.Matrix4() }, uFresh: { value: 0 }, uThere: { value: 0 } };
    // the window: the picture kept from inside, at the same place of the window if it is of this moment, else where that camera saw the board
    this.glassM ||= new THREE.ShaderMaterial({ uniforms: this.U, toneMapped: false, fog: false, vertexShader: 'uniform mat4 uWas; varying vec4 vWas; void main() { vWas = uWas * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D uInside; uniform float uFresh, uThere; varying vec4 vWas; void main() { ivec2 size = textureSize(uInside, 0); vec3 c = uFresh > 0.5 ? texelFetch(uInside, ivec2(gl_FragCoord.xy), 0).rgb : texture2D(uInside, vWas.xy / vWas.w * 0.5 + 0.5).rgb; gl_FragColor = vec4(mix(vec3(0.16, 0.13, 0.09), c, uThere), 1.0); }' });
    const p = new THREE.PlaneGeometry(w, d).rotateX(-HP); this.glass = new THREE.Mesh(p, this.glassM); this.glass.frustumCulled = false; this.glass.renderOrder = -5;      /* first of all: what lies behind it is not worked out */ this.board.add(this.glass); this.glass.visible = false; this.host.play.group.add(g); this._unfold(0);
  }
  /** his work: u seconds in: the table out of a flat bundle, the chairs, the board, the small things */
  _unfold(u) {
    const a = ease((u - 0.1) / 0.8), b = ease((u - 0.5) / 0.7), spring = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; this.top.visible = u > 0.02; this.top.position.y = 0.08 + (HIGH - 0.08) * b; this.top.rotation.x = (1 - a) * -1.25; for (const [m, s] of [[this.legA, 1], [this.legB, -1]]) { m.rotation.x = (1 - b) * s * 0.72; m.scale.y = Math.max(0.12, b); }
    this.chairs.forEach((c, i) => { const t = (u - 1.05 - i * 0.35) / 0.55, k = spring(t); c.visible = t > 0; c.scale.set(Math.max(0.05, k), 0.55 + 0.45 * k, 1); }); const l = ease((u - 1.9) / 0.6); this.board.visible = u > 1.9; this.board.rotation.x = (1 - l) * 1.1; this.board.position.y = 0.016 + (1 - l) * 0.28; this.odds.visible = u > 2.6; this.odds.position.y = Math.max(0, 1 - (u - 2.6) / 0.22) * 0.12;
    this.glass.visible = this.board.visible && !!this.shot; this.U.uThere.value = ease((u - 2.0) / 0.7);
  }
  /** two comrades come and look on, if there are any about */
  _friends() { const { play } = this.host, L = []; this.friends = []; play._figures((kind, x, y, z, yaw, size, seed, walk, man, data, at, tid, g, b) => { const d = Math.hypot(x - this.x, z - this.z); if (kind === 'man' && d < 30) L.push([d, { kind, x, y, z, yaw, size, seed, walk, man, data, at, own: man ? new THREE.Color(tid, g, b) : play.near.colour(tid).clone() }]); }, (x, z) => Math.hypot(x - this.x, z - this.z) < 30); L.sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(([, h], i) => { const b = play.take(h); if (!b) return; const s = i ? 1 : -1, a = this.turn + Math.PI + s * 1.08, r = 1.72; b.yaw = h.yaw; b.state = 'post'; b.t = 0; b.to = { x: this.x + Math.sin(a) * r, z: this.z + Math.cos(a) * r, yaw: a + Math.PI, fast: 2.8, bend: 0.1 }; this.friends.push(b); }); }
  _now() { const { play, foot } = this.host, { camera } = foot().host, M = play.near.M; return { p: new THREE.Vector3(camera.position.x * M - play.o.x, camera.position.y * M, camera.position.z * M - play.o.z), q: camera.quaternion.clone(), g: foot().glass || 0 }; }

  // --- the way ---
  /** w ─▶ the camera in the map's units, and the same at the table in metres */
  way(w) {
    const { o, A } = this, d0 = Math.hypot(EYE[0], EYE[1]) * A.k, phi0 = Math.atan2(EYE[1], EYE[0]), k = ease(w), d = d0 * Math.pow(o.d / d0, w), O = orbit(A.mid.x + (o.x - A.mid.x) * k, A.mid.z + (o.z - A.mid.z) * k, d, phi0 + (o.phi - phi0) * k); return { in: O, p: A.out(O.p), q: A.turnOut(O.q), d };
  }
  /** for gfx/walk.js, once a picture: {p, q, ahead, glass} in metres */
  pose(dt) {
    const { play } = this.host, him = this.him; this.t += dt; this.fresh = 0; if (!him?.lives || him.state !== 'post') { this.leave(); return null; }
    const W = this.way(this.w), face = new THREE.Vector3(him.p.x, him.p.y + 0.62, him.p.z), see = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(W.p, face.lerp(this.A.c, 0.34), UP));
    if (this.state === 'fetch') {                          // one walks up and stands behind one's chair while he works
      if ((!him.there || this.t < (this.came ? 0.9 : 1.5)) && this.work === undefined) { if (this.t > 9) { him.p.x = him.to.x; him.p.z = him.to.z; } } else { this.work = (this.work ?? 0) + dt * (this.hurry ? 3 : 1); him.to.bend = 0.45 * Math.max(0, Math.sin(this.work * 4.4)) * (this.work < UNFOLD - 0.3 ? 1 : 0); this._unfold(this.work); if (Math.random() < dt * 6 && this.work < 1.6) play.bits.dust(this.x, this.y, this.z, 1, 0.5, 0.4); if (!(this.t - this.shade < 0.12)) { this.shade = this.t; play.host.shadow(); } }
      const s = Math.sin(this.turn), c = Math.cos(this.turn), r = this.reach + 0.75, p = new THREE.Vector3(this.x + s * r - c * 0.35, 0, this.z + c * r + s * 0.35); p.y = play.ground(p.x, p.z) + 1.7; const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, new THREE.Vector3(this.x, this.y + 0.85, this.z).lerp(new THREE.Vector3(him.p.x, him.p.y + 0.4, him.p.z), 0.35), UP)), k = ease(this.t / (this.came ? 1.1 : 1.9));
      const f = this.from, out = { p: f.p.clone().lerp(p, k), q: f.q.clone().slerp(q, k), ahead: 3, glass: f.g + (0.6 - f.g) * k }; out.p.y = Math.max(out.p.y, play.ground(out.p.x, out.p.z) + 1.2);
      if (this.work > UNFOLD && k >= 1) { this.state = 'sit'; this.t = 0; this.from = { p: out.p, q: out.q, g: out.glass }; Object.assign(him.to, { sit: true, low: 0.21 * him.size * 0.99 - 0.02, bend: -0.13 }); this.said = this.host.talk().say(him, 'sit'); } return out;
    }
    if (this.state === 'sit') { const k = ease((this.t - 0.5) / 1.5), f = this.from, p = f.p.clone().lerp(W.p, k); if (this.t > 2.1) { this.state = 'calm'; this.t = 0; this.told = false; } return { p, q: f.q.clone().slerp(see, k), ahead: 3, glass: f.g + (0.35 - f.g) * k }; }
    if (this.state === 'calm') { him.to.bend = -0.13 + 0.45 * smooth(0.3, 0.8, this.t) * smooth(1.9, 1.3, this.t); if (!this.told && this.t > 0.5) { this.told = true; if (this.host.mine()) this.host.talk().say(him, 'turn'); } if (this.t > (this.stay ? 1e9 : 2.5) && !this.goal) { this.goal = 1; this.speed = 0; } if (this.goal > 0) { this.state = 'lean'; this.t = 0; } return { p: W.p, q: see, ahead: 3, glass: 0.35 }; }
    // leaning in: by itself it gathers speed and slows down before the end; the wheel says how far it goes
    him.to.bend = 0; const way = this.goal - this.w; if (this.hand) this.w += clamp(way * (1 - Math.exp(-dt * 8)), -dt * 2, dt * 2); else { this.speed = Math.min(0.42, this.speed + dt * 0.35, 0.05 + Math.abs(way) * 1.5); this.w += Math.sign(way) * Math.min(Math.abs(way), this.speed * dt * (this.hurry ? 3 : 1)); }
    if (Math.abs(this.goal - this.w) < 0.0006) this.w = this.goal; if (this.w <= 0 && this.goal <= 0) { this.w = 0; this.state = 'calm'; this.t = 0; this.stay = true; this.told = true; this.hand = false; }
    const N = this.way(clamp(this.w, 0, 1)); if (this.w >= 1 && this.goal >= 1) { this.w = 1; this.last = true; } const g = smooth(0, 0.3, this.w); return { p: N.p, q: see.slerp(N.q, g), ahead: 0.6, glass: 0.35 * (1 - smooth(0.05, 0.75, this.w)) };
  }
  /** the wheel or two fingers: by: how many doublings nearer (below 0: farther) */
  zoom(by) {
    if (!this.on || this.state === 'fetch' || this.state === 'sit') { this.hurry ||= by > 0; return; } const long = Math.log2(Math.hypot(...EYE) * this.A.k / this.o.d); this.hand = true; this.stay = by < 0; const g = (this.state === 'lean' || this.goal > 0 ? this.goal : this.w) + by / long; this.over = g > 1 ? (this.over || 0) + (g - 1) * long : 0; this.goal = clamp(g, 0, 1); this.host.stir();      // over: what is left of the wheel goes on below the overview
  }
  press(e) { if (e.pointerType !== 'touch') return this.skip(); (this.tips ||= new Map()).set(e.pointerId, [e.clientX, e.clientY]); if (this.tips.size === 2) this.wide = this._span(); }
  _span() { const [a, b] = [...this.tips.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  move(e) { const t = this.tips; if (!t?.has(e.pointerId)) return; t.set(e.pointerId, [e.clientX, e.clientY]); if (t.size !== 2) return; const now = this._span(); if (this.wide > 8 && now > 8) this.zoom(Math.log2(now / this.wide) * 1.8); this.wide = now; this.pinched = true; }
  up(e) { const t = this.tips; if (!t?.delete(e.pointerId) || t.size) return; if (!this.pinched) this.skip(); this.pinched = false; }
  /** a click or the space bar: it goes quicker; on the chair: in */
  skip() { if (this.state === 'calm') { this.goal = 1; this.hand = false; this.speed = 0; this.stay = false; } this.hurry = true; this.host.stir(); }

  // --- the window ---
  /** does the window have to be drawn anew for this picture: the camera inside, {p, q} in the map's units, or null. Leaning in: every time, as the eye sees it. Before that
   *  one picture of the whole board, as seen from the chair, does for every place one looks from, until something on it changes (key) */
  inner(now, key = '') {
    const { eye, q } = this.host.foot(); if (!this.on || !this.board?.visible || !q || !this.t) return null;
    if (this.state === 'lean') { this.fresh = 1; this.piece = true; return { p: this.A.into(eye), q: this.A.turnInto(q), at: this.A.mid }; }
    if (key !== this.key) { this.key = key; this.lively = now + 1500; } if (this.shot && !this.piece && (now > this.lively || now - this.shotAt < 350)) return null;
    this.shotAt = now; this.piece = false; const W = this.way(0).in; return { p: W.p, q: W.q, at: this.A.mid };
  }
  /** where in the window the board lies for this camera inside: [x, y, w, h] of it, 0 .. 1, from below; null: all over */
  pane(camera) { const { A, size } = this, r = [1, 1, 0, 0], v = new THREE.Vector3(); for (const x of [-1, 1]) for (const z of [-1, 1]) { v.set(A.mid.x + x * size[0] / 2 * A.k, 0, A.mid.z + z * size[1] / 2 * A.k).applyMatrix4(camera.matrixWorldInverse); if (v.z > -camera.near) return null; v.applyMatrix4(camera.projectionMatrix); const a = clamp(v.x / 2 + 0.5, 0, 1), b = clamp(v.y / 2 + 0.5, 0, 1); r[0] = Math.min(r[0], a); r[1] = Math.min(r[1], b); r[2] = Math.max(r[2], a); r[3] = Math.max(r[3], b); } return r[2] > r[0] && r[3] > r[1] ? [r[0], r[1], r[2] - r[0], r[3] - r[1]] : null; }
  /** the picture from inside is there; camera: as it was inside */
  kept(texture, camera) { this.shot = texture; this.U.uInside.value = texture; const { A } = this, m = new THREE.Matrix4().compose(A.mid, new THREE.Quaternion(), new THREE.Vector3(A.k, A.k, A.k)); this.U.uWas.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(m); this.glass.visible = this.board.visible; }
  /** before the ground is drawn */
  ready() { this.U.uFresh.value = this.fresh; }
  /** the last picture of the table has been drawn: the next one is the overview's own */
  passed() { if (!this.last) return false; this.last = false; this.on = false; this.until = this.host.play.time; this.left = WAIT; this.host.through(this.o, this.over || 0); this.over = 0; return true; }
  /** does it still stand there, and how long */
  waits(dt = 0) { if (this.on || !this.him || this.left <= 0) return false; if (!this.him.lives) { this.clear(); return false; } this.left -= dt; if (this.left <= 0) { this.clear(); return false; } return true; }
  /** out again: back on the chair */
  back() { if (!(this.left > 0) || !this.him?.lives) return false; const foot = this.host.foot(); this.left = 0; this.on = true; this.w = 1; this.goal = 0; this.hand = this.hurry = this.last = false; this.speed = 0.1; this.state = 'lean'; foot.resume(this); this.host.stir(); return true; }
  /** one stands up */
  leave() { if (!this.on) return; this.on = false; const foot = this.host.foot(); foot.seat = null; if (!foot.on) return; const s = Math.sin(this.turn), c = Math.cos(this.turn), r = (this.reach || 1) + 0.7; foot.stand(this.x + s * r, this.z + c * r, this.turn); this.left = 0; if (this.him?.state === 'post') this.left = WAIT; }
  /** table and chairs are gone, everybody goes back to his place */
  clear() { for (const b of [this.him, ...(this.friends || [])]) if (b?.state === 'post') { b.state = 'run'; b.t = 0; } this.him = null; this.friends = []; this.on = false; this.left = 0; this.state = ''; this.work = undefined; this.hurry = this.stay = this.last = false; this.group.removeFromParent(); this.group.clear(); this.shot = null; }
  /** for E (gfx/walk.js): the empty chair before one */
  near(eye) { return !this.on && this.left > 0 && this.him?.state === 'post' && Math.hypot(eye.x - this.x, eye.z - this.z) < 3.2; }
  sit() { const foot = this.host.foot(); this.on = true; this.left = 0; this.state = 'sit'; this.t = 0.4; this.w = this.goal = 0; this.stay = this.hand = this.hurry = false; foot.disarm(); foot._unlock(); foot.seat = this; this.from = this._now(); this.host.stir(); }
}
