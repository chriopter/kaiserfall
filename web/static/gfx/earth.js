// The earth in its true measure: what lies under the board once the camera goes down. Not a survey: only the coasts, the
// great heights and the towns' places are the map's; all that is finer is invented, from the place alone, the same at every visit.
//
//   the map (gfx/terrain.js): coast, heights, kinds ─┐
//   noise in octaves, 16 km ─▶ half a metre ─────────┴▶ height(x, z) in metres ─▶ below 0 is water: so coasts, lakes and beaches
//   villages on a loose lattice, roads between them, fields around them, woods from a noise ─▶ cover(x, z)
//
//   Both are written twice, here in JavaScript (what stands on the ground, the camera, a click) and in GLSL (what is seen).
//   They agree because the noise is of whole numbers: the same lattice, the same hash.
//
//   Exactness: a float holds 7 digits, the board is 5000 km wide. So everything near is in metres from an anchor close to the
//   camera; the anchor's own place goes to the shader as lattice cell (whole number) + rest, worked out here in doubles.
//
//   The ground is one mesh of nested rings, each twice as coarse as the one inside it, around the camera; a vertex on its way
//   out slides onto the coarser lattice, and octaves finer than the ring can carry fade into the shading: no seam, no pop.
//
// === noise ===  === earth ===  === shader ===  === ground ===
import * as THREE from '../vendor/three.module.min.js';
import { clamp, smooth } from './geo.js?v=15';
import { KIND, OUTLAND, groundMaterial } from './ground.js?v=1';
import { CLIMATE, TONE, realm } from './realm.js';
import { Scape } from './scape.js';

// === noise ===
const RINGS = 12;                                        // nested rings of the ground
const STREAMS = 12;                                      // pieces of rivers the shader knows at once
export const OCT = 16, LONGEST = 16000, VILLAGE = 3200;
const COS = Array.from({ length: OCT }, (_, i) => Math.cos(i * 2.4)), SIN = Array.from({ length: OCT }, (_, i) => Math.sin(i * 2.4)), WAVE = Array.from({ length: OCT }, (_, i) => LONGEST / 2 ** i);
/** a hash of a cell and a seed -> 32 bits */
export function bits(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1103515245)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
/** how steep the waves of an octave are: [on the plain, in the mountains] */
const STEEP = Array.from({ length: OCT }, (_, i) => [[0.006, 0.11], [0.010, 0.19], [0.052, 0.27], [0.056, 0.22], [0.062, 0.15], [0.056, 0.045], [0.038, 0.04], [0.022, 0.035], [0.014, 0.03], [0.010, 0.03], [0.010, 0.04], [0.012, 0.045]][i] || [0.02, 0.03]);

/** the octave whose zero lines are the lowlands' valleys: a brook runs in each, hills lie between */
const VALE = 2, BROOK = 2.2;
/** craters: pits with a raised rim, in three sizes, each in its own net; -> metres */
export const PITS = [2400, 520, 110];
const GULLY = [1400, 640, 290, 130], CREST = 5;           // the gullies water cuts into a slope, metres apart; the octaves below CREST make the ranges
export const BLOCK = 66, LOTS = 9, PARISH = 430;          // a town's block (metres), houses around it; a group of fields that lie one way

// === earth ===
const CROP = TONE.crop;
const RIVER = 130;                                       // metres from a river's middle to its bank

export class Earth {
  /** base: what gfx/terrain.js knows of the map (land.near); id, theme: the map's; towns: [{x, z}] in units */
  constructor(base, id, data, towns = [], rivers = []) {
    const { fw, fh, real } = base, at = this.realm = realm(id, data), M = this.M = at.metres; this.top = at.top;
    Object.assign(this, { base, bare: at.bare, theme: data?.theme || null, fort: null, anchor: { x: 0, z: 0 } });
    this.coast = real ? { px: real.coast, w: real.nw, h: real.nh, step: 1, at: 0 } : { px: base.fieldPx, w: fw, h: fh, step: 4, at: 3 };
    this.towns = towns.map((t, i) => ({ x: t.x * M, z: t.z * M, r: Math.min(1500 + 1400 * bits(i, 5, 9) / 4294967296, M * 0.4) }));
    this.reach = Math.min(6000, M * 0.4);
    this.rivers = M < 1500 ? [] : rivers.flatMap(r => r.points.slice(1).map((b, i) => [r.points[i].x * M, r.points[i].z * M, b.x * M, b.z * M])); this.streams = [];
  }
  /** what the map knows, as fields to ask; X: an instance of land.wasm, wasm: its module (gfx/scape.js) */
  *survey(wasm, X) {
    const { base, M, top, coast } = this, { fw, fh, R, x0, z0, nw, nh, STEP, real } = base, clim = new Uint8Array(base.kinds.length * 4), names = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [v, k]));
    base.kinds.forEach((k, i) => clim.set(CLIMATE[names[k]], i * 4)); yield;
    // on a real map the board calls high land rock or snow; here the height itself says that, so those nodes take the climate of the low land around them
    if (!this.theme) { const high = Uint8Array.from(base.kinds, (k, i) => (k === KIND.rock || k === KIND.snow) && base.heights[i] > 1.2 ? 1 : 0);
      for (let n = 0; n < 40 && high.includes(1); n++) { const was = high.slice(); for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) { const k = j * nw + i; if (!was[k]) continue; let m = 0; const s = [0, 0, 0, 0]; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const q = k + b * nw + a; if (i + a < 0 || i + a >= nw || j + b < 0 || j + b >= nh || was[q] || base.kinds[q] === KIND.beach) continue; m++; for (let e = 0; e < 4; e++) s[e] += clim[q * 4 + e]; } if (m) { for (let e = 0; e < 4; e++) clim[k * 4 + e] = s[e] / m; high[k] = 0; } } }
      high.forEach((v, i) => { if (v) clim.set(CLIMATE.wood, i * 4); }); yield; }
    this.scape = new Scape(wasm, X, { fw, fh, R, x0, z0, nw, nh, STEP, M, top, reach: this.reach, bare: this.bare, craters: this.realm.craters, cw: coast.w, ch: coast.h, cstep: coast.step, cat: coast.at,
      high: real?.high || null, clim, coast: coast.px, towns: Float64Array.from(this.towns.flatMap(t => [t.x, t.z, t.r])), crop: Float64Array.from(CROP.flat()) }); do yield; while (!this.scape.ready);
    this.elevTex = this._tex(this.scape.elev(fw * fh), fw, fh, THREE.FloatType, THREE.NearestFilter); this.climTex = this._tex(this.scape.clim(nw * nh), nw, nh, THREE.UnsignedByteType, THREE.LinearFilter); yield;
  }
  _tex(px, w, h, type, filter) { const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, type); t.minFilter = t.magFilter = filter; t.needsUpdate = true; return t; }
  /** metres to the coast, inland positive, as the map has it */
  shore(x, z) { return this.scape.X.scape_shore(x, z); }
  /** the ground's height in metres at a place in metres (below 0: under water), level at the castle */
  height(x, z) { return this.scape.X.scape_height(x, z); }
  /** what grows or stands at a place: {forest: > 0 inside a wood, town: the town or village around it, sweep: how deep in it (0 rim .. 1 middle), road, brook, river: metres
   *  to them, farm: > 0 among fields, wood, arid, cold: 0 .. 1} */
  cover(x, z) { return this.scape.cover(x, z); }
  /** the next road between two villages, or null */
  way(x, z) { return this.scape.way(x, z); }
  /** a place on it, u: 0 .. 1 */
  road(way, u) { return this.scape.road(way, u); }
  /** the shader's uniforms that hang on the anchor */
  uniforms() {
    const { base, M, coast } = this;
    return this.U ||= {
      uM: { value: M }, uAnchor: { value: new THREE.Vector2() }, uOct: { value: Array.from({ length: OCT }, () => new THREE.Vector4()) }, uCell: { value: new Int32Array(OCT * 2) },
      uElev: { value: this.elevTex }, uElevI: { value: new Int32Array(2) }, uElevF: { value: new THREE.Vector3() }, uCoastI: { value: new Int32Array(2) }, uCoastF: { value: new THREE.Vector3() }, uReach: { value: this.reach },
      uClim: { value: this.climTex }, uClimAt: { value: new THREE.Vector4(1 / base.STEP / base.nw, 1 / base.STEP / base.nh, (0.5 - base.x0 / base.STEP) / base.nw, (0.5 - base.z0 / base.STEP) / base.nh) },
      uBoard: { value: new THREE.Vector4(base.x0, base.z0, base.fw / base.R, base.fh / base.R) }, uFarMap: { value: base.real?.far || null }, uHasFar: { value: base.real?.far ? 1 : 0 },
      uStream: { value: Array.from({ length: STREAMS }, () => new THREE.Vector4()) }, uStreams: { value: 0 },
      uFort: { value: new THREE.Vector4(0, 0, 0, 0) }, uVil: { value: new Int32Array(2) }, uVilF: { value: new THREE.Vector2() }, uCity: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uNet: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uNetI: { value: new Int32Array(4) }, uTile: { value: [64, 11, 1.7, 0.31, 730, 8300].map(() => new THREE.Vector2()) }, uTurned: { value: [64, 11].map(() => new THREE.Vector2()) }, uBare: { value: this.bare ? 1 : 0 }, uPits: { value: this.realm.craters }, uSea: { value: ['water', 'lava', 'void'].indexOf(this.realm.sea) }, uSoil: { value: this.realm.soil }, uPitI: { value: new Int32Array(6) }, uPitF: { value: [0, 1, 2].map(() => new THREE.Vector2()) }, uCutI: { value: new Int32Array(8) }, uCutF: { value: GULLY.map(() => new THREE.Vector2()) }, uWander: { value: 1 },
    };
  }
  /** everything near is measured from here (units) */
  setAnchor(x, z) {
    const { base, M, coast } = this, U = this.uniforms(), X = x * M, Z = z * M, split = (v, I, k) => { const i = Math.floor(v); I[k] = i; return v - i; };
    this.anchor.x = x; this.anchor.z = z; U.uAnchor.value.set(x, z);
    for (let i = 0; i < OCT; i++) { const k = 1 / WAVE[i], u = (COS[i] * X + SIN[i] * Z) * k, v = (COS[i] * Z - SIN[i] * X) * k; U.uOct.value[i].set(split(u, U.uCell.value, i * 2), split(v, U.uCell.value, i * 2 + 1), COS[i] * k, SIN[i] * k); }
    U.uElevF.value.set(split((x - base.x0) * base.R, U.uElevI.value, 0), split((z - base.z0) * base.R, U.uElevI.value, 1), base.R / M);
    const cs = coast.w / base.fw * base.R; U.uCoastF.value.set(split((x - base.x0) * cs, U.uCoastI.value, 0), split((z - base.z0) * cs, U.uCoastI.value, 1), cs / M);
    U.uVilF.value.set(split(X / VILLAGE, U.uVil.value, 0), split(Z / VILLAGE, U.uVil.value, 1));
    [64, 11].forEach((t, i) => { const u = (0.8 * X - 0.6 * Z) / t / 1.37, v = (0.6 * X + 0.8 * Z) / t / 1.37; U.uTurned.value[i].set(u - Math.floor(u), v - Math.floor(v)); });
    [64, 11, 1.7, 0.31, 730, 8300].forEach((t, i) => U.uTile.value[i].set(X / t - Math.floor(X / t), Z / t - Math.floor(Z / t)));
    GULLY.forEach((t, i) => U.uCutF.value[i].set(split(X / t, U.uCutI.value, i * 2), split(Z / t, U.uCutI.value, i * 2 + 1)));
    PITS.forEach((t, i) => U.uPitF.value[i].set(split(X / t, U.uPitI.value, i * 2), split(Z / t, U.uPitI.value, i * 2 + 1)));
    [BLOCK, PARISH].forEach((t, i) => U.uNet.value[i].set(split(X / t, U.uNetI.value, i * 2), split(Z / t, U.uNetI.value, i * 2 + 1), 0, 0));
    const by = this.towns.map((t, i) => [Math.hypot(t.x - X, t.z - Z), t, i]).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < 3; i++) { const t = by[i]?.[1]; t ? U.uCity.value[i].set(t.x - X, t.z - Z, t.r, by[i][2] * 0.7 % 1.5) : U.uCity.value[i].set(0, 0, 0, 0); }
    const apart = ([ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, t = clamp(((X - ax) * dx + (Z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(X - ax - dx * t, Z - az - dz * t); };
    this.streams = this.rivers.map(r => [apart(r), r]).filter(r => r[0] < 4 * M).sort((a, b) => a[0] - b[0]).slice(0, STREAMS).map(r => r[1]); U.uStreams.value = this.streams.length; this.scape.tell({ streams: Float64Array.from(this.streams.flat()) });
    this.streams.forEach(([ax, az, bx, bz], i) => U.uStream.value[i].set(ax - X, az - Z, bx - X, bz - Z));
    this._fort();
  }
  /** the castle whose ground is level: x, z in units, r in metres */
  setFort(x, z, r) { const X = x * this.M, Z = z * this.M; if (this.fort?.x === X && this.fort?.z === Z) return; this.fort = { x: X, z: Z, r, h: Math.max(3, this.scape.X.scape_wild(X, Z)) }; this.scape.tell({ fort: this.fort }); this._fort(); }
  _fort() { const f = this.fort; if (f) this.uniforms().uFort.value.set(f.x - this.anchor.x * this.M, f.z - this.anchor.z * this.M, f.r, f.h); }
  dispose() { this.scape.dispose(); this.elevTex.dispose(); this.climTex.dispose(); }
}

// === shader ===
const f = v => v.toFixed(5), vec = c => `vec3(${c.map(f).join(', ')})`;
/** GLSL: the same functions as above; p: metres from the anchor. earth(p, shortest, slope): the height with the waves that are longer than `shortest`, fading */
export const EARTH = `
  uniform float uM, uReach, uBare, uWander, uPits, uSoil; uniform int uSea; uniform ivec2 uPitI[3], uCutI[4]; uniform vec2 uPitF[3], uCutF[4]; uniform vec2 uAnchor, uVilF, uTile[6], uTurned[2]; uniform vec4 uOct[${OCT}], uFort, uCity[3]; uniform ivec2 uCell[${OCT}], uElevI, uCoastI, uVil; uniform vec3 uElevF, uCoastF;
  uniform highp sampler2D uElev; uniform sampler2D uCoast, uClim; uniform vec4 uClimAt, uBoard; uniform sampler2D uFarMap; uniform float uHasFar; uniform vec4 uStream[${STREAMS}]; uniform int uStreams;
  const vec2 STEEP[${OCT}] = vec2[${OCT}](${STEEP.map(s => `vec2(${s.map(f).join(', ')})`).join(', ')});
  uint bits(ivec2 c, int s) { uint h = uint(c.x) * 374761393u + uint(c.y) * 668265263u + uint(s) * 1103515245u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
  float chance(ivec2 c, int s) { return float(bits(c, s) >> 8) / 16777216.0; }
  vec2 way(uint h) { return vec2(float(h & 65535u), float(h >> 16)) / 32767.5 - 1.0; }
  /** .x: the noise, .yz: its slope */
  vec3 octave(int i, int seed, vec2 p) {
    vec4 o = uOct[i]; vec2 q = o.xy + vec2(o.z * p.x + o.w * p.y, o.z * p.y - o.w * p.x), b = floor(q), w = q - b; ivec2 c = uCell[i] + ivec2(b);
    vec2 g0 = way(bits(c, seed)), g1 = way(bits(c + ivec2(1, 0), seed)), g2 = way(bits(c + ivec2(0, 1), seed)), g3 = way(bits(c + ivec2(1, 1), seed));
    float va = dot(g0, w), vb = dot(g1, w - vec2(1.0, 0.0)), vc = dot(g2, w - vec2(0.0, 1.0)), vd = dot(g3, w - 1.0), k = va - vb - vc + vd;
    vec2 u = w * w * w * (w * (w * 6.0 - 15.0) + 10.0), du = 30.0 * w * w * (w * (w - 2.0) + 1.0);
    vec2 g = g0 + u.x * (g1 - g0) + u.y * (g2 - g0) + u.x * u.y * (g0 - g1 - g2 + g3) + du * (u.yx * k + vec2(vb, vc) - va);
    return vec3(va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k, o.z * g.x - o.w * g.y, o.w * g.x + o.z * g.y);
  }
  void weights(float a, out vec3 w, out vec3 d) { w = vec3((1.0 - a) * (1.0 - a) * 0.5, 0.5 + a - a * a, a * a * 0.5); d = vec3(a - 1.0, 1.0 - 2.0 * a, a); }
  /** metres to the coast, inland positive: the map's */
  float coastAt(vec2 p) {
    vec2 t = uCoastF.xy + p * uCoastF.z, b = floor(t); ivec2 c = uCoastI + ivec2(b), top = textureSize(uCoast, 0) - 1; vec3 X, Y, d; weights(t.x - b.x, X, d); weights(t.y - b.y, Y, d);
    float s = 0.0; for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) s += X[i] * Y[j] * texelFetch(uCoast, clamp(c + ivec2(i - 1, j - 1), ivec2(0), top), 0).a;
    vec2 w = uAnchor + p / uM - uBoard.xy, rim = min(w, uBoard.zw - w); float in_ = smoothstep(0.0, 4.0, min(rim.x, rim.y));      // beyond the board: the world around it
    if (in_ < 1.0) s = mix(uHasFar > 0.5 ? texture2D(uFarMap, (w + 110.0) / (uBoard.zw + 220.0)).a * 2.0 - 0.5 : 0.0, s, in_);
    return (s - 0.5) * uM;
  }
  /** height above the sea, how broken the land is, its slope */
  vec4 heightAt(vec2 p) {
    vec2 t = uElevF.xy + p * uElevF.z, b = floor(t); ivec2 c = uElevI + ivec2(b), top = textureSize(uElev, 0) - 1; vec3 X, Y, dX, dY; weights(t.x - b.x, X, dX); weights(t.y - b.y, Y, dY);
    vec4 s = vec4(0.0); for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) { vec2 e = texelFetch(uElev, clamp(c + ivec2(i - 1, j - 1), ivec2(0), top), 0).rg; s += vec4(X[i] * Y[j] * e, e.r * vec2(dX[i] * Y[j], X[i] * dY[j]) * uElevF.z); }
    return s;
  }
  vec4 climate(vec2 p) { return texture2D(uClim, (uAnchor + p / uM) * uClimAt.xy + uClimAt.zw); }
  float pit(vec2 p, int n, float size) {
    vec2 q = uPitF[n] + p / size, b = floor(q); ivec2 c = uPitI[n] + ivec2(b); float h = 0.0;
    for (int k = 0; k < 9; k++) { ivec2 o = ivec2(k % 3 - 1, k / 3 - 1); uint e = bits(c + o, 151 + n); float R = float((e >> 20) & 255u) / 255.0; R = 0.10 + 0.22 * R * R; float d = length(q - b - vec2(o) - 0.3 - 0.4 * vec2(float(e & 1023u), float((e >> 10) & 1023u)) / 1023.0) / R; if ((e >> 28) < 11u && d < 1.8) { float m = 1.0 - (d - 1.0) / 0.8; h += R * size * 0.24 * (d < 1.0 ? d * d - 0.72 : 0.28 * m * m); } }
    return h;
  }
  float pits(vec2 p, float shortest) { float h = 0.0; if (uPits <= 0.0) return h; ${PITS.map((s, n) => `if (shortest < ${f(s * 0.6)}) h += pit(p, ${n}, ${f(s)}) * (1.0 - smoothstep(${f(s * 0.3)}, ${f(s * 0.6)}, shortest));`).join(' ')} return h * uPits; }
  float dunes(vec2 p, float dry) { if (dry <= 0.6 || uBare > 0.5) return 0.0; float o = octave(5, 130, p).x + 0.35 * octave(7, 131, p).x; return smoothstep(0.62, 0.9, dry) * 34.0 * (1.0 - sqrt(o * o + 0.0016) * 1.9) * smoothstep(-0.15, 0.25, octave(2, 132, p).x); }
  float smoother(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
  /** one wave more on h (height .x, slope .yz) */
  float brook(vec2 p) { vec3 o = octave(${VALE}, 1, p); return abs(o.x) / max(1e-6, length(o.yz)); }
  void wave(int i, vec2 p, float rough, float calm, float share, inout vec3 h, inout float keen) {      // keen: how much of the next range's detail stands here
    float len = ${f(LONGEST)} / float(1 << i), s = mix(STEEP[i].x, STEEP[i].y, rough) * calm * share; vec3 o = octave(i, 1, p);
    float a = len * s / (1.0 + 2.5 * dot(h.yz, h.yz)), r = i < ${CREST} ? rough : 0.0, q = sqrt(o.x * o.x + 0.0009); vec2 v = i == ${VALE} ? vec2(1.8 * q - 0.45, 1.8 * o.x / q) : vec2(o.x, 1.0);
    if (r > 0.0) { float e = sqrt(o.x * o.x + 0.0025), t = 1.0 - 1.45 * e; v = mix(v, vec2(t * t - 0.45, -2.9 * t * o.x / e) * keen, r); keen = clamp(t * t * 1.3, 0.15, 1.0); }
    h += a * vec3(v.x, v.y * o.yz);
  }
  vec3 furrow(vec2 p, vec2 dir, int n, float size) {
    vec2 q = uCutF[n] + p / size, b = floor(q); ivec2 c = uCutI[n] + ivec2(b); float sum = 0.0, lean = 0.0, all = 1e-6;
    for (int k = 0; k < 9; k++) { ivec2 o = ivec2(k % 3 - 1, k / 3 - 1); uint e = bits(c + o, 171 + n); vec2 d = q - b - vec2(o) - 0.3 - 0.4 * vec2(float(e & 1023u), float((e >> 10) & 1023u)) / 1023.0; float w = max(0.0, 1.0 - dot(d, d) / 1.5625), t = dot(d, dir) * 6.2831853; w *= w; sum += w * cos(t); lean -= w * sin(t); all += w; }
    return vec3(sum, lean * 6.2831853 / size * dir) / all;
  }
  /** the gullies down a slope, finer into coarser; part: how much of each is wanted */
  void cut(vec2 p, float rough, float calm, vec4 part, inout vec3 h) {
    if (rough <= 0.1) return; const float SIZE[4] = float[4](${GULLY.map(f).join(', ')});
    for (int n = 0; n < 4; n++) { if (part[n] <= 0.0) continue; float steep = length(h.yz), a = SIZE[n] * 0.065 * part[n] * smoothstep(0.1, 0.5, rough) * smoothstep(0.06, 0.35, steep) * calm; if (a > 0.0) h += a * furrow(p, vec2(-h.z, h.y) / (steep + 0.05), n, SIZE[n]); }
  }
  float lane(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return distance(p, a + d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
  float river(vec2 p) {
    if (uStreams == 0) return 1e6; vec2 q = p + 2600.0 * vec2(octave(1, 35, p).x, octave(1, 37, p).x) + 420.0 * vec2(octave(4, 36, p).x, octave(4, 38, p).x); float d = 1e6;
    for (int i = 0; i < uStreams; i++) d = min(d, lane(q, uStream[i].xy, uStream[i].zw)); return d;
  }
  float level(vec2 p) { return uFort.z > 0.0 ? smoother((distance(p, uFort.xy) - uFort.z) / (2.0 * uFort.z)) : 1.0; }
  vec3 earth(vec2 p, float shortest, out vec2 ground) {                       // ground: how broken, how far from the shore (what wave() wants)
    vec4 e = heightAt(p); float c = coastAt(p), ramp = smoother(c / uReach); ground = vec2(e.y, 0.35 + 0.65 * ramp);
    vec3 h = vec3((c < 0.0 ? c * 0.012 : min(c * 0.006, 12.0)) + e.x * ramp * (1.0 - 0.30 * e.y), e.zw * ramp);
    float keen = 1.0, ramped = ground.y; vec4 far_ = smoothstep(1.0, 2.0, vec4(${GULLY.map(f).join(', ')}) / shortest);
    for (int i = 0; i < ${OCT}; i++) { float len = ${f(LONGEST)} / float(1 << i), share = smoothstep(1.0, 2.0, len / shortest); if (i == ${CREST}) cut(p, ground.x, ramped * uWander, far_, h); if (share <= 0.0) { if (i < ${CREST}) cut(p, ground.x, ramped * uWander, far_, h); break; } wave(i, p, ground.x, ground.y * uWander, share, h, keen); if (i == ${VALE}) ground.y *= 0.2 + 0.8 * smoothstep(15.0, 260.0, brook(p)); }
    if (uPits > 0.0 || climate(p).y > 0.6) {                                    // pits and dunes, with the slope they make
      float e = max(shortest * 0.3, 1.5), dry = climate(p).y; vec3 q; for (int k = 0; k < 3; k++) { vec2 o = p + vec2(k == 1 ? e : 0.0, k == 2 ? e : 0.0); float v = pits(o, shortest) + (shortest < 400.0 ? dunes(o, dry) : 0.0); if (k == 0) q.x = v; else if (k == 1) q.y = (v - q.x) / e; else q.z = (v - q.x) / e; } h += q * ramp * uWander;
    }
    float inland = smoother((c - uReach * 0.3) / (uReach * 0.9)), up = sqrt(h.x * h.x + 900.0); h = vec3(mix(h.x, 0.5 * (h.x + up), inland), h.yz * mix(1.0, 0.5 + 0.5 * h.x / up, inland));
    if (shortest < 400.0) h.x -= 9.0 * inland * (1.0 - smoothstep(${f(RIVER * 0.7)}, ${f(RIVER * 2.2)}, river(p)));
    float l = level(p); return l < 1.0 ? vec3(mix(uFort.w, h.x, l), h.yz * l) : h;
  }
  vec4 site(ivec2 at) {                                                      // metres from the anchor, the radius (0: none), the turn of its lanes
    uint h = bits(uVil + at, 21); vec2 j = 0.2 + 0.6 * vec2(float(h & 1023u), float((h >> 10) & 1023u)) / 1023.0;
    return vec4((vec2(at) + j - uVilF) * ${f(VILLAGE)}, ((h >> 20) & 15u) < 11u ? 110.0 + 1.5 * float((h >> 24) & 15u) * float((h >> 24) & 15u) : 0.0, float(h >> 28) * 0.1);
  }
  /** the land's use: town (xy its middle, z radius, w turn), into (how deep in it), road (metres), far (metres to the village) */
  void use(vec2 p, float px, out vec4 town, out float into, out float road, out float far) {
    vec2 w = p + 90.0 * vec2(octave(4, 31, p).x, octave(4, 32, p).x); ivec2 c = ivec2(floor(uVilF + w / ${f(VILLAGE)})); vec4 s[16]; town = vec4(0.0); far = 1e9; road = 1e9;
    for (int k = 0; k < 16; k++) { s[k] = site(c + ivec2(k % 4 - 1, k / 4 - 1)); float d = distance(w, s[k].xy); if (s[k].z > 0.0 && d < far) { far = d; town = s[k]; } }
    if (px < 60.0) for (int k = 0; k < 16; k++) {
      uint h = bits(uVil + c + ivec2(k % 4 - 1, k / 4 - 1), 22);
      if (k % 4 < 3 && (h & 15u) < 12u) road = min(road, lane(w, s[k].xy, s[k + 1].xy)); if (k < 12 && ((h >> 4) & 15u) < 12u) road = min(road, lane(w, s[k].xy, s[k + 4].xy));
    }
    into = town.z > 0.0 ? 1.0 - far / town.z : -1.0;
    for (int k = 0; k < 3; k++) if (uCity[k].z > 0.0) { float d = 1.0 - distance(w, uCity[k].xy) / uCity[k].z; if (d > into && d > -0.3) { into = d; town = uCity[k]; } }
  }
  float woods(vec2 p, vec4 cl, float into, float px) { return 0.8 * octave(1, 40, p).x + octave(3, 41, p).x * (1.0 - smoothstep(300.0, 900.0, px)) + 0.55 * octave(5, 42, p).x * (1.0 - smoothstep(80.0, 220.0, px)) + 0.3 * octave(7, 43, p).x * (1.0 - smoothstep(20.0, 60.0, px)) + (cl.x - 0.36) * 1.1 - 0.9 * smoothstep(-0.7, -0.1, into + 0.8 * octave(5, 70, p).x) - cl.y * 0.5 - uBare * 9.0 - (uFort.z > 0.0 ? 3.0 * (1.0 - smoother((distance(p, uFort.xy) * (1.0 + 0.7 * octave(5, 44, p).x + 0.35 * octave(7, 45, p).x) - uFort.z * 1.2) / uFort.z)) : 0.0); }
`;

/** the shadow on what stands far from the world's origin: reckoned from the anchor, or it would shake */
export const SHADE = `#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  vDirectionalShadowCoord[0] = uShade * vec4(transformed + objectNormal * uLift, 1.0);
#endif`;

/** the uniforms of the sheet of heights: one for everybody, also for materials made before anyone went below the board */
export const SHEET = { uHigh: { value: null }, uRing: { value: Array.from({ length: RINGS }, () => new THREE.Vector3(0, 0, 1)) }, uMid: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uHalf: { value: 48 }, uBase: { value: 0 } };
/** GLSL: the ground exactly as it is drawn, for the mesh itself and for all that stands on it. uHigh: every ring's corners, reckoned once whenever the eye
 *  has moved (Ground.paint): x the height in metres over uBase, y the earth's own, zw its slope. groundAt(p): the height of the triangle drawn at p */
export const HIGH = `
  uniform highp sampler2D uHigh; uniform vec3 uRing[${RINGS}]; uniform vec2 uMid; uniform float uFirst, uHalf, uBase;
  float slideAt(vec2 at, int r) { vec2 o = abs(at - uMid) / (uHalf * uRing[r].z); float s = clamp((max(o.x, o.y) - 0.6) / 0.3, 0.0, 1.0); return r == 0 ? max(s, uFirst) : s; }
  vec2 slid(vec2 ij, int r) { vec2 at = uRing[r].xy + ij * uRing[r].z; return at - (ij - 2.0 * floor(ij * 0.5)) * uRing[r].z * slideAt(at, r); }
  ivec2 cornerAt(vec2 ij, int r) { int side = int(2.0 * uHalf + 1.5); return ivec2(ij + uHalf + 0.5) + ivec2(r % 4, r / 4) * side; }
  float corner(vec2 ij, int r) { return texelFetch(uHigh, cornerAt(ij, r), 0).x; }
  float groundAt(vec2 p) {
    int r = 0; vec2 q; for (; r < ${RINGS - 1}; r++) { q = (p - uRing[r].xy) / uRing[r].z; if (max(abs(q.x), abs(q.y)) < uHalf) break; }
    q = clamp((p - uRing[r].xy) / uRing[r].z, -uHalf, uHalf - 0.001); float s = slideAt(p, r); vec2 e = 2.0 * floor(q * 0.5), x = q - e;      // the corners have slid towards the next ring's: that is taken back
    x = mix(x / max(1.0 - s, 1e-4), 1.0 + (x - 1.0 + s) / (1.0 + s), step(1.0 - s, x)); vec2 at = min(e + x, uHalf - 0.001), c = floor(at), f = at - c;
    // the triangle p lies in, with its corners where they have slid to: the neighbour across the side p lies beyond, if this is not the one; one that has shrunk to a line is read as if it had not
    bool first = f.x + f.y <= 1.0; vec2 i0, i1, i2; vec3 w;
    for (int k = 0; k < 4; k++) {
      i0 = first ? c : c + 1.0; i1 = c + vec2(0.0, 1.0); i2 = c + vec2(1.0, 0.0); vec2 p0 = slid(i0, r) - p, p1 = slid(i1, r) - p, p2 = slid(i2, r) - p; w = vec3(p1.x * p2.y - p1.y * p2.x, p2.x * p0.y - p2.y * p0.x, p0.x * p1.y - p0.y * p1.x);
      float area = w.x + w.y + w.z; if (abs(area) < 0.004 * uRing[r].z * uRing[r].z) { w = first ? vec3(1.0 - f.x - f.y, f.y, f.x) : vec3(f.x + f.y - 1.0, 1.0 - f.x, 1.0 - f.y); break; }
      w /= area; float low = min(w.x, min(w.y, w.z)); if (low > -0.002) break; vec2 old = c; float way = first ? -1.0 : 1.0;
      if (low == w.y) c.y += first ? way : 0.0; if (low == w.y) c.x += first ? 0.0 : way; if (low == w.z) c.x += first ? way : 0.0; if (low == w.z) c.y += first ? 0.0 : way; if (max(abs(c.x + 0.5), abs(c.y + 0.5)) > uHalf) { c = old; break; } first = !first;
    }
    w = clamp(w, -0.5, 1.5); w /= w.x + w.y + w.z; return uBase + w.x * corner(i0, r) + w.y * corner(i1, r) + w.z * corner(i2, r);
  }
`;

/** GLSL, the fragments' part: villages, roads, fields; the colour of the earth */
const PAINT = `
  uniform float uTime, uHouses, uTrees, uFine, uNight;                             // uHouses, uTrees: metres to which they stand there themselves
  uniform vec3 uSunDir, uSkyCol, uSunCol;
  vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
  uniform vec4 uNet[2]; uniform ivec2 uNetI[2];
  void netAt(vec2 p, float size, out ivec2 o, out vec2 w) { int n = size < 100.0 ? 0 : 1; o = uNetI[n]; w = uNet[n].xy + p / size; }
  /** how far from a cell's middle to its rim in a direction */
  float reachOf(ivec2 id, vec2 dir, float size, int seed) {
    uint h0 = bits(id, seed); vec2 at = vec2(float(h0 & 1023u), float((h0 >> 10) & 1023u)) / 1023.0; float t = size;
    for (int k = 0; k < 25; k++) { if (k == 12) continue; ivec2 n = ivec2(k % 5 - 2, k / 5 - 2); uint h = bits(id + n, seed); vec2 d = (vec2(n) + 0.7 * (vec2(float(h & 1023u), float((h >> 10) & 1023u)) / 1023.0 - at)) * size; float q = dot(dir, d); if (q > 1.0) t = min(t, dot(d, d) / (2.0 * q)); }
    return t;
  }
  /** the cell of an uneven net: xy from its middle, z metres to its rim; id: its number (from the anchor's village cell on) */
  vec3 cell(vec2 p, float size, int seed, out ivec2 id) {
    ivec2 o; vec2 w; netAt(p, size, o, w); vec2 b = floor(w); ivec2 c = o + ivec2(b); vec2 s[9]; float best = 1e9; int m = 0;
    for (int k = 0; k < 9; k++) { ivec2 n = ivec2(k % 3 - 1, k / 3 - 1); uint h = bits(c + n, seed); s[k] = (vec2(n) + b + 0.15 + 0.7 * vec2(float(h & 1023u), float((h >> 10) & 1023u)) / 1023.0 - w) * size; float d = dot(s[k], s[k]); if (d < best) { best = d; m = k; } }
    float rim = 1e9; for (int k = 0; k < 9; k++) if (k != m) rim = min(rim, (dot(s[k], s[k]) - best) / (2.0 * distance(s[k], s[m])));
    id = c + ivec2(m % 3 - 1, m / 3 - 1); return vec3(-s[m], rim);
  }
  const vec3 CROP[5] = vec3[5](${CROP.slice(0, 5).map(c => `vec3(${c.map(f).join(', ')})`).join(', ')});
  vec4 grit(int i, float size, vec2 p) { return texture2D(uNoise, uTile[i] + p / size) * 2.0 - 1.0; }
  /** the colour at p; h: height and slope, r: metres from the eye, px: metres a pixel covers; shine: what the water adds; lean: the surface's small slopes */
  bool gWet = false; float gBare = 0.0;
  /** an octave, gone to its mean where it is finer than some five points of the picture */
  float fine(int i, int seed, vec2 p, float px) { float len = ${f(LONGEST)} / float(1 << i), k = 1.0 - smoothstep(len * 0.12, len * 0.35, px); return k > 0.0 ? octave(i, seed, p).x * k : 0.0; }
  /** grain of a picture laid twice, the second turned and wider, so that no tile shows; from afar waves that never repeat take its place */
  vec4 grain(int i, float size, vec2 p, float px) { float k = 1.0 - smoothstep(size * 0.008, size * 0.030, px); return k > 0.0 ? (grit(i, size, p) + texture2D(uNoise, uTurned[i] + vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y) / (size * 1.37)) * 2.0 - 1.0) * 0.74 * k : vec4(0.0); }
  vec3 earthColor(vec2 p, vec3 h, float rough, float r, float px, out vec3 shine, out vec2 lean) {
    vec4 cl = climate(p), town; float into, road, far; shine = vec3(0.0); lean = vec2(0.0); use(p, px, town, into, road, far);
    vec4 g0 = grain(0, 64.0, p, px) + smoothstep(0.5, 1.9, px) * vec2(0.9 * fine(8, 151, p, px) + 0.9 * fine(9, 152, p, px) + 0.5 * fine(10, 153, p, px), 0.0).xyyx, g1 = grain(1, 11.0, p, px), g2 = r < 400.0 ? grit(2, 1.7, p) : vec4(0.0), g3 = r < 60.0 ? grit(3, 0.31, p) : vec4(0.0); float slope = length(h.yz), tame = (1.0 - uBare) * smoothstep(0.25, 0.4, (1.0 - cl.y * 1.1) * (1.0 - cl.z));
    vec2 patchy = vec2(fine(6, 51, p, px) * 0.9 + fine(2, 52, p, px) * 0.8);
    // the open land: meadow, dry grass, sand, stone, snow
    vec3 c = mix(${vec(TONE.meadow[0])}, ${vec(TONE.meadow[1])}, smoothstep(-0.5, 0.6, patchy.x + cl.y * 0.9 - 0.15 + clamp(h.x - 300.0, 0.0, 700.0) * 0.0004));
    // the dry lands: dunes with their ripples, plains of gravel, rock with a dark skin, a little thorn and grass after the rare rain
    float dry = smoothstep(0.35, 0.85, cl.y + 0.12 * patchy.x); if (dry > 0.0 && uBare < 0.5) {
      float erg = smoothstep(-0.12, 0.2, fine(2, 132, p, px)) * smoothstep(0.6, 0.85, cl.y), ripple = sin(dot(p, vec2(0.8, 0.6)) * 2.2 + g1.r * 5.0) * (1.0 - smoothstep(0.3, 1.2, px)); vec3 sand = mix(${vec(TONE.sand[0])}, ${vec(TONE.sand[1])}, 0.5 + 0.4 * patchy.x + 0.25 * g0.r) * (1.0 + 0.10 * ripple);
      vec3 plain = mix(${vec(TONE.gravel)}, ${vec(TONE.sand[0])}, smoothstep(-0.4, 0.5, fine(4, 133, p, px) + 0.4 * g0.r)); plain = mix(plain, ${vec(TONE.varnish)}, smoothstep(0.16, 0.5, fine(5, 134, p, px) + 0.35 * g0.a + 0.5 * rough - 0.1) * 0.75); plain = mix(plain, vec3(0.135, 0.150, 0.062), smoothstep(0.12, 0.45, fine(6, 135, p, px) + 0.4 * g1.r) * (1.0 - smoothstep(0.7, 1.0, cl.y)) * 0.8);
      c = mix(c, mix(plain, sand, erg), dry);
    }
    // a land without air or sun: its own soil, dust in the hollows, darker stone
    if (uBare > 0.5) { vec3 soil = mix(vec3(0.155, 0.150, 0.145), vKindC * 0.55, uSoil); if (uSea == 1) soil = mix(vec3(0.058, 0.051, 0.048), soil * min(1.0, 0.085 / max(0.001, dot(soil, vec3(0.3, 0.6, 0.1)))), 0.55);      // in the deep all is ash and dark rock, with only a breath of the land's own colour
      c = soil * (0.82 + 0.36 * smoothstep(-0.5, 0.5, patchy.x + 0.4 * g0.r)); c = mix(c, c * vec3(0.55, 0.54, 0.56), smoothstep(0.1, 0.45, fine(4, 136, p, px) + 0.3 * g0.a) * 0.7); }
    // fields around the villages, each parcel with its crop
    float farm = tame * smoothstep(0.0, 0.05, 0.95 - far / 2100.0 + 0.7 * fine(3, 60, p, px) + 0.35 * fine(5, 61, p, px)) * (1.0 - smoothstep(0.28, 0.42, slope)) * (1.0 - smoothstep(1050.0, 1400.0, h.x));
    c = mix(c, vec3(0.200, 0.192, 0.074), farm * 0.85);
    float wet = brook(p);
    if (farm > 0.0 && px < 26.0) {
      ivec2 id; vec3 g = cell(p, ${f(PARISH)}, 62, id); uint hg = bits(id, 65); float wide = 34.0 + 60.0 * float((hg >> 8) & 255u) / 255.0, long_ = 120.0 + 160.0 * float((hg >> 16) & 255u) / 255.0;
      vec2 q = turned(g.xy, float(hg & 255u) / 255.0 * 3.14); float row = floor(q.y / long_), u = q.x / wide + chance(ivec2(int(row), id.x), 63) * 5.0, k = chance(ivec2(int(floor(u)) + id.y * 57, int(row) + id.x * 31), 64); int kind = int(k * 7.0);
      vec3 crop = kind == 5 ? mix(c, vec3(0.100, 0.178, 0.044), 0.5) : kind == 6 ? mix(c, vec3(0.180, 0.172, 0.080), 0.6) : CROP[kind];
      float furrow = kind > 4 ? 0.0 : sin(q.x * 6.2832 / (kind < 2 ? 1.1 : 2.2) + g1.r * 0.6) * (1.0 - smoothstep(0.25, 0.9, px)); crop *= (0.92 + 0.16 * fract(k * 37.0)) * (1.0 + furrow * 0.14) * (1.0 + 0.16 * g0.r + 0.10 * patchy.x);
      vec2 e = vec2(fract(u), fract(q.y / long_)); e = min(e, 1.0 - e) * vec2(wide, long_); float edge = 1.0 - smoothstep(0.5, 1.2 + px, min(e.x, e.y)), hedge = 1.0 - smoothstep(3.0, 4.5 + px, g.z), track = 1.0 - smoothstep(1.2, 1.9 + px * 0.5, g.z);
      crop = mix(crop, crop * vec3(0.55, 0.68, 0.50), edge * min(1.0, 2.0 / (px + 1.6))); crop = mix(crop, vec3(0.048, 0.074, 0.026), hedge * min(1.0, 5.0 / (px + 3.0)) * 0.9); crop = mix(crop, vec3(0.165, 0.135, 0.090), track * min(1.0, 3.0 / (px + 2.0)));
      c = mix(c, crop, farm * (1.0 - smoothstep(9.0, 26.0, px)) * smoothstep(22.0, 40.0, wet + 8.0 * g0.r) * smoothstep(0.0, 1.0, level(p) * 1.6 - 0.3));
    }
    // the heights: short cool grass, heath, dwarf pines in dark patches, bare earth; scree under the steep places
    float high = smoothstep(1300.0, 1900.0, h.x) * (1.0 - uBare) * (1.0 - cl.y), scree = 0.0;
    if (high > 0.0 || rough > 0.4) {
      vec2 a0 = vec2(fine(8, 85, p, px)), a1 = vec2(fine(6, 84, p, px)); float mat_ = a1.x + 0.6 * a0.x;
      vec3 alm = mix(vec3(0.082, 0.126, 0.050), vec3(0.145, 0.138, 0.076), smoothstep(-0.3, 0.4, mat_ + 0.5 * g0.r)); alm = mix(alm, vec3(0.130, 0.100, 0.074), smoothstep(0.32, 0.6, a0.x - a1.x + 0.3 * g1.r) * 0.7);
      float pines = smoothstep(-0.05, 0.55, 0.6 * fine(5, 86, p, px) + 0.5 * fine(7, 88, p, px) + 0.7 * fine(9, 87, p, px) + 0.3 * g0.r) * (1.0 - smoothstep(1900.0, 2250.0, h.x)) * smoothstep(1250.0, 1600.0, h.x); alm = mix(alm, vec3(0.026, 0.046, 0.022) * (1.0 + 0.6 * g1.r), pines * 0.6); c = mix(c, alm, high * 0.9);
      scree = smoothstep(0.34, 0.52, slope + 0.10 * a0.x) * smoothstep(-0.05, 0.2, mat_ + 0.1) * smoothstep(0.25, 0.6, rough); c = mix(c, mix(vec3(0.160, 0.149, 0.128), vec3(0.238, 0.222, 0.190), 0.5 + 0.5 * g1.r + 0.2 * g0.a) * (1.0 + 0.35 * g2.r), scree * 0.85);
    }
    // along a brook: wet meadow, alders, the water itself a few steps wide
    float brooks = tame * (1.0 - smoothstep(0.5, 0.8, rough)) * (1.0 - smoothstep(4.0, 60.0, px)); c = mix(c, vec3(0.046, 0.092, 0.028), brooks * (1.0 - smoothstep(10.0, 45.0, wet + 8.0 * g0.r)) * 0.6);
    // woods: crowns and the dark between them; where single trees stand, the forest floor
    float alp = smoothstep(1350.0, 1950.0, h.x + 420.0 * fine(5, 46, p, px) + 120.0 * fine(8, 47, p, px)), wood = woods(p, cl, into, px) + 0.8 * smoothstep(0.25, 0.7, rough) + smoothstep(0.8, 3.0, px) * (0.45 * fine(6, 48, p, px) + 0.40 * fine(8, 49, p, px) + 0.35 * fine(9, 50, p, px)) - smoothstep(0.75, 1.1, slope) - 1.6 * alp, fo = smoothstep(-px * 0.0009, 0.03 + px * 0.0012, wood);
    if (fo > 0.0) {
      float lump = smoothstep(-0.45, 0.5, g0.r), shade_ = 1.0 - smoothstep(0.05, 0.6, grit(0, 64.0, p + uSunDir.xz * 5.0).r - g0.r) * 0.6; float wet_ = smoothstep(0.62, 0.8, cl.x); vec3 crown = mix(mix(${vec(TONE.wood[0])}, ${vec(TONE.jungle[0])}, wet_), mix(${vec(TONE.wood[1])}, ${vec(TONE.jungle[1])}, wet_), 0.5 + 0.5 * g0.r + 0.25 * patchy.x) * mix(1.0, (0.42 + 0.95 * lump) * shade_, 1.0 - smoothstep(4.0, 14.0, px)); float floorK = uTrees > 0.0 ? 1.0 - smoothstep(uTrees * 0.72, uTrees * 0.96, r) : 0.0;
      crown = mix(crown, vec3(0.036, 0.062, 0.021) * (1.0 + 0.45 * g1.r), floorK); c = mix(c, crown, fo); lean += fo * (1.0 - floorK) * g0.gb * 1.5;
    }
    // roads, lanes and the houses' roofs (near by the houses stand there themselves)
    float way = tame * (1.0 - smoothstep(2.6, 3.4 + px, road)) * min(1.0, 5.0 / (px + 2.0)); c = mix(c, vec3(0.300, 0.250, 0.175) * (1.0 + 0.25 * g1.r), way);
    float sweep = into + 0.8 * fine(5, 70, p, px) + 0.3 * fine(6, 71, p, px), urban = tame * smoothstep(0.0, 0.25, sweep) * (1.0 - smoothstep(70.0, 220.0, px));
    if (urban > 0.0) {
      shine += vec3(1.0, 0.52, 0.18) * uNight * urban * smoothstep(0.0, 0.5, sweep) * 0.16 * smoothstep(6.0, 20.0, px) * (0.5 + 0.8 * smoothstep(0.0, 0.5, g0.r));      // from afar a town is a heap of lights
      ivec2 id; vec3 b = cell(p, ${f(BLOCK)}, 72, id); float dense = smoothstep(0.02, 0.5, sweep), lane_ = (1.0 - smoothstep(2.0, 2.7 + px, b.z)) * smoothstep(0.05, 0.3, sweep), k = chance(id, 74), market = 1.0 - smoothstep(26.0, 30.0 + px, length(p - town.xy));
      vec3 yard = mix(vec3(0.080, 0.140, 0.040), vec3(0.165, 0.160, 0.085), 0.35 * k + 0.4 * dense) * (1.0 + 0.35 * g1.r), street = vec3(0.250, 0.215, 0.165) * (1.0 + 0.25 * g1.r); yard = mix(yard, vec3(0.150, 0.122, 0.090), smoothstep(8.0, 60.0, px) * dense);
      c = mix(c, yard, urban * mix(0.55, 0.95, dense)); c = mix(c, street, max(lane_, market) * urban * min(1.0, 4.0 / (px + 2.5)));
      if (px < 14.0 && market < 0.5) {                                        // the roofs, where the houses will stand (gfx/near.js houses())
        float turn = 6.2832 / ${f(LOTS)}, a = atan(b.y, b.x), fence = length(b.xy) * abs(sin(a - (floor(a / turn) + 0.5) * turn)), beds = step(0.62, chance(id * ${LOTS} + int(floor(a / turn + 0.5) + 9.0) % ${LOTS}, 78)) * smoothstep(8.0, 10.0, length(b.xy));
        c = mix(c, vec3(0.140, 0.102, 0.064) * (1.0 + 0.5 * sin(length(b.xy) * 5.2) * (1.0 - smoothstep(0.2, 0.7, px))), beds * urban * 0.55 * step(5.0, b.z) * (1.0 - smoothstep(20.0, 26.0, length(b.xy)))); c *= 1.0 - 0.28 * (1.0 - smoothstep(0.3, 0.8 + px, fence)) * urban * min(1.0, 2.0 / (px + 1.0)); float n = floor(a / turn + 0.5) * turn; vec2 dir = vec2(cos(n), sin(n)); int lot = int(floor(a / turn + 0.5)); lot = (lot + ${LOTS}) % ${LOTS};
        float out_ = reachOf(id, dir, ${f(BLOCK)}, 72) - 10.0; vec2 e = vec2(dot(b.xy, dir) - out_, dot(b.xy, vec2(-dir.y, dir.x))); float plot = chance(id * ${LOTS} + lot, 75), full = out_ > 13.0 && plot < 0.25 + 0.7 * dense && road > 9.0 ? 1.0 : 0.0;
        float pick = chance(id + ivec2(0, lot), 74), gone = uHouses > 0.0 ? smoothstep(uHouses * 0.76, uHouses * 0.94, r) : 1.0; vec2 half_ = fract(plot * 53.0) < 0.35 ? vec2(5.0, 3.8) : vec2(3.8, 5.0); vec2 sh = e - vec2(dot(dir, -uSunDir.xz), dot(vec2(-dir.y, dir.x), -uSunDir.xz)) * 5.0;
        c *= 1.0 - 0.45 * full * urban * gone * (1.0 - smoothstep(-px * 0.5, 0.6 + px * 0.5, max(abs(sh.x) - half_.x, abs(sh.y) - half_.y))) * min(1.0, 8.0 / (px + 4.0));      // its shadow
        float roof = full * (1.0 - smoothstep(-px * 0.5, 0.4 + px * 0.5, max(abs(e.x) - half_.x, abs(e.y) - half_.y))); vec3 tiles = mix(vec3(0.300, 0.130, 0.082), vec3(0.215, 0.125, 0.085), chance(id * ${LOTS} + lot, 73)) * (e.x * (dir.x + dir.y) > 0.0 ? 0.78 : 1.1);
        shine += vec3(1.0, 0.50, 0.16) * uNight * urban * full * step(0.35, chance(id * ${LOTS} + lot, 79)) * 0.30 * exp(-dot(e - vec2(8.0, 0.0), e - vec2(8.0, 0.0)) / (16.0 + px * px));      // the light before the doors
        c = mix(c, tiles, urban * roof * min(1.0, 12.0 / (px + 6.0)) * (uHouses > 0.0 ? smoothstep(uHouses * 0.76, uHouses * 0.94, r) : 1.0));
      }
    }
    // stone where it is steep, snow where it is high or cold, sand at the water
    float stone = max(smoothstep(mix(0.58, 0.44, rough), mix(0.80, 0.64, rough), slope + 0.16 * g0.a + 0.10 * g1.a), cl.w * smoothstep(-0.2, 0.5, patchy.x + cl.w - 0.6));
    if (stone > 0.0) {                                                            // layers in the rock, tipped a little, broken by clefts
      float bed_ = h.x * 0.16 + 0.004 * p.x + 2.2 * fine(6, 88, p, px) + 0.6 * g0.r, layer = abs(fract(bed_) - 0.5) * 2.0, seen = 1.0 - smoothstep(1.5, 6.0, px);
      vec3 rock_ = mix(vec3(0.146, 0.134, 0.114), vec3(0.262, 0.243, 0.208), 0.5 + 0.35 * g0.a + 0.35 * fine(6, 89, p, px)); rock_ *= mix(1.0, 0.72 + 0.5 * smoothstep(0.15, 0.5, layer), seen) * (1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.35, abs(g1.a))) * seen) * (1.0 + 0.25 * g2.a); c = mix(c, rock_, stone * (1.0 - fo * 0.7));
    }
    c *= 0.84 + 0.26 * smoothstep(0.0, 620.0, wet) * (1.0 - cl.y) + 0.26 * cl.y;                         // the hollows darker, the heights in the light
    // above the alp grey rock and debris; snow on the tops and the high flats, thinning out downwards, held by hollows and the shaded side, never on the steep
    float bleak = smoothstep(1800.0, 2300.0, h.x + 260.0 * fine(5, 54, p, px) + 90.0 * g0.r) * (1.0 - uBare) * (1.0 - cl.y); c = mix(c, mix(vec3(0.150, 0.142, 0.130), vec3(0.235, 0.222, 0.202), 0.5 + 0.4 * g0.r + 0.4 * g1.r), bleak * 0.85);
    float line = mix(2250.0, -500.0, smoothstep(0.25, 0.8, cl.z)), deep_ = (h.x - line + 420.0 * h.z + 220.0 * fine(4, 57, p, px) + 200.0 * fine(6, 55, p, px)) / 520.0, hold = 1.0 - smoothstep(0.42, 0.78, slope + 0.10 * g0.a);
    float snow = smoothstep(0.30, 0.62, clamp(deep_, 0.0, 1.0) * hold + 0.16 * (g0.r + 0.6 * fine(8, 56, p, px)) * smoothstep(0.02, 0.3, deep_)) * (1.0 - uBare);
    float lit_ = clamp(dot(normalize(vec3(-h.y, 0.6, -h.z)), uSunDir), 0.0, 1.0); c = mix(c, mix(${vec(TONE.snow)}, ${vec(TONE.ice)}, smoothstep(0.25, 0.6, g0.a + 0.4 * slope) * 0.35 * smoothstep(0.5, 0.8, cl.z)) * mix(vec3(0.66, 0.78, 1.02), vec3(1.0), smoothstep(0.35, 0.8, lit_)), snow * (1.0 - fo * 0.55));
    c *= mix(1.0, 0.62 + 0.62 * lit_, smoothstep(0.25, 0.7, rough) * smoothstep(1.0, 8.0, px));                    // from afar the relief is all one sees: its shaded sides a little deeper
    gBare = max(snow, stone * 0.8) * (1.0 - fo);
    float beach = (1.0 - smoothstep(1.2, 3.2, h.x + 0.6 * g0.r)) * (1.0 - fo) * (1.0 - uBare); c = mix(c, vec3(0.42, 0.34, 0.215), beach);
    // feet have worn it: around the castle, and the way to its gate
    if (uFort.z > 0.0) { vec2 d = p - uFort.xy; float t = max(1.0 - smoothstep(0.17, 0.25, length(d) / uFort.z), step(0.0, d.y) * step(d.y, uFort.z * 1.3) * (1.0 - smoothstep(2.0, 4.0 + px, abs(d.x + 0.05 * d.y * sin(d.y * 0.021))))) * (1.0 - smoothstep(0.9, 1.3, d.y / uFort.z)); c = mix(c, vec3(0.175, 0.142, 0.098) * (1.0 + 0.3 * g1.r), t * smoothstep(0.1, 0.55, t + 0.35 * g1.r + 0.2 * g0.r) * 0.85); }
    // what one sees of it from near by
    float near1 = 1.0 - smoothstep(1.0, 5.0, px), near2 = 1.0 - smoothstep(0.15, 0.8, px), near3 = 1.0 - smoothstep(0.02, 0.12, px); c *= 1.0 + g1.r * 0.30 * near1 + g2.r * 0.36 * near2 + g3.r * 0.34 * near3 + g0.r * 0.14; c = mix(c, c * vec3(1.28, 1.02, 0.80), smoothstep(0.1, 0.6, g1.a) * near1 * (1.0 - stone) * 0.6);
    lean += (g1.gb * 0.16 * near1 + g2.gb * 0.30 * near2 + g3.gb * 0.42 * near3) * (1.0 - 0.5 * snow);
    // water: the bottom through the shallows, the sky on it, the sun's glitter
    float bank = px < 3000.0 ? river(p) - ${f(RIVER)} : 1e6; float deep = max(-h.x, -bank * 0.12); float run = brooks * (1.0 - smoothstep(0.0, 0.4 + px * 0.5, wet - ${f(BROOK)} * (0.8 + 0.5 * g0.r))) * min(1.0, 5.0 / (px + 2.0)); c = mix(c, mix(vec3(0.016, 0.040, 0.044), uSkyCol * 0.35, 0.35), run * 0.9); lean *= 1.0 - run;
    if (uSea > 0 && h.x < 0.0) {
      deep = -h.x; gWet = true; lean = vec2(0.0); vec4 a0 = texture2D(uNoise, uTile[4] + p / 730.0 + uTime * 0.0012) * 2.0 - 1.0, a1 = texture2D(uNoise, uTile[0] + p / 64.0 - uTime * 0.0016) * 2.0 - 1.0, a2 = texture2D(uNoise, uTile[1] + p / 11.0 + uTime * 0.003) * 2.0 - 1.0;
      if (uSea == 1) {                                                           // lava: a dark crust in plates, glowing where it is torn, brightest at the shore
        // veins along the zero lines of three waves, a few metres to some forty wide; narrower than a point of the picture they only lend it their share of light
        float heat = 0.0; for (int k = 0; k < 3; k++) { int i = 2 + 2 * k; float len = ${f(LONGEST)} / float(1 << i), wide = len * 0.011; if (px > len * 0.12) continue; vec3 o = octave(i, 140 + k, p + 0.05 * len * vec2(octave(i + 2, 144, p).x, octave(i + 2, 145, p).x)); float d = abs(o.x) / max(1e-6, length(o.yz)); heat = max(heat, (1.0 - smoothstep(wide * 0.3, wide + px, d)) * min(1.0, wide * 1.6 / px) * (1.0 - smoothstep(len * 0.04, len * 0.12, px)) * (1.0 - 0.22 * float(k)) * smoothstep(-0.35, 0.15, octave(1, 148 + k, p).x)); }
        heat = max(heat, exp(-deep * 0.22) * 0.75); float plate = 0.5 + 0.5 * fine(5, 149, p, px) + 0.25 * a1.r * (1.0 - smoothstep(2.0, 10.0, px));
        c = mix(vec3(0.016, 0.011, 0.010), vec3(0.034, 0.024, 0.021), plate) * (1.0 + 0.35 * a2.r * (1.0 - smoothstep(0.5, 3.0, px))); shine = vec3(0.030, 0.0045, 0.0015) * (0.6 + 0.8 * plate) + mix(vec3(0.16, 0.016, 0.003), vec3(0.95, 0.26, 0.045), heat) * smoothstep(0.05, 0.8, heat);
      } else {                                                                   // the void: black, with stars as small as a point of the picture
        float cell_ = exp2(floor(log2(max(px, 0.01) * 26.0))); vec2 q = p / cell_ + fract(uAnchor * uM / cell_); ivec2 id = ivec2(floor(q)); vec2 e = fract(q) - 0.2 - 0.6 * vec2(chance(id, 161), chance(id, 162)); c = vec3(0.0);
        shine = vec3(0.85, 0.92, 1.0) * step(0.8, chance(id, 163)) * (0.3 + chance(id, 164)) * (1.0 - smoothstep(0.6, 1.4, length(e) * cell_ / px)) + vec3(0.02, 0.05, 0.10) * exp(-deep * 0.05);
      }
      return c;
    }
    if (deep > 0.0) { vec3 bed = mix(vec3(0.34, 0.29, 0.18), vec3(0.020, 0.115, 0.125), smoothstep(0.0, 3.5, deep)); bed = mix(bed, vec3(0.004, 0.032, 0.055), smoothstep(2.0, 26.0, deep));
      vec2 w = (texture2D(uNoise, uTile[0] + p / 64.0 + vec2(uTime * 0.010, uTime * 0.006)).gb + texture2D(uNoise, uTile[1] + p / 11.0 - vec2(uTime * 0.021, uTime * 0.013)).gb - 1.0) * 0.5; float still = smoothstep(0.0, 1.5, deep);
      vec3 n = normalize(vec3(-w.x * still * 0.35, 1.0, -w.y * still * 0.35)), v = normalize(cameraPosition - vWpt); float fres = 0.03 + 0.75 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
      shine = uSkyCol * fres + uSunCol * 0.9 * pow(max(dot(n, normalize(uSunDir + v)), 0.0), 220.0); c = bed * (1.0 - fres);
      // far out: swell in long lines, squalls that darken it, light that lies in lanes, and near by white caps on the crests
      vec4 s1 = texture2D(uNoise, uTile[4] + p / 730.0 + vec2(uTime * 0.004, -uTime * 0.003)) * 2.0 - 1.0, s2 = texture2D(uNoise, uTile[5] + p / 8300.0 + uTime * 0.0004) * 2.0 - 1.0, s3 = texture2D(uNoise, uTile[1] + p / 11.0 + vec2(uTime * 0.05, uTime * 0.03)) * 2.0 - 1.0; float offing = smoothstep(2.0, 20.0, deep), fine_ = 1.0 - smoothstep(0.8, 5.0, px);
      c *= 1.0 + offing * (0.30 * s2.r + 0.24 * s1.r + 0.22 * g0.r * (1.0 - smoothstep(2.0, 12.0, px)) + 0.3 * s3.r * fine_); c += offing * vec3(0.010, 0.030, 0.034) * smoothstep(0.0, 0.7, s1.a + 0.5 * s2.a);
      shine += vec3(0.55, 0.85, 1.0) * offing * 0.022 * smoothstep(0.1, 0.7, s1.g + s2.g * 0.7) * smoothstep(0.2, 0.9, dot(normalize(v.xz + 1e-4), -normalize(uSunDir.xz)) * -1.0 + 0.5);
      c = mix(c, vec3(0.62, 0.70, 0.72), offing * smoothstep(0.52, 0.80, s3.r * 0.55 + g0.r * 0.5 + s1.r * 0.35) * fine_ * 0.75);
    float foam = (1.0 - smoothstep(0.0, 0.35, deep)) * smoothstep(0.1, 0.6, g1.r + 0.5 * sin(deep * 14.0 - uTime * 1.3)) * (1.0 - smoothstep(0.5, 3.0, px)); c = mix(c, vec3(0.7), foam * 0.7); lean = vec2(0.0); gWet = true; { float plank = way * (1.0 - smoothstep(6.0, 20.0, px)) * step(bank, 12.0); c = mix(c, vec3(0.19, 0.145, 0.095) * (1.0 + 0.3 * g1.r), plank); shine *= 1.0 - plank; }
    }
    return c;
  }
`;

// === ground ===
/** the nested rings as one mesh: position = (column, ring, row) on the ring's own lattice */
function rings(half) {
  const side = 2 * half + 1, hole = half / 2 - 1, cells = RINGS * 4 * half * half - (RINGS - 1) * 4 * hole * hole, pos = new Float32Array(RINGS * side * side * 3), idx = new Uint32Array(cells * 6); let p = 0, q = 0;
  for (let r = 0; r < RINGS; r++) {
    const at = p / 3;
    for (let j = -half; j <= half; j++) for (let i = -half; i <= half; i++) { pos[p++] = i; pos[p++] = r; pos[p++] = j; }
    for (let j = -half; j < half; j++) for (let i = -half; i < half; i++) {
      if (r && i >= -hole && i < hole && j >= -hole && j < hole) continue;
      const a = at + (j + half) * side + i + half, b = a + side;      // the diagonal runs the same way everywhere: slid together, four cells are exactly one of the next ring's
      idx[q++] = a; idx[q++] = b; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = b; idx[q++] = b + 1;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

export class Ground {
  /** earth: the Earth; U: the board paint's uniforms (gfx/terrain.js); half: cells from the middle of a ring to its rim */
  constructor(earth, U, half = 48) {
    const { base } = earth, n = base.nw * base.nh, a = new Float32Array(n * 4), b = new Float32Array(n * 4);
    for (let j = 0; j < base.nh; j++) for (let i = 0; i < base.nw; i++) { const k = (j * base.nw + i) * 4, s = base.shade(i, j); a.set([base.heights[k / 4], base.kinds[k / 4], s[0], s[2]], k); b.set([s[3], s[4], s[5], 1], k); }
    this.earth = earth; this.half = half; this.nodes = [a, b].map(t => earth._tex(t, base.nw, base.nh, THREE.FloatType, THREE.NearestFilter));
    this.U = { ...U, ...earth.uniforms(), ...SHEET, uEyeM: { value: new THREE.Vector3() },
      uLies: { value: null }, uNodeA: { value: this.nodes[0] }, uNodeB: { value: this.nodes[1] }, uNodeAt: { value: new THREE.Vector3(base.x0, base.z0, base.STEP) }, uCoast: { value: base.real ? base.real.near : base.fieldTex },
      uTrue: { value: 0 }, uNight: { value: 0 }, uForm: { value: 0 }, uHue: { value: 0 }, uFlat: { value: 1 }, uTall: { value: 1 }, uTime: { value: 0 }, uHouses: { value: 0 }, uTrees: { value: 0 }, uFine: { value: 32 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uSkyCol: { value: new THREE.Color() }, uShade: { value: new THREE.Matrix4() }, uLift: { value: 0.1 } };
    this.material = groundMaterial(this.U, earth.theme?.outland || OUTLAND, SURFACE);
    this.mesh = new THREE.Mesh(rings(half), this.material); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.visible = false; this.mesh.renderOrder = 3;      // the dearest paint of all, so last: what stands before it is not painted below
    this.tris = this.mesh.geometry.index.count / 3;
    const side = 2 * half + 1, t = this.sheet = new THREE.WebGLRenderTarget(side * 4, side * 3, { count: 2, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
    this.U.uHalf.value = half; this.U.uHigh.value = t.textures[0]; this.U.uLies.value = t.textures[1];
    const own = { ...this.U }; own.uHigh = { value: null }; delete own.uLies;                                  // it does not read what it writes
    this.maker = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: own, vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: CORNERS, depthTest: false, depthWrite: false }));
    this.maker.frustumCulled = false; this.stage = new THREE.Scene(); this.stage.add(this.maker); this.look = new THREE.Camera(); this._drawn = '';
  }
  /** the sheet of heights, whenever anything it hangs on has changed; base: metres, a height near the eye's ground (so that a half float would do) */
  paint(renderer, base) {
    const U = this.U, e = U.uEyeM.value, key = [U.uRing.value[0].x, U.uRing.value[0].y, U.uRing.value[0].z, U.uFirst.value, U.uMid.value.x, U.uMid.value.y, e.x, e.y, e.z, U.uTrue.value, U.uFlat.value, U.uTall.value, U.uTrees.value, U.uAnchor.value.x, U.uAnchor.value.y, U.uFort.value.x, U.uFort.value.y].join(); if (key === this._drawn) return; this._drawn = key; U.uBase.value = base;
    this._fits(renderer);
    const old = renderer.getRenderTarget(), shadow = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(this.sheet); renderer.render(this.stage, this.look); renderer.setRenderTarget(old); renderer.shadowMap.needsUpdate = shadow;
  }
  /** what the first look below would wait for, beforehand: the sheet's own shader (made for its surface, so asked for with it) and the pictures, one a breath */
  async ahead(renderer) {
    const old = renderer.getRenderTarget(); this._fits(renderer); renderer.setRenderTarget(this.sheet); const done = renderer.compileAsync(this.stage, this.look); renderer.setRenderTarget(old); await done;
    for (const { value: t } of Object.values(this.U)) if (t?.isTexture && !t.isRenderTargetTexture && (t.image?.width || t.image?.data)) { renderer.initTexture(t); await new Promise(r => setTimeout(r, 8)); }
  }
  _fits(renderer) { if (this.sheet.texture.type === THREE.FloatType && !renderer.extensions.has('EXT_color_buffer_float')) for (const t of this.sheet.textures) t.type = THREE.HalfFloatType; }
  /** x, z: the middle of the rings, d: how far the eye is, both in metres, the place from the anchor */
  place(x, z, d) {
    const { uRing, uMid, uFirst } = this.U, want = Math.max(d, 10) / this.half, cell = 2 ** Math.floor(Math.log2(want));
    uMid.value.set(x, z); uFirst.value = want / cell - 1;
    for (let r = 0; r < RINGS; r++) { const c = cell * 2 ** r; uRing.value[r].set(Math.round(x / (2 * c)) * 2 * c, Math.round(z / (2 * c)) * 2 * c, c); }
  }
  dispose() { this.sheet.dispose(); this.maker.geometry.dispose(); this.maker.material.dispose(); this.mesh.geometry.dispose(); this.material.dispose(); for (const t of this.nodes) t.dispose(); }
}

/** the board's mesh under a place `world` (units): its corners n0 n1 n2, their weights nw, height, kinds, slope */
const BOARD = `vec2 u = clamp((world - uNodeAt.xy) / uNodeAt.z, vec2(0.0), vec2(textureSize(uNodeA, 0)) - 1.001), nb = floor(u), nf = u - nb; ivec2 ni = ivec2(nb);
    bool low = nf.x + nf.y <= 1.0; ivec2 n0 = low ? ni : ni + 1, n1 = ni + ivec2(1, 0), n2 = ni + ivec2(0, 1); vec3 nw = low ? vec3(1.0 - nf.x - nf.y, nf.x, nf.y) : vec3(nf.x + nf.y - 1.0, 1.0 - nf.y, 1.0 - nf.x);
    vec4 a0 = texelFetch(uNodeA, n0, 0), a1 = texelFetch(uNodeA, n1, 0), a2 = texelFetch(uNodeA, n2, 0); vec4 board = a0 * nw.x + a1 * nw.y + a2 * nw.z; ivec3 kd = ivec3(a0.y + 0.5, a1.y + 0.5, a2.y + 0.5);`;
/** what reckons the sheet of heights: a texel is a ring's corner */
const CORNERS = `precision highp float; precision highp int; precision highp sampler2D; layout(location = 0) out vec4 oHigh; layout(location = 1) out vec4 oLie;
  #define texture2D texture
  ${EARTH} uniform highp sampler2D uNodeA; uniform vec3 uNodeAt, uEyeM; uniform float uTrue, uFlat, uTall, uTrees; ${HIGH}
  void main() {
    int side = int(2.0 * uHalf + 1.5); ivec2 px = ivec2(gl_FragCoord.xy), tile = px / side; int ring = tile.y * 4 + tile.x; vec2 ij = vec2(px - tile * side) - uHalf; vec3 rg = uRing[ring]; vec2 at = rg.xy + ij * rg.z; at -= (ij - 2.0 * floor(ij * 0.5)) * rg.z * slideAt(at, ring);
    vec2 world = uAnchor + at / uM; ${BOARD}
    // how far the eye is, from the ground as it is drawn: reckoned from the sea, the land under one's own feet would be far away wherever it lies high
    vec3 h = vec3(0.0); vec2 lie = vec2(0.0); float crowns = 0.0; if (uTrue > 0.0) h = earth(at, length(vec3(at.x, uBase, at.y) - uEyeM) / 10.0, lie);
    float b = mix(board.x, max(board.x, 0.0), smoothstep(0.0, 0.5, uTrue)) * uM * uFlat, high = b + max(h.x, 0.0) * uTall * uTrue, away = length(vec3(at.x, high, at.y) - uEyeM);
    // far woods have a height of their own, single trees are gone there; never over the eye's own ground, nor over a village
    crowns = smoothstep(max(uTrees * 0.6, 60.0), max(uTrees, 120.0) + 1.0, away) * (1.0 - smoothstep(5000.0, 9000.0, away));
    if (crowns > 0.0) { vec4 town; float into, road, far; use(at, 100.0, town, into, road, far); crowns *= 13.0 * uTall * uTrue * smoothstep(0.0, 0.06, woods(at, climate(at), into, 1.0)); }
    oHigh = vec4(high - uBase, h); oLie = vec4(lie, crowns, 0.0);
  }`;

/** what groundMaterial() puts in place of the board's own vertices, and over its paint */
const SURFACE = {
  key: 'earth-x13',
  vertexHead: `${EARTH}
    uniform highp sampler2D uNodeA, uNodeB, uLies; uniform vec3 uNodeAt; uniform float uTrue, uLift; uniform mat4 uShade; ${HIGH}
    varying vec3 vPm, vSlope, vWpt, vShade; varying vec2 vLie;\n`,
  vertex: `
    int ring = int(position.y + 0.5); vec3 rg = uRing[ring]; vec2 at = rg.xy + position.xz * rg.z; at -= (position.xz - 2.0 * floor(position.xz * 0.5)) * rg.z * slideAt(at, ring);      // on its way out onto the next ring's lattice
    vec2 world = uAnchor + at / uM; ${BOARD}
    vKindC = KINDS_C[kd.x] * nw.x + KINDS_C[kd.y] * nw.y + KINDS_C[kd.z] * nw.z; vStuff = STUFF[kd.x] * nw.x + STUFF[kd.y] * nw.y + STUFF[kd.z] * nw.z;
    vec3 up = normalize(vec3(board.z, sqrt(max(0.05, 1.0 - board.z * board.z - board.w * board.w)), board.w)); vUp = up; vWp = vec3(world.x, board.x, world.y);
    vShade = (texelFetch(uNodeB, n0, 0) * nw.x + texelFetch(uNodeB, n1, 0) * nw.y + texelFetch(uNodeB, n2, 0) * nw.z).rgb; vColor.rgb = vec3(1.0);
    ivec2 cn = cornerAt(position.xz, ring); vec4 hs = texelFetch(uHigh, cn, 0), lie = texelFetch(uLies, cn, 0); vLie = lie.xy; vSlope = hs.yzw; vPm = vec3(at.x, hs.y, at.y);
    vec3 place = vec3(at.x, uBase + hs.x + lie.z, at.y); vWpt = (modelMatrix * vec4(place, 1.0)).xyz;`,
  normal: 'vec3 objectNormal = up;',
  position: 'vec3 transformed = place;', shade: SHADE,
  fragmentHead: `${EARTH}
    uniform vec3 uEyeM; uniform float uTrue, uTall, uForm, uHue; varying vec3 vShade; varying vec3 vPm, vSlope, vWpt; varying vec2 vLie; vec2 gLean = vec2(0.0); ${PAINT}`,
  /** over the board's paint: the earth's, the more the nearer */
  paint: `
    diffuseColor.rgb *= vShade;
    if (uTrue > 0.0) {
      vec2 p = vPm.xz; float r = length(vec3(p.x, vPm.y * uTall, p.y) - uEyeM), px = max(length(dFdx(p)), length(dFdy(p))); vec3 h = vSlope;
      float done = r / 10.0, keen = 0.6; vec4 gully_ = vec4(${GULLY.map(f).join(', ')}); bool cutten = false;
      for (int i = 0; i < ${OCT}; i++) { float len = ${f(LONGEST)} / float(1 << i), share = (1.0 - smoothstep(1.0, 2.0, len / done)) * smoothstep(1.5, 4.0, len / px); if (i == ${CREST} || len < px * 1.5 && i < ${CREST}) { if (!cutten) cut(p, vLie.x, level(p), (1.0 - smoothstep(1.0, 2.0, gully_ / done)) * smoothstep(3.0, 8.0, gully_ / px), h); cutten = true; } if (len < px * 1.5) break; if (share > 0.0 && len > done / uFine) wave(i, p, vLie.x, vLie.y * level(p), share, h, keen); }
      if (h.x < 0.0) h.x = mix(h.x, 0.5, smoother((coastAt(p) - uReach * 0.3) / (uReach * 0.9)));      // the finest waves make no lakes inland either
      vec3 shine; vec2 lean; vec3 land = earthColor(p, h, vLie.x, r, px, shine, lean);
      // the board's own colour is the beginning: first the land's forms only lighten and darken it, then its own colours come, slowly, over the whole way
      vec3 tone = gTone * vShade; float form = clamp(dot(land, vec3(0.3, 0.59, 0.11)) / 0.125, 0.35, 2.2); float wetK = gWet ? clamp(uHue * 4.0 + uForm * 0.5, 0.0, 1.0) : max(uHue, gBare * uForm * 0.9);
      vec3 grown = mix(tone * mix(1.0, form, uForm * 0.75), land, wetK); if (!gWet) grown = mix(grown, vec3(0.030, 0.022, 0.014), gSeam * (1.0 - smoothstep(0.35, 0.75, uHue)) * 0.8);
      diffuseColor.rgb = mix(diffuseColor.rgb, grown, uTrue); gGlow = gGlow * (1.0 - uTrue) + shine * uTrue; gLean = gWet ? vec2(0.0) : h.yz * (0.9 + 1.6 * uTall) + lean; gBend *= 1.0 - uTrue;
    }`,
  fragmentNormal: 'if (uTrue > 0.0) normal = normalize(mix(normal, (viewMatrix * vec4(normalize(vec3(-gLean.x, 1.0, -gLean.y)), 0.0)).xyz, uTrue));',
};
