// replay_check.mjs -- the recorder's and the replay player's logic, without a browser and without the rules engine
//
//   1  the recorded sample (tests/fixtures/sample_session.json): seeking to any moment equals stepping there; every
//      snapshot equals what the events before it add up to; the end has one winner who owns everything
//   2  readState: the game's state as the recorder snapshots it
//   4  a room's log as the player reads it (system entries, chat, a long silence); 5  a game the trainer published
//
// Run (no Node on the host):
//   docker run --rm --cpus=1 --cpu-shares=128 --memory=512m --cgroup-parent=socom-heavy.slice -v "$PWD":/app:ro -w /app node:22-alpine node tests/replay_check.mjs
import { readFileSync } from 'node:fs';
import { Replay, apply, blank, clone, same, fromLog, GAP_MS } from '../web/static/site/replaylogic.js?v=9';
import { readState } from '../web/static/site/recorder-core.js?v=9';

let checks = 0;
const ok = (cond, what) => { checks++; if (!cond) throw new Error('FAILED: ' + what); };

// --- 1: the sample
const { setup, events } = JSON.parse(readFileSync(new URL('./fixtures/sample_session.json', import.meta.url)));
{
  const rp = new Replay(setup.n, setup.players.length);
  rp.push(events.slice(0, 100)); rp.push(events.slice(100));           // as it arrives: in parts
  const step = blank(setup.n, setup.players.length);
  let snaps = 0;
  for (let i = 0; i <= events.length; i++) {
    ok(same(rp.stateAt(i), step), 'seek to ' + i + ' equals stepping');
    if (i === events.length) break;
    const e = events[i];
    if (e.k === 'snap' && i > 0) {
      const s2 = apply(clone(step), e);
      s2.c = step.c;
      ok(same(s2, step) || e.phase === 'over', 'snapshot ' + i + ' equals the events before it');
      snaps++;
    }
    apply(step, e);
    ok(step.a.every(a => Number.isInteger(a) && a >= 0), 'armies stay whole at ' + i);
  }
  const names = setup.players.map(p => p.name);
  ok(step.winner !== null && step.o.every(o => o === step.winner), 'the winner owns every territory');
  ok(step.alive.filter(Boolean).length === 1 && step.alive[step.winner] === 1, 'only the winner is alive');
  ok(events.some(e => e.k === 'attack' && e.ad.length) && events.some(e => e.k === 'set') && snaps > 3, 'typed attacks with dice, diffs and snapshots are in the sample');
  ok(rp.turns.length > 10 && rp.turnAfter(0) === rp.turns[0] && rp.turnBefore(rp.length) <= rp.turns[rp.turns.length - 1], 'turn steps');
  for (const t of rp.turns) ok(events[t].k === 'turn', 'a turn index is a turn event');
  ok(names.includes('Ada') && setup.players[0].kind === 'human' && setup.players[1].kind === 'builtin', 'the players of the sample');
  console.log('sample:', events.length, 'events,', snaps + 1, 'snapshots,', rp.turns.length, 'turns, winner', names[step.winner]);
}

// --- 2: the game's state as the recorder reads it
{
  const a = readState({ players: [{ name: 'Du', human: true, alive: true, cards: 2 }, { name: 'X', alive: false, cards: [1, 2, 3] }],
    terr: [{ owner: 0, armies: 2 }, { owner: 1, armies: 5 }, { owner: null, armies: -3 }], cur: 1, phase: 'Attack!', turnNo: 4, winner: null });
  ok(a.n === 3 && a.o.join() === '0,1,-1' && a.a.join() === '2,5,0' && a.c.join() === '2,3' && a.cur === 1 && a.phase === 'attack' && a.turn === 4 && a.alive.join() === '1,0' && a.winner === null, 'readState: owners, armies, cards, whose turn, the phase as a word');
  ok(readState({ players: [{}, {}], terr: [{ owner: 0, armies: 1 }], cur: 9, winner: -1 }).cur === 1 && readState({ players: [{}, {}], terr: [{ owner: 1, armies: 1 }], winner: 1 }).winner === 1, 'readState: bounds, the winner');
  ok(readState(null) === null && readState({ players: [] }) === null && readState({ players: [{}, {}] }) === null && readState({ players: [{}, {}], terr: [] }) === null, 'readState: nothing to read');
}

// --- 4: a room's log as the player reads it: system entries, commands skipped, a long silence as one marker
{
  const T = 1790000000000, H = 3600000;
  const log = [
    { seq: 0, seat: null, kind: 'system', t: T, data: { type: 'join', seat: 0, name: 'Ada' } },
    { seq: 1, seat: 0, kind: 'event', t: T + 10, data: { k: 'snap', at: 0, o: [0, 1], a: [3, 3], cur: 0, phase: 'attack', turn: 1, alive: [1, 1] } },
    { seq: 2, seat: 0, kind: 'cmd', t: T + 20, data: { opaque: true } },
    { seq: 3, seat: 0, kind: 'event', t: T + 30, data: { k: 'turn', at: 30, p: 1, turn: 2 } },
    { seq: 4, seat: null, kind: 'system', t: T + 40, data: { type: 'leave', seat: 0, name: 'Ada', reason: 'timeout' } },
    { seq: 5, seat: null, kind: 'system', t: T + 3 * H, data: { type: 'join', seat: 1, name: 'Finn' } },
    { seq: 6, seat: 1, kind: 'event', t: T + 3 * H + 5, data: { k: 'place', at: 99, p: 1, tid: 1, n: 2 } },
  ];
  const ev = fromLog(log.slice(0, 4)).concat(fromLog(log.slice(4), log[3].t));
  ok(ev.map(e => e.k).join() === 'sys,snap,turn,sys,gap,sys,place' && ev[4].ms === 3 * H - 40 && ev[4].seq === 5, 'fromLog: commands skipped, one gap marker for three hours of silence, also across two reads');
  ok(GAP_MS === 600000 && fromLog(log.slice(0, 4)).every(e => e.k !== 'gap'), 'no marker for seconds');
  const rp = new Replay(2, 2); rp.push(ev);
  ok(rp.stateAt(rp.length).a[1] === 5 && rp.stateAt(4).cur === 1 && rp.posOfSeq(3) === 2 && rp.posOfSeq(5) === 4 && rp.posOfSeq(99) === 7 && rp.seqOfPos(2) === 3 && rp.seqOfPos(7) === 7, 'system and gap entries change nothing on the board; a log seq maps to a position and back');
  const step = blank(2, 2);
  for (let i = 0; i <= ev.length; i++) { ok(same(rp.stateAt(i), step), 'room log: seek to ' + i + ' equals stepping'); if (i < ev.length) apply(step, ev[i]); }
}
console.log('replay_check: all', checks, 'checks passed');
