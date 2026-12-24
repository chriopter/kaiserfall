// clock_games.mjs -- the clock of a live game and the teams through two browsers' clients (web/static/game-core.js, site/room.js)
// against a server with its referee: who lets his time run out has his turn ended by the rules, who does it twice is played for,
// whoever does something is back; sides win together, give up together.
//
//   BASE=<a test server with its referee, BOLLWERK_CLOCK_TEST=1 (the clock's choices may be a few seconds)> node tests/clock_games.mjs
import { RoomClient } from '../web/static/site/room.js';
import { EDITION } from '../web/static/maps/edition.js';

const BASE = process.env.BASE || 'http://127.0.0.1:18480';
let checks = 0, ip = 0;
const ok = (c, text) => { checks++; if (!c) { console.error('FAILED: ' + text); process.exit(1); } console.log('  ok', text); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, text, ms = 20000) => { for (const t = Date.now(); !(await fn());) { if (Date.now() - t > ms) ok(false, 'in time: ' + text); await sleep(20); } ok(true, text); };
const refused = [];
const fetcher = async (url, opt = {}) => {
  ip++;
  const r = await fetch(url, { ...opt, headers: { ...opt.headers, 'CF-Connecting-IP': `10.${2 + (ip >> 16 & 63)}.${ip >> 8 & 255}.${ip & 255}` } });
  if (r.status === 409) { const d = await r.clone().json(); if (d.error === 'refused') refused.push(d.reason); }
  return r;
};
const client = () => new RoomClient({ base: BASE, fetch: fetcher, wait: 5, beatMs: 500, pollMs: 100 });
const post = async (path, body) => { const r = await fetcher(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, d: await r.json() }; };
const room = async id => (await fetcher(BASE + '/api/rooms/' + id)).json();
const layer = tag => import(`../web/static/game-core.js?map=welt&edition=${EDITION}&t=${tag}`);
const G = await layer('a'), H = await layer('b');

/** a table of two people and computers, set up and begun as the pages do it */
async function table(rules, bots, teams) {
  const made = await post('/api/rooms', { lobby: true, kind: 'live', map: 'welt', mode: 'random', bots, name: 'Ada' }), id = made.d.room.id, ada = made.d.you.code;
  const bea = (await post(`/api/rooms/${id}/join`, { join: true, name: 'Bea' })).d.code;
  const set = await post(`/api/rooms/${id}/setup`, { code: ada, kind: 'live', map: 'welt', mode: 'random', bots, ...rules });
  if (set.status !== 200) ok(false, 'the table takes the rules: ' + JSON.stringify(set.d));
  const seats = [{ kind: 'human', from: 0 }, { kind: 'human', from: 1 }, ...bots.map(b => ({ kind: 'net', net: b, bot: b, name: b }))].map((s, i) => (teams ? { ...s, team: teams[i] } : s));
  const st = await post(`/api/rooms/${id}/start`, { code: ada, seats });
  if (st.status !== 200) ok(false, 'it starts: ' + JSON.stringify(st.d));
  const a = await G.joinGame(id, ada, client()), b = await H.joinGame(id, bea, client());
  return { id, ada, bea, a, b, conf: st.d.room.config };
}
/** the pages' loops: everybody plays what is the others'; what(G, s) plays the own turn */
function loops(t, what) {
  let on = true;
  for (const [X, s] of [[G, t.a], [H, t.b]]) (async () => {
    while (on) {
      if (s.winner !== null || s.room.stopped) return;
      if (s.myTurn && !X.sitsOut(s)) { X.ready(s); await what(X, s); await sleep(20); } else { await X.aiTurn(s); await sleep(5); }
    }
  })().catch(e => ok(false, 'a page\'s loop: ' + e.stack));
  return () => { on = false; };
}
/** the next step as the built-in player would do it */
async function play(X, s) {
  const k = (await X.suggest(s))?.action; if (!k) return;
  if (k.k === 'attack' && X.ally(s, s.me, s.terr[k.to].owner)) ok(false, 'the hint attacks an ally');
  if (k.k === 'trade') await X.trade(s, k.set); else if (k.k === 'place') await X.place(s, k.terr, k.n); else if (k.k === 'attack') await X.attack(s, k.from, k.to, { mode: 'all', move: 'all' }); else if (k.k === 'fortify') await X.fortify(s, k.from, k.to, k.n); else if (k.k === 'endTurn') await X.endTurn(s); else await X.endAttack(s);
}

// === the clock ===
{
  const t = await table({ clock: 3 }, ['nova']);
  ok(t.conf.clock === 3 && t.conf.rounds === 1 && !t.conf.teams, 'the table\'s clock is in the game');
  let asleep = true;
  const stop = loops(t, async (X, s) => { if (X === G && asleep) { X.ready(s); return; } await play(X, s); });
  await until(() => t.a.clock?.seat === 0 && t.b.clock?.seat === 0, 'both pages know whose seconds run');
  const left = G.timeLeft(t.a);
  ok(left > 0 && left <= 3000, 'and how many: ' + left);
  const before = t.a.terr.filter(x => x.owner === 0).reduce((n, x) => n + x.armies, 0), plus = t.a.left;
  await until(() => t.a.turnNo > 1 && t.b.turnNo > 1, 'his time is up: the other one\'s page ends his turn', 12000);
  ok(t.a.terr.filter(x => x.owner === 0).reduce((n, x) => n + x.armies, 0) >= before + plus - 3 || t.a.turnNo > 2, 'what he had left to place is placed');
  ok(!t.a.room.stopped && !t.b.room.stopped, 'nobody is out of step: ' + t.a.room.error + t.b.room.error);
  await until(() => t.b.players[0].idle && t.a.players[0].idle, 'a second time: the computer plays for him', 30000);
  const at = t.b.turnNo;
  await until(() => t.b.turnNo > at + 4, 'and the game goes on quickly', 12000);
  asleep = false;
  G.awake(t.a);
  await until(() => !t.b.players[0].idle, 'he does something: he is back');
  const turn = t.a.turnNo;
  await until(() => t.a.turnNo > turn + 5 && !t.a.players[0].idle, 'and plays on', 25000);
  stop(); G.leaveRoom(t.a); H.leaveRoom(t.b);
}
{
  // a break holds the clock
  const t = await table({ clock: 3 }, ['pip', 'juno']), stop = loops(t, play);
  await until(() => t.b.turnNo > 4, 'another game');
  stop(); await sleep(400);
  await G.rest(t.a, 'ask'); await H.rest(t.b, 'yes');
  await until(() => G.resting(t.a) && H.resting(t.b) && t.b.clock && !t.b.clock.ends, 'a break: the clock stands still');
  const no = t.b.turnNo; await sleep(6000);
  ok(t.b.turnNo === no && G.timeLeft(t.a) === null, 'as long as it lasts');
  const again = loops(t, play);
  await G.rest(t.a, 'go');
  await until(() => t.b.turnNo > no + 3, 'and the game goes on after it', 20000);
  again();
  // one leaves: nobody waits, no clock; the other one is not chased
  H.leaveRoom(t.b);
  await until(async () => !(await room(t.id)).seats[1].present, 'one has left');
  await until(() => !t.a.clock?.ends, 'alone there: no clock runs', 8000);
  G.leaveRoom(t.a);
  const r = await room(t.id), state = (await post(`/api/rooms/${t.id}/log`, { code: t.ada, base: 0, batch: 9e15, entries: [{ kind: 'cmd', seat: 1, data: {} }] })).d;
  ok(r.state !== 'finished' && state.error, 'and nobody may play for him before his minute is over');
  if (refused.at(-1) === 'the server leads this room') refused.pop();      // that one, in a room the server leads
}

// === teams ===
{
  const t = await table({ sides: 2, team: { h0: 0, h1: 0 }, clock: 0 }, ['nova', 'atlas-2'], [0, 1, 0, 1].map((x, i) => [0, 0, 1, 1][i]));
  ok(JSON.stringify(t.conf.teams) === '[0,0,2,2]' && t.conf.sides === 2, 'the sides by their first seats: ' + JSON.stringify(t.conf.teams));
  ok(t.a.players.map(p => p.side).join() === '1,1,2,2' && G.ally(t.a, 0, 1) && !G.ally(t.a, 0, 2), 'the pages know them');
  let own = 0, tried = 0;
  const stop = loops(t, async (X, s) => {
    for (const x of s.terr) for (const o of x.adj) if (x.owner === s.me && s.terr[o].owner !== s.me && X.ally(s, s.me, s.terr[o].owner)) { own++; if (X.canAttack(s, x.id, o)) ok(false, 'nobody attacks his own side'); }
    tried++; await play(X, s);
  });
  await until(() => t.a.winner !== null && t.b.winner !== null, 'a game of two sides to its end', 240000);
  stop();
  await until(async () => (await room(t.id)).state === 'finished', 'the server has its end');
  const r = await room(t.id);
  ok(r.winner === t.a.winner && [0, 1].every(p => G.victor(t.a, p) === G.victor(t.a, 0)) && own > 0 && tried > 0, `both of a side have won or lost together (winner ${r.winner}, turn ${t.a.turnNo})`);
  const rank = (await (await fetcher(BASE + '/api/rank')).json()).humans, won = G.victor(t.a, 0) ? 1 : 0;
  ok(r.seats.slice(0, 2).every(p => rank.find(x => x.who === p.name)?.wins === won), 'and so says the ranking: ' + JSON.stringify(rank));
  // the same people again: the same sides
  const next = await post(`/api/rooms/${t.id}/again`, { code: t.bea }), n1 = (await room(next.d.room)).config;
  await post(`/api/rooms/${t.id}/again`, { code: t.ada });
  const n2 = (await room(next.d.room)).config;
  ok(n1.sides === 2 && n1.lobby && n2.team.h0 === 0 && n2.team.h1 === 0 && Object.values(n2.team).filter(x => x === 1).length === 2, 'the next table has the same sides: ' + JSON.stringify(n2.team));
  G.leaveRoom(t.a); H.leaveRoom(t.b);
}
{
  const t = await table({ sides: 2 }, ['nova', 'juno'], [0, 1, 0, 1]);
  await post(`/api/rooms/${t.id}/giveup`, { code: t.ada });
  ok((await room(t.id)).state !== 'finished', 'one gives up: the other side is still played by somebody');
  await post(`/api/rooms/${t.id}/giveup`, { code: t.bea });
  const r = await room(t.id);
  ok(r.state === 'finished' && r.winner === 2, 'the last one gives up: the other side has won, not his own computer: ' + r.winner);
  for (const [k, bad] of [['clock', { clock: 7 }], ['sides', { sides: 5 }], ['team', { sides: 2, team: { h0: 9 } }]]) {
    const m = await post('/api/rooms', { lobby: true, map: 'welt', name: 'X' });
    ok((await post(`/api/rooms/${m.d.room.id}/setup`, { code: m.d.you.code, map: 'welt', ...bad })).status === 400, 'no nonsense: ' + k);
  }
  const m = await post('/api/rooms', { lobby: true, map: 'welt', name: 'X' });
  ok((await post(`/api/rooms/${m.d.room.id}/start`, { code: m.d.you.code, seats: [{ kind: 'human', from: 0, team: 1 }, { kind: 'net', net: 'nova', bot: 'nova', team: 1 }] })).status === 400, 'one side alone is no game');
}
ok(!refused.length, 'nothing was refused: ' + refused);
console.log(`clock and teams: ${checks} checks passed`);
process.exit(0);
