// What stands on a fictional map besides its troops: a castle's walls, towers and gates, tents, crystals, a planet's ring,
// glowing rock. The map's file says where (features.scenery, tools/build_fiction.py); nobody can own or enter it.
//
//   scenery(list, groundAt) ─▶ [one mesh of everything solid, one of everything that shines]: two draws, nothing per frame
//
//   {kind: 'wall', points: [[x, z], …], high, thick}     battlements on both edges, it follows the ground
//   {kind: 'tower', x, z, r, high, roof: colour | none}  {kind: 'gate', x, z, yaw, wide, high}   the road runs along yaw
//   {kind: 'house', x, z, yaw, roof}                    {kind: 'church', x, z, yaw, high}   its spire at one end
//   {kind: 'mill', x, z}   a windmill                    {kind: 'catapult', x, z, yaw}   it shoots along yaw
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

/** a roof with two gables over w by d, its ridge along the depth */
function gable(w, h, d) {
  const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, h]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}
const PLASTER = ['#d9cdb4', '#cdbd9c', '#e0d6c2', '#c4b596'];
/** a point near (x, z): s across, `along` the way that yaw looks */
const beside = (x, z, yaw, s, along) => [x + Math.cos(yaw) * s + Math.sin(yaw) * along, z - Math.sin(yaw) * s + Math.cos(yaw) * along];
function house({ x, z, yaw = 0, roof = '#9a4f3a' }, ground) {
  const y = ground(x, z), k = hash2(x, z), w = 0.78 + 0.2 * k, d = 1.05 + 0.4 * hash2(z, x), h = 0.55 + 0.35 * k, [cx, cz] = beside(x, z, yaw, w * 0.22, d * 0.2);
  return [block(w, h + 0.4, d, PLASTER[Math.floor(k * 3.99)], [x, y + h / 2 - 0.2, z], yaw), part(gable(w + 0.18, w * 0.62, d + 0.16), roof, [x, y + h, z], [0, yaw, 0], ONE, false, TILE.roof), block(0.13, 0.4, 0.13, DARK, [cx, y + h + w * 0.52, cz], yaw)];
}
function church({ x, z, yaw = 0, high = 3 }, ground) {
  const y = ground(x, z), [tx, tz] = beside(x, z, yaw, 0, -1.35), h = high * 0.36, t = high * 0.62;
  return [block(1.25, h + 0.4, 2.3, STONE, [x, y + h / 2 - 0.2, z], yaw), part(gable(1.45, 0.95, 2.4), SLATE, [x, y + h, z], [0, yaw, 0], ONE, false, TILE.roof),
    block(0.85, t + 0.4, 0.85, STONE, [tx, y + t / 2 - 0.2, tz], yaw), part(new THREE.ConeGeometry(0.68, high * 0.5, 4).rotateY(Math.PI / 4), SLATE, [tx, y + t + high * 0.25, tz], [0, yaw, 0], ONE, false, TILE.roof)];
}
function mill({ x, z }, ground) {
  const y = ground(x, z), out = [part(new THREE.CylinderGeometry(0.42, 0.62, 1.7, 10), PLASTER[0], [x, y + 0.75, z], I, ONE, false, TILE.masonry), part(new THREE.ConeGeometry(0.55, 0.5, 10), '#7d4438', [x, y + 1.82, z], I, ONE, false, TILE.roof)];
  for (let k = 0; k < 4; k++) { const a = 0.5 + k * Math.PI / 2; out.push(part(new THREE.BoxGeometry(0.2, 1.05, 0.04), '#e6dcc4', [x - Math.sin(a) * 0.62, y + 1.55 + Math.cos(a) * 0.62, z + 0.62], [0, 0, a], ONE, false, TILE.cloth)); }
  return out;
}
function catapult({ x, z, yaw = 0 }, ground) {
  const y = ground(x, z), turn = yaw + Math.PI / 2;
  const beam = (w, h, d, s, up, along, tilt = 0) => { const [px, pz] = beside(x, z, turn, s, along); return part(new THREE.BoxGeometry(w, h, d).rotateX(tilt), WOOD, [px, y + up, pz], [0, turn, 0], ONE, false, TILE.planks); };
  return [beam(0.16, 0.18, 2, -0.5, 0.22, 0), beam(0.16, 0.18, 2, 0.5, 0.22, 0), beam(1.1, 0.14, 0.16, 0, 0.24, 0.8), beam(1.1, 0.14, 0.16, 0, 0.24, -0.8), beam(0.14, 1.2, 0.16, -0.5, 0.85, 0.2), beam(0.14, 1.2, 0.16, 0.5, 0.85, 0.2), beam(1.16, 0.16, 0.18, 0, 1.45, 0.2),
    beam(0.13, 0.13, 2.4, 0, 1.3, -0.35, -0.75), beam(0.5, 0.42, 0.42, 0, 0.72, 0.62)];
}

const SOLID = { wall, tower, gate, tent, house, church, mill, catapult };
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
