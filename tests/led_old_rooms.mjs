// led_old_rooms.mjs -- with the switch on, do the games that were begun before go on as they were, and is a new one led? One room a run, played on
// by its own people for TURNS turns (several seats of people: their pages take turns), against a server on a COPY of the live database:
//   BASE=… node tests/led_old_rooms.mjs <room>:<map>:<edition>:<seat>[,<seat>…] <code prefix>       a seat's code is <prefix>-<room>-<seat> (set in the copy)
import { RoomClient } from '../web/static/site/room.js';
const BASE = process.env.BASE || 'http://127.0.0.1:8788', TURNS = Number(process.env.TURNS || 8), [id, map, edition, list] = process.argv[2].split(':'), prefix = process.argv[3] || 'probe';
let ip = Math.floor(Math.random() * 1e6); const refused = [], sleep = ms => new Promise(r => setTimeout(r, ms));
const fetcher = async (url, opt = {}) => { ip++; const r = await fetch(url, { ...opt, headers: { ...opt.headers, 'CF-Connecting-IP': `10.${ip >> 16 & 63}.${ip >> 8 & 255}.${ip & 255}` } }); if (r.status === 409) { const d = await r.clone().json(); if (d.error === 'refused') refused.push(d.reason); } return r; };
const seats = list.split(',').map(Number), say = (...a) => { console.log(id, map, ...a); };
const pages = [];
try {
  for (const [i, seat] of seats.entries()) { const G = await import(`../web/static/game-core.js?map=${map}&edition=${edition}&t=${i}`); pages.push([G, await G.joinGame(id, `${prefix}-${id}-${seat}`, new RoomClient({ base: BASE, fetch: fetcher, wait: 5, beatMs: 1000, pollMs: 100 }))]); }
} catch (e) { say('NOT OPENED', e.message); process.exit(e.old ? 0 : 1); }
const s0 = pages[0][1], from = s0.turnNo, t0 = Date.now();
const LED = process.env.LED === '1';                          // LED=1: the other way round, a led game goes on with the switch off
if (pages.some(([, s]) => !!s.led !== LED)) { say(LED ? 'BAD: not led' : 'BAD: led'); process.exit(1); }
for (const [G, s] of pages) if (G.resting(s)) await G.rest(s, 'go');
while (s0.winner === null && s0.turnNo < from + TURNS) {
  if (Date.now() - t0 > 240000 || pages.some(([, s]) => s.room.stopped)) { say('BAD', JSON.stringify({ from, at: s0.turnNo, cur: s0.cur, kind: s0.players[s0.cur].kind, error: pages.map(([, s]) => s.room.error), refused })); process.exit(1); }
  for (const [G, s] of pages) {
    if (!s.myTurn) { await G.aiTurn(s); continue; }
    const x = (await G.suggest(s))?.action; if (!x) continue;
    if (x.k === 'trade') await G.trade(s, x.set); else if (x.k === 'place') await G.place(s, x.terr, x.n); else if (x.k === 'attack') await G.attack(s, x.from, x.to, { mode: 'all' }); else if (x.k === 'fortify') await G.fortify(s, x.from, x.to, x.n); else if (x.k === 'endTurn') await G.endTurn(s); else await G.endAttack(s);
  }
  await sleep(1);
}
for (let i = 0; i < 1000 && pages.some(([, s]) => s.room.pending || s.room.sending || s.led?.ahead.length || s.led?.steps.length); i++) await sleep(20);
const r = await (await fetcher(BASE + '/api/rooms/' + id)).json();
say(refused.length || !!r.config.led !== LED || r.turns !== s0.turnNo ? 'BAD' : 'ok', `turn ${from} -> ${s0.turnNo}`, s0.winner !== null ? 'finished, winner ' + r.winner : '', refused.length ? 'refused: ' + refused : '', `server ${r.turns}`);
process.exit(refused.length || !!r.config.led !== LED ? 1 : 0);
