// The game's board as the films' stage: the same land, sea, light, figures and battles (gfx/), without the rules, without
// a room, for any of the four maps. stage.js loads it when a film is opened and tells it what happens; it knows nothing
// of scenes and sentences.
//
//   maps/<id>.js ─▶ gfx/terrain.js: the land (direction.json `lands`: who held which hexes in 1914)
//   paint(keys, side)   lands change hands: their colour, a glow, the garrison at the fort
//   march({pts, …})     a column with its flag along a line, or ships; a ribbon in its colour stays behind it
//   front({line, …})    two lines of men facing each other; given anew, the line wanders
//   fight({at, from})   one battle of gfx/battle.js: on land, or across the water onto the beach
//   draw(dt, t, view)   one picture. Nothing here has a sound: the narrator speaks
//
// A second picture beside the running game must not cost it its pace: LEVELS is a ladder like the game's (gfx/pace.js),
// the small film starts low on it. close() gives everything back, the graphics context too.
//
// === lands === figures === lines on the ground === ways of battles === board === light and camera === marches and fronts === battles === close ===
import * as THREE from '../vendor/three.module.min.js';
import { clamp, merge, part, shadowMesh, smooth, TILE } from '../gfx/geo.js?v=15';
import { buildTerrain } from '../gfx/terrain.js?v=26';
import { makeWater } from '../gfx/water.js?v=19';
import { daylight } from '../gfx/daylight.js?v=14';
import { FX } from '../gfx/fx.js?v=15';
import { wake } from '../gfx/warfx.js?v=2';
import { Ambient } from '../gfx/ambient.js?v=18';
import { Army, figureMaterial, figureMesh } from '../gfx/units.js?v=17';
import { epochOf, inherit } from '../gfx/arsenal.js?v=2';
import { Battles } from '../gfx/battle.js?v=19';
import { Routes, track } from '../gfx/route.js?v=2';
import { Pace } from '../gfx/pace.js?v=1';
import { quiet, warm } from '../gfx/warm.js';
import { cellPos, lonLatPos } from '../maps/index.js?v=10';

const SQ3 = Math.sqrt(3), FOV = 38, mix = (a, b, u) => a + (b - a) * u, ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const GREY = '#8a8478', GOLD = '#e3c067';
// px: pixels per CSS pixel · shadow: the sun's shadow map (0: soft blobs) · water, fx: as in the game · plants 0..2 · gap: ms between two pictures
const LEVELS = [
  { px: 1.5, shadow: 2048, water: 2, fx: 2, plants: 2, gap: 0 }, { px: 1.15, shadow: 1024, water: 2, fx: 2, plants: 2, gap: 0 },
  { px: 1, shadow: 0, water: 1, fx: 2, plants: 1, gap: 30 }, { px: 0.8, shadow: 0, water: 1, fx: 1, plants: 1, gap: 30 },
  { px: 0.65, shadow: 0, water: 0, fx: 1, plants: 0, gap: 38 }, { px: 0.5, shadow: 0, water: 0, fx: 1, plants: 0, gap: 64 },
];

// === lands ===
/** lon/lat ─▶ {x, z}; the world's map begins at 169° west */
const onMap = (map, [lon, lat]) => lonLatPos(map, map.id === 'welt' && lon < map.lon0 ? lon + 360 : lon, lat);
/** the territories of the film: the game's own; with `lands` a holder's name stands for all he holds: {key: [the territories'
 *  ids, …]}, or {key: [c, r, …]}, which divides them along the borders of the time. What lies beyond the theatre is land too.
 *  ─▶ [{id, key, terr: the game's territory it lies in, cells, x, z}] */
function landsOf(map, lands) {
  const keyOf = new Map(), out = [];
  for (const [key, list] of Object.entries(lands || {})) if (typeof list[0] === 'string') for (const id of list) { const flat = map.terr.find(t => t.key === id).cells; for (let i = 0; i < flat.length; i += 2) keyOf.set(flat[i] + ',' + flat[i + 1], key); }
  for (const [key, flat] of Object.entries(lands || {})) if (typeof flat[0] === 'number') for (let i = 0; i < flat.length; i += 2) keyOf.set(flat[i] + ',' + flat[i + 1], key);
  const pairs = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]);
  const add = (key, cells, terr = -1) => {
    const at = cells.map(([c, r]) => cellPos(c, r)), mx = at.reduce((s, p) => s + p.x, 0) / at.length, mz = at.reduce((s, p) => s + p.z, 0) / at.length;
    const mid = at.reduce((b, p) => (Math.hypot(p.x - mx, p.z - mz) < Math.hypot(b.x - mx, b.z - mz) ? p : b));
    out.push({ id: out.length, key, terr, cells, x: mid.x, z: mid.z });
  };
  map.terr.forEach((t, i) => {
    if (!lands) return add(String(i), pairs(t.cells), i);
    const by = new Map();
    for (const c of pairs(t.cells)) { const k = keyOf.get(c.join()) || ''; if (!by.has(k)) by.set(k, []); by.get(k).push(c); }
    for (const [k, cells] of by) {
      const near = cells.length < 4 && out.find(o => o.key === k && o.cells.some(([c, r]) => cells.some(([d, s]) => Math.abs(c - d) < 2 && Math.abs(r - s) < 2)));
      if (near) near.cells.push(...cells); else add(k, cells, i);             // a splinter belongs to its neighbour of the same holder
    }
  });
  return out;
}

// === figures ===
/** figures that are set anew for every picture: begin(), put() each, end() */
class Crowd {
  constructor(scene, epoch, S) {
    this.S = S; this.epoch = epoch; this.mat = figureMaterial(); this.sets = {};
    this.group = new THREE.Group(); this.fine = new THREE.Group(); this.plain = new THREE.Group(); this.group.add(this.fine, this.plain);
    this.blobs = shadowMesh(500); this.group.add(this.blobs); scene.add(this.group);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  set(kind) {
    if (this.sets[kind] !== undefined) return this.sets[kind];
    const cap = kind === 'soldier' || kind === 'soldier2' ? 260 : /^emu/.test(kind) ? 120 : 40;
    const make = (group, lod) => {
      if (kind !== 'flag') return figureMesh(group, this.mat, this.epoch, kind, lod, cap);
      const cloth = part(new THREE.BoxGeometry(0.03, 0.46, 0.72), '#ffffff', [0, 1.72, -0.38], [0, 0, 0], [1, 1, 1], true, TILE.cloth), pole = part(new THREE.CylinderGeometry(0.025, 0.03, 2, 5), '#6a4a2c', [0, 1, 0], [0, 0, 0], [1, 1, 1], false, TILE.planks);
      const n = cloth.g.index ? cloth.g.index.count : cloth.g.attributes.position.count, g = merge([cloth, pole]), f = new Float32Array(g.attributes.position.count); f.fill(1, 0, n); g.setAttribute('aTeam', new THREE.BufferAttribute(f, 1));
      const im = new THREE.InstancedMesh(g, this.mat, cap); im.setColorAt(0, new THREE.Color(1, 1, 1)); im.frustumCulled = false; im.castShadow = true; im.renderOrder = 2; group.add(im); return im;
    };
    const fine = make(this.fine, 0); if (!fine) return (this.sets[kind] = null);
    const plain = make(this.plain, 1); plain.instanceMatrix = fine.instanceMatrix; plain.instanceColor = fine.instanceColor;
    return (this.sets[kind] = { fine, plain, cap, n: 0 });
  }
  begin() { for (const s of Object.values(this.sets)) if (s) s.n = 0; this.nb = 0; }
  put(kind, x, y, z, yaw, size, color, pitch = 0, roll = 0) {
    const s = this.set(kind); if (!s || s.n >= s.cap || size < 0.02) return;
    const k = this.S * size;
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(pitch, yaw, roll)), this.s.setScalar(k)); s.fine.setMatrixAt(s.n, this.m); s.fine.setColorAt(s.n++, color);
    if (kind === 'flag' || kind === 'boat' || kind === 'warship' || kind === 'sub' || this.nb >= 500) return;
    const w = kind === 'soldier' || kind === 'soldier2' ? 0.28 : 0.6; this.blobs.setMatrixAt(this.nb++, this.m.compose(this.p.set(x + 0.1 * k, y + 0.07, z + 0.07 * k), this.q.setFromEuler(this.e.set(0, yaw, 0)), this.s.set(w * k, 1, w * k)));
  }
  end(near) {
    this.fine.visible = near; this.plain.visible = !near;
    for (const s of Object.values(this.sets)) if (s) { for (const m of [s.fine, s.plain]) { m.count = s.n; m.visible = s.n > 0; } s.fine.instanceMatrix.needsUpdate = s.fine.instanceColor.needsUpdate = true; }
    this.blobs.count = this.nb; this.blobs.instanceMatrix.needsUpdate = true;
  }
}

// === lines on the ground ===
/** a ribbon over land and sea: shown up to `head` (world units), `dash` > 0: dotted. Its width is a uniform: from far away
 *  the same arrow may be broader. `tip`: an arrowhead goes with it */
function ribbon(scene, color, wide, dash, { cap = 420, tip = false} = {}) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(cap * 6), nrm = new Float32Array(cap * 4), run = new Float32Array(cap * 4), idx = [], group = new THREE.Group();
  for (let i = 0; i + 1 < cap; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('nrm', new THREE.BufferAttribute(nrm, 2)); g.setAttribute('run', new THREE.BufferAttribute(run, 2)); g.setIndex(idx);
  const uniforms = { uColor: { value: new THREE.Color(color) }, uHead: { value: 0 }, uDash: { value: dash }, uA: { value: 0 }, uWide: { value: wide } };
  const look = { uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }, out = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...look,
    vertexShader: `attribute vec2 nrm, run; uniform float uWide; varying vec2 vRun;
      void main() { vRun = run; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(nrm.x, 0.0, nrm.y) * uWide, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uHead, uDash, uA; varying vec2 vRun;
      void main() {
        if (vRun.x > uHead) discard;
        float side = abs(vRun.y), a = uA;
        if (uDash > 0.0) a *= 1.0 - smoothstep(0.50, 0.60, abs(fract(vRun.x / uDash) - 0.5) * 2.0);
        vec3 c = mix(uColor, uColor * 0.25, smoothstep(0.55, 0.8, side));
        a *= 1.0 - smoothstep(0.9, 1.0, side);
        gl_FragColor = vec4(c, a);` + out }));
  group.add(m);
  let head = null;
  if (tip) {                                                       // z: ahead; the rim is darker, as the ribbon's
    const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 3.4, -2.5, 0, -1.2, 0, 0, -0.3, 0, 0, 3.4, 0, 0, -0.3, 2.5, 0, -1.2, 0, 0, 2.2, -1.6, 0, -0.5, 0, 0, 0.1, 0, 0, 2.2, 0, 0, 0.1, 1.6, 0, -0.5], 3));
    t.setAttribute('tone', new THREE.Float32BufferAttribute([...Array(6).fill(0.22), ...Array(6).fill(1)], 1));
    head = new THREE.Mesh(t, new THREE.ShaderMaterial({ ...look, depthTest: false, vertexShader: 'attribute float tone; varying float vTone; void main() { vTone = tone; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uColor; uniform float uA; varying float vTone; void main() { gl_FragColor = vec4(uColor * vTone, uA);' + out }));
    head.frustumCulled = false; head.renderOrder = 4; group.add(head);
  }
  m.frustumCulled = false; m.renderOrder = 3; scene.add(group);
  /** lay it along points {x, z}, on what `height` says */
  const lay = (pts, height) => {
    let s = 0; const n = Math.min(cap, pts.length);
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, w = wide * 1.3, y = Math.max(height(p.x, p.z), height(p.x + nx * w, p.z + nz * w), height(p.x - nx * w, p.z - nz * w)) + 0.16;
      if (i) s += Math.hypot(p.x - a.x, p.z - a.z);
      for (const k of [0, 1]) { const d = k ? -1 : 1; pos.set([p.x, y, p.z], (2 * i + k) * 3); nrm.set([nx * d, nz * d], (2 * i + k) * 2); run.set([s, d], (2 * i + k) * 2); }
    }
    g.setDrawRange(0, Math.max(0, (n - 1) * 6)); g.attributes.position.needsUpdate = g.attributes.nrm.needsUpdate = g.attributes.run.needsUpdate = true; return s;
  };
  return { m, head, uniforms, lay, drop() { scene.remove(group); for (const o of group.children) { o.geometry.dispose(); o.material.dispose(); } } };
}
/** a smooth line through points {x, z}, a point every `step` */
function smoothLine(p, step = 0.3) {
  const out = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(1, Math.round(Math.hypot(c.x - b.x, c.z - b.z) / step));
    for (let k = 0; k < n; k++) { const u = k / n, v = u * u, w = v * u, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * v + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * w); out.push({ x: f('x'), z: f('z') }); }
  }
  out.push(p[p.length - 1]); return out;
}

// === ways of battles ===
/** gfx/battle.js asks for the way between two territories; a film's battle is at a place, so its two sides stand anywhere */
class Ways extends Routes {
  constructor(land, terr, features) { super(land, { terr, map: { links: [], features } }); this.any = terr; }
  /** the nearest point that is wet (or dry), by at least `min` */
  snap(p, wet, min = 0.35, far = 9) {
    const ok = (x, z) => (wet ? this.sea(x, z) > min : this.dry(x, z) && this.sea(x, z) < -min);
    if (ok(p.x, p.z)) return p;
    for (let r = 0.3; r < far; r += 0.3) for (let k = 0, n = 10 + Math.round(r * 6); k < n; k++) { const x = p.x + Math.cos(k / n * 6.283) * r, z = p.z + Math.sin(k / n * 6.283) * r; if (ok(x, z)) return { x, z }; }
    return null;
  }
  _find(a, d, A, D) {
    const S = this.land.S, way = D.wet ? this.water(A, D) : null;
    if (way) return way;
    const ground = (x, z) => { const s = -this.sea(x, z); return this.land.tidAt(x, z) === null || s < 0.1 ? 0 : 1 + 1.6 * Math.max(0, 1 - s / (0.9 * S)) + 0.5 * Math.max(0, this.land.groundAt(x, z).y - 1); };
    let p = this._search([{ x: A.x, z: A.z, c: 0 }], ground, (x, z) => (Math.hypot(x - D.x, z - D.z) < 0.6 ? 0 : undefined), this._box([A, D], 5));
    if (p && p.length > 3) { this._smooth(p, (x, z) => this.dry(x, z) && this.sea(x, z) < -0.15); p[0] = { x: A.x, z: A.z }; p[p.length - 1] = { x: D.x, z: D.z }; }
    else p = Array.from({ length: 9 }, (_, i) => ({ x: mix(A.x, D.x, i / 8), z: mix(A.z, D.z, i / 8) }));
    const i = clamp(Math.round(p.length * 0.5), 1, p.length - 2);
    return { sea: false, a: p.slice(0, i + 1), b: p.slice(i) };
  }
  /** over the water from near A to the beach before D */
  water(A, D) {
    const at = this.snap(A, true, 0.6, 20); if (!at) return null;
    const cost = (x, z) => { const s = this.sea(x, z); return s < 0.3 ? 0 : 1 + 2.2 * Math.max(0, 1 - s / (1.5 * this.land.S)); };
    const beach = (x, z) => { const s = this.sea(x, z), d = Math.hypot(x - D.x, z - D.z); return s < 1.05 && d < 7 ? 3 * d : undefined; };
    const box = this._box([at, D], 12); box.x0 = Math.ceil(box.x0 * 2) / 2; box.z0 = Math.ceil(box.z0 * 2) / 2;
    let path = this._search([{ ...at, c: 0 }], cost, beach, box); if (!path || path.length < 4) return null;
    path = this._head(this._smooth(path, (x, z) => this.sea(x, z) > 0.3, 20));
    const b = this._shore(this.land.tidAt(D.x, D.z), D, path[path.length - 1]); if (!b) return null;
    return { sea: true, wrap: false, path, out: null, a: [A, A], b: b.reverse(), narrow: 1 };
  }
}

// === board ===
export class Board {
  /** @param o.beside  a board that is open already: the new one draws with its graphics context, one of the two at a time */
  static async open(canvas, o) { const b = new Board(canvas, o); try { await b.build(); } catch (e) { b.close(); throw e; } return b; }
  /** @param small  the film in the corner: cheaper from the start, capped at 30 pictures
   *  @param booth  the running game draws the film's pictures with its own graphics context (view.js); else the film has one of its own */
  constructor(canvas, { map, direction, calm = false, small = false, base = '', version = '', beside = null, booth = null }) {
    Object.assign(this, { canvas, map, direction, calm, small, base, version, beside, booth });
    this.renderer = booth?.renderer || beside?.renderer || new THREE.WebGLRenderer({ canvas, antialias: true }); if (booth) this.pen = canvas.getContext('2d', { alpha: false });
    const gl = this.gl = this.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    this.soft = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
    const r = this.renderer; if (!booth) r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.06; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; quiet(r);
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(); this.scene.fog = new THREE.Fog('#7d9fc2', 100, 400);
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 2400); this.camera.layers.enable(1);
    this.W = SQ3 * map.cols; this.D = 1.5 * map.rows;
    this.sides = new Map([['neutral', new THREE.Color(GREY)], ['gold', new THREE.Color(GOLD)]]);
    for (const [k, c] of Object.entries(direction.sides || {})) this.sides.set(k, new THREE.Color(c));
    for (const s of map.sides) this.sides.set(s.id, new THREE.Color(s.neutral ? GREY : s.color));
    this.marches = []; this.fronts = []; this.duels = []; this.time = 0; this.own = {}; this.tint = 0.1;
  }
  async build() {
    if (this.small) await new Promise(r => (self.requestIdleCallback || setTimeout)(r, { timeout: 3000 }));      // the game behind has just begun: after it
    const { scene, map, W, D } = this, lands = this.terr = landsOf(map, this.direction.lands), feats = map.features || {};
    const G = { SQ3, MAP: map.id, MAP_DATA: map, COLS: map.cols, ROWS: map.rows, cellPos, cellLatLon: (c, r) => { const lon = map.lon0 + (c + 0.5 * (r & 1) + 0.5) * map.lonStep; return { lat: map.latTop - (r + 0.5) * map.latStep, lon: lon > 180 ? lon - 360 : lon }; } };
    const line = (l) => ({ ...l, points: l.points.map(([x, z]) => ({ x, z })) });
    const towns = new Map((feats.cities || []).map(c => [c.x.toFixed(0) + c.z.toFixed(0), { x: c.x, z: c.z }]));
    for (const z of this.direction.scenes) for (const [, kind, , at] of z.places || []) if (kind === 'city') { const p = this.at(at); towns.set(p.x.toFixed(0) + p.z.toFixed(0), p); }
    this.features = { rivers: (feats.rivers || []).map(line), mountains: (feats.mountains || []).map(line), cities: [...towns.values()], scenery: feats.scenery };
    const land = this.land = await buildTerrain(G, { terr: lands }, this.features);
    const S = this.S = this.direction.size || 1; land.S = S;                 // the film's figures: smaller than the game's, the places lie close together
    this.ways = new Ways(land, lands, { mountains: [] });
    for (const c of this.features.cities) Object.assign(c, this.ways.snap(c, false, 0.2) || c);
    { this.water = makeWater(W, D, map.theme?.sky?.[0] || '#7d9fc2', map.theme); this.water.setField(land.field); scene.add(this.water.bed, this.water.mesh, land.group); }
    this.fx = new FX(scene); this.fx.setLand(land.groundAt, S, map.theme?.sea); this.fx.cue = () => {}; this.scale = { value: 600 }; this.fx.points.material.uniforms.uScale = this.scale;
    const air = this.ambient = new Ambient(scene, W, D, this.fx, map.theme); air.cloudPts.material.uniforms.uScale = this.scale; air.planes.length = 0; air.planeMesh.visible = false;
    air.setBoard(land, [], S * 0.75, { ...this.features, mountains: [] }); air.dashes.visible = false; air.epoch = 'film'; air._dress = () => {};
    this.clearings();
    // the garrisons: the game's forts and figures wherever a side of the story holds a land
    const spots = this.spots = lands.map(t => land.spots(t));
    this.army = new Army(lands.length, spots, S); scene.add(this.army.group); this.epoch = epochOf(map.id); this.army._equip(this.epoch);
    this.battles = new Battles(scene, this.fx); this.battles._cue = () => {}; this.battles._flag = (bt) => this.fx.addRing(bt.D.x, bt.D.y + 0.3, bt.D.z, 0.4 * S, 3 * S, 1, bt.colorA);      // no fountain over a taken town
    this.ring = { spots: [], epoch: this.epoch, state: null, face() {}, orbitOf: () => null, herd: c => this.army.herd(c) };
    scene.onBeforeRender = (_r, _s, camera) => this.battles._lod(this.small ? null : camera); this.battles.setBoard(land, this.ring, S); this.battles.routes = this.ways;
    this.crowd = new Crowd(scene, this.epoch, S);
    this.hue = lands.map(() => ({ now: new THREE.Color(GREY), from: new THREE.Color(GREY), to: new THREE.Color(GREY), t: 1, glow: 0 }));
    this.lights(); this.hold({}, true);
    this.level = -1; this.setLevel(this.soft ? LEVELS.length - 1 : this.small ? 2 : 0);
    this.pace = new Pace({ levels: LEVELS.length, level: this.level, onLevel: (i) => { this.next = i; }, mayRise: () => !this.battles.busy });
    this.battles.warm(); await this.warm(4000);
  }
  /** the shaders are made beside the running page, not in the first picture */
  warm(ms = 700) { return warm(this.renderer, this.scene, this.camera, ms); }
  /** the plants in the size of the film's figures, and none where a town stands or a battle is fought */
  clearings() {
    const at = [...this.features.cities, ...this.direction.scenes.flatMap(z => (z.battles || []).map(b => this.at(b[1].at)))], r = 2.6 * this.S, m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), k = clamp(this.S * 1.1, 0.5, 1);
    for (const im of this.land.group.children) if (im.isInstancedMesh) for (let i = 0; i < im.instanceMatrix.count; i++) { im.getMatrixAt(i, m); m.decompose(p, q, s); im.setMatrixAt(i, m.compose(p, q, s.multiplyScalar(at.some(c => Math.hypot(c.x - p.x, c.z - p.z) < r) ? 0.001 : k))); }
  }
  height(x, z) { return this.land.groundAt(x, z).y; }
  at(p) { return onMap(this.map, p); }
  /** a place of the board ({x, z}) on the stage's own ground */
  seat({ x, z }) { return { x, z }; }

  // === light and camera ===
  lights() {
    const { scene } = this;
    this.hemi = new THREE.HemisphereLight('#e6efff', '#3a3424', 1.55); this.sun = new THREE.DirectionalLight('#fff0d0', 2.85); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05;
    this.dir = new THREE.Vector3(0, 1, 0);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uLow: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = modelViewMatrix * vec4(position, 0.0); gl_Position = projectionMatrix * vec4(p.xyz, 1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader: 'uniform vec3 uLow, uHigh; varying vec3 vDir; void main() { gl_FragColor = vec4(mix(uLow, uHigh, smoothstep(0.0, 0.6, normalize(vDir).y)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -100; scene.add(this.hemi, this.sun, this.sun.target, this.sky); this.daytime(0.3);
  }
  /** the hour, 0..1 as in gfx/daylight.js (0.3 late morning, 0.74 sunset, 0.9 night) */
  daytime(h) {
    this.hour = h -= Math.floor(h); if (this.lit !== undefined && Math.abs(this.lit - h) < 0.002) return; this.lit = h;
    const d = daylight(h), { scene, sun, water } = this, set = (c, a, b, u) => c.set(a).lerp(new THREE.Color(b), u);
    this.dir.set(...d.dir).normalize(); sun.color.setRGB(...d.sun); this.hemi.color.setRGB(d.amb[0] / 0.66, d.amb[1] / 0.66, d.amb[2] / 0.66);
    const [haze, high] = this.map.theme?.sky || ['#7d9fc2', '#3d6fb8'], dark = !!this.map.theme?.sea;      // under a mountain or among the stars it is always night
    set(scene.background, haze, dark ? haze : '#2b3c63', d.night); scene.fog.color.copy(scene.background);
    const u = this.sky.material.uniforms; u.uLow.value.copy(scene.background); set(u.uHigh.value, high, dark ? high : '#0b1430', d.night);
    this.shadowKey = ''; if (!water) { this.land.light(d); return; }
    const w = water.uniforms; w.uFog.value.copy(scene.background); water.setLight(sun, this.dir, this.hemi); w.uSky.value.copy(u.uHigh.value).lerp(scene.background, 0.45); this.shadowKey = '';
  }
  setLevel(i) {
    if (this.level === i) return; this.level = i; const l = this.now = LEVELS[i];
    if (this.water) this.water.uniforms.uQ.value = l.water; this.fx.setLevel(this.calm ? 1 : l.fx); this.battles.setLevel(l.fx); this.ambient.setLevel(l.fx === 2 && !this.calm ? 2 : 1);
    const on = l.shadow > 0; this.land.setLevel(on ? 2 : l.plants); this.army.shadow.visible = this.crowd.blobs.visible = !on;
    if (this.sun.castShadow !== on || (on && this.sun.shadow.mapSize.x !== l.shadow)) { this.sun.castShadow = on; this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.sun.shadow.mapSize.setScalar(l.shadow || 1); }
    this.shadowKey = ''; if (this.w) this.resize(this.w, this.h);
  }
  resize(w, h) {
    this.w = w; this.h = h; // the small film is a small picture: it has the screen's full resolution and saves elsewhere; the big one is never coarser than the page
    const own = devicePixelRatio || 1, ratio = this.soft ? Math.min(this.now.px, 1) : this.small ? Math.min(own, 1.5) : Math.max(Math.min(1, own), Math.min(this.now.px, own, Math.sqrt(4e6 / (w * h))));
    if (this.pen) { const { width, height } = this.booth.room, k = Math.min(ratio, width / w, height / h); this.canvas.width = Math.max(1, Math.floor(w * k)); this.canvas.height = Math.max(1, Math.floor(h * k)); }
    else { this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); }
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.scale.value = this.canvas.height / (2 * Math.tan(FOV * Math.PI / 360));
  }
  /** ms between two pictures at least; without a graphics card the processor draws, and the game behind needs it too */
  get gap() { return this.soft ? (this.small ? 1000 : 250) : this.booth && this.small ? 0 : this.now.gap; }      // (beside the game it comes with the board's pictures)
  grow() { this.small = false; this.setLevel(this.soft ? LEVELS.length - 1 : 1); this.pace.level = this.level; }
  /** every picture the display could show: how the machine keeps up, the game beside it included */
  beat(now) { if (!this.soft) this.pace.sample(now); }
  /** how high the point lies that the camera looks at */
  high({ x, z, dist }) { return clamp(this.height(x, z), 0, 3) * smooth(60, 12, dist); }
  /** the lens: its angle, and the picture's centre moved down by `shift` pixels (the game's lens on the way into the film) */
  lens(fov = FOV, shift = 0) {
    const c = this.camera; if (c.fov === fov && (this.shift || 0) === shift) return; c.fov = fov; this.shift = shift;
    if (shift) c.setViewOffset(this.w, this.h, 0, shift, this.w, this.h); else c.clearViewOffset(); c.updateProjectionMatrix();
  }
  /** the camera stands over {x, z}: dist away, `tilt` from the vertical, `turn` round it; `y`, `fov`, `shift`: on the way from the game's board */
  place(view) {
    const { x, z, dist, tilt, turn } = view; this.lens(view.fov, view.shift);
    const c = this.camera, high = this.high(view), y = this.lift = view.y ?? (this.lift === undefined ? high : mix(this.lift, high, 0.1)), s = Math.sin(tilt) * dist;
    c.position.set(x + Math.sin(turn) * s, y + Math.cos(tilt) * dist, z + Math.cos(turn) * s);
    c.position.y = Math.max(c.position.y, this.height(c.position.x, c.position.z) + 1.6); c.lookAt(x, y, z); c.updateMatrixWorld(); this.view = { x, z, dist };
  }
  /** lon/lat ─▶ the place on the screen [x, y], `up` above the ground */
  project(p, up = 0) {
    const v = (this._v ||= new THREE.Vector3()).set(p.x, this.height(p.x, p.z) + up, p.z).project(this.camera);
    return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h, v.z < 1];
  }
  shadows() {
    const l = this.now.shadow; if (!l) return; const { x, z, dist } = this.view, cam = this.sun.shadow.camera, r = clamp(dist * 0.75, 9, Math.max(this.W, this.D) * 0.6), L = 2 * Math.max(this.W, this.D), step = r / 96;
    const key = Math.round(x / step) + ',' + Math.round(z / step) + ',' + Math.round(Math.log(r) * 12), now = performance.now();
    if (key === this.shadowKey && now - this.shadowAt < 90) return;
    this.shadowKey = key; this.shadowAt = now; cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 1; cam.far = 2 * L; cam.updateProjectionMatrix();
    const tx = Math.round(x / step) * step, tz = Math.round(z / step) * step; this.sun.target.position.set(tx, 0, tz); this.sun.position.set(tx + this.dir.x * L, this.dir.y * L, tz + this.dir.z * L); this.sun.target.updateMatrixWorld(); this.renderer.shadowMap.needsUpdate = true;
  }

  // === the lands' holders ===
  /** who holds a land: by its own name, or (the last picture) by the game's territory */
  holder(t) { return this.own[t.key] ?? this.own[t.terr]; }
  /** who holds what: {key or territory: side}; `hard`: at once */
  hold(own, hard = false) {
    this.own = { ...own };
    this.terr.forEach((t, i) => { const h = this.hue[i], c = this.sides.get(this.holder(t)) || this.sides.get('neutral'); if (hard) { h.now.copy(c); h.t = 1; h.glow = 0; h.to.copy(c); this.land.setOwner(i, c); this.land.setState(i, h.now.clone().multiplyScalar(this.tint), 1); } else if (!h.to.equals(c)) { h.from.copy(h.now); h.to.copy(c); h.t = 0; } });
    this.land.flush(); this.garrison();
  }
  /** these lands go to `side` now */
  paint(keys, side) {
    const own = { ...this.own }; for (const k of keys) own[k] = side; this.hold(own);
    this.terr.forEach((t, i) => { if (keys.some(k => String(k) === t.key) && side !== 'neutral') this.hue[i].glow = 1; });
  }
  garrison() {
    const bare = new Set(this.direction.open || []), held = this.terr.filter(t => { const s = this.holder(t); return s && s !== 'neutral' && s !== 'gold' && !bare.has(s); }), ids = [...this.sides.keys()];
    this.army.spots = held.map(t => this.spots[t.id]); this.army.update({ mapId: this.map.id, wild: (this.direction.wild || []).map(k => ids.indexOf(k)), terr: held.map(t => ({ owner: ids.indexOf(this.holder(t)), armies: t.cells.length > 12 ? 3 : 2 })) }, [...this.sides.values()]);
  }
  hues(dt) {
    const tint = mix(0.04, 0.17, smooth(14, 60, this.view?.dist ?? 60)), all = Math.abs(tint - this.tint) > 0.006; let any = all; if (all) this.tint = tint;      // from afar the holders' colours are stronger
    this.hue.forEach((h, i) => {
      if (h.t >= 1 && h.glow <= 0 && !all) return; any = true;
      if (h.t < 1) { h.t = Math.min(1, h.t + dt / (this.calm ? 0.5 : 1.4)); h.now.copy(h.from).lerp(h.to, ease(h.t)); this.land.setOwner(i, h.now); }
      h.glow = Math.max(0, h.glow - dt / 2.6); this.land.setState(i, (this._c ||= new THREE.Color()).copy(h.now).multiplyScalar(this.tint + 0.4 * Math.sin(Math.PI * h.glow) * (this.calm ? 0.4 : 1)), 1);
    });
    if (any) this.land.flush();
  }

  // === marches and fronts ===
  /** {side, kind: army | sea | flight | trail, pts: lon/lat, span (s), who: [slots], flag}: 'gold' walks without figures (people who flee, goods) */
  march({ side, kind, pts, span = 5, wait = 0, who = null }) {
    const sea = kind === 'sea', people = side === 'gold' && !who, color = this.sides.get(side) || this.sides.get('gold'), S = this.S;
    let way = smoothLine(pts.map(p => this.at(p)), 0.25);
    // the board's coasts are rounder than the earth's: a column keeps to the land, a ship to the water
    if (!people) { way = way.map(p => this.ways.snap(p, sea, sea ? 0.45 : 0.15, sea ? 6 : 3) || p); for (let r = 0; r < 12; r++) way = way.map((p, i) => { const a = way[i - 1], b = way[i + 1]; if (!a || !b) return p; const q = { x: (a.x + 2 * p.x + b.x) / 4, z: (a.z + 2 * p.z + b.z) / 4 }; return sea === !this.ways.dry(q.x, q.z) ? q : p; }); }
    const tr = track(way), long = tr.len, every = Math.max(0.25, long / 400), laid = []; for (let s = 0; s <= long; s += every) laid.push(tr.at(s));
    const men = inherit({ mittelmeer: ['rider', 'rider', 'soldier', 'soldier', 'soldier', 'soldier', 'soldier2', 'soldier2'], mesopotamien: ['gun', 'soldier', 'soldier', 'soldier', 'soldier', 'soldier2', 'soldier2'], nordamerika: ['soldier', 'soldier', 'soldier', 'soldier', 'soldier', 'soldier', 'soldier2', 'soldier2'], mittelalter: ['rider', 'soldier', 'soldier', 'soldier', 'soldier', 'soldier2', 'soldier2'], ostasien: ['rider', 'soldier', 'soldier', 'soldier', 'soldier', 'soldier2', 'soldier2'], welt: ['soldier', 'soldier2', 'soldier', 'soldier2', 'soldier', 'soldier2', 'soldier', 'soldier2'], weltraum: ['tank', 'soldier', 'soldier2', 'soldier', 'soldier2', 'soldier', 'soldier2'],
      emukrieg: this.direction.wild?.includes(side) ? ['emu10', 'emurun', 'emurun', 'emurun', 'emurun', 'emurun', 'emurun'] : ['soldier', 'soldier', 'soldier', 'gun'] })[this.epoch];
    const slots = people ? [] : who || (sea ? ['warship', 'boat', 'boat'] : kind === 'flight' ? men.slice(-4) : men);
    const quiet = kind === 'flight' || kind === 'trail', band = ribbon(this.scene, color, (quiet ? 0.13 : 0.2) * S * clamp(long / 14, 0.8, 1.5), quiet || sea ? 0.8 * S : 0, { tip: !slots.length }); band.lay(laid, (x, z) => Math.max(0.1, this.height(x, z)));
    const m = { tr, color, sea, quiet, band, slots, side, t: -wait, span: this.calm ? 0.01 : span, s: 0, out: null, head: tr.at(0), spots: [] };
    // who walks where: two abreast, the heavy ones alone, the flag at the head
    let back = 0; let left = true;
    for (const k of slots) { const foot = k === 'soldier' || k === 'soldier2' || k === 'emurun' || k === 'emu', ship = sea; m.spots.push(ship ? { k, back: back, side: m.spots.length % 2 ? 0.75 : m.spots.length ? -0.75 : 0 } : foot ? { k, back, side: left ? -0.22 : 0.22 } : { k, back: back + 0.35, side: 0 }); if (ship) back += 1.25; else if (foot) { if (!left) back += 0.5; left = !left; } else { back += k === 'rider' ? 0.95 : 1.5; left = true; } }
    this.marches.push(m); return m;
  }
  walk(m, dt) {
    const { crowd, S, fx } = this, len = m.tr.len; m.t += dt;
    if (m.out !== null) m.out += dt;
    const u = clamp(m.t / m.span, 0, 1), here = len * (u < 1 ? mix(u, ease(u), 0.6) : 1), v = dt > 0 ? (here - m.s) / dt : 0, a = m.out === null ? clamp(m.t / 0.5, 0, 1) : clamp(1 - m.out / 1.2, 0, 1); m.s = here; m.head = m.tr.at(here);
    m.band.uniforms.uHead.value = Math.max(0, here - (m.slots.length ? 0.2 * S : 0)); m.band.uniforms.uA.value = a * (m.quiet ? 0.85 : 0.78);
    if (m.band.head) { const h = m.band.head, k = m.band.uniforms.uWide.value; h.visible = m.t > 0 && here > 0.3; h.position.set(m.head.x, Math.max(0.1, this.height(m.head.x, m.head.z)) + 0.3, m.head.z); h.rotation.y = Math.atan2(m.head.ux, m.head.uz); h.scale.setScalar(k); }
    if (m.t <= 0 || a <= 0) return a > 0 || m.out === null;
    m.spots.forEach((p, i) => {
      const s = here - p.back * S; if (s < -0.05 && len > p.back * S) return; const o = m.tr.at(Math.max(0, s), 0.5 * S), x = o.x - o.uz * p.side * S, z = o.z + o.ux * p.side * S, yaw = Math.atan2(o.ux, o.uz), size = a * clamp(s / (0.4 * S) + 0.4, 0.4, 1);
      if (m.sea) {
        const k = p.k === 'boat' ? 0.5 : 0.46, y = (this.epoch === 'weltraum' ? 0.5 * S : 0.05) + Math.sin(this.time * 2.2 + i * 2) * 0.05; crowd.put(p.k, x, y - (p.k === 'sub' ? 0.05 : 0), z, yaw, size * k, m.color, 0, Math.sin(this.time * 1.8 + i) * 0.04);
        if (v > 0.5 && !this.calm && Math.random() < dt * 14) wake(fx, x - o.ux * 0.7 * S, z - o.uz * 0.7 * S, o.ux, o.uz, 0.18 * S, 0.6 * S); return;
      }
      if (!this.ways.dry(x, z) && !this.ways.dry(o.x, o.z)) return;
      const dry = this.ways.dry(x, z), px = dry ? x : o.x, pz = dry ? z : o.z, moving = v > 0.15, gait = this.time * 11 + i * 1.7, foot = p.k === 'soldier' || p.k === 'soldier2';
      crowd.put(p.k, px, this.height(px, pz) - 0.02 + (moving ? Math.abs(Math.sin(gait)) * (foot ? 0.05 : 0.035) * S : 0), pz, yaw, size, m.color, 0, moving ? Math.sin(gait) * 0.05 : 0);
      if (moving && !this.calm && Math.random() < dt * 1.6) fx.puff(px, this.height(px, pz), pz, 0.4 * S);
    });
    if (!m.quiet && !m.sea && m.side !== 'gold' && !this.direction.wild?.includes(m.side)) { const o = m.tr.at(here, 0.5 * S); if (this.ways.dry(o.x, o.z)) crowd.put('flag', o.x + o.ux * 0.35 * S, this.height(o.x, o.z), o.z + o.uz * 0.35 * S, Math.atan2(o.ux, o.uz), a, m.color, 0, Math.sin(this.time * 2) * 0.03); }
    return true;
  }

  /** {key, a, b, line: lon/lat, span}: men of `a` on the left of the line, of `b` on its right (seen along it) */
  front({ key, a, b, line, span = 5 }) {
    const old = this.fronts.find(f => f.key === key && f.out === null), way = track(smoothLine(line.map(p => this.at(p)), 0.3)), n = 64, pts = Array.from({ length: n }, (_, i) => { const o = way.at(way.len * i / (n - 1)); return { x: o.x, z: o.z }; });
    if (old) { old.from = old.pts; old.to = pts; old.t = 0; old.span = this.calm ? 0.01 : span; return old; }
    const f = { key, a, b, from: null, to: pts, pts, t: 0, span: this.calm ? 0.01 : span, out: null, hush: a === b, line: a === b, band: ribbon(this.scene, a === b ? this.sides.get(a) : new THREE.Color('#2a1a10'), 0.15 * this.S, a === b ? 0.9 * this.S : 0, { cap: n }) };
    this.fronts.push(f); return f;
  }
  hold_(f, dt) {
    const { crowd, S, fx } = this; f.t += dt; if (f.out !== null) f.out += dt;
    const u = ease(f.t / f.span), a = f.out === null ? clamp(f.t / 0.6 + (f.from ? 1 : 0), 0, 1) : clamp(1 - f.out / 1.2, 0, 1); if (a <= 0) return false;
    if (f.from) f.pts = f.to.map((p, i) => ({ x: mix(f.from[i].x, p.x, u), z: mix(f.from[i].z, p.z, u) }));
    if (f.from ? u < 1 || !f.still : !f.long) { f.long = f.band.lay(f.pts, (x, z) => Math.max(0.1, this.height(x, z))); f.still = u >= 1; }
    const shown = f.from ? 1 : u; f.band.uniforms.uHead.value = f.long * shown + 0.01; f.band.uniforms.uA.value = 0.85 * a;
    if (f.line) return true;
    const tr = track(f.pts), n = Math.max(3, Math.round(tr.len / (0.62 * S))), moving = f.from && u < 1;
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n; if (s > shown) break;
      const o = tr.at(s * tr.len, 0.6 * S);
      for (const k of [1, -1]) {
        const side = k > 0 ? f.a : f.b, off = (0.5 + 0.1 * ((i * 7) % 3)) * S, x = o.x + o.uz * off * k, z = o.z - o.ux * off * k; if (!this.ways.dry(x, z)) continue;
        const yaw = Math.atan2(-o.uz * k, o.ux * k), y = this.height(x, z); crowd.put(i % 2 ? 'soldier2' : 'soldier', x, y - 0.12 * S + (moving ? Math.abs(Math.sin(this.time * 11 + i)) * 0.05 * S : 0), z, yaw, a * 0.9, this.sides.get(side));
        if (!f.hush && !this.calm && Math.random() < dt * 0.13) fx.muzzle(x, y + 0.42 * S, z, o.x - o.uz * k, o.z + o.ux * k);
      }
    }
    return true;
  }
  /** the weapons fall silent */
  hush() { for (const f of this.fronts) f.hush = true; }

  // === battles ===
  /** {at, from: lon/lat, a, d: the sides, force, garrison (how much of each: figures and weapons), win, sea, secs} */
  fight({ at, from, a, d, force = 4, garrison = 4, win = true, sea = false, wait = 0 }) {
    if (this.calm) return; const S = this.S, D0 = this.ways.snap(this.at(at), false, 0.25) || this.at(at), F = this.at(from), l = Math.hypot(F.x - D0.x, F.z - D0.z) || 1, far = sea ? Math.min(l, 9 * S) : 6.4 * S;
    // the attackers come from that side, but only the last stretch is shown
    let A = { x: D0.x + (F.x - D0.x) / l * far, z: D0.z + (F.z - D0.z) / l * far }; if (!sea) A = this.ways.snap(A, false, 0.15) || A;
    this.duels.push({ wait, go: () => {
      const i = this.ring.spots.length, spot = (p, wet) => ({ banner: { x: p.x, z: p.z, y: this.height(p.x, p.z), wet }, figs: [] }); this.ring.spots.push(spot(A), spot(D0, sea));
      this.battles.start({ from: i, to: i + 1, lossA: win ? 2 : 4, lossD: win ? 4 : 2, conquered: win, rounds: 8, force, garrison, colorA: this.sides.get(a), colorD: this.sides.get(d), focus: null });
    } });
  }

  // === one picture ===
  /** the scene is over: `cut` takes everything away at once, else it fades */
  clear(cut) {
    this.duels.length = 0;
    if (cut) { this.battles.clear(); this.fx.queue.length = 0; this.fx.life.fill(0); this.fx.size.fill(0); for (const o of [...this.fx.ring, ...this.fx.scorch]) if (o.life) o.age = o.life; for (const e of [...this.marches, ...this.fronts]) e.band.drop(); this.marches.length = this.fronts.length = 0; this.ring.spots.length = 0; this.ways.cache.clear(); }
    else for (const e of [...this.marches, ...this.fronts]) e.out ??= 0;
  }
  /** battles and effects, in their own small steps */
  war(dt) {
    for (let left = dt; left > 1e-6 && (this.duels.length || this.battles.busy || this.battles.battles.length || this.fx.live || this.fx.queue.length || dt < 0.5); left -= 0.05) {
      const k = Math.min(left, 0.05); this.battles.tick(k); this.fx.tick(k);
      for (const q of [...this.duels]) if ((q.wait -= k) <= 0) { this.duels.splice(this.duels.indexOf(q), 1); q.go(); }
    }
  }
  /** the time goes on without a picture */
  run(dt) {
    this.time += dt; this.ran = true; this.war(dt); this.crowd.begin();
    this.marches = this.marches.filter(m => this.walk(m, dt) || (m.band.drop(), false)); this.fronts = this.fronts.filter(f => this.hold_(f, dt) || (f.band.drop(), false)); this.hues(dt);
  }
  draw(dt, view) {
    if (this.next !== undefined) { this.setLevel(this.next); this.next = undefined; }
    if (this.pen && (this.canvas.width > this.booth.room.width || this.canvas.height > this.booth.room.height)) this.resize(this.w, this.h);      // the game has become coarser
    const { crowd, land, scene, water } = this; this.time += dt;
    if (this.ran) { this.lift = undefined; this.ran = false; } this.place(view); const dist = view.dist;
    this.war(dt);
    crowd.begin(); this.marches = this.marches.filter(m => this.walk(m, dt) || (m.band.drop(), false)); this.fronts = this.fronts.filter(f => this.hold_(f, dt) || (f.band.drop(), false)); const near = dist < 26 && this.now.plants > 0 && !this.small; crowd.end(near);
    this.hues(dt); this.army.setDetail(near || !this.soft); const close = this.small ? 0.6 : 1 - 0.4 * clamp((dist - 40) / 80, 0, 1); if (land.setClose) { land.setClose(close, !this.small && dist < 33);      /* the ground keeps its grain at every distance, as in the game */ water.uniforms.uClose.value = close; } land.setBand(clamp(0.06 + dist * 0.0075, 0.13, 0.9)); this.ambient.tick(dt, this.time);
    scene.fog.near = Math.max(90, dist * 2.2); scene.fog.far = Math.max(420, dist * 7); water.uniforms.uNear.value = scene.fog.near; if (water) { water.uniforms.uFar.value = scene.fog.far; water.uniforms.uTime.value = this.time; }
    const shoot = () => { this.shadows(); this.renderer.render(scene, this.camera); }; if (this.pen) this.booth.shoot(this.pen, shoot); else shoot();
  }
  info() { const r = this.renderer.info; return { calls: r.render.calls, tris: r.render.triangles, geometries: r.memory.geometries, textures: r.memory.textures, level: this.level, buildMs: this.land.ms }; }

  // === close ===
  close() {
    if (this.gone) return; this.gone = true; const { renderer, scene } = this, seen = new Set();
    this.battles?.clear(); scene.onBeforeRender = () => {};
    // what the game shares with us (models, pictures) is let go of too, unless it draws with the same context
    const kept = this.booth?.kept() || seen, drop = (v) => { if (v && !kept.has(v)) v.dispose(); }, tex = (v) => { if (v?.isTexture && !seen.has(v)) { if (!kept.has(v)) v.dispose(); seen.add(v); } };
    scene.traverse((o) => {
      drop(o.geometry); if (o.isInstancedMesh) o.dispose();
      for (const m of o.material ? [o.material].flat() : []) { tex(m.map); for (const u of Object.values({ ...m.uniforms, ...renderer.properties.get(m).uniforms })) tex(u?.value); drop(m); }
    });
    this.sun?.shadow.map?.dispose(); this.land?.dispose(); if (!this.beside && !this.booth) { renderer.dispose(); renderer.forceContextLoss(); } this.scene.clear();
  }
}
