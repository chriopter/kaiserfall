// The stage of the story films: the game's own board (board.js) under a moving camera, and the words over it.
// film.js tells it which scene and sentence are on, and asks for a picture whenever the display shows one.
//
//   maps/<id>.js, gfx/ ─▶ board.js (three.js; loaded when a film opens) ─▶ canvas "ground": land, sea, marches, battles
//   <id>/direction.json (what happens at which sentence) ─▶ Stage ─▶ camera, cues ─┘
//                                                             └─▶ canvas "signs": names, places
//   A film may have a second board (direction.json `world`: {map, lands, size}): the whole earth, for the sentences whose camera
//   says so ({board: 'world'}). Both know the same degrees, so every cue works on either; the picture dissolves between them.
//
//   scene(i) ─▶ line(s) ─▶ draw(t)     t: the film's own clock in seconds, it stands still while the film is paused
//
// No WebGL: the film runs on with its paintings, the cover behind them, and the text.
//
// === small things === stage: scenes === camera === picture === signs ===

import { cellPos, loadMap } from '../maps/index.js?v=10';

// === small things ===
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (u) => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
const mix = (a, b, u) => a + (b - a) * u;
const SQ3 = Math.sqrt(3), FONT = '"Marcellus", "BW Display Fallback", Georgia, serif', TV = Math.tan(19 * Math.PI / 180);      // half of board.js' FOV
const layer = (cls) => Object.assign(document.createElement('canvas'), { className: cls, width: 8, height: 8 });

/** who holds what when scene `i` begins: {land: side} */
export function holders(map, direction, i) {
  const own = {};
  if (!direction.lands) for (const [t, side] of map.start || []) own[t] = map.sides[side].id;      // `lands`: their names say who holds them, the countries are only the last picture's
  Object.assign(own, direction.start);
  for (const z of direction.scenes.slice(0, i)) for (const [, side, ids] of z.areas || []) for (const id of ids) own[id] = side;
  return own;
}

/** the middle of the lands a side holds at the beginning: {x, z} of the hex nearest to it */
export function seat(map, id) {
  const at = map.start.filter(h => map.sides[h[1]].id === id).flatMap(([k]) => { const c = map.terr[k].cells, out = []; for (let i = 0; i < c.length; i += 2) out.push(cellPos(c[i], c[i + 1])); return out; });
  const x = at.reduce((n, p) => n + p.x, 0) / at.length, z = at.reduce((n, p) => n + p.z, 0) / at.length; return at.reduce((b, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(b.x - x, b.z - z) ? p : b));
}

// === stage: scenes ===
export class Stage {
  /** load everything the stage needs; `text.names` holds the words on the map */
  static async open(host, o) {
    const el = document.createElement('div'), ground = layer('cinema-ground'), signs = layer('cinema-signs'); el.className = 'cinema-world'; el.append(ground, signs); host.prepend(el);
    // the board of the first picture is built before the film begins, the other one behind it
    const w = o.direction.world, first = w && (o.direction.scenes[0].camera[0][3]?.board === 'world') ? 'world' : 'home', boards = {};
    const build = async (which, beside) => { const { Board } = await import('./board.js?v=14'); return Board.open(ground, { ...o, ...(which === 'world' ? { map: await loadMap(w.map), direction: { ...o.direction, ...w } } : {}), beside }); };
    try { boards[first] = await build(first); } catch (e) { console.info('film: no 3D here, pictures and text instead:', e.message); }
    const stage = new Stage(host, { ...o, el, ground, signs, board: boards[first] || null, boards, on: first });
    if (boards[first] && w) { const other = first === 'world' ? 'home' : 'world'; build(other, boards[first]).then(b => stage.gone || !stage.board ? b.close() : stage.ready(other, b), e => console.info('film: one board only:', e.message)); }
    return stage;
  }
  constructor(host, o) {
    Object.assign(this, o); this.host = host; this.s = this.signs.getContext('2d'); this.cam = null; this.live = []; this.past = []; this.marks = new Map(); this.drawn = -1; this.at = 0; this.covered = false;
    if (!this.board) this.bare();
    // a graphics context of its own that is gone stays gone; the game's comes back, until then the last picture stands
    if (!this.booth) this.ground.addEventListener('webglcontextlost', () => { if (this.board) this.bare(); });
    else this.booth.renderer.domElement.addEventListener('webglcontextrestored', this.again = () => { for (const b of Object.values(this.boards)) b.shadowKey = ''; this.drawn = -1; });
    this.resize();
  }
  /** without the board (no WebGL, or the machine took it away): the cover stands where the map would be */
  bare() { const all = Object.values(this.boards); this.board = null; this.boards = {}; this.el.style.background = `center / cover url("${this.base}${this.files[this.direction.cover].file}?v=${this.version}")`; this.ground.remove(); this.signs.remove(); this.veil?.remove(); this.shut(all); }
  close() { if (this.again) this.booth.renderer.domElement.removeEventListener('webglcontextrestored', this.again); const all = Object.values(this.boards); this.gone = true; this.board = null; this.boards = {}; this.shut(all); this.el.remove(); }
  /** the one that owns the graphics context goes last */
  shut(all) { for (const b of all.sort((a, b) => !!b.beside - !!a.beside)) b.close(); }
  /** the second board has been built: if the sentence that is on belongs there, the scene so far is set up on it */
  ready(which, b) {
    this.boards[which] = b; if (this.grown && b.small) b.grow(); if (this.i === undefined) return;
    if (this.ended) return this.last(this.shown, this.at_ ?? 0); if (this.said < 0 || this.where(this.said) === this.on) return;
    const t = Math.max(0, this.drawn), s = this.said; this.scene(this.i, t, true); this.line(s, t);
  }
  /** the board sentence `s` plays on: as its camera says, or the last one before it */
  where(s) { const c = this.plan.camera.filter(c => c[0] <= s).at(-1); return c?.[3]?.board === 'world' && this.direction.world ? 'world' : 'home'; }
  /** over to the other board, if it has been built; the old picture stays on top and fades */
  turn(which, t) {
    const b = this.boards[which]; if (!b || which === this.on) return; const old = this.board;
    if (!this.calm && !document.hidden && this.drawn >= 0 && this.c) {
      this.veil?.remove(); const v = this.veil = layer('cinema-veil'); v.width = this.ground.width; v.height = this.ground.height; old.draw(0, this.c); v.getContext('2d').drawImage(this.ground, 0, 0); this.ground.after(v);
      v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1100, easing: 'ease-in-out' }).onfinish = () => { v.remove(); if (this.veil === v) this.veil = null; };
    }
    const own = old.own; old.clear(true); this.board = b; this.on = which; this.cam = null; this.walks = []; this.past = []; this.live = [];
    b.clear(true); b.hold(own, true); b.daytime(old.hour); b.resize(this.W, this.H);
  }
  /** scene `i` begins at second `t`; `cut`: jump there instead of flying */
  scene(i, t, cut = false) {
    for (const c of this.live) this.past.push({ ...c, gone: t });
    this.past = this.past.filter(c => t - c.gone < 1.6); cut ||= this.i === undefined || this.calm || document.hidden;
    this.ended = false; this.i = i; this.said = -1; this.live = []; this.plan = this.direction.scenes[i]; this.walks = [];
    if (cut) { this.cam = null; this.past = []; this.drawn = -1; this.marks.clear(); }
    if (cut && this.board) this.turn(this.where(0), t);
    this.board?.clear(cut); this.board?.hold(holders(this.map, this.direction, i), cut); this.day = this.plan.day ?? [0.3, 0.42, 0.36, 0.52][i % 4]; if (cut) this.board?.daytime(this.day);
  }
  /** sentence `s` of the scene begins: everything the direction has for it comes on */
  line(s, t) {
    const p = this.plan; if (!this.board) return;
    for (let k = this.said + 1; k <= s; k++) {
      this.turn(this.where(k), t); const b = this.board;
      const of = (list) => (list || []).filter(c => c[0] === k);
      for (const [, side, ids] of of(p.areas)) b.paint(ids, side);
      of(p.routes).forEach(([, side, kind, pts, span, wait = 0, who], n) => { (this.walks[k] ||= []).push(b.march({ side, kind, pts, span, wait: wait + n * 0.35, who })); });
      for (const [, key, a, d, line, span] of of(p.fronts)) b.front({ key, a, b: d, line, span });
      for (const [, o] of of(p.battles)) b.fight(o);
      if (of(p.hush).length) b.hush();
      for (const [, hour] of of(p.light)) this.day = hour;
      for (const [, box, span, o] of of(p.camera)) this.look((this.H > this.W && p.tall?.[k]) || box, span, t, { ...o, k });
      for (const [, kind, name, at] of of(p.places)) {               // the same place again (a siege becomes a battle): one sign
        this.live = this.live.filter(c => c.what !== 'place' || c.name !== name);
        this.live.push({ what: 'place', kind, name, at: b.ways.snap(b.at(at), false, 0.1, 2.5) || b.at(at), t, far: this.goal.dist });
      }
      for (const [, name, at, size = 1] of of(p.names)) this.live.push({ what: 'name', name, at: b.at(at), size, t, far: this.goal.dist });
    }
    this.said = Math.max(this.said, s);
  }

  /** the last picture: the whole map above the panel; `sides`: the holders of the beginning, each power's name on its land */
  last(sides, t) {
    this.shown = sides; this.at_ = t; if (this.board) this.turn('home', t); const b = this.board; for (const c of this.live) this.past.push({ ...c, gone: t }); this.live = []; if (!b) return;
    b.clear(false); this.ended = true; this.day = 0.36; const m = b.map; this.look(m === this.map && this.direction.last ? this.direction.last : m.id === 'welt' ? [-125, -45, 150, 66] : [m.lon0, m.latTop - m.rows * m.latStep, m.lon0 + m.cols * m.lonStep, m.latTop], 5, t, { k: 0 }); if (!sides || m !== this.map) return;
    const own = {}; for (const [k, side] of m.start) own[k] = m.sides[side].id; b.hold(own);
    for (const s of sides) this.live.push({ what: 'name', name: s.short, at: b.seat(seat(m, s.id)), size: s.you ? 1.2 : 1, t, far: this.goal.dist });
  }

  // === camera ===
  resize() {
    const W = this.W = Math.max(1, this.host.clientWidth), H = this.H = Math.max(1, this.host.clientHeight); if (!this.board) return;
    this.small = Math.min(W, H) < 560; this.sr = Math.min(devicePixelRatio || 1, 2); this.signs.width = W * this.sr; this.signs.height = H * this.sr;
    const sub = this.host.parentElement?.querySelector(this.ended ? '.cinema-lage' : '.cinema-sub'); this.foot = sub?.offsetTop > 0 ? sub.offsetTop : H * 0.7;      // the subtitles (the last picture's panel) begin there
    this.board.resize(W, H); if (this.goal) Object.assign(this.goal, this.frame(this.goal.box, this.goal)); this.drawn = -1;
  }
  /** from the corner into the big box */
  grow() { this.grown = true; for (const b of Object.values(this.boards)) if (b.small) b.grow(); if (this.board) this.resize(); }
  /** where the camera must stand to show a lon/lat box between the title and the subtitles */
  frame(box, { tilt, turn = 0 } = {}) {
    const b = this.board, p = b.at([box[0], box[3]]), q = b.at([box[2], box[1]]), x0 = p.x, x1 = q.x, z0 = p.z, z1 = q.z, W = this.W, H = this.H, upright = H > W;
    const top = upright ? 0.13 : this.H < 300 ? 0.1 : 0.15, foot = this.ended ? clamp(1 - this.foot / H, 0.27, 0.64) : upright ? 0.33 : this.H < 300 ? 0.26 : 0.27;
    let x = (x0 + x1) / 2, z = (z0 + z1) / 2, dist = Math.max(x1 - x0, z1 - z0), phi = tilt;
    for (let n = 0; n < 14; n++) {
      if (tilt === undefined) phi = mix(0.92, 0.36, clamp((dist - 14) / 110));
      const s = Math.sin(phi), c = Math.cos(phi); let l = 9, r = -9, t = 9, f = -9;      // the corners as seen: -1..1 across and down
      for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const dz = pz - z, deep = Math.max(0.2 * dist, dist - dz * s), u = (px - x) / deep / (TV * W / H), v = dz * c / deep / TV; l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); f = Math.max(f, v); }
      const high = 2 * (1 - top - foot), k = Math.max((r - l) / (upright ? 2.1 : 1.84), (f - t) / high), mid = -1 + 2 * top + high / 2;
      z += ((t + f) / 2 - mid) * dist * TV / c * 0.8; x += (l + r) / 2 * dist * TV * W / H; dist = clamp(dist * mix(1, k, 0.8), 8, 420);
    }
    return { x, z, dist, tilt: phi, turn };
  }
  look(box, span, t, o) {
    const goal = { box, ...this.frame(box, o), follow: o.follow === undefined ? null : this.walks[o.k]?.[o.follow] || null, fixed: o.tilt };
    this.from = this.cam ? { ...this.now(t) } : null;
    const f = this.from, far = f ? Math.hypot(goal.x - f.x, goal.z - f.z) / Math.max(goal.dist, f.dist) + Math.abs(Math.log(goal.dist / f.dist)) : 0;
    if (o.turn === undefined) goal.turn = (this.i + o.k) % 2 ? 0.1 : -0.1;
    this.goal = goal; this.goalT = t; this.span = this.calm || !f ? 0.001 : Math.max(span || 7, 4 + 2 * Math.min(3, far)); this.cam = goal;
  }
  now(t) {
    const g = this.goal, f = this.from, u = f ? ease((t - this.goalT) / this.span) : 1, c = { x: g.x, z: g.z, dist: Math.log(g.dist), tilt: g.tilt, turn: g.turn };
    if (g.follow) { const h = g.follow.head, k = 0.8; c.x = mix(g.x, h.x, k); c.z = mix(g.z, h.z + g.dist * 0.1, k); }          // with the column, the goal's box still in mind
    if (f) { for (const k of ['x', 'z', 'tilt', 'turn']) c[k] = mix(f[k], c[k], u); c.dist = mix(Math.log(f.dist), c.dist, u); }
    if (f && u < 1) c.dist += Math.sin(Math.PI * u) * clamp(Math.hypot(g.x - f.x, g.z - f.z) / Math.max(g.dist, f.dist) - 0.4, 0, 1.2) * 0.4;      // a long flight rises on its way
    if (!this.calm) { const s = t - this.goalT, d = 1 - Math.exp(-s / 16); c.dist -= 0.07 * d; c.turn += (g.turn >= 0 ? -1 : 1) * 0.16 * d; }      // never quite still
    c.dist = Math.exp(c.dist); return c;
  }

  /** the viewer's own hand on the camera, over the film's: {turn, tilt, zoom (log), held}. Let go, it stays for four seconds of
   *  the film and then glides back; while the film stands still it stays */
  grasp(turn, tilt, zoom = 0) {
    const h = (this.hand ||= { turn: 0, tilt: 0, zoom: 0, rest: 0 }), c = this.c || this.goal; if (!c) return;
    h.turn += turn; h.tilt = clamp(c.tilt - (h.was || 0) + h.tilt + tilt, 0.08, 1.15) - (c.tilt - (h.was || 0)); h.zoom = clamp(h.zoom + zoom, -1.1, 0.5); h.rest = 0; h.fresh = true;
  }
  handed(c, dt) {
    const h = this.hand; if (!h) return c;
    if (!this.held && (h.rest += dt) > 4) { const k = Math.exp(-dt * 2.2); h.turn *= k; h.tilt *= k; h.zoom *= k; if (Math.abs(h.turn) + Math.abs(h.tilt) + Math.abs(h.zoom) < 0.002) { this.hand = null; return c; } }
    h.fresh = false; const tilt = clamp(c.tilt + h.tilt, 0.08, Math.max(1.15, c.tilt)); h.was = tilt - c.tilt;
    return { ...c, turn: c.turn + h.turn, tilt, dist: clamp(c.dist * Math.exp(h.zoom), 6, 460) };
  }

  // === picture ===
  /** the display is ready for a picture: how the machine keeps up */
  beat(now) { this.board?.beat(now); }
  /** the time goes on to `t` without a picture: a jump, a covered tab */
  run(t) {
    const dt = this.drawn < 0 ? 0 : Math.max(0, t - this.drawn); this.drawn = t; if (!this.board) return;
    this.hours(dt); this.board.run(dt);
  }
  /** the light follows the hour the scene asks for, the short way round the clock */
  hours(dt) { const b = this.board; let left = this.day - b.hour; left -= Math.round(left); if (Math.abs(left) > 0.002) b.daytime(b.hour + left * (1 - Math.exp(-dt * 0.9))); }
  /** the film's view at second `t` as a lens of the game's board: {x, y, z, dist, tilt, turn, fov, shift} in its units */
  view(t) {
    if (!this.board || !this.goal) return null; const v = this.handed(this.now(t), 0), k = this.scale();
    return { ...this.over(v, 1), y: this.board.high(v) * k, fov: 38, shift: 0 };
  }
  /** from the board that is on to the game's (1), or back (-1): the world's map has other degrees to a hex */
  over(v, way) {
    const a = way > 0 ? this.board.map : this.map, b = way > 0 ? this.map : this.board.map, k = way > 0 ? this.scale() : 1 / this.scale(); if (a === b) return v;
    const lon = a.lon0 + (v.x / SQ3 + 0.5) * a.lonStep, lat = a.latTop - (v.z / 1.5 + 0.5) * a.latStep;
    return { ...v, x: SQ3 * ((lon - b.lon0) / b.lonStep - 0.5), z: 1.5 * ((b.latTop - lat) / b.latStep - 0.5), dist: v.dist * k };
  }
  scale() { const a = this.board.map, b = this.map; return Math.sqrt(a.lonStep * a.latStep / b.lonStep / b.latStep); }
  /** one picture through a lens of the game's board (film.js, fly()) */
  through(t, lens) {
    const b = this.board; if (!b || !this.goal) return; const dt = this.drawn < 0 ? 0 : Math.min(0.5, Math.max(0, t - this.drawn)); this.drawn = t; this.at = performance.now();
    this.hours(dt); this.c = this.over(lens, -1); if (lens.y !== undefined) this.c.y = lens.y / this.scale(); b.draw(dt, this.c); this.drawSigns([...this.past, ...this.live], t);
  }
  /** the board's canvas with its picture on it: to be copied at once, the graphics context keeps none */
  shot() { if (!this.board || !this.c) return null; this.board.draw(0, this.c); return this.ground; }
  /** what the larger picture needs is made before it is seen */
  async warm() { await this.board?.warm(); }
  draw(t, force = false) {
    const b = this.board; if (!b || !this.goal || (!force && (this.covered || (t === this.drawn && !this.hand?.fresh)))) return;
    const now = performance.now(); if (!force && this.drawn >= 0 && now - this.at < b.gap) return; this.at = now;
    if (this.drawn >= 0 && t - this.drawn > 0.5) this.run(t); const dt = this.drawn < 0 ? 0 : Math.max(0, t - this.drawn); this.drawn = t;
    this.hours(dt);
    this.c = this.handed(this.now(t), dt); b.draw(dt, this.c); this.drawSigns([...this.past, ...this.live], t);
    if (this.calm) this.el.style.opacity = String(clamp((t - this.goalT) / 0.7, 0.05, 1));
  }
  /** how present a sign is: it comes, it goes with its scene, and it steps back when the camera leaves it far below */
  fade(e, t) { return (e.gone !== undefined ? clamp(1 - (t - e.gone) / 1.3) : 1) * clamp((t - e.t) / 0.5) * clamp((e.far * 4.5 / this.c.dist - 1) * 2); }

  // === signs ===
  /** a sign that leaves the picture fades at its rim; it never slides along it */
  inside(l, r, t, b) { return clamp(Math.min(l, this.W - r, t, this.H - b) / 26 + 1); }
  /** a sign keeps its place beside its land: where it stands now, and how present it is, follow what is wanted of it softly. `to`: the offset from
   *  the land, or null when there is no room. A new place is taken only when the old one has been in the way for a while */
  settle(id, ok, find, at) {
    const now = this.signAt, m = this.marks.get(id) || this.marks.set(id, { pick: null, x: 0, y: 0, a: 0, since: now, seen: -1e9 }).get(id), fresh = now - m.seen > 400; m.seen = now;
    if (fresh) m.pick = null;
    if (m.pick !== null && ok(m.pick)) m.since = now;
    else if (m.pick === null || now - m.since > 450) { const p = find(); if (p !== null || m.pick === null || now - m.since > 900) { if (m.pick === null && p !== null) Object.assign(m, { x: at(p)[0], y: at(p)[1] }); m.pick = p; m.since = now; } }
    const k = this.calm || fresh ? 1 : 1 - Math.exp(-this.signDt / 260), show = m.pick !== null;
    if (show) { const [x, y] = at(m.pick); m.x += (x - m.x) * k; m.y += (y - m.y) * k; }
    m.a += ((show ? 1 : 0) - m.a) * (this.calm ? 1 : 1 - Math.exp(-this.signDt / 180)); return m;
  }
  drawSigns(all, t) {
    const beat = performance.now(); this.signDt = Math.min(120, beat - (this.signAt ?? beat - 16)); this.signAt = beat;
    const g = this.s, b = this.board; g.setTransform(this.sr, 0, 0, this.sr, 0, 0); g.clearRect(0, 0, this.W, this.H); g.lineJoin = 'round'; if ('textRendering' in g) g.textRendering = 'geometricPrecision';      // between two pixels, too: no trembling while the camera flies
    const taken = [], k = this.H < 300 ? 0.66 : this.small ? 0.8 : 1, free = (q) => !taken.some(o => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1]);
    const text = (words, x, y, size, ink, align, a, spaced = 0) => {
      g.font = `${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = spaced + 'px';
      g.globalAlpha = a; g.shadowColor = '#000c'; g.shadowBlur = 7; g.strokeStyle = '#140b05cc'; g.lineWidth = size * 0.2; g.strokeText(words, x, y); g.shadowBlur = 0; g.fillStyle = ink; g.fillText(words, x, y);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
    };
    const title = this.text.scenes[this.i].title.length * (this.H < 300 ? 10 : this.small ? 11 : 16); taken.push(this.H < 300 ? [0, 0, title + 16, 34] : [0, this.foot - (this.small ? 84 : 100), title + 36, this.foot]);      // the scene's title
    taken.push([0, this.foot - 2, this.W, this.H], [this.W - (this.H < 300 ? 86 : 70), 0, this.W, this.H < 300 ? 44 : 70]);      // the subtitles, the buttons in the corner
    const order = { battle: 0, siege: 1, camp: 2, city: 3, dot: 4 };
    const places = all.filter(e => e.what === 'place').map(e => ({ e, a: this.fade(e, t), hot: e.kind === 'battle' || e.kind === 'siege' })).map(o => ({ ...o, p: b.project(o.e.at, 0.1), q: b.project(o.e.at, (o.hot ? 2.3 : 1.1) * b.S) })).filter(o => o.a > 0 && o.p[2]);
    for (const { p } of places) taken.push([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5]);
    for (const { e, a, hot, p, q } of places.sort((m, n) => order[m.e.kind] - order[n.e.kind])) {
      if (p[0] < -20 || p[0] > this.W + 20 || p[1] < -20 || p[1] > this.H + 20) continue;
      const words = this.text.names[e.name] || e.name, size = hot ? Math.max(18, 21 * k) : Math.max(16, 17 * k); g.font = `${size}px ${FONT}`;
      const icon = hot ? size * 1.15 : 0, w = g.measureText(words).width + icon, h = size * 1.2, gap = 8 * k;
      // over its place on a thin staff, so that the troops stay in sight; where that is taken, beside it
      const spots = { o: [q[0] - w / 2, q[1] - h], O: [q[0] - w / 2, q[1] - 2.2 * h], r: [p[0] + gap, p[1] - h / 2], l: [p[0] - gap - w, p[1] - h / 2], u: [p[0] - w / 2, p[1] + gap], U: [p[0] - w / 2, p[1] + gap + 1.2 * h] };
      const ok = (s) => { const [x, y] = spots[s]; return free([x - 2, y, x + w + 2, y + h]); };
      const m = this.settle(e.name + e.at.x, ok, () => ['o', 'r', 'l', 'u', 'O', 'U'].find(ok) || null, (s) => [spots[s][0] - p[0], spots[s][1] - p[1]]), pick = m.pick, x = p[0] + m.x, y = p[1] + m.y;
      if (pick) taken.push([spots[pick][0] - 2, spots[pick][1], spots[pick][0] + w + 2, spots[pick][1] + h]);
      const shown = a * m.a * this.inside(x, x + w, y, y + h); if (shown < 0.01) continue;
      g.globalAlpha = a * 0.8 * m.a; g.strokeStyle = '#fff1cc'; g.lineWidth = 1.2; if (pick === 'o' || pick === 'O') { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0], Math.min(p[1], y + h)); g.stroke(); }
      g.globalAlpha = a; g.fillStyle = '#fff1cc'; g.strokeStyle = '#1b1008'; g.lineWidth = 1.8; g.beginPath(); if (e.kind === 'camp') g.rect(p[0] - 3.5 * k, p[1] - 3.5 * k, 7 * k, 7 * k); else g.arc(p[0], p[1], (e.kind === 'dot' ? 2.8 : 3.8) * k, 0, 7); g.fill(); g.stroke();
      if (hot) {
        const r = size * 0.36, cx = x + r, cy = y + h / 2; g.lineCap = 'round';
        for (const [ink, wide] of [['#140b05', 5 * k], ['#ffdf9c', 2 * k]]) { g.strokeStyle = ink; g.lineWidth = wide; g.beginPath(); if (e.kind === 'battle') for (const m of [1, -1]) { g.moveTo(cx - r * m, cy + r); g.lineTo(cx + r * m, cy - r); } else g.arc(cx, cy, r * 0.9, 0, 7); g.stroke(); }
      }
      text(words, x + icon, y + h / 2, size, hot ? '#ffe2a0' : '#fff3d6', 'left', shown);
    }
    for (const e of all) if (e.what === 'name') {
      const a = this.fade(e, t), [x, y, seen] = b.project(e.at, 0.6); if (a <= 0 || !seen) continue;
      const words = this.text.names[e.name] || e.name, loud = this.text.loud.has(e.name), size = Math.max(15, (loud ? 19 : 18) * e.size * (this.small ? 0.8 : 1));
      g.font = `${size}px ${FONT}`; const w = g.measureText(words).width + (loud ? words.length * size * 0.2 : 0);
      if (x < -w || x > this.W + w || y < -size || y > this.H + size) continue;                // its land is out of sight
      const box = (dy) => [x - w / 2, y + (dy - 0.6) * size, x + w / 2, y + (dy + 0.6) * size], ok = (dy) => free(box(dy));
      const m = this.settle('name ' + e.name + e.at.x, ok, () => [0, 1.2, -1.2, 2.3, -2.3].find(ok) ?? null, (dy) => [0, dy * size]);
      if (m.pick !== null) taken.push(box(m.pick));
      const shown = a * m.a * this.inside(x - w / 2, x + w / 2, y + m.y - size * 0.6, y + m.y + size * 0.6); if (shown < 0.01) continue;
      text(words, x, y + m.y, size, loud ? '#fff0c9' : '#ffeec6', 'center', shown * 0.95, loud ? size * 0.2 : 0.4);
    }
    g.globalAlpha = 1;
  }
}
