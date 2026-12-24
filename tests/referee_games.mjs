// referee_games.mjs -- the browser's client against the server that judges: whole games on every map with everything a table can
// choose, played through web/static/game-core.js and site/room.js; not one honest command may be refused. And what the client
// does when one is: back to the room's state, and no trying for ever.
//
//   BASE=<a test server with its referee, BOLLWERK_AWAY_S=3 BOLLWERK_PRESENT_S=2 BOLLWERK_SWEEP_S=0.5> node tests/referee_games.mjs [games | client]
import { RoomClient } from '../web/static/site/room.js';
import { world } from './world.mjs';
import { EDITION } from '../web/static/maps/edition.js';

const BASE = process.env.BASE || 'http://127.0.0.1:18480', what = process.argv[2] || '';
const ONLY = process.env.MAPS?.split(',');      // MAPS=zufall,zufall: only these; 'zufall' is each time another world (world.mjs)
let checks = 0, ip = 0;
const ok = (c, text) => { checks++; if (!c) { console.error('FAILED: ' + text); process.exit(1); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, text, ms = 20000) => { for (const t = Date.now(); !(await fn());) { if (Date.now() - t > ms) ok(false, 'in time: ' + text); await sleep(10); } ok(true, text); };
const seen = { cmd: 0, refused: [] };
/** every request from another address: the server's limits are not the subject here */
const fetcher = async (url, opt = {}) => {
  ip++;
  const r = await fetch(url, { ...opt, headers: { ...opt.headers, 'CF-Connecting-IP': `10.${2 + (ip >> 16 & 63)}.${ip >> 8 & 255}.${ip & 255}` } });
  if (r.status === 409) { const d = await r.clone().json(); if (d.error === 'refused') seen.refused.push(d.reason); }
  return r;
};
const client = () => new RoomClient({ base: BASE, fetch: fetcher, wait: 5, beatMs: 500, pollMs: 100 });
const room = async id => (await fetcher(BASE + '/api/rooms/' + id)).json();
const layer = (map, tag = '') => import(`../web/static/game-core.js?map=${map}&edition=${EDITION}&t=${tag}`);

/** the local player's next step, as the built-in player would do it */
async function step(G, s) {
  const h = await G.suggest(s), x = h.action;
  if (x.k === 'trade') return G.trade(s, x.set);
  if (x.k === 'place') return G.place(s, x.terr, x.n);
  if (x.k === 'attack') return G.attack(s, x.from, x.to, { mode: 'all', move: ['all', 'half', 'min'][s.turnNo % 3] });
  if (x.k === 'fortify') return G.fortify(s, x.from, x.to, x.n);
  return x.k === 'endTurn' ? G.endTurn(s) : G.endAttack(s);
}
const sent = s => s.room.id && !s.room.pending && !s.room.sending;

// === whole games ===
async function games() {
  const t0 = Date.now();
  let n = 0, sided = 0;
  for (const name of ONLY || ['welt', 'weltkrieg', 'mittelmeer', 'mesopotamien', 'nordamerika', 'bauernkrieg', 'kosovo', 'emukrieg', 'odyssee', 'polo', 'zhenghe', 'europa1939', 'vietnam', 'dreissig', 'ibnbattuta', 'napoleon', 'burg', 'weltraum', 'unterwelt', 'piraten', 'drachenwinter', 'xuanzang', 'sezession', 'imjin', 'peloponnes', 'mongolen', 'kreuzzug', 'hammurabi', 'alexander', 'heraclius', 'maurya', 'reichskrise', 'kadesch', 'streitende', 'kaiserstadt', 'erben', 'sternenzitadelle', 'haefen', 'moor', 'sturmfels', 'zufall', 'zufall']) {
    const map = await world(name, BASE, fetcher);
    const G = await layer(map);
    for (const [growth, cards] of [...[0, 3, 10, 20].flatMap(g => [1, 2, 3, 4].map(c => [g, c])), [101, 103], [102, 110], [103, 120], [103, 1], [3, 120], [0, 110]]) {
      const mode = G.MODES[n % G.MODES.length], relief = n % 5 ? 1 : 0, rounds = n % 4 ? 1 : 0, spoils = n % 2, even = n % 3 ? 1 : 0, bond = n % 2, T = client();
      // every third game with two sides, the seats in turn (a war's neutral garrison is on nobody's)
      const count = mode === 'scenario' ? G.SIDES.length : 2 + n % 5, teams = n % 3 || count < 4 ? undefined : Array.from({ length: count }, (_, i) => (G.SIDES[i]?.neutral && mode === 'scenario' ? i : i % 2));
      const s = await G.newGame({ ai: 1 + n % 5, seed: 1000 + n, opponents: ['nova', 'builtin', 'juno', 'atlas', 'rook'], mode, growth, cards, levy: [0, 101, 3, 103, 20][n % 5], relief, rounds, spoils, even, bond, teams, name: 'Ada', transport: T, start: 'normal', fresh: true });
      let steps = 0;
      while (s.winner === null) {
        ok(!s.room.stopped && steps++ < 6000, `game ${n} goes on: ${s.room.error}`);
        if (s.myTurn) await step(G, s); else await G.aiTurn(s);
      }
      await until(() => sent(s), `game ${n} is sent`, 60000);
      const r = await room(s.room.id);
      ok(r.state === 'finished' && r.winner === s.winner && JSON.stringify(r.o) === JSON.stringify(s.terr.map(t => t.owner)) && r.turns === s.turnNo, `game ${n} on ${map}: the server's end is the client's: ${r.state} ${r.winner} ${s.winner} ${r.turns} ${s.turnNo}`);
      ok(seen.refused.length === 0, `game ${n} on ${map}, ${mode}, growth ${growth}, cards ${cards}, relief ${relief}, rounds ${rounds}, spoils ${spoils}, even ${even}, teams ${teams}: refused ${seen.refused}`);
      // (at the turn limit the strongest wins while others still stand)
      if (teams) { sided++; ok(s.players.every(p => G.victor(s, p.id) === (p.team === s.players[s.winner].team)) && (s.turnNo >= 5000 || s.players.filter(p => p.alive && !p.neutral).every(p => G.victor(s, p.id))), `game ${n}: the winner's whole side has won`); }
      seen.cmd += s.room.next; n++;
      G.leaveRoom(s);
    }
    console.log(`${map}: ${n} whole games so far, ${sided} with teams, ${seen.cmd} commands, none refused, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
}

// === the client ===
async function behaviour() {
  const G = await layer('welt', 'a'), H = await layer('welt', 'b');
  // a table of six, then one of three in the same page: the first leaves nothing in the second
  const six = await G.newGame({ lot: 0, ai: 5, seed: 1, transport: client(), start: 'normal', fresh: true });
  await until(() => sent(six), 'the six are in their room');
  let s = await G.newGame({ lot: 0, ai: 2, seed: 2, opponents: ['nova', 'zero'], transport: client(), start: 'normal', fresh: true });
  await G.place(s, G.owned(s, 0)[0].id, Infinity);
  await until(() => sent(s), 'sent');
  ok(!seen.refused.length && !s.room.stopped, 'a smaller game after a larger one is judged right: ' + seen.refused);
  // a manipulated client: the command is changed on its way
  const T = s.room.T, honest = T.send.bind(T);
  let bend = 1;
  T.send = entries => honest(bend > 0 && bend-- ? entries.map(e => (e.kind === 'cmd' ? { ...e, data: { ...e.data, h: '0123456789abcdef' } } : e)) : entries);
  const before = s.hash, at = s.room.next;
  await G.endAttack(s);
  ok(s.hash !== before, 'the page is a step ahead');
  await until(() => s.hash === before && s.room.next === at, 'refused: the page is back at the room\'s state');
  ok(s.room.note.includes('nicht angenommen') && !s.room.stopped && seen.refused.length === 1 && s.myTurn, 'and says so: ' + s.room.note);
  await G.endTurn(s);
  await until(() => sent(s) && s.room.next > at, 'the honest command afterwards');
  ok(seen.refused.length === 1 && !s.room.stopped, 'is taken');
  // refused every time, with computer players that are played again and again: it stops
  bend = Infinity;
  for (let i = 0; i < 200 && !s.room.stopped; i++) { await G.aiTurn(s); await sleep(20); }
  ok(s.room.stopped && s.room.error.includes('nimmt Befehl') && seen.refused.length === 4, `three times, then the page stops: ${seen.refused.length} ${s.room.error}`);
  await sleep(1500);
  ok(seen.refused.length === 4, 'and asks no more');
  // who comes back finds the room as the server has it
  T.send = honest;
  const id = s.room.id, code = T.code;
  G.leaveRoom(s);
  s = await G.joinGame(id, code, client());
  ok(!s.room.stopped && s.room.check.state === 'ok', 'a reload goes on');
  for (let i = 0; i < 60 && s.turnNo < 14 && s.winner === null; i++) if (s.myTurn) await step(G, s); else await G.aiTurn(s);
  await until(() => sent(s), 'sent');
  ok(seen.refused.length === 4, 'Zero\'s turns and mine: none refused');
  G.leaveRoom(s);
  seen.refused.length = 0;

  // two people: a break, a player who leaves and the computer in his place, a snapshot for who joins
  const A = client(), B = client();
  const made = await A.create({ kind: 'live', map: 'welt', mode: 'random', rules: G.RULES, seed: 44, name: 'Zwei', growth: 3, cards: 3, relief: 1, edition: 7, start: 'normal', seats: [{ kind: 'human', person: 'Ada' }, { kind: 'human', person: 'Bea' }, { kind: 'net', net: 'nova', bot: 'nova' }] });
  const a = await G.joinGame(made.room.id, made.codes[0].code, A), b = await H.joinGame(made.room.id, made.codes[1].code, B);
  const both = async (goal, text) => {
    for (const t = Date.now(); !goal();) {
      ok(Date.now() - t < 60000, text + ' ' + JSON.stringify([a.turnNo, b.turnNo, a.cur, b.cur, a.winner, a.room.error, b.room.error, seen.refused]));
      for (const [X, x] of [[G, a], [H, b]]) if (goal()) break; else if (x.myTurn) await step(X, x); else if (x.room.inbox.length || x.room.host) await X.aiTurn(x);
      await sleep(1);
    }
    await until(() => sent(a) && sent(b) && a.hash === b.hash, text);
  };
  await both(() => a.turnNo >= 12 && a.myTurn, 'twelve turns of two people');
  ok(!seen.refused.length && !a.room.stopped && !b.room.stopped && (await (await fetcher(BASE + '/api/rooms/' + made.room.id + '/snapshot')).json()).snapshot, 'nothing refused; the host\'s snapshot is kept');
  const w = await (await layer('welt', 'c')).joinGame(made.room.id, null, client());
  ok(w.hash === a.hash && w.room.base.n > 0 && w.room.check.state === 'ok', 'a spectator begins with it');
  const hash = a.hash;
  A.deliver = () => {};                        // A does not hear of the break in time
  await G.rest({ room: { T: B } }, 'ask'); await fetcher(BASE + '/api/rooms/' + made.room.id + '/rest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: made.codes[0].code, do: 'yes' }) });
  const going = G.owned(a, 0)[0].id;
  const moved = G.place(a, going, 1);
  await sleep(30); delete A.deliver;
  await moved;
  await until(() => seen.refused.length === 1 && a.hash === hash && G.resting(a), 'a command into the break: refused, taken back, the page rests');
  ok(!a.room.stopped && await G.place(a, going, 1) === 0 && a.error.code === 19, 'and moves no more');
  await H.rest(b, 'go');
  await until(() => !G.resting(a), 'it goes on');
  await both(() => a.turnNo >= 15 && b.myTurn, 'and on, to Bea\'s turn');
  ok(seen.refused.length === 1 && !a.room.stopped, 'nothing more is refused');
  await B.leave();
  await sleep(3500);
  a.players[1].awaySince = Date.now() - 61000;
  const turn = a.turnNo;
  for (let i = 0; i < 200 && a.cur === 1; i++) { a.players[1].awaySince = Date.now() - 61000; await G.aiTurn(a); await sleep(10); }
  await until(() => sent(a), 'sent');
  ok(a.turnNo > turn && seen.refused.length === 1 && !a.room.stopped, 'the computer in the place of who has left: every command is taken');
  G.leaveRoom(a);

  // the server says no and stays with it (a number too large for it, a log that is full): not asked for ever
  { const z = await G.newGame({ lot: 0, ai: 2, seed: 3, opponents: ['nova', 'juno'], transport: client(), start: 'normal', fresh: true }); await until(() => sent(z), 'sent');
    let asked = 0; z.room.T.send = async () => { asked++; const e = new Error('send: bad list: a'); e.status = 400; throw e; };
    await G.place(z, G.owned(z, 0)[0].id, Infinity); await until(() => z.room.local, 'alone with the computer: the game goes on here'); await G.endTurn(z);
    for (let i = 0; i < 6; i++) if (!z.myTurn) await G.aiTurn(z);
    await sleep(300); ok(asked === 1 && z.room.note.includes('nicht weiter') && z.turnNo > 1 && !z.room.stopped, 'asked once, told, and on: ' + JSON.stringify([asked, z.room.note, z.turnNo])); G.leaveRoom(z); }

  // a game that begins late: the opening, the seat, then the player
  const l = await G.newGame({ lot: 0, ai: 3, seed: 90, opponents: ['juno', 'rook', 'atlas'], start: 'late', transport: client(), fresh: true });
  await until(() => sent(l), 'the opening is in the room', 60000);
  for (let i = 0; i < 30 && l.winner === null && l.turnNo < l.config.late.opening + 6; i++) if (l.myTurn) await step(G, l); else await G.aiTurn(l);
  await until(() => sent(l), 'sent');
  const lr = await room(l.room.id), ev = (await (await fetcher(BASE + '/api/rooms/' + l.room.id + '/log?kinds=event')).json()).entries;
  ok(seen.refused.length === 1 && !l.room.stopped && lr.turns === l.turnNo && ev[0].data.k === 'turn' && ev[0].data.turn === l.config.late.opening + 1 && ev[1].data.k === 'snap', 'a late start: judged, and its recording begins with the player: ' + JSON.stringify([seen.refused, lr.turns, l.turnNo, ev.slice(0, 2)]).slice(0, 300));
  console.log('the client: refusals, the break, a deputy, a late start, a joiner: as it should be');
}
if (what !== 'client') await games();
if (what !== 'games') await behaviour();
console.log('referee_games: all', checks, 'checks passed');
process.exit(0);
