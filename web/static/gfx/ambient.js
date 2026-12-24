// Ambient life: the shipping lanes on the sea with their ships, drifting clouds and their shadows, planes overhead.
//
//   setBoard(land, links, S, features)  the lanes (dashes on the water where a sea link runs), one ship per lane,
//                          and the map's own features when it has any (see features())
//   tick(dt, t)            ships sail to and fro, clouds drift east and wrap, planes cross the map leaving a trail
//   the epoch follows the map that is played (window.bollwerk.state.mapId): steamers and aircraft on the world map, sailing
//                          ships and birds on the older ones; a ship makes way for a landing (window.bollwerk.battles)
//   a link with `land` (maps/edition.js) is a caravan's way: the dashes lie on the ground, three camels walk along it
//   level: 2 = all, 1 = lanes and ships only, 0 = lanes only
//
// === lanes and ships ===  === sky ===
import * as THREE from '../vendor/three.module.min.js';
import { part, merge, hash2, TILE, modelMaterial } from './geo.js?v=15';
import { particleMaterial, SPR } from './fx.js?v=15';
import { parts, epochOf } from './arsenal.js?v=2';
import { scenery } from './scenery.js';

const CLOUDS = 9, PUFFS = 5, PLANES = 2;

/** where a lane over the sea begins and ends: on the true shore, well away from every border, so that one sees at once which two lands it joins; it keeps off the
 *  coasts of others, and of all such ways it is the shortest. l.from and l.to (a step inland of the shore) are set anew: the small map and the ships have the same */
export const CLEAR = 2.4;
export function harbour(land, terr, l, W, shores = new Map()) {
  const DIR = Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 6), Math.sin(k * Math.PI / 6)]), other = (t, id) => t !== null && t >= 0 && t !== id;
  /** the places of a land's shore, with land of its own behind them (no rock in the sea) */
  const shore = id => {
    if (shores.has(id)) return shores.get(id); const out = new Map();
    for (const [c, r] of terr[id].cells) { const x = Math.sqrt(3) * (c + 0.5 * (r & 1)), z = 1.5 * r; if (land.tidAt(x, z) !== id) continue; for (const [u, v] of DIR) { let d = 0.2; while (d < 1.7 && land.tidAt(x + u * d, z + v * d) === id) d += 0.12; if (d >= 1.7 || land.tidAt(x + u * d, z + v * d) !== null || d < 0.5) continue; const p = { x: x + u * (d - 0.12), z: z + v * (d - 0.12), id }; out.set(Math.round(p.x * 2.5) + ',' + Math.round(p.z * 2.5), p); } }
    const list = [...out.values()]; if (!list.length) { const t = terr[id]; list.push({ x: t.x, z: t.z, id }); } shores.set(id, list); return list;
  };
  /** how far it is from there to somebody else's ground, no farther than CLEAR */
  const room = p => { if (p.room !== undefined) return p.room; for (let r = 0.3; r < CLEAR; r += 0.3) for (const [u, v] of DIR) if (other(land.tidAt(p.x + u * r, p.z + v * r), p.id)) return p.room = r; return p.room = CLEAR; }, tight = p => (CLEAR - room(p)) * 3.5;
  const A = shore(l.a), B = shore(l.b);
  if (l.wrap) {                                            // round the world's edge: each shore by itself
    for (const [end, list] of [['from', A], ['to', B]]) { const west = l[end].x < W / 2; let best = null; for (const p of list) { const c = (west ? p.x : W - p.x) * 1.5 + tight(p); if (!best || c < best.c) best = { c, p }; } l[end] = best.p; } return l;
  }
  const pairs = []; for (const p of A) for (const q of B) pairs.push([Math.hypot(p.x - q.x, p.z - q.z), p, q]); pairs.sort((x, y) => x[0] - y[0]);
  /** what the way itself costs beside its length: ground in between, its own as well as others', and others' coasts close by */
  const way = (d, p, q) => { const n = Math.max(2, Math.ceil(d / 0.3)), u = (q.x - p.x) / n, v = (q.z - p.z) / n; let c = 0; for (let i = 1; i < n; i++) { const x = p.x + u * i, z = p.z + v * i, t = land.tidAt(x, z); if (t !== null) c += other(t, l.a) && t !== l.b ? 1.6 : 0.5; else for (let k = 0; k < 12; k += 2) { const o = land.tidAt(x + DIR[k][0] * 0.7, z + DIR[k][1] * 0.7); if (other(o, l.a) && o !== l.b) { c += 0.5; break; } } } return c; };
  let best = null; for (const [d, p, q] of pairs) { if (best && d >= best.c) break; const near = d + tight(p) + tight(q); if (best && near >= best.c) continue; const c = near + way(d, p, q); if (!best || c < best.c) best = { c, p, q }; }
  l.from = best.p; l.to = best.q; return l;
}


export class Ambient {
  /** theme: a fictional map's (maps/README.md): over another sea than water no clouds drift and no birds fly */
  constructor(scene, W, D, fx, theme = null) {
    this.theme = theme;
    this.W = W; this.D = D; this.fx = fx; this.level = 2; this.S = 1; this.lanes = [];
    this.names = [];                         // the towns' names (view.js draws them with the signs)
    this.group = new THREE.Group(); this.board = new THREE.Group(); this.sky = new THREE.Group();
    this.group.add(this.board, this.sky);
    scene.add(this.group);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);

    // === sky ===
    const g = new THREE.BufferGeometry(), n = CLOUDS * PUFFS;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pcolor', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4));
    g.setAttribute('psize', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('padd', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('ptile', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => SPR.cloud + i % 8), 1));
    g.setAttribute('prot', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.cloudPts = new THREE.Points(g, particleMaterial());
    this.cloudPts.frustumCulled = false; this.cloudPts.renderOrder = 7;
    // a cloud's shadow darkens the ground: dst * src, soft towards the rim
    const disc = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), dc = [];
    for (let i = 0; i < disc.attributes.position.count; i++) { const v = i === 0 ? 0.42 : 1; dc.push(v, v, v); }
    disc.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
    this.shadows = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, fog: false }), CLOUDS);
    this.shadows.frustumCulled = false; this.shadows.renderOrder = 2;
    this.clouds = Array.from({ length: CLOUDS }, (_, i) => ({ x: hash2(i, 1) * (W + 60) - 30, z: hash2(i, 2) * D, v: 0.5 + hash2(i, 3) * 0.7, r: 0.8 + hash2(i, 4) * 0.6 }));
    const plane = merge([
      part(new THREE.BoxGeometry(0.12, 0.12, 0.9), '#e4e8ec', [0, 0, 0]),
      part(new THREE.BoxGeometry(1.1, 0.03, 0.24), '#c9d0d8', [0, 0.02, 0.08]),
      part(new THREE.BoxGeometry(0.4, 0.03, 0.14), '#c9d0d8', [0, 0.02, -0.4]),
      part(new THREE.BoxGeometry(0.03, 0.2, 0.14), '#c04a3c', [0, 0.1, -0.4]),
    ]);
    this.planeMesh = new THREE.InstancedMesh(plane, modelMaterial(), PLANES);
    this.planeMesh.frustumCulled = false; this.planeMesh.renderOrder = 2;
    this.planes = Array.from({ length: PLANES }, (_, i) => ({ x: hash2(i, 9) * W, z: (0.25 + 0.5 * i) * D, dir: i % 2 ? -1 : 1, slope: (hash2(i, 5) - 0.5) * 0.3, trail: 0 }));
    this.sky.add(this.shadows, this.cloudPts, this.planeMesh);
  }

  setLevel(l) { this.level = this.theme?.sea ? Math.min(l, 1) : l; this.sky.visible = this.level === 2; if (this.ships) this.ships.visible = l > 0; if (this.camels) this.camels.visible = l > 0; }

  // === lanes and ships ===
  /** links: [{a, b, from: {x, z}, to: {x, z}, wrap?, land?}]; terr: the lands with their cells: then every lane seeks its harbours itself (harbour()) */
  setBoard(land, links, S, features = null, terr = null) {
    this.S = S;
    this.names = [];
    for (const o of [...this.board.children]) { this.board.remove(o); o.geometry?.dispose(); if (o.isSprite) o.material.map?.dispose(); o.material?.dispose(); }
    if (features) try { this.features(land, features, S); } catch (e) { console.info('map features not drawn:', e.message); }
    const pos = [], lanes = [], y = 0.3, w = 0.035 * S, dash = 0.3 * S, gap = 0.34 * S;   // thin: a hint of a route, not a road
    const high = (x, z) => Math.max(0.12, land.groundAt(x, z).y) + 0.09;
    /** a mark on the land itself, a step inland of where the lane comes ashore: to this one it goes */
    const pier = (p, ux, uz) => { const r = 0.13 * S, x = p.x + ux * 0.3 * S, z = p.z + uz * 0.3 * S; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, b = a + Math.PI / 6, q = [x + Math.cos(b) * r, 0, z + Math.sin(b) * r], o = [x + Math.cos(a) * r, 0, z + Math.sin(a) * r], h = high(x, z); pos.push(x, h, z, q[0], Math.max(h, high(q[0], q[2])), q[2], o[0], Math.max(h, high(o[0], o[2])), o[2]); } };
    const lane = (a, b, open = false) => {                  // open: it leaves the map, there is no shore at its end
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz); if (len < 0.05) return;
      const ux = dx / len, uz = dz / len, nx = -uz * w, nz = ux * w; pier(a, -ux, -uz); if (!open) pier(b, ux, uz);
      // whole dashes from shore to shore, shorter ones over a narrow strait: two at least
      const n = Math.max(2, Math.round((len + gap) / (dash + gap))), step = len / (n - gap / (dash + gap)), long = step * dash / (dash + gap); let s0 = null, s1 = null, run = null;          // s0 .. s1: the longest stretch of open water, the ship keeps to it
      for (let i = 0; i < n; i++) {
        const s = i * step, mx = a.x + ux * (s + long / 2), mz = a.z + uz * (s + long / 2);
        if (n > 2 && land.groundAt(mx, mz).tid !== null) { run = null; continue; }       // the lane is drawn on the sea only
        if (run === null) run = s; if (s0 === null || s + long - run > s1 - s0) { s0 = run; s1 = s + long; }
        const x0 = a.x + ux * s, z0 = a.z + uz * s, x1 = x0 + ux * long, z1 = z0 + uz * long;
        pos.push(x0 - nx, y, z0 - nz, x0 + nx, y, z0 + nz, x1 + nx, y, z1 + nz, x0 - nx, y, z0 - nz, x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz);
      }
      if (s0 !== null && s1 - s0 > 1.2 * S) lanes.push({ ax: a.x + ux * s0, az: a.z + uz * s0, bx: a.x + ux * s1, bz: a.z + uz * s1, len: s1 - s0, off: hash2(lanes.length, 7) * 2 });
    };
    // over land: a little wider and on the ground, so that it is seen on sand and between hills
    const trails = [], trail = (a, b) => {
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, nx = -uz * w * 1.7, nz = ux * w * 1.7;
      for (let s = 0; s + dash <= len; s += dash + gap) for (let k = 0; k < 2; k++) {
        const x0 = a.x + ux * (s + k * dash / 2), z0 = a.z + uz * (s + k * dash / 2), x1 = x0 + ux * dash / 2, z1 = z0 + uz * dash / 2;
        const p = [x0 - nx, high(x0 - nx, z0 - nz), z0 - nz], q = [x0 + nx, high(x0 + nx, z0 + nz), z0 + nz], r = [x1 + nx, high(x1 + nx, z1 + nz), z1 + nz], t = [x1 - nx, high(x1 - nx, z1 - nz), z1 - nz];
        pos.push(...p, ...q, ...r, ...p, ...r, ...t);
      }
      trails.push({ ax: a.x, az: a.z, ux, uz, len, off: hash2(trails.length, 3) * 2 });
    };
    // one way only, a shot or a leap: arrowheads in a high arc from here to there, over whatever wall lies between
    const shot = (a, b) => {
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, n = Math.max(3, Math.round(len / (0.62 * S))), r = 0.2 * S, g0 = high(a.x, a.z), g1 = high(b.x, b.z);
      const at = (s, off) => [a.x + ux * s - uz * off, g0 + (g1 - g0) * s / len + 0.5 * S + Math.sin(Math.PI * Math.min(1, Math.max(0, s / len))) * 0.24 * len, a.z + uz * s + ux * off];
      for (let i = 0; i < n; i++) { const s = (i + 0.5) / n * len, k = i === n - 1 ? 1.7 : 1, tip = at(s + r * k, 0), mid = at(s + r * 0.2 * k, 0); for (const side of [-1, 1]) pos.push(...tip, ...at(s - r * 0.7 * k, side * r * k), ...mid); }
    };
    if (terr) { const shores = new Map(); for (const l of links) if (!l.land) harbour(land, terr, l, this.W, shores); }
    for (const l of links) {
      if (l.one) { shot(l.from, l.to); continue; }
      if (l.land) { trail(l.from, l.to); continue; }
      if (!l.wrap) { lane(l.from, l.to); continue; }
      const [left, right] = l.from.x <= l.to.x ? [l.from, l.to] : [l.to, l.from], zm = (left.z + right.z) / 2;
      lane(left, { x: -14, z: (left.z + zm) / 2 }, true); lane(right, { x: this.W + 14, z: (right.z + zm) / 2 }, true);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const dashes = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#f6ecc8', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    dashes.renderOrder = 3; dashes.frustumCulled = false;
    dashes.userData.moves = true; this.board.add(dashes); this.dashes = dashes;      // moves: not itself, but it lies on the sea, which does
    this.lanes = lanes;
    const ship = merge([
      part(new THREE.BoxGeometry(0.22, 0.12, 0.6), '#8a5c36', [0, 0.06, 0], [0, 0, 0], [1, 1, 1], false, TILE.planks),
      part(new THREE.ConeGeometry(0.11, 0.26, 4), '#8a5c36', [0, 0.06, 0.42], [Math.PI / 2, Math.PI / 4, 0], [1, 1, 1], false, TILE.planks),
      part(new THREE.BoxGeometry(0.16, 0.08, 0.2), '#a87a4a', [0, 0.16, -0.2], [0, 0, 0], [1, 1, 1], false, TILE.planks),
      part(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 5), '#5a4028', [0, 0.4, 0.03], [0, 0, 0], [1, 1, 1], false, TILE.planks),
      part(new THREE.BoxGeometry(0.36, 0.3, 0.02), '#fbf5e6', [0, 0.47, 0.06], [0, 0, 0], [1, 1, 1], false, TILE.cloth),
    ]);
    this.ships = new THREE.InstancedMesh(ship, modelMaterial(), Math.max(1, lanes.length));
    this.ships.count = lanes.length; this.ships.frustumCulled = false; this.ships.renderOrder = 2; this.ships.visible = this.level > 0; this.ships.userData.moves = true;
    this.board.add(this.ships); this.epoch = null;
    this._caravans(land, trails);
  }
  _caravans(land, trails) {
    this.land = land; this.trails = trails; this.camels = null;
    if (!trails.length) return;
    const fur = '#b98a52', box = (s, c, p, r = [0, 0, 0], tile = TILE.skin) => part(new THREE.BoxGeometry(...s), c, p, r, [1, 1, 1], false, tile);
    const camel = merge([box([0.2, 0.2, 0.52], fur, [0, 0.52, 0]), part(new THREE.ConeGeometry(0.12, 0.2, 5), fur, [0, 0.7, -0.02], [0, 0, 0], [1, 1, 1], false, TILE.skin),
      box([0.09, 0.36, 0.1], fur, [0, 0.68, 0.33], [0.45, 0, 0]), box([0.1, 0.1, 0.22], fur, [0, 0.86, 0.46]), ...[-0.07, 0.07].flatMap(x => [-0.2, 0.2].map(z => box([0.05, 0.44, 0.05], '#96683a', [x, 0.22, z]))),
      ...[-0.17, 0.17].map(x => box([0.13, 0.2, 0.28], '#8e2f26', [x, 0.56, -0.02], [0, 0, 0], TILE.cloth))]);
    this.camels = new THREE.InstancedMesh(camel, modelMaterial(), trails.length * 3);
    this.camels.frustumCulled = false; this.camels.renderOrder = 2; this.camels.visible = this.level > 0; this.camels.userData.moves = true; this.board.add(this.camels);
  }
  /** three in a row, to and fro */
  _walk(t) {
    const { S } = this;
    this.trails.forEach((l, i) => {
      const ph = (t * 0.45 * S / l.len + l.off) % 2, back = ph > 1, yaw = Math.atan2(l.ux, l.uz) + (back ? Math.PI : 0); this._q.setFromAxisAngle(this._up, yaw);
      for (let k = 0; k < 3; k++) {
        const s = Math.min(l.len, Math.max(0, (back ? 2 - ph : ph) * l.len + (k - 1) * 0.62 * S)), x = l.ax + l.ux * s, z = l.az + l.uz * s;
        this.camels.setMatrixAt(i * 3 + k, this._m.compose(this._p.set(x, Math.max(0.1, this.land.groundAt(x, z).y) + 0.025 * S * Math.abs(Math.sin(t * 4 + k)), z), this._q, this._s.setScalar(0.85 * S)));
      }
    });
    this.camels.instanceMatrix.needsUpdate = true;
  }
  /** the traffic of the map's epoch, as soon as the game says which map it is */
  _dress(id) {
    if (!id || id === this.epoch) return;
    this.epoch = id;
    const epoch = epochOf(id), trader = parts(epoch, 'trader'), world = !!trader;      // the epochs with engines: no birds, no sails
    if (trader) { const old = this.ships.geometry; this.ships.geometry = merge(trader); old.dispose(); }
    else if (!this.birds) { const old = this.planeMesh.geometry; this.planeMesh.geometry = merge(parts(id, 'bomber')); old.dispose(); }
    this.birds = !world;
  }

  /** what a map brings along, in world coordinates (a point is {x, z}; view.js converts other forms):
   *  rivers: [{points: [p, …]}] narrow bands on the land;
   *  cities: [{name, x, z}] a small walled town with its name over it;
   *  scenery: what stands on a fictional map (gfx/scenery.js) */
  features(land, f, S) {
    for (const m of f.scenery ? scenery(f.scenery, land.groundAt) : []) this.board.add(m);
    const pos = [];
    for (const r of f.rivers || []) {
      const pts = (r.points || r).filter(Boolean), w = 0.045 * S * (r.width || 1);
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(len / 0.5));
        if (len < 1e-6) continue;
        const nx = -dz / len * w, nz = dx / len * w;
        for (let k = 0; k < steps; k++) {            // short pieces, each lying on the ground
          const x0 = a.x + dx * k / steps, z0 = a.z + dz * k / steps, x1 = a.x + dx * (k + 1) / steps, z1 = a.z + dz * (k + 1) / steps;
          const g0 = land.groundAt(x0, z0), g1 = land.groundAt(x1, z1);
          if (g0.tid === null && g1.tid === null) continue;
          const y0 = Math.max(0.12, g0.y) + 0.07, y1 = Math.max(0.12, g1.y) + 0.07;
          pos.push(x0 - nx, y0, z0 - nz, x0 + nx, y0, z0 + nz, x1 + nx, y1, z1 + nz, x0 - nx, y0, z0 - nz, x1 + nx, y1, z1 + nz, x1 - nx, y1, z1 - nz);
        }
      }
    }
    if (pos.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#35707c', side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      m.frustumCulled = false; m.userData.moves = true; this.board.add(m);      // moves: not itself, but it lies above the ground, and over whoever walks there (gfx/still.js)
    }
    // a town on the coast may lie a little off the board's shore: it moves to the next dry place
    const ashore = c => {
      for (let r = 0; r < 2.5; r += 0.25) for (let k = 0; k < 12; k++) { const x = c.x + Math.cos(k * 0.524) * r, z = c.z + Math.sin(k * 0.524) * r; if (land.groundAt(x, z).tid !== null && land.groundAt(x, z).y > 0.05) return { ...c, x, z }; }
      return c;
    };
    const cities = (f.cities || []).filter(c => c && c.x !== undefined).map(ashore);
    if (cities.length) {
      const geo = merge([
        part(new THREE.BoxGeometry(0.6, 0.16, 0.6), '#d9d2c2', [0, 0.08, 0], [0, 0, 0], [1, 1, 1], false, TILE.masonry),
        part(new THREE.BoxGeometry(0.22, 0.3, 0.22), '#e6dcc4', [-0.1, 0.25, 0.08], [0, 0, 0], [1, 1, 1], false, TILE.masonry),
        part(new THREE.ConeGeometry(0.2, 0.18, 4), '#b5553a', [-0.1, 0.49, 0.08], [0, Math.PI / 4, 0], [1, 1, 1], false, TILE.roof),
        part(new THREE.BoxGeometry(0.18, 0.2, 0.2), '#e6dcc4', [0.15, 0.2, -0.1], [0, 0, 0], [1, 1, 1], false, TILE.masonry),
        part(new THREE.ConeGeometry(0.17, 0.14, 4), '#b5553a', [0.15, 0.37, -0.1], [0, Math.PI / 4, 0], [1, 1, 1], false, TILE.roof),
      ]);
      const im = new THREE.InstancedMesh(geo, modelMaterial(), cities.length);
      cities.forEach((c, i) => {
        const y = land.groundAt(c.x, c.z).y;
        im.setMatrixAt(i, this._m.compose(this._p.set(c.x, y, c.z), this._q.identity(), this._s.setScalar(0.9 * S)));
        if (!c.name || typeof document === 'undefined') return;
        const cv = document.createElement('canvas'); cv.width = 768; cv.height = 144;
        const x = cv.getContext('2d'); x.scale(3, 3); x.font = 'italic 700 26px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = 'rgba(20,14,6,.85)'; x.strokeText(c.name, 128, 25); x.fillStyle = '#f6ecc8'; x.fillText(c.name, 128, 25);
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
        sp.scale.set(3.2 * S, 0.6 * S, 1); sp.position.set(c.x, y + 0.75 * S, c.z); sp.renderOrder = 9; sp.layers.set(1);      // the names belong to the map, not to the close view
        this.board.add(sp); this.names.push(sp);
      });
      im.frustumCulled = false; im.renderOrder = 2; this.board.add(im);
    }
  }

  tick(dt, t) {
    const { _m, _q, _p, _s, _up, S } = this, game = typeof window !== 'undefined' ? window.bollwerk : null, landings = game?.battles?.battles.filter(b => b.sea) || [];
    if (this.ships) this._dress(game?.state?.mapId);
    if (this.level > 0 && this.ships) {
      this.lanes.forEach((l, i) => {
        const ph = (t * 1.1 / l.len + l.off) % 2, back = ph > 1, u = 0.04 + 0.92 * (back ? 2 - ph : ph);
        const yaw = Math.atan2(l.bx - l.ax, l.bz - l.az) + (back ? Math.PI : 0);
        _q.setFromAxisAngle(_up, yaw);
        const x = l.ax + (l.bx - l.ax) * u, z = l.az + (l.bz - l.az) * u, busy = landings.some(b => Math.hypot(x - b.mx, z - b.mz) < 9 * S);
        l.k = Math.max(0, Math.min(1, (l.k ?? 1) + (busy ? -4 : 1.5) * dt));
        this.ships.setMatrixAt(i, _m.compose(_p.set(x, (this.epoch === 'welt' ? 0.06 : 0.3) + 0.05 * Math.sin(t * 1.7 + i), z), _q, _s.setScalar(1.1 * S * l.k)));
      });
      this.ships.instanceMatrix.needsUpdate = true;
    }
    if (this.level > 0 && this.camels) this._walk(t);
    if (this.level < 2) return;
    const a = this.cloudPts.geometry.attributes, pos = a.position.array, col = a.pcolor.array, size = a.psize.array, H = 7 * S;
    this.clouds.forEach((c, i) => {
      c.x += c.v * dt;
      if (c.x > this.W + 30) c.x = -30;
      for (let j = 0; j < PUFFS; j++) {
        const k = i * PUFFS + j, ox = (hash2(k, 11) - 0.5) * 5 * S * c.r, oz = (hash2(k, 12) - 0.5) * 2.4 * S * c.r;
        pos[k * 3] = c.x + ox; pos[k * 3 + 1] = H + hash2(k, 13) * 0.8 * S; pos[k * 3 + 2] = c.z + oz;
        size[k] = (3.6 + 2.2 * hash2(k, 14)) * S * c.r; col[k * 4 + 3] = 0.42;
      }
      // the sun stands in the west: the shadow falls a little east and south of the cloud
      this.shadows.setMatrixAt(i, _m.compose(_p.set(c.x + 0.45 * H, 0.4, c.z - 0.3 * H), _q.identity(), _s.set(3.6 * S * c.r, 1, 2.1 * S * c.r)));
    });
    a.position.needsUpdate = a.psize.needsUpdate = a.pcolor.needsUpdate = true;
    this.shadows.instanceMatrix.needsUpdate = true;
    this.planes.forEach((p, i) => {
      const v = this.birds ? 3 : 7; p.x += p.dir * v * dt; p.z += p.slope * v * dt * p.dir;
      if (p.x > this.W + 40) { p.x = -40; p.z = (0.15 + 0.7 * Math.random()) * this.D; } else if (p.x < -40) { p.x = this.W + 40; p.z = (0.15 + 0.7 * Math.random()) * this.D; }
      const y = (this.birds ? 4 : 5.5) * S;
      this.planeMesh.setMatrixAt(i, _m.compose(_p.set(p.x, y, p.z), _q.setFromAxisAngle(_up, Math.atan2(p.dir, p.slope * p.dir)), _s.setScalar((this.birds ? 0.7 : 1.5) * S)));
      if (this.birds) return;
      p.trail += dt;
      if (p.trail > 0.12) { p.trail = 0; this.fx.spawn(p.x - p.dir * 0.8 * S, y, p.z, 0, 0, 0, 2.6, 0.5 * S, 1.5 * S, [1, 1, 1], [1, 1, 1], 0.4, 0, 0, 0, SPR.dust); }
    });
    this.planeMesh.instanceMatrix.needsUpdate = true;
  }
}
