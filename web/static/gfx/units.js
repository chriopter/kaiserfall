// The armies on the map: modelled figures in the owner's colour, standing in formation around their fort.
//
//   armies ──▶ heavy pieces (10 each) + light pieces (5 each) + soldiers (1 each), at most 12 figures, the heaviest first;
//              the exact number is the label. What they are depends on the map's epoch (gfx/arsenal.js): tanks and field
//              guns on the world map, elephants and horsemen, rams and chariots, cannon and dragoons on the others
//   every territory has a walled fort; its roofs and its flag are the owner's colour
//   a very large army (50 and more) has a bomber (before there were any: an eagle) circling over it on a visible orbit in the
//              owner's colour, from 100 on two
//   face(tid, x, z): a territory's troops turn towards a point for a while (a battle): soldiers and guns turn
//              whole, a tank turns its turret
//
// Two sets of models: the detailed ones for the close view and plain ones for the far view; setDetail() switches, both
// share the same places. Every model is one instanced mesh, one draw call: its parts in the team colour take the instance
// colour, the others do not (the attribute aTeam). The parts wear the surfaces of assets/units.png times their own colour.
// The epoch is the map's (state.mapId); its models are built when the first armies stand.
//
// Near by, the pieces dissolve into the men they stand for (gfx/crowd.js, given the land): every piece instance knows its
// territory (aTid), and its material and shadow shrink it away while the crowd shows that territory's men; all in the
// vertex shader, nothing per frame here. tick(dt, camera, dist, battles) drives the crowd.
//
// === models ===  === army ===
import * as THREE from '../vendor/three.module.min.js';
import { merge, modelMaterial, shadowMesh } from './geo.js?v=15';
import { parts, epochOf, wildOf, HERD, MUZZLE } from './arsenal.js?v=2';
import { Crowd, crowdPatch } from './crowd.js?v=1';

// === models ===
/** the slots of the figures on the board */
export const KINDS = ['soldier', 'soldier2', 'gun', 'tank', 'turret', 'fort', 'bomber', ...Object.values(HERD)];
export const MAX_FIGURES = 12;
export { MUZZLE };
// how far up the ground's shade reaches on a model (baked ambient occlusion)
const AO = { emu: 0.45, emu2: 0.45, emurun: 0.45, emu5: 0.4, emu10: 0.35, soldier: 0.45, soldier2: 0.45, rider: 0.45, gun: 0.3, tank: 0.3, engine: 0.4, fort: 0.4 };
// the blob shadow under a kind (the plain quality): half width, half length of the model at scale 1
const SHADOW = { emu: [0.3, 0.42], emu2: [0.3, 0.46], emu5: [0.52, 0.5], emu10: [0.62, 0.72], soldier: [0.3, 0.26], soldier2: [0.3, 0.26], gun: [0.46, 0.66], tank: [0.56, 0.72], fort: [0.74, 0.74] };

const _geo = new Map();
/** the geometry of a slot, built once: {team} with the attribute aTeam (1: takes the owner's colour), or null */
export function modelGeometry(epoch, kind, lod = 0) {
  const key = epoch + kind + lod;
  if (_geo.has(key)) return _geo.get(key);
  const list = parts(epoch, kind, lod);
  let out = null;
  if (list) {
    const own = list.filter(p => p.team), rest = list.filter(p => !p.team), ao = AO[kind] || 0;
    out = merge([...own, ...rest], { ao });
    const n = out.attributes.position.count, k = own.reduce((a, p) => a + (p.g.index ? p.g.index.count : p.g.attributes.position.count), 0), f = new Float32Array(n);
    f.fill(1, 0, k); out.setAttribute('aTeam', new THREE.BufferAttribute(f, 1));
    for (const p of list) p.g.dispose();
  }
  _geo.set(key, out);
  return out;
}
/** every board model of an epoch: geo[kind] = {hi: {team, rest}, lo: {team, rest}} (rest: null, all in one mesh) */
export function modelGeometries(epoch = 'welt') {
  return Object.fromEntries(KINDS.map(k => [k, { hi: { team: modelGeometry(epoch, k, 0), rest: null }, lo: { team: modelGeometry(epoch, k, 1), rest: null } }]).filter(([, g]) => g.hi.team));
}
/** the material of the models: the instance colour only on the parts in the owner's colour */
export function figureMaterial() {
  const m = modelMaterial();
  m.customProgramCacheKey = () => 'bollwerk-figure-1';
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float aTeam;\n' + sh.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb = color.rgb * mix(vec3(1.0), instanceColor.rgb, aTeam);
      #endif`);
  };
  return m;
}
const WHITE = new THREE.Color(1, 1, 1);
/** one instanced mesh of a kind in `group`, or null when the epoch has none */
export function figureMesh(group, mat, epoch, kind, lod, cap) {
  const g = modelGeometry(epoch, kind, lod);
  if (!g) return null;
  const m = new THREE.InstancedMesh(g, mat, cap);
  for (let i = 0; i < cap; i++) m.setColorAt(i, WHITE);
  m.count = 0; m.visible = false; m.frustumCulled = false; m.renderOrder = 2; m.castShadow = true; m.receiveShadow = !lod;
  group.add(m);
  return m;
}

/** the figures that stand for `n` armies, the heaviest first, at most `max` */
export function figures(n, max = MAX_FIGURES) {
  const out = [];
  for (let i = Math.floor(n / 10); i > 0 && out.length < max; i--) out.push('tank');
  for (let i = Math.floor(n % 10 / 5); i > 0 && out.length < max; i--) out.push('gun');
  for (let i = n % 5; i > 0 && out.length < max; i--) out.push(out.length % 2 ? 'soldier2' : 'soldier');
  return out;
}

// === army ===
export class Army {
  /** nTerr territories; spots[tid] = {banner: {x, y, z}, figs: [{x, y, z, yaw}]}; S the figures' scale; land (buildTerrain's): with
   *  it the pieces dissolve into crowds near by (this.crowd), without it (the tests) everything is as before */
  constructor(nTerr, spots, S, land = null) {
    this.spots = spots; this.S = S;
    this.group = new THREE.Group();
    this.mat = figureMaterial();
    this.hiG = new THREE.Group(); this.loG = new THREE.Group(); this.group.add(this.hiG, this.loG);
    this.sets = [{}, {}]; this.epoch = null; this.state = null;      // the models come with the first update(): the epoch is the map's
    this.loG.visible = false;
    this.figs = [];                                   // {kind, i, ti (the turret's instance), tid, o: spot, yaw: now}
    this.aims = new Map();                            // tid -> {x, z, until}
    this.wild = () => false; this.colors = null;      // (seat) -> a herd, not an army (gfx/arsenal.js)
    this.turning = false; this.time = 0; this.dirty = true; this.touched = new Set(); this.was = [];      // touched: the lands whose pieces are others since it was last emptied
    this.shadow = shadowMesh(nTerr * (MAX_FIGURES + 1));
    this.group.add(this.shadow);
    // the orbits of the circling bombers: a thin ring per territory with 50 armies and more, in its owner's colour
    this.orbits = [];                                 // {tid, i (the bomber's instance), x, y, z, ph}
    this.rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.985, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false }), nTerr);
    this.rings.count = 0; this.rings.frustumCulled = false; this.rings.renderOrder = 4;
    this.group.add(this.rings);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0); this._z = new THREE.Vector3(0, 0, 1); this._q2 = new THREE.Quaternion();
    this.crowd = land ? new Crowd(land, spots, S) : null; this.depthMat = null;
    if (this.crowd) {
      this.group.add(this.crowd.group);
      this.crowd.pieces = tid => this.figs.filter(f => f.tid === tid).map(f => ({ kind: f.kind, x: f.o.x, y: f.o.y, z: f.o.z }));
      crowdPatch(this.mat, this.crowd.uniforms);
      this.depthMat = crowdPatch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), this.crowd.uniforms);
    }
  }
  /** a piece mesh learns its instances' territories (-1: the bombers, -2 and below: a fort): its own geometry around the shared attributes */
  _tag(m) {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a);
    g.setAttribute('aTid', new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count).fill(-1), 1));
    m.geometry = g; m.customDepthMaterial = this.depthMat;
  }

  /** the models of the map's epoch */
  _equip(epoch) {
    if (epoch === this.epoch) return;
    for (const g of [this.hiG, this.loG]) for (const m of [...g.children]) { g.remove(m); m.dispose(); }      // a tagged geometry is not disposed: it shares its buffers with the battles' pieces
    this.epoch = epoch;
    const nTerr = this.spots.length;
    this.sets = [this.hiG, this.loG].map((g, lod) => {
      const set = {};
      for (const k of KINDS) { const team = figureMesh(g, this.mat, epoch, k, lod, k === 'fort' ? nTerr : k === 'bomber' ? Math.max(4, nTerr * 2) : nTerr * MAX_FIGURES); if (team) { set[k] = { team, rest: null, n: 0 }; if (k === 'bomber') team.castShadow = false;      /* it circles all the time: the whole land would be drawn anew for a speck */ if (this.crowd) this._tag(team); } }
      return set;
    });
  }

  /** the detailed models; the plain ones only where the processor draws */
  setDetail(hi) { if (this.hiG.visible !== hi) { this.hiG.visible = hi; this.loG.visible = !hi; this.dirty = true; } }

  /** for the layer of what stands (gfx/still.js): the pieces and their blobs; and what moves by itself: the bombers on their rings, the crowd */
  get standing() { return [...[this.hiG, this.loG].flatMap(g => g.children).filter(m => m !== this.sets[0].bomber?.team && m !== this.sets[1].bomber?.team), this.shadow]; }
  get flying() { return [this.sets[0].bomber?.team, this.sets[1].bomber?.team, this.rings, this.crowd?.group].filter(Boolean); }
  /** what of the board itself stands there (the crowd goes its own way): the way down puts it away (gfx/near.js) */
  parts() { return [...this.hiG.children, ...this.loG.children, this.rings]; }
  /** at most so many figures stand on a land: the further away, the fewer, so that it can always be the detailed ones */
  setMost(n) { if (n === this.most) return; this.most = n; if (this.state && this.colors) this.update(this.state, this.colors); }

  _set(kind, i, o, yaw) {
    this._m.compose(this._p.set(o.x, o.y - 0.02, o.z), this._q.setFromAxisAngle(this._up, yaw), this._s.setScalar(this.S));
    for (const set of this.sets) { set[kind].team.setMatrixAt(i, this._m); }
  }
  _put(kind, o, yaw, color, tid = -1) {
    const i = this.sets[0][kind].n++;
    this._set(kind, i, o, yaw);
    for (const set of this.sets) { const m = set[kind].team, a = m.geometry.attributes.aTid; m.setColorAt(i, color); if (a) a.array[i] = kind === 'fort' ? -2 - tid : tid; }
    const sh = SHADOW[kind];
    if (sh) {   // the blob lies a little to the side the sun does not shine from
      this._m.compose(this._p.set(o.x + 0.14 * this.S, o.y + 0.07, o.z + 0.1 * this.S), this._q.setFromAxisAngle(this._up, yaw), this._s.set(sh[0] * this.S, 1, sh[1] * this.S));
      this.shadow.setMatrixAt(this.ns++, this._m);
    }
    return i;
  }

  update(state, colors) {
    this._equip(epochOf(state.mapId)); this.state = state; this.colors = colors; this.wild = wildOf(state);
    const kinds = Object.keys(this.sets[0]), turret = !!this.sets[0].turret;
    for (const k of kinds) this.sets[0][k].n = 0;
    this.ns = 0;
    const old = new Map(this.figs.map(f => [f.o, f.yaw]));
    this.figs.length = 0;
    state.terr.forEach((t, tid) => {
      const sp = this.spots[tid], color = colors[t.owner], now = t.owner + ':' + t.armies + ':' + this.most; if (now !== this.was[tid]) { this.was[tid] = now; this.touched.add(tid); }
      this._put('fort', sp.banner, 0, color, tid);
      figures(t.armies, Math.min(this.most ?? MAX_FIGURES, MAX_FIGURES, sp.figs.length)).forEach((slot, j) => {
        const kind = this.wild(t.owner) ? HERD[slot] : slot, o = sp.figs[j], yaw = old.get(o) ?? o.yaw, tank = kind === 'tank' && turret;
        const i = this._put(kind, o, tank ? o.yaw : yaw, color, tid);
        this.figs.push({ kind, i, ti: tank ? this._put('turret', o, yaw, color, tid) : -1, tid, o, yaw });
      });
    });
    this._orbits(state, colors);
    for (const set of this.sets) for (const k of kinds) {
      const m = set[k]; m.n = this.sets[0][k].n;
      m.team.count = m.n; m.team.visible = m.n > 0; m.team.instanceMatrix.needsUpdate = m.team.instanceColor.needsUpdate = true;
      if (m.team.geometry.attributes.aTid) m.team.geometry.attributes.aTid.needsUpdate = true;
    }
    this.shadow.count = this.ns; this.shadow.instanceMatrix.needsUpdate = true;
    this.crowd?.update(state, colors);
    this.dirty = true;
  }

  /** is the side that wears this colour a herd? (the battles know their sides by colour) */
  herd(color) { return !!this.colors && this.wild(this.colors.indexOf(color)); }

  /** who has a bomber circling: called by update() while it places the figures */
  _orbits(state, colors) {
    this.orbits.length = 0;
    let nr = 0;
    state.terr.forEach((t, tid) => {
      if (t.armies < 50) return;
      const b = this.spots[tid].banner, R = 2.1 * this.S, H = 3.3 * this.S;
      this._m.compose(this._p.set(b.x, b.y + H, b.z), this._q.identity(), this._s.set(R, 1, R));
      this.rings.setMatrixAt(nr, this._m); this.rings.setColorAt(nr++, colors[t.owner]);
      for (let k = 0; k < (t.armies >= 100 ? 2 : 1); k++) {
        const i = this.sets[0].bomber.n++;
        for (const set of this.sets) set.bomber.team.setColorAt(i, colors[t.owner]);
        this.orbits.push({ tid, i, x: b.x, y: b.y + H, z: b.z, ph: k * Math.PI + tid, R });
      }
    });
    this.rings.count = nr; this.rings.instanceMatrix.needsUpdate = true; if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
    this._fly(0);
  }
  /** the bombers move on their orbits, banked into the turn */
  _fly(dt) {
    if (!this.orbits.length) return;
    for (const o of this.orbits) {
      const ph = o.ph + this.time * 0.45, s = Math.sin(ph), c = Math.cos(ph);
      this._q.setFromAxisAngle(this._up, ph + Math.PI / 2).multiply(this._q2.setFromAxisAngle(this._z, -0.35));
      this._m.compose(this._p.set(o.x + s * o.R, o.y, o.z + c * o.R), this._q, this._s.setScalar(this.S * 1.25));
      for (const set of this.sets) set.bomber.team.setMatrixAt(o.i, this._m);
    }
    for (const set of this.sets) set.bomber.team.instanceMatrix.needsUpdate = true;
  }
  /** where the bomber over a territory is right now (a nuclear strike leaves from there), or null */
  orbitOf(tid) { const o = this.orbits.find(q => q.tid === tid); if (!o) return null; const ph = o.ph + this.time * 0.45; return { x: o.x + Math.sin(ph) * o.R, y: o.y, z: o.z + Math.cos(ph) * o.R }; }

  /** the troops of territory `tid` turn towards (x, z) for `secs` seconds, then back */
  face(tid, x, z, secs = 3) { this.aims.set(tid, { x, z, until: this.time + secs }); this.turning = true; this.crowd?.face(tid, x, z, secs); }
  aim(tid, x, z, secs) { this.face(tid, x, z, secs); }

  /** where figure `j` of a territory stands and what it is (for the battle's actors): {kind, x, y, z, yaw} or null */
  figure(tid, j) { const f = this.figs.filter(g => g.tid === tid)[j]; return f ? { kind: f.kind, x: f.o.x, y: f.o.y, z: f.o.z, yaw: f.yaw } : null; }

  /** camera, dist (to the point looked at), battles (gfx/battle.js's list): for the crowd; without them it rests */
  tick(dt, camera = null, dist = 0, battles = null) {
    this.time += dt;
    if (this.crowd && camera) {
      this.crowd.battle(battles); this.crowd.tick(dt, camera, dist);
      if (this.crowd.dirty) { this.crowd.dirty = false; this.dirty = true; }
    }
    this._fly(dt);
    if (!this.turning) return;
    let moving = false;
    const k = 1 - Math.exp(-dt * 9), sets = this.sets;
    for (const f of this.figs) {
      const a = this.aims.get(f.tid);
      const want = a && a.until > this.time ? Math.atan2(a.x - f.o.x, a.z - f.o.z) : f.o.yaw;
      let d = (want - f.yaw) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
      if (Math.abs(d) < 0.004) { if (a && a.until > this.time) moving = true; continue; }
      f.yaw += d * k; moving = true; this.touched.add(f.tid);
      this._set(f.ti >= 0 ? 'turret' : f.kind, f.ti >= 0 ? f.ti : f.i, f.o, f.yaw);
    }
    for (const set of sets) for (const m of Object.values(set)) m.team.instanceMatrix.needsUpdate = true;
    this.turning = moving; this.dirty = true;
  }

  dispose() { this.mat.dispose(); this.shadow.material.dispose(); this.crowd?.dispose(); this.depthMat?.dispose(); }
}
