// What stands on a fictional map besides its troops: a castle's walls, towers and gates, tents, crystals, a planet's ring,
// glowing rock. The map's file says where (features.scenery, tools/build_fiction.py); nobody can own or enter it.
//
//   scenery(list, groundAt) ─▶ [one mesh of everything solid, one of everything that shines]: two draws, nothing per frame
//
//   {kind: 'wall', points: [[x, z], …], high, thick}     battlements on both edges, it follows the ground
//   {kind: 'tower', x, z, r, high, roof: colour | none}  {kind: 'gate', x, z, yaw, wide, high}   the road runs along yaw
//   {kind: 'tent', x, z, r, color}                       {kind: 'crystal', x, z, high, color}
//   {kind: 'glow', x, z, r, lift, color}  a lying disc    {kind: 'ring', x, z, r0, r1, tilt, color}
import * as THREE from '../vendor/three.module.min.js';
import { part, merge, hash2, modelMaterial, TILE } from './geo.js?v=15';

const STONE = '#b9b0a0', DARK = '#8d8577', SLATE = '#56647a', WOOD = '#6d4a2c', I = [0, 0, 0], ONE = [1, 1, 1];
const block = (w, h, d, color, at, yaw = 0, tile = TILE.masonry) => part(new THREE.BoxGeometry(w, h, d), color, at, [0, yaw, 0], ONE, false, tile);

/** a stretch of wall every two units, each on its own ground, with a merlon to every gap */
function wall({ points, high = 1.5, thick = 0.7 }, ground) {
  const out = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, yaw = Math.atan2(-uz, ux);
    const n = Math.max(1, Math.round(len / 2)), step = len / n, teeth = Math.max(1, Math.round(step / 0.62));
    for (let k = 0; k < n; k++) {
      const s = (k + 0.5) * step, x = ax + ux * s, z = az + uz * s, y = ground(x, z);
      const from = out.length;
      out.push(block(step + 0.04, high + 0.6, thick, STONE, [x, y + high / 2 - 0.3, z], yaw), block(step + 0.04, 0.05, thick * 0.5, DARK, [x, y + high + 0.02, z], yaw));
      for (let t = 0; t < teeth; t++) for (const side of [-1, 1]) {
        const e = (t + 0.5) / teeth * step - step / 2, off = side * (thick / 2 - 0.07);
        out.push(block(0.34, 0.24, 0.14, STONE, [x + ux * e - uz * off, y + high + 0.12, z + uz * e + ux * off], yaw));
      }
      for (const p of out.slice(from)) p.foot = [null, y, null];      // it sinks, but stays as long as it is
    }
  }
  return out;
}
function tower({ x, z, r = 1.2, high = 2.6, roof }, ground) {
  const y = ground(x, z), seg = 12, out = [
    part(new THREE.CylinderGeometry(r * 0.94, r * 1.06, high + 0.6, seg), STONE, [x, y + high / 2 - 0.3, z], I, ONE, false, TILE.masonry),
    part(new THREE.CylinderGeometry(r * 1.12, r * 0.98, 0.3, seg), DARK, [x, y + high + 0.1, z], I, ONE, false, TILE.masonry),
  ];
  if (roof) out.push(part(new THREE.ConeGeometry(r * 1.2, r * 1.5, seg), roof, [x, y + high + 0.25 + r * 0.75, z], I, ONE, false, TILE.roof));
  else for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; out.push(block(0.36, 0.3, 0.18, STONE, [x + Math.sin(a) * r, y + high + 0.38, z + Math.cos(a) * r], a)); }
  return out;
}
/** two towers and the arch between them; the way through stays open */
function gate({ x, z, yaw = 0, wide = 2.6, high = 2.1 }, ground) {
  const side = (s, along = 0) => [x + Math.cos(yaw) * s + Math.sin(yaw) * along, z - Math.sin(yaw) * s + Math.cos(yaw) * along], y = ground(x, z), out = [];
  for (const s of [-1, 1]) { const [tx, tz] = side(s * (wide / 2 + 0.5)); out.push(...tower({ x: tx, z: tz, r: 0.72, high: high + 0.5, roof: SLATE }, ground)); }
  out.push(block(wide + 0.4, 0.75, 0.95, STONE, [x, y + high - 0.1, z], yaw), block(wide + 0.4, 0.08, 1.05, DARK, [x, y + high + 0.3, z], yaw));
  for (let k = 0; k < 4; k++) { const [bx, bz] = side((k - 1.5) * wide / 4.4, 0.2); out.push(block(0.07, 0.42, 0.07, WOOD, [bx, y + high - 0.62, bz], yaw, TILE.planks)); }      // the portcullis, drawn up
  return out;
}
const tent = ({ x, z, r = 0.8, color = '#d8cdb4' }, ground) => { const y = ground(x, z); return [
  part(new THREE.CylinderGeometry(r * 0.92, r, r * 0.7, 8), color, [x, y + r * 0.35, z], I, ONE, false, TILE.cloth), part(new THREE.ConeGeometry(r * 1.12, r * 0.95, 8), color, [x, y + r * 1.15, z], I, ONE, false, TILE.cloth)]; };
const crystal = ({ x, z, high = 1.4 }, ground) => [0, 1, 2].map(k => { const a = k * 2.1 + hash2(x, z) * 6, h = high * (1 - k * 0.24), o = k ? 0.34 : 0;
  return [new THREE.ConeGeometry(0.2 * h, h, 5), [x + Math.sin(a) * o, ground(x, z) + h * 0.42, z + Math.cos(a) * o], [k * 0.35 * Math.cos(a), a, -k * 0.35 * Math.sin(a)]]; });

const SOLID = { wall, tower, gate, tent };
/** what shines by itself: [geometry, place, turn] */
const BRIGHT = {
  crystal,
  glow: ({ x, z, r = 1, lift = 0.08 }, ground) => [[new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), [x, ground(x, z) + lift, z], I]],
  ring: ({ x, z, r0, r1, tilt = 0.2 }) => [[new THREE.RingGeometry(r0, r1, 96, 1).rotateX(-Math.PI / 2), [x, 0.5, z], [0, 0, tilt]]],
};

/** the parts as one geometry that knows where each stands (aFoot): below the board they shrink around it (gfx/near.js fade) */
function standing(parts) {
  const g = merge(parts), P = g.attributes.position.array, foot = new Float32Array(P.length); let i = 0;
  for (const p of parts) for (let n = (p.g.index || p.g.attributes.position).count; n--; i += 3) { foot[i] = p.foot[0] ?? P[i]; foot[i + 1] = p.foot[1]; foot[i + 2] = p.foot[2] ?? P[i + 2]; }
  g.setAttribute('aFoot', new THREE.BufferAttribute(foot, 3)); return g;
}
/** faces turned from the light are darker: what shines by itself has no shading of its own */
function facets(g) { const N = g.attributes.normal.array, C = g.attributes.color.array; for (let i = 0; i < C.length; i += 3) { const k = 0.30 + 0.62 * Math.max(0, N[i] * -0.5 + N[i + 1] * 0.45 + N[i + 2] * 0.74); for (let e = 0; e < 3; e++) C[i + e] *= k; } return g; }

/** -> the meshes for the board */
export function scenery(list, groundAt) {
  const ground = (x, z) => groundAt(x, z).y, out = [], solid = list.filter(o => SOLID[o.kind]).flatMap(o => SOLID[o.kind](o, ground).map(p => { p.foot ??= [o.x, ground(o.x, o.z), o.z]; return p; })), bright = [], stones = [];
  for (const o of list) for (const [g, at, turn] of BRIGHT[o.kind]?.(o, ground) || []) { const p = part(g, o.color || '#ffb347', at, turn); p.foot = [o.x, ground(o.x, o.z), o.z]; (o.kind === 'crystal' ? stones : bright).push(p); }
  if (solid.length) { const m = new THREE.Mesh(standing(solid), modelMaterial()); m.castShadow = m.receiveShadow = true; out.push(m); }
  if (bright.length) out.push(new THREE.Mesh(merge(bright), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })));
  if (stones.length) out.push(new THREE.Mesh(facets(standing(stones)), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  for (const m of out) { m.frustumCulled = false; m.renderOrder = 2; }
  return out;
}
