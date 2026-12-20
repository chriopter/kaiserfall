// The trees as they stand when one walks among them: a trunk, boughs, and a crown of leafy twigs. A twig is a flat card; its
// leaves are cut out of a picture that is worked out here once (nothing is loaded), and it is lit as part of the round crown,
// not as a card. So a wood has no blocks in it and costs less than the board's solid trees.
//
//   picture, four fields: leaves | needles / bark | grass          wood() ─▶ {leaf, fir, acacia, bush: [far, near]}, one unit tall; tuft()
//
// === picture ===  === trees ===
import * as THREE from '../vendor/three.module.min.js';
import { clamp, smooth, hash2, fbm } from './geo.js?v=15';

// === picture ===
const N = 256, H = N / 2;
let picture = null;
/** grey: how light, alpha: leaf or gap */
export function foliage() {
  if (picture) return picture;
  const px = new Uint8Array(N * N * 4), lay = (x, y, v, ox, oy) => { if (x < 1 || y < 1 || x >= H - 1 || y >= H - 1) return; const k = ((oy + (y | 0)) * N + ox + (x | 0)) * 4; px[k] = px[k + 1] = px[k + 2] = clamp(v, 0, 255); px[k + 3] = 255; };
  // what lies between the leaves is as grey as they are, or the small copies of the picture would have dark rims
  for (let k = 0; k < N * N; k++) { px[k * 4] = px[k * 4 + 1] = px[k * 4 + 2] = 150; }
  /** a leaf: from (x, y) along `a`, l long, w wide, a lighter rib */
  const blade = (x, y, a, l, w, v, ox, oy) => { const c = Math.cos(a), s = Math.sin(a); for (let u = 0; u <= l; u += 0.7) { const r = w * Math.sin(Math.PI * (u / l) ** 0.8); for (let t = -r; t <= r; t += 0.7) lay(x + c * u - s * t, y + s * u + c * t, v + (Math.abs(t) < 0.6 ? 26 : t > 0 ? 8 : -8), ox, oy); } };
  for (let i = 0; i < 150; i++) {                        // leaves on twigs that spread from the middle, the upper ones lighter
    const a = hash2(i, 3) * 6.283, r = Math.sqrt(hash2(i, 4)) * H * 0.36, x = H / 2 + Math.cos(a) * r, y = H / 2 + Math.sin(a) * r;
    blade(x, y, a + (hash2(i, 5) - 0.5) * 1.6, 11 + 8 * hash2(i, 6), 3.2 + 1.6 * hash2(i, 7), 105 + 95 * i / 150 + 30 * hash2(i, 8), 0, 0);
  }
  for (let i = 0; i < 46; i++) for (const side of [-1, 1]) {   // a fir's bough: needles on both sides of twigs along a rib
const u = i / 46, y = H * (0.03 + 0.94 * u), long = H * 0.46 * ((1 - u) ** 0.85 + 0.03) * (0.72 + 0.36 * hash2(i, side + 2)); if (i % 2) continue;
    for (let t = 0; t < long; t += 2) { const x = H / 2 + side * t, yy = y + t * 0.42; blade(x, yy, side > 0 ? 0.9 : Math.PI - 0.9, 6.5, 1.1, 120 + 60 * hash2(i, t) + 30 * t / long, H, 0); blade(x, yy, side > 0 ? -0.3 : Math.PI + 0.3, 5.5, 1, 110 + 60 * hash2(t, i), H, 0); }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { const k = ((y + H) * N + x) * 4; px[k] = px[k + 1] = px[k + 2] = clamp(92 + 150 * fbm(x * 0.22, y * 0.035) - 70 * smooth(0.62, 0.5, fbm(x * 0.3 + 9, y * 0.05)), 0, 255); px[k + 3] = 255; }
  for (let i = 0; i < 70; i++) {                         // grass: blades that bend outwards, dark at the foot
    const x = H * (0.08 + 0.84 * hash2(i, 12)), tall = H * (0.35 + 0.6 * hash2(i, 13)) * (1 - 0.5 * Math.abs(x / H * 2 - 1) ** 2), away = (hash2(i, 14) - 0.5) * 46 + (x / H - 0.5) * 26, v = 0.8 + 0.4 * hash2(i, 15);
    for (let t = 0; t < tall; t += 0.5) { const u = t / tall, w = 1.9 * (1 - u) ** 0.7; for (let s = -w; s <= w; s += 0.5) lay(x + away * u * u + s, t + 1, (135 + 115 * u) * v, H, H); }
  }
  picture = new THREE.DataTexture(px, N, N); picture.minFilter = THREE.LinearMipmapLinearFilter; picture.magFilter = THREE.LinearFilter; picture.generateMipmaps = true; picture.anisotropy = 4; picture.colorSpace = THREE.SRGBColorSpace; picture.needsUpdate = true;
  return picture;
}

// === trees ===
const E = 0.006, FIELD = { leaf: [0, 0], needle: [0.5, 0], bark: [0, 0.5], grass: [0.5, 0.5] };
class Maker {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  vert(p, n, c, u, field) { this.p.push(...p); const l = Math.hypot(...n) || 1; this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...c); this.u.push(field[0] + E + u[0] * (0.5 - 2 * E), field[1] + E + u[1] * (0.5 - 2 * E)); }
  /** a bough from a to b, r0 and r1 thick */
  limb(a, b, r0, r1, seg, color) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), t = d.map(v => v / l), s = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let x = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]; const m = Math.hypot(...x); x = x.map(v => v / m); const y = [t[1] * x[2] - t[2] * x[1], t[2] * x[0] - t[0] * x[2], t[0] * x[1] - t[1] * x[0]];
    const ring = (o, r, i) => { const g = i / seg * 6.2832, n = [0, 1, 2].map(k => x[k] * Math.cos(g) + y[k] * Math.sin(g)); return [[0, 1, 2].map(k => o[k] + n[k] * r), n]; };
    for (let i = 0; i < seg; i++) { const [p0, n0] = ring(a, r0, i), [p1, n1] = ring(a, r0, i + 1), [q0] = ring(b, r1, i), [q1] = ring(b, r1, i + 1), u = [i / seg, (i + 1) / seg]; for (const [p, n, v] of [[p0, n0, [u[0], 0]], [p1, n1, [u[1], 0]], [q1, n1, [u[1], 1]], [p0, n0, [u[0], 0]], [q1, n1, [u[1], 1]], [q0, n0, [u[0], 1]]]) this.vert(p, n, color, v, FIELD.bark); }
  }
  /** a twig: a card around `o` spanned by a and b (half sides), lit as if it bulged away from `heart` */
  card(o, a, b, heart, color, field, bend = 0) {
    const at = (s, t) => [0, 1, 2].map(k => o[k] + a[k] * s + b[k] * t + (k === 1 ? -bend * (t + 1) ** 2 * 0.25 : 0)), n = p => [p[0] - heart[0], (p[1] - heart[1]) * 1.1 + 0.12, p[2] - heart[2]];
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = at(s, t), low = 0.62 + 0.38 * clamp((p[1] - heart[1]) * 2 + 0.75, 0, 1); this.vert(p, n(p), color.map(v => v * low), [(s + 1) / 2, (t + 1) / 2], field); }
  }
  /** `count` twigs on a lumpy ball: middle o, radii r; size: half a card */
  ball(o, r, count, size, color, seed) {
    for (let i = 0; i < count; i++) {
      const y = 1 - 2 * (i + 0.5) / count, g = i * 2.39996 + seed, q = Math.sqrt(1 - y * y), k = 0.62 + 0.4 * hash2(i, seed * 31), d = [Math.cos(g) * q, y, Math.sin(g) * q], at = [0, 1, 2].map(j => o[j] + d[j] * r[j] * k);
      const e = [hash2(i, 41 + seed) - 0.5, hash2(i, 42 + seed) - 0.5, hash2(i, 43 + seed) - 0.5], z = d.map((v, j) => v + e[j] * 1.5), m = Math.hypot(...z), w = z.map(v => v / m), s = Math.abs(w[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0];
      let a = [s[1] * w[2] - s[2] * w[1], s[2] * w[0] - s[0] * w[2], s[0] * w[1] - s[1] * w[0]]; const l = Math.hypot(...a); a = a.map(v => v / l); const b = [w[1] * a[2] - w[2] * a[1], w[2] * a[0] - w[0] * a[2], w[0] * a[1] - w[1] * a[0]], h = size * (0.8 + 0.45 * hash2(i, 44 + seed)), v = 0.86 + 0.28 * hash2(i, 45 + seed);
      this.card(at, a.map(x => x * h), b.map(x => x * h), o, color.map(x => x * v), FIELD.leaf);
    }
  }
  done() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; }
}
const BARK = [0.30, 0.23, 0.165], GREEN = [0.098, 0.150, 0.056], OLIVE = [0.135, 0.162, 0.070], DARK = [0.072, 0.132, 0.066];
/** three crossed cards of grass, a metre wide and tall, lit as the ground is */
export function tuft() {
  const m = new Maker(); for (let i = 0; i < 3; i++) { const a = i * 1.05, c = Math.cos(a) * 0.55, s = Math.sin(a) * 0.55; m.card([0.1 * Math.cos(a * 5), 0.5, 0.1 * Math.sin(a * 5)], [c, 0, s], [s * 0.15, 0.5, -c * 0.15], [0, -60, 0], [1.15, 1.15, 1.15], FIELD.grass); }
  return m.done();
}
/** a boulder: a ball with pieces struck off along flat breaks, half of it in the ground */
export function boulder(detail, seed) {
  const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position.array, u = new Float32Array(P.length / 3 * 2), col = new Float32Array(P.length), cuts = Array.from({ length: 13 }, (_, i) => { const y = hash2(i, seed) * 1.7 - 0.7, a = hash2(i, seed + 1) * 6.283, q = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(a) * q, y, Math.sin(a) * q, 0.74 + 0.22 * hash2(i, seed + 2)]; }), S = [1, 0.62 + 0.3 * hash2(seed, 5), 0.66 + 0.25 * hash2(seed, 6)];
  for (let i = 0; i < P.length; i += 3) { let x = P[i], y = P[i + 1], z = P[i + 2]; for (const [a, b, c, d] of cuts) { const o = x * a + y * b + z * c - d; if (o > 0) { x -= a * o; y -= b * o; z -= c * o; } } P[i] = x * S[0]; P[i + 1] = y * S[1] + 0.12; P[i + 2] = z * S[2]; }
  g.computeVertexNormals(); const N = g.attributes.normal.array;
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(P[i], P[i + 1], P[i + 2]) || 1, n = [0, 1, 2].map(k => N[i + k] * 0.45 + P[i + k] / l * 0.55), m = Math.hypot(...n); for (let k = 0; k < 3; k++) N[i + k] = n[k] / m; }      // worn round: the breaks show, their edges are soft
  for (let i = 0; i < P.length / 3; i++) { const k = i * 3, side = Math.abs(N[k + 1]) < 0.7, s = side ? P[k] + P[k + 2] : P[k], t = side ? P[k + 1] : P[k + 2], l = 0.95 * (0.82 + 0.18 * N[k + 1]) * (0.6 + 0.4 * smooth(-0.1, 0.35, P[k + 1])); u[i * 2] = FIELD.bark[0] + 0.22 + 0.006 * s; u[i * 2 + 1] = FIELD.bark[1] + 0.22 + 0.006 * t; col[k] = l; col[k + 1] = l * 0.96; col[k + 2] = l * 0.89; }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
/** a flower on its stalk: six petals around a yellow eye, one unit tall */
export function bloom() {
  const m = new Maker(), white = [0.9, 0.9, 0.9], eye = [0.75, 0.5, 0.05], b = FIELD.bark, up = [0, 1, 0], tri = (p, c) => { for (const q of [p, [p[0], p[2], p[1]]]) for (const v of q) m.vert(v, up, c, [0.5, 0.5], b); };
  m.limb([0, 0, 0], [0.04, 0.96, 0.02], 0.014, 0.01, 3, [0.06, 0.12, 0.03]);
  for (let i = 0; i < 6; i++) { const a = i * 1.047, c = Math.cos(a), s = Math.sin(a), R = 0.15, w = 0.4; tri([[0.04, 0.97, 0.02], [0.04 + R * Math.cos(a + w), 1.01, 0.02 + R * Math.sin(a + w)], [0.04 + R * Math.cos(a - w), 1.01, 0.02 + R * Math.sin(a - w)]], white); tri([[0.04, 0.985, 0.02], [0.04 + 0.045 * c, 0.99, 0.02 + 0.045 * s], [0.04 + 0.045 * Math.cos(a - 1.047), 0.99, 0.02 + 0.045 * Math.sin(a - 1.047)]], eye); }
  return m.done();
}
/** what hangs on a tree that was torn out: a ball of earth with the roots in it, radius 1, the trunk's foot at its top */
export function roots() {
  const m = new Maker(), g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position.array, b = FIELD.bark, at = k => { const x = P[k], y = P[k + 1], z = P[k + 2], r = 0.74 + 0.34 * fbm(x * 2.3 + 5, z * 2.3 + y * 3.1) + 0.12 * hash2(Math.round(x * 40), Math.round(z * 40 + y * 90)); return [x * r, (y > 0 ? y * 0.34 : y * 0.86) * r - 0.12, z * r]; };
  for (let k = 0; k < P.length; k += 9) { const t = [at(k), at(k + 3), at(k + 6)]; t.forEach(p => { const v = 0.7 + 0.5 * hash2(Math.round(p[0] * 9), Math.round(p[2] * 9 + p[1] * 5)); m.vert(p, [p[0], p[1] + 0.2, p[2]], [0.105 * v, 0.070 * v, 0.042 * v], [0.2 + p[0] * 0.2, 0.3 + p[2] * 0.2], b); }); }
  for (let i = 0; i < 15; i++) {                         // the roots: out of the ball, downwards and to the sides, thinner twice
    const a = i * 2.4, y = -0.15 - 0.75 * hash2(i, 61), q = 0.95 - 0.35 * Math.abs(y), o = [Math.cos(a) * q * 0.5, y * 0.6, Math.sin(a) * q * 0.5], l = 1.15 + 0.5 * hash2(i, 62), e = [Math.cos(a) * q * l, y * 1.1 - 0.1, Math.sin(a) * q * l], f = [Math.cos(a + 0.5 * (hash2(i, 63) - 0.5)) * q * (l + 0.45), y * 1.2 - 0.5 * hash2(i, 64), Math.sin(a + 0.7 * (hash2(i, 65) - 0.5)) * q * (l + 0.45)];
    m.limb(o, e, 0.075, 0.045, 5, BARK); m.limb(e, f, 0.045, 0.008, 4, BARK);
  }
  return m.done();
}
/** the hole it leaves: a dark hollow with a rim of crumbled earth, radius 1 */
export function hole() {
  const m = new Maker(), N = 26, R = [0, 0.45, 0.72, 0.95, 1.2, 1.5], Y = [-0.02, 0.0, 0.05, 0.20, 0.13, -0.10], at = (i, r) => { const a = i / N * 6.2832, w = 1 + 0.16 * (hash2(i % N, 71) - 0.5) * r, l = r > 2 && r < 5 ? 0.16 * hash2(i % N, r + 72) : 0; return [Math.cos(a) * R[r] * w, Y[r] + l, Math.sin(a) * R[r] * w]; }, shade = [0.10, 0.14, 0.3, 0.8, 1, 0.9];
  for (let r = 0; r < 5; r++) for (let i = 0; i < N; i++) for (const [a, b] of [[i, r], [i + 1, r + 1], [i, r + 1], [i, r], [i + 1, r], [i + 1, r + 1]]) { const p = at(a, b), v = shade[b] * (0.8 + 0.4 * hash2(a % N, b + 80)); m.vert(p, [p[0] * (b > 3 ? 0.7 : -0.6), 1, p[2] * (b > 3 ? 0.7 : -0.6)], [0.135 * v, 0.092 * v, 0.056 * v], [0.3 + p[0] * 0.1, 0.3 + p[2] * 0.1], FIELD.bark); }
  return m.done();
}
/** every kind as [its name, [far, near]], one after the other */
export function* wood() {
  const both = make => [make(0), make(1)];
  yield ['leaf', both(near => {
      const m = new Maker(), top = [0.01, 0.46, 0]; m.limb([0, -0.02, 0], top, 0.032, 0.02, near ? 9 : 4, BARK);
      const boughs = [[0.2, 0.62, 0.06], [-0.17, 0.6, 0.12], [-0.05, 0.66, -0.2], [0.07, 0.8, 0.04]];
      if (near) { for (const [i, b] of boughs.entries()) m.limb([0.005, 0.3 + i * 0.05, 0], b, 0.014, 0.005, 5, BARK); for (let i = 0; i < 4; i++) { const g = i * 1.7; m.limb([Math.cos(g) * 0.012, 0.04, Math.sin(g) * 0.012], [Math.cos(g) * 0.07, -0.03, Math.sin(g) * 0.07], 0.02, 0.008, 4, BARK); } }
      const n = near ? 1 : 0; boughs.forEach((b, i) => m.ball(b, [0.2, 0.16, 0.2].map(v => v * (1 - i * 0.04)), n ? 26 : 6, n ? 0.105 : 0.2, GREEN, i + 1)); m.ball([0, 0.63, 0], [0.22, 0.2, 0.22], n ? 18 : 4, n ? 0.12 : 0.22, GREEN.map(v => v * 0.8), 7);
      return m.done();
    })];
  yield ['fir', both(near => {
      // three tall cards crossed make the spire, boughs that droop make its tiers
      const m = new Maker(), tiers = near ? 12 : 4, up = near ? 4 : 3; m.limb([0, -0.02, 0], [0, 0.95, 0], 0.02, 0.002, near ? 8 : 4, BARK);
      for (let i = 0; i < up; i++) { const a = i / up * Math.PI + 0.3, w = 0.25; m.card([0, 0.56, 0], [Math.cos(a) * w, 0, Math.sin(a) * w], [0, 0.45, 0], [0, 0.3, 0], DARK.map(x => x * 0.9), FIELD.needle); }
      for (let i = 0; i < tiers; i++) {
        const t = i / (tiers - 1), y = 0.15 + 0.7 * t, r = 0.25 * (1 - t) ** 0.8 + 0.03, n = near ? 6 : 5, drop = 0.42 - 0.12 * t;
        for (let k = 0; k < n; k++) { const g = (k + (i % 2) * 0.5) / n * 6.2832 + i * 0.7, c = Math.cos(g), q = Math.sin(g), v = 0.85 + 0.3 * hash2(i, k), w = r * (near ? 0.46 : 0.62); m.card([c * r * 0.5, y - r * drop * 0.5, q * r * 0.5], [-q * w, 0, c * w], [c * r * 0.54, -r * drop * 0.6, q * r * 0.54], [0, y - 0.16, 0], DARK.map(x => x * v), FIELD.needle, r * 0.25); }
      }
      return m.done();
    })];
  yield ['acacia', both(near => {
      const m = new Maker(), limbs = [[0.3, 0.72, 0.05], [-0.28, 0.68, 0.12], [0.02, 0.76, -0.27], [0.06, 0.8, 0.14]]; m.limb([0, -0.02, 0], [0.03, 0.36, 0], 0.035, 0.024, near ? 8 : 4, BARK);
      limbs.forEach((b, i) => { m.limb([0.03, 0.34, 0], b, 0.018, 0.006, near ? 5 : 3, BARK); m.ball([b[0], b[1] + 0.05, b[2]], [0.27, 0.07, 0.27], near ? 22 : 5, near ? 0.1 : 0.2, OLIVE, i + 11); });
      return m.done();
    })];
  yield ['bush', both(near => { const m = new Maker(); for (const [i, b] of [[0, 0.16, 0], [0.17, 0.13, 0.06], [-0.15, 0.12, 0.09], [0.02, 0.12, -0.17]].entries()) m.ball(b, [0.17, 0.14, 0.17], near ? 16 : 4, near ? 0.085 : 0.15, OLIVE, i + 21); return m.done(); })];
}
