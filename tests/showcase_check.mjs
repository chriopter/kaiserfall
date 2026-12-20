// showcase_check.mjs -- the showcase driver's log (tools/showcase.mjs) through the browser's own layer (game-core.js)
//
//   Game (the driver: engine.js + core.wasm) ─▶ the room's entries and snapshots, as it posts them
//        │
//        ├─ an observer who opens the room at its start: joinGame from the first snapshot (no command yet), then every
//        │  later entry through the transport, a turn at a time (aiTurn, as the view's loop does)
//        ├─ an observer who comes in the middle: the newest snapshot and the commands after it
//        └─ an observer of the finished room: the last snapshot
//   each: no command refused, no hash differs, and the end is the driver's end (winner, turns, state hash)
//
//   On the world map (2 and 6 players, the built-in player and the nets) and on a historical map (its start position).
// Run: docker run --rm --cpus=1 --cpu-shares=128 --memory=512m --cgroup-parent=socom-heavy.slice -v "$PWD":/app:ro -w /app node:22-alpine node tests/showcase_check.mjs
import { Game, pieces, stamp } from '../tools/showcase.mjs';

let checks = 0;
const ok = (c, what) => { checks++; if (!c) { console.error('FAILED: ' + what); process.exit(1); } };
const build = await stamp();

/** a room as the server would hold it: the ordered log, the newest snapshot */
function room(game) {
  const r = { log: [], snap: null, clients: [],
    add(entries, snapshot) {
      const fresh = entries.map(e => ({ seq: r.log.length + entries.indexOf(e), seat: e.seat, kind: e.kind, t: 0, data: JSON.parse(JSON.stringify(e.data)) }));
      r.log.push(...fresh);
      if (snapshot) r.snap = { seq: r.log.length, hash: snapshot.hash, blob: snapshot.blob };
      for (const c of r.clients) c.cb.forEach(f => f(fresh));
    },
    /** the transport of one observer (what game-core.js asks of site/room.js) */
    client() {
      const c = { cb: [], end: 0, onEntries(f) { c.cb.push(f); }, onPresence() {}, leave() { r.clients = r.clients.filter(x => x !== c); },
        async join() {
          r.clients.push(c);
          const facts = { id: 'test-raum-001', kind: 'bots', map: game.config.map, mode: game.config.mode, rules: game.config.rules, seed: String(game.config.seed), state: 'running', host: null, seats: game.seats.map((s, i) => ({ ...s, seat: i, present: false })) };
          return { role: 'spectator', seat: null, config: facts, seed: facts.seed, host: null, snapshot: r.snap, entries: r.log.filter(e => e.seq >= (r.snap ? r.snap.seq - 1 : 0)) };
        } };
      return c;
    } };
  return r;
}

let n = 0;
for (const plan of [{ map: 'welt', mode: 'random', players: 2, opponents: ['A', 'builtin', 'B'], seed: 4711 }, { map: 'welt', mode: 'random', players: 6, opponents: ['builtin', 'A', 'B'], seed: 20261002 },
  { map: 'mittelmeer', mode: 'scenario', seed: 218 }]) {
  // the browser's layer for this map, at the driver's build (its own module instance: one map per page)
  const G = await import('../web/static/game-core.js?b=' + build.build + '&map=' + plan.map + '&i=' + n++);
  ok(G.BUILD === build.build && G.RULES === build.rules && G.MAP === plan.map, plan.map + ': the page runs the driver\'s build and rules');
  const game = await Game.make(plan, build.build), r = room(game);
  ok(game.config.build === G.BUILD && game.config.rules === G.RULES, 'the game is begun with the current build and rules');
  ok(game.first[0].data.k === 'snap' && game.first[0].data.o.length === G.buildMap().terr.length && game.first[0].data.alive.length === game.seats.length, 'the room\'s first event is a snap of the whole board, one "alive" per server seat');
  ok(game.seats.every(s => s.kind !== 'human' && /^[a-z0-9._-]{0,16}$/.test(s.version)), 'no human seat; versions as the server takes them');
  r.add(game.first, game.save());

  const follow = async (s) => { for (let i = 0; i < 50 && s.room.inbox.length; i++) await G.aiTurn(s); };
  const early = await G.joinGame('test-raum-001', null, r.client());
  ok(early.me === -1 && early.room.role === 'spectator' && !early.room.stopped && early.hash === game.hash, 'an observer at the start: the same state hash before the first turn');
  let cmds = 0, events = 0, mid = null, midN = 0, turn = 0;
  while (!game.over) {
    const t = game.turn(), parts = pieces(t.events, 3);
    ok(parts.flat().length === t.events.length && parts.flat().every((e, i) => e === t.events[i]), 'the pieces are the turn\'s events, in order');
    ok(t.cmds.every((c, i) => c.data.n === cmds + i && c.data.k === 'bot' && c.data.s === c.seat && typeof c.data.h === 'string') && t.events[t.events.length - 1].data.k === 'snap', 'commands numbered without a gap, each with its hash; the turn ends with a snap');
    cmds += t.cmds.length; events += t.events.length;
    parts.forEach((p, i) => r.add(i ? p : [...t.cmds, ...p], i === parts.length - 1 ? t.snapshot : null));
    await follow(early);
    ok(!early.room.stopped && early.hash === game.hash && early.room.check.state === 'ok', 'turn ' + (++turn) + ': the observer is in step (' + (early.room.error || early.hash) + ')');
    if (!mid && game.turns >= 9 && !game.over) { mid = r.snap; midN = cmds; }
  }
  ok(early.winner === game.winner && game.winner !== null && early.turnNo === Math.max(1, game.turns), 'the same winner and turn at the end');
  ok(r.snap.hash === game.hash && JSON.parse(r.snap.blob).n === cmds, 'the last snapshot is the final state');

  // someone who opens the finished room, and someone who came in the middle (the snapshot of that moment, the log after it)
  const late = await G.joinGame('test-raum-001', null, r.client());
  ok(!late.room.stopped && late.hash === game.hash && late.winner === game.winner && late.room.check.state === 'ok', 'an observer of the finished room: the final state from the last snapshot');
  if (mid) {
    const keep = r.snap; r.snap = mid;
    const m = await G.joinGame('test-raum-001', null, r.client());
    ok(JSON.parse(mid.blob).n < midN + 1 && !m.room.stopped && m.hash === game.hash && m.winner === game.winner && m.room.check.state === 'ok' && m.room.next === cmds, 'an observer from a snapshot in the middle: the commands after it lead to the same end');
    r.snap = keep;
  }
  // a log that is not the game's is noticed: the check has teeth
  const bad = room(game), g2 = await Game.make({ ...plan, seed: plan.seed + 1 }, build.build);
  bad.add(g2.first, g2.save());
  const t2 = g2.turn();
  t2.cmds[0].data.h = '0000000000000000';
  bad.add([...t2.cmds, ...t2.events], null);
  const x = await G.joinGame('test-raum-001', null, bad.client());
  ok(x.room.stopped && x.room.check.state === 'mismatch', 'a command with another hash stops the observer (desync is noticed)');
  game.free(); g2.free();
  console.log(plan.map, plan.mode, game.seats.map(s => s.kind + (s.version ? '@' + s.version : '')).join(' '), '| turns', game.turns, 'commands', cmds, 'events', events, 'winner', game.winner, 'hash', game.hash);
}
console.log('showcase_check: all', checks, 'checks passed');
process.exit(0);
