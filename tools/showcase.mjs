// showcase.mjs -- the rooms where computer players fight for everyone to watch: ROOMS (five) rooms of kind 'bots' that
// always run, played here with the browser's own core (web/static/engine.js + core.wasm) and posted to the server's
// arena ingest at a pace a person can follow.
//
//   slot 0..4 ─▶ Game (one engine, one game)                       the server (internal port, X-Arena-Key)
//     begin()   op 'new' ─▶ the first snap, the state            ─▶ POST /api/arena/rooms            the room
//     turn()    op 'do' [{k: 'bot'}] ─▶ the wire command          ─▶ POST /api/arena/rooms/<id>/log   {base, entries,
//               (numbered, with the hash after it), its events,        snapshot?, hash?}: the command first, then its
//               a snap at the turn's end, every SNAP_TURNS turns       events in pieces every TICK ms (RATE actions a
//               the core's saved state                                 second; a long turn in at most TURN seconds), the
//                                                                      snap last
//     the end   'over' ─▶ the room is finished; HOLD seconds later a new game takes the slot (the old room stays as
//               a replay until the server prunes it)
//
//   An observer's game page (the 3D board) shows a computer turn as one step when its command arrives, so a turn never
//   takes longer than TURN seconds: the board keeps moving. The recording's page follows the events piece by piece.
//
//   The log is what a browser hosting the game would have written (game-core.js: entriesOf, snapshot): `cmd` entries
//   {k, a, s, n, h} and the core's events, plus the recorder's `snap` events. An observer's page builds the game from
//   the latest snapshot {v, n, core, config} and the commands after it, and checks every command's hash
//   (tests/showcase_check.mjs does exactly that with game-core.js).
//
//   slots: every game is drawn anew by chance: the map, its start position or a deal, the players, sides, bonuses (plan())
//   A room belongs to the core's build: when web/static/core/status.json names another build, the rooms are ended
//   (an 'over' without a winner) and the process exits; its container starts it again with the new core.
//   SIGTERM: the same end, so no room is left standing as "running".
//
//   node tools/showcase.mjs      environment: SHOWCASE_SERVER (http://web:8789), ARENA_KEY, SHOWCASE_STATIC
//   (web/static), SHOWCASE_ROOMS (5), SHOWCASE_RATE (4 actions/s), SHOWCASE_TICK_MS (1000), SHOWCASE_TURN_S (3),
//   SHOWCASE_HOLD_S (20)
//
// === config === the game === the server === the slots === main ===
import { readFile } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

// === config ===
const HERE = path.dirname(fileURLToPath(import.meta.url));
const STATIC = path.resolve(process.env.SHOWCASE_STATIC || path.join(HERE, '..', 'web', 'static'));
const SERVER = (process.env.SHOWCASE_SERVER || 'http://web:8789').replace(/\/+$/, '');
const ROOMS = Math.max(1, Math.min(8, Number(process.env.SHOWCASE_ROOMS) || 5));
const RATE = Math.max(0.5, Number(process.env.SHOWCASE_RATE) || 4);          // actions a second, per room
const TICK = Math.max(50, Number(process.env.SHOWCASE_TICK_MS) || 1000);       // one post per room and tick (an observer reads once per post)
const TURN = Math.max(TICK, (Number(process.env.SHOWCASE_TURN_S) || 3) * 1000);  // a turn's events are told within this time
const HOLD = Math.max(0, Number(process.env.SHOWCASE_HOLD_S ?? 20));           // a finished room shows its winner this long
const SNAP_TURNS = 4;                          // as game-core.js: the saved state every few turns
const MAX_TURNS = 600;                         // a game that does not end is ended without a winner
/** every map the site offers, read anew for every game: a new scenario is played as soon as it is live -> [{id, sides}] */
async function offered() { return JSON.parse((await readFile(path.join(STATIC, 'maps', 'list.js'), 'utf8')).match(/LIST = (\[[\s\S]*\]);/)[1].replace(/,(\s*\])$/, '$1')).map(m => ({ id: m.id, sides: m.sides })); }
const PLAYER_COLORS = ['#e04848', '#3d8bf0', '#3fbf6f', '#e6b322', '#b266e0', '#e07a2e'];
const SIDES = [['#e04848', '#e07a2e', '#d9539a'], ['#3d8bf0', '#39b7b0', '#8a6cf0']];
const NAMES = ['Graf Eisen', 'Baronin Flut', 'General Dorn', 'Fürstin Asche', 'Hauptmann Kiesel', 'Herzogin Rauch'];
const PHASES = ['reinforce', 'attack', 'fortify', 'over'];
const ACTIONS = new Set(['place', 'attack', 'fortify', 'trade']);   // what an observer sees happen; the rest takes no time
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
/** a wait that a stop cuts short */
const nap = async (ms) => { for (const end = Date.now() + ms; Date.now() < end && !stopping;) await sleep(Math.min(250, end - Date.now())); };
const file = (rel) => pathToFileURL(path.join(STATIC, rel)).href;
const { BOTS, bot, GROWTH, SLOTS, SPOILS } = await import(file('site/bots.js')), { CHOICES } = await import(file('site/bonus.js'));

/** the core bundle's stamp: {build, rules} (core/wasm/status.py writes it) */
export async function stamp() { return JSON.parse(await readFile(path.join(STATIC, 'core', 'status.json'), 'utf8')); }

/** the core's map text from a map's data (as game-core.js rulesText) */
function rulesText(d) {
  if (typeof d.rules === 'string') return d.rules;
  const one = (v) => String(v).replace(/\s+/g, ' ').trim();
  return [...d.continents.map((c, i) => `C ${i} ${d.bonus[i]} ${one(c.name ?? c)}`), ...d.terr.map((t, i) => `T ${i} ${t.cont} ${one(t.name)}`),
    ...d.adj.map(([a, b]) => `A ${a} ${b}`), ...(d.sides || []).map((x, i) => `S ${i} ${one(x.name)}`),
    ...(d.start || []).map(([t, side, n]) => `H ${t} ${side} ${n}`)].join('\n') + '\n';
}

// === the game ===
// engines are kept per map and used again: one core, its map and its nets loaded once
const idle = new Map();                        // map id -> [engine]
async function engineFor(map, build) {
  const free = idle.get(map);
  if (free && free.length) return free.pop();
  const [{ createEngine }, MAPS] = await Promise.all([import(file('engine.js')), import(file('maps/index.js'))]);
  const data = await MAPS.loadMap(map);
  if (!data) throw new Error('no such map: ' + map);
  const engine = createEngine();
  const boot = await engine.boot({ op: 'init', rules: rulesText(data), nets: SLOTS, b: build });
  return { engine, map, data, info: boot.info, rules: boot.rules, nets: boot.nets };
}

/** 'zufall' on the list is each time another world: the server draws and keeps it (server/worlds.py), here it is only played on.
 *  An older server draws none: then the one that stands for them all */
async function drawn(map) {
  if (map !== 'zufall') return map;
  try {
    const id = (await post('/api/arena/worlds', {})).map, r = await fetch(`${SERVER}/maps/${id}.js`, { signal: AbortSignal.timeout(15000) });
    (await import(file('maps/index.js'))).giveMap(JSON.parse((await r.text()).match(/export const MAP = (\{.*\});/s)[1]));
    return id;
  } catch (e) { console.log('no new world:', e.message); return map; }
}

/** One game of computer players, and its room's log entries as a hosting browser writes them.
 *  plan: {map, mode: 'random' | 'scenario', players (random), opponents: ['builtin' | 'A' | 'B', …], seed} */
export class Game {
  static async make(plan, build) {
    const g = new Game();
    g.core = await engineFor(plan.map, build);
    const { data, info, nets, rules } = g.core;
    const scenario = plan.mode === 'scenario';
    const sides = info.sides.map((name, i) => ({ name, color: data.sides?.[i]?.color || null, neutral: data.sides?.[i]?.neutral === true }));
    if (scenario && !sides.length) throw new Error(plan.map + ' has no start position');
    const count = scenario ? sides.length : Math.max(2, Math.min(6, plan.players));
    const seats = [];
    for (let i = 0, k = 0; i < count; i++) {
      const seat = { kind: 'builtin', name: scenario ? sides[i].name : '', color: (scenario && sides[i].color) || PLAYER_COLORS[i % PLAYER_COLORS.length] };
      if (scenario && sides[i].neutral) seat.kind = 'neutral';
      else { const o = (plan.opponents || ['builtin'])[k % (plan.opponents || ['builtin']).length]; const net = bot(o)?.net || o; if (nets.includes(net)) { seat.kind = 'net'; seat.net = net; } if (bot(o)) seat.bot = bot(o).id; if (!scenario) seat.name = bot(o)?.name || NAMES[k % NAMES.length]; k++; }
      seats.push(seat);
    }
    // what a room keeps of a game (game-core.js makeConfig): an observer's page reads it from the snapshot
    g.config = { kind: 'bots', map: plan.map, mode: plan.mode, rules, build, growth: plan.growth ?? GROWTH, cards: plan.cards || 0, spoils: SPOILS, seed: plan.seed, name: data.title || plan.map, seats, start: 'normal', ...(plan.teams ? { teams: plan.teams } : {}) };
    // a side's colours belong together: reds against blues
    if (plan.teams) { const of = [0, 0]; seats.forEach((s, i) => { s.color = SIDES[plan.teams[i]][of[plan.teams[i]]++]; }); }
    const kinds = seats.map(s => (s.kind === 'neutral' ? -2 : s.kind === 'net' ? nets.indexOf(s.net) + 1 : 0));
    const reply = g.core.engine.handle({ op: 'new', seed: plan.seed, seats: kinds, growth: g.config.growth, cards: g.config.cards, spoils: SPOILS, teams: plan.teams, scenario, view: -1 });
    if (reply.error) throw new Error(reply.error);
    g.total = reply.total;
    // players beyond the seats are the deal's garrisons (game-core.js makeState: "Unabhängige")
    g.neutral = Array.from({ length: g.total }, (_, i) => (i < seats.length ? seats[i].kind === 'neutral' : true));
    g.o = new Array(info.n).fill(-1); g.a = new Array(info.n).fill(0);
    g.n = 0; g.turns = 0; g.winner = null; g.hash = reply.h; g.t0 = Date.now(); g.snapTurn = 0; g.aborted = false;
    g.absorb(reply);
    g.first = [g.snap(), ...reply.ev.map(event)];
    return g;
  }
  /** the server's seats: kind and version name the player for the ratings ('builtin', 'net@a') */
  get seats() {
    const s = this.config.seats.map(x => ({ kind: x.kind, version: x.net ? x.net.toLowerCase() : '', name: x.name, color: x.color }));
    for (let i = s.length; i < this.total; i++) s.push({ kind: 'neutral', version: '', name: 'Unabhängige', color: '#8d8a80' });
    return s;
  }
  absorb(reply) {
    const st = reply.st;
    for (let i = 0; i < st.t.length; i += 4) { this.o[st.t[i]] = st.t[i + 1]; this.a[st.t[i]] = st.t[i + 2]; }
    this.hd = st.hd; this.st = st.seats; this.hash = reply.h;
    this.winner = st.hd[2] < 0 ? null : st.hd[2];
    this.turns = st.hd[3];
  }
  /** the recorder's event (site/recorder.js): the whole board, so the replay can seek and the tiles know who owns what */
  snap() {
    const owns = new Array(this.total).fill(0);
    for (const o of this.o) if (o >= 0) owns[o]++;
    const e = { k: 'snap', at: Date.now() - this.t0, o: this.o.slice(), a: this.a.slice(), cur: this.hd[1], phase: this.winner !== null ? 'over' : PHASES[this.hd[0]] || 'reinforce',
      turn: this.winner === null ? this.turns + 1 : Math.max(1, this.turns),
      alive: owns.map((n, p) => (this.neutral[p] ? (n > 0 ? 1 : 0) : this.st[4 * p] === 1 ? 1 : 0)), c: owns.map((_, p) => this.st[4 * p + 1]) };
    if (this.winner !== null) e.winner = this.winner;
    return { kind: 'event', seat: null, data: e };
  }
  /** the core's state as a joining client loads it (game-core.js snapshot): {hash, blob} */
  save() {
    const saved = this.core.engine.handle({ op: 'save' });
    return { hash: saved.h, blob: JSON.stringify({ v: 1, n: this.n, core: Buffer.from(saved.blob).toString('base64'), config: this.config }) };
  }
  /** the computer player to move plays its whole turn -> {cmds, events, snapshot | null}: the entries in the room's order */
  turn() {
    const reply = this.core.engine.handle({ op: 'do', list: [{ k: 'bot' }] });
    if (reply.error || !reply.wire.length) throw new Error('the core refused a computer turn: ' + (reply.error || reply.results?.[0]?.reason || '?'));
    this.absorb(reply);
    const cmds = reply.wire.map(c => ({ kind: 'cmd', seat: c.s, data: { ...c, n: this.n++ } }));
    const events = [...reply.ev.map(event), this.snap()];
    let snapshot = null;
    if (this.winner !== null || this.turns - this.snapTurn >= SNAP_TURNS) { this.snapTurn = this.turns; snapshot = this.save(); }
    return { cmds, events, snapshot };
  }
  get over() { return this.winner !== null || this.aborted; }
  /** end without a winner (a new build, a stop, a game without end) -> the last entries */
  abort() { this.aborted = true; return [{ kind: 'event', seat: null, data: { k: 'over', at: Date.now() - this.t0, winner: -1 } }]; }
  /** the engine goes back to the pool */
  async free() {
    if (!this.core) return;
    if (/^zufall-/.test(this.core.map)) { (await import(file('maps/index.js'))).dropMap(this.core.map); this.core = null; return; }      // nobody plays on this world again
    const list = idle.get(this.core.map) || []; list.push(this.core); idle.set(this.core.map, list); this.core = null; }
}
/** a core event as a room's entry (game-core.js entriesOf) */
const event = (d) => ({ kind: 'event', seat: d.p ?? d.winner ?? null, data: d });

/** a turn's events in pieces of about `actions` things to see; what takes no time goes with the action before it */
export function pieces(events, actions) {
  const out = [];
  let cur = [], seen = 0;
  for (const e of events) {
    if (ACTIONS.has(e.data.t) && seen >= actions) { out.push(cur); cur = []; seen = 0; }
    cur.push(e);
    if (ACTIONS.has(e.data.t)) seen++;
  }
  if (cur.length) out.push(cur);
  return out;
}

// === the server ===
let stopping = false;
const KEY = (process.env.ARENA_KEY || '').trim();
class Gone extends Error {}                    // the room is no longer the server's to feed: begin a new one
async function post(pathname, body) {
  for (let attempt = 0; ; attempt++) {
    let r;
    try {
      r = await fetch(SERVER + pathname, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Arena-Key': KEY }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    } catch (e) {
      if (stopping) throw e;
      if (attempt % 20 === 0) console.log('the server is away (' + (e.cause?.code || e.name) + '): trying again');
      await nap(Math.min(15000, 1000 * (attempt + 1)));
      continue;                                // the same batch again: the server skips what it already has
    }
    let d = {};
    try { d = await r.json(); } catch { /* not JSON */ }
    if (r.ok) return d;
    if (r.status === 409 || r.status === 404 || r.status === 413) {
      // the server lost the log's tail (it was killed): the room cannot go on; it is ended where the server has it,
      // so no tile stays that nobody feeds
      if (r.status === 409 && Number.isInteger(d.end) && Number.isInteger(body.base) && d.end < body.base) {
        await fetch(SERVER + pathname, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Arena-Key': KEY },
          body: JSON.stringify({ base: d.end, entries: [{ kind: 'event', seat: null, data: { k: 'over', at: 0, winner: -1 } }] }), signal: AbortSignal.timeout(15000) }).catch(() => {});
      }
      throw new Gone(pathname + ': ' + r.status + ' ' + (d.error || ''));
    }
    if (stopping && attempt) throw new Error(pathname + ': ' + r.status);
    if (r.status === 403 || r.status === 429) { if (attempt % 20 === 0) console.log('the server refuses the arena key (' + r.status + ' ' + (d.error || '') + ')'); await nap(30000); continue; }
    if (r.status >= 500) { await nap(Math.min(15000, 1000 * (attempt + 1))); continue; }
    throw new Error(pathname + ': ' + r.status + ' ' + (d.error || ''));
  }
}

// === the slots ===
let games = 0, actions = 0;
const live = new Array(ROOMS).fill(null);      // slot -> {game, id, end}
const any = (list) => list[Math.floor(Math.random() * list.length)];

/** what the slot plays next, all by chance: the map, its history or a deal, who plays and how many, sides or everybody
 *  for himself, the bonuses and the cards' row. A map that is on show already is drawn a second time at most. */
async function plan() {
  const seed = Math.floor(Math.random() * 2 ** 32), shown = live.filter(Boolean).map(x => x.game.config.map.replace(/^zufall-.*/, 'zufall'));
  const all = await offered(); let pick = any(all); if (shown.includes(pick.id)) pick = any(all); const map = await drawn(pick.id);
  const opponents = BOTS.map(b => b.id); for (let i = opponents.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [opponents[i], opponents[j]] = [opponents[j], opponents[i]]; }
  const base = { map, opponents, seed, growth: any(Object.values(CHOICES.growth).flat()), cards: any(Object.values(CHOICES.cards).flat()) };
  if (pick.sides && Math.random() < 0.5) return { ...base, mode: 'scenario' };
  const players = 2 + Math.floor(Math.random() * 5), first = 1 + Math.floor(Math.random() * (players - 1));      // `first`: how many fight on the first side
  return { ...base, mode: 'random', players, ...(players > 2 && Math.random() < 0.4 ? { teams: Array.from({ length: players }, (_, i) => (i < first ? 0 : 1)).sort(() => Math.random() - 0.5) } : {}) };
}

async function run(slot, build) {
  while (!stopping) {
    let game = null;
    try {
      game = await Game.make(await plan(), build.build);
      const made = await post('/api/arena/rooms', { map: game.config.map, rules: game.config.rules, mode: game.config.mode, seed: String(game.config.seed), seats: game.seats, ...(game.config.teams ? { teams: game.config.teams } : {}) });
      const room = live[slot] = { game, id: made.room.id, end: 0 };
      const send = async (entries, more = {}) => { room.end = (await post('/api/arena/rooms/' + room.id + '/log', { base: room.end, entries, ...more })).end; };
      await send(game.first, { snapshot: game.save() });
      console.log('slot', slot, 'room', room.id, game.config.map, game.config.mode, game.seats.map(s => s.kind + (s.version ? '@' + s.version : '')).join(' '));
      while (!game.over && !stopping) {
        const t = game.turn(), seen = t.events.filter(e => ACTIONS.has(e.data.t)).length;
        const parts = pieces(t.events, Math.max(1, Math.round(RATE * TICK / 1000), Math.ceil(seen / Math.floor(TURN / TICK))));
        for (let i = 0; i < parts.length; i++) {
          const last = i === parts.length - 1, at = Date.now();
          await send(i ? parts[i] : [...t.cmds, ...parts[i]], last ? { ...(t.snapshot ? { snapshot: t.snapshot } : {}), ...(game.over ? { hash: game.hash } : {}) } : {});
          actions += parts[i].filter(e => ACTIONS.has(e.data.t)).length;
          if (!last || !game.over) await sleep(Math.max(0, TICK - (Date.now() - at)));
          if (stopping && !last) { await send(parts.slice(i + 1).flat(), t.snapshot ? { snapshot: t.snapshot } : {}); break; }   // a turn is never left half told
        }
        if (!game.over && game.turns >= MAX_TURNS) await send(game.abort());
      }
      if (stopping && !game.over) await send(game.abort());
      games++;
      game.free(); game = null;
      for (let i = 0; i < HOLD * 4 && !stopping; i++) await sleep(250);
    } catch (e) {
      console.log('slot', slot, e instanceof Gone ? 'a new room: ' + e.message : 'failed: ' + (e.stack || e));
      if (game) { if (e instanceof Gone) game.free(); game = null; }   // an engine that threw is not used again
      if (!stopping) await sleep(e instanceof Gone ? 1000 : 10000);
    }
    live[slot] = null;
  }
}

// === main ===
async function main() {
  const build = await stamp();
  console.log('showcase: ' + ROOMS + ' rooms, ' + RATE + ' actions/s, build ' + build.build + ' (' + build.rules + '), server ' + SERVER);
  const stop = (why) => { if (!stopping) { stopping = true; console.log('stopping: ' + why); } };
  process.on('SIGTERM', () => stop('SIGTERM')); process.on('SIGINT', () => stop('SIGINT'));
  // the build: looked at twice a minute; the status line for the System page with it
  let cpu0 = process.cpuUsage(), wall0 = Date.now();
  const watch = setInterval(async () => {
    try { const now = await stamp(); if (now.build !== build.build) stop('the core is build ' + now.build + ' now'); } catch { /* being written: the next look */ }
    const cpu = process.cpuUsage(cpu0), wall = Date.now() - wall0;
    cpu0 = process.cpuUsage(); wall0 = Date.now();
    const share = (cpu.user + cpu.system) / 1000 / Math.max(1, wall), rss = Math.round(process.memoryUsage().rss / 2 ** 20);
    post('/api/arena/status', { showcase: live.filter(Boolean).length, cpu_share: Math.round(share * 1000) / 1000,
      note: 'Schauspiele: ' + games + ' Spiele seit dem Start, ' + rss + ' MB, Stand ' + build.build }).catch(() => {});
  }, 30000);
  const runs = [];
  for (let slot = 0; slot < ROOMS; slot++) { runs.push(run(slot, build)); await sleep(TICK / ROOMS); }   // the slots' posts do not fall together
  await Promise.all(runs);
  clearInterval(watch);
  console.log('stopped: ' + games + ' games, ' + actions + ' actions');
  process.exit(0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e); process.exit(1); });
