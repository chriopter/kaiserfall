// led_soak.mjs -- many led games at once, on every map, with everything a table can choose, until the time is up. Nothing is compared but
// this: does every game go on? One that stands still for STILL_S seconds, or asks STILL_N times in vain, is told with all that is known of it.
//
//   BASE=<a test server with BOLLWERK_LED=on> [SECONDS=120] [AT_ONCE=6] [DELAY=0: up to so many ms more per answer] [SEED=1] [TURNS=5000] node tests/led_soak.mjs
import { RoomClient } from '../web/static/site/room.js';
import { LIST } from '../web/static/maps/list.js';
import { EDITION } from '../web/static/maps/edition.js';

const env = (k, d) => Number(process.env[k] ?? d), BASE = process.env.BASE || 'http://127.0.0.1:18480';
const SECONDS = env('SECONDS', 120), AT_ONCE = env('AT_ONCE', 6), DELAY = env('DELAY', 0), STILL_S = env('STILL_S', 120), STILL_N = env('STILL_N', 400), TURNS = env('TURNS', 5000);
const MAPS = (process.env.MAPS || LIST.map(m => m.id).join()).split(',');
let x = env('SEED', 1) * 2654435761 >>> 0 || 1; const rnd = n => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x % n; };
const sleep = ms => new Promise(r => setTimeout(r, ms)), T0 = Date.now(), up = () => Date.now() - T0 > SECONDS * 1000;
let ip = env('SEED', 1) * 99991, games = 0, steps = 0, stuck = 0, longest = 0, largest = 0, refused = {};
const fetcher = async (url, opt = {}) => {
  ip++; if (DELAY) await sleep(rnd(DELAY));
  const r = await fetch(url, { ...opt, headers: { ...opt.headers, 'CF-Connecting-IP': `10.${2 + (ip >> 16 & 63)}.${ip >> 8 & 255}.${ip & 255}` } });
  if (r.status === 409) { const d = await r.clone().json(); const k = d.error + ':' + (d.reason || ''); refused[k] = (refused[k] || 0) + 1; }
  if (DELAY) await sleep(rnd(DELAY));
  return r;
};
async function step(G, s) {
  const h = await G.suggest(s); if (!h) return 'no hint'; const x = h.action;
  if (x.k === 'trade') await G.trade(s, x.set); else if (x.k === 'place') await G.place(s, x.terr, x.n);
  else if (x.k === 'attack') await G.attack(s, x.from, x.to, { mode: ['all', 'once', 'weardown', { commit: 3 }][rnd(4)], move: ['all', 'half', 'min'][rnd(3)] });
  else if (x.k === 'fortify') await G.fortify(s, x.from, x.to, x.n); else if (x.k === 'endTurn') await G.endTurn(s); else await G.endAttack(s);
  return JSON.stringify(x);
}
async function play(G, map) {
  const growth = [0, 3, 10, 20, 101, 102, 103][rnd(7)], cards = [0, 1, 2, 3, 4, 103, 110, 120][rnd(8)], mode = G.MODES[rnd(G.MODES.length)], count = mode === 'scenario' ? G.SIDES.length : 2 + rnd(5);
  const teams = rnd(3) || count < 4 ? undefined : Array.from({ length: count }, (_, i) => (G.SIDES[i]?.neutral && mode === 'scenario' ? i : i % 2));
  const T = new RoomClient({ base: BASE, fetch: fetcher, wait: 5, beatMs: 1000, pollMs: 100 });
  const s = await G.newGame({ ai: count - 1, seed: 1, opponents: ['nova', 'builtin', 'juno', 'atlas', 'rook'], mode, growth, cards, teams, name: 'Ada', transport: T, start: 'normal', fresh: true });
  if (!s.led) throw new Error('the server does not lead it: ' + s.room?.note);
  let n = -1, since = Date.now(), vain = 0, last = [], bad = '';
  while (s.winner === null && s.turnNo < TURNS) {
    const at = s.led.n + '/' + s.rev + (s.error ? '!' : ''), at2 = s.led.n;
    if (s.led.n !== n) { n = s.led.n; since = Date.now(); vain = 0; last = []; }
    if (Date.now() - since > STILL_S * 1000 || vain > STILL_N) {
      stuck++; const room = await (await fetcher(BASE + '/api/rooms/' + s.room.id)).json(), L = s.led;
      console.log('STANDS STILL ' + JSON.stringify({ map, mode, count, growth, cards, teams, room: s.room.id, after: Date.now() - since, vain, turnNo: s.turnNo, cur: s.cur, me: s.me, myTurn: s.myTurn, phase: s.phase, corePhase: s.corePhase, left: s.left, mustTrade: s.mustTrade, hand: s.hand.map(c => c.card),
        pending: s.pending, error: s.error, led: { n: L.n, steps: L.steps.map(d => [d.n, d.k]), ahead: L.ahead.map(w => [w.it, w.batch]), sending: L.sending, seen: [L.seen.n, L.seen.k, L.seen.hand] }, last: last.slice(-4), end: T.end, active: T.active, server: [room.state, room.turn, room.end, room.turns], refused }));
      bad = 'stuck'; break;
    }
    if (s.myTurn) { const did = await step(G, s); vain++; last.push([did, s.error?.reason]); if (s.led.n !== at2) vain = 0; } else await G.aiTurn(s);
  }
  steps += s.led.n; games++; longest = Math.max(longest, s.turnNo); largest = Math.max(largest, ...s.terr.map(t => t.armies)); G.leaveRoom(s); return bad;
}
const layers = {};
await Promise.all(Array.from({ length: AT_ONCE }, async (_, k) => {
  while (!up()) { const map = MAPS[rnd(MAPS.length)], G = await (layers[k + map] ??= import(`../web/static/game-core.js?map=${map}&edition=${EDITION}&t=soak${k}`)); try { await play(G, map); } catch (e) { stuck++; console.log('FAILED ' + map + ' ' + (e.stack || e)); } }
}));
console.log(`led_soak: ${games} games, ${steps} steps, ${stuck} stood still, the longest ${longest} turns, the largest army ${largest}, ${((Date.now() - T0) / 1000).toFixed(0)} s; refused: ${JSON.stringify(refused)}`);
process.exit(stuck ? 1 : 0);
