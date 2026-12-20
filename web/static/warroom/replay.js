// replay.js -- one arena game played again from its seed with the rules core, and checked against what the arena said.
//
//   row [seed, players, winner seat, turns, trades, hash?] ─▶ the core: a new game of built-in players, one whole turn
//   per step ─▶ {ok, frames, hits, turns, winner, trades, hash}
//        frames  the owner of every territory after each turn (frame 0: the deal), turns + 1 rows of `n` bytes
//        hits    pairs [frame, territory]: the conquests of that turn
//        ok      winner, turns and trades equal the arena's (and the hash, when the row carries one)
//
// The arena's simulator (bollwerk-sim <map> <seed> <n> <players>) seats built-in players only, on the world map, in
// the random deal; tests/game_check.mjs holds the browser core to the native one for exactly these games.
// No DOM: the worker (replay-worker.js) and a Node check use the same code.

/** the core's map text from a map's data (as game-core.js builds it) */
export function rulesText(d) {
  if (typeof d.rules === 'string') return d.rules;
  const one = (v) => String(v).replace(/\s+/g, ' ').trim();
  return [...d.continents.map((c, i) => `C ${i} ${d.bonus[i]} ${one(c.name ?? c)}`), ...d.terr.map((t, i) => `T ${i} ${t.cont} ${one(t.name)}`),
    ...d.adj.map(([a, b]) => `A ${a} ${b}`), ...(d.sides || []).map((x, i) => `S ${i} ${one(x.name)}`),
    ...(d.start || []).map(([t, side, n]) => `H ${t} ${side} ${n}`)].join('\n') + '\n';
}

/** engine: engine.js createEngine() after boot(); n: the number of territories */
export function playGame(engine, n, row) {
  const [seed, players, wantWinner, wantTurns, wantTrades, wantHash] = row;
  let r = engine.handle({ op: 'new', seed, seats: new Array(players).fill(0), scenario: false, view: -1 });
  if (!r || r.error || !r.st) return { ok: false, why: r && r.error || 'no game' };
  const own = new Uint8Array(n), frames = [], hits = [];
  const take = (t) => { for (let i = 0; i < t.length; i += 4) own[t[i]] = t[i + 1]; frames.push(own.slice()); };
  take(r.st.t);
  let turns = 0, winner = -1, trades = 0;
  while (turns < 6000) {
    r = engine.handle({ op: 'do', list: [{ k: 'bot' }] });
    if (!r || r.error || !r.results || r.results[0].r < 0) return { ok: false, why: 'the core refused a turn' };
    turns++;
    for (const d of r.ev) if (d.t === 'attack' && d.conquered) hits.push(turns, d.to);
    take(r.st.t);
    winner = r.st.hd[2]; trades = r.st.hd[5];
    if (winner >= 0) break;
  }
  const hash = engine.handle({ op: 'simhash' }).sim;
  const ok = winner === wantWinner && turns === wantTurns && trades === wantTrades && (wantHash === undefined || wantHash === null || wantHash === hash);
  const flat = new Uint8Array(frames.length * n);
  frames.forEach((f, i) => flat.set(f, i * n));
  return { ok, why: ok ? '' : 'differs from the arena', frames: flat, hits: Uint16Array.from(hits), turns, winner, trades, hash, hashed: typeof wantHash === 'string' };
}
