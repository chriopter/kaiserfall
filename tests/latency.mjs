// latency.mjs -- how long does a placed army take from one player's click to the other player? Two people in one room against
// a real server with its referee, both playing through web/static/game-core.js and site/room.js; every army is placed on its own.
//
//   BASE=<a test server> node tests/latency.mjs [placements a case (60)]
//
//   click ─▶ out      the client: the rules core, the parcel, waiting for the one before it
//   out ─▶ answer     the request: the way there and back, the referee, the write
//   out ─▶ other      the other player's reader has it (onEntries); the page's own share: tests/latency_view.cjs
//   click ─▶ other    all of it
//
//   The cases: one army every half second; quick clicks (one every 120 ms); the same with 30 readers waiting in other rooms that are
//   written to all the time; two people behind one address whose pages were reloaded (their old readers are still with the
//   server); the same address with two more readers, at ease and in a hurry (its budget of requests). RTT ms are added to every request, half of it each way (60: a tunnel's way).
import http from 'node:http';
import { RoomClient } from '../web/static/site/room.js';

const BASE = process.env.BASE || 'http://127.0.0.1:18480', RTT = Number(process.env.RTT ?? 60), N = Number(process.argv[2] || 60);
const sleep = ms => new Promise(r => setTimeout(r, ms)), now = () => performance.now();
const until = async (fn, what, ms = 30000) => { for (const t = now(); !fn();) { if (now() - t > ms) throw new Error('not in time: ' + what); await sleep(1); } };
let run = 0;
const address = (a, b) => `10.${100 + run}.${a}.${b}`;
/** fetch from an address of its own, RTT away; `posts` gets what the page sends: {out, back, n: the commands' numbers} */
function line(ip, posts) {
  return async (url, opt = {}) => {
    const p = { out: now(), back: 0, n: opt.method === 'POST' && url.endsWith('/log') ? JSON.parse(opt.body).entries.filter(e => e.kind === 'cmd').map(e => e.data.n) : [] };
    if (p.n.length) posts?.push(p);
    await sleep(RTT / 2);
    const r = await fetch(url, { ...opt, headers: { ...opt.headers, 'CF-Connecting-IP': ip } });
    await sleep(RTT / 2);
    p.back = now();
    return r;
  };
}
const q = (list, f) => { const s = list.slice().sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : NaN; };
const show = list => `${q(list, 0.5).toFixed(0).padStart(5)} /${q(list, 0.95).toFixed(0).padStart(5)}`;

async function measure(title, { every, oneHouse = false, stale = 0, stay = 0, crowd = 0 }) {
  run++;
  const ipA = address(1, 1), ipB = oneHouse ? ipA : address(1, 2), posts = [[], []], heard = [new Map(), new Map()];
  const T = [ipA, ipB].map((ip, i) => new RoomClient({ base: BASE, fetch: line(ip, posts[i]) }));
  const layers = await Promise.all(['a', 'b'].map(t => import(`../web/static/game-core.js?map=welt&edition=2&t=${t}${run}`)));
  const made = await T[0].create({ kind: 'live', map: 'welt', mode: 'random', rules: layers[0].RULES, seed: Number(process.env.SEED || 40) + run, name: 'Zwei', growth: 3, cards: 3, relief: 1, edition: 2, start: 'normal',
    seats: [{ kind: 'human', person: 'Ada' }, { kind: 'human', person: 'Bea' }] });
  const id = made.room.id;
  T.forEach((t, i) => t.onEntries(es => { for (const e of es) if (e.kind === 'cmd') heard[i].set(e.data.n, now()); }));
  const s = [await layers[0].joinGame(id, made.codes[0].code, T[0]), await layers[1].joinGame(id, made.codes[1].code, T[1])];
  // pages that were closed a moment ago: their readers hang up, as a browser does
  for (let i = 0; i < stale; i++) {
    const u = new URL(`${BASE}/api/rooms/${id}/log?after=${T[0].end + 100000}&wait=20`);
    const r = http.get(u, { headers: { 'CF-Connecting-IP': ipA } }); r.on('error', () => {});
    setTimeout(() => r.destroy(), 150);
  }
  const guests = [];
  for (let i = 0; i < stay; i++) { const R = new RoomClient({ base: BASE, fetch: line(ipA) }); await R.join(id, {}); guests.push(R); }
  // other rooms: readers that wait, and a chat line every 50 ms
  const others = []; let busy = true;
  for (let k = 0; k < crowd; k += 3) {
    const ip = address(2, k), C = new RoomClient({ base: BASE, fetch: line(ip) });
    const m = await C.create({ kind: 'live', map: 'welt', mode: 'random', rules: 'core-1', name: 'Viele', seats: [{ kind: 'human' }, { kind: 'human' }] });
    for (let j = 0; j < 3; j++) { const R = j ? new RoomClient({ base: BASE, fetch: line(address(3 + j, k)) }) : C; await R.join(m.room.id, j ? {} : { code: m.codes[0].code }); others.push(R); }
  }
  const noise = (async () => { for (let i = 0; busy && crowd; i++) { others[i * 3 % others.length].send([{ kind: 'chat', data: { text: 'x' } }]).catch(() => {}); await sleep(50); } })();
  await sleep(400);

  const marks = [];
  while (marks.length < N) {
    const i = s.findIndex(x => x.myTurn), G = layers[i], me = s[i];
    while (me.phase === 'reinforce' && me.left > 0 && marks.length < N) {
      if (me.mustTrade) await G.trade(me);
      const t = G.owned(me, me.me)[marks.length % 5], click = now(), n = me.room.next;
      if (!await G.place(me, t.id, 1)) throw new Error('refused: ' + me.error?.text);
      marks.push({ i, n, click });
      await sleep(Math.max(0, every - (now() - click)));
    }
    if (marks.length >= N) break;
    await G.endTurn(me);
    await until(() => s[1 - i].myTurn, 'the other one\'s turn').catch(e => { throw new Error(e.message + ' ' + JSON.stringify(s.map(x => ({ cur: x.cur, turn: x.turnNo, phase: x.phase, left: x.left, winner: x.winner, error: x.error, next: x.room.next, out: x.room.outbox.length, sending: x.room.sending, inbox: x.room.inbox.length, online: x.room.online, stopped: x.room.error, end: x.room.T.end, placed: marks.length, rest: x.rest })))); });
  }
  await until(() => marks.every(m => heard[1 - m.i].has(m.n)), 'everything told');
  busy = false; await noise;
  const part = marks.map(m => { const p = posts[m.i].find(x => x.n.includes(m.n)), at = heard[1 - m.i].get(m.n); return [p.out - m.click, p.back - p.out, at - p.out, at - m.click]; });
  console.log(title.padEnd(46) + [0, 1, 2, 3].map(k => show(part.map(p => p[k]))).join('  |'));
  for (const x of s) if (x.room.stopped) throw new Error(x.room.error);
  for (const R of [...T, ...others, ...guests]) R.stop();
  return part.map(p => p[3]);
}

console.log(`${N} placements a case, ${RTT} ms there and back; median / 95 % in ms`);
console.log(''.padEnd(46) + 'click>out   | out>answer  | out>other   | click>other');
const only = process.env.CASE ? process.env.CASE.split(',') : ['1', '2', '3', '4', '5', '6'];
if (only.includes('1')) await measure('one every 500 ms', { every: 500 });
if (only.includes('2')) await measure('quick clicks, one every 120 ms', { every: 120 });
if (only.includes('3')) await measure('every 500 ms, 30 readers in other busy rooms', { every: 500, crowd: 30 });
if (only.includes('4')) await measure('one address, two pages reloaded just now', { every: 500, oneHouse: true, stale: 2 });
if (only.includes('5')) await measure('one address, two more readers that stay', { every: 500, oneHouse: true, stay: 2 });
if (only.includes('6')) await measure('one address, two more readers, quick clicks', { every: 120, oneHouse: true, stay: 2 });
process.exit(0);
