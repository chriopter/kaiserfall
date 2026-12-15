// The scenes of the audition page and of the renders, shared by the browser (test.js) and Node (render.mjs):
// what happens (lists of the game's action events) and what is rendered under which name.
//
//   SEQ[name] = {about, acts() -> actions, gained?}     makeHost(get) -> the director's host for a test
//   demo(name) / playDemo(): 'Gefecht', 'Blitz', 'Atomschlag' as the picture would send them (the one-click demos)
//   buildRenders({Engine, Director, Music, Ambience, RECIPES}) -> {name: build(engine, track)}
//   setup(ctx, name, kit) -> {e: the engine, end: when the last sound ends}
//
// === scenes === renders ===
import { Score, WORKS } from './score.js?v=23';
import { spatial, ambienceMix, clamp } from './core.js?v=23';

export const VOL = { master: 0.65, sfx: 0.7, ui: 0.45, amb: 0.5, music: 0.3 };
// where each sound should land at these levels: the loudest 400 ms, K-weighted (LUFS). The ambience bed is the floor
// (-36), a single rifle sits 6 above it, the biggest explosion 16; interface knocks stay under the bed's level + 2.
export const TARGETS = { shot: -29, volley: -25.5, cannon: -22.5, tankshot: -23, shell: -38, impact: -29, explosion: -21.5, 'explosion@0.1': -26, 'explosion@1': -18.5,
  arrows: -28, javelin: -29, melee: -28, catapult: -26, stone: -26, ram: -23.5, hooves: -30, elephant: -30, mortar: -24, broadside: -21, naval: -22.5, torpedo: -30, strafe: -27, splash: -30, oars: -33, engine: -33, landing: -30, embark: -32, sink: -24, surface: -30, propeller: -28,
  rumble: -31, distant: -33, rout: -31, march: -30, flag: -26, collapse: -22, parachute: -38, place: -33, bomber: -30, bombs: -32,
  nuke_launch: -27, nuke_flash: -33, nuke_blast: -16, click: -40, die: -39, dice: -37, 'dice-win': -36, 'dice-loss': -36, card: -41, trade: -34,
  turn: -31, phase: -41, continent: -27, victory: -26, defeat: -27, newgame: -29, gull: -40, thunder: -33 };
export const SR = 44100;

// === scenes ===
// seat 0 is the human; territory 0 the attacker's (left of the chosen place), 1 the defender's (right of it)
const rounds = (n, { p = 0, foe = 1, from = 0, to = 1, lossA = n, lossD = n, conquered = true } = {}) => Array.from({ length: n }, (_, i) => ({
  t: 'attack', p, foe, from, to, a: [6, 4, 2], d: [5, 3], lossA: Math.round(lossA * (i + 1) / n) - Math.round(lossA * i / n), lossD: Math.round(lossD * (i + 1) / n) - Math.round(lossD * i / n),
  conquered: conquered && i === n - 1, moved: conquered && i === n - 1 ? 4 : 0 }));
export const SEQ = {
  'ein Wurf, gewonnen': { about: 'drei Würfel gegen zwei, der Verteidiger verliert zwei', acts: () => rounds(1, { lossA: 0, lossD: 2, conquered: false }) },
  'ein Wurf, verloren': { about: 'der Angreifer verliert zwei', acts: () => rounds(1, { lossA: 2, lossD: 0, conquered: false }) },
  'ein Wurf, erobert': { about: 'der letzte Verteidiger fällt: Einschlag, Flucht, Einmarsch, Fahne', acts: () => rounds(1, { lossA: 0, lossD: 1 }) },
  'Blitz klein': { about: '4 Runden, 2 und 4 Verluste, erobert', acts: () => rounds(4, { lossA: 2, lossD: 4 }) },
  'Blitz groß': { about: '12 Runden, 9 und 11 Verluste, erobert', acts: () => rounds(12, { lossA: 9, lossD: 11 }) },
  'Blitz abgeschlagen': { about: '6 Runden, 8 eigene Verluste, nicht erobert', acts: () => rounds(6, { lossA: 8, lossD: 3, conquered: false }) },
  'du wirst angegriffen': { about: 'ein Rechner nimmt dir ein Gebiet (5 Runden)', acts: () => rounds(5, { p: 2, foe: 0, lossA: 3, lossD: 5 }) },
  'Zug eines Rechners': { about: 'Verstärkung, 7 kurze Gefechte anderer, ein Marsch', acts: () => [{ t: 'place', p: 2, terr: 0, n: 3 },
    ...[0, 1, 2, 3, 4, 5, 6].flatMap(k => rounds(3, { p: 2, foe: 3, from: 0, to: 10 + k, lossA: 1, lossD: 3 })), { t: 'fortify', p: 2, from: 0, to: 1, n: 3 }] },
  'Kontinent genommen': { about: 'ein Blitz, die Fahne, dann der Ruf für den Kontinent', acts: () => rounds(5, { lossA: 2, lossD: 5 }), gained: 1 },
  'ein Reich fällt': { about: 'Eroberung und der Sturz eines Spielers', acts: () => [...rounds(3, { lossA: 1, lossD: 3 }), { t: 'eliminated', p: 1, by: 0 }] },
  'Verstärkung, Karte, Tausch, dein Zug': { about: 'die kleinen Dinge einer Runde', acts: () => [{ t: 'turn', p: 0 }, { t: 'trade', p: 0 }, { t: 'place', p: 0, terr: 0, n: 5 }, { t: 'card', p: 0 }] },
  'Sieg': { about: 'das Ende, gewonnen', acts: () => [...rounds(3, { lossA: 1, lossD: 3 }), { t: 'over', winner: 0 }] },
  'Niederlage': { about: 'das Ende, verloren', acts: () => [{ t: 'over', winner: 2 }] },
};

/** what the picture sends while a battle is shown ('bollwerk:fx'), as a timeline, with the game's actions beside it:
 *  {about, acts, events: [{at s, t, side 0 the attacker | 1 the defender, size}], armies}. The one-click demos. */
export function demo(name) {
  const ev = [], add = (at, t, side, size) => ev.push({ at, t, side, size });
  if (name === 'Gefecht') {
    add(0, 'march', 0, 0.4); add(0.55, 'volley', 0, 0.5); add(0.8, 'volley', 1, 0.35); add(1.0, 'cannon', 0, 0.6); add(1.45, 'impact', 1, 0.6); add(1.5, 'explosion', 1, 0.35);
    add(1.7, 'volley', 0, 0.5); add(1.95, 'shot', 1, 0.3); add(2.3, 'rout', 1, 0.6); add(2.45, 'march', 1, 0.7); add(3.0, 'flag', 1, 0.8);
    return { about: 'ein Angriff mit 8 Armeen: Anmarsch, Salven, ein Geschütz, Einschlag, Flucht, Fahne (4 s)', acts: rounds(1, { lossA: 0, lossD: 1 }), events: ev, armies: 8 };
  }
  if (name === 'Blitz') {
    add(0, 'march', 0, 0.6);
    for (let i = 0; i < 10; i++) {
      const t = 0.5 + i * 0.55 + (i * 37 % 11) / 110, grow = i / 9;
      add(t, 'volley', 0, 0.5 + 0.4 * grow); add(t + 0.17 + (i % 3) * 0.05, i % 4 === 3 ? 'shot' : 'volley', 1, 0.35 + 0.2 * grow);
      if (i % 2 === 1) { add(t + 0.08, i % 4 === 1 ? 'cannon' : 'tankshot', 0, 0.8); add(t + 0.55, 'explosion', 1, 0.4 + 0.3 * grow); add(t + 0.58, 'impact', 1, 0.7); }
      else if (i > 2) add(t + 0.3, 'impact', i % 4 ? 1 : 0, 0.4);
    }
    add(6.2, 'explosion', 1, 0.95); add(6.4, 'rout', 1, 0.8); add(6.5, 'march', 1, 0.8); add(7.1, 'flag', 1, 0.9);
    return { about: 'ein Blitz mit 40 Armeen über zehn Würfe: Salve um Salve, Geschütze und Panzer, Einschläge, am Ende der große Schlag, Flucht, Fahne (8 s)',
      acts: rounds(10, { lossA: 7, lossD: 12 }), events: ev, armies: 40 };
  }
  add(0, 'bomber', 0, 0.8); add(1.2, 'nuke_launch', 0, 1); add(4.2, 'nuke_flash', 1, 1); add(5.3, 'nuke_blast', 1, 1);
  return { about: 'ab etwa 100 Armeen: Bomber, der Start in der Ferne, der Blitz und die Stille, dann der Schlag mit seinem langen Rollen (17 s)', acts: [], events: ev, armies: 120 };
}
export const DEMOS = ['Gefecht', 'Blitz', 'Atomschlag'];
/** play a demo through a director: wait(seconds, fn(when)) schedules (timers live, audio time offline) */
export function playDemo(dir, host, name, wait) {
  const d = demo(name);
  dir.fxAll = true; host.setArmies(d.armies);
  wait(0, () => { if (d.acts.length) dir.handle(d.acts); });
  for (const e of d.events) wait(e.at, (when) => dir.fx({ t: e.t, x: e.side, z: 0, size: e.size }, when));
  return d.events[d.events.length - 1].at;
}

export function makeHost(get) {
  let gained = 0, armies = 8;
  const side = (g, tid) => spatial({ sx: clamp(g.pan + (tid === 0 ? -0.18 : tid === undefined ? 0 : 0.18), g.off ? 1.4 : 0, g.off ? 1.6 : 1), sy: 0.5, w: 1, h: 1, zoomOut: g.zoom, off: !!g.off });
  return {
    reduced: false, human: () => 0, fxLevel: () => 0, bump: (o) => get().bump && get().bump(o), armies: () => armies, setArmies: (n) => { armies = n; },
    gained: () => { const n = gained; gained = 0; return n; }, give: (n) => { gained = n; },
    locate: (tid) => side(get(), tid), locateXZ: (x) => side(get(), x === 0 || x === 1 ? x : undefined),
  };
}

// === renders ===
export function buildRenders({ Engine, Director, Music, Ambience, RECIPES }) {
const RENDERS = {};
for (const [name, R] of Object.entries(RECIPES)) {
  const o = R.bus ? {} : { space: spatial({ sx: 0.4, sy: 0.5, w: 1, h: 1, zoomOut: 0.3 }) };
  RENDERS['s/' + name] = (e, tr) => tr(e.play(name, { size: 0.5, ...o }, 0.02));
}
RENDERS['s/shot#2'] = (e, tr) => { e.r(); e.r(); e.r(); tr(e.play('shot', { size: 0.5 }, 0.02)); };
RENDERS['s/volley#2'] = (e, tr) => { for (let i = 0; i < 7; i++) e.r(); tr(e.play('volley', { size: 0.9 }, 0.02)); };
for (const take of ['B', 'C']) {
  RENDERS['take/dice-' + take] = (e, tr) => tr(e.play('dice', { rounds: 1, result: 'win', take }, 0.02));
  RENDERS['take/volley-' + take] = (e, tr) => tr(e.play('volley', { size: 0.5, take, space: spatial({ sx: 0.4, sy: 0.5, w: 1, h: 1, zoomOut: 0.3 }) }, 0.02));
  RENDERS['take/place-' + take] = (e, tr) => tr(e.play('place', { size: 0.5, take, space: spatial({ sx: 0.4, sy: 0.5, w: 1, h: 1, zoomOut: 0.3 }) }, 0.02));
}
for (const s of [0.1, 1]) RENDERS['s/explosion@' + s] = (e, tr) => tr(e.play('explosion', { size: s }, 0.02));
RENDERS['s/dice-win'] = (e, tr) => tr(e.play('dice', { rounds: 1, result: 'win' }, 0.02));
RENDERS['s/dice-loss'] = (e, tr) => tr(e.play('dice', { rounds: 6, result: 'loss' }, 0.02));
for (const n of ['volley', 'explosion', 'cannon']) RENDERS['far/' + n] = (e, tr) => tr(e.play(n, { size: 0.6, space: spatial({ sx: -0.6, sy: 0.5, w: 1, h: 1, zoomOut: 0.9 }) }, 0.02));
const fixed = { pan: 0.5, zoom: 0.3, off: false };
for (const name of Object.keys(SEQ)) RENDERS['seq/' + name] = (e, tr) => {
  const h = makeHost(() => fixed), d = new Director(e, h, { seed: 3, offline: true });
  d.t0 = 0.05; h.give(SEQ[name].gained || 0);
  const play = e.play.bind(e);
  e.play = (...a) => { const end = play(...a); tr(end); return end; };
  d.handle(SEQ[name].acts());
};
RENDERS['seq/stress'] = (e, tr) => {
  const h = makeHost(() => fixed), d = new Director(e, h, { seed: 9, offline: true });
  const play = e.play.bind(e);
  e.play = (...a) => { const end = play(...a); tr(end); return end; };
  for (let i = 0; i < 4; i++) { d.t0 = 0.05 + i * 0.35; d.handle(SEQ['Blitz groß'].acts()); d.handle(SEQ['Zug eines Rechners'].acts()); }
  for (let i = 0; i < 40; i++) e.play('explosion', { size: 1 }, 0.5 + i * 0.07);
};
for (const name of DEMOS) RENDERS['demo/' + name] = (e, tr) => {
  const h = makeHost(() => fixed), d = new Director(e, h, { seed: 3, offline: true });
  const play = e.play.bind(e);
  e.play = (...a) => { const end = play(...a); tr(end); return end; };
  playDemo(d, h, name, (sec, fn) => { d.t0 = 0.05 + sec; fn(0.05 + sec); });
};
// music/<map>/<movement>: its first bars in calm; music/<map>/fight: the tension rising and falling; more by name (render.mjs)
const musicRender = (map, from, bars, tension) => (e, tr) => { const m = new Music(e, { seed: 4, map, sync: true }); m.start(0); tr(m.schedule(bars, tension, 0.05, from) + 2.5); return m; };
for (const id of Object.keys(WORKS)) {
  const S = new Score(id, 4);
  S.movements.forEach((M, i) => { RENDERS[`music/${id}/${i + 1}`] = musicRender(id, S.sections[M.first + 2].from, 6, () => 0); });
  RENDERS[`music/${id}/fight`] = musicRender(id, S.sections[2].from, 8, (b) => [0, 0.2, 0.5, 0.9, 1, 1, 0.6, 0.25][b]);
}
const ambRender = (mix, extra) => (e, tr) => { const a = new Ambience(e); a.start(0); a.set(ambienceMix(mix), 0, 0.01); if (extra) extra(e); tr(10); };
RENDERS['amb/sea'] = ambRender({ sea: 1, zoomOut: 0.1, night: 0 });
RENDERS['amb/wind'] = ambRender({ sea: 0.2, zoomOut: 1, night: 0 });
RENDERS['amb/night-land'] = ambRender({ sea: 0, zoomOut: 0.1, night: 1 });
RENDERS['amb/details'] = ambRender({ sea: 0.7, zoomOut: 0.3, night: 0 }, (e) => { e.play('gull', { gain: 0.8 }, 1); e.play('thunder', { gain: 0.8 }, 4); });
RENDERS['mix/all'] = (e, tr) => {
  musicRender('welt', 0, 5, (b) => [0.3, 0.8, 1, 1, 0.6][b])(e, tr);
  ambRender({ sea: 0.6, zoomOut: 0.4, night: 0 })(e, tr);
  const h = makeHost(() => fixed), d = new Director(e, h, { seed: 5, offline: true });
  d.t0 = 5; d.handle(SEQ['Blitz groß'].acts()); d.t0 = 11; d.handle(SEQ['Sieg'].acts());
  tr(18);
};
  return RENDERS;
}

export function setup(ctx, name, kit, renders = buildRenders(kit)) {
  const e = new kit.Engine(ctx, { seed: 5, sync: true });
  for (const k of Object.keys(VOL)) (k === 'master' ? e.master : e.bus[k].vol).gain.value = VOL[k];
  let end = 0;
  renders[name](e, (t) => { if (t > end) end = t; });
  return { e, end };
}
