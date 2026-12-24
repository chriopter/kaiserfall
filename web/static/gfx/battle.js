// The fighting, shown: when an attack is rolled the two armies visibly fight at their border. Cosmetic only: the game
// state and the dice are final before any of this starts, nothing here is waited for, several battles overlap.
//
//   start(b) ──▶ gfx/route.js: is there land or water between the two?
//     land       both sides march over their own ground to the front, face each other and fight in the manner of the map's epoch
//     sea        embark ─▶ cross (escorts beside the boats) ─▶ shelling, a guard ship is sunk ─▶ the bows run up the beach, the
//                men jump ashore ─▶ the decision on the beach. Boats keep to the water, men to the land
//     the end    conquered: the winner's survivors march to the fort, the flag changes hands (a ring and sparks in the
//                new colour); a defender left standing flees; otherwise both sides walk back
//     after      the fallen stay for a while, then sink into the ground; craters and haze linger (gfx/fx.js)
//   charge(b)  the same before the dice are known (a room the server leads): they march and fight on until settle() says how it ended
//   a blitz is one long battle (its length grows with the number of rolls), not a row of bangs
//
//   the epochs (gfx/arsenal.js has the figures), by the armies committed: 0: 1-4, 1: 5-14, 2: 15-39, 3: 40-99, 4: 100+
//                    0                        1                    2                          3 and 4
//     welt           rifles, rushes           field guns           tanks, fighters            bombers, barrage (4: rarely the nuclear strike)
//        at sea      landing craft or a       destroyer, guard     submarine, two destroyers, bombers
//                    submarine's boats        ship torpedoed       fighters
//     mittelmeer     javelins, then swords    horsemen             elephants, a catapult      catapults with fire pots, clouds of arrows
//        at sea      galleys                  a trireme rams the guard ship                   several, fire
//     mesopotamien   spearmen, archers        chariots             battering rams             siege towers, burning arrows
//        at sea      river boats              a bireme, burning arrows set the guard ship alight
//     weltraum       as welt, with beams; at sea ferries and frigates over the void, no submarine, no nuclear strike
//     nordamerika    volleys, bayonets        a cannon, dragoons   a battery                  mortars, the grand battery
//        at sea      ship's boats             a frigate's broadsides
//   several manners of fighting per epoch (STYLES), drawn at random
//
//   budget: 6 battles at once (a seventh ends the oldest); pools per slot (CAP); every slot is one draw call, its mesh is made
//           when it is first needed; far from the camera the plain models are drawn (decided per picture: the close view
//           keeps the fine ones); "niedrig" halves the actors and drops the haze, "aus" shows nothing
//   a battle's own clockwork (bt.queue) ends with it: after clear() nothing more happens
//   sound:  'bollwerk:fx' events: march, volley, cannon, tankshot, impact (explosion comes from fx), flag, rout, bomber, bombs,
//           nuke_launch (nuke_flash and nuke_blast come from fx.nuke). What exactly it was is in the event's `v`:
//           arrows, javelin, musket, melee, catapult, stone, ram, hooves, elephant, mortar, broadside, naval, torpedo, dive, oars, engine,
//           splash, landing, sink, propeller, strafe
//
// === pool ===  === battle ===  === on land ===  === across the water ===  === in the air ===  === shooting ===  === clock ===  === actors ===
import * as THREE from '../vendor/three.module.min.js';
import { figureMaterial, figureMesh, MUZZLE } from './units.js?v=17';
import { PIVOT, HERD, inherit } from './arsenal.js?v=2';
import { Routes, track } from './route.js?v=2';
import * as W from './warfx.js?v=2';

const CAP = { soldier: 44, soldier2: 44, rider: 14, gun: 14, tank: 12, turret: 12, engine: 6, arm: 6, boat: 18, warship: 10, sub: 5, air: 8, bomber: 6, arrow: 170, rock: 36, emu: 24, emu2: 12, emurun: 44, emu5: 10, emu10: 8 };
const BEAM = [0.16, 0.85, 1];                 // a shot among the stars
const MAX_BATTLES = 6, FOOT = new Set(['soldier', 'soldier2', 'emu', 'emu2', 'emurun']);
const rnd = (a, b) => a + Math.random() * (b - a), any = l => l[Math.floor(Math.random() * l.length)];
const ease = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ladder = n => n >= 100 ? 4 : n >= 40 ? 3 : n >= 15 ? 2 : n >= 5 ? 1 : 0;

// what a slot fights with in each epoch; a slot without an entry fights hand to hand
const ARMS = {
  welt: { soldier: 'rifle', soldier2: 'rifle', gun: 'shell', tank: 'shell', warship: 'shell', sub: 'shell' },
  mittelmeer: { soldier: 'javelin', soldier2: 'arrow', tank: 'arrow', engine: 'stone', warship: 'arrow' },
  mesopotamien: { soldier2: 'arrow', gun: 'arrow', rider: 'arrow', engine: 'arrow', tank: 'arrow', warship: 'arrow' },
  mittelalter: { soldier2: 'arrow', rider: 'arrow', gun: 'ball', engine: 'stone', warship: 'arrow' },
  ostasien: { soldier2: 'musket', rider: 'arrow', gun: 'ball', tank: 'arrow', engine: 'stone', warship: 'ball' },
  nordamerika: { soldier: 'musket', soldier2: 'musket', tank: 'ball', engine: 'bomb', warship: 'broadside' },
  weltraum: { soldier: 'rifle', soldier2: 'rifle', gun: 'shell', tank: 'shell', warship: 'shell' },
  emukrieg: { soldier: 'rifle', soldier2: 'rifle', gun: 'lewis', tank: 'lewis' },      // (the emus have nothing but their legs)
  xuanzang: { soldier2: 'arrow', rider: 'arrow', engine: 'stone', warship: 'arrow' },
  peloponnes: { soldier2: 'arrow', warship: 'arrow' },
  mongolen: { soldier2: 'arrow', rider: 'arrow', engine: 'stone', warship: 'arrow' },
};
// the heavier pieces by step: [slot, how many]; `flank`: they ride round the side and charge, `back`: they stay behind the line
const PIECES = {
  welt: [[], [['gun', 1]], [['gun', 1], ['tank', 2]], [['gun', 1], ['tank', 3]], [['gun', 2], ['tank', 4]]],
  mittelmeer: [[], [['rider', 2]], [['tank', 2], ['engine', 1]], [['tank', 2], ['engine', 2], ['rider', 2]], [['tank', 3], ['engine', 2], ['rider', 3]]],
  mesopotamien: [[], [['gun', 2]], [['tank', 1], ['gun', 2]], [['engine', 1], ['tank', 2], ['gun', 2]], [['engine', 2], ['tank', 2], ['gun', 3]]],
  mittelalter: [[], [['rider', 2]], [['tank', 2], ['gun', 1]], [['tank', 2], ['engine', 1], ['rider', 2]], [['tank', 3], ['engine', 2], ['gun', 2]]],
  ostasien: [[], [['rider', 2]], [['gun', 2], ['rider', 1]], [['tank', 1], ['gun', 2], ['rider', 2]], [['tank', 2], ['engine', 1], ['gun', 3]]],
  nordamerika: [[], [['tank', 1], ['gun', 1]], [['tank', 2], ['gun', 2]], [['tank', 2], ['engine', 1], ['gun', 2]], [['tank', 3], ['engine', 2], ['gun', 3]]],
  weltraum: [[], [['gun', 1]], [['gun', 1], ['tank', 2]], [['gun', 1], ['tank', 3]], [['gun', 2], ['tank', 4]]],
  emukrieg: [[], [['gun', 1]], [['gun', 1], ['tank', 1]], [['gun', 2], ['tank', 2]], [['gun', 2], ['tank', 3]]],
  xuanzang: [[], [['rider', 2]], [['rider', 3]], [['engine', 1], ['rider', 3]], [['engine', 2], ['rider', 4]]],
  peloponnes: [[], [['rider', 2]], [['rider', 2]], [['tank', 1], ['rider', 2]], [['tank', 2], ['rider', 3]]],
  mongolen: [[], [['rider', 3]], [['rider', 4]], [['engine', 1], ['rider', 4]], [['engine', 2], ['rider', 5]]],
};
const CHARGES = { mittelmeer: new Set(['rider', 'tank']), mesopotamien: new Set(['gun', 'tank']), nordamerika: new Set(['gun']), mittelalter: new Set(['rider', 'tank']), ostasien: new Set(['rider']), welt: new Set(['tank']), weltraum: new Set(['tank']), emukrieg: new Set() };
/** the epochs with engines and rifles: they keep their distance, fly and shell; everybody else closes in */
const MODERN = new Set(['welt', 'weltraum', 'emukrieg']);
/** modern, but without shells, aircraft and what comes from behind the line */
const SMALL = new Set(['emukrieg']);
const STYLES = { welt: ['line', 'rush', 'rush'], mittelmeer: ['storm', 'storm', 'shower'], mesopotamien: ['shower', 'storm'], nordamerika: ['line', 'storm', 'storm'], mittelalter: ['storm', 'shower', 'storm'], ostasien: ['line', 'storm', 'shower'], weltraum: ['line', 'rush', 'rush'], emukrieg: ['line'] };
// ships: scale, the half length and half width of the hull at scale 1, the deck the men stand on
const SHIP = { boat: { k: 0.62, l: { welt: 1.1, mittelmeer: 1.4, mesopotamien: 1.3, nordamerika: 1.15, mittelalter: 1.3, ostasien: 1.3, weltraum: 1.05, emukrieg: 1.1 }, w: 0.42, deck: 0.13 }, warship: { k: 0.52, w: 0.45 }, sub: { k: 0.52, w: 0.28 } };
[STYLES, CHARGES, SHIP.boat.l].forEach(inherit);
/** without gunpowder nothing bursts */
const COLD = new Set(['mesopotamien', 'hammurabi', 'kadesch', 'alexander', 'streitende', 'reichskrise', 'maurya', 'heraclius', 'kreuzzug', 'xuanzang', 'peloponnes', 'mongolen']);

export class Battles {
  constructor(scene, fx) {
    this.fx = fx; this.level = 2; this.S = 1; this.land = null; this.army = null; this.time = 0; this.dirty = false;
    this.group = new THREE.Group(); this.fine = new THREE.Group(); this.plain = new THREE.Group(); this.group.add(this.fine, this.plain); scene.add(this.group);
    this.mat = figureMaterial(); this.epoch = 'welt'; this.routes = null;
    // === pool ===
    this.sets = {}; this.free = {}; this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const k of Object.keys(CAP)) this.free[k] = Array.from({ length: CAP[k] }, (_, i) => CAP[k] - 1 - i);      // the lowest index is taken first
    this.actors = []; this.battles = []; this.missiles = []; this.lastNuke = -1e9;
    this._m = new THREE.Matrix4(); this._n = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._d = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0); this._x = new THREE.Vector3(1, 0, 0); this._z = new THREE.Vector3(0, 0, 1);
    this._lod(null);
    scene.onBeforeRender = (_r, _s, camera) => this._lod(camera);
  }
  setBoard(land, army, S) { this.clear(); this.land = land; this.army = army; this.S = S; this.routes = null; }
  setLevel(l) { this.level = l; if (!l) this.clear(); }
  /** everything ends at once: figures, shots in the air, what the battles still had in mind */
  clear() {
    for (const a of this.actors) this._release(a);
    for (const m of this.missiles) this._drop(m);
    this.actors.length = this.battles.length = this.missiles.length = 0; this.dirty = true; this._upload();
  }
  /** where a hull lies: on the water, or between the worlds a little over nothing */
  get afloat() { return this.epoch === 'weltraum' ? 0.5 * this.S : 0.04; }
  get busy() { return this.actors.length > 0; }
  // Lingering smoke and departing figures must not block the next command.
  get resolving() { return this.battles.some(b => !b.done || b.t < b.revealAt); }
  /** the fine models near the camera, the plain ones from afar: asked before every picture, for each camera */
  _lod(camera) {
    let near = false;
    if (camera && this.battles.length) { const p = camera.position, far = this.level === 2 ? 36 : 20; near = this.battles.some(b => (p.x - b.mx) ** 2 + p.y ** 2 + (p.z - b.mz) ** 2 < far * far); }
    this.fine.visible = near; this.plain.visible = !near;
  }
  /** the first figures stand ready, so that their shader is made before the first attack (gfx/warm.js) */
  warm() { const epoch = this.army?.epoch; if (epoch && epoch !== this.epoch) this._dress(epoch); for (const k of ['soldier', 'soldier2']) this._mesh(k); }
  /** what the first fights would have to make: the models of every slot, the ways between neighbours; one a step (gfx/warm.js, idly) */
  *rehearse() {
    for (const k of Object.keys(CAP)) { this._mesh(k); yield; }
    const { army } = this, terr = army.state.terr; this.routes ||= new Routes(this.land, army.state);
    for (let i = 0; i < terr.length; i++) for (const j of terr[i].adj) { this.routes.way(i, j, army.spots[i].banner, army.spots[j].banner); yield; }
  }
  _dress(epoch) { this.clear(); for (const s of Object.values(this.sets)) if (s) { this.fine.remove(s.fine); this.plain.remove(s.plain); } this.sets = {}; this.epoch = epoch; }
  /** the mesh of a slot, made when the first figure of its kind steps up (fine and plain share places and colours) */
  _mesh(kind) {
    if (this.sets[kind] !== undefined) return this.sets[kind];
    const fine = figureMesh(this.fine, this.mat, this.epoch, kind, 0, CAP[kind]);
    if (!fine) return (this.sets[kind] = null);
    const plain = figureMesh(this.plain, this.mat, this.epoch, kind, 1, CAP[kind]);
    plain.instanceMatrix = fine.instanceMatrix; plain.instanceColor = fine.instanceColor;
    for (let i = 0; i < CAP[kind]; i++) fine.setMatrixAt(i, this.zero);
    return (this.sets[kind] = { fine, plain, team: fine });
  }
  _cue(t, x, z, size, v) {
    if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent !== 'undefined')
      window.dispatchEvent(new CustomEvent('bollwerk:fx', { detail: { t, x, z, size: clamp(size, 0, 1), ...(v ? { v } : {}) } }));
  }

  // === battle ===
  /** b: {from, to (territory ids), lossA, lossD, conquered, rounds, force, garrison, colorA, colorD (THREE.Color: the two sides as they fought)} */
  start(b) {
    if (this.level === 0 || !this.land) return;
    const { land, army, S } = this, A = army.spots[b.from].banner, D = army.spots[b.to].banner;
    while (this.battles.length >= MAX_BATTLES) this._finish(this.battles.shift(), true);
    const epoch = army.epoch || 'welt';
    if (epoch !== this.epoch) this._dress(epoch);
    this.routes = this.routes || new Routes(land, army.state);
    const way = this.routes.way(b.from, b.to, A, D), lite = this.level < 2, blitz = (b.rounds || 1) > 1;
    const step = ladder(b.force || 0), stepD = ladder(b.garrison || 0);
    let T = (blitz ? Math.min(6.5, 2.2 + 0.45 * b.rounds) : 2.3) * (lite ? 0.75 : 1) + (blitz ? step * 0.5 : 0);
    if (!MODERN.has(epoch)) T = Math.max(T, 2.9);                      // volleys first, then the charge
    if (way.sea) T = Math.min(8, Math.max(4.7, T + 1.9));
    const nA = Math.min(lite ? 5 : 10, Math.max(3 + step, b.lossA + 2 + (blitz ? 2 : 0))), nD = Math.min(lite ? 4 : 9, b.conquered ? Math.max(2, b.lossD) : Math.max(2, b.lossD + 1));
    const bt = { ...b, way, epoch, step, stepD, lite, t: 0, T, a: [], d: [], ha: [], hd: [], x: [], queue: [], side: 0, haze: 0.5, melee: 0, done: false, A, D, ux: 0, uz: 1, hx: 0, hz: 1, mx: D.x, mz: D.z,
                 nA, nD, fallA: Math.min(b.lossA, nA - 1), fallD: b.conquered ? nD : Math.min(b.lossD, nD - 1), fa: 0, fd: 0, style: any(STYLES[epoch]), wreckA: b.lossA >= 10, wreckD: b.lossD >= 10 };
    if (way.sea) this._landing(bt); else this._field(bt);
    this.battles.push(bt);
    if (MODERN.has(epoch) && !SMALL.has(epoch)) this._airForce(bt);
    if (b.focus) b.focus(bt.mx, bt.mz);
    return bt;
  }
  /** a battle whose end is still open: nobody falls, nobody wins until settle(); undefined: nothing is shown */
  charge(b) { const bt = this.start({ ...b, lossA: 0, lossD: 0, conquered: false }); if (bt) bt.open0 = true; return bt; }
  settle(bt, r) {
    Object.assign(bt, { open0: false, lossA: r.lossA, lossD: r.lossD, conquered: r.conquered, fallA: Math.min(r.lossA, bt.nA - 1), fallD: r.conquered ? bt.nD : Math.min(r.lossD, bt.nD - 1), wreckA: r.lossA >= 10, wreckD: r.lossD >= 10 });
  }
  /** what stands for a slot on this side: a man, or in a herd a bird that runs */
  _of(kind, color) { if (!this.army.herd?.(color)) return kind; const k = HERD[kind] || kind; return FOOT.has(k) ? 'emurun' : k; }
  _at(bt, t, fn) { bt.queue.push({ t, fn }); }

  // === on land ===
  _field(bt) {
    const { S, army, land } = this, ta = track(bt.way.a), tb = track(bt.way.b), F = bt.way.b[0];
    const p = ta.at(ta.len - 1.8 * S), q = tb.at(1.8 * S);
    let ux = q.x - p.x, uz = q.z - p.z; const l = Math.hypot(ux, uz); if (l > 0.1) { ux /= l; uz /= l; } else { ux = p.ux; uz = p.uz; }
    Object.assign(bt, { ta, tb, ux, uz, hx: ux, hz: uz, mx: F.x, mz: F.z, bx: F.x, bz: F.z, open: 0.75, volley: 0.6, shell: 0.75, barrage: 0.6 });
    const gap = MODERN.has(bt.epoch) ? 1.45 : bt.epoch === 'nordamerika' ? 1.5 : 1.7;
    // the two lines: anchored on the way, which is dry, spread sideways as far as the land goes
    this._line(bt, bt.nA, bt.a, 1, ta, ta.len - gap * S, -1, bt.colorA);
    this._line(bt, bt.nD, bt.d, -1, tb, gap * S, 1, bt.colorD);
    this._pieces(bt, bt.step, bt.ha, 1, ta, ta.len - (gap + 0.35) * S, -1, bt.colorA);
    this._pieces(bt, Math.min(3, bt.stepD), bt.hd, -1, tb, (gap + 0.35) * S, 1, bt.colorD);
    army.face(bt.from, F.x, F.z, bt.T + 1); army.face(bt.to, F.x, F.z, bt.T + 1);
    this._cue('march', p.x, p.z, 0.4);
    if (bt.ha.some(a => a.kind === 'rider' || (a.kind === 'gun' && !MODERN.has(bt.epoch)))) this._cue('march', p.x, p.z, 0.6, 'hooves');
    this._manner(bt, 0.8);
    void land;
  }
  /** a place in the formation: `s` on the track, `side` across, clipped to dry ground */
  _slot(bt, tr, s, side, shore) {
    const o = tr.at(s), k = clamp(s, 0, tr.len), over = s - k, x0 = o.x + bt.hx * over * (tr === bt.ta ? 1 : 1), z0 = o.z + bt.hz * over;
    const c = this._around(bt, this.routes.clip(o.x, o.z, x0 - bt.hz * side, z0 + bt.hx * side, shore));
    return { x: c.x, z: c.z, s: k };
  }
  /** beside a fort, not in it */
  _around(bt, p) {
    for (const F of [bt.A, bt.D]) {
      const r = 0.92 * this.S, dx = p.x - F.x, dz = p.z - F.z, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      const a = d > 0.05 ? Math.atan2(dx, dz) : Math.atan2(bt.hx, bt.hz);
      for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const x = F.x + Math.sin(a + t) * r, z = F.z + Math.cos(a + t) * r; if (this.routes.dry(x, z) && this.routes.sea(x, z) < -0.12) return { x, z }; }
    }
    return p;
  }
  /** n men in ranks; dir 1: the attacker; they come along the track from `back` (-1: from its start, 1: from its end) */
  _line(bt, n, list, dir, tr, s, back, color) {
    const { S } = this, per = n > 7 ? 5 : n > 4 ? 4 : n;
    for (let j = 0; j < n; j++) {
      const row = Math.floor(j / per), inRow = Math.min(per, n - row * per), side = ((j % per) - (inRow - 1) / 2 + (row % 2 ? 0.28 : 0)) * 0.5 * S;
      // the bows stand behind the shields
      const kind = MODERN.has(bt.epoch) ? (j % 2 ? 'soldier2' : 'soldier') : bt.epoch === 'nordamerika' ? (bt.style === 'line' || row || j % 3 ? 'soldier' : 'soldier2') : row || (n <= per && j % 2) || bt.style === 'shower' && j % 3 === 1 ? 'soldier2' : 'soldier';
      const at = this._slot(bt, tr, s + back * row * 0.55 * S, side + rnd(-0.06, 0.06) * S);
      const a = this._recruit(bt, this._of(kind, color), color, tr, at, back, dir, side, j);
      if (a) list.push(a);
    }
  }
  /** the heavier pieces beside the line: the camera looks over the right shoulder, so the first one stands on the left */
  _pieces(bt, step, list, dir, tr, s, back, color) {
    const { S } = this;
    let k = 0;
    for (const [kind, n] of PIECES[bt.epoch][step]) for (let i = 0; i < (bt.lite ? Math.min(1, n) : n); i++, k++) {
      const hand = (k % 2 ? 1 : -1) * dir, deep = kind === 'engine' ? 1 : kind === 'gun' && MODERN.has(bt.epoch) ? 0.4 : 0.1, side = hand * (1.75 + Math.floor(k / 2) * 1.25) * S;
      // on a wing; where the land is too narrow for that, before the attacker's men or behind the defender's
      const row = deep + Math.floor(k / 2) * 0.45, taken = p => list.concat(dir > 0 ? bt.a : bt.d).some(o => Math.hypot(o.tx - p.x, o.tz - p.z) < (o.heavy ? 1.1 : 0.62) * S);
      let at = this._slot(bt, tr, s + back * row * S, side, 0.5);
      if (Math.abs(this._wing(bt, at.x, at.z)) < 1.25 * S || taken(at)) at = this._slot(bt, tr, s + (dir > 0 ? -back * 0.95 : back * (1.3 + row)) * S, -0.75 * S, 0.45);
      if (taken(at) || this.routes.sea(at.x, at.z) > -0.35) continue;
      const a = this._recruit(bt, this._of(kind, color), color, tr, at, back, dir, side, k);
      if (a) { a.heavy = true; list.push(a); }
    }
  }
  /** how far a point lies to the side of the line of attack (positive: on the right) */
  _wing(bt, x, z) { return (x - bt.bx) * -bt.hz + (z - bt.bz) * bt.hx; }
  _recruit(bt, kind, color, tr, at, back, dir, side, j) {
    const { S } = this, s0 = clamp(at.s + back * (2.6 + rnd(0, 0.5)) * S, 0, tr.len), o = tr.at(s0), a = this._actor(kind, color, o.x, o.z);
    if (!a) return null;
    a.face = a.yaw = Math.atan2(bt.hx * dir, bt.hz * dir); a.dir = dir; a.tx = at.x; a.tz = at.z;
    a.way = { tr, s0, s1: at.s, ox: at.x - tr.at(at.s).x, oz: at.z - tr.at(at.s).z, o0: side * 0.6 };
    a.state = 'march'; a.t = -0.05 * (j % 5) - Math.random() * 0.08; a.dur = 0.5 + Math.random() * 0.12 + (a.heavy ? 0.15 : 0);
    return a;
  }
  /** what the two lines do with each other from the moment t0 on */
  _manner(bt, t0) {
    const { S } = this, T = bt.T, ep = bt.epoch, charge = CHARGES[ep];
    const dry = (a, x, z) => this._around(bt, this.routes.clip(a.tx, a.tz, x, z));
    /** to a place just before a foe (or straight on), not through the water */
    const close = (a, foes, t, dur, far = 0.5) => this._at(bt, t, () => {
      if (a.state !== 'fight') return;
      const f = foes.filter(d => d.state === 'fight' || d.state === 'march').sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0];
      let x = f ? f.x - bt.hx * a.dir * far * S : a.x + bt.hx * a.dir * 2 * S, z = f ? f.z - bt.hz * a.dir * far * S : a.z + bt.hz * a.dir * 2 * S;
      if (a.heavy) {                                       // beasts and engines keep to the wings: the middle belongs to the men (and to the close view)
        const l0 = this._wing(bt, a.x, a.z), k = Math.sign(l0) || 1; if (Math.abs(l0) < 1.1 * S && a.dir < 0) return;
        const side = Math.abs(l0) < 1.1 * S ? l0 : k * Math.max(1.5 * S, this._wing(bt, x, z) * k), g = Math.max(a.dir > 0 ? -9 * S : 1.2 * S, (x - bt.bx) * bt.hx + (z - bt.bz) * bt.hz);
        x = bt.bx + bt.hx * g - bt.hz * side; z = bt.bz + bt.hz * g + bt.hx * side;
        const c = this.routes.clip(a.x, a.z, x, z, 0.45); if (Math.abs(l0) < 1.1 * S || Math.abs(this._wing(bt, c.x, c.z)) > 1.2 * S) this._move(a, c.x, c.z, dur);
        a.close = true; return;
      }
      const c = dry(a, x + rnd(-0.12, 0.12) * S, z + rnd(-0.12, 0.12) * S);
      this._move(a, c.x, c.z, dur); a.close = true;
    });
    if (MODERN.has(ep)) {
      // a herd does not stand to be shot at: it runs through the line and scatters, again and again
      const herd = l => l.filter(a => /^emu/.test(a.kind));
      for (const [list, foes] of [[[...bt.a, ...bt.ha], bt.d], [[...bt.d, ...bt.hd], bt.a]]) for (const a of herd(list)) for (let w = 0, t = t0 + 0.1 + rnd(0, 0.35); t < T - 0.5; w++, t += rnd(0.55, 0.85)) this._at(bt, t, () => {
        if (a.state !== 'fight') return; const f = foes.length && w % 2 === 0 ? any(foes) : null, k = a.dir * (f ? 0 : -rnd(0.2, 1.1)) * S, side = rnd(-1.5, 1.5) * S;
        const c = this.routes.clip(a.x, a.z, (f ? f.x + bt.hx * a.dir * 0.3 * S : a.tx) + bt.hx * k - bt.hz * side * (f ? 0.3 : 1), (f ? f.z + bt.hz * a.dir * 0.3 * S : a.tz) + bt.hz * k + bt.hx * side * (f ? 0.3 : 1), a.heavy ? 0.45 : 0.12); this._move(a, c.x, c.z, rnd(0.5, 0.7));
      });
      // rushes: the line goes forward by halves, a few steps at a time
      if (bt.style === 'rush') for (let w = 0; w < 3; w++) bt.a.forEach((a, i) => { if (i % 2 === w % 2) this._at(bt, t0 + 0.25 + w * (T - t0 - 0.7) / 3 + rnd(0, 0.1), () => { if (a.state !== 'fight') return; const c = dry(a, a.x + bt.hx * 0.5 * S, a.z + bt.hz * 0.5 * S); this._move(a, c.x, c.z, 0.3); }); });
      for (const a of bt.ha) if (a.kind === 'tank') this._at(bt, t0 + 0.35 + rnd(0, 0.2), () => { if (a.state !== 'fight') return; const c = this.routes.clip(a.x, a.z, a.x + bt.hx * 1.3 * S, a.z + bt.hz * 1.3 * S, 0.45); this._move(a, c.x, c.z, Math.max(0.8, T - t0 - 1)); });
      return;
    }
    // hand to hand: the ranks with blades close in after the first volleys
    const when = t0 + (T - t0) * (bt.style === 'storm' ? 0.28 : bt.style === 'shower' ? 0.5 : 0.62);
    bt.clash = when + 0.4;
    const blades = a => ep === 'nordamerika' ? true : a.kind === 'soldier';
    for (const a of bt.a) if (blades(a)) close(a, bt.d, when + rnd(0, 0.12), 0.38);
    for (const a of bt.d) if (blades(a) && Math.random() < 0.6) this._at(bt, when + 0.1, () => { if (a.state !== 'fight') return; const c = dry(a, a.x - bt.hx * 0.35 * S, a.z - bt.hz * 0.35 * S); this._move(a, c.x, c.z, 0.3); });
    this._at(bt, when, () => this._cue('march', bt.bx, bt.bz, 0.8, 'charge'));
    for (const a of [...bt.ha, ...bt.hd]) {
      if (!charge.has(a.kind)) continue;
      const foes = a.dir > 0 ? bt.d : bt.a, slow = a.kind === 'tank';
      if (slow) { close(a, foes, t0 + 0.25, Math.max(0.9, (T - t0) * 0.55), ep === 'mesopotamien' ? 0.95 : 0.9); if (ep === 'mittelmeer') this._at(bt, t0 + 0.2, () => this._cue('rout', a.x, a.z, 0.5, 'elephant')); }
      else if (ep === 'mesopotamien') {
        // chariots circle on their wing: forwards, past the enemy's flank, round and back, shooting all the while
        const k = Math.sign(this._wing(bt, a.tx, a.tz)) || 1, leg = (t, f, side, dur) => this._at(bt, t, () => { if (a.state !== 'fight') return; const c = this.routes.clip(a.x, a.z, bt.bx + bt.hx * a.dir * f * S - bt.hz * k * side * S, bt.bz + bt.hz * a.dir * f * S + bt.hx * k * side * S, 0.4); if (Math.abs(this._wing(bt, c.x, c.z)) > 1.2 * S) this._move(a, c.x, c.z, dur); });
        const d = (T - t0) / 6.4; for (let r = 0; r < 2; r++) { const u = t0 + 0.05 + r * 3.1 * d; leg(u, 0.9, 1.8, d); leg(u + d, 0.5, 3.1, d); leg(u + 2 * d, -1.3, 2.4, d); }
      } else close(a, foes, when - 0.12 + rnd(0, 0.15), 0.42, 0.75);
    }
  }
  /** a figure goes to (x, z) while it fights */
  _move(a, x, z, dur) { const d = Math.hypot(x - a.x, z - a.z); if (d < 0.05) return; a.go = { x0: a.x, z0: a.z, x, z, t: 0, dur, yaw: Math.atan2(x - a.x, z - a.z), fast: d / dur > 1.2 * this.S }; }

  // === across the water ===
  _landing(bt) {
    const { S, land, army, epoch } = this, R = this.routes, way = bt.way, T = bt.T, lite = bt.lite;
    const E = way.path[way.path.length - 1], B = way.b[0], wet = track(way.path), tb = track(way.b);
    // straight up the beach
    let hx = B.x - E.x, hz = B.z - E.z; { const g = 0.6, nx = R.sea(E.x - g, E.z) - R.sea(E.x + g, E.z), nz = R.sea(E.x, E.z - g) - R.sea(E.x, E.z + g), l = Math.hypot(nx, nz); if (l > 0.1) { hx = nx / l; hz = nz / l; } else { const k = Math.hypot(hx, hz) || 1; hx /= k; hz /= k; } }
    const o0 = wet.at(0);
    Object.assign(bt, { wet, tb, ta: tb, hx, hz, ux: o0.ux, uz: o0.uz, bx: B.x, bz: B.z, mx: E.x, mz: E.z, sea: true });
    const tGo = 0.12, tLand = T * 0.5; bt.tLand = tLand; bt.open = tLand + 0.45; bt.volley = tLand * 0.62; bt.shell = tLand * 0.5; bt.barrage = tLand * 0.6;
    // the boats: side by side where the water is wide, each with its own course and its own piece of beach
    const k = SHIP.boat.k * (way.narrow < 0.6 ? 0.8 : 1), half = SHIP.boat.l[epoch] * k * S, want = clamp(Math.ceil(bt.nA / 3), 1, lite ? 2 : 4), lanes = [0, 1, -1, 2].slice(0, want);
    const from = Math.max(0, wet.len - 20);                         // a long crossing: the last stretch of it
    const boats = [];
    for (const lane of lanes) {
      const tr = this._course(bt, lane * 1.12 * S * (k / SHIP.boat.k), half, from, boats);
      if (!tr) continue;
      const a = this._actor('boat', bt.colorA, tr.pts[0].x, tr.pts[0].z);
      if (!a) break;
      const i = boats.length;
      Object.assign(a, { state: 'sail', size: k, tr, s0: Math.min(half, tr.len * 0.2), s1: tr.len, t0: tGo + 0.07 * i, t1: tLand + 0.07 * i, half, crew: [], ph: i * 1.7, dir: 1 });
      this._sail(a, 0); boats.push(a); bt.x.push(a);
    }
    bt.boats = boats;
    // the men aboard; on the beach they form up
    const b1 = track([B, ...way.b.slice(1)]), room = this._room(B, hx, hz), per = Math.min(5, Math.ceil(bt.nA / (bt.nA > 5 ? 2 : 1)));
    bt.tb = b1;
    const beach = (f, side, shore) => { const c = R.clip(B.x, B.z, B.x + hx * f, B.z + hz * f); return this._around(bt, R.clip(c.x, c.z, c.x - hz * side, c.z + hx * side, shore)); };
    for (let j = 0; j < bt.nA; j++) {
      const ship = boats[j % boats.length], seat = ship.crew.length, kind = MODERN.has(epoch) ? (j % 2 ? 'soldier2' : 'soldier') : j % 3 === 2 ? 'soldier2' : 'soldier';
      const a = this._actor(kind, bt.colorA, ship.x, ship.z);
      if (!a) break;
      const row = Math.floor(j / per), side = ((j % per) - (Math.min(per, bt.nA - row * per) - 1) / 2) * 0.5 * S, p = beach(Math.max(0.15, room * 0.3 - row * 0.5 * S), side);
      Object.assign(a, { state: 'aboard', ship, lx: seat % 2 ? 0.19 : -0.19, lz: 0.5 - Math.floor(seat / 2) * 0.46 - (seat % 2) * 0.1, size: k, tx: p.x, tz: p.z, face: Math.atan2(hx, hz), dir: 1, j });
      ship.crew.push(a); bt.a.push(a); this._ride(a);
    }
    // the defenders come down to the beach
    const dline = room * 0.78;
    const man = (n, list, pieces) => {
      for (let j = 0; j < n; j++) {
        const pd = Math.min(5, Math.ceil(n / (n > 5 ? 2 : 1))), row = Math.floor(j / pd), side = pieces ? (j % 2 ? -1 : 1) * 1.8 * S : ((j % pd) - (Math.min(pd, n - row * pd) - 1) / 2) * 0.52 * S, p = beach(dline + row * 0.5 * S, side, pieces ? 0.5 : 0.12);
        const kind = pieces ? pieces[j] : MODERN.has(epoch) ? (j % 2 ? 'soldier2' : 'soldier') : (j + row) % 2 ? 'soldier2' : 'soldier';
        if (pieces && (R.sea(p.x, p.z) > -0.35 || bt.d.some(o => Math.hypot(o.tx - p.x, o.tz - p.z) < 0.6 * S))) continue;
        const s0 = Math.min(b1.len, dline + 2.8 * S), o = b1.at(s0), a = this._actor(kind, bt.colorD, o.x, o.z);
        if (!a) break;
        Object.assign(a, { state: 'march', tx: p.x, tz: p.z, face: Math.atan2(-hx, -hz), yaw: Math.atan2(-hx, -hz), dir: -1, t: -0.1 * j * 0.5, dur: 0.6, heavy: !!pieces });
        const s1 = Math.min(b1.len, dline), e = b1.at(s1); a.way = { tr: b1, s0, s1, ox: p.x - e.x, oz: p.z - e.z, o0: side * 0.4 };
        list.push(a);
      }
    };
    man(bt.nD, bt.d);
    if (bt.stepD) man(Math.min(2, bt.stepD), bt.hd, PIECES[epoch][Math.min(3, bt.stepD)].map(p => p[0]).filter(q => q !== 'rider'));
    army.face(bt.to, E.x, E.z, T + 1); army.face(bt.from, (way.out || way.path)[0].x, (way.out || way.path)[0].z, T + 1);
    // on the other side of the map (or where a long crossing began) some boats put off as well
    const off = way.out || (from > 0 ? way.path : null);
    if (off) { const tr = track(off); if (tr.len > 3 * half) for (let i = 0; i < (lite ? 1 : 2); i++) { const a = this._actor('boat', bt.colorA, off[0].x, off[0].z); if (!a) break; Object.assign(a, { state: 'sail', size: k, tr, s0: half, s1: Math.min(tr.len - half, 13), t0: tGo + i * 0.45, t1: tLand * 0.85 + i * 0.45, half, crew: [], ph: i * 2, then: 'leave', dir: 1 }); this._sail(a, 0); bt.x.push(a); } }
    this._cue('march', way.a[way.a.length - 1].x, way.a[way.a.length - 1].z, 0.4, 'embark');
    this._cue('march', boats[0].x, boats[0].z, 0.5, MODERN.has(epoch) ? 'engine' : 'oars');
    this._fleet(bt, from);
    // ashore
    for (const ship of boats) this._at(bt, ship.t1, () => {
      const o = ship.tr.at(ship.tr.len); W.splash(this.fx, o.x + o.ux * ship.half, o.z + o.uz * ship.half, 0.6 * S); this._cue('impact', ship.x, ship.z, 0.35, 'landing');
      ship.crew.forEach((a, i) => this._at(bt, bt.t + i * 0.07, () => this._ashore(a, ship)));
    });
    bt.style = MODERN.has(epoch) ? 'line' : 'storm';
    this._manner(bt, bt.open + 0.1);
    void land;
  }
  /** how far the dry ground reaches inland from the beach, in the direction of the attack */
  _room(B, hx, hz) { const S = this.S, c = this.routes.clip(B.x, B.z, B.x + hx * 4.6 * S, B.z + hz * 4.6 * S); return Math.max(0.6 * S, Math.hypot(c.x - B.x, c.z - B.z)); }
  /** the course of a boat `off` beside the main one: on the water all the way, its bow on the beach at the end; null: no place */
  _course(bt, off, half, from, others) {
    const tr = this._lane(bt, off, half, from, others);
    if (tr || off) return tr;
    // a tight place: the middle of the way itself, as far as the hull goes
    const { wet } = bt, p = []; for (let s = from; s < wet.len - 0.6 * half || p.length < 2; s += 0.5) { const o = wet.at(Math.min(s, wet.len)); p.push({ x: o.x, z: o.z }); }
    return track(p);
  }
  _lane(bt, off, half, from, others) {
    const R = this.routes, { wet, hx, hz } = bt, S = this.S, E = wet.pts[wet.pts.length - 1], pts = [], end = wet.len - 1.5 * half;
    // its landing: beside the others along the shore, as far in as the bow stays afloat
    let x = E.x - hz * off - hx * half * 1.2, z = E.z + hx * off - hz * half * 1.2;
    if (R.sea(x, z) < 0.35) { if (off) return null; x = E.x - hx * 0.1; z = E.z - hz * 0.1; }
    for (let i = 0; i < 30 && R.sea(x + hx * half * 0.92, z + hz * half * 0.92) > 0.12 && R.sea(x, z) > 0.4; i++) { x += hx * 0.15; z += hz * 0.15; }
    if (off && R.sea(x + hx * (half + 0.9), z + hz * (half + 0.9)) > 0) return null;                            // no land before its bow
    if (others.some(o => { const e = o.tr.pts[o.tr.pts.length - 1]; return Math.hypot(e.x - x, e.z - z) < 0.8 * S * SHIP.boat.k; })) return null;
    for (let s = from; s < end; s += 0.7) {
      const o = wet.at(s); let k = Math.min(1, (s - from) / (1.5 * S) * 0.5 + 0.5), px, pz;
      for (; ; k -= 0.25) { px = o.x - o.uz * off * k; pz = o.z + o.ux * off * k; if (k <= 0 || R.sea(px, pz) > 0.55) break; }
      if (k <= 0) { px = o.x; pz = o.z; }
      pts.push({ x: px, z: pz });
    }
    pts.push({ x: x - hx * 0.02, z: z - hz * 0.02 }, { x, z });
    if (pts.length < 3) pts.unshift({ x: wet.pts[0].x, z: wet.pts[0].z });
    const ok = p => R.sea(p.x, p.z) > 0.3;
    for (let r = 0; r < 6; r++) for (let i = 1; i + 2 < pts.length; i++) { const p = { x: (pts[i - 1].x + 2 * pts[i].x + pts[i + 1].x) / 4, z: (pts[i - 1].z + 2 * pts[i].z + pts[i + 1].z) / 4 }; if (ok(p)) pts[i] = p; }
    const tr = track(pts);
    for (let s = 0; s < tr.len; s += 0.4) { const o = tr.at(s); if (R.sea(o.x, o.z) < 0.12) return null; }
    return tr;
  }
  /** is the straight line from p to q water all the way, at least `min` from any shore? */
  _open(x0, z0, x1, z1, min) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4)); for (let i = 0; i <= n; i++) if (this.routes.sea(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n) < min) return false; return true; }
  /** the warships: escorts beside the boats, a guard ship off the defender's beach, and what becomes of it */
  _fleet(bt, from) {
    const { S, epoch } = this, R = this.routes, { wet, hx, hz, T, tLand } = bt, E = wet.pts[wet.pts.length - 1], half = 1.95 * SHIP.warship.k * S, min = 0.42 * S;
    const used = [], free = p => !!p && (used.push(p), true);
    // a station before the beach: `f` out to sea, `side` along the shore
    const fits = (x, z) => R.sea(x, z) > min && R.sea(x + hx * half * 0.9, z + hz * half * 0.9) > 0.15 && R.sea(x - hx * half * 0.9, z - hz * half * 0.9) > 0.15 && used.every(q => Math.hypot(x - q.x, z - q.z) > 2 * S);
    const station = (f, side) => { let best = null, bd = Infinity; for (let i = 0; i < 9; i++) for (let j = -7; j <= 7; j++) { const g = 1.5 + i * 0.45, q = j * 0.5, d = Math.abs(g - f) + Math.abs(q - side) * (q * side < 0 ? 1.3 : 1); if (d >= bd || Math.abs(q) < 0.9 && g < 2.4) continue; const x = E.x - hx * g * S - hz * q * S, z = E.z - hz * g * S + hx * q * S; if (fits(x, z)) { bd = d; best = { x, z }; } } return best; };
    const ship = (kind, color, pts, o) => { const a = this._actor(kind, color, pts[0].x, pts[0].z); if (!a) return null; const tr = track(pts); Object.assign(a, { state: 'sail', size: SHIP[kind].k, tr, s0: 0, s1: tr.len, half, crew: [], ph: rnd(0, 6), dir: color === bt.colorA ? 1 : -1, then: 'station', ...o }); this._sail(a, 0); bt.x.push(a); return a; };
    /** a way over open water to a station: along the main course, then off to the side; null when there is none */
    const course = (p, back) => { for (let s = wet.len - 1; s > from; s -= 0.8) { const o = wet.at(s); if (wet.len - s > 1.5 * S && this._open(o.x, o.z, p.x, p.z, min * 0.8)) { const pts = []; for (let q = Math.max(from, s - back); q < s; q += 0.8) { const w = wet.at(q), k = 0.8 * Math.min(1, R.sea(w.x, w.z) / S); pts.push({ x: w.x - w.ux * 0.2, z: w.z - w.uz * 0.2, k }); } pts.push({ x: o.x, z: o.z }); for (let i = 1; i <= 4; i++) pts.push({ x: o.x + (p.x - o.x) * i / 4, z: o.z + (p.z - o.z) * i / 4 }); return pts.length > 2 ? pts : null; } } return null; };
    // the guard ship
    let guard = null;
    if (bt.stepD >= 1 || bt.step >= 1) { const p = station(1.9, 2.3); if (free(p)) { const q = { x: p.x - hz * 0.02, z: p.z + hx * 0.02 }; guard = ship('warship', bt.colorD, [q, p], { state: 'station', yaw: Math.atan2(-hx, -hz) + 0.5 }); if (guard) { guard.x = p.x; guard.z = p.z; } } }
    const sunk = (t, how) => this._at(bt, t, () => { if (!guard || guard.state === 'sink') return; guard.state = 'sink'; guard.t = 0; how(guard); this._cue('explosion', guard.x, guard.z, 0.6, 'sink'); });
    const { fx } = this;
    // the submarine: it creeps in under water, comes up and sends a torpedo off
    const dive = epoch === 'welt' && (bt.step === 0 ? Math.random() < 0.6 : bt.step >= 2 || guard || Math.random() < 0.5);
    if (dive) {
      const carries = bt.step === 0, p = station(2.6, carries ? 0.1 : -1.7), pts = p && course(p, 99);
      if (pts && (free(p) || carries)) {
        const tUp = carries ? tLand * 0.42 : tLand * 0.5, a = ship('sub', bt.colorA, pts, { t0: 0.1, t1: carries ? tLand * 0.8 : tLand * 0.62, depth: 1, up: tUp });
        if (a) {
          this._at(bt, tUp, () => { this._cue('impact', a.x, a.z, 0.4, 'dive'); });
          // a handful of men: the submarine brings them, its boats take them to the beach
          if (carries) for (const b of bt.boats) { b.hide = tUp + 0.12; b.mother = a; }
          const aim = guard ? { x: guard.x, z: guard.z } : null;
          if (aim) { this._at(bt, tUp + 0.35, () => this._torpedo(bt, a, aim, () => sunk(bt.t, g => { fx.explosion(g.x, 0.2, g.z, 1.1 * S); W.splash(fx, g.x, g.z, 1.8 * S); }))); }
        }
      }
    }
    // the escorts
    const n = Math.min(bt.lite ? 1 : 3, bt.step === 0 ? 0 : bt.step === 1 ? 1 : bt.step);
    for (let i = 0; i < n; i++) {
      const p = station([2.9, 3.4, 4.2][i], [-2.2, 1.5, -0.6][i]); if (!free(p)) continue;
      const pts = course(p, 99); if (!pts) continue;
      const a = ship('warship', bt.colorA, pts, { t0: 0.1 + i * 0.1, t1: tLand * 0.72 + i * 0.12, broad: epoch === 'nordamerika' ? Math.atan2(hx, hz) + (i % 2 ? -1 : 1) * 1.25 : null });
      if (!a) break;
      bt.ha.push(a); a.heavy = true;
      if (i === 0 && guard && (epoch === 'mittelmeer' || epoch === 'peloponnes') && this._open(p.x, p.z, guard.x, guard.z, 0.3)) {
        // the ram: she gathers way and drives her bronze beak into the guard ship's side
        const l = Math.hypot(guard.x - p.x, guard.z - p.z), k = Math.max(0, 1 - 1.25 * half / l), q = { x: p.x + (guard.x - p.x) * k, z: p.z + (guard.z - p.z) * k };
        this._at(bt, a.t1 + 0.05, () => { if (a.state === 'gone') return; a.tr = track([{ x: a.x, z: a.z }, q]); a.s0 = 0; a.s1 = a.tr.len; a.state = 'sail'; a.t0 = bt.t; a.t1 = bt.t + 0.5; });
        sunk(a.t1 + 0.55, g => { W.crash(fx, g.x, 0.4, g.z, 0.8 * S); W.splash(fx, g.x, g.z, 1.2 * S); this._cue('impact', g.x, g.z, 0.9, 'ram'); });
      } else if (i === 0 && guard && !dive) sunk(a.t1 + (COLD.has(epoch) ? 0.7 : 0.5), g => { fx.fire(g.x, 0.3, g.z, 0.7 * S, 1.6); if (!COLD.has(epoch)) fx.explosion(g.x, 0.3, g.z, 0.9 * S); });
    }
    bt.guard = guard;
    if (guard) guard.heavy = true;
  }
  _torpedo(bt, a, to, hit) {
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw), x0 = a.x + s * a.half * 0.9, z0 = a.z + c * a.half * 0.9, d = Math.hypot(to.x - x0, to.z - z0), dur = clamp(d / (5 * this.S), 0.35, 0.75), n = Math.ceil(dur / 0.03);
    this._cue('cannon', x0, z0, 0.4, 'torpedo'); W.splash(this.fx, x0, z0, 0.5 * this.S);
    for (let i = 0; i <= n; i++) this._at(bt, bt.t + dur * i / n, () => { const k = i / n; for (let j = 0; j < 2; j++) W.bubbles(this.fx, x0 + (to.x - x0) * (k - j * 0.5 / n), z0 + (to.z - z0) * (k - j * 0.5 / n), this.S); if (i === n) hit(); });
  }
  /** a man jumps over the bow onto the sand and runs to his place */
  _ashore(a, ship) {
    if (a.state !== 'aboard') return;
    const o = ship.tr.at(ship.tr.len), R = this.routes;
    let d = ship.half; while (d < ship.half + 3 && (R.sea(o.x + o.ux * d, o.z + o.uz * d) > -0.2 || !R.dry(o.x + o.ux * d, o.z + o.uz * d))) d += 0.12;
    const side = rnd(-0.25, 0.25) * this.S; let x = o.x + o.ux * d - o.uz * side, z = o.z + o.uz * d + o.ux * side;
    if (!R.dry(x, z)) { x = o.x + o.ux * d; z = o.z + o.uz * d; }
    if (!R.dry(x, z)) { x = a.tx; z = a.tz; }
    a.state = 'hop'; a.t = 0; a.dur = 0.3; a.sx = a.x; a.sy = a.y; a.sz = a.z; a.hx = x; a.hz = z; a.ship = null;
  }

  // === in the air ===
  _airForce(bt) {
    const { S, fx, army } = this, { step, stepD, lite, A, D } = bt, blitz = (bt.rounds || 1) > 1, t0 = bt.sea ? bt.tLand * 0.75 : 0.5;
    // fighters strafe the line from 15 armies on, the defender answers; bombers from 40 armies on
    if (step >= 2) for (let k = 0, n = lite ? 1 : step; k < Math.min(3, n); k++) this._at(bt, t0 + 0.1 + k * 0.55, () => this._sortie(bt, 'air', k, 1));
    if (stepD >= 2 && step >= 1) this._at(bt, t0 + 0.45, () => this._sortie(bt, 'air', 1, -1));
    if (step >= 3) for (let k = 0, n = (step - 2) + (blitz ? 1 : 0) - (lite ? 1 : 0); k < n; k++) this._at(bt, t0 + k * 0.8, () => this._sortie(bt, 'bomber', k, 1));
    // the strike: only with a hundred armies and more, and not every time (it is an event, not the rule)
    if (step >= 4 && this.epoch === 'welt' && this.time - this.lastNuke > 25 && Math.random() < (bt.nuke ?? 0.34)) {
      this.lastNuke = this.time;
      const src = army.orbitOf(bt.from) || { x: A.x, y: A.y + 1.5 * S, z: A.z }, d = Math.hypot(D.x - src.x, D.z - src.z), far = d > 60;          // not once around the globe
      const s = far ? { x: D.x - bt.hx * 30, y: src.y + 8, z: D.z - bt.hz * 30 } : src;
      this._at(bt, 0.9, () => {
        this._cue('nuke_launch', s.x, s.z, 1);
        fx.shell(s, { x: D.x, y: D.y, z: D.z }, Math.min(14, 3 + Math.min(d, 30) * 0.3), 1.7, 0, [1, 0.95, 0.8], 0.7 * S, () => { if (this.battles.includes(bt)) fx.nuke(D.x, D.y, D.z, bt.to); });
      });
    }
  }
  /** an aircraft comes from behind its own side, crosses the enemy's line and flies on */
  _sortie(bt, kind, k, dir) {
    const { S } = this, side = (k % 2 ? 1 : -1) * (0.7 + 0.6 * k) * S, bomb = kind === 'bomber', back = (bomb ? 7 : 8) * S, on = (bomb ? 8 : 7) * S, cx = bt.bx + bt.hx * 1.2 * S - bt.hz * side, cz = bt.bz + bt.hz * 1.2 * S + bt.hx * side;
    const a = this._actor(kind, dir > 0 ? bt.colorA : bt.colorD, cx - bt.hx * back * dir, cz - bt.hz * back * dir);
    if (!a) return;
    Object.assign(a, { state: 'fly', t: 0, sx: a.x, sz: a.z, tx: cx + bt.hx * on * dir, tz: cz + bt.hz * on * dir, dur: bomb ? 2.4 : 1.5, alt: (bomb ? 2.9 : 2.0) * S, drop: 0, bt, size: bomb ? 1.2 : 1, yaw: Math.atan2(bt.hx * dir, bt.hz * dir), dir, hit: !bomb && dir < 0 && Math.random() < 0.6 ? rnd(0.45, 0.6) : 2 });
    bt.x.push(a);
    this._cue(bomb ? 'bomber' : 'shot', a.x, a.z, bomb ? 0.8 : 0.4, 'propeller');
  }
  _fly(a, dt) {
    const { fx, S, land } = this, u = Math.min(1, a.t / a.dur), bt = a.bt, bomb = a.kind === 'bomber', g = Math.max(0, land.groundAt(a.x, a.z).y);
    a.x = a.sx + (a.tx - a.sx) * u; a.z = a.sz + (a.tz - a.sz) * u;
    if (u > a.hit) {                                                // shot down: it trails smoke and goes in
      const f = (u - a.hit) / (1 - a.hit); a.y = g + a.alt * (1 - f * f * 1.6); a.pitch = 0.7 * f; a.roll = f * 5;
      W.plume(fx, a.x, a.y, a.z, 0.7 * S);
      if (a.y <= g + 0.15 * S) { if (this.routes.dry(a.x, a.z)) fx.explosion(a.x, g, a.z, 0.9 * S); else W.splash(fx, a.x, a.z, 1.6 * S); a.state = 'gone'; }
      return;
    }
    const dip = bomb ? 0 : Math.exp(-(((u - 0.5) / 0.17) ** 2));
    a.y = g + a.alt * (1 - 0.35 * dip); a.pitch = bomb ? 0 : (u < 0.5 ? 1 : -1) * 0.2 * dip; a.roll = bomb ? 0 : Math.sin(u * 5 + a.i) * 0.25;
    if (bomb ? land.tidAt(a.x, a.z) === bt.to && a.t >= a.drop : u > 0.3 && u < 0.56 && a.t >= a.drop) {
      if (bomb) {
        a.drop = a.t + 0.13;
        const bx = a.x + rnd(-0.5, 0.5) * S, bz = a.z + rnd(-0.5, 0.5) * S, by = land.groundAt(bx, bz).y;
        fx.shell({ x: a.x, y: a.y - 0.2 * S, z: a.z }, { x: bx, y: by, z: bz }, 0.01, 0.45, 0, [0.5, 0.5, 0.5], 0.28 * S, () => { if (!this.battles.includes(bt)) return; if (!this.routes.dry(bx, bz)) return W.splash(fx, bx, bz, 1.4 * S); W.burst(fx, bx, by, bz, 0.85 * S); if (Math.random() < 0.3) fx.fire(bx, by, bz, 0.7 * S, 5); });
        if (Math.random() < 0.3) this._cue('bombs', bx, bz, 0.9);
      } else {
        a.drop = a.t + 0.06;
        const s = Math.sin(a.yaw), c = Math.cos(a.yaw), bx = a.x + s * 1.7 * S + rnd(-0.4, 0.4) * S, bz = a.z + c * 1.7 * S + rnd(-0.4, 0.4) * S, by = land.groundAt(bx, bz).y;
        for (const w of [-0.25, 0.25]) fx.tracer(a.x + c * w * S, a.y, a.z - s * w * S, bx + c * w * S, by, bz - s * w * S);
        if (this.routes.dry(bx, bz)) fx.puff(bx, by, bz, 0.9 * S); else W.bubbles(fx, bx, bz, S);
        if (Math.random() < 0.3) this._cue('volley', bx, bz, 0.5, 'strafe');
      }
    }
    if (u >= 1) a.state = 'gone';
    void dt;
  }

  // === shooting ===
  /** something in the air on an arc: an arrow, a javelin, a stone; `hit` when it lands, then it sticks for a moment */
  _throw(kind, a, b, h, dur, { size = 1, color = null, fire = false, smoke = false, stick = 0, hit = null, delay = 0 } = {}) {
    if (!this._mesh(kind)) return;
    let i = this.free[kind].pop();
    if (i === undefined) { const o = this.missiles.find(m => m.kind === kind && m.stuck); if (!o) { hit?.(); return; } i = o.i; o.i = -1; o.over = true; }
    if (color) this.sets[kind].fine.setColorAt(i, color);
    this.sets[kind].fine.setMatrixAt(i, this.zero);
    this.missiles.push({ kind, i, ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, h, dur, t: -delay, size, fire, smoke, stick, hit, stuck: false, over: false });
  }
  _volley(bt, who, foe, side) {
    const { fx, S, epoch } = this, sea = bt.sea && bt.t < bt.tLand + 0.3, arms = ARMS[epoch], color = side ? bt.colorA : bt.colorD;
    const alive = who.filter(a => a.state === 'fight' || (a.state === 'aboard' && bt.t > bt.tLand * 0.6 && !(a.ship.hide > bt.t))), targets = foe.filter(a => a.state === 'fight' || a.state === 'march' || a.state === 'aboard' || a.state === 'hop');
    if (!alive.length || !targets.length) return;
    const over = bt.clash && bt.t > bt.clash, said = {};
    for (const a of alive) {
      const w = arms[a.kind];
      if (!w || a.heavy || a.go?.fast || (over && a.close && w !== 'rifle')) continue;
      if (w !== 'musket' && Math.random() < 0.2) continue;
      const t = any(targets), m = this._muzzle(a), tx = t.x + rnd(-0.25, 0.25) * S, tz = t.z + rnd(-0.25, 0.25) * S, dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz) || 1, dry = this.routes.dry(tx, tz), ty = dry ? this.land.groundAt(tx, tz).y : 0.05;
      said[w] = (said[w] || 0) + 1;
      if (w === 'rifle') { fx.muzzle(m.x, m.y, m.z, t.x, t.z); fx.tracer(m.x, m.y, m.z, tx, t.y + rnd(0.2, 0.7) * S, tz, epoch === 'weltraum' ? BEAM : undefined); a.kick = 0.07; }
      else if (w === 'musket') this._at(bt, bt.t + rnd(0, 0.1), () => { if (a.state !== 'fight' && a.state !== 'aboard') return; W.powder(fx, m.x, m.y, m.z, dx / d, dz / d, S * 0.8); fx.tracer(m.x, m.y, m.z, tx, t.y + rnd(0.2, 0.7) * S, tz); a.kick = 0.08; });
      else if (w === 'arrow') { for (let i = 0; i < (this.level === 2 ? 2 : 1); i++) this._arrow(m, { x: tx + rnd(-0.3, 0.3) * S, y: ty, z: tz + rnd(-0.3, 0.3) * S }, color, bt.step >= 3 && side === 1 || (sea && epoch === 'mesopotamien'), rnd(0, 0.12)); a.kick = 0.03; }
      else if (w === 'javelin') { if (a.thrown || d > 5.5 * S) { said[w]--; continue; } a.thrown = true; a.kick = -0.16; this._throw('arrow', m, { x: tx, y: ty + 0.15 * S, z: tz }, 0.4 + d * 0.09, 0.3 + d * 0.02, { size: 1.6, color, stick: 1.6 }); }
    }
    for (const [w, n] of Object.entries(said)) if (n > 0) this._cue(n > 1 ? 'volley' : 'shot', alive[0].x, alive[0].z, Math.min(1, n / 6), { arrow: 'arrows', javelin: 'javelin', musket: 'musket' }[w]);
  }
  _arrow(m, to, color, fire, delay = 0) {
    const { S, fx } = this, d = Math.hypot(to.x - m.x, to.z - m.z);
    this._throw('arrow', m, to, 0.35 + d * 0.16, 0.3 + d * 0.028, { size: 1, color, fire, stick: rnd(1.2, 2.4), delay, hit: () => { if (!this.routes.dry(to.x, to.z)) W.bubbles(fx, to.x, to.z, 0.7 * S); else if (fire && Math.random() < 0.12) fx.fire(to.x, to.y, to.z, 0.35 * S, 1.2); } });
  }
  /** guns, tanks, engines, ships: whoever has a heavy weapon fires it */
  _heavy(bt, who, foe) {
    const { fx, S, land, epoch } = this, targets = foe.filter(a => a.state !== 'gone' && a.state !== 'fallen');
    for (const a of who) {
      const w = ARMS[epoch][a.kind], ship = a.kind === 'warship' || a.kind === 'sub';
      if (!w || a.state !== (ship ? 'station' : 'fight')) continue;
      const aim = ship && a.dir > 0 && bt.guard && bt.guard.state === 'station' && Math.random() < 0.6 ? bt.guard : targets.length ? any(targets) : null, m = this._muzzle(a);
      const short = a.dir < 0 && !ship ? 0.7 * S : 0, tx = (aim ? aim.x : bt.D.x) + bt.hx * short + rnd(-0.6, 0.6) * S, tz = (aim ? aim.z : bt.D.z) + bt.hz * short + rnd(-0.6, 0.6) * S, dry = this.routes.dry(tx, tz), ty = dry ? land.groundAt(tx, tz).y : 0.05, d = Math.hypot(tx - m.x, tz - m.z) || 1, dx = (tx - m.x) / d, dz = (tz - m.z) / d;
      const ball = () => dry ? (W.crash(fx, tx, ty, tz, 0.6 * S), this._cue('impact', tx, tz, 0.6, 'stone')) : (W.splash(fx, tx, tz, 1.1 * S), this._cue('impact', tx, tz, 0.35, 'splash'));
      if (w === 'lewis') {                                  // a drum of rounds: a burst that walks through the foe
        for (let i = 0; i < 7; i++) this._at(bt, bt.t + i * 0.07, () => { if (a.state !== 'fight') return; const n = this._muzzle(a), x = tx + rnd(-0.7, 0.7) * S, z = tz + rnd(-0.7, 0.7) * S; fx.muzzle(n.x, n.y, n.z, x, z); fx.tracer(n.x, n.y, n.z, x, ty + rnd(0.05, 0.6) * S, z); if (i % 2) fx.dirt(x, ty, z, 0.25 * S); a.kick = 0.05; if (i % 2 === 0) this._cue('shot', n.x, n.z, 0.6); });
      } else if (w === 'shell') {
        fx.muzzle(m.x, m.y, m.z, tx, tz); a.kick = a.kind === 'tank' ? 0.16 : ship ? 0.05 : 0.24;
        this._cue(a.kind === 'tank' ? 'tankshot' : 'cannon', m.x, m.z, 0.8, ship ? 'naval' : undefined);
        fx.shell(m, { x: tx, y: ty, z: tz }, Math.min(5, 0.4 + d * 0.16), Math.min(0.7, 0.25 + d * 0.03), 0, [1, 0.85, 0.4], 0.4 * S, () => { if (!this.battles.includes(bt)) return; if (dry) { W.burst(fx, tx, ty, tz, 0.6 * S); this._cue('impact', tx, tz, 0.7); } else { W.splash(fx, tx, tz, 1.3 * S); this._cue('impact', tx, tz, 0.35, 'splash'); } });
      } else if (w === 'arrow') {
        const n = (a.kind === 'engine' || ship ? 6 : 2) * (this.level === 2 ? 1 : 0.5);
        for (let i = 0; i < n; i++) this._arrow({ x: m.x + rnd(-0.3, 0.3) * S, y: m.y, z: m.z + rnd(-0.3, 0.3) * S }, { x: tx + rnd(-0.7, 0.7) * S, y: ty, z: tz + rnd(-0.7, 0.7) * S }, a.dir > 0 ? bt.colorA : bt.colorD, epoch === 'mesopotamien' && (ship || a.kind === 'engine'), rnd(0, 0.2));
        this._cue('volley', m.x, m.z, 0.6, 'arrows');
      } else if (w === 'stone') {
        a.swing = 0; const pot = bt.step >= 3;
        this._cue('cannon', m.x, m.z, 0.6, 'catapult');
        this._throw('rock', { x: m.x, y: m.y + 0.3 * S, z: m.z }, { x: tx, y: ty, z: tz }, Math.min(6, 1.2 + d * 0.3), Math.min(0.95, 0.45 + d * 0.035), { size: 1.25, fire: pot, delay: 0.1, hit: () => { ball(); if (pot && dry) fx.fire(tx, ty, tz, 0.7 * S, 2.5); } });
      } else if (w === 'ball') {
        W.powder(fx, m.x, m.y, m.z, dx, dz, S, 1.7); a.kick = 0.26; this._cue('cannon', m.x, m.z, 0.8);
        this._throw('rock', m, { x: tx, y: ty, z: tz }, 0.3 + d * 0.05, 0.16 + d * 0.016, { size: 0.55, smoke: true, hit: ball });
      } else if (w === 'bomb') {
        W.powder(fx, m.x, m.y, m.z, dx * 0.4, dz * 0.4, S, 2); a.kick = 0.1; this._cue('cannon', m.x, m.z, 1, 'mortar');
        this._throw('rock', m, { x: tx, y: ty, z: tz }, Math.min(8, 2.5 + d * 0.4), Math.min(1.1, 0.6 + d * 0.03), { size: 0.8, fire: true, hit: () => { if (dry) fx.explosion(tx, ty, tz, 0.8 * S); else W.splash(fx, tx, tz, 1.5 * S); this._cue('impact', tx, tz, 0.8); } });
      } else if (w === 'broadside') {
        const s = Math.sin(a.yaw), c = Math.cos(a.yaw), k = dx * c - dz * s > 0 ? 1 : -1, z = a.size * S;                 // the side that looks at the target
        this._cue('cannon', a.x, a.z, 1, 'broadside');
        [-1.2, -0.8, -0.4, 0, 0.4, 0.8].forEach((l, i) => { if (this.level < 2 && i % 2) return; this._at(bt, bt.t + i * 0.035, () => {
          if (a.state !== 'station') return;
          const x0 = a.x + (c * k * 0.55 + s * l) * z, z0 = a.z + (-s * k * 0.55 + c * l) * z, ex = tx + s * l * 0.8 * S, ez = tz + c * l * 0.8 * S, on = this.routes.dry(ex, ez), y = on ? land.groundAt(ex, ez).y : 0.05;
          W.powder(fx, x0, a.y + 0.37 * z, z0, c * k, -s * k, 0.75 * S, 1.5);
          this._throw('rock', { x: x0, y: a.y + 0.37 * z, z: z0 }, { x: ex, y, z: ez }, 0.4 + d * 0.06, 0.2 + d * 0.018, { size: 0.5, smoke: true, hit: () => { if (on) W.crash(fx, ex, y, ez, 0.5 * S); else W.splash(fx, ex, ez, 0.8 * S); if (i === 2) this._cue('impact', ex, ez, 0.6, on ? 'stone' : 'splash'); } });
        }); });
        a.heel = -k * 0.12;
      }
    }
  }
  /** from 15 armies on: what comes from behind the line, denser and heavier with every step */
  _barrage(bt) {
    const { fx, S, land, epoch } = this, big = 0.42 + 0.11 * bt.step, f = (bt.sea ? 1.6 : 2.2) + rnd(0, 2.4), p = this.routes.clip(bt.bx, bt.bz, bt.bx + bt.hx * f * S + rnd(-1.8, 1.8) * S, bt.bz + bt.hz * f * S + rnd(-1.8, 1.8) * S), y = land.groundAt(p.x, p.z).y, to = { x: p.x, y, z: p.z };
    const back = bt.sea ? 4.5 : 5, sx = bt.bx - bt.hx * back * S + rnd(-1.5, 1.5) * S, sz = bt.bz - bt.hz * back * S + rnd(-1.5, 1.5) * S, from = { x: sx, y: Math.max(0, land.groundAt(sx, sz).y) + 0.8 * S, z: sz }, d = Math.hypot(p.x - sx, p.z - sz);
    if (MODERN.has(epoch)) {
      fx.shell(from, to, Math.min(9, 1.5 + d * 0.28), Math.min(1.1, 0.5 + d * 0.035), 0, [1, 0.8, 0.35], 0.45 * S, () => { if (!this.battles.includes(bt)) return; W.burst(fx, p.x, y, p.z, (big + 0.1) * S); this._cue('impact', p.x, p.z, (bt.step + 1) / 5); if (bt.step >= 3 && Math.random() < 0.2) fx.fire(p.x, y, p.z, 0.7 * S, 4); });
      if (Math.random() < 0.3) this._cue('cannon', sx, sz, (bt.step + 1) / 5);
    } else if (epoch === 'nordamerika') {
      this._throw('rock', from, to, Math.min(5, 0.8 + d * 0.16), Math.min(0.8, 0.35 + d * 0.025), { size: 0.6, smoke: true, hit: () => { if (bt.step >= 3 && Math.random() < 0.5) fx.explosion(p.x, y, p.z, 0.7 * S); else W.crash(fx, p.x, y, p.z, 0.65 * S); this._cue('impact', p.x, p.z, 0.6); } });
      if (Math.random() < 0.4) this._cue('cannon', sx, sz, 0.8);
    } else {
      // a cloud of arrows darkens the sky; the catapults throw between
      const n = (4 + bt.step * 2) * (this.level === 2 ? 1 : 0.5), fire = bt.step >= 3 && (epoch === 'mesopotamien' || Math.random() < 0.4);
      for (let i = 0; i < n; i++) { const q = this.routes.clip(p.x, p.z, p.x + rnd(-1.2, 1.2) * S, p.z + rnd(-1.2, 1.2) * S); this._arrow({ x: sx + rnd(-1.4, 1.4) * S, y: from.y, z: sz + rnd(-1.4, 1.4) * S }, { x: q.x, y: land.groundAt(q.x, q.z).y, z: q.z }, bt.colorA, fire && i % 2 === 0, rnd(0, 0.15)); }
      if (Math.random() < 0.5) this._cue('volley', sx, sz, 0.8, 'arrows');
    }
  }
  _blades(bt) {
    const { fx, S } = this, near = [...bt.a, ...bt.d, ...bt.ha].filter(a => a.state === 'fight' && a.close && !a.go);
    if (!near.length) return;
    for (let i = 0; i < Math.min(3, near.length); i++) {
      const a = any(near); a.kick = -0.2;
      const x = a.x + Math.sin(a.yaw) * 0.4 * S, z = a.z + Math.cos(a.yaw) * 0.4 * S; W.sparks(fx, x, a.y + 0.6 * S, z, 0.7 * S);
      for (const d of bt.d) if (d.state === 'fight' && !d.heavy && Math.hypot(d.x - x, d.z - z) < 0.6 * S && Math.random() < 0.5) d.kick = -0.14;
    }
    this._cue('impact', bt.bx, bt.bz, 0.3, 'melee');
  }
  _fall(bt, list) {
    const c = list.filter(a => a.state === 'fight' && FOOT.has(a.kind));
    if (!c.length) return false;
    const a = any(c);
    a.state = 'fallen'; a.go = null; a.t = 0; a.keep = this.level === 2 ? rnd(24, 34) : rnd(9, 13); a.lean = rnd(-0.5, 0.5);
    this.fx.dirt(a.x, a.y, a.z, 0.5 * this.S); this._cue('impact', a.x, a.z, 0.3);
    return true;
  }
  /** one of the heavy pieces is lost (ten armies and more fell) */
  _wreck(bt, list) {
    const a = list.find(q => q.state === 'fight' && !SHIP[q.kind]);
    if (!a) return;
    a.state = 'fallen'; a.wreck = true; a.go = null; a.t = 0; a.keep = this.level === 2 ? 16 : 7;
    if (/^emu/.test(a.kind)) { this.fx.dirt(a.x, a.y, a.z, 0.8 * this.S); this._cue('impact', a.x, a.z, 0.3); return; }
    if (MODERN.has(this.epoch) || this.epoch === 'nordamerika' && a.kind !== 'gun') { this.fx.explosion(a.x, a.y, a.z, 0.8 * this.S); a.stand = true; } else W.crash(this.fx, a.x, a.y, a.z, 0.7 * this.S);
    if (MODERN.has(this.epoch) || (this.epoch === 'mesopotamien' && a.kind !== 'gun')) { this.fx.fire(a.x, a.y + 0.3 * this.S, a.z, 0.7 * this.S, 4); a.stand = true; }
    this._cue('impact', a.x, a.z, 0.8);
  }
  _finish(bt, now = false) {
    if (bt.done) return;
    bt.done = true;
    bt.revealAt = bt.t + (bt.conquered && !now ? 1.5 : 0);
    const { S } = this, R = this.routes, win = bt.conquered && !now;
    while (bt.fa < bt.fallA && this._fall(bt, bt.a)) bt.fa++;
    while (bt.fd < bt.fallD && this._fall(bt, bt.d)) bt.fd++;
    /** along a track from where he stands to `s1`, then out of the picture */
    const walk = (a, tr, s1, dur, spread) => {
      let s0 = 0, bd = Infinity; for (let s = 0; s <= tr.len; s += 0.4) { const o = tr.at(s), d = (o.x - a.x) ** 2 + (o.z - a.z) ** 2; if (d < bd) { bd = d; s0 = s; } }
      const o = tr.at(s0), e = tr.at(s1), c = R.clip(e.x, e.z, e.x + rnd(-spread, spread) * S, e.z + rnd(-spread, spread) * S, a.heavy ? 0.5 : 0.12);
      a.way = { tr, s0, s1: clamp(s1, 0, tr.len), dx: a.x - o.x, dz: a.z - o.z, ox: c.x - e.x, oz: c.z - e.z }; a.state = 'walk'; a.go = null; a.t = 0; a.dur = dur; a.then = 'leave';
    };
    const up = l => l.filter(a => a.state === 'fight' || a.state === 'march' || a.state === 'hop' || a.state === 'aboard');
    for (const a of up([...bt.a, ...bt.ha])) {
      if (now || a.state === 'aboard') { a.state = 'leave'; a.t = 0; } else if (win) walk(a, bt.tb, bt.tb.len, 1.3 + Math.random() * 0.2, a.heavy ? 1.5 : 0.9);
      else if (bt.sea) { const o = bt.tb.at(0); a.way = { tr: track([{ x: a.x, z: a.z }, { x: o.x, z: o.z }]), s0: 0, s1: 99, dx: 0, dz: 0, ox: 0, oz: 0 }; a.way.s1 = a.way.tr.len; a.state = 'walk'; a.go = null; a.t = 0; a.dur = 0.7; a.then = 'leave'; }
      else walk(a, bt.ta, Math.max(0, bt.ta.len - 4 * S), 1.1, 0.5);
    }
    for (const a of up([...bt.d, ...bt.hd])) {
      if (now) { a.state = 'leave'; a.t = 0; } else { walk(a, bt.tb, win ? bt.tb.len : Math.min(bt.tb.len, 3.5 * S), win ? 1.0 : 1.3, 0.6); a.rout = win; }
    }
    // the ships put back to sea
    for (const a of bt.x) if ((a.state === 'sail' || a.state === 'station') && a.tr) { if (now) { a.state = 'leave'; a.t = 0; } else if (!win || SHIP[a.kind] && a.kind !== 'boat') { a.back = 1; a.state = 'astern'; a.t = 0; } else { a.state = 'station'; a.until = bt.t + 2.2; } }
    if (win) {
      this._cue('march', bt.bx, bt.bz, 0.7);
      if (bt.hd.some(a => a.rout)) this._cue('rout', bt.bx, bt.bz, 0.6);
      bt.flag = bt.revealAt;
    }
  }
  _flag(bt) {                                                // the flag changes hands
    const { fx, S } = this;
    this._cue('flag', bt.D.x, bt.D.z, 0.8);
    fx.addRing(bt.D.x, bt.D.y + 0.3, bt.D.z, 0.4 * S, 3.6 * S, 0.9, bt.colorA);
    fx.fountain(bt.D.x, bt.D.y + 1.2 * S, bt.D.z, bt.colorA);
  }

  // === clock ===
  tick(dt) {
    this.time += dt;
    if (!this.actors.length && !this.battles.length && !this.missiles.length) { if (this.dirty) { this._upload(); this.dirty = false; } return; }
    const { fx, S } = this;
    for (let i = this.battles.length - 1; i >= 0; i--) this._beat(this.battles[i], dt, i);
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];
      a.t += dt;
      if (a.kick) { const k = dt * 0.6; a.kick = Math.abs(a.kick) <= k ? 0 : a.kick - Math.sign(a.kick) * k; }
      this._act(a, dt);
      if (a.state === 'gone') { this._release(a); this.actors.splice(i, 1); continue; }
      this._write(a);
    }
    for (let i = this.missiles.length - 1; i >= 0; i--) if (!this._missile(this.missiles[i], dt)) { this._drop(this.missiles[i]); this.missiles.splice(i, 1); }
    this._upload(); this.dirty = true;
    void fx; void S;
  }
  _beat(bt, dt, i) {
    const { fx, S } = this;
    bt.t += dt;
    for (let k = bt.queue.length - 1; k >= 0; k--) if (bt.queue[k].t <= bt.t) { const e = bt.queue[k]; bt.queue.splice(k, 1); if (!bt.done || bt.sea) e.fn(); }
    if (bt.flag && bt.t >= bt.flag) { bt.flag = 0; this._flag(bt); }
    // the heading of the close view: the course of the first boat, then straight up the beach; on the march to the fort along the way
    let hx = bt.hx, hz = bt.hz;
    if (bt.sea && bt.t < bt.tLand - 0.1 && bt.boats) { const o = bt.boats[0]; hx = Math.sin(o.yaw); hz = Math.cos(o.yaw); }
    else if (bt.done && bt.conquered) { const w = bt.a.find(a => a.state === 'walk'); if (w) { hx = Math.sin(w.yaw); hz = Math.cos(w.yaw); } }
    const k = 1 - Math.exp(-dt * 5), l = Math.hypot(bt.ux += (hx - bt.ux) * k, bt.uz += (hz - bt.uz) * k) || 1; bt.ux /= l; bt.uz /= l;
    const lead = bt.a.find(a => a.state !== 'gone' && a.state !== 'fallen'); if (lead) { bt.mx = lead.x; bt.mz = lead.z; }
    if (bt.done) { if (bt.t > bt.T + 4) this.battles.splice(i, 1); return; }
    const slow = bt.epoch === 'nordamerika' ? 0.62 : MODERN.has(bt.epoch) ? 0.42 : 0.4;
    if (bt.t >= bt.volley) { bt.volley += (this.level === 2 ? slow : slow * 1.4) / (1 + bt.step * 0.2); bt.side ^= 1; this._volley(bt, bt.side ? bt.a : bt.d, bt.side ? bt.d : bt.a, bt.side); }
    if (bt.t >= bt.shell) { bt.shell += 1.05 / (1 + bt.step * 0.25); this._heavy(bt, bt.ha, bt.d); if (bt.t > 1.1) { this._heavy(bt, bt.hd, bt.a); if (bt.guard) this._heavy(bt, [bt.guard], bt.boats); } }
    if (bt.step >= 2 && !SMALL.has(bt.epoch) && bt.t >= bt.barrage) { bt.barrage += [0, 0, 0.5, 0.36, 0.25][bt.step] * (this.level === 2 ? 1 : 2); this._barrage(bt); }
    if (bt.clash && bt.t > bt.clash && bt.t >= bt.melee) { bt.melee = bt.t + 0.13; this._blades(bt); }
    if (this.level === 2 && bt.t >= bt.haze) { bt.haze += MODERN.has(bt.epoch) || bt.epoch === 'nordamerika' ? 0.4 : 0.8; if (!bt.sea || bt.t > bt.tLand) fx.haze(bt.bx, bt.D.y, bt.bz, S); }
    if (bt.open0) { if (bt.t > bt.T - 0.7) bt.T = bt.t + 0.7; return; }
    // the casualties, spread over the fight: as many as the dice took
    const t0 = bt.open, f = Math.max(0, (bt.t - t0) / Math.max(0.3, bt.T - t0 - 0.3));
    while (bt.fa < bt.fallA && f * bt.fallA > bt.fa + 0.3) { if (!this._fall(bt, bt.a)) break; bt.fa++; }
    while (bt.fd < bt.fallD && f * bt.fallD > bt.fd + 0.3) { if (!this._fall(bt, bt.d)) break; bt.fd++; }
    if (f > 0.6) { if (bt.wreckA) { bt.wreckA = false; this._wreck(bt, bt.ha); } if (bt.wreckD) { bt.wreckD = false; this._wreck(bt, bt.hd); } }
    if (bt.t >= bt.T) this._finish(bt);
  }
  /** a step of one figure */
  _act(a, dt) {
    const { fx, S, land } = this, st = a.state, rides = a.kind === 'rider' || (a.kind === 'gun' && !MODERN.has(this.epoch));
    if (st === 'march' || st === 'walk') {
      const u = clamp(a.t / a.dur, 0, 1), e = ease(u), w = a.way, o = w.tr.at(w.s0 + (w.s1 - w.s0) * e), px = a.x, pz = a.z;
      let dx, dz;
      if (w.dx !== undefined) { dx = w.dx * (1 - e) + w.ox * e; dz = w.dz * (1 - e) + w.oz * e; }
      else { const f = w.s1 >= w.s0 ? 1 : -1; dx = -o.uz * f * w.o0 * (1 - e) + w.ox * e; dz = o.ux * f * w.o0 * (1 - e) + w.oz * e; }
      for (let k = 1; k >= 0; k -= 0.5) { a.x = o.x + dx * k; a.z = o.z + dz * k; if (this.routes.dry(a.x, a.z)) break; }       // never beside the land
      if (!this.routes.dry(a.x, a.z) && this.routes.dry(px, pz)) { a.x = px; a.z = pz; }
      a.y = land.groundAt(a.x, a.z).y;
      if (st === 'walk' || u < 0.8) { if (Math.hypot(a.x - px, a.z - pz) > 0.004) this._turn(a, Math.atan2(a.x - px, a.z - pz), dt, 14); } else this._turn(a, a.face, dt, 14);
      this._gait(a, rides, 1 - u * u);
      if (a.t > 0 && Math.random() < dt * 5) fx.puff(a.x, a.y, a.z, 0.5 * S);
      if (u >= 1) { a.state = st === 'walk' ? a.then : 'fight'; a.t = 0; a.bob = a.pitch = 0; }
    } else if (st === 'fight') {
      const g = a.go;
      if (g) {
        g.t += dt; const u = Math.min(1, g.t / g.dur), e = ease(u);
        const x = g.x0 + (g.x - g.x0) * e, z = g.z0 + (g.z - g.z0) * e; if (this.routes.dry(x, z)) { a.x = x; a.z = z; }
        a.y = land.groundAt(a.x, a.z).y;
        this._turn(a, a.kind === 'tank' || rides || /^emu/.test(a.kind) ? g.yaw : a.face, dt, 12); this._gait(a, rides, 1 - u * u);
        if (Math.random() < dt * (a.heavy ? 12 : 5)) fx.puff(a.x, a.y, a.z, (a.heavy ? 0.9 : 0.5) * S);
        if (u >= 1) { a.go = null; a.bob = a.pitch = 0; a.tx = a.x; a.tz = a.z; }
      } else this._turn(a, a.face, dt, 9);
    } else if (st === 'aboard') { this._ride(a);
    } else if (st === 'hop') {
      const u = Math.min(1, a.t / a.dur), y = land.groundAt(a.hx, a.hz).y;
      a.x = a.sx + (a.hx - a.sx) * u; a.z = a.sz + (a.hz - a.sz) * u; a.y = a.sy + (y - a.sy) * u + 0.35 * S * 4 * u * (1 - u); a.size += (1 - a.size) * u;
      if (u >= 1) { a.size = 1; a.y = y; a.state = 'fight'; a.t = 0; const c = this.routes.clip(a.x, a.z, a.tx, a.tz); fx.puff(a.x, a.y, a.z, 0.7 * S); this._move(a, c.x, c.z, 0.35); }
    } else if (st === 'sail') { this._sail(a, dt);
    } else if (st === 'station' || st === 'sink' || st === 'astern') { this._float(a, dt);
    } else if (st === 'fly') { this._fly(a, dt);
    } else if (st === 'fallen') {
      a.fall = a.stand ? 0 : Math.min(1, a.t / 0.38);
      if (this.close && a.keep > 1.5) a.keep = Math.max(1.5, Math.min(a.keep, a.t));      // near by the men are small (gfx/crowd.js): no giants left lying among them
      if (a.t > a.keep) { a.sink = (a.t - a.keep) / (this.close ? 0.6 : 2.5); if (a.sink >= 1) a.state = 'gone'; }
    } else if (st === 'leave') { a.shrink = 1 - Math.min(1, a.t / 0.7); if (a.shrink <= 0) a.state = 'gone'; }
    if (a.swing !== undefined) { a.swing += dt; if (a.swing > 1) a.swing = undefined; }
  }
  _turn(a, want, dt, rate) { let d = (want - a.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; a.yaw += d * (1 - Math.exp(-dt * rate)); }
  /** how a figure moves: men bounce, horses gallop, elephants sway, wheels roll */
  _gait(a, rides, k) {
    const S = this.S, t = Math.max(0, a.t) + (a.go ? a.go.t : 0) + a.i;
    if (/^emu/.test(a.kind)) { a.bob = Math.abs(Math.sin(t * 11)) * 0.1 * S * k; a.pitch = Math.sin(t * 22) * 0.06 * k; }
    else if (FOOT.has(a.kind)) { a.bob = Math.abs(Math.sin(t * 14)) * 0.06 * S * k; a.roll = Math.sin(t * 14) * 0.07 * k; }
    else if (rides) { a.bob = Math.abs(Math.sin(t * 9)) * 0.09 * S * k; a.pitch = Math.sin(t * 18) * 0.09 * k; }
    else if (a.kind === 'tank' && this.epoch === 'mittelmeer') { a.roll = Math.sin(t * 7) * 0.06 * k; a.bob = Math.abs(Math.sin(t * 7)) * 0.04 * S * k; }
  }
  /** a ship on its course at the battle's time */
  _sail(a, dt) {
    const { S, fx } = this, bt = this.battles.find(b => b.x.includes(a)), t = bt ? bt.t : 0, u = clamp((t - a.t0) / (a.t1 - a.t0), 0, 1), e = u < 1 ? 1 - (1 - ease(Math.min(1, u * 1.05))) : 1, s = a.s0 + (a.s1 - a.s0) * e, o = a.tr.at(s, Math.max(0.6, a.half * 0.7)), v = dt > 0 ? Math.hypot(o.x - a.x, o.z - a.z) / dt : 0;
    a.x = o.x; a.z = o.z; if (dt === 0) a.yaw = Math.atan2(o.ux, o.uz); else this._turn(a, Math.atan2(o.ux, o.uz), dt, 10);
    const wide = SHIP[a.kind].w * a.size * S, sy = Math.sin(a.yaw), cy = Math.cos(a.yaw);
    a.y = this.afloat + Math.sin(this.time * 2.6 + a.ph) * 0.05; a.roll = Math.sin(this.time * 2 + a.ph) * 0.04; a.pitch = -Math.min(0.09, v * 0.004) + Math.sin(this.time * 3 + a.ph) * 0.02;
    if (a.depth !== undefined) this._dive(a, t, dt);
    // a boat that is still inside the submarine
    a.shrink = a.hide ? clamp((t - a.hide) / 0.25, 0, 1) : clamp(t / 0.18, 0.2, 1);
    if (a.hide && t < a.hide && a.mother) { a.x = a.mother.x; a.z = a.mother.z; a.yaw = a.mother.yaw; } else if (a.hide && a.mother) { const k = ease(clamp((t - a.hide) / 0.7, 0, 1)), x = a.mother.x + (a.x - a.mother.x) * k, z = a.mother.z + (a.z - a.mother.z) * k; if (this.routes.sea(x, z) > 0.4) { a.x = x; a.z = z; } }
    if (v > 1 && a.shrink > 0.9 && (a.depth || 0) < 0.5 && dt > 0) {
      if (Math.random() < dt * 26) W.wake(fx, a.x - sy * a.half * 0.8, a.z - cy * a.half * 0.8, sy, cy, wide * 0.8, S * 0.9);
      if (Math.random() < dt * 18) W.bow(fx, a.x + sy * a.half * 0.85, a.z + cy * a.half * 0.85, sy, cy, S * 0.8);
    }
    if (u >= 1) { if (a.then === 'leave') { a.state = 'leave'; a.t = 0; } else if (a.kind !== 'boat') { a.state = 'station'; a.t = 0; } else a.state = 'station'; }
  }
  /** a submarine's depth: only the periscope shows until it comes up */
  _dive(a, t, dt) {
    const d = 1 - ease(clamp((t - a.up) / 0.45, 0, 1)); a.depth = d; a.y -= d * 0.84 * a.size * this.S; a.pitch -= Math.sin(d * Math.PI) * 0.16;
    if (dt > 0 && (d > 0 && d < 1 || d === 1 && Math.random() < dt * 12)) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw); if (d < 1) W.boil(this.fx, a.x + s * rnd(-1, 1) * a.half, a.z + c * rnd(-1, 1) * a.half, 0.8 * this.S); else W.bubbles(this.fx, a.x, a.z, this.S); }
  }
  /** a ship that lies, sinks or puts back to sea */
  _float(a, dt) {
    const { S, fx } = this, swell = Math.sin(this.time * 2.3 + a.ph);
    a.y = this.afloat + swell * 0.05; a.roll = swell * 0.04 + (a.heel || 0); if (a.heel) a.heel *= Math.exp(-dt * 4); a.pitch = Math.sin(this.time * 1.7 + a.ph) * 0.02;
    if (a.depth) { const bt = this.battles.find(b => b.x.includes(a)); this._dive(a, bt ? bt.t : 99, dt); }
    if (a.broad !== null && a.broad !== undefined && a.state === 'station') this._turn(a, a.broad, dt, 3.5);
    if (a.state === 'sink') {
      const u = Math.min(1, a.t / 1.8); a.roll += ease(Math.min(1, u * 1.5)) * 0.9; a.pitch -= 0.35 * u; a.y -= u * u * 1.5 * S;
      if (Math.random() < dt * 22) W.boil(fx, a.x, a.z, S);
      if (u >= 1) a.state = 'gone';
    } else if (a.state === 'astern') {
      const s = Math.sin(a.yaw), c = Math.cos(a.yaw), v = a.t * 1.2 * S * dt, x = a.x - s * v, z = a.z - c * v;
      if (this.routes.sea(x - s * a.half, z - c * a.half) > 0.3) { a.x = x; a.z = z; }
      a.shrink = 1 - clamp((a.t - 0.9) / 0.7, 0, 1); if (a.shrink <= 0) a.state = 'gone';
    } else if (a.until) { const bt = this.battles.find(b => b.x.includes(a)); if (!bt || bt.t > a.until) { a.state = 'leave'; a.t = 0; } }
  }
  /** a man stands in his boat */
  _ride(a) {
    const b = a.ship, k = b.size * this.S, s = Math.sin(b.yaw), c = Math.cos(b.yaw);
    a.x = b.x + (a.lx * c + a.lz * s) * k; a.z = b.z + (-a.lx * s + a.lz * c) * k; a.y = b.y + SHIP.boat.deck * k + a.lx * -(b.roll || 0) * k; a.yaw = b.yaw; a.shrink = b.shrink;
  }
  _missile(m, dt) {
    if (m.over) return false;
    m.t += dt;
    const set = this.sets[m.kind].fine;
    if (m.t < 0) return true;
    if (m.stuck) return m.t < m.stick;
    const u = Math.min(1, m.t / m.dur), { S, fx } = this, x = m.ax + (m.bx - m.ax) * u, z = m.az + (m.bz - m.az) * u, y = m.ay + (m.by - m.ay) * u + m.h * 4 * u * (1 - u);
    this._d.set(m.bx - m.ax, m.by - m.ay + m.h * 4 * (1 - 2 * u), m.bz - m.az).normalize();
    this._q.setFromUnitVectors(this._z, this._d);
    if (m.kind === 'rock') this._q.multiply(this._q2.setFromAxisAngle(this._x, m.t * 9));
    set.setMatrixAt(m.i, this._m.compose(this._p.set(x, y, z), this._q, this._s.setScalar(m.size * S)));
    if (m.fire) W.ember(fx, x, y, z, S * (m.kind === 'rock' ? 1.6 : 0.9));
    else if (m.smoke && this.level === 2) fx.spawn(x, y, z, 0, 0.1, 0, 0.4, 0.18 * S, 0.5 * S, [0.7, 0.7, 0.68], [0.6, 0.6, 0.6], 0.35, 0, 0, 0, 22);
    if (u < 1) return true;
    m.hit?.();
    if (m.stick && this.routes.dry(m.bx, m.bz)) { m.stuck = true; m.t = 0; return true; }
    return false;
  }
  _drop(m) { if (m.i >= 0) { this.sets[m.kind].fine.setMatrixAt(m.i, this.zero); this.free[m.kind].push(m.i); m.i = -1; } }

  // === actors ===
  _actor(kind, color, x, z) {
    if (!this._mesh(kind)) return null;
    let i = this.free[kind].pop();
    if (i === undefined) {                               // the pool is empty: the oldest of the fallen makes room
      const old = this.actors.find(a => a.kind === kind && a.state === 'fallen' && a.i >= 0);
      if (!old) return null;
      i = old.i; old.state = 'gone'; old.i = -1;
      if (old.ti >= 0) { this.sets[old.part].fine.setMatrixAt(old.ti, this.zero); this.free[old.part].push(old.ti); old.ti = -1; }
    }
    const part = kind === 'tank' ? 'turret' : kind === 'engine' ? 'arm' : null, ti = part && this._mesh(part) ? this.free[part].pop() ?? -1 : -1;
    const a = { kind, i, part, ti, x, z, y: this.land.groundAt(x, z).y, tx: x, tz: z, face: 0, yaw: 0, state: 'march', t: 0, dur: 0.5, kick: 0, bob: 0, pitch: 0, roll: 0, fall: 0, sink: 0, shrink: 1, size: 1, keep: 20, then: 'leave', rout: false, dir: 1, go: null };
    this.sets[kind].fine.setColorAt(i, color); this.sets[kind].fine.setMatrixAt(i, this.zero);
    if (ti >= 0) this.sets[part].fine.setColorAt(ti, color);
    this.actors.push(a);
    return a;
  }
  _release(a) {
    if (a.i >= 0) { this.sets[a.kind].fine.setMatrixAt(a.i, this.zero); this.free[a.kind].push(a.i); a.i = -1; }
    if (a.ti >= 0) { this.sets[a.part].fine.setMatrixAt(a.ti, this.zero); this.free[a.part].push(a.ti); a.ti = -1; }
  }
  _muzzle(a) {
    const m = MUZZLE[this.epoch][a.kind] || MUZZLE[this.epoch].soldier, S = this.S * a.size, s = Math.sin(a.yaw), c = Math.cos(a.yaw);
    return { x: a.x + (m[0] * c + m[2] * s) * S, y: a.y + m[1] * S, z: a.z + (-m[0] * s + m[2] * c) * S };
  }
  _write(a) {
    if (a.i < 0) return;
    const S = this.S, s = Math.sin(a.yaw), c = Math.cos(a.yaw), f = ease(a.fall), k = S * a.size * a.shrink * (a.state === 'march' ? clamp(a.t / 0.12, 0, 1) : 1);
    this._q.setFromAxisAngle(this._up, a.yaw + (a.lean || 0) * f);
    const roll = a.roll + (a.wreck ? f * 1.35 : 0), pitch = a.pitch - (a.wreck ? 0 : f * Math.PI / 2);                    // a man falls on his back, a beast or a cart on its side
    if (roll) this._q.multiply(this._q2.setFromAxisAngle(this._z, roll));
    if (pitch) this._q.multiply(this._q2.setFromAxisAngle(this._x, pitch));
    this._p.set(a.x - s * a.kick * S, a.y - 0.02 + a.bob + f * 0.1 * S - a.sink * (a.heavy ? 1.2 : 0.35) * S, a.z - c * a.kick * S);
    this._m.compose(this._p, this._q, this._s.setScalar(k));
    this.sets[a.kind].fine.setMatrixAt(a.i, this._m);
    if (a.ti >= 0) {
      if (a.part === 'arm') {                                  // the catapult's arm flies up and is drawn back down
        const u = a.swing, r = u === undefined ? 0 : u < 0.12 ? 1.9 * (u / 0.12) ** 2 : 1.9 * (1 - ease((u - 0.12) / 0.88));
        this._m.multiply(this._n.makeRotationX(r).setPosition(...PIVOT.arm));
      }
      this.sets[a.part].fine.setMatrixAt(a.ti, this._m);
    }
  }
  _upload() {
    const top = {};
    for (const a of this.actors) { if (a.i >= 0) top[a.kind] = Math.max(top[a.kind] || 0, a.i + 1); if (a.ti >= 0) top[a.part] = Math.max(top[a.part] || 0, a.ti + 1); }
    for (const m of this.missiles) if (m.i >= 0) top[m.kind] = Math.max(top[m.kind] || 0, m.i + 1);
    for (const [k, s] of Object.entries(this.sets)) {
      if (!s) continue;
      const n = top[k] || 0; if (!n && !s.fine.count) continue;
      for (const m of [s.fine, s.plain]) { m.count = n; m.visible = n > 0; }      // drawn: only up to the highest one in use
      s.fine.instanceMatrix.needsUpdate = s.fine.instanceColor.needsUpdate = true;
    }
  }
  dispose() { this.mat.dispose(); }
}
