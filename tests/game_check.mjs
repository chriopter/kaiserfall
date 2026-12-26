// The game test: the browser's layer (web/static/game-core.js) over the rules core as WebAssembly, in Node.
//
//   map        the world map: 42 territories, 83 borders, connected, the continents and their bonus from the core
//   core       200 games of the built-in player and 60 with the trained nets: the same winner, turns, trades and
//              state hash as the native core (tests/fixtures/, written by bollwerk-sim and core/src/play.rs)
//   actions    every game's action events, applied to the first event's owners and armies, give the end state
//   human      a human's turns through the commands: placing, a roll, a blitz, moving in, marching, a card trade,
//              and what the core refuses
//   maps       every other map of the picker: the deal and the start position, computer players and a human turn
//   scenario   the core's interface itself with a small map that has a start position and a neutral garrison
//   rooms      pages in one process over an in-memory room: two humans and two computer players to the end, the
//              server away, a computer turn run twice, a player who leaves and comes back from a snapshot, a late
//              spectator, an illegal command and a differing hash from the room, a turn-based room
//   worker     the core in a worker thread plays the same games; what the page's own part costs
//
// Run: node tests/game_check.mjs   (no Node on the host:
//   docker run --rm --cpus=1 --cpu-shares=128 --memory=2g --cgroup-parent=socom-heavy.slice -v "$PWD":/app:ro -w /app node:22-alpine node tests/game_check.mjs)
// GAME=<file> tests another layer file (default ../web/static/game.js).
import { readFileSync } from 'node:fs';
import { BOTS, SLOTS } from '../web/static/site/bots.js';
import { CHOICES, grown, levied, setWorth } from '../web/static/site/bonus.js';
const t0 = performance.now();
const G = await import(process.env.GAME || '../web/static/game-core.js');
const loadMs = performance.now() - t0;
const here = (rel) => new URL(rel, import.meta.url);
const must = (ok, what) => { if (!ok) throw new Error(what); };
const eq = (a, b, what) => must(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`);
let checks = 0;
const check = (ok, what) => { must(ok, what); checks++; };

// === build ===
// the bundle's stamp is the hash of its files: a change without core/wasm/status.py would let browsers mix builds
{
  const { createHash } = await import('node:crypto');
  const status = JSON.parse(readFileSync(here('../web/static/core/status.json'), 'utf8')), h = createHash('sha256');
  for (const name of status.files) { h.update(name + '\0'); h.update(readFileSync(here('../web/static/' + name))); h.update('\0'); }
  eq(status.build, h.digest('hex').slice(0, 12), 'core/status.json is stale: run python3 core/wasm/status.py');
  // a map's file is asked for with its version: changed without it, browsers keep the old one for hours
  const { LIST } = await import('../web/static/maps/list.js');
  for (const { id, v } of LIST) { const t = readFileSync(here(`../web/static/maps/${id}.js`), 'utf8'); eq(v, createHash('sha1').update(t.slice(t.indexOf('MAP = ') + 6, t.lastIndexOf(';'))).digest('hex').slice(0, 8), 'maps/list.js has an old version of ' + id); }
  const loader = readFileSync(here('../web/static/game.js'), 'utf8');
  const missing = Object.keys(G).filter(name => !new RegExp('\\b' + name + '\\b').test(loader));
  eq(missing, [], 'game.js (the loader) lacks exports of game-core.js');
  check(status.files.includes('game-core.js') && status.files.includes('core.wasm') && status.rules === G.RULES, 'the stamp');
  console.log('build', status.build, '| rules', status.rules, '| core.wasm', status.wasm, 'bytes');
}

// === map ===
const m = G.buildMap();
const seen = new Set([0]), q = [0];
for (let i = 0; i < q.length; i++) for (const o of m.terr[q[i]].adj) if (!seen.has(o)) { seen.add(o); q.push(o); }
const sizes = m.terr.map(t => t.cells.length), deg = m.terr.map(t => t.adj.length);
const sym = m.terr.every(t => t.adj.every(o => m.terr[o].adj.includes(t.id)));
const borders = deg.reduce((a, b) => a + b, 0) / 2;
console.log('load', loadMs.toFixed(0), 'ms | map', G.MAP, G.COLS + 'x' + G.ROWS, 'territories', m.terr.length, 'connected', seen.size, 'borders', borders,
  'symmetric', sym, 'cells min/max', Math.min(...sizes), Math.max(...sizes), 'degree min/max', Math.min(...deg), Math.max(...deg), '| rules', G.RULES, '| nets', G.NETS.join(' '));
console.log('sea links', m.links.length, 'wrap', m.links.filter(l => l.wrap).map(l => m.terr[l.a].name + '–' + m.terr[l.b].name));
console.log('continents', G.CONTINENTS.map((k, ci) => k.name + ' ' + m.terr.filter(t => t.cont === ci).length + ' +' + k.bonus).join(', '));
const ll = G.cellLatLon(...m.terr.find(t => t.name === 'Japan').cells[0]);
console.log('Japan cell at', ll.lat.toFixed(1), ll.lon.toFixed(1));
check(m.terr.length === 42 && seen.size === 42 && borders === 83 && sym && Math.min(...sizes) >= 1, 'bad map');
check(m.links.length === 21 && m.links.filter(l => l.wrap).length === 1, 'sea links');
eq(G.CONTINENTS.map(k => k.bonus), [5, 2, 5, 3, 7, 2], 'continent bonus');
eq(G.NETS, SLOTS, 'every net loads into its slot');

// === actions ===
// a recorder that knows no rules: owners and armies from the first event, then every action applied
let rec = null, actions = [];
const record = (d) => {
  actions.push(d);
  if (d.t === 'newgame') rec = { o: d.owner.slice(), a: d.armies.slice(), cards: d.players.map(() => 0), turn: 0, phase: '', cur: -1, over: null, out: [], spoils: d.config?.spoils };
  else if (d.t === 'place') { must(rec.o[d.terr] === d.p, 'place on a foreign territory'); rec.a[d.terr] += d.n; }
  else if (d.t === 'trade') { rec.cards[d.p] -= 3; for (const t of d.bonus) { must(rec.o[t] === d.p, 'bonus on a foreign territory'); rec.a[t] += 2; } }
  else if (d.t === 'attack') {
    must(rec.o[d.from] === d.p && rec.o[d.to] === d.foe && d.foe !== d.p, 'attack: owners');
    must(d.a.length >= 1 && d.a.length <= 3 && d.d.length >= 1 && d.d.length <= 2 && d.lossA + d.lossD === Math.min(d.a.length, d.d.length), 'attack: dice');
    rec.a[d.from] -= d.lossA; rec.a[d.to] -= d.lossD;
    must(d.conquered === (rec.a[d.to] === 0), 'attack: conquered');
    if (d.conquered) { must(d.moved >= (rec.spoils ? 1 : d.a.length) && d.moved <= rec.a[d.from] - 1, 'attack: moved'); rec.o[d.to] = d.p; rec.a[d.to] = d.moved; rec.a[d.from] -= d.moved; }
  } else if (d.t === 'fortify') { must(rec.o[d.from] === d.p && rec.o[d.to] === d.p, 'fortify: owners'); rec.a[d.from] -= d.n; rec.a[d.to] += d.n; }
  else if (d.t === 'card') rec.cards[d.p]++;
  else if (d.t === 'eliminated') { rec.cards[d.by] += rec.cards[d.p]; rec.cards[d.p] = 0; rec.out.push(d.p); }
  else if (d.t === 'turn') { must(d.turnNo === rec.turn + 1, 'turn numbers'); rec.turn = d.turnNo; rec.cur = d.p; }
  else if (d.t === 'phase') rec.phase = d.phase;
  else if (d.t === 'over') rec.over = d;
  if (rec.a.some(n => n < 1)) throw new Error('an empty territory after ' + JSON.stringify(d));
};
G.onAction(record);
/** the recorder's picture must be the state */
function recorded(s, what) {
  eq(rec.o, s.terr.map(t => t.owner), what + ': owners from the events');
  eq(rec.a, s.terr.map(t => t.armies), what + ': armies from the events');
  eq(rec.cards, s.players.map(p => p.cards), what + ': card counts from the events');
  eq(rec.out.slice().sort(), s.players.filter(p => !p.alive).map(p => p.id), what + ': eliminated from the events');
  must(s.terr.every(t => s.players[t.owner].alive), what + ': every owner is in the game');
  must(s.winner === null ? rec.over === null && rec.cur === s.cur && rec.turn === s.turnNo : rec.over.winner === s.winner && rec.over.turnNo === s.turnNo, what + ': turn and winner from the events');
  checks++;
}

// === core ===
const fixture = (name) => readFileSync(here('./fixtures/' + name), 'utf8').trim().split('\n').map(l => l.split(' '));
async function botGame(seed, players, opponents, M = G, mode = 'random') {
  actions = [];
  const s = await M.newGame({ ai: players, human: false, seed, opponents: opponents || ['builtin'], mode, growth: 0, spoils: 0, even: 0, lot: 0, cards: 1 });      // as the native games are played: no growth, sets of 4 6 8, the old make-up
  let n = 0;
  while (s.winner === null && n < 6000) {
    const cur = s.cur, touched = await M.aiTurn(s);
    must(!s.players[cur].neutral, 'a garrison never moves');
    must(touched instanceof Set, 'aiTurn resolves to a set');
    must(!s.terr.some(t => t.armies < 1 || !Number.isInteger(t.armies)), 'bad armies in game ' + seed);
    must(s.winner !== null || s.cur !== cur, 'the turn passes');
    n++;
  }
  must(s.winner !== null && s.phase === 'over', 'no winner in game ' + seed);
  recorded(s, 'game ' + seed);
  must(!s.players[s.winner].neutral, 'a garrison cannot win');
  return { s, line: [String(seed), String(players), String(s.winner), String(n), String(s.trades), await M.stateHash(s)], events: actions.length };
}
{
  const s = await G.newGame({ ai: 4, human: false, seed: 1 });
  eq(s.terr.reduce((a, t) => a + t.armies, 0), 4 * 30 + 0 + 1 + 3 + 4, 'start armies with the stronger make-up for late seats (new games)');
  eq(s.players.map(p => p.kind + (p.net || '')), ['juno', 'rook', 'pip', 'nova'].map(id => 'net' + BOTS.find(b => b.id === id).net), 'default computer seats');
  const turns = [], wins = {};
  let events = 0, rolls = 0;
  const t1 = performance.now();
  for (const want of fixture('sim-1-200.txt')) {
    const g = await botGame(Number(want[0]), Number(want[1]), ['builtin']);
    eq(g.line, want, 'the built-in player against the native core');
    turns.push(Number(g.line[3])); wins[g.line[2]] = (wins[g.line[2]] || 0) + 1; events += g.events; rolls += actions.filter(d => d.t === 'attack').length;
    checks++;
  }
  turns.sort((a, b) => a - b);
  console.log('built-in games 200: identical to the native core (winner, turns, trades, hash) | turns min/median/max', turns[0], turns[100], turns[199],
    'wins by seat', wins, '| events', events, 'rolls', rolls, '|', (performance.now() - t1).toFixed(0), 'ms');
  const kinds = {};
  let same = 0;
  const lines = fixture('nets-1-60.txt');
  for (const want of lines) {
    const g = await botGame(Number(want[0]), 4, ['builtin', 'A', 'builtin', 'B']);
    if (JSON.stringify(g.line) === JSON.stringify(want)) same++;
    const w = g.s.players[g.s.winner];
    kinds[w.tag] = (kinds[w.tag] || 0) + 1;
  }
  console.log('net games 60 (seats: Rechner, Netz A, Rechner, Netz B): wins', kinds, '| identical to the native core:', same, 'of', lines.length);
  check(same === lines.length, 'the nets play the same games in the browser core as in the native one');
}

// === human ===
{
  actions = [];
  const s = await G.newGame({ lot: 0, ai: 3, seed: 20261002, growth: 0, opponents: ['A', 'builtin', 'B'] });
  const me = 0, mine = () => G.owned(s, me);
  eq([s.cur, s.phase, s.left, s.turnNo, s.winner, s.hand.length], [0, 'reinforce', G.reinforcements(s, 0), 1, null, 0], 'the human starts');
  eq(s.players.map(p => p.label), ['Mensch · Gast', 'Netz A', 'Rechner', 'Netz B'], 'the seats, as the player list names them');
  eq(actions.map(d => d.t), ['newgame', 'turn', 'phase'], 'the first events');
  eq([s.me, s.myTurn, s.waitingFor, s.room.local || s.room.connecting], [0, true, null, true], 'whose turn it is, in the state');
  check(actions[0].owner.length === 42 && actions[0].rules === G.RULES && actions[0].map === 'welt' && actions[0].mode === 'random' && actions[0].players[1].net === 'A', 'the newgame event');
  const refused = (r, code, what) => { check((r === 0 || r === null || r === undefined) && s.error && s.error.code === code && s.error.reason && s.error.text, what + ' must be refused with ' + code + ', got ' + JSON.stringify(s.error)); };
  const front = () => mine().filter(t => t.adj.some(o => s.terr[o].owner !== me)).sort((a, b) => b.armies - a.armies)[0];
  const f = front(), foe = f.adj.map(o => s.terr[o]).filter(o => o.owner !== me).sort((a, b) => a.armies - b.armies)[0];
  const far = s.terr.find(t => t.owner !== me && !f.adj.includes(t.id));

  // illegal first
  refused(await G.place(s, foe.id, 1), 12, 'placing on a foreign territory');
  refused(await G.attack(s, f.id, foe.id), 4, 'attacking while placing');
  refused(await G.fortify(s, f.id, f.adj[0], 1), 4, 'marching while placing');
  await G.endTurn(s); refused(0, 4, 'ending the turn while placing');
  refused(await G.trade(s, [0, 1, 2]), 9, 'trading cards one does not have');
  refused(await G.trade(s), 10, 'trading without a set');
  check((await G.aiTurn(s)).size === 0 && s.error.code === 3 && s.cur === 0, 'a computer turn while the human is to move');
  check(!G.canAttack(s, f.id, foe.id) && G.bestSet(s) === null, 'canAttack and bestSet from the mirror');

  // place: one, then all
  const left = s.left, had = f.armies;
  eq([await G.place(s, f.id), s.left, f.armies, s.phase], [1, left - 1, had + 1, 'reinforce'], 'one army');
  eq([await G.place(s, f.id, Infinity), s.left, f.armies, s.phase], [left - 1, 0, had + left, 'attack'], 'the rest');
  refused(await G.place(s, f.id, 1), 4, 'placing with nothing left');
  eq(actions.slice(-3).map(d => d.t + (d.n || d.phase || '')), ['place1', 'place' + (left - 1), 'phaseattack'], 'the place events');

  // attack: refusals, one roll, then a blitz that moves in the least
  refused(await G.attack(s, f.id, f.id), 13, 'attacking oneself');
  refused(await G.attack(s, foe.id, f.id), 12, 'attacking from a foreign territory');
  refused(await G.attack(s, f.id, far.id), 14, 'attacking across the map');
  refused(await G.attack(s, f.id, 99), 11, 'attacking a territory that does not exist');
  check(G.canAttack(s, f.id, foe.id) && !G.canAttack(s, f.id, far.id), 'canAttack');
  const before = [f.armies, foe.armies], one = await G.attack(s, f.id, foe.id);
  check(one && one.a.length === Math.min(3, before[0] - 1) && one.d.length === Math.min(2, before[1]) && one.lossA + one.lossD === Math.min(one.a.length, one.d.length)
    && one.a.every((x, i) => x >= 1 && x <= 6 && (i === 0 || x <= one.a[i - 1])), 'one roll: ' + JSON.stringify(one));
  if (!one.conquered) eq([f.armies, foe.armies], [before[0] - one.lossA, before[1] - one.lossD], 'the roll\'s losses');
  let took = one.conquered ? foe : null, tries = 0;
  G.setMoveIn(s, 'min');
  while (!took && tries++ < 40) {
    const a = front();
    const d = a && a.adj.map(o => s.terr[o]).filter(o => o.owner !== me && o.armies < a.armies - 1).sort((x, y) => x.armies - y.armies)[0];
    if (!d) break;
    const r = await G.blitz(s, a.id, d.id);
    check(r && r.rounds >= 1 && r.last && r.lossA >= 0, 'a blitz');
    if (r.conquered) {
      took = d;
      eq([d.owner, d.armies], [me, r.last.moved], 'the conquest');
      check(r.last.moved === r.last.min && r.last.moved === 1 && s.config.spoils === 1 && r.last.max === a.armies + r.last.moved - 1, 'moving in the least: ' + JSON.stringify(r.last));
    }
  }
  check(took, 'a conquest in the first turn (seed 20261002)');
  G.setMoveIn(s, 'all');
  const a2 = front(), d2 = a2.adj.map(o => s.terr[o]).filter(o => o.owner !== me && o.armies < a2.armies - 1)[0];
  if (d2) { const r = await G.blitz(s, a2.id, d2.id); if (r.conquered) eq([a2.armies, r.last.moved], [1, r.last.max], 'moving in all but one'); }

  // fortify: any number of marches, one territory each, arrivals stay
  await G.endAttack(s);
  eq(s.phase, 'fortify', 'the fortify phase');
  refused(await G.attack(s, f.id, foe.id), 4, 'attacking while marching');
  const src = mine().find(t => t.movable > 0 && G.reachable(s, t.id).size > 0);
  check(src && src.movable === src.armies - 1, 'a territory that may march');
  const dst = s.terr[[...G.reachable(s, src.id)][0]], dstHad = dst.armies, dstMay = dst.movable, n = src.movable;
  refused(await G.fortify(s, src.id, far.id, 1), 12, 'marching into a foreign territory');
  refused(await G.fortify(s, src.id, dst.id, 0), 16, 'marching nobody');
  eq([await G.fortify(s, src.id, dst.id), src.armies, src.movable, dst.armies, dst.movable, s.phase, s.cur], [n, 1, 0, dstHad + n, dstMay + 1, 'fortify', 0], 'a march does not end the turn, and relieves who stood there');
  check(G.reachable(s, src.id).size === 0, 'nothing left to march from there');
  refused(await G.fortify(s, src.id, dst.id, 1), 16, 'marching the army that stays');
  if (dstMay > 0) eq(await G.fortify(s, dst.id, src.id, dstMay + 5), dstMay + 1, 'the second march: only what stood there');
  const cards = s.hand.length;
  await G.endTurn(s);
  eq([s.cur, s.players[0].cards, s.hand.length], [1, cards + 1, cards + 1], 'the turn ends with a card');
  check(actions.some(d => d.t === 'card' && d.p === 0 && d.card === s.hand[0].card) && actions.at(-2).t === 'turn' && actions.at(-2).p === 1, 'the card and turn events');
  refused(await G.place(s, f.id, 1), 2, 'placing in a computer player\'s turn');
  recorded(s, 'after the human turn');

  // the computer players' turns: every roll is told
  const at = actions.length;
  for (let i = 0; i < 3 && s.winner === null && !s.players[s.cur].human; i++) await G.aiTurn(s);
  const theirs = actions.slice(at);
  check(theirs.filter(d => d.t === 'attack').length > 0 && theirs.filter(d => d.t === 'place').length >= 3, 'the computer players\' rolls and placements are told: ' + JSON.stringify([s.cur, s.error, s.room.stopped, theirs.map(d => d.t)]));
  check(!theirs.some(d => d.t === 'card' && 'card' in d), 'a computer player\'s card is not shown');
  recorded(s, 'after the computer players');
  console.log('a computer turn, as events:', JSON.stringify(theirs.slice(0, theirs.findIndex(d => d.t === 'turn') + 2)).slice(0, 1500));

  // play on by a simple plan until a set is traded: trade when a set is there, place on the strongest front, blitz
  // what is weaker, end the turn
  let traded = null, forced = 0, turnsPlayed = 0;
  while (s.winner === null && s.players[me].alive && turnsPlayed < 400 && !traded) {
    if (!s.players[s.cur].human) { await G.aiTurn(s); continue; }
    turnsPlayed++;
    const set = G.bestSet(s);
    if (s.mustTrade) { forced++; refused(await G.place(s, front().id, 1), 5, 'placing with five cards'); }
    if (set) {
      const cardsHeld = set.map(i => s.hand[i]), value = s.setValue, l0 = s.left, total = s.terr.reduce((x, t) => x + t.armies, 0);
      const bonus = cardsHeld.filter(c => c.terr !== null && s.terr[c.terr].owner === me).length;
      const got = await G.trade(s, set);
      eq([got, s.left, s.terr.reduce((x, t) => x + t.armies, 0)], [value, l0 + value, total + 2 * bonus], 'the trade');
      const ev = actions.at(-1);
      eq([ev.t, ev.p, ev.cards, ev.value, ev.bonus.length], ['trade', me, cardsHeld.map(c => c.card), value, bonus], 'the trade event');
      traded = { value, bonus, hand: s.hand.length, turn: s.turnNo };
    }
    await G.place(s, front().id, Infinity);
    if (traded) { refused(await G.trade(s, [0, 1, 2]), s.hand.length >= 3 ? 8 : 9, 'trading after placing'); }
    for (let k = 0; k < 30 && s.phase === 'attack'; k++) {
      const a = front();
      const d = a && a.adj.map(o => s.terr[o]).filter(o => o.owner !== me && o.armies < a.armies - 1).sort((x, y) => x.armies - y.armies)[0];
      if (!d) break;
      await G.blitz(s, a.id, d.id);
      // an eliminated player's cards may force a trade in the middle of the attack
      while (s.mustTrade) { must(await G.trade(s) > 0, 'the forced trade'); forced++; }
      while (s.phase === 'reinforce' && s.left > 0) await G.place(s, front().id, Infinity);
    }
    if (s.winner === null) { await G.endAttack(s); await G.endTurn(s); }
  }
  check(traded, 'the human trades a set within 400 turns');
  recorded(s, 'after the trade');
  console.log('human: placed, rolled, blitzed, moved in, marched; a set traded in turn', traded.turn, 'for', traded.value, 'with', traded.bonus, 'own territories on the cards; forced trades', forced,
    '| hand', s.hand.map(c => c.name + ':' + c.kind).join(' '), '| card counts', s.players.map(p => p.cards).join(' '), '| next set', s.setValue);

  // a stale state: a new game makes the old one dead
  const old = s, fresh = await G.newGame({ lot: 0, ai: 2, seed: 7 });
  check(await G.place(old, 0, 1) === 0 && (await G.aiTurn(old)).size === 0 && fresh.players.length === 3, 'an old game is refused');
}

// === maps ===
// every map of the picker: its picture data against the core's rules, games of computer players with the random deal
// and from the start position, the human's side at the start
{
  const { MAPS } = await import('../web/static/maps/index.js');
  for (const info of MAPS) {
    if (info.id === 'welt') continue;
    const M = await import((process.env.GAME || '../web/static/game-core.js') + '?map=' + info.id);
    M.onAction(record);
    const mm = M.buildMap(), reach = new Set([0]), todo = [0];
    for (let i = 0; i < todo.length; i++) for (const o of mm.terr[todo[i]].adj) if (!reach.has(o)) { reach.add(o); todo.push(o); }
    check(M.MAP === info.id && mm.terr.length === info.regions && reach.size === mm.terr.length && mm.terr.every(t => t.cells.length >= 1 && t.adj.every(o => mm.terr[o].adj.includes(t.id) || (M.MAP_DATA.oneway || []).some(([a, b]) => a === t.id && b === o))),
      info.id + ': the map');
    check(M.NETS.length === SLOTS.length && M.SIDES.filter(x => !x.neutral).length === info.sides && M.MODES.includes('scenario') === info.sides > 0, info.id + ': sides, the nets');
    const wins = { random: {}, scenario: {} }, turns = { random: 0, scenario: 0 };
    for (let seed = 1; seed <= 40; seed++) for (const mode of info.sides ? ['random', 'scenario'] : ['random']) {
      const g = await botGame(seed, 4, undefined, M, mode);
      must(g.s.mode === mode && g.s.players.every(p => p.kind === 'builtin' || p.kind === 'neutral'), info.id + ': the built-in player on every seat');
      const w = g.s.players[g.s.winner].name;
      wins[mode][w] = (wins[mode][w] || 0) + 1; turns[mode] += g.s.turnNo;
      checks++;
    }
    if (!info.sides) { console.log('map', info.id + ':', mm.terr.length, 'territories,', M.CONTINENTS.length, 'groups; 40 games of the deal', turns.random, 'turns, wins', JSON.stringify(Object.values(wins.random))); continue; }
    // the start position: the sides hold what the map says, the human's side moves through the commands
    actions = [];
    const s = await M.newGame({ lot: 0, seed: 3 });
    const start = M.MAP_DATA.start, me = s.players.find(p => p.human);
    eq([s.mode, me.id, me.name, actions[0].mode, actions[0].map, actions[0].sides.length], ['scenario', M.MAP_DATA.player, M.SIDES[M.MAP_DATA.player].name, 'scenario', info.id, M.SIDES.length], info.id + ': the scenario');
    eq(s.terr.map(t => [t.id, t.owner, t.armies]), start, info.id + ': the start position');
    eq(s.players.map(p => p.kind === 'neutral'), M.SIDES.map(x => x.neutral), info.id + ': the garrison');
    check(s.terr.reduce((a, t) => a + t.armies, 0) === start.reduce((a, h) => a + h[2], 0) && s.players.every(p => p.color && p.name), info.id + ': armies, names, colours');
    for (let guard = 0; guard < 20 && !s.players[s.cur].human; guard++) await M.aiTurn(s);
    const mine = M.owned(s, me.id).sort((a, b) => b.armies - a.armies)[0], left = s.left;
    eq([s.phase, await M.place(s, mine.id, Infinity), s.phase], ['reinforce', left, 'attack'], info.id + ': the human places');
    const target = mine.adj.map(o => s.terr[o]).find(o => o.owner !== me.id);
    if (target) check(await M.blitz(s, mine.id, target.id) !== null, info.id + ': the human attacks');
    await M.endAttack(s); await M.endTurn(s);
    check(s.cur !== me.id || s.winner !== null, info.id + ': the turn passes');
    recorded(s, info.id + ' after the human turn');
    console.log('map', info.id + ':', mm.terr.length, 'territories,', M.CONTINENTS.length, 'groups,', M.SIDES.length, 'sides; 40 games each: the deal', turns.random, 'turns, wins', JSON.stringify(Object.values(wins.random)),
      '| the start position', turns.scenario, 'turns, wins', JSON.stringify(wins.scenario));
  }
}

// === scenario ===
{
  const wasm = (await WebAssembly.instantiate(readFileSync(here('../web/static/core.wasm')), {})).instance.exports;
  const put = (s) => { const b = new TextEncoder().encode(s), at = wasm.bw_in(b.length); new Uint8Array(wasm.memory.buffer, at, b.length).set(b); return b.length; };
  const out = (n) => Array.from(new Int32Array(wasm.memory.buffer, wasm.bw_out(), Math.max(0, n)));
  const txt = (n) => new TextDecoder().decode(new Uint8Array(wasm.memory.buffer, wasm.bw_text(), Math.max(0, n)));
  const SMALL = 'C 0 2 West\nC 1 3 Ost\nT 0 0 Aa\nT 1 0 Bb\nT 2 0 Cc\nT 3 1 Dd\nT 4 1 Ee\nT 5 1 Ff\nT 6 1 Gg\nA 0 1\nA 1 2\nA 2 3\nA 3 4\nA 4 5\nA 5 6\nA 0 6\nA 1 5\n'
    + 'S 0 Rom\nS 1 Karthago\nH 0 0 5\nH 1 0 3\nH 4 1 4\nH 5 1 4\n';
  check(wasm.bw_map(put('T 0 0 Nirgendwo\n')) === -1 && txt(wasm.bw_text_len()).includes('line 1'), 'a broken map is refused with its line');
  eq(wasm.bw_map(put(SMALL)), 7, 'the small map');
  eq(out(wasm.bw_map_info()).slice(0, 6), [7, 2, 2, 4, 2, 3], 'its rules');
  eq(txt(wasm.bw_name(2, 1)), 'Karthago', 'a side\'s name');
  check(wasm.bw_new(0, 1, 3, 0) === 3, 'the random deal on the small map');
  let wins = [0, 0, 0], turns = 0;
  for (let seed = 1; seed <= 100; seed++) {
    wasm.bw_seat(0, 0); wasm.bw_seat(1, 0);
    eq(wasm.bw_new(0, seed, 0, 1), 3, 'two sides and the garrison');
    let v = out(wasm.bw_state());
    eq([v[14], v[15], v[41 + 2], v[41 + 6], v[41 + 8], v[41 + 10]], [7, 3, 0, 0, 0, -2], 'territories, seats, who plays them: the third is the garrison');
    eq(v.slice(20, 41).filter((_, i) => i % 3 !== 2), [0, 5, 0, 3, 2, 2, 2, 2, 1, 4, 1, 4, 2, 2], 'the start position');
    for (let n = 0; n < 6000 && v[2] < 0; n++) { must(v[1] < 2, 'the garrison never moves'); must(wasm.bw_bot_turn() === 0, 'a turn'); v = out(wasm.bw_state()); }
    must(v[2] === 0 || v[2] === 1, 'a side wins');
    wins[v[2]]++; turns += v[3];
  }
  checks += 100;
  // a human side: its first turn through the commands
  wasm.bw_seat(0, -1); wasm.bw_seat(1, 0);
  wasm.bw_new(0, 5, 0, 1);
  eq(out(wasm.bw_state()).slice(0, 5), [0, 0, -1, 0, 3], 'the human side starts');
  eq([wasm.bw_place(2, 1), wasm.bw_place(1, 3), wasm.bw_end_phase(), wasm.bw_can_attack(1, 2), wasm.bw_can_attack(1, 4)], [-12, 3, 0, 1, -14], 'placing and aiming at the garrison');
  console.log('scenario on a 7-territory map: 100 games of two sides beside a neutral garrison, wins', wins.slice(0, 2).join(':'), 'turns', turns);
}

// === rooms ===
// several pages in one process: each import of the layer with another address is its own page with its own core; the
// "server" is the in-memory hub of web/static/roomstub.js
const GAME = process.env.GAME || '../web/static/game-core.js';
const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));
const until = async (ok, what, ms = 4000) => { for (let t = 0; t < ms && !ok(); t += 2) await tick(2); must(ok(), 'waited in vain: ' + what); };
/** a human's turn by a simple plan: trade what can be traded, everything onto the strongest front, blitz what is weaker */
async function playTurn(X, s) {
  const front = () => X.owned(s, s.me).filter(t => t.adj.some(o => s.terr[o].owner !== s.me)).sort((x, y) => y.armies - x.armies)[0];
  while (s.mayTrade && X.bestSet(s)) must(await X.trade(s) > 0, 'a trade');
  if (s.phase === 'reinforce' && front()) await X.place(s, front().id, Infinity);
  for (let k = 0; k < 12 && s.phase === 'attack' && s.winner === null; k++) {
    const a = front(), d = a && a.adj.map(o => s.terr[o]).filter(o => o.owner !== s.me && o.armies < a.armies - 1).sort((x, y) => x.armies - y.armies)[0];
    if (!d) break;
    await X.blitz(s, a.id, d.id);
    while (s.mustTrade) must(await X.trade(s) > 0, 'the forced trade');
    while (s.myTurn && s.phase === 'reinforce' && s.left > 0 && front()) await X.place(s, front().id, Infinity);
  }
  if (s.winner === null && s.myTurn) { await X.endAttack(s); await X.endTurn(s); }
}
{
  const { Hub } = await import('./roomstub.mjs');
  const hub = new Hub();
  const page = async (name) => { const X = await import(GAME + '?client=' + name); X.useTransport(() => hub.client()); return X; };
  const [A, B, C, W] = [await page('a'), await page('b'), await page('c'), await page('w')];

  // A opens a room: two humans (A and an open seat), a net and the built-in player
  const a = await A.newGame({ lot: 0, seed: 4242, humans: 2, ai: 2, opponents: ['A', 'builtin'], name: 'Anna' });
  eq([a.me, a.myTurn, a.players.map(p => p.kind), a.config.seats[1].open], [0, true, ['human', 'human', 'net', 'builtin'], true], 'the room\'s seats');
  await until(() => a.room.id && a.room.pending === 0, 'the room is made and has the first events');
  const room = hub.rooms.get(a.room.id);
  eq([room.log[0].kind, room.log[0].data.t, room.log[0].data.config.seats.length, a.room.online, a.room.host, a.room.role], ['event', 'newgame', 4, true, true, 'player'], 'the log begins with the game');
  // B takes the open seat with its code and finds the same game
  const b = await B.joinGame(a.room.id, room.codes[1]);
  eq([b.me, b.myTurn, b.hash, b.room.role, b.room.host, b.waitingFor.seat, b.waitingFor.present], [1, false, a.hash, 'player', false, 0, true], 'the second player joins');
  await until(() => a.players[1].present, 'A sees B');
  check(a.players[1].label === 'Mensch' && a.players[2].label === 'Netz A' && a.waitingFor === null, 'presence in the player list');
  check(await B.place(b, b.terr.find(t => t.owner === 1).id, 1) === 0 && b.error.code === 2, 'not B\'s turn: refused here, nothing sent');

  const pages = [[A, a], [B, b]];
  let steps = 0, away = 0, rejoined = null, spectator = null, twice = 0, down = 0;
  const step = async () => {
    for (const [X, s] of pages) {
      if (s.winner !== null) continue;
      if (s.myTurn) await playTurn(X, s); else await X.aiTurn(s);
    }
    await tick(); steps++;
  };
  const inStep = async (what) => {
    const settled = () => pages.every(([, s]) => !s.room.T || (s.room.T.end === room.log.length && s.room.pending === 0 && s.room.inbox.length === 0 && !s.room.sending));
    for (let i = 0; i < 2000 && !settled(); i++) { for (const [X, s] of pages) if (s.room.inbox.length) await X.aiTurn(s); await tick(1); }
    must(settled(), what + ': the room settles');
    const live = pages.filter(([, s]) => s.room.T);
    for (const [, s] of live) must(!s.room.stopped, what + ': ' + s.room.error);
    eq(live.map(([, s]) => s.hash), live.map(() => a.hash), what + ': the same hash on every page');
    eq(live.map(([, s]) => s.terr.map(t => t.armies).join()), live.map(() => a.terr.map(t => t.armies).join()), what + ': the same armies');
    checks++;
  };
  while (a.winner === null && steps < 4000) {
    await step();
    // the server is away for a while: A's turn goes on at once, the commands follow later
    if (!down && a.turnNo >= 5 && a.myTurn) {
      hub.down = true;
      const n = a.room.next;
      await playTurn(A, a);
      await until(() => a.room.online === false, 'the page notices that the server is away');
      check(a.room.next > n && a.room.pending > 0 && a.room.online === false && a.room.note.includes('nachgesendet') && !a.myTurn, 'the server away: the turn is played here, the commands wait: ' + JSON.stringify([n, a.room.next, a.room.pending, a.room.online, a.room.note, a.myTurn, a.error]));
      hub.down = false;
      await inStep('the server is back');
      check(a.room.online === true, 'online again');
      down = 1;
    }
    // two clients run the same computer turn (a host change in flight): the second one's copy is dropped
    if (!twice && down && a.turnNo >= 7 && ['net', 'builtin'].includes(a.players[a.cur].kind) && a.cur === b.cur && b.room.inbox.length === 0 && a.room.pending === 0) {
      b.room.host = true;
      await Promise.all([A.aiTurn(a), B.aiTurn(b)]);
      b.room.host = false;
      await inStep('a computer turn run twice');
      twice = 1;
    }
    // B leaves in the middle; the game waits for seat 1, then C comes back with B's code, from the snapshot
    if (!away && twice && a.turnNo >= 11 && a.players[1].alive) {
      await inStep('before B leaves');
      B.leaveRoom(b); pages.pop(); away = 1;
      await until(() => !a.players[1].present, 'A sees B leave');
      for (let i = 0; i < 40 && a.cur !== 1; i++) { if (a.myTurn) await playTurn(A, a); else await A.aiTurn(a); await tick(); }
      eq([a.cur, a.waitingFor && a.waitingFor.seat, a.waitingFor && a.waitingFor.present, a.players[1].label], [1, 1, false, 'Mensch · weg'], 'the game waits for the absent player');
      const at = a.hash;
      for (let i = 0; i < 5; i++) { await A.aiTurn(a); await tick(); }
      eq(a.hash, at, 'nothing moves while the seat to move is away');
      check(room.snaps.length > 0, 'the room has a snapshot');
      const c = await C.joinGame(a.room.id, room.codes[1]);
      rejoined = c;
      eq([c.me, c.myTurn, c.hash, c.turnNo, c.room.base.n > 0, c.resumed.includes(a.room.id), c.room.check.state], [1, true, a.hash, a.turnNo, true, true, 'ok'], 'the player is back, from the snapshot and the log');
      check(c.summary && Array.isArray(c.summary.lost) && Array.isArray(c.summary.won), 'what changed since the last own command');
      pages.push([C, c]);
      await until(() => a.players[1].present, 'A sees the player again');
    }
    // a spectator comes late and follows
    if (!spectator && away && a.turnNo >= 15) {
      await inStep('before the spectator');
      let asked = null; const probe = hub.client(), join = probe.join.bind(probe); probe.join = (id, what) => { asked = what; return join(id, what); };
      const w = await W.joinGame(a.room.id, null, probe);
      eq(asked, { account: true }, 'without a code the page asks for the seat of his account: on another device he is no spectator of his own game');
      spectator = w;
      eq([w.me, w.room.role, w.hash, w.myTurn, w.room.host], [-1, 'spectator', a.hash, false, false], 'a spectator joins late');
      check(await W.place(w, 0, 1) === 0 && w.error.code === 2, 'a spectator has no commands');
      pages.push([W, w]);
    }
  }
  check(a.winner !== null && down && twice && away && spectator, `a full game in a room (steps ${steps}, down ${down}, twice ${twice}, away ${away}, spectator ${!!spectator})`);
  await inStep('the end');
  eq(pages.map(([, s]) => [s.winner, s.turnNo]), pages.map(() => [a.winner, a.turnNo]), 'the same winner everywhere');
  const cmds = room.log.filter(e => e.kind === 'cmd'), kindsSeen = [...new Set(cmds.map(e => e.data.k))].sort();
  eq(cmds.map(e => e.data.n), cmds.map((_, i) => i), 'the log\'s commands are numbered without a gap');
  console.log('room', a.room.id + ':', room.log.length, 'entries,', cmds.length, 'commands', JSON.stringify(kindsSeen), '| snapshots', room.snaps.length, '| winner seat', a.winner, 'in turn', a.turnNo,
    '| hash', a.hash, 'on', pages.length, 'pages (a player who left and came back from a snapshot, a late spectator)');
  console.log('wire sample:', JSON.stringify(cmds.slice(0, 4).map(e => ({ seq: e.seq, seat: e.seat, kind: e.kind, data: e.data }))));

  // what must not be followed: a command against the rules, and a state that differs
  const [E, F] = [await page('e'), await page('f')];
  for (const bad of ['illegal', 'hash']) {
    const e = await E.newGame({ lot: 0, seed: 99, humans: 2, ai: 1, fresh: true });
    await until(() => e.room.id && e.room.pending === 0, 'the second room');
    const r2 = hub.rooms.get(e.room.id), f = await F.joinGame(e.room.id, r2.codes[1]);
    const own = e.terr.find(t => t.owner === 0), foreign = e.terr.find(t => t.owner !== 0);
    const data = bad === 'illegal' ? { k: 'place', a: [foreign.id, 1], s: 0, n: 0, h: '0' } : { k: 'place', a: [own.id, 1], s: 0, n: 0, h: 'ffffffffffffffff' };
    r2.log.push({ seq: r2.log.length, seat: 0, kind: 'cmd', data });
    hub.deliver(r2);
    await until(() => e.room.stopped && f.room.stopped, bad + ': both pages stop');
    if (bad === 'illegal') check(e.room.error.includes('gegen die Regeln') && f.room.error.includes('gegen die Regeln') && e.hash === f.hash, 'an illegal command from the room stops the game, nothing is guessed');
    else {
      check(e.room.check.state === 'mismatch' && f.room.check.state === 'mismatch' && e.room.error.includes('auseinandergelaufen') && e.room.error.includes('ffffffffffffffff'), 'a differing hash is named, with both hashes');
      await until(() => r2.log.filter(x => x.kind === 'event' && x.data.t === 'desync').length >= 1, 'the mismatch is written into the room');
      const told = r2.log.find(x => x.data.t === 'desync').data;
      check(told.theirs === 'ffffffffffffffff' && told.mine === e.hash && told.n === 0 && told.build === E.BUILD, 'the room\'s note of it: ' + JSON.stringify(told));
      const errorBefore = e.room.error;
      for (let i = 0; i < 5; i++) { await E.aiTurn(e); await tick(2); }
      check(e.room.error === errorBefore && e.room.stopped, 'one message, and the page stays as it is');
    }
    check(await E.place(e, own.id, 1) === 0, 'a stopped page takes no commands');
    E.leaveRoom(e); F.leaveRoom(f);
  }

  // a room goes on under whatever build, as long as the rules are the same; other rules are refused at once (and no
  // page reloads: the layer has no reload at all)
  {
    const Old = await import(GAME + '?b=another-build&client=old');
    Old.useTransport(() => hub.client());
    const o = await Old.joinGame(a.room.id, null);
    eq([Old.BUILD, o.hash, o.turnNo], ['another-build', a.hash, a.turnNo], 'another build goes on with the room');
    Old.leaveRoom(o);
    // a game left in its first turn: the server has no snapshot of it yet, and keeps no word about the build
    const e = await E.newGame({ seed: 4242, ai: 2, fresh: true, growth: 102, cards: 1, even: 0, lot: 0, bond: 0 });      // (as tables began then: site/bots.js FORMER, the old make-up, no bond)
    await until(() => e.room.id && e.room.pending === 0, 'a room');
    check(await E.place(e, e.terr.find(t => t.owner === 0).id, 1) === 1, 'one army placed');
    await until(() => e.room.pending === 0 && !e.room.sending, 'it is in the room');
    const early = hub.rooms.get(e.room.id), hash = e.hash;
    E.leaveRoom(e);
    early.snaps = []; early.log.forEach(x => { if (x.data.t === 'newgame') x.data = { t: 'none' }; }); delete early.config.build;
    early.config.started = Date.now() / 1000; early.config.seats.forEach(x => { if (x.net) { x.version = x.net; delete x.net; delete x.bot; } });
    const back = await Old.joinGame(e.room.id, early.codes[0]);
    eq([back.hash, back.myTurn, back.room.check.state, back.players.map(p => p.net || p.kind)], [hash, true, 'ok', e.players.map(p => p.net || p.kind)], 'a game of a few clicks is resumed');
    Old.leaveRoom(back);
    early.config.rules = 'other-rules';
    let refusedAs = null;
    try { await Old.joinGame(e.room.id, null); } catch (err) { refusedAs = err.old; }
    check(refusedAs && refusedAs.room === e.room.id && refusedAs.text.includes('älteren Spielregeln'), 'other rules: ' + JSON.stringify(refusedAs));
    check(!/location\.reload|sessionStorage/.test(readFileSync(here('../web/static/game-core.js'), 'utf8')), 'the layer never reloads the page');
  }

  // a correspondence game: A plays and goes; B plays and goes without waiting for the computer players; A comes back,
  // its page plays the pending computer turns at once and says what happened meanwhile
  const t1 = await E.newGame({ lot: 0, seed: 77, humans: 2, ai: 2, kind: 'turn', fresh: true });
  await until(() => t1.room.id && t1.room.pending === 0, 'the turn room');
  const r3 = hub.rooms.get(t1.room.id);
  await playTurn(E, t1);
  await until(() => t1.room.pending === 0 && !t1.room.sending, 'A\'s turn is in the room');
  eq([t1.room.kind, t1.myTurn, t1.waitingFor.seat, t1.waitingFor.present], ['turn', false, 1, false], 'a turn room waits for the other player');
  E.leaveRoom(t1);
  const t2 = await F.joinGame(t1.room.id, r3.codes[1]);
  eq([t2.myTurn, t2.room.kind, t2.hash], [true, 'turn', t1.hash], 'B opens the room later: his turn');
  await playTurn(F, t2);
  await until(() => t2.room.pending === 0 && !t2.room.sending, 'B\'s turn is in the room');
  check(['net', 'builtin'].includes(t2.players[t2.cur].kind), 'the computer players are next');
  F.leaveRoom(t2);
  const t3 = await E.joinGame(t1.room.id, r3.codes[0]);
  eq([t3.myTurn, t3.cur, t3.turnNo, t3.room.host], [true, 0, 5, true], 'A comes back: the computer turns are played, it is his turn');
  check(t3.summary && t3.summary.turns >= 3 && t3.summary.lost.every(x => t3.terr[x.terr].owner === x.to) && t3.summary.won.length === 0, 'the summary since the last own turn: ' + JSON.stringify(t3.summary));
  await until(() => t3.room.pending === 0 && !t3.room.sending, 'the computer turns are in the room');
  console.log('turn room', t1.room.id + ': two players in turn, never together;', r3.log.filter(x => x.kind === 'cmd').length, 'commands; back after', t3.summary.turns, 'turns:', t3.summary.lost.length, 'territories lost,', t3.summary.won.length, 'won');
  E.leaveRoom(t3);
}

// === fights, hints, the late start, chat ===
{
  const { Hub } = await import('./roomstub.mjs');
  const hub = new Hub();
  const P = await import(GAME + '?client=p'), Q = await import(GAME + '?client=q');
  P.useTransport(() => hub.client()); Q.useTransport(() => hub.client());
  const s = await P.newGame({ lot: 0, seed: 31, ai: 3, fresh: true, opponents: ['A', 'builtin', 'B'] });
  await until(() => s.room.id, 'the room');
  const front = () => P.owned(s, 0).filter(t => t.adj.some(o => s.terr[o].owner !== 0)).sort((x, y) => y.armies - x.armies)[0];
  // the hint: the computer player's next action, legal, and asking changes nothing
  const h0 = s.hash, hint = await P.suggest(s);
  check(hint && hint.action.k === 'place' && hint.text && hint.why && s.hash === h0 && (await P.suggest(s)) === hint, 'a hint at the start: ' + JSON.stringify(hint));
  eq(await P.place(s, hint.action.terr, hint.action.n), hint.action.n, 'the hint is taken');
  for (let i = 0; i < 6 && s.phase === 'reinforce'; i++) { const h = await P.suggest(s); must(h.action.k === 'place', 'placing hints'); await P.place(s, h.action.terr, h.action.n); }
  eq(s.phase, 'attack', 'the hints place everything');
  const netHint = await P.suggest(s, { net: 'A' }), own = await P.suggest(s);
  check(['attack', 'endPhase'].includes(own.action.k) && ['attack', 'endPhase'].includes(netHint.action.k) && s.hash !== h0, 'attack hints: ' + own.text + ' | Netz A: ' + netHint.text);
  // odds for the buttons, then the fights themselves
  s.terr.forEach(() => {});
  const a = front(), d = a.adj.map(o => s.terr[o]).filter(o => o.owner !== 0).sort((x, y) => y.armies - x.armies)[0];
  const [all, five, once, wear] = [await P.chance(s, a.id, d.id), await P.chance(s, a.id, d.id, { mode: { commit: 5 } }), await P.chance(s, a.id, d.id, { mode: 'once' }), await P.chance(s, a.id, d.id, { mode: 'weardown' })];
  check(all.take >= five.take && five.take >= once.take && wear.take === 0 && all.lossA >= five.lossA && five.lossA <= 5 && all.take > 0 && all.take <= 1, 'odds by mode: ' + JSON.stringify({ a: a.armies, d: d.armies, all, five, once, wear }));
  const before = [a.armies, d.armies], at = actions.length;
  const w = await P.attack(s, a.id, d.id, { mode: 'weardown' });
  check(w && !w.conquered && d.owner !== 0 && d.armies >= 1 && ['weardown', 'cannot'].includes(w.stop) && w.lossA === before[0] - a.armies && w.lossD === before[1] - d.armies, 'wearing down: ' + JSON.stringify(w));
  const c = await P.attack(s, a.id, d.id, { mode: { commit: 3 }, keep: 2, move: 'min' });
  check(c && c.lossA <= 3 && (c.conquered || a.armies >= 2) && ['conquered', 'commit', 'keep', 'cannot'].includes(c.stop), 'three armies at stake: ' + JSON.stringify(c));
  if (!c.conquered && s.phase === 'attack' && a.armies >= 2) await P.attack(s, a.id, d.id, { mode: 'all', move: 'min' });
  const took = s.terr.find(t => t.id === d.id).owner === 0;
  if (took && s.winner === null) {
    // the armies that moved in may still be changed, until the next command
    const total = a.armies + d.armies;
    eq([await P.moveIn(s, total - 1), a.armies, d.armies], [total - 1, 1, total - 1], 'all but one after all');
    eq([await P.moveIn(s, total), s.error.code], [0, 16], 'not more than all but one');
  }
  if (s.phase === 'attack') await P.endAttack(s);
  eq([await P.moveIn(s, 1), s.error.code], [0, 17], 'no change after the next command');
  const fh = await P.suggest(s);
  check(['fortify', 'endTurn'].includes(fh.action.k), 'a hint for the march: ' + fh.text);
  // chat: lines of the room, not of the game
  const seen = [];
  P.chat.onMessage(m => seen.push(m.text));
  const hashBefore = s.hash;
  check(await P.chat.send('Hallo zusammen'), 'a chat line is sent');
  await until(() => seen.length === 1, 'the chat line comes back from the room');
  const q = await Q.joinGame(s.room.id, null);
  eq([s.hash, q.hash, Q.chat.history.map(m => m.text), P.chat.history.length, hub.rooms.get(s.room.id).log.filter(e => e.kind === 'chat').length], [hashBefore, hashBefore, ['Hallo zusammen'], 1, 1], 'chat is not part of the game; a joiner gets its history');
  const sum = P.summary();
  check(sum.room === s.room.id && sum.kindName === 'Live-Partie' && sum.players.length === 4 && sum.players[0].territories === P.owned(s, 0).length && sum.myTurn === s.myTurn && sum.turnNo === s.turnNo, 'the summary for a card');
  P.leaveRoom(s); Q.leaveRoom(q);
  console.log('fights and hints: weardown', w.rolls, 'rolls stop', w.stop, '| commit 3:', c.rolls, 'rolls, lost', c.lossA, 'stop', c.stop, '| odds all/commit5/once', all.take.toFixed(3), five.take.toFixed(3), once.take.toFixed(3), '| hint:', own.text);

  // the spoils (games begun since 2026-12-17): a conquest needs one army, and who drives somebody out may trade at once, with fewer than
  // five cards too, and need not; a game from before: as many as rolled, and no trade in the middle of an attack that is not forced
  const spoiled = [0, 0], least = [0, 0];
  for (let seed = 1; seed <= 60 && !(spoiled[1] && seed > 12); seed++) for (const spoils of [0, 1]) {
    const s = await P.newGame({ lot: 0, seed, ai: 3, opponents: ['builtin'], spoils, room: false, fresh: true, growth: 102, cards: 1 }), strong = () => P.owned(s, 0).filter(t => t.adj.some(o => s.terr[o].owner !== 0)).sort((x, y) => y.armies - x.armies)[0];
    P.setMoveIn(s, 'min');
    for (let n = 0; n < 400 && s.winner === null && s.players[0].alive; n++) {
      if (!s.myTurn) { await P.aiTurn(s); continue; }
      while (s.phase === 'reinforce') { if (s.mustTrade) must(await P.trade(s, P.bestSet(s)) > 0, 'a forced trade'); else await P.place(s, strong().id, Infinity); }
      for (let k = 0; k < 40 && s.phase === 'attack' && s.winner === null; k++) {
        const a = strong(), d = a && a.adj.map(o => s.terr[o]).filter(o => o.owner !== 0 && o.armies < a.armies).sort((x, y) => x.armies - y.armies)[0];
        if (!d) break;
        const r = await P.attack(s, a.id, d.id, { mode: 'all' }); if (!r?.conquered || s.winner !== null) continue;
        if (r.last.a.length > 1) { must(r.last.min === (spoils ? 1 : r.last.a.length) && r.moved === r.last.min, 'the least that moves in: ' + JSON.stringify(r.last)); least[spoils]++; }
        if (r.last.max > r.last.min) await P.moveIn(s, r.last.max);
        if (!s.mustTrade && r.eliminated !== null && P.bestSet(s)) {
          must(s.mayTrade === !!spoils && s.phase === 'attack', 'a set from his cards: may it be traded? ' + [spoils, s.mayTrade, s.phase]);
          if (spoils) { spoiled[1]++; const left = s.hand.length; must(await P.trade(s, P.bestSet(s)) > 0 && s.left > 0 && s.hand.length === left - 3 && s.phase === 'reinforce', 'traded at once'); await P.place(s, strong().id, Infinity); must(s.phase === 'attack' || s.mustTrade, 'the attack goes on'); }
          else { spoiled[0]++; must(await P.trade(s, P.bestSet(s)) === 0 && s.error.code === 8, 'not in an old game'); }
        }
        while (s.mustTrade) must(await P.trade(s, P.bestSet(s)) > 0, 'a forced trade'); while (s.phase === 'reinforce' && s.left > 0) await P.place(s, strong().id, Infinity);
      }
      if (s.winner === null && s.myTurn) { if (s.phase === 'attack') await P.endAttack(s); await P.endTurn(s); }
    }
  }
  check(least[0] > 20 && least[1] > 20 && spoiled[1] > 0, 'the spoils: ' + JSON.stringify({ least, spoiled }));
  console.log('the spoils: conquests with the least moving in', least.join(' old, '), 'new; sets from the beaten: refused in old games', spoiled[0] + ', traded at once in new ones', spoiled[1]);

  // the make-up for late seats (core/src/lib.rs seat_bonus, EVEN): the armies each seat begins with on the world (42 lands, a step is one army);
  // a game begun without `even` as before, a new one with the stronger make-up
  const START = [0, 0, 40, 35, 30, 25, 20], OLD = [[], [], [0, 8], [0, 0, 1], [0, 0, 1, 2], [0, 0, 1, 2, 3], [0, 0, 1, 2, 3, 4]], EVEN = [[], [], [0, 8], [0, 3, 5], [0, 1, 3, 4], [0, 0, 1, 2, 3], [0, 0, 1, 2, 3, 4]];
  for (let players = 2; players <= 6; players++) for (const even of [0, 1]) for (const seed of [3, 4]) {
    const s = await P.newGame({ seed, ai: players - 1, opponents: ['builtin'], even, room: false, fresh: true });
    const got = s.players.map(p => P.owned(s, p.id).reduce((n, t) => n + t.armies, 0)), want = s.players.map(p => Math.max(START[players] + (even ? EVEN : OLD)[players][(p.id - s.cur + players) % players], P.owned(s, p.id).length));
    must(s.config.even === even && s.turnNo <= 1 && JSON.stringify(got) === JSON.stringify(want), `the start armies, ${players} players, even ${even}: ${got} not ${want}`);
  }
  // who has the first turn is drawn; `lot: 0` as it was
  const opens = [0, 0, 0, 0];
  for (let seed = 1; seed <= 80; seed++) opens[(await P.newGame({ seed, ai: 3, opponents: ['builtin'], room: false, fresh: true })).cur]++;
  must(opens.every(n => n > 8) && (await P.newGame({ seed: 7, ai: 3, opponents: ['builtin'], lot: 0, room: false, fresh: true })).cur === 0, 'who begins is drawn: ' + opens);
  console.log('who begins, 80 games of four:', opens.join(', '));
  console.log('the make-up for late seats: as before in old games, the stronger one in new ones');

  // the late start
  const l1 = await P.newGame({ lot: 0, seed: 500, ai: 3, start: 'late', opponents: ['A', 'builtin', 'B'], fresh: true });
  await until(() => l1.room.id && l1.room.pending === 0, 'the late room');
  const L = l1.config.late, r1 = hub.rooms.get(l1.room.id), position = l1.terr.map(t => t.owner + ':' + t.armies).join();
  check(l1.config.start === 'late' && l1.me === L.picked && l1.players[l1.me].human && l1.winner === null && l1.turnNo === L.opening + 1 && l1.players[l1.me].label.includes('Spätphase'), 'a late start: ' + JSON.stringify(L));
  check(L.alive <= 3 || L.total >= 300 || L.opening >= 120, 'its condition holds');
  const ev0 = r1.log.find(e => e.kind === 'event');
  eq([ev0.data.t, ev0.data.start, ev0.data.late.picked, r1.log.filter(e => e.kind === 'cmd').length, r1.log.filter(e => e.kind === 'cmd').at(-1).data.k], ['newgame', 'late', L.picked, L.opening + 1, 'seat'], 'the opening is in the log as computer turns');
  while (!l1.myTurn && l1.winner === null) await P.aiTurn(l1);
  check(l1.myTurn && l1.left > 0 && (await P.place(l1, P.owned(l1, l1.me)[0].id, 1)) === 1, 'the human can act when his seat comes up');
  await until(() => l1.room.pending === 0 && !l1.room.sending, 'sent');
  const l2 = await Q.joinGame(l1.room.id, null);
  eq([l2.hash, l2.turnNo, l2.players[L.picked].kind, l2.terr.map(t => t.armies).join()], [l1.hash, l1.turnNo, 'human', l1.terr.map(t => t.armies).join()], 'a second page reaches the same position from the log');
  P.leaveRoom(l1); Q.leaveRoom(l2);
  const again = await P.newGame({ lot: 0, seed: 500, ai: 3, start: 'late', opponents: ['A', 'builtin', 'B'], fresh: true, room: false });
  eq([again.config.late, again.terr.map(t => t.owner + ':' + t.armies).join()], [L, position], 'the same seed, the same late position');
  // what it produces, over many seeds and the three choices; really large armies; a start position
  const stats = { normal: [], big: [] };
  for (let seed = 1; seed <= 150; seed++) for (const kind of ['normal', 'big']) {
    const g = await P.newGame({ seed, ai: 3 + seed % 3, start: 'late', opponents: ['A', 'builtin', 'B'], late: { seat: ['strong', 'mid', 'weak'][seed % 3], ...(kind === 'big' ? { stack: 100 } : {}) }, fresh: true, room: false, growth: 102, cards: 1 });
    const z = g.config.late;
    must(g.winner === null && g.players[g.me].alive && z.alive >= 2, 'a live game after the opening, seed ' + seed);
    must(z.rank === (z.seat === 'strong' ? 1 : z.seat === 'weak' ? z.alive : Math.floor(z.alive / 2) + 1), 'the seat by rank, seed ' + seed);
    stats[kind].push([z.alive, z.total, z.largest, z.opening]);
    checks++;
  }
  const med = (list, i) => { const v = list.map(x => x[i]).sort((x, y) => x - y); return v[0] + '/' + v[v.length >> 1] + '/' + v[v.length - 1]; };
  for (const kind of ['normal', 'big']) console.log('late start', kind + ', 150 seeds (min/median/max): players alive', med(stats[kind], 0), '| armies on the board', med(stats[kind], 1), '| largest stack', med(stats[kind], 2), '| opening turns', med(stats[kind], 3));
  check(stats.big.filter(x => x[2] >= 100).length >= 120, 'the big start has a stack of 100 in most games');
  const M = await import(GAME + '?map=mittelmeer&client=late');
  const m1 = await M.newGame({ seed: 8, start: 'late', opponents: ['A', 'builtin', 'B'], fresh: true, room: false });
  check(m1.mode === 'scenario' && m1.config.late && m1.winner === null && !m1.players[m1.me].neutral && m1.players[m1.me].human, 'a late start from a historical start position: ' + JSON.stringify(m1.config.late));
}

// === growth ===
{ // a new game's continents and sets grow as site/bots.js BONUS says; the page's own sum is the core's
  const s = await G.newGame({ ai: 3, seed: 77, human: false, room: false });
  eq([s.config.growth, s.config.cards, s.config.levy].join(), '101,3,0', 'a new game grows');
  let seen = 0;
  for (let i = 0; i < 400 && s.winner === null; i++) {
    await G.aiTurn(s);
    for (const p of s.players) {
      if (!p.alive) continue;
      const own = G.owned(s, p.id).length, conts = G.CONTINENTS.map((_, c) => c).filter(c => G.ownsContinent(s, p.id, c));
      if (conts.length) seen++;
      eq(G.reinforcements(s, p.id), Math.max(3, Math.floor(own / 3)) + conts.reduce((n, c) => n + G.continentBonus(s, c), 0), 'the bonus of round ' + Math.ceil(s.turnNo / s.players.length));
    }
  }
  check(seen > 5, 'continents were held: ' + seen);
  // every choice of a table, with nets at it: the page's sums (site/bonus.js) are the core's, turn after turn
  let held = 0, sets = 0;
  const LEVIES = Object.values(CHOICES.levy).flat();
  for (const growth of Object.values(CHOICES.growth).flat()) for (const cards of [0, ...Object.values(CHOICES.cards).flat()]) {
    const s = await G.newGame({ ai: 4, seed: 300 + growth * 7 + cards, human: false, room: false, opponents: ['pip', 'juno', 'rook', 'atlas'], growth, cards, levy: LEVIES[(growth + cards) % 7], fresh: true });
    for (let i = 0; i < 160 && s.winner === null; i++) {
      await G.aiTurn(s);
      if (s.winner !== null) break;
      must(s.setValue === setWorth(cards, s.trades, growth, s.round), `the next set: growth ${growth} cards ${cards} trades ${s.trades} round ${s.round}: ${s.setValue}`);
      if (s.trades) sets++;
      for (const p of s.players) {
        const conts = p.alive ? G.CONTINENTS.filter((_, c) => G.ownsContinent(s, p.id, c)) : [];
        if (!conts.length) continue;
        held++;
        must(p.plus === levied(G.owned(s, p.id).length, s.config.levy, s.round) + conts.reduce((n, c) => n + grown(c.bonus, growth, s.round), 0), `the bonus: growth ${growth} round ${s.round}`);
      }
    }
    checks++;
  }
  check(held > 500 && sets > 1000, 'continents and sets in every kind of table: ' + held + ' ' + sets);
  eq([1, 10, 20].map(n => [101, 102, 103, 3, 10, 20].map(g => grown(5, g, n - 1)).join()), ['5,5,5,5,5,5', '6,9,14,7,12,26', '8,14,24,9,31,160'], 'a continent worth 5 in the rounds 1, 10, 20');
  eq([1, 5, 10].map(n => [3, 1, 4, 103, 110, 120].map(c => setWorth(c, n - 1)).join()), ['2,4,5,5,5,5', '4,15,25,6,7,10', '6,40,50,7,12,26'], 'the first, fifth, tenth set');
}

// === worker ===
// the same layer with the core in a worker thread (the page's way), and what the page's own part of a game costs
{
  const perf = async (X, label) => {
    X.CORE.reset();
    const t = performance.now();
    let same = 0;
    for (const want of fixture('nets-1-60.txt').slice(0, 20)) {
      const s = await X.newGame({ ai: 4, human: false, seed: Number(want[0]), opponents: ['builtin', 'A', 'builtin', 'B'], fresh: true, growth: 0, cards: 1, spoils: 0, even: 0, lot: 0 });
      let n = 0;
      while (s.winner === null && n < 6000) { await X.aiTurn(s); n++; }
      if ([String(s.winner), String(n), String(s.trades), await X.stateHash(s)].join() === want.slice(2).join()) same++;
    }
    console.log(label + ': core on the', X.CORE.mode === 'worker' ? 'worker thread' : 'main thread', '| 20 four-player games with nets identical to the native core:', same,
      '| the page\'s own work:', X.CORE.calls, 'pieces, longest', X.CORE.maxMs.toFixed(2), 'ms (' + X.CORE.maxOp + '), mean', (X.CORE.totalMs / X.CORE.calls).toFixed(3), 'ms, over 8.3 ms:', X.CORE.slow, '| wall', (performance.now() - t).toFixed(0), 'ms');
    check(same === 20, label + ': the same games');
  };
  const Wk = await import(GAME + '?worker=1&client=wk');
  check(Wk.CORE.mode === 'worker' && Wk.CORE.worker === true && G.CORE.mode === 'main', 'the core runs in a worker thread when asked');
  await perf(Wk, 'worker');
  await perf(G, 'own thread');
}
console.log('OK:', checks, 'checks,', (performance.now() - t0).toFixed(0), 'ms');
process.exit(0);

