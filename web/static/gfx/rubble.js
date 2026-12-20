// How a house comes down: its walls and its roof in some twenty pieces, broken out of the very mesh that stood there, and its beams; they fall by
// gfx/play.js, and what has come to rest lies on a heap. Churches, temples and whatever else is holy stand for good.
//
//   SOLID[kind]: the house as walls and slopes (planes), for a ray; FLOOR[kind]: as boxes on the ground, for one's feet
//   shards(kind, geometry) ─▶ the pieces, made once a kind
//
// === shapes ===  === pieces ===
import * as THREE from '../vendor/three.module.min.js';
import { hash2, merge, part, bevelBox, TILE } from './geo.js?v=15';

// === shapes ===
/** a house w wide (x), d deep (z), with its walls e high and a roof h high on them, the ridge along x */
const house = (w, e, d, h) => [[[1, 0, 0, w / 2], [-1, 0, 0, w / 2], [0, 0, 1, d / 2], [0, 0, -1, d / 2], slope(d / 2, e, h, 1), slope(d / 2, e, h, -1)]], slope = (b, e, h, s, z0 = 0, along = 'z') => { const l = Math.hypot(b, h), n = [0, b / l, 0, (b * e + h * b) / l]; n[along === 'z' ? 2 : 0] = s * h / l; n[3] += s * h / l * z0; return n; };
const block = (x, z, w, d, h) => [[1, 0, 0, x + w / 2], [-1, 0, 0, w / 2 - x], [0, 0, 1, z + d / 2], [0, 0, -1, d / 2 - z], [0, 1, 0, h]];
/** per kind its hulls, each a list of planes [nx, ny, nz, distance], in metres of the model */
export const SOLID = {
  cottage: house(9.8, 3.1, 7.2, 3.6), farm: house(16, 3.4, 8, 4.6), barn: house(13, 3.95, 8.4, 4.4), town: house(8.4, 8.8, 8.8, 4.4),
  church: [[[1, 0, 0, 4.5], [-1, 0, 0, 4.5], [0, 0, 1, 6.5], [0, 0, -1, 12.5], slope(4.5, 7.8, 6, 1, 0, 'x'), slope(4.5, 7.8, 6, -1, 0, 'x')], block(0, 9.2, 6, 6, 24)], temple: [block(0, 0, 14, 24, 11)],
};
/** [middle x, z, half the width, half the depth] */
export const FLOOR = { cottage: [[0, 0, 4.9, 3.6]], farm: [[0, 0, 8, 4]], barn: [[0, 0, 6.5, 4.2]], town: [[0, 0, 4.2, 4.4]], church: [[0, -3, 4.5, 9.5], [0, 9.2, 3, 3]], temple: [[0, 0, 7, 12]] };
export const HOLY = new Set(['church', 'temple']), BEARS = { cottage: 4, barn: 4, farm: 5, town: 7 };      // how many blows a house bears
/** a ray against hulls: {t, n: the wall's normal} or null; o, d in the model's frame */
export function strike(hulls, o, d, far) {
  let best = null; for (const planes of hulls) { let a = 0, b = best ? best.t : far, n = null; for (const p of planes) { const v = p[0] * d.x + p[1] * d.y + p[2] * d.z, s = p[3] - (p[0] * o.x + p[1] * o.y + p[2] * o.z); if (Math.abs(v) < 1e-9) { if (s < 0) a = Infinity; } else if (v < 0) { if (s / v > a) { a = s / v; n = p; } } else if (s / v < b) b = s / v; } if (a < b && n) best = { t: a, n: new THREE.Vector3(n[0], n[1], n[2]) }; }
  return best;
}

// === pieces ===
const PIECES = 20, made = {};
/** -> [{geometry: around its own middle, at: [x, y, z], half: [x, y, z]}]; the last ones are beams */
export function shards(kind, g) {
  if (made[kind]) return made[kind]; const A = ['position', 'normal', 'color', 'uv'].map(n => g.attributes[n]), size = [3, 3, 3, 2], tris = [];
  const vert = i => A.map((a, k) => Array.from({ length: size[k] }, (_, q) => a.array[i * size[k] + q])), mid = (p, q) => p.map((a, k) => a.map((v, i) => (v + q[k][i]) / 2)), far = (p, q) => Math.hypot(p[0][0] - q[0][0], p[0][1] - q[0][1], p[0][2] - q[0][2]);
  const cut = (a, b, c) => { const x = far(a, b), y = far(b, c), z = far(c, a), l = Math.max(x, y, z); if (l < 1.5) { tris.push([a, b, c]); return; } if (l === x) { const m = mid(a, b); cut(a, m, c); cut(m, b, c); } else if (l === y) { const m = mid(b, c); cut(a, b, m); cut(a, m, c); } else { const m = mid(c, a); cut(a, b, m); cut(m, b, c); } };
  for (let i = 0; i < A[0].count; i += 3) cut(vert(i), vert(i + 1), vert(i + 2));
  g.computeBoundingBox(); const B = g.boundingBox, seeds = Array.from({ length: PIECES }, (_, i) => { const t = tris[Math.floor(hash2(i, 7) * tris.length)]; return t[0][0].map((v, k) => v + (hash2(i, 8 + k) - 0.5) * 1.5); }), groups = seeds.map(() => []);
  for (const t of tris) { const c = [0, 1, 2].map(k => (t[0][0][k] + t[1][0][k] + t[2][0][k]) / 3); let best = 0, d = Infinity; seeds.forEach((s, i) => { const q = (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2; if (q < d) { d = q; best = i; } }); groups[best].push(t); }
  const out = groups.filter(l => l.length > 3).map(l => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const t of l) for (const v of t) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[0][k]); hi[k] = Math.max(hi[k], v[0][k]); } const at = lo.map((v, k) => (v + hi[k]) / 2), n = new THREE.BufferGeometry(), all = l.flat();
    ['position', 'normal', 'color', 'uv'].forEach((name, k) => n.setAttribute(name, new THREE.Float32BufferAttribute(all.flatMap(v => k ? v[k] : v[0].map((x, q) => x - at[q])), size[k]))); return { geometry: n, at, half: lo.map((v, k) => Math.max(0.08, (hi[k] - v) / 2)) };
  });
  for (let i = 0; i < 6; i++) { const l = 2.4 + 2.2 * hash2(i, 21), x = B.min.x + (B.max.x - B.min.x) * hash2(i, 22), z = B.min.z + (B.max.z - B.min.z) * hash2(i, 23), y = B.max.y * (0.45 + 0.4 * hash2(i, 24)); out.push({ geometry: merge([part(bevelBox(l, 0.2, 0.2, 0.02), '#5a4029', [0, 0, 0], [0, 0, 0], [1, 1, 1], false, TILE.planks)]), at: [x, y, z], half: [l / 2, 0.1, 0.1], beam: true }); }
  return (made[kind] = out);
}
/** the heap it leaves: broken wall, tiles and earth, one unit wide and high */
let mound = null;
export function heap() {
  if (mound) return mound; const list = [], N = 90; const g = new THREE.SphereGeometry(1, 22, 7, 0, Math.PI * 2, 0, Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 0.8 + 0.4 * hash2(Math.round(x * 9), Math.round(z * 9)); P.setXYZ(i, x * k, y * 0.62 * k, z * k); } g.computeVertexNormals(); list.push(part(g, '#8d7f6b', [0, -0.05, 0], [0, 0, 0], [1, 1, 1], false, TILE.masonry));
  for (let i = 0; i < N; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / N), y = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)), s = 0.05 + 0.07 * hash2(i, 31), c = ['#a85a41', '#95513c', '#d8ccb4', '#a39a8a', '#6b4f35'][i % 5]; list.push(part(new THREE.BoxGeometry(s * 2.2, s * (c === '#6b4f35' ? 0.4 : 0.8), s * (c === '#6b4f35' ? 0.5 : 1.5)), c, [Math.cos(a) * r, y + 0.02, Math.sin(a) * r], [hash2(i, 32) * 2, a, hash2(i, 33) * 2], [1, 1, 1], false, c === '#6b4f35' ? TILE.planks : TILE.masonry)); }
  return (mound = merge(list));
}
