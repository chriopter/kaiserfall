// led_two.mjs -- one player, the same game open twice (two windows, or a computer and a telephone), in a room the server leads. What is done in one
// stands in the other within two seconds; what both do at once is done one after the other as far as the rules allow, what is not done is said;
// no fight is fought twice; two presses of "on" are one step on; after a reload both show the same.
//
//   BASE=<a test server with BOLLWERK_LED=on> [DELAY=0: up to so many ms each way] [ROUNDS=40] node tests/led_two.mjs
import { RoomClient } from '../web/static/site/room.js';
import { EDITION } from '../web/static/maps/edition.js';
const BASE = process.env.BASE || 'http://127.0.0.1:8788', DELAY = Number(process.env.DELAY || 0), ROUNDS = Number(process.env.ROUNDS || 40);
let checks = 0, ip = Math.floor(Math.random() * 1e6); const sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, t) => { checks++; if (!c) { console.error('FAILED: ' + t); process.exit(1); } };
const until = async (fn, t, ms = 20000, more) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) ok(false, 'in time: ' + t + (more ? ' ' + JSON.stringify(more()) : '')); await sleep(5); } checks++; return Date.now() - t0; };
const sent = [];                                                // every wish that went out, once for each batch
const fetcher = async (url, opt = {}) => { ip++; if (DELAY) await sleep(Math.random() * DELAY); if (url.endsWith('/act')) { const b = JSON.parse(opt.body); if (!sent.some(x => x.batch === b.batch)) sent.push({ batch: b.batch, list: b.list }); }
  const r = await fetch(url, { ...opt, headers: { ...opt.headers, 'CF-Connecting-IP': `10.${ip >> 16 & 63}.${ip >> 8 & 255}.${ip & 255}` } }); if (DELAY) await sleep(Math.random() * DELAY); return r; };
const client = () => new RoomClient({ base: BASE, fetch: fetcher, wait: 10, beatMs: 3000, pollMs: 100 }), layer = t => import(`../web/static/game-core.js?map=welt&edition=${EDITION}&t=${t}`);
const G = await layer('a'); let H = await layer('b');
const a = await G.newGame({ ai: 2, opponents: ['nova', 'juno'], growth: 3, cards: 1, name: 'Ada', transport: client(), start: 'normal', fresh: true }), id = a.room.id, code = a.room.T.code;
let b = await H.joinGame(id, code, client()); ok(a.led && b.led && a.me === b.me, 'one seat, two windows');
const board = s => JSON.stringify([s.terr.map(t => [t.owner, t.armies]), s.cur, s.turnNo, s.corePhase, s.left, s.hand.map(c => c.card)]);
const quiet = async t => { for (const t0 = Date.now(); [a, b].some(s => s.winner === null && (!s.myTurn || s.led.steps.length)) || a.led.n !== b.led.n;) { ok(Date.now() - t0 < 60000, 'the others play: ' + t); await Promise.all([[G, a], [H, b]].map(([X, s]) => (s.myTurn && !s.led.steps.length ? sleep(10) : X.aiTurn(s)))); } await until(() => [a, b].every(s => !s.led.ahead.length && !s.led.sending && !s.led.steps.length), 'quiet: ' + t, 20000, () => [a, b].map(s => ({ n: s.led.n, ahead: s.led.ahead.map(w => [w.it, w.batch]), sending: s.led.sending, steps: s.led.steps.map(d => [d.n, d.k, d.own]), missed: s.led.missed.length, my: s.myTurn, cur: s.cur, turn: s.turnNo, winner: s.winner, phase: s.corePhase, error: s.error }))); await until(() => a.led.n === b.led.n && board(a) === board(b), 'both windows the same: ' + t + ' ' + JSON.stringify([a.led.n, b.led.n, a.corePhase, b.corePhase, a.left, b.left])); };
const steps = async () => (await (await fetcher(`${BASE}/api/rooms/${id}/log?kinds=cmd&after=-1`)).json()).entries.map(e => ({ seat: e.seat, ...e.data }));
const told = s => { const e = s.error; s.error = null; return e; };
/** what is in the log once and only once: every wish that was sent and done */
const once = async t => { const all = (await steps()).filter(x => x.q), by = new Map(); for (const x of all) by.set(x.q, (by.get(x.q) || 0) + 1); for (const [q, n] of by) { const w = sent.find(x => x.batch === q); ok(w && n <= w.list.length, `${t}: batch ${q} done ${n} times, asked for ${w?.list.length}`); } };
const own = s => G.owned(s, s.me), waits = [];

await quiet('the start');
// (1) one window's order in the other one, while it is his turn in both
if (a.mayTrade && G.bestSet(a)) await G.trade(a);
{ const t = own(a)[0].id, n = a.terr[t].armies; ok(await G.place(a, t, 1) === 1, 'placed'); waits.push(await until(() => b.terr[t].armies === n + 1, 'seen in the other window', 2000)); }
await quiet('one after the other');
// (2) both at once
{ const la = a.left, [x, y] = own(a).map(t => t.id), nx = a.terr[x].armies, ny = a.terr[y].armies; ok(la >= 2, 'armies left'); const r = await Promise.all([G.place(a, x, 1), H.place(b, y, 1)]); await quiet('two placed at once'); ok(r.join() === '1,1' && a.terr[x].armies === nx + 1 && a.terr[y].armies === ny + 1 && a.left === la - 2, `both count: ${r} ${la} -> ${a.left}`); ok(!told(a) && !told(b), 'nobody is told off'); }
// a fight in the one is on the board of the other
{ if (a.left) await G.place(a, own(a).find(t => t.adj.some(o => a.terr[o].owner !== a.me)).id, Infinity); const c = own(a).filter(t => t.armies > 1).flatMap(t => t.adj.filter(o => G.canAttack(a, t.id, o)).map(o => [t.id, o]))[0]; const n = a.led.n; if (c) { ok(await G.attack(a, ...c, { mode: 'all' }), 'fought'); waits.push(await until(() => b.led.n > n && !b.led.steps.length && JSON.stringify(b.terr[c[0]].armies) === JSON.stringify(a.terr[c[0]].armies), 'the fight in the other window', 2000)); } await quiet('a fight'); }
// the same attack clicked in both: two orders, each thrown for once, or the second one is told why not
{ const c = own(a).filter(t => t.armies > 1).flatMap(t => t.adj.filter(o => G.canAttack(a, t.id, o)).map(o => [t.id, o]))[0], n = a.led.n; if (c) { const r = await Promise.all([G.attack(a, ...c), H.attack(b, ...c)]); await quiet('both attack'); const e = [told(a), told(b)].filter(Boolean).length; ok(a.led.n - n === r.filter(Boolean).length && r.filter(Boolean).length + e === 2, `two orders: ${r.filter(Boolean).length} fought, ${e} told, ${a.led.n - n} steps`); } }
// (3) both press "on": attack -> fortify, not further
{ const no = a.turnNo; await Promise.all([G.endAttack(a), H.endAttack(b)]); await quiet('both on'); ok(a.corePhase === 2 && a.turnNo === no, `one step on, not two: phase ${a.corePhase}, turn ${no} -> ${a.turnNo}`); told(a); told(b);
  await Promise.all([G.endTurn(a), H.endTurn(b)]); await until(() => !a.led.sending && !b.led.sending, 'sent'); await quiet('both end the turn'); const mine = (await steps()).filter(x => x.seat === a.me && x.k === 'turn'); ok(mine.length === 1, 'the turn is ended once: ' + mine.length); told(a); told(b); }

await quiet('the next turn'); if (a.mayTrade && G.bestSet(a)) await G.trade(a), await quiet('traded');
// more than there is: the one counts, the other is told
{ const t = own(a).map(t => t.id), all = a.left; const r = await Promise.all([G.place(a, t[0], all), H.place(b, t[1], all)]); await quiet('all of them twice'); ok(a.corePhase === 1 && a.left === 0, 'placed once'); const e = [told(a), told(b)].filter(Boolean); ok(e.length === 1 && e[0].text, 'one is told why: ' + JSON.stringify(e)); void r; }

// everything at once, at random, for many rounds
let x = 12345, done = 0, refused = 0, moved = 0, both = 0; const rnd = n => { x = x * 1103515245 + 12345 & 0x7fffffff; return (x >> 8) % n; };
async function some(X, s) {
  const mine = X.owned(s, s.me);
  if (!s.myTurn) return; if (s.mayTrade && X.bestSet(s)) return X.trade(s);
  if (s.phase === 'reinforce') return X.place(s, mine[rnd(mine.length)].id, 1 + rnd(3));
  if (s.phase === 'attack') { const all = mine.filter(t => t.armies > 2).flatMap(t => t.adj.filter(o => X.canAttack(s, t.id, o)).map(o => [t.id, o])); if (!all.length || !rnd(9)) return X.endAttack(s);
    const [f, t] = all[rnd(all.length)], r = await X.attack(s, f, t, { mode: rnd(3) ? 'all' : 'once', move: 'min' });
    if (r?.conquered && r.last.max > r.last.min) { const n = await X.moveIn(s, r.last.max); if (n) moved++; else if (!s.error) ok(false, 'moving on failed without a word'); }
    return r; }
  return rnd(2) ? X.endTurn(s) : (async () => { const f = mine.find(t => t.movable > 0 && X.reachable(s, t.id).size); return f ? X.fortify(s, f.id, [...X.reachable(s, f.id)][0], 1) : X.endTurn(s); })();
}
for (let r = 0; r < ROUNDS && a.winner === null; r++) {
  await quiet('round ' + r); if (a.winner !== null) break;
  const before = a.led.n, [p, q] = await Promise.all([some(G, a), rnd(4) ? some(H, b) : null]); done++; void p; void q;
  await until(() => [a, b].every(s => !s.led.ahead.length && !s.led.sending), 'answered'); if (a.led.n - before > 1) both++; for (const s of [a, b]) { const e = told(s); if (e) { refused++; ok(e.text, 'in words: ' + JSON.stringify(e)); } ok(!s.room.stopped, 'nobody stops: ' + s.room.error); }
}
if (a.winner === null) await quiet('the end'); await once('all');
// the conquest moves on, alone in one window, again and again (Ctrl and Shift held)
for (let k = 0; k < 30 && a.winner === null; k++) { await quiet('moving on'); if (a.phase === 'reinforce') { if (a.mustTrade) await G.trade(a); await G.place(a, own(a).find(t => t.adj.some(o => a.terr[o].owner !== a.me)).id, Infinity); continue; }
  const c = a.phase === 'attack' && own(a).filter(t => t.armies > 4).flatMap(t => t.adj.filter(o => G.canAttack(a, t.id, o)).map(o => [t.id, o]))[0]; if (!c) { a.phase === 'attack' ? await G.endAttack(a) : await G.endTurn(a); continue; }
  const f = await G.attack(a, ...c, { mode: 'all', move: 'min' }); if (f?.conquered && f.last.max > f.last.min) { const n = await G.moveIn(a, f.last.max); ok(n === f.last.max, 'all move on: ' + JSON.stringify([n, f.last, a.error])); await quiet('moved'); ok(a.terr[c[0]].armies === 1, 'and stay there: ' + a.terr[c[0]].armies); moved++; } }
// one by one: both windows send one more after the conquest, again and again; every click is an army or a word
{ let k = 0, plus = 0; for (let i = 0; i < 60 && k < 4 && a.winner === null; i++) { await quiet('one by one'); if (a.phase === 'reinforce') { if (a.mustTrade) await G.trade(a); else await G.place(a, own(a).find(t => t.adj.some(o => a.terr[o].owner !== a.me)).id, Infinity); continue; }
  const c = a.phase === 'attack' && own(a).filter(t => t.armies > 7).flatMap(t => t.adj.filter(o => G.canAttack(a, t.id, o)).map(o => [t.id, o]))[0]; if (!c) { a.phase === 'attack' ? await G.endAttack(a) : await G.endTurn(a); continue; }
  const f = await G.attack(a, ...c, { mode: 'all', move: 'min' }); if (!f?.conquered || f.last.max < 5 || a.phase !== 'attack') continue;
  ok(f.last.min === 1 && a.terr[c[1]].armies === 1, 'one army moves in: ' + JSON.stringify(f.last));
  const r = await Promise.all([2, 3, 4].map(n => G.moveIn(a, n))); await quiet('three quick clicks'); ok(r.join() === '2,3,4' && a.terr[c[1]].armies === 4 && !told(a), 'three quick clicks, three armies: ' + r + ' ' + a.terr[c[1]].armies); plus += 3; k++; }
  ok(a.winner !== null || k > 0, 'a conquest to follow'); console.log(`one by one: ${k} conquests, ${plus} clicks, ${plus} armies`); }
// who has driven somebody out trades at once, in the middle of the attack, with three cards (HELP: tests/led_craft.py beside the test server)
if (process.env.HELP) for (let k = 0; k < 3; k++) {
  let A2 = await G.newGame({ ai: 2, opponents: ['nova', 'juno'], growth: 3, cards: 1, name: 'Ada', transport: client(), start: 'normal', fresh: true }), rid = A2.room.id; let B2;
  while (!A2.myTurn) await G.aiTurn(A2); await until(() => !A2.led.ahead.length && !A2.led.sending, 'ready'); const adj = A2.terr.flatMap(t => t.adj.filter(o => o > t.id).map(o => [t.id, o]));
  const q = await (await fetch(`${process.env.HELP}/?do=beute&room=${rid}&seat=${A2.me}&adj=${encodeURIComponent(JSON.stringify(adj))}`)).json(), from = q.from, to = q.to;
  // the pages do not know yet what was changed behind their back: the first wish brings it
  const st = A2.led; st.send([from, to, 2, 0, 0, -3], 'attack', () => {}); await until(() => !st.ahead.length && !st.sending, 'the attack'); const key = A2.room.T.code; G.leaveRoom(A2); A2 = await G.joinGame(rid, key, client());
  B2 = await H.joinGame(rid, A2.room.T.code, client()); const pair = [[G, A2], [H, B2]], still = async t => { await until(() => pair.every(([, s]) => !s.led.ahead.length && !s.led.sending), t); for (let i = 0; i < 8; i++) { await Promise.all(pair.map(([X, s]) => (s.led.steps.length ? X.aiTurn(s) : 0))); await sleep(40 + DELAY); } await until(() => A2.led.n === B2.led.n && board(A2) === board(B2), t + ': both the same ' + board(A2).slice(-80) + board(B2).slice(-80)); };
  await still('driven out'); for (const [X, s] of pair) ok(s.corePhase === 1 && s.hand.length === 3 && s.mayTrade && !s.mustTrade && X.bestSet(s), 'three cards, he may trade: ' + JSON.stringify([s.corePhase, s.hand.length, s.mayTrade, s.mustTrade]));
  const n = A2.led.n, r = k ? await Promise.all(pair.map(([X, s]) => X.trade(s))) : [await G.trade(A2)]; await still('traded'); const said = pair.map(([, s]) => told(s)).filter(Boolean);
  ok(A2.led.n === n + 1 && A2.hand.length === 0 && A2.left > 0 && A2.corePhase === 1, 'traded once, in the attack: ' + JSON.stringify([A2.led.n - n, A2.hand.length, A2.left, A2.corePhase])); ok(!k || said.length === 1 && said[0].text, 'the other window is told: ' + JSON.stringify([r, said]));
  const l = A2.left, had = A2.terr[to].armies; await Promise.all([G.place(A2, to, 1), H.place(B2, to, 1)]); await still('both place'); ok(A2.left === l - 2 && A2.terr[to].armies === had + 2, 'both placed one'); await G.place(A2, to, Infinity); await still('the rest'); ok(A2.phase === 'attack' && A2.left === 0, 'and the attack goes on');
  console.log(`the spoils ${k + 1}: traded for ${l} armies in the middle of the attack${k ? ', asked for in both windows, done once, said: ' + said[0].text : ''}`); G.leaveRoom(A2); H.leaveRoom(B2);
}
// (4) a reload
H.leaveRoom(b); H = await layer('c'); b = await H.joinGame(id, code, client()); await quiet('after a reload the same');
waits.sort((p, q) => p - q); console.log(`led_two: ${checks} checks passed; seen in the other window after ${waits.join(', ')} ms; ${done} times at random, ${both} times more than one step, ${refused} told why not, ${moved} times moved on, turn ${a.turnNo}${a.winner !== null ? ', finished' : ''}`); process.exit(0);
