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
function wall({ points, high = 1.5, thick = 0.7, stone = STONE }, ground) {
  const out = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, yaw = Math.atan2(-uz, ux);
    const n = Math.max(1, Math.round(len / 2)), step = len / n, teeth = Math.max(1, Math.round(step / 0.62));
    for (let k = 0; k < n; k++) {
      const s = (k + 0.5) * step, x = ax + ux * s, z = az + uz * s, y = ground(x, z);
      const from = out.length;
      out.push(block(step + 0.04, high + 0.6, thick, stone, [x, y + high / 2 - 0.3, z], yaw), block(step + 0.04, 0.05, thick * 0.5, DARK, [x, y + high + 0.02, z], yaw));
      for (let t = 0; t < teeth; t++) for (const side of [-1, 1]) {
        const e = (t + 0.5) / teeth * step - step / 2, off = side * (thick / 2 - 0.07);
        out.push(block(0.34, 0.24, 0.14, stone, [x + ux * e - uz * off, y + high + 0.12, z + uz * e + ux * off], yaw));
      }
      for (const p of out.slice(from)) p.foot = [null, y, null];      // it sinks, but stays as long as it is
    }
  }
  return out;
}
function tower({ x, z, r = 1.2, high = 2.6, roof, stone = STONE }, ground) {
  const y = ground(x, z), seg = 12, out = [
    part(new THREE.CylinderGeometry(r * 0.94, r * 1.06, high + 0.6, seg), stone, [x, y + high / 2 - 0.3, z], I, ONE, false, TILE.masonry),
    part(new THREE.CylinderGeometry(r * 1.12, r * 0.98, 0.3, seg), DARK, [x, y + high + 0.1, z], I, ONE, false, TILE.masonry),
  ];
  if (roof) out.push(part(new THREE.ConeGeometry(r * 1.2, r * 1.5, seg), roof, [x, y + high + 0.25 + r * 0.75, z], I, ONE, false, TILE.roof));
  else for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; out.push(block(0.36 * Math.min(1, r), 0.3 * Math.min(1, r), 0.18 * Math.min(1, r), stone, [x + Math.sin(a) * r, y + high + 0.38, z + Math.cos(a) * r], a)); }
  return out;
}
/** two towers and the arch between them; the way through stays open */
function gate({ x, z, yaw = 0, wide = 2.6, high = 2.1, stone = STONE, roof = SLATE }, ground) {
  const side = (s, along = 0) => [x + Math.cos(yaw) * s + Math.sin(yaw) * along, z - Math.sin(yaw) * s + Math.cos(yaw) * along], y = ground(x, z), out = [];
  for (const s of [-1, 1]) { const r = wide < 2 ? 0.5 : 0.72, [tx, tz] = side(s * (wide / 2 + r * 0.7)); out.push(...tower({ x: tx, z: tz, r, high: high + 0.5, roof, stone }, ground)); }
  out.push(block(wide + 0.4, wide < 2 ? 0.5 : 0.75, 0.95, stone, [x, y + high - 0.1, z], yaw), block(wide + 0.4, 0.08, 1.05, DARK, [x, y + high + 0.3, z], yaw));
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
function house({ x, z, yaw = 0, roof = '#9a4f3a', flat = false, plaster, size = 1 }, ground) {
  const y = ground(x, z), k = hash2(x, z), w = (0.78 + 0.2 * k) * size, d = (1.05 + 0.4 * hash2(z, x)) * size, h = (0.55 + 0.35 * k) * size, paint = plaster || PLASTER[Math.floor(k * 3.99)], [cx, cz] = beside(x, z, yaw, w * 0.22, d * 0.2);
  if (flat) return [block(w, h + 0.4, d, paint, [x, y + h / 2 - 0.2, z], yaw), block(w * 1.06, 0.07, d * 1.06, paint, [x, y + h + 0.03, z], yaw), block(w * 0.82, 0.05, d * 0.86, DARK, [x, y + h + 0.05, z], yaw), ...(k > 0.55 ? [block(w * 0.5, h * 0.5, d * 0.4, paint, [cx, y + h * 1.22, cz], yaw)] : [])];
  return [block(w, h + 0.4, d, paint, [x, y + h / 2 - 0.2, z], yaw), part(gable(w + 0.18, w * 0.62, d + 0.16), roof, [x, y + h, z], [0, yaw, 0], ONE, false, TILE.roof), block(0.13, 0.4, 0.13, DARK, [cx, y + h + w * 0.52, cz], yaw)];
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

// === the one building a city is known by; `size` 1 stands on two units ===
const lump = (geometry, color, at, yaw = 0, tile = TILE.masonry) => part(geometry, color, at, [0, yaw, 0], ONE, false, tile);
const steps = (list, x, y, z, yaw, k) => list.map(([w, h, up, color, d = w]) => block(w * k, h * k, d * k, color, [x, y + up * k, z], yaw));
/** a stepped temple tower with its stair and the blue shrine on top */
function ziggurat({ x, z, yaw = 0, size: k = 1, stone = STONE }, ground) {
  const y = ground(x, z), [sx, sz] = beside(x, z, yaw, 0, 0.86 * k);
  return [...steps([[2.1, 0.9, 0.2, stone], [1.55, 0.5, 0.9, '#a9794d'], [1.05, 0.45, 1.36, stone], [0.6, 0.42, 1.78, '#3f6f9c'], [0.68, 0.07, 2.02, '#d9b45c']], x, y, z, yaw, k), part(new THREE.BoxGeometry(0.42 * k, 0.16 * k, 1.5 * k).rotateX(0.72), '#d8bd90', [sx, y + 0.62 * k, sz], [0, yaw, 0], ONE, false, TILE.masonry)];
}
/** two slanting gate towers, the hall behind them and two obelisks */
function pylon({ x, z, yaw = 0, size: k = 1, stone = STONE }, ground) {
  const y = ground(x, z), out = [], at = (s, a) => beside(x, z, yaw, s * k, a * k);
  for (const s of [-1, 1]) { const [px, pz] = at(s * 0.58, 0.35), [ox, oz] = at(s * 0.5, 1);
    out.push(lump(new THREE.CylinderGeometry(0.42 * k, 0.6 * k, 1.75 * k, 4).rotateY(Math.PI / 4).scale(1, 1, 0.6), stone, [px, y + 0.7 * k, pz], yaw), lump(new THREE.CylinderGeometry(0.05 * k, 0.09 * k, 1.5 * k, 4), '#c98d6b', [ox, y + 0.6 * k, oz], yaw), lump(new THREE.ConeGeometry(0.07 * k, 0.14 * k, 4), '#e3bd62', [ox, y + 1.42 * k, oz], yaw)); }
  const [hx, hz] = at(0, -0.45); out.push(block(1.5 * k, 1.1 * k, 1.2 * k, stone, [hx, y + 0.35 * k, hz], yaw), block(1.62 * k, 0.1 * k, 1.32 * k, '#a8512f', [hx, y + 0.94 * k, hz], yaw)); return out;
}
/** columns all around under a low gable */
function temple({ x, z, yaw = 0, size: k = 1 }, ground) {
  const y = ground(x, z), M = '#ece5d6', out = [block(1.75 * k, 0.5, 2.3 * k, '#cfc6b4', [x, y, z], yaw), block(0.85 * k, 0.95 * k, 1.5 * k, '#d9cfba', [x, y + 0.7 * k, z], yaw)];
  for (const s of [-0.7, -0.23, 0.23, 0.7]) for (const a of [-1, -0.5, 0, 0.5, 1]) if (Math.abs(s) > 0.5 || Math.abs(a) === 1) { const [cx, cz] = beside(x, z, yaw, s * k, a * 0.98 * k); out.push(lump(new THREE.CylinderGeometry(0.075 * k, 0.09 * k, 0.95 * k, 8), M, [cx, y + 0.25 + 0.47 * k, cz], yaw)); }
  out.push(block(1.7 * k, 0.12 * k, 2.25 * k, M, [x, y + 0.25 + 1 * k, z], yaw), part(gable(1.8 * k, 0.45 * k, 2.35 * k), '#b05c3d', [x, y + 0.25 + 1.06 * k, z], [0, yaw, 0], ONE, false, TILE.roof)); return out;
}
/** a great dome on its cube, half domes on two sides */
function dome({ x, z, yaw = 0, size: k = 1, stone = STONE }, ground) {
  const y = ground(x, z), out = [block(1.7 * k, 1.05 * k + 0.4, 1.7 * k, stone, [x, y + 0.52 * k - 0.2, z], yaw), lump(new THREE.CylinderGeometry(0.66 * k, 0.7 * k, 0.24 * k, 16), '#e0d2b6', [x, y + 1.15 * k, z], yaw), lump(new THREE.SphereGeometry(0.66 * k, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), '#7f98a0', [x, y + 1.26 * k, z], yaw, TILE.roof), lump(new THREE.ConeGeometry(0.05 * k, 0.32 * k, 6), '#e3bd62', [x, y + 2.05 * k, z], yaw)];
  for (const s of [-1, 1]) { const [cx, cz] = beside(x, z, yaw, s * 0.85 * k, 0); out.push(lump(new THREE.CylinderGeometry(0.48 * k, 0.48 * k, 0.7 * k + 0.4, 14), stone, [cx, y + 0.35 * k - 0.2, cz], yaw), lump(new THREE.SphereGeometry(0.48 * k, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), '#7f98a0', [cx, y + 0.7 * k, cz], yaw, TILE.roof)); }
  return out;
}
/** a terrace, a hall of tall columns, a flat cedar roof */
function palace({ x, z, yaw = 0, size: k = 1, stone = STONE }, ground) {
  const y = ground(x, z), out = [block(2.4 * k, 0.4 * k + 0.3, 2 * k, stone, [x, y + 0.2 * k - 0.15, z], yaw), block(1.1 * k, 1 * k, 0.9 * k, '#d8bf93', [x, y + 0.9 * k, z], yaw)];
  for (const s of [-0.9, -0.3, 0.3, 0.9]) for (const a of [-0.7, 0.7]) { const [cx, cz] = beside(x, z, yaw, s * k, a * k); out.push(lump(new THREE.CylinderGeometry(0.07 * k, 0.09 * k, 1.05 * k, 8), '#e6dac0', [cx, y + 0.92 * k, cz], yaw)); }
  out.push(block(2.15 * k, 0.14 * k, 1.75 * k, '#6d4a2c', [x, y + 1.5 * k, z], yaw, TILE.planks), block(1.1 * k, 0.16 * k, 0.9 * k, '#2f7f86', [x, y + 1.64 * k, z], yaw)); return out;
}
/** three storeys, each under its own wide roof */
function pagoda({ x, z, yaw = 0, size: k = 1 }, ground) {
  const y = ground(x, z), out = [block(1.9 * k, 0.5, 1.9 * k, '#b7ab97', [x, y, z], yaw)]; let up = 0.25;
  for (const [w, h] of [[1.25, 0.55], [0.95, 0.46], [0.66, 0.4]]) { out.push(block(w * k, h * k, w * k, '#a63d2b', [x, y + up + h * k / 2, z], yaw), lump(new THREE.ConeGeometry(w * 1.02 * k, 0.4 * k, 4).rotateY(Math.PI / 4), '#4d5a58', [x, y + up + (h + 0.17) * k, z], yaw, TILE.roof)); up += (h + 0.2) * k; }
  out.push(lump(new THREE.ConeGeometry(0.06 * k, 0.42 * k, 6), '#e3bd62', [x, y + up + 0.3 * k, z], yaw)); return out;
}
/** a white dome on its round terrace, umbrellas on top */
function stupa({ x, z, yaw = 0, size: k = 1 }, ground) {
  const y = ground(x, z), W = '#efe6d4';
  return [lump(new THREE.CylinderGeometry(1.08 * k, 1.15 * k, 0.32 * k + 0.4, 20), '#c79a6a', [x, y + 0.16 * k - 0.2, z], yaw), lump(new THREE.CylinderGeometry(0.88 * k, 0.9 * k, 0.24 * k, 20), W, [x, y + 0.43 * k, z], yaw), lump(new THREE.SphereGeometry(0.84 * k, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), W, [x, y + 0.54 * k, z], yaw),
    block(0.34 * k, 0.2 * k, 0.34 * k, '#c79a6a', [x, y + 1.44 * k, z], yaw), ...[0.24, 0.17, 0.1].map((r, n) => lump(new THREE.CylinderGeometry(r * 0.7 * k, r * k, 0.05 * k, 12), '#e3bd62', [x, y + (1.62 + n * 0.13) * k, z], yaw)), lump(new THREE.CylinderGeometry(0.025 * k, 0.025 * k, 0.5 * k, 6), '#e3bd62', [x, y + 1.72 * k, z], yaw)];
}

const SOLID = { ziggurat, pylon, temple, dome, palace, pagoda, stupa, wall, tower, gate, tent, house, church, mill, catapult };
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
