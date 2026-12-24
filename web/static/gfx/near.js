// The way down: from the board to the ground in the map's true measure, one steady zoom.
//
//   overview ───────── the board, exactly as ever; nothing here is reckoned or drawn
//   ~12 units ──────── the earth's own ground (gfx/earth.js) takes the board's place, painted the same, then more and more as it is
//   ───▶ the symbols (trees, towns, ships) shrink away; castles and camps draw together around their place by one factor,
//        camp(d), so that they keep their size in the picture until they have their true one
//   ~1 km ─▶ 2 m ───── trees, houses, grass: each where the ground's paint has shown them from above
//
//   curves(d, M): every such measure hangs on the camera's distance alone; whoever comes back finds the same picture.
//   Everything near stands in one group, in metres from an anchor beside the camera (gfx/earth.js says why).
//   What stands on the ground comes in tiles, each made once from its place, at most 2 ms a frame, the nearest first; a kind
//   is one draw call (two: the near ones in detail). Budget: setLevel().
//
// === curves ===  === things ===  === near ===
import * as THREE from '../vendor/three.module.min.js';
import { clamp, smooth, modelMaterial } from './geo.js?v=15';
import { Patrols } from './patrols.js';
import { modelGeometry } from './units.js?v=17';
import { wood, tuft, bloom, boulder, foliage } from './wood.js';
import { homes } from './homes.js';
import { realm } from './realm.js';
import { Earth, Ground, SHADE, HIGH, SHEET } from './earth.js';
import { landModule } from './land.js';
import { Rays } from './rays.js';
import { settle, warmShadows } from './warm.js';

// === curves ===
export const DOWN = 20;                                  // units: from here on down there is more than the board
const MAN = 1.8, CROWD_MAN = 0.09;                       // a man in metres; the crowd's man in units (gfx/crowd.js: H_MAN * U_MAX)
const TREE = 16, BOARD_TREE = 1.35;                      // a tree in metres; the board's in units
export const TRUE = 1300;                                // metres: from here down everything has its true size
const along = (from, to, d) => clamp(Math.log(from / d) / Math.log(from / to), 0, 1), ease = t => t * t * (3 - 2 * t);
/** what the distance d (units) makes of everything, on a map of M metres a unit. ONE number, `done`, says how far every symbol is on its way from the
 *  board's size (0) to its true one (1): it hangs on the camera's distance alone, never on where a thing stands, so in one picture a man is a man,
 *  near or far, whoever draws him, and what is further away is smaller */
export function curves(d, M) {
  const end = Math.min(1, MAN / (CROWD_MAN * M)), low = Math.min(DOWN * 0.6, TRUE / M), done = 1 - (1 - along(DOWN, low, d)) ** 1.2;
  return {
    d, done, end, camp: end ** done,                     // camp: castles, and how far from them their camps lie
    symbol: Math.min(1, TREE / (BOARD_TREE * M)) ** done,      // trees, towns, ships of the board: they end as true trees
    man: S => S ** (1 - done) * (MAN / M) ** done,       // a man's height in units (S: the board's figure)
    true: ease(along(DOWN, Math.max(0.7, 5000 / M), d)),      // the earth's ground in the place of the board's, from 5 km down at the latest
    form: ease(along(DOWN * 0.8, 1, d)), hue: 1 - (1 - along(DOWN, 5000 / M, d)) ** 2,      // its light and shade on the board's colour; then its own colours: at 25 km only a breath of the owner's is left, below 5 km nothing
    flat: d >= 16 ? 1 : (d / 16) ** 1.3 * smooth(0.012, 0.06, d),      // the board's steep mountains
    tall: 4 ** (1 - ease(along(1.5, 0.12, d))),          // the true heights, seen from far up a little taller
    line: 1 - ease(along(DOWN, 0.4, d)),                 // sea lanes, the board's rivers
  };
}

// === things ===
const STRIDE = 12, _v = new THREE.Vector3(), _s = new THREE.Sphere(), _m = new THREE.Matrix4();
const THING = `attribute vec4 aAt; attribute vec4 aBig; attribute vec4 aHue; uniform float uNow, uReachM, uThin, uTrue, uFlat, uTall, uSway, uLens; uniform vec3 uEyeM; uniform mat4 uShade; uniform float uLift, uDull; ${HIGH}\n`;
const PLACE = `
  float foot = groundAt(aAt.xz) + aAt.y, far_ = distance(vec3(aAt.x, foot, aAt.z), uEyeM), grow = smoothstep(0.0, 0.6, uNow - aBig.w) * smoothstep(1.5 * uLens, (3.0 + 0.35 * aBig.x * step(6.0, aBig.y)) * uLens, distance(aAt.xz, uEyeM.xz)) * (1.0 - smoothstep(0.0, 0.2, far_ / uReachM - mix(0.78, 0.28 + 0.5 * fract(aAt.w * 7.31), uThin))) * uTrue; float cy = cos(aAt.w), sy = sin(aAt.w);
  vec3 body = position * vec3(aBig.x, aBig.y, aBig.x) * grow; body.xz += uSway * body.y * body.y * vec2(sin(uNow * 1.7 + aAt.x * 0.7), cos(uNow * 1.3 + aAt.z * 0.6));
  vec3 place = vec3(cy * body.x + sy * body.z, body.y + foot, cy * body.z - sy * body.x) + vec3(aAt.x, 0.0, aAt.z);`;      // aBig: width, height, the board's height there, since when; aHue: its colour
function thingMaterial(U, own, leafy, depth = false) {
  const cut = leafy ? { map: foliage(), alphaTest: 0.42, side: THREE.DoubleSide } : {}, m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...cut }) : leafy ? new THREE.MeshLambertMaterial({ vertexColors: true, ...cut }) : modelMaterial();
  m.customProgramCacheKey = () => 'near-thing-3' + depth + !!leafy;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, own);
    sh.vertexShader = THING + sh.vertexShader.replace('#include <begin_vertex>', PLACE + '\nvec3 transformed = place;\n//inside');
    if (depth) return;
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(cos(aAt.w) * normal.x + sin(aAt.w) * normal.z, normal.y, cos(aAt.w) * normal.z - sin(aAt.w) * normal.x));')
      .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = mix(vec3(dot(vColor.rgb, vec3(0.3, 0.6, 0.1))), vColor.rgb, uDull) * aHue.rgb;').replace('#include <shadowmap_vertex>', SHADE);
    // behind the panes (the only dark blue parts of a house) somebody has a light at night, not behind all
    if (!leafy) {
      sh.vertexShader = 'varying vec4 vPane;\n' + sh.vertexShader.replace('//inside', 'vPane = vec4(position + floor(aHue.rgb * 911.0), (1.0 - step(0.1, color.b)) * step(color.r * 1.4, color.b));');
      sh.fragmentShader = 'varying vec4 vPane; uniform float uNight;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (vPane.w > 0.5) totalEmissiveRadiance += vec3(1.0, 0.56, 0.20) * 1.5 * uNight * step(0.42, fract(sin(dot(floor(vPane.xyz * 0.55), vec3(12.99, 78.23, 37.72))) * 43758.55));');
    }
    // a twig is lit as the crown it belongs to, from whichever side one sees it
    if (leafy) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;')
      // against the sun a leaf is lit through: warm and green, the more the nearer one looks towards it
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n { float through = max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.0); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.25, 0.45) * directionalLights[0].color * (0.13 + 0.55 * through * through * through); }\n#endif');
  };
  return m;
}

/** one sort of things in tiles; what stands on a tile says core/land (gfx/scape.js, its KINDS[sort]) */
class Things {
  /** tile, reach: metres; kinds: {name: [plain geometry, detailed geometry, leafy]}; cap: at most so many of a kind; fine: metres to which the detailed ones stand */
  constructor(near, { tile, reach, kinds, cap, fine = 0, sway = 0, shadow = true, dull = 1, thin = 0, sort }) {
    Object.assign(this, { near, tile, reach, kinds: Object.keys(kinds), cap, fine, sort, tiles: new Map(), asked: new Set(), wait: [], dirty: true, count: 0, tris: 0 });
    const own = { uReachM: { value: reach }, uSway: { value: sway }, uDull: { value: dull }, uThin: { value: thin } }, mats = [false, true].map(l => [thingMaterial(near.U, own, l), thingMaterial(near.U, own, l, true)]);
    this.own = own; this.mats = mats.flat(); this.meshes = this.kinds.map(k => kinds[k].slice(0, 2).map((g, lod) => {
      const [mat, depth] = mats[+!!kinds[k][2]];
      if (!g) return null;
      const geo = new THREE.InstancedBufferGeometry(), buf = new THREE.InstancedInterleavedBuffer(new Float32Array((lod ? Math.min(cap, 260) : cap) * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage);
      for (const [n, a] of Object.entries(g.attributes)) geo.setAttribute(n, a); geo.index = g.index;
      geo.setAttribute('aAt', new THREE.InterleavedBufferAttribute(buf, 4, 0)); geo.setAttribute('aBig', new THREE.InterleavedBufferAttribute(buf, 4, 4)); geo.setAttribute('aHue', new THREE.InterleavedBufferAttribute(buf, 4, 8));
      geo.instanceCount = 0; const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.customDepthMaterial = depth; mesh.visible = false; mesh.renderOrder = 2;
      near.group.add(mesh); return { mesh, buf, tris: (g.index ? g.index.count : g.attributes.position.count) / 3 };
    }));
  }
  /** which tiles are wanted around the eye (metres in the world); share: how much of the reach */
  look(ex, ez, share) {
    const { tile, tiles, wait } = this, R = this.reach * share, a = Math.floor((ex - R) / tile), b = Math.floor((ex + R) / tile), c = Math.floor((ez - R) / tile), d = Math.floor((ez + R) / tile), near = this.near;
    this.own.uReachM.value = Math.max(1, R); wait.length = 0;
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const x = (i + 0.5) * tile - ex, z = (j + 0.5) * tile - ez, far = Math.hypot(x, z); if (far > R + tile * 0.7 || tiles.has(i + ',' + j) || this.asked.has(i + ',' + j)) continue;
      wait.push([near.sees(x + ex, z + ez, tile) ? far : far + R * 2, i, j]);
    }
    wait.sort((p, q) => q[0] - p[0]); this.dirty = true;
    if (tiles.size > 900) for (const [k, t] of tiles) if (Math.hypot(t.x - ex, t.z - ez) > R * 1.5 + tile * 2) tiles.delete(k);
  }
  /** one tile more is asked for; false: none is missing, or enough are under way */
  work() {
    const { earth } = this.near; if (!this.wait.length || !earth.scape.free) return false;
    const [, i, j] = this.wait.pop(), T = this.tile, key = i + ',' + j, x = (i + 0.5) * T, z = (j + 0.5) * T; this.asked.add(key);
    earth.scape.tile(this.sort, i, j, T, put => { this.asked.delete(key); this.tiles.set(key, { x, z, now: this.near.U.uNow.value, put, h: Math.max(0, earth.height(x, z)) }); this.dirty = true; });
    return true;
  }
  /** what the camera sees, from the tiles into the buffers, places from the anchor */
  fill(ex, ey, ez, share) {
    const { near } = this, ax = near.earth.anchor.x * near.earth.M, az = near.earth.anchor.z * near.earth.M, R = this.reach * share, fine = this.fine * near.rich; this.dirty = false; this.count = this.tris = 0;
    let full = R; const seen = []; for (const t of this.tiles.values()) { const far = Math.hypot(t.x - ex, t.z - ez); if (far < R + this.tile * 0.7 && near.sees(t.x, t.z, this.tile)) seen.push([far, t]); }
    seen.sort((a, b) => a[0] - b[0]);
    this.kinds.forEach((kind, k) => {
      const [plain, detail] = this.meshes[k], n = [0, 0], cap = Math.floor(this.cap * near.rich), most = detail ? Math.floor(Math.min(this.cap, 260) * near.rich) : 0, f2 = fine * fine;
      for (const [_far, t] of seen) {
        const p = t.put[kind]; if (!p) continue;
        for (let o = 0; o < p.length; o += 9) {
          const dx = p[o] - ex, dz = p[o + 2] - ez, dy = t.h - ey, lod = detail && n[1] < most && dx * dx + dz * dz + dy * dy < f2 ? 1 : 0; if (!lod && n[0] >= cap) { full = Math.min(full, Math.max(60, _far - this.tile * 0.7)); break; }
          const A = (lod ? detail : plain).buf.array, q = n[lod]++ * STRIDE; A[q] = p[o] - ax; A[q + 1] = p[o + 1]; A[q + 2] = p[o + 2] - az; A[q + 3] = p[o + 3]; A[q + 4] = p[o + 4]; A[q + 5] = p[o + 5]; A[q + 6] = p[o + 6]; A[q + 7] = t.now; A[q + 8] = p[o + 6]; A[q + 9] = p[o + 7]; A[q + 10] = p[o + 8];
        }
      }
      [plain, detail].forEach((m, lod) => { if (!m) return; m.mesh.geometry.instanceCount = n[lod]; m.mesh.visible = n[lod] > 0; m.buf.clearUpdateRanges(); if (n[lod]) { m.buf.addUpdateRange(0, n[lod] * STRIDE); m.buf.needsUpdate = true; } this.count += n[lod]; this.tris += n[lod] * m.tris; });
    });
    this.full = full < R ? full : 1e9;
  }
  /** metres to which they really stand: the reach, or where the budget ended; it glides, so that the ground's paint and they change over together */
  get edge() { const want = Math.min(this.full ?? 1e9, this.share * this.reach); this._edge = this._edge && this.count ? this._edge + (want - this._edge) * 0.12 : want; this.own.uReachM.value = Math.max(1, this._edge); return this._edge; }
  hide() { for (const m of this.meshes.flat()) if (m) m.mesh.visible = false; this.wait.length = 0; this.dirty = true; this.count = this.tris = 0; }
  dispose() { for (const m of this.meshes.flat()) if (m) m.mesh.geometry.dispose(); for (const m of this.mats) m.dispose(); }
}

export const OLD = ['mittelmeer', 'mesopotamien', 'streitende', 'alexander', 'hammurabi', 'kadesch', 'reichskrise', 'maurya', 'odyssee', 'peloponnes'];      // the wars from before there were churches
// === near ===
const faded = new WeakSet();
/** a material of the board learns to shrink its things around their foot, on the ground as it is drawn (uLow: below the board) */
function fade(m, symbol, footed = false) {      // footed: one geometry of many things, each vertex with its foot (aFoot, gfx/scenery.js)
  if (!m || faded.has(m)) return m; faded.add(m);
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + (footed ? '|footed' : '|symbol');
  const foot = footed ? 'aFoot' : 'instanceMatrix[3]';
  m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); Object.assign(sh.uniforms, symbol);
    sh.vertexShader = (footed ? 'attribute vec3 aFoot;\n' : '') + 'uniform float uSymbol, uLow, uMetre; uniform vec2 uHere;\n' + HIGH + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ' + (footed ? 'transformed = aFoot + (transformed - aFoot) * uSymbol;' : 'transformed *= uSymbol;'))
      .replace('#include <project_vertex>', `vec4 syW = ${footed ? '' : 'instanceMatrix * '}vec4(transformed, 1.0); if (uLow > 0.5) syW.y += groundAt((${foot}.xz - uHere) * uMetre) / uMetre - ${foot}.y - 0.02 * uSymbol; vec4 mvPosition = modelViewMatrix * syW; gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\n worldPosition = modelMatrix * syW;\n#endif'); };
  return m;
}
/** the castle next to the eye, in metres from the anchor (the board's own would shake) */
function castleMaterial(U, own, depth = false) {
  const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : modelMaterial(); m.customProgramCacheKey = () => 'near-castle-2' + depth;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, own);
    sh.vertexShader = 'attribute float aTeam; uniform vec3 uTeam, uFoot; uniform float uSize, uLift; uniform mat4 uShade;\n' + HIGH + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= mix(vec3(1.0), uTeam, aTeam);')
      .replace('#include <begin_vertex>', 'vec3 transformed = position * uSize + vec3(uFoot.x, groundAt(uFoot.xz) - 0.012 * uSize, uFoot.z);' + (depth ? '' : ' vStone = vec4(position * uSize, aTeam); vFace = normal;')).replace('#include <shadowmap_vertex>', SHADE);
    if (depth) return;
    // near by the walls are of courses of hewn stone, the roofs of shingles, each a little different
    sh.vertexShader = 'varying vec4 vStone; varying vec3 vFace;\n' + sh.vertexShader;
    sh.fragmentShader = `varying vec4 vStone; varying vec3 vFace;
      float dice(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 n = abs(normalize(vFace)); float along = n.x > n.z ? vStone.z : vStone.x; vec2 size = vStone.w > 0.5 ? vec2(0.42, 0.34) : vec2(1.15, 0.52), q = n.y > 0.8 ? vStone.xz / 0.9 : vec2(along, vStone.y) / size; float row = floor(q.y); q.x += 0.5 * mod(row, 2.0) + 0.2 * dice(vec2(row, 3.0));
        vec2 e = fract(q), px = fwidth(q); e = min(e, 1.0 - e); float seen = 1.0 - smoothstep(0.15, 0.5, max(px.x, px.y)), joint = 1.0 - smoothstep(0.02, 0.07 + max(px.x, px.y), min(e.x * size.x / size.y, e.y)), v = dice(vec2(floor(q.x), row));
        // timber has no courses but planks with their grain; a hole that was only dark is a gate of planks with iron bands
        vec3 d0 = diffuseColor.rgb; float timber = step(d0.b * 1.9, d0.r) * (1.0 - step(0.5, vStone.w)), gate = 1.0 - step(0.035, max(d0.r, max(d0.g, d0.b))); vec2 b = vec2(along / 0.34, vStone.y); float board_ = floor(b.x), line = min(fract(b.x), 1.0 - fract(b.x)), clear = 1.0 - smoothstep(0.15, 0.5, fwidth(b.x)), grain_ = dice(vec2(board_, floor(b.y * 9.0)));
        vec3 plank = (0.78 + 0.34 * dice(vec2(board_, 5.0)) + 0.10 * grain_) * vec3(1.0) * (1.0 - 0.55 * (1.0 - smoothstep(0.03, 0.10, line)));
        if (gate > 0.5 && n.y < 0.5) { diffuseColor.rgb = vec3(0.115, 0.070, 0.038) * mix(vec3(1.0), plank, clear); float band = 1.0 - smoothstep(0.10, 0.14, abs(fract(vStone.y / 1.7) - 0.5) * 1.7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.047, 0.052), band * 0.9); }
        else diffuseColor.rgb *= timber > 0.5 ? mix(vec3(1.0), plank, clear) : vec3(mix(1.0, (0.80 + 0.40 * v) * (1.0 - 0.45 * joint), seen)); }`);
  };
  return m;
}
const CASTLE = 1.2;                                      // units: nearer than this the castle is the near one

export class Near {
  /** land: buildTerrain()'s; id, data: the map's; towns: [{x, z}]; army: gfx/units.js's (its forts and its crowd follow camp()) */
  constructor(land, id, data, towns = [], rivers = []) {
    this.slice = 2; this._last = 0; this._turn = 0; this.rivers = rivers; this.land = land; this.id = id; this.data = data; this.towns = towns; this.level = 2; this.rich = 1; this.ready = false; this.on = false; this.busy = false;
    this.group = new THREE.Group(); this.group.visible = false; this.realm = realm(id, data); this.M = this.realm.metres; this.now = curves(1e3, 2e4); this._fr = new THREE.Frustum(); this._key = ''; this.symbol = { uSymbol: { value: 1 }, uLow: { value: 0 }, uMetre: { value: this.M }, uHere: { value: new THREE.Vector2() }, ...SHEET }; this.lines = []; this.depth = fade(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), this.symbol); this._stood = '';
  }
  /** what of the board is a symbol: it shrinks away on the way down; lines and bands fade */
  adopt(list) {
    this.lines = [];
    for (const o of list) if (o.isInstancedMesh) { fade(o.material, this.symbol); if (o.castShadow) o.customDepthMaterial = this.depth; } else if (o.geometry?.attributes.aFoot) { fade(o.material, this.symbol, true); if (o.castShadow) o.customDepthMaterial = this.depthFooted ||= fade(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), this.symbol, true); } else if (o.material && !o.isSprite) { o.material.transparent = true; this.lines.push([o, o.material.opacity]); }
  }
  /** army: gfx/units.js's; spots: where the forts stand; colour(tid) -> the owner's */
  garrison(army, spots, colour) { Object.assign(this, { army, spots, colour }); this._stood = ''; army.crowd?.reach(this.M); if (this.castle) { this.group.remove(this.castle); this.castle.material.dispose(); this.castle.customDepthMaterial?.dispose(); this.castle = null; } }
  _castle(tid, camp) {
    const g = modelGeometry(this.army.epoch || 'welt', 'fort', 0), M = this.M, b = this.spots[tid].banner, { x, z } = this.earth.anchor;
    if (!this.castle) { this.castleU = { uTeam: { value: new THREE.Color() }, uFoot: { value: new THREE.Vector3() }, uSize: { value: 1 } }; this.castle = new THREE.Mesh(g, castleMaterial(this.U, this.castleU)); Object.assign(this.castle, { frustumCulled: false, castShadow: true, receiveShadow: true, renderOrder: 2, customDepthMaterial: castleMaterial(this.U, this.castleU, true) }); this.group.add(this.castle); }
    this.castle.geometry = g; this.castleU.uTeam.value.copy(this.colour(tid)); this.castleU.uFoot.value.set((b.x - x) * M, this.groundY(b.x, b.z) * M, (b.z - z) * M); this.castleU.uSize.value = this.army.S * camp * M;
  }
  /** the forts and the camps on the ground as it is seen now */
  _stand(c, moved) {
    const { army, spots } = this; if (!army?.crowd) return; const crowd = army.crowd;
    if (!c) { if (this._stood) { this._stood = ''; crowd.stand(1, 0, 0, 0, null); crowd.uniforms.uHide.value = -1; crowd.uniforms.uClear.value = 0; army.shadow.material.opacity = 1; if (this.castle) this.castle.visible = false; for (const g of army.parts()) g.visible = true; army.dirty = true; } return; }
    const e = this._eye; let tid = 0, best = Infinity; spots.forEach(({ banner: b }, i) => { const d = Math.hypot(b.x - e.x, b.z - e.z); if (d < best) { best = d; tid = i; } });
    const b = spots[tid].banner, near = c.d < CASTLE && army.epoch; this.home = tid; if (c.d < 3) this.earth.setFort(b.x, b.z, 10 * c.end * this.M);
    // the pieces stay until the men of this land stand there, however quickly one came; then nothing of the board is drawn any more
    for (const g of army.parts()) g.visible = !(c.d < 0.2 && near && crowd.shown[tid]);
    if (!moved) return; this._stood = 'yes'; army.shadow.material.opacity = 1 - smooth(0, 0.1, c.done);      // the blobs under the pieces go with them
    crowd.stand(c.camp, c.done, b.x, b.z, (x, z) => this.groundY(x, z), tid, [(b.x - this.earth.anchor.x) * this.M, (b.z - this.earth.anchor.z) * this.M]); crowd.uniforms.uHide.value = near ? tid : -1; crowd.uniforms.uClear.value = c.d * this.M < 60 ? (this.afoot ? 0.9 : 4.2) / this.M : 0; army.dirty = true;
    if (near) this._castle(tid, c.camp); if (this.castle) this.castle.visible = !!near;
  }
  /** all that is needed below, in steps of a few milliseconds */
  *_steps() {
    const base = this.land.near, earth = this.earth = new Earth(base, this.id, this.data, this.towns, this.rivers); yield* earth.survey(landModule(), this.X ||= new WebAssembly.Instance(landModule()).exports); this.ground = new Ground(earth, base.U, this.level > 1 ? 48 : 32); yield;
    this.group.add(this.ground.mesh); this.group.scale.setScalar(1 / earth.M);
    const G = this.ground.U; this.U = { uNow: { value: 0 }, uTrue: G.uTrue, uFlat: G.uFlat, uTall: G.uTall, uEyeM: G.uEyeM, uShade: G.uShade, uLift: G.uLift, uNight: G.uNight, uLens: { value: 1 }, ...SHEET }; foliage(); yield;      // uLens: how far from the eye things make room; on foot (gfx/walk.js) hardly at all
    const sp = base.plain, fp = base.detailed, pair = k => [sp[k], fp[k]], grown = {}; for (const [k, g] of wood()) { grown[k] = [...g, true]; yield; }
    const sorts = [
      { tile: 112, reach: 800, cap: 3600, fine: 190, sway: 0.006, dull: 0.9, kinds: { ...grown, palm: pair('palm'), rock: [boulder(1, 3), boulder(3, 3), true], slab: [boulder(1, 8), boulder(3, 8), true] }, sort: 0 },
      { tile: 260, reach: 3400, cap: 2600, dull: 0.8, kinds: { ...Object.fromEntries(['cottage', 'farm', 'barn', 'town'].map(k => [k, [homes[k](), null]])), church: [homes[OLD.includes(this.id) ? 'temple' : 'church'](), null] }, sort: 1 },
      { tile: 66, reach: 300, cap: 2600, shadow: false, kinds: { fence: [homes.fence(), null] }, sort: 2 },
      { tile: 9, reach: 70, cap: 9000, fine: 0, sway: 0.25, thin: 1, shadow: false, kinds: { tuft: [tuft(), null, true], bloom: [bloom(), null, true], stone: [boulder(1, 3), null, true] }, sort: 3 }];
    this.sorts = []; for (const o of sorts) { this.sorts.push(new Things(this, o)); yield; }
    this.rays = new Rays(this); yield;
    this.patrols = new Patrols(this, this.army?.epoch || 'welt'); yield;
    this.setAnchor(0, 0); this.built = true;
  }
  /** at once (the tests) */
  _build() { if (!this.built) for (const _ of this.steps ||= this._steps()); this.ready = true; }
  /** made ready beside the running game: the fields, the models, the shaders. Until then nobody comes below the board (Dive's limits): the old
   *  picture stands until the new one is complete. hurry(): somebody is on his way */
  async prepare(renderer, scene, camera, hurry = () => false) {
    this.X ||= (await WebAssembly.instantiate(landModule(), {})).exports; this.steps ||= this._steps(); while (!this.built && !this.disposed && !this.steps.next().done) await new Promise(r => setTimeout(r, hurry() ? 0 : 12)); if (this.disposed || !this.group.parent) return;
    const shown = this.group.visible, all = this.sorts.flatMap(s => s.meshes.flat()).filter(Boolean); this.group.visible = this.ground.mesh.visible = true; for (const m of all) m.mesh.visible = true; const bodies = Object.values(this.patrols.meshes).flat().filter(Boolean); for (const m of bodies) m.mesh.visible = true; for (const m of this.rays.meshes) m.visible = true; this._castle(0, 1);
    const done = renderer.compileAsync(this.group, camera, scene); for (const m of [...all, ...bodies]) m.mesh.visible = false; for (const m of this.rays.meshes) m.visible = false; this.castle.visible = false; this.group.visible = shown; await done; if (this.disposed || !this.group.parent) return;
    await settle(renderer); await warmShadows(renderer, this.group, camera, scene); await this.ground.ahead(renderer); if (this.disposed || !this.group.parent) return; this.ready = true;
  }
  setAnchor(x, z) { this.earth.setAnchor(x, z); this.group.position.set(x, 0, z); this.group.updateMatrixWorld(true); this.whole = true; for (const s of this.sorts) s.dirty = true; }
  /** 2: all, 1: fewer, 0: the ground alone */
  setLevel(l) { if (l === this.level) return; this.level = l; this.rich = [0, 0.4, 1][l]; if (!this.ready) return; for (const s of this.sorts) s.dirty = true; this._key = ''; }
  /** the board as it is above, for the small picture of a fight while the player is down here; -> what puts everything back */
  lend(scene, water, ...shown) {
    const { group, ground, symbol } = this, land = this.land.ground, f = scene.fog, was = [f.near, f.far, water.uniforms.uNear.value, water.uniforms.uFar.value, water.uniforms.uStay.value, symbol.uSymbol.value, symbol.uLow.value], seen = [group, land, water.mesh, water.bed, ...this.land.near.flora, ...shown].map(o => [o, o.visible]);
    for (const [o] of seen) o.visible = o !== group; f.near = water.uniforms.uNear.value = 60; f.far = water.uniforms.uFar.value = 400; water.uniforms.uStay.value = symbol.uSymbol.value = 1; symbol.uLow.value = 0;
    return () => { for (const [o, v] of seen) o.visible = v; [f.near, f.far, water.uniforms.uNear.value, water.uniforms.uFar.value, water.uniforms.uStay.value, symbol.uSymbol.value, symbol.uLow.value] = was; };
  }
  /** how near one may come at a place (units): not yet to the ground everywhere */
  floor(x, z) { return this.realm.floor / this.M; }
  /** the armies or the owners have changed */
  touch() { this._at = ''; }
  /** how much a castle and its camp have drawn together at the distance d */
  campAt(d) { return curves(d, this.M).camp; }
  /** units: above this there is no ground */
  get ceiling() { return Math.max(4, 6000 / this.M); }
  /** the height of what is seen at a place, in units */
  groundY(x, z) {
    const y = Math.max(0, this.land.near.hF(x, z)); if (!this.ready || !this.on) return y;
    const { flat, tall, true: t } = this.now, M = this.M; return y * flat + (t ? Math.max(0, this.earth.height(x * M, z * M)) * tall * t / M : 0);
  }
  /** is a square of `size` metres around (x, z) metres in the picture? */
  sees(x, z, size) { const M = this.M; _s.center.set(x / M, this._low + 8 / M, z / M); _s.radius = (size * 0.75 + 30) / M + this._room; return this._fr.intersectsSphere(_s); }

  /** once a frame, before the picture: the eye, how far from what it looks at; light: {sun, dir, sky} */
  tick(dt, camera, target, dist, light) {
    const down = dist < DOWN && this.ready; this.on = down; this._eye = camera.position; this.group.visible = down; this.land.ground.visible = !down;
    if (!down) { if (this.now.d !== 1e3) { this.now = curves(1e3, 2e4); if (this.ready && !this.aside) { for (const s of this.sorts) s.hide(); this.patrols.hide(); this.rays.hide(); } this._stand(null);      // aside: only for one picture (the board on the soldier's table, gfx/table.js)
      this._symbols(null); } this.busy = false; return; }
    const M = this.M, c = this.now = curves(dist, M), earth = this.earth, U = this.ground.U, e = camera.position; this._symbols(c);
    if (Math.hypot(e.x - earth.anchor.x, e.z - earth.anchor.z) > Math.max(1500 / M, Math.min(1, 10 * dist))) this.setAnchor(e.x, e.z);
    const ax = earth.anchor.x, az = earth.anchor.z; this.group.position.set(ax, 0, az);
    U.uTrue.value = c.true; U.uForm.value = c.form; U.uHue.value = c.hue; U.uFlat.value = c.flat; U.uTall.value = c.tall; U.uWander.value = c.true; this.U.uNow.value += dt; U.uTime.value = this.U.uNow.value; U.uEyeM.value.set((e.x - ax) * M, e.y * M, (e.z - az) * M);
    U.uFine.value = this.level > 1 ? 32 : 4; U.uTrees.value = U.uHouses.value = 0;
    const at = [e.x, e.y, e.z, dist, ax * dist, az * dist].map(v => (v / dist * 500).toFixed(0)).join(); this._stand(c, at !== this._at); this._at = at;
    const mid = 0.45; this.ground.place((e.x + (target.x - e.x) * mid - ax) * M, (e.z + (target.z - e.z) * mid - az) * M, dist * M); this.ground.mesh.visible = true;
    if (light) { U.uSunDir.value.copy(light.dir); U.uSunCol.value.copy(light.sun); U.uSkyCol.value.copy(light.sky); U.uNight.value = light.night || 0; }
    camera.updateMatrixWorld(); _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this._fr.setFromProjectionMatrix(_m); this._low = this.groundY(target.x, target.z); this._room = 40 / M + (this.swift ? 0.15 * dist : 0);
    const t0_ = performance.now(); this._troops(c, e, target, dist); this._last = Math.max(this._last, Math.min(1.5, performance.now() - t0_));
    if (!this.level || dist * M > 9000) { for (const s of this.sorts) { if (s.count || s.wait.length) s.hide(); s.share = 0; } this.rays.hide(); this.busy = this.patrols.busy; return; }
    // what stands on the ground: the tiles around the eye, made in slices
    const high = Math.max(0, e.y * M - Math.max(0, earth.height(e.x * M, e.z * M)) * c.tall * c.true - Math.max(0, earth.base.hF(e.x, e.z)) * M * c.flat), X = e.x * M, Z = e.z * M;
    const q = camera.quaternion, key = [Math.round(X / (0.5 + high * 0.04)), Math.round(Z / (0.5 + high * 0.04)), Math.round(Math.log2(high + 1) * 8), q.x.toFixed(2), q.y.toFixed(2), q.z.toFixed(2), this.level].join();
    const moved = key !== this._key; this._key = key;
    for (const s of this.sorts) { s.share = high > s.reach ? 0 : Math.sqrt(1 - (high / s.reach) ** 2); if (!s.share) { if (s.count || s.wait.length) s.hide(); } else if (moved) s.due = true; }
    // while the view zooms (swift) one sort a picture looks round and is filled, in turn; everything at once only when the anchor has moved, on which all places hang
    const all = !this.swift || this.whole; this.whole = false; for (let k = 0; k < this.sorts.length; k++) { this._turn = (this._turn + 1) % this.sorts.length; const s = this.sorts[this._turn]; if (s.share && (s.due || s.dirty)) break; }
    this.sorts.forEach((s, i) => { if (s.due && s.share && (all || i === this._turn)) { s.due = false; s.look(X, Z, s.share); } });
    this.rays.tick(X, Z, high, moved, camera.fov);
    U.uTrees.value = this.sorts[0].share ? this.sorts[0].edge : 0; U.uHouses.value = this.sorts[1].share ? this.sorts[1].edge : 0;
    const until = performance.now() + this.slice - this._last; let more = true;
    while (more && performance.now() < until) { more = false; for (const s of this.sorts) if (s.share && s.work()) { more = true; if (performance.now() > until) break; } }
    this.busy = this.patrols.busy || this.sorts.some(s => s.wait.length + s.asked.size > 0); const t0 = performance.now();
    // into the buffers: one sort a frame, unless the view itself has moved; what that took is taken off the next slice
    this.sorts.forEach((s, i) => { if (s.share && s.dirty && (i === this._turn || all && (moved || this.swift || !this.busy))) s.fill(X, e.y * M, Z, s.share); }); this._last = Math.min(1.5, performance.now() - t0);
  }
  /** the squads in the country (gfx/patrols.js): which ones, when the eye has moved; where they are, every time */
  _troops(c, e, target, dist) {
    const p = this.patrols, M = this.M, share = this.level ? 1 - smooth(4, 9, dist) : 0; if (!share || !this.army?.state) { if (p.count) p.hide(); return; }
    p.rich = this.level > 1 ? 1 : 0.45; p._equip(this.army.epoch); const x = (e.x + target.x) / 2 * M, z = (e.z + target.z) / 2 * M, high = e.y * M, key = [Math.round(x / (dist * M * 0.12)), Math.round(z / (dist * M * 0.12)), Math.round(Math.log2(dist) * 5)].join();
    const now = performance.now(); if (key !== this._squads && !p.search && (!p.count || !(now - this._looked < 150))) { this._squads = key; this._looked = now;      // (while the view flies, some six times a second)
      p.look(x, z, 0, 14 * dist * M + 4000); }
    const until = performance.now() + this.slice * 0.6; while (performance.now() < until && p.work()); p.fill(c, e.x * M, high, e.z * M, share);
  }
  _symbols(c) {
    const v = c ? c.symbol : 1, l = c ? c.line : 1, S = this.symbol; S.uLow.value = c ? 1 : 0; if (c) S.uHere.value.set(this.earth.anchor.x, this.earth.anchor.z); if (S.uSymbol.value === v && this._lines === l) return; S.uSymbol.value = v; this._lines = l;
    for (const [o, opacity] of this.lines) { o.material.opacity = opacity * l; o.visible = l > 0; o.position.y = c ? -0.28 * (1 - c.flat) : 0; } for (const o of this.land.near.flora) o.visible = v > 0;
  }
  /** the heights of this picture, before it is drawn: everything below the board stands on them */
  /** the graphics card was away: what had been worked out on it is gone */
  anew() { if (this.ground) this.ground._drawn = ''; }
  paint(renderer) { if (this.on) this.ground.paint(renderer, Math.round((this._low || 0) * this.M)); }
  /** are trees or houses still to come? (the squads move anyway) */
  get growing() { return this.sorts.some(s => s.share && (s.dirty || s.due || s.wait.length + s.asked.size > 0)); }
  /** for the layer of what stands (gfx/still.js): the ground, the castle, houses and fences; and what moves: squads, grass, and trees once their swaying is more than
   *  a pixel. px: pixels a metre has in the picture */
  split(px) {
    const of = list => list.flatMap(s => s.meshes.flat()).filter(Boolean).map(m => m.mesh), [wood, homes, fences, grass] = this.sorts, sways = px > 2;
    return { stands: [this.ground.mesh, this.castle, ...of([homes, fences]), ...sways ? [] : of([wood])].filter(Boolean), moves: [...of([grass]), ...sways ? of([wood]) : [], ...Object.values(this.patrols.meshes).flat().filter(Boolean).map(m => m.mesh), ...this.rays.meshes] };
  }
  /** is there water at a place (units)? */
  wet(x, z) { const M = this.M; return this.earth.height(x * M, z * M) < 0.5 || this.earth.cover(x * M, z * M).river < 20; }
  /** right before the picture: the shadow map as the things near the anchor see it; r: its half width in units */
  shade(sun, r) { if (this.on && this.ready) { this.U.uShade.value.multiplyMatrices(sun.shadow.matrix, this.group.matrixWorld); this.U.uLift.value = r * this.M * 0.004; } }
  stats() { return { tris: this.on && this.ready ? Math.round(this.ground.tris + this.sorts.reduce((a, s) => a + s.tris, 0) + this.patrols.tris) : 0, squads: this.ready ? this.patrols.squads : 0, men: this.ready ? this.patrols.count : 0, things: this.ready ? this.sorts.map(s => s.count) : [], wait: this.ready ? this.sorts.map(s => s.wait.length) : [], M: this.M }; }
  dispose() { this.disposed = true; this.depth.dispose(); this.castle?.material.dispose(); this.castle?.customDepthMaterial?.dispose(); this.patrols?.dispose(); this.rays?.dispose(); this.ground?.dispose(); this.earth?.dispose(); for (const s of this.sorts || []) s.dispose(); }
}
