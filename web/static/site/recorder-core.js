// recorder-core.js -- the game's state in the recorder's terms. Pure: no DOM, no network (the Node test reads it too).
//
//   readState(window.bollwerk.state) ─▶ {n, o: [owner per territory], a: [armies], c: [cards per seat] | null, cur,
//                                        phase, turn, alive: [0|1 per seat], winner}   or null when there is no game
const int = (v, d = 0) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : d);

export function readState(s) {
  try {
    if (!s || !Array.isArray(s.players) || s.players.length < 2 || !Array.isArray(s.terr) || !s.terr.length) return null;
    const cards = s.players.map(p => (Array.isArray(p.cards) ? p.cards.length : Number.isFinite(p.cards) ? int(p.cards) : null));
    const w = s.winner;
    return {
      n: s.terr.length, o: s.terr.map(t => (t.owner === null || t.owner === undefined ? -1 : int(t.owner, -1))), a: s.terr.map(t => Math.max(0, int(t.armies))),
      c: cards.every(c => c !== null) ? cards : null,
      cur: Math.max(0, Math.min(s.players.length - 1, int(s.cur))),
      phase: String(s.phase ?? '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 16) || 'play',
      turn: Math.max(0, int(s.turnNo)),
      alive: s.players.map(p => (p.alive === false ? 0 : 1)),
      winner: w === undefined || w === null || int(w, -1) < 0 ? null : int(w),
    };
  } catch { return null; }
}
