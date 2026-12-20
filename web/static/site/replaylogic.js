// replaylogic.js -- the recorded event stream and how a state follows from it. Pure: no DOM, no rules engine.
// Used by the recorder (its mirror of the game), the replay player and the Node test (tests/replay_check.mjs).
//
//   setup (the session): {map, rules, seed, n: territories, players: [{name, kind, color}] in seat order}
//   events, each {k, at: ms since the session's start, …}:
//     snap     {o: [owner per territory], a: [armies per territory], c?: [cards per seat], cur, phase, turn,
//               alive: [0|1 per seat], winner?}                  the full state: where a seek starts
//     place    {p, tid, n}                                       n armies placed
//     trade    {p, n, cards?}                                    cards traded for n armies (c[p] is told by 'cards')
//     attack   {p, from, to, ad: [dice], dd: [dice], la, ld, conq: 0|1, moved}
//                                                                losses; a conquest: `to` now p's with `moved` armies
//     fortify  {p, from, to, n}
//     phase    {p, phase}        turn {p, turn}                   whose turn, which phase, the turn's number
//     elim     {p, by?}          over {winner}                    winner -1: no winner
//     set      {tid, o, a}                                       a territory as it is now (the recorder's correction
//                                                                when the game told less than what changed)
//     cards    {c: [cards per seat]}      card {p}                 the hands' sizes; p drew a card
//     log      {text}                                            a line of the game's own log
//   and two that fromLog() adds for the player (they are not in the room's log as events):
//     sys      {type: join | leave | host | pause | resume | hide, seat?, name?, reason?}   the room's system entries
//     chat     {seat, name, text, hidden}                        a player's message, plain text (hidden: no text)
//     gap      {ms}                                              a long silence in the room: "… später"
//   every event from fromLog() carries seq (its place in the room's log) and t (the server's clock, unix ms)
//
//   position i (0 … events.length) = the state after the first i events
//   stateAt(i): the last snap before i, then every event after it  ==  stepping from 0 (the test proves it)
import { $t, $name, unit } from '../lang/t.js';

export function blank(n, players) {
  return { o: new Array(n).fill(-1), a: new Array(n).fill(0), c: null, cur: 0, phase: '', turn: 0,
           alive: new Array(players).fill(1), winner: null };
}

export function clone(s) {
  return { o: s.o.slice(), a: s.a.slice(), c: s.c ? s.c.slice() : null, cur: s.cur, phase: s.phase, turn: s.turn,
           alive: s.alive.slice(), winner: s.winner };
}

export function same(x, y) {
  const arr = (p, q) => (p === null || q === null) ? p === q : p.length === q.length && p.every((v, i) => v === q[i]);
  return arr(x.o, y.o) && arr(x.a, y.a) && arr(x.c, y.c) && arr(x.alive, y.alive) && x.cur === y.cur && x.phase === y.phase
    && x.turn === y.turn && x.winner === y.winner;
}

/** the state after event e (s is changed in place) */
export function apply(s, e) {
  switch (e.k) {
    case 'snap':
      s.o = e.o.slice(); s.a = e.a.slice(); s.c = e.c ? e.c.slice() : null; s.cur = e.cur; s.phase = e.phase; s.turn = e.turn;
      s.alive = e.alive.slice(); s.winner = e.winner === undefined || e.winner === null ? null : e.winner;
      break;
    case 'place': s.a[e.tid] += e.n; break;
    case 'attack':
      s.a[e.from] -= e.la; s.a[e.to] -= e.ld;
      if (e.conq) { s.o[e.to] = e.p; s.a[e.to] = e.moved; s.a[e.from] -= e.moved; }
      break;
    case 'fortify': s.a[e.from] -= e.n; s.a[e.to] += e.n; break;
    case 'phase': s.cur = e.p; s.phase = e.phase; break;
    case 'turn': s.cur = e.p; s.turn = e.turn; break;
    case 'elim': s.alive[e.p] = 0; break;
    case 'over': s.winner = e.winner >= 0 ? e.winner : null; s.phase = 'over'; break;
    case 'set': s.o[e.tid] = e.o; s.a[e.tid] = e.a; break;
    case 'cards': s.c = e.c.slice(); break;
    case 'card': if (s.c) s.c[e.p]++; break;
    default: break;                                    // trade, log: nothing on the board
  }
  return s;
}

export class Replay {
  constructor(n, players) {
    this.n = n; this.players = players; this.events = []; this.snaps = []; this.turns = [];
  }
  get length() { return this.events.length; }
  push(events) {
    for (const e of events) {
      if (e.k === 'snap') this.snaps.push(this.events.length);
      if (e.k === 'turn') this.turns.push(this.events.length);
      this.events.push(e);
    }
  }
  /** the state after the first i events, from the last snapshot before i */
  stateAt(i) {
    i = Math.max(0, Math.min(this.events.length, i));
    let lo = 0, hi = this.snaps.length - 1, at = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (this.snaps[m] < i) { at = this.snaps[m]; lo = m + 1; } else hi = m - 1; }
    const s = blank(this.n, this.players);
    for (let j = Math.max(0, at); j < i; j++) apply(s, this.events[j]);
    return s;
  }
  /** the position of the next / previous turn start from position i (a turn starts before its 'turn' event) */
  turnAfter(i) { for (const t of this.turns) if (t > i) return t; return this.events.length; }
  turnBefore(i) { for (let j = this.turns.length - 1; j >= 0; j--) if (this.turns[j] < i - 1) return this.turns[j]; return 0; }
  /** the position just before the entry with log seq `seq` (how many events lie before it), and back */
  posOfSeq(seq) { let lo = 0, hi = this.events.length; while (lo < hi) { const m = (lo + hi) >> 1; if ((this.events[m].seq ?? m) < seq) lo = m + 1; else hi = m; } return lo; }
  seqOfPos(i) { return i < this.events.length ? (this.events[i].seq ?? i) : (this.events.length ? (this.events[this.events.length - 1].seq ?? this.events.length - 1) + 1 : 0); }
  /** the last attack at or before position i within the same turn, else null */
  attackAt(i) {
    for (let j = i - 1; j >= 0 && j > i - 40; j--) {
      const e = this.events[j];
      if (e.k === 'attack') return e;
      if (e.k === 'turn') break;
    }
    return null;
  }
}

export const GAP_MS = 10 * 60 * 1000;
/** a room's log entries (kind event / system; cmd entries are skipped) -> the player's events, a 'gap' where the
 *  room was silent for more than GAP_MS; prevT: the t of the entry before these (0: none) */
export function fromLog(entries, prevT = 0) {
  const out = [];
  for (const e of entries) {
    if (e.kind !== 'event' && e.kind !== 'system' && e.kind !== 'chat') continue;
    if (prevT && e.t - prevT > GAP_MS) out.push({ k: 'gap', ms: e.t - prevT, seq: e.seq, t: e.t });
    prevT = e.t;
    if (e.kind === 'chat') out.push({ k: 'chat', seat: e.seat, name: String(e.data.name || ''), text: String(e.data.text || ''), hidden: !!e.data.hidden, seq: e.seq, t: e.t });
    else if (e.kind === 'system') out.push({ ...e.data, k: 'sys', target: e.data.seq, seq: e.seq, t: e.t });      // target: the seq a 'hide' names
    else out.push({ ...e.data, seq: e.seq, t: e.t });
  }
  return out;
}
