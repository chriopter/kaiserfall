// led_games.mjs -- the browser's client in rooms the server leads (server.py "led rooms"): whole games on every map with everything a
// table can choose, through web/static/game-core.js, led.js and site/room.js; two people and a spectator; a line that breaks; the server
// killed in the middle of a turn.
//
//   BASE=<a test server, BOLLWERK_AWAY_S=3 BOLLWERK_PRESENT_S=2 BOLLWERK_SWEEP_S=0.5> node tests/led_games.mjs [games | sides | people | edges]
import { levied } from '../web/static/site/bonus.js';
import { RoomClient } from '../web/static/site/room.js';
import { world } from './world.mjs';
import { BOTS } from '../web/static/site/bots.js';
import { EDITION } from '../web/static/maps/edition.js';

const BASE = process.env.BASE || 'http://127.0.0.1:18480', what = process.argv[2] || '';
const ONLY = process.env.MAPS?.split(',');      // MAPS=zufall,zufall: only these; 'zufall' is each time another world (world.mjs)
let checks = 0, ip = 0;
const ok = (c, text) => { checks++; if (!c) { console.error('FAILED: ' + text); process.exit(1); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, text, ms = 20000) => { for (const t = Date.now(); !(await fn());) { if (Date.now() - t > ms) ok(false, 'in time: ' + text); await sleep(10); } ok(true, text); };
const refused = [], net = { delay: 0, down: false, lose: 0, deny: 0, held: null };
/** every request from another address (the limits are not the subject here); the line may be slow, down, or lose an answer */
const fetcher = async (url, opt = {}) => {
  ip++;
  if (net.delay) await sleep(net.delay);
  if (net.down) throw new Error('no line');
  if (net.deny && url.endsWith('/act')) { net.deny--; return new Response(JSON.stringify({ error: 'bad list: a' }), { status: 400, headers: { 'Content-Type': 'application/json' } }); }
  if (net.held && url.endsWith('/act')) await net.held;
  const r = await fetch(url, { ...opt, headers: { ...opt.headers, 'CF-Connecting-IP': `10.${2 + (ip >> 16 & 63)}.${ip >> 8 & 255}.${ip & 255}` } });
  if (net.lose > 0 && url.endsWith('/act')) { net.lose--; throw new Error('the answer is lost'); }
  if (r.status === 409) { const d = await r.clone().json(); refused.push(d.error + ': ' + (d.reason || '')); }
  return r;
};
const client = () => new RoomClient({ base: BASE, fetch: fetcher, wait: 5, beatMs: 500, pollMs: 100 });
const room = async id => (await fetcher(BASE + '/api/rooms/' + id)).json();
const layer = (map, tag = '') => import(`../web/static/game-core.js?map=${map}&edition=${EDITION}&t=${tag}`);
const board = s => JSON.stringify([s.terr.map(t => [t.owner, t.armies]), s.cur, s.turnNo, s.winner]);

/** the local player's next step, as the hint says */
async function step(G, s) {
  const h = await G.suggest(s); if (!h) return sleep(5);
  const x = h.action;
  if (x.k === 'trade') return G.trade(s, x.set);
  if (x.k === 'place') return G.place(s, x.terr, x.n);
  if (x.k === 'attack') return G.attack(s, x.from, x.to, { mode: s.turnNo % 4 ? 'all' : { commit: 3 }, move: ['all', 'half', 'min'][s.turnNo % 3] });
  if (x.k === 'fortify') return G.fortify(s, x.from, x.to, x.n);
  return x.k === 'endTurn' ? G.endTurn(s) : G.endAttack(s);
}
/** what a page shows follows from the events alone: placed, fought, marched, as the recording will tell it */
function witness(G, s) {
  let o = s.terr.map(t => t.owner), a = s.terr.map(t => t.armies);
  return G.onAction(d => {
    if (d.t === 'newgame') { o = d.owner.slice(); a = d.armies.slice(); }
    else if (d.t === 'place') a[d.terr] += d.n;
    else if (d.t === 'trade') for (const t of d.bonus) a[t] += 2;
    else if (d.t === 'attack') { a[d.from] -= d.lossA; a[d.to] -= d.lossD; if (d.conquered) { o[d.to] = d.p; a[d.to] = d.moved; a[d.from] -= d.moved; } }
    else if (d.t === 'fortify') { a[d.from] -= d.n; a[d.to] += d.n; }
    else if (d.t === 'turn' || d.t === 'over') s.seen = JSON.stringify([o, a]);
    if (a.some(x => x < 1)) ok(false, 'the events fit the board: ' + JSON.stringify(d));
  });
}

async function games() {
  const t0 = Date.now();
  let n = 0, steps = 0;
  for (const name of ONLY || ['welt', 'weltkrieg', 'mittelmeer', 'mesopotamien', 'nordamerika', 'bauernkrieg', 'kosovo', 'emukrieg', 'odyssee', 'polo', 'zhenghe', 'europa1939', 'vietnam', 'dreissig', 'ibnbattuta', 'napoleon', 'burg', 'weltraum', 'unterwelt', 'piraten', 'drachenwinter', 'xuanzang', 'sezession', 'imjin', 'peloponnes', 'mongolen', 'kreuzzug', 'hammurabi', 'alexander', 'heraclius', 'maurya', 'reichskrise', 'kadesch', 'streitende', 'kaiserstadt', 'erben', 'sternenzitadelle', 'haefen', 'moor', 'sturmfels', 'zufall', 'zufall']) {
    const map = await world(name, BASE, fetcher);
    const G = await layer(map);
    for (const cards of [0, 1, 2, 3, 4, 5, 103, 110, 120]) {
      const growth = [0, 3, 10, 20, 101, 102, 103][n % 7];
      const mode = G.MODES[n % G.MODES.length];
      const s = await G.newGame({ levy: [0, 101, 10, 103][n % 4], ai: 1 + n % 5, seed: 4711, opponents: ['nova', 'builtin', 'juno', 'atlas', 'rook'], mode, growth, cards, name: 'Ada', transport: client(), start: 'normal', fresh: true });
      ok(s.led && s.room.led && s.turnNo === 1 && s.seed === 0, 'the server leads it');
      const off = witness(G, s);
      let i = 0;
      while (s.winner === null) {
        ok(i++ < 9000 && !s.room.stopped, `game ${n} goes on ${board(s).slice(-30)}`);
        if (s.myTurn) { await step(G, s); ok(!s.error, 'no word of an error: ' + JSON.stringify(s.error)); } else await G.aiTurn(s);
      }
      off();
      const r = await room(s.room.id);
      ok(r.state === 'finished' && r.winner === s.winner && JSON.stringify(r.o) === JSON.stringify(s.terr.map(t => t.owner)), `game ${n} on ${map}: the server's end is the page's`);
      ok(s.seen === JSON.stringify([s.terr.map(t => t.owner), s.terr.map(t => t.armies)]), 'and what was told leads to the same board');
      ok(refused.length === 0, `game ${n}: ${refused}`);
      steps += s.led.n; n++;
      G.leaveRoom(s);
    }
    console.log(`${map}: ${n} whole games so far, ${steps} steps, nothing refused, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
}

/** sides: as history had them on every war's map (a power without allies stands alone), and drawn on the world; nobody attacks an ally, a side wins together, the fallen of it too */
async function sides() {
  let n = 0, worn = 0, fallen = 0, ways = 0, together = 0;
  for (const name of ONLY || ['welt', 'weltkrieg', 'mittelmeer', 'mesopotamien', 'nordamerika', 'bauernkrieg', 'kosovo', 'emukrieg', 'odyssee', 'polo', 'zhenghe', 'europa1939', 'vietnam', 'dreissig', 'ibnbattuta', 'napoleon', 'burg', 'weltraum', 'unterwelt', 'piraten', 'drachenwinter', 'xuanzang', 'sezession', 'imjin', 'peloponnes', 'mongolen', 'kreuzzug', 'hammurabi', 'alexander', 'heraclius', 'maurya', 'reichskrise', 'kadesch', 'streitende', 'kaiserstadt', 'erben', 'sternenzitadelle', 'haefen', 'moor', 'sturmfels', 'zufall', 'zufall']) {
    const map = await world(name, BASE, fetcher);
    const G = await layer(map, 's');
    for (let k = 0; k < 3; k++) {
      const war = G.SIDES.length > 0, data = G.MAP_DATA.sides || [], first = {};
      const seats = war ? data.map((x, i) => (x.neutral ? { kind: 'neutral', name: x.name } : i === (data.findIndex(y => y.human) + k) % 6 ? { kind: 'human', name: 'Ada' } : { kind: k % 2 ? 'builtin' : 'net', ...(k % 2 ? {} : { net: 'nova', bot: 'nova' }), name: x.name }))
        : Array.from({ length: 6 }, (_, i) => (i === k ? { kind: 'human', name: 'Ada' } : { kind: 'net', net: 'nova', bot: 'nova', name: 'N' + i }));
      const side = war ? data.map((x, i) => (x.neutral ? 'n' + i : x.ally ?? 'alone' + i)) : [[0, 1, 0, 1, 0, 1], [0, 0, 1, 1, 2, 2], [0, 0, 0, 0, 1, 1]][k], teams = side.map((x, i) => (first[x] ??= i));
      const T = client(), made = await T.create({ kind: 'live', map, mode: war ? 'scenario' : 'random', rules: G.RULES, name: 'Seiten', growth: 3, levy: [0, 102, 20][k % 3], cards: k % 5, teams, seats });
      const s = await G.joinGame(made.room.id, made.codes[0].code, T), me = s.me;
      ok(s.led && JSON.stringify(s.config.teams) === JSON.stringify(teams) && s.config.rounds === 1 && s.config.spoils === 1 && s.config.even === 1 && s.config.bond === 1 && s.config.lot === 1, map + ': the sides are in the game');
      let shared = 0, crossed = 0; const plus = p => levied(G.owned(s, p.id).length, s.config.levy, s.round) + G.CONTINENTS.reduce((n, c, ci) => n + G.bonusShare(s, p.id, ci), 0);
      const off = G.onAction(d => { if (d.t === 'attack' && s.players[d.p].team === s.players[d.foe].team) ok(false, `${map}: ${d.p} attacks his ally ${d.foe}`); });
      let tried = false;
      for (const t = Date.now(); s.winner === null;) {
        ok(Date.now() - t < 300000 && !s.room.stopped, `${map} ${k} goes on ${board(s).slice(-30)}`);
        // the page's sums are the core's: a continent the allies hold together, and the lands beyond an ally's
        for (const p of s.players) if (p.alive && !p.neutral) { const toll = s.terr.reduce((n, t) => n + (t.owner === p.id ? G.tollOf(t.id) : 0), 0), due = toll ? Math.max(3, plus(p) - toll) : plus(p); ok(p.plus === due, `${map}: ${p.plus} armies for ${p.id}, the page says ${due}`); };
        shared += G.CONTINENTS.filter((c, ci) => G.holderOf(s, ci)?.shared).length;
        if (!s.myTurn) { await G.aiTurn(s); continue; }
        const over = s.phase === 'attack' && crossed < 5 && s.terr.filter(t => t.owner === me && t.armies > 3).flatMap(t => [...G.around(s, t.id)].filter(o => !t.adj.includes(o) && G.canAttack(s, t.id, o)).map(o => [t.id, o]))[0];
        if (over) { ok(await G.attack(s, ...over, { mode: 'once' }), map + ': attacked across an ally\'s land: ' + JSON.stringify(s.error)); crossed++; ways++; if (s.pending) await G.moveIn(s, s.pending.min); await until(() => !s.led.ahead.length, 'confirmed'); continue; }
        together += shared > 0; shared = 0;
        // straight at an ally, past the page's own rules: the server says no
        const pair = !tried && s.phase === 'attack' && s.terr.filter(t => t.owner === me && t.armies > 1).flatMap(t => t.adj.filter(o => s.terr[o].owner !== me && G.ally(s, me, s.terr[o].owner)).map(o => [t.id, o]))[0];
        if (pair) { tried = true; await until(() => !s.led.ahead.length, 'confirmed'); const r = await T.act({ batch: T.newBatch(), n: s.led.n, list: [{ k: 'attack', a: [...pair, 2, 0, 0, -1] }] }); ok(r.status === 409 && r.d.code === 13 && refused.pop(), 'an ally cannot be attacked: ' + JSON.stringify([r.status, r.d.code, r.d.reason])); }
        // wearing down: what stands is never taken
        const at = s.phase === 'attack' && worn < 12 && s.terr.filter(t => t.owner === me && t.armies > 5).flatMap(t => t.adj.filter(o => G.canAttack(s, t.id, o) && s.terr[o].armies > 2).map(o => [t.id, o]))[0];
        if (at) { const r = await G.attack(s, ...at, { mode: 'weardown' }); ok(r && !r.conquered && s.terr[at[1]].owner !== me && r.rolls > 0, 'worn down, not taken: ' + JSON.stringify(r)); worn++; }
        await step(G, s); ok(!s.error, 'no word of an error: ' + JSON.stringify(s.error));
      }
      off();
      const r = await room(s.room.id), won = teams[s.winner];
      fallen += s.players.filter(p => !p.neutral && !p.alive && teams[p.id] === won).length;
      ok(r.state === 'finished' && r.winner === s.winner && s.players.every(p => p.neutral || !p.alive || teams[p.id] === won), `${map} ${k}: one side is left: ${s.winner}`);
      ok(!refused.length, 'nothing refused: ' + refused); G.leaveRoom(s); n++;
    }
    console.log(`sides on ${map}: ${n} whole games so far, ${worn} lands worn down, ${fallen} fallen who won with their side`);
  }
}

async function people() {
  const G = await layer('welt', 'a'), H = await layer('welt', 'b'), W = await layer('welt', 'c');
  const A = client(), B = client();
  const bots = ['nova', 'zero'].map(id => BOTS.find(b => b.id === id));
  const made = await A.create({ kind: 'live', map: 'welt', mode: 'random', rules: G.RULES, seed: 44, name: 'Zwei', growth: 3, cards: 1, seats: [{ kind: 'human', name: 'Ada' }, { kind: 'human', name: 'Bea' }, ...bots.map(b => ({ kind: 'net', net: b.net, bot: b.id, name: b.name }))] });
  ok(made.room.config.led && made.room.seed === '' && made.room.config.seed === undefined, 'the seed a page names counts for nothing');
  const a = await G.joinGame(made.room.id, made.codes[0].code, A), b = await H.joinGame(made.room.id, made.codes[1].code, B), w = await W.joinGame(made.room.id, null, client());
  const pages = [[G, a], [H, b], [W, w]];
  const both = async (goal, text) => {
    for (const t = Date.now(); !goal();) {
      ok(Date.now() - t < 90000, text + ' ' + JSON.stringify([a.turnNo, b.turnNo, a.cur, b.cur, a.winner, a.error, b.error, refused]));
      for (const [X, x] of pages) if (goal()) break; else if (x.myTurn) await step(X, x); else if (x.led.steps.length) await X.aiTurn(x);
      await sleep(1);
    }
  };
  const calm = async text => { await until(async () => { for (const [X, x] of pages) if (x.led.steps.length) await X.aiTurn(x); return pages.every(([, x]) => !x.led.ahead.length && !x.led.steps.length && x.led.n === a.led.n) && board(a) === board(b) && board(a) === board(w); }, text); };
  await both(() => a.turnNo >= 9 && a.myTurn, 'two rounds of two people, Nova and Zero');
  await calm('three pages, one board');
  ok(!refused.length && a.hand.every(c => c.card < 255) && b.hand.length === b.players[1].cards && w.hand.length === 0, 'everybody has his own hand, the spectator none');
  // 150 ms each way: what has no chance in it stands at once, quick clicks go out together
  net.delay = 150;
  const mine = G.owned(a, 0)[0].id, before = a.terr[mine].armies, t0 = Date.now(), k = Math.min(3, a.left - 1);
  for (let i = 0; i < k; i++) await G.place(a, mine, 1);
  ok(Date.now() - t0 < 60 && a.terr[mine].armies === before + k, 'clicks are shown at once, whatever the line: ' + (Date.now() - t0) + ' ms');
  const asked = ip;
  await until(() => !a.led.ahead.length, 'and confirmed');
  ok(a.terr[mine].armies === before + k && ip - asked < 12, 'with the same result');
  await both(() => a.turnNo >= 13 && a.myTurn, 'a round on the slow line');
  // an answer gets lost: the same request again, done once
  net.lose = 1;
  const left = a.left; await G.place(a, G.owned(a, 0)[0].id, 1); await until(() => !a.led.ahead.length, 'the request whose answer was lost');
  ok(a.left === left - 1 && !a.error && net.lose === 0, 'counts once');
  // the line is gone for five seconds in the middle of an attack
  await G.place(a, G.owned(a, 0).find(t => t.adj.some(o => a.terr[o].owner !== 0)).id, Infinity);
  await until(() => !a.led.ahead.length, 'placed');
  net.down = true;
  const from = G.owned(a, 0).filter(t => t.adj.some(o => a.terr[o].owner !== 0)).sort((p, q) => q.armies - p.armies)[0];
  const fight = G.attack(a, from.id, from.adj.find(o => a.terr[o].owner !== 0), { mode: 'all' });
  await sleep(5000);
  ok(!a.error && !a.room.error && a.room.online, 'five seconds without a line: the page waits, no word of an error');
  net.down = false;
  const r = await fight;
  ok(r && r.rolls > 0 && !a.error, 'and the attack is fought');
  net.delay = 0;
  await both(() => a.turnNo >= 17 && b.myTurn, 'on to Bea');
  // a kill in the middle of her turn
  const front = H.owned(b, 1).find(t => t.adj.some(o => b.terr[o].owner !== 1)).id;
  await H.place(b, front, 1); await until(() => !b.led.ahead.length, 'one army placed');
  const n = b.led.n, crash = await fetch(BASE + '/api/test/crash', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  ok(crash.status === 200 && (await room(made.room.id)).end >= b.led.T.end, 'after a kill nothing is missing that anybody has seen');
  await H.place(b, front, 1); await until(() => !b.led.ahead.length && b.led.n > n, 'and her turn goes on');
  // she leaves in the middle of it: after a while her deputy plays it, then she is back
  await B.leave(); const turn = a.turnNo;
  await both(() => a.turnNo > turn, 'her deputy plays the turn');
  const back = await H.joinGame(made.room.id, made.codes[1].code, client()); pages[1] = [H, back];
  ok(back.hand.length === back.players[1].cards && back.hand.every(c => c.card < 255), 'she is back, with her hand');
  refused.length = 0;
  for (const t = Date.now(); a.winner === null && a.turnNo < 60 && Date.now() - t < 60000;) for (const [X, x] of pages) { if (x.myTurn) await step(X, x); else await X.aiTurn(x); ok(!x.error, 'no word: ' + JSON.stringify(x.error)); }
  ok(!refused.length, 'nothing refused: ' + refused);
  console.log('two people, two computers, a spectator: up to turn', a.turnNo, 'winner', a.winner);
}
/** one seat on two pages whose clocks disagree; talk that overtakes an attack; a server that says no and stays with it */
async function edges() {
  const G = await layer('welt', 'e'), H = await layer('welt', 'f');
  const start = { ai: 2, opponents: ['nova', 'juno'], name: 'Ada', start: 'normal', fresh: true };
  const s = await G.newGame({ ...start, transport: client() }), code = s.room.T.code, mine = () => G.owned(s, s.me)[0].id, calm = () => until(() => !s.led.ahead.length && !s.led.sending, 'confirmed');
  while (!s.myTurn) await G.aiTurn(s);
  await G.place(s, mine(), 1); await calm();
  // the second page: its clock is an hour behind
  const T = client(); T.batch -= 3600e6;
  const t = await H.joinGame(s.room.id, code, T), left = t.left;
  await H.place(t, mine(), 1); await until(() => !t.led.ahead.length && !t.led.sending, 'the second page is answered');
  await until(() => s.left === left - 1 && t.left === left - 1, `what the second page does, counts, and the first one sees it: ${t.left} of ${left}`);
  let heard = ''; H.chat.onMessage(m => { heard = m.text; }); await H.chat.send('hier'); await until(() => heard === 'hier', 'and its talk arrives');
  await G.place(s, mine(), 1); await calm(); await until(() => t.left === left - 2, 'the first page again'); H.leaveRoom(t);
  // a line of talk is faster than the attack sent before it
  await G.place(s, G.owned(s, s.me).find(x => x.adj.some(o => s.terr[o].owner !== s.me)).id, Infinity); await calm();
  const from = G.owned(s, s.me).filter(x => x.armies > 1 && x.adj.some(o => s.terr[o].owner !== s.me)).sort((p, q) => q.armies - p.armies)[0], to = from.adj.find(o => s.terr[o].owner !== s.me);
  let go; net.held = new Promise(done => { go = done; });
  const fight = G.attack(s, from.id, to, { mode: 'all' }); await sleep(50); await G.chat.send('schnell'); net.held = null; go();
  const r = await fight; ok(r && r.rolls > 0 && !s.error, 'the attack the talk overtook is fought: ' + JSON.stringify(r));
  // no, and no again: told, then the page stops; nothing is asked for ever
  net.deny = Infinity;
  const away = () => (s.phase === 'attack' ? G.endAttack(s) : G.endTurn(s));
  await away(); await until(() => s.error?.code === 21, 'the server does not take it: the player is told'); ok(!s.room.stopped && s.myTurn, 'and has his turn still');
  for (let i = 0; i < 2; i++) { await away(); await until(() => !s.led.sending && !s.led.ahead.length, 'answered'); await sleep(30); }
  const asked = ip; ok(s.room.stopped && s.room.error.includes('nimmt deine Züge nicht an'), 'the third time the page stops: ' + s.room.error);
  await away(); await sleep(300); ok(ip - asked < 6, 'and asks no more'); net.deny = 0; G.leaveRoom(s);
  const back = await G.joinGame(s.room.id, code, client()); ok(back.myTurn && !back.room.stopped, 'a reload: the game goes on'); const n = back.led.n; await G.endTurn(back); await until(() => back.led.n > n, 'with the next order'); G.leaveRoom(back);
  console.log('two pages of one seat, overtaking talk, a server that says no: as it should be');
}
if (!what || what === 'games') await games();
if (!what || what === 'sides') await sides();
if (!what || what === 'people') await people();
if (!what || what === 'edges') await edges();
console.log('led_games: all', checks, 'checks passed');
process.exit(0);
