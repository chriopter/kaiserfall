// recorder.js -- the game page's part in a room's recording. The game writes its actions into the room's log itself
// (game.js: the core's event details). What only the full state can tell are snapshots: this file adds one, as an
// event {k: 'snap', …}, at the host's start and at every turn change, so the replay can seek and the lobby's tiles and
// "Meine Spiele" know who owns what. It never touches the game and never throws into it.
//
// A room the server leads (led.js) records itself: nothing to do here.
//
//   every 250 ms   window.bollwerk.state ─▶ readState ─▶ the turn or the player to move changed, or the game ended?
//                  ─▶ window.bollwerkRoom.send([{kind: 'event', data: snap}])   (only while this seat is the host)
//
//   window.bollwerkRecorder: {room, seq}   (the open room for "Meine Spiele")
import { readState } from './recorder-core.js?v=9';

let key = '', busy = false, t0 = performance.now(), lastRoom = null;

function tick() {
  try {
    const c = window.bollwerkRoom, state = window.bollwerk && window.bollwerk.state;
    if (!c || c.role !== 'player' || !c.active || state?.led || c.host !== c.seat || !state || busy) return;
    const v = readState(state);
    if (!v) return;
    if (c.id !== lastRoom) { lastRoom = c.id; key = ''; t0 = performance.now(); }
    const now = c.id + ':' + v.turn + ':' + v.cur + ':' + (v.winner !== null);
    if (now === key) return;
    const snap = { k: 'snap', at: Math.round(performance.now() - t0), o: v.o, a: v.a, cur: v.cur, phase: v.winner !== null ? 'over' : v.phase, turn: v.turn, alive: v.alive };
    if (v.c) snap.c = v.c;
    if (v.winner !== null) snap.winner = v.winner;
    busy = true;
    c.send([{ kind: 'event', data: snap }]).then(r => { if (r.ok || r.finished) key = now; }).catch(() => { /* the next tick tries again */ }).finally(() => { busy = false; });
  } catch { /* the game goes on */ }
}
setInterval(tick, 250);

window.bollwerkRecorder = {
  get room() { const c = window.bollwerkRoom; return c && c.id ? c.id : null; },
  get seq() { const c = window.bollwerkRoom; return c ? c.end : 0; },
};
