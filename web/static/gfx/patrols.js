// The rest of an army: wherever one comes down in a land that is held, somebody of its owner is in the picture. Columns and horse on the
// roads, a company in a village, pickets with a fire, camps of tents, patrols across the fields, ships at sea.
//
//   a lattice of places, each cell twice as wide as the one below: the place of a wide cell IS the place of one of its four children, so
//   who is seen from far up still stands there when one comes near, and others appear between
//   a place ─▶ what is there (a road, a village, a border, open land, the sea) ─▶ a squad, always the same one
//   their size is that of every man in this picture (curves().man), wherever they stand; more armies in the land: narrower lattice
//
// Nothing is stored and nothing changes the game: owner, colour and number are read from the state whenever a picture is made. Squads
// are made in the slices of gfx/near.js; per picture only places are written into one buffer per kind of body.
//
// === squads ===  === drawing ===
import * as THREE from '../vendor/three.module.min.js';
import { clamp, smooth, part, merge, modelMaterial } from './geo.js?v=15';
import { parts } from './arsenal.js?v=2';
import { figure, CLOTH, K0 } from './crowd.js?v=1';
import { bits, HIGH } from './earth.js';

/** a finest cell as one number: thousands of them are asked for while the view flies */
export const cellAt = (i, j) => (i + 1048576) * 2097152 + j + 1048576;
export const CELL = 210; const TOP = 11, MESH = 0.5;                  // metres of the finest cell; how many levels; a cell's width in the picture, as a share of the distance
const SHIP = 9 / 1.8;                                    // a ship's model against a man
const MOST = { man: 1100, emu: 1100, rider: 240, gun: 60, tent: 260, flag: 90, fire: 60, ship: 60 }, FINE = { man: 130, emu: 160, rider: 30, gun: 12 }, STRIDE = 12;
const frac = v => v - Math.floor(v);

// === squads ===
const SORT = {
  /** three abreast behind their colours, an officer on horseback, a gun at the end */
  column(h, put) { const n = 5 + (h & 3) * 2; put('rider', 0, -2.6); put('flag', 0.8, -1); for (let r = 0; r < n; r++) for (const c of [-1, 0, 1]) put('man', c * 0.95, r * 1.35); if (h & 8) { put('gun', 0, n * 1.35 + 2.4); for (const c of [-1.3, 1.3]) put('man', c, n * 1.35 + 2.2); } },
  horse(h, put) { const n = 3 + (h & 3); put('flag', 0, -1); for (let r = 0; r < n; r++) for (const c of [-0.8, 0.8]) put('rider', c, r * 2.5); },
  patrol(h, put) { for (let r = 0; r < 4 + (h & 1); r++) put('man', (r & 1 ? 0.6 : -0.5), r * 1.7); },
  picket(h, put) { put('fire', 0, 0); put('tent', -3.4, -2.6, 0.5); put('flag', 2.6, -1.8); for (let k = 0; k < 5; k++) { const a = k * 1.1 + 0.4; put('man', Math.sin(a) * 1.9, Math.cos(a) * 1.9, a + Math.PI + (k > 2 ? Math.PI : 0)); } },
  camp(h, put) { const n = 3 + (h & 3); for (let k = 0; k < n; k++) for (const s of [-1, 1]) put('tent', (k - (n - 1) / 2) * 3.2, s * 4.6, s > 0 ? Math.PI : 0); put('fire', -1.6, 0); if (n > 4) put('fire', 4, 0.3); put('flag', 0.6, -1); put('gun', n * 1.6 + 2.6, 1.5, 0.6); for (let k = 0; k < 9; k++) { const a = k * 0.8 + (h >> 4 & 7), r = k < 5 ? 1.7 : 3 + (k & 1); put('man', -1.6 + Math.sin(a) * r, Math.cos(a) * r * 0.8, a + Math.PI); } for (const s of [-1, 1]) put('man', s * (n * 1.6 + 1.4), 6.4, s); },
  quarter(h, put) { put('flag', -0.6, -1.2); put('rider', 1, -2.8, Math.PI); for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) put('man', (c - 3.5) * 0.95, r * 1.2); },
  fleet(h, put) { put('ship', 0, 0); if (h & 1) put('ship', 2.6, 3.4, 0.1); if ((h & 6) === 6) put('ship', -2.9, 2.8, -0.1); },
};

export class Patrols {
  constructor(near, epoch) {
    Object.assign(this, { near, epoch: null, map: near.id, made: new Map(), sites: new Map(), wait: [], list: [], count: 0, tris: 0, meshes: null, _all: [], _at: {}, rich: 1 });
    this.U = near.U; this._equip(epoch);
  }
  _equip(epoch) {
    if (epoch === this.epoch) return; this.epoch = epoch; this._clear(); this.meshes = {};
    const all = { ...Object.fromEntries(['man', 'rider', 'gun', 'tent', 'flag', ...(parts(epoch, 'emu', 1) ? ['emu'] : [])].map(k => [k, figure(epoch, k)])), fire: { plain: fire() }, ship: { plain: ship(epoch) } };
    for (const [kind, g] of Object.entries(all)) this.meshes[kind] = [this._mesh(g.plain, MOST[kind], kind, false), g.fine && FINE[kind] ? this._mesh(g.fine, FINE[kind], kind, true) : null];
    this._all = Object.values(this.meshes).flat().filter(Boolean);
  }
  _mesh(g, cap, kind, fine) {
    const geo = new THREE.InstancedBufferGeometry(), buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage);
    for (const [n, a] of Object.entries(g.attributes)) geo.setAttribute(n, a); geo.index = g.index;
    for (const [n, o] of [['aAt', 0], ['aBig', 4], ['aHue', 8]]) geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, o)); geo.instanceCount = 0;
    const mesh = new THREE.Mesh(geo, material(this.U, fine || kind === 'ship' || kind === 'fire', ['man', 'rider', 'gun'].includes(kind), kind)); Object.assign(mesh, { frustumCulled: false, renderOrder: 2, visible: false, castShadow: false, receiveShadow: false }); this.near.group.add(mesh);
    return { mesh, buf, cap, n: 0, tris: (g.index ? g.index.count : g.attributes.position.count) / 3 };
  }
  _clear() { for (const m of Object.values(this.meshes || {}).flat()) if (m) { this.near.group.remove(m.mesh); m.mesh.geometry.dispose(); m.mesh.material.dispose(); } }

  /** the finest cell whose place stands for the cell (i, j) of level n: towards land first, else as the dice fall */
  _site(n, i, j) {
    if (!n) return [i, j]; const key = cellAt(i, j) * 16 + n, old = this.sites.get(key); if (old) return old;
    const h = bits(i, j, 100 + n) & 3, g = CELL * 2 ** (n - 1); let best = null, got = -1;
    for (let k = 0; k < 4; k++) { const q = (h + k) & 3, a = 2 * i + (q & 1), b = 2 * j + (q >> 1), v = this._worth(n - 1, (a + 0.5) * g, (b + 0.5) * g); if (v > got) { got = v; best = [a, b]; } }
    const s = this._site(n - 1, ...best); this.sites.set(key, s); if (this.sites.size > 40000) this.sites.clear(); return s;
  }
  _worth(n, x, z) { const M = this.near.M, t = this.near.land.tidAt(x / M, z / M); return t === null ? 0 : t < 0 ? 0.5 : n > 1 ? 2 : this.near.earth.cover(x, z).road < 160 ? 4 : 2; }
  /** who is at a finest cell; null: nobody can be there */
  _make(i, j) {
    const { near } = this, { earth, land, M } = near, h = bits(i, j, 120), x0 = (i + 0.25 + 0.5 * (h & 255) / 255) * CELL, z0 = (j + 0.25 + 0.5 * (h >>> 8 & 255) / 255) * CELL, dice = (h >>> 16 & 255) / 255, kind = h >>> 24, t0 = land.tidAt(x0 / M, z0 / M);
    const open = (x, z) => { const t = land.tidAt(x / M, z / M); return t !== null && t >= 0 && earth.height(x, z) > 2; };
    let sort = 'patrol', x = x0, z = z0, yaw = dice * 6.283, path = null;
    if (t0 === null || earth.height(x0, z0) < -2) { if (earth.height(x0, z0) > -4 || earth.shore(x0, z0) > -1200) return null; sort = 'fleet'; path = { x0, z0, dx: Math.sin(yaw), dz: Math.cos(yaw), long: 2600, v: 4 }; }
    else {
      if (t0 < 0) return null; const c = earth.cover(x0, z0), way = c.road < 420 ? earth.way(x0, z0) : null;
      if (way && dice < 0.8) { sort = kind % 5 < 2 ? 'horse' : 'column'; const pts = []; let last = null, s = 0; for (let k = 0; k <= 120; k++) { const p = earth.road(way, k / 120); if (last) s += Math.hypot(p.x - last.x, p.z - last.z); pts.push({ x: p.x, z: p.z, h: earth.height(p.x, p.z), s }); last = p; } path = { pts, long: s, v: sort === 'horse' ? 2.6 : 1.3 }; }
      else if (c.town && Math.hypot(c.town.x - x0, c.town.z - z0) < CELL * 1.2) { sort = 'quarter'; x = c.town.x - 8; z = c.town.z + 12; yaw = 0; }
      else {
        const edge = [[3500, 0], [-3500, 0], [0, 3500], [0, -3500]].some(([a, b]) => { const t = land.tidAt((x0 + a) / M, (z0 + b) / M); return t !== null && t >= 0 && t !== t0; });
        sort = edge ? (dice < 0.3 ? 'picket' : dice < 0.38 ? 'camp' : 'patrol') : c.road < 60 || dice > 0.86 ? 'picket' : dice > 0.66 ? 'camp' : 'patrol';
        if (sort !== 'patrol') for (let k = 0; k < 6; k++) { const q = earth.cover(x, z); if (q.forest < -0.05 && q.road > 14 && q.brook > 26 && !(q.town && q.sweep > 0)) break; x = x0 + Math.cos(k * 2.4) * (25 + k * 14); z = z0 + Math.sin(k * 2.4) * (25 + k * 14); }
        else path = { x0, z0, dx: Math.sin(yaw), dz: Math.cos(yaw), long: 170, v: 1.1 };
      }
    }
    if (sort !== 'fleet' && !open(x, z)) return null;
    const men = []; SORT[sort](h >>> 20, (k, a, b, w = 0) => men.push([k, a, b, w, frac(Math.sin((h & 4095) + men.length * 12.9) * 43758.5)]));
    const s = { x, z, yaw, sort, path, men, start: dice * (path?.long || 0), now: 0, tid: sort === 'fleet' ? -1 : land.tidAt(x / M, z / M) };
    if (path && !path.pts) { const n = 12, half = path.long / 2; path.pts = Array.from({ length: n + 1 }, (_, k) => { const u = k / n * path.long - half, a = x + path.dx * u, b = z + path.dz * u; return { x: a, z: b, h: sort === 'fleet' ? 0 : earth.height(a, b), s: k / n * path.long }; }); }
    if (!path) s.h = earth.height(x, z);
    if (sort === 'fleet') for (let r = 1; r < 40 && s.tid < 0; r++) { const a = r * 2.4, t = land.tidAt(x / M + Math.sin(a) * r * 0.35, z / M + Math.cos(a) * r * 0.35); if (t !== null) s.tid = t; }      // the fleet of the nearest coast
    return s;
  }
  /** a place on a squad's way, s metres along it; beyond its ends straight on */
  _on(path, s, out) {
    const P = path.pts, n = P.length - 1; let k = clamp(Math.floor(s / path.long * n), 0, n - 1); while (k > 0 && P[k].s > s) k--; while (k < n - 1 && P[k + 1].s < s) k++;
    const a = P[k], b = P[k + 1], u = (s - a.s) / Math.max(1e-6, b.s - a.s), w = clamp(u, 0, 1); out.x = a.x + (b.x - a.x) * u; out.z = a.z + (b.z - a.z) * u; out.h = a.h + (b.h - a.h) * w; out.yaw = Math.atan2(b.x - a.x, b.z - a.z); return out;
  }
  /** which places count around (x, z): per level the cells in whose range the eye is; the widest level of a place is its own */
  look(x, z, high, far) { this.search = this._seek(x, z, high, far); }
  /** the search itself, a cell at a time (work() takes its steps): who stood in the picture stays until it is done */
  *_seek(x, z, high, far) {
    const seen = new Map();
    for (let n = TOP; n >= 0; n--) {
      const g = CELL * 2 ** n, R = Math.min(far, g / MESH * 1.9); if (R < high * 0.8) break;
      for (let j = Math.floor((z - R) / g); j <= (z + R) / g; j++) for (let i = Math.floor((x - R) / g); i <= (x + R) / g; i++) { const s = this._site(n, i, j), key = cellAt(s[0], s[1]); if (!seen.has(key)) seen.set(key, [s, g]); yield; }
    }
    this.wait.length = 0; this.list = []; for (const [key, [[i, j], g]] of seen) { const q = this.made.get(key); if (q === undefined) { this.wait.push([Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z) / g, i, j, key, g]); } else if (q) { q.g = g; this.list.push(q); } }
    this.wait.sort((a, b) => b[0] - a[0]); if (this.made.size > 1500) for (const k of this.made.keys()) if (!seen.has(k)) this.made.delete(k);      // (that nobody can be at a place in sight is kept as well)
  }
  get busy() { return !!this.search || this.wait.length > 0; }
  work() { if (this.search) { if (this.search.next().done) this.search = null; return true; } const w = this.wait.pop(); if (!w) return false; const q = this._make(w[1], w[2]); this.made.set(w[3], q); if (q) { q.g = w[4]; q.born = this.U.uNow.value; this.list.push(q); } return true; }

  /** the men in sight into the buffers; c: the curves of this distance, share: how present they are at all, 0 .. 1 */
  fill(c, ex, ey, ez, share) {
    const { near, _all, _at: at } = this, { earth, M, army } = near, ax = earth.anchor.x * M, az = earth.anchor.z * M, terr = army.state.terr, now = this.U.uNow.value; this.count = this.tris = this.squads = 0;
    for (const m of _all) m.n = 0;
    const man = c.man(army.S) * M, put = (kind, x, y, z, yaw, size, seed, walk, hue, who) => {
      const own = this.taken?.get(who); if (own) { own.x = x; own.z = z; own.yaw = yaw; own.seen = now; return; }      // in somebody's hand (gfx/play.js): where his place is now
      const [plain, fine] = this.meshes[kind], far = Math.hypot(x - ex, y - ey, z - ez); if (far < (near.afoot ? 0.9 : 4) && kind !== 'ship' || size / far < 0.0006) return;      // before the lens, or less than a pixel
      const m = fine && fine.n < fine.cap * this.rich && size / far > 0.012 ? fine : plain; if (m.n >= m.cap * this.rich) return;
      if (this.taken) (m.who ||= [])[m.n] = who; const A = m.buf.array, o = m.n++ * STRIDE; A[o] = x - ax; A[o + 1] = 0; A[o + 2] = z - az; A[o + 3] = yaw; A[o + 4] = size; A[o + 5] = seed; A[o + 6] = walk; A[o + 7] = 0; A[o + 8] = hue.r; A[o + 9] = hue.g; A[o + 10] = hue.b;
    };
    for (const s of this.list) {
      const t = terr[s.tid]; if (!t) continue; const herd = army.wild?.(t.owner), hue = near.colour(s.tid), dense = clamp(0.8 + 0.09 * t.armies, 0.85, 1.7);
      let cx = s.x, cz = s.z, ch = s.h, along = 0, back = false;
      if (s.path) { const P = s.path, way = (s.start + P.v * now) % (2 * P.long); back = way > P.long; along = back ? 2 * P.long - way : way; this._on(P, along, at); cx = at.x; cz = at.z; ch = at.h; }
      const dx = cx - ex, dz = cz - ez, flat = Math.hypot(dx, dz), board = Math.max(0, earth.base.hF(cx / M, cz / M)) * M * c.flat, base = board + Math.max(0, ch) * c.tall * c.true, far = Math.hypot(flat, base - ey);
      // near enough for its level; not beside the castle, where the army itself stands
      let here = share * smooth(MESH * 0.62, MESH * 0.95, s.g * dense / far) * Math.min(1, (now - s.born) * 1.6); { const b = near.spots[s.tid].banner, q = Math.hypot(b.x * M - cx, b.z * M - cz); here *= smooth(3.2, 4.6, q / (c.camp * M)); }
      if (here < 0.02 || !near.sees(cx, cz, Math.max(60, far * 0.12))) continue; this.squads++;
      for (const who of s.men) {
        const [slot, a, b, w, seed] = who, kind = herd && slot !== 'ship' ? 'emu' : slot; if (herd && slot !== 'man' && slot !== 'rider' && slot !== 'ship') continue;      // a herd has neither tents nor flags
        const u = kind === 'ship' ? man * SHIP ** c.done : man; let x, z, yaw;
        if (s.path) { this._on(s.path, along + (back ? 1 : -1) * b * u, at); yaw = at.yaw + (back ? Math.PI : 0); x = at.x + Math.cos(yaw) * a * u; z = at.z - Math.sin(yaw) * a * u; }
        else { const q = Math.cos(s.yaw), r = Math.sin(s.yaw); x = cx + (q * a - r * b) * u; z = cz - (r * a + q * b) * u; yaw = s.yaw + w; }
        put(kind, x, base, z, yaw + (seed - 0.5) * (kind === 'man' ? 0.24 : 0.06), u * here * (K0[kind] ?? 1) ** (1 - c.done) * (kind === 'man' ? 0.94 + 0.12 * frac(seed * 7) : 1), seed, s.path && s.sort !== 'fleet' ? 1 : 0, hue, who);
      }
    }
    for (const m of _all) { m.mesh.geometry.instanceCount = m.n; m.mesh.visible = m.n > 0; m.buf.clearUpdateRanges(); if (m.n) { m.buf.addUpdateRange(0, m.n * STRIDE); m.buf.needsUpdate = true; } this.count += m.n; this.tris += m.n * m.tris; }
  }
  hide() { for (const m of this._all) m.mesh.visible = false; this.count = this.tris = 0; this.wait.length = 0; }
  dispose() { this._clear(); }
}

// === drawing ===
function material(U, textured, cloth, kind) {
  const m = textured ? modelMaterial() : new THREE.MeshLambertMaterial({ vertexColors: true }); m.customProgramCacheKey = () => 'patrol-2' + textured + cloth + (kind === 'ship') + (kind === 'fire');
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `attribute vec3 aPart; attribute vec4 aAt; attribute vec4 aBig; attribute vec4 aHue; uniform float uNow; ${CLOTH} ${HIGH}\n` + sh.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      vec3 pb = position; float step_ = uNow * 6.8 + aBig.y * 6.28, cw = cos(aAt.w), sw = sin(aAt.w);
      ${kind === 'ship' ? 'pb.y += 0.05 * sin(uNow * 0.9 + aBig.y * 6.0); pb.x += pb.y * 0.05 * sin(uNow * 0.7 + aBig.y * 9.0);' : kind === 'fire' ? 'pb.xz += step(0.2, pb.y) * pb.y * 0.22 * vec2(sin(uNow * 9.0 + pb.y * 7.0), cos(uNow * 11.0 + pb.y * 5.0));' : `pb.x += aPart.y * 0.1 * sin(uNow * 5.3 + aBig.y * 41.0 + position.z * 8.0);
      if (aBig.z > 0.5 && aPart.z < 0.5) { pb.y += 0.035 * abs(sin(step_)); pb.z += (1.0 - smoothstep(0.0, 0.45, position.y)) * 0.17 * sin(step_) * sign(position.x + 0.001); } else pb.z += pb.y * 0.03 * sin(uNow * (0.8 + aBig.y) + aBig.y * 57.0);`}
      vColor.rgb = color.rgb * mix(vec3(1.0), ${cloth ? 'cloth(aHue.rgb, position, 1.0)' : 'aHue.rgb'}, aPart.x);${kind === 'fire' ? ' vColor.rgb *= 1.0 + 0.3 * sin(uNow * 13.0 + aBig.y * 9.0);' : ''}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = aPart.z > 0.5 ? normal : vec3(cw * normal.x + sw * normal.z, normal.y, cw * normal.z - sw * normal.x);')
      .replace('#include <begin_vertex>', 'vec3 transformed = (aPart.z > 0.5 ? pb : vec3(cw * pb.x + sw * pb.z, pb.y, cw * pb.z - sw * pb.x)) * aBig.x + vec3(aAt.x, groundAt(aAt.xz) - 0.03 * aBig.x, aAt.z);');
    // a fire gives light of its own, the more the darker it is
    if (kind === 'fire') { sh.vertexShader = 'varying float vHot;\n' + sh.vertexShader.replace('vec3 pb = position;', 'vHot = step(0.14, position.y); vec3 pb = position;'); sh.fragmentShader = 'varying float vHot; uniform float uNight;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vHot * (0.5 + 2.2 * uNight);'); }
  };
  return m;
}
/** a model of the arsenal as a body: which parts take the owner's colour */
function body(list, size) {
  const own = list.filter(p => p.team), rest = list.filter(p => !p.team), g = merge([...own, ...rest], { ao: 0.3 }), n = g.attributes.position.count, k = own.reduce((a, p) => a + (p.g.index ? p.g.index.count : p.g.attributes.position.count), 0), a = new Float32Array(n * 3);
  for (let i = 0; i < k; i++) a[i * 3] = 1; g.setAttribute('aPart', new THREE.BufferAttribute(a, 3)); g.scale(size, size, size); for (const p of list) p.g.dispose(); return g;
}
const ship = epoch => body(parts(epoch, 'warship', 0) || parts(epoch, 'boat', 0), 1.1);
const fire = () => body([...[0, 1, 2].map(k => part(new THREE.BoxGeometry(0.75, 0.1, 0.1), '#4a3222', [0, 0.06, 0], [0, k * 1.05, 0])), ...[[0.2, 0.62, '#ff8a1e'], [0.13, 0.44, '#ffd35a']].map(([r, h, c]) => part(new THREE.ConeGeometry(r, h, 6, 2), c, [0, h / 2 + 0.08, 0]))], 1);
