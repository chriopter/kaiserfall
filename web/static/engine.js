// The engine: the rules core (core.wasm) and everything that talks to it. It runs in a Web Worker (core-worker.js), so
// no computer player's turn, no catching up of a room's log and no hashing ever holds the page's frames (the tests
// run it in their own thread).
//
//   message in ──▶ handle(msg) ──▶ reply {…, st: what changed in the state, ev: what happened, h: the state's hash}
//
//   init   {rules, nets, b}         the map's rules text, the nets to load, the bundle's build ─▶ {info, rules, nets}
//   new    {seed, seats, scenario, view}   a new game; view: the seat whose hand the page shows
//   do     {list: [intent]}         the local player's wishes: each becomes one or more wire commands (a place
//                                   that uses up the armies also ends the phase, a conquest also moves in)
//                                   ─▶ {results, wire: [commands as a room sends them, each with the hash after it]}
//   apply  {cmds: [wire command]}   commands of other clients, checked by the core like the local ones; stops at
//                                   the first one refused or whose hash differs ─▶ {applied, bad}
//   save   ─▶ {blob, h}      load {blob, view, keep} ─▶ as new (keep: only what differs)      view {view} ─▶ the state, whole
//
//   chance {from, to, mode, n, keep} ─▶ {take, lossA, lossD}      suggest {net} ─▶ the computer player's next action
//   think  {seat} ─▶ the computer player's whole turn, as apply, and what it weighed: {thoughts: [{seat, kind, mark (events
//                    told before it), pick, best, options: [{a, d, y, x}]}]} (core/wasm bw_thoughts; for the CPU Coach)
//   overdue ─▶ {action}: the seat's time is up: the next command that ends its turn by the rules (play.rs overdue)
//
// Wire commands (also the room log's `cmd` data): {k, a: [numbers], s: seat, h: hash after}
//   trade [card, card, card] · place [territory, n] · fight [from, to, mode, n, keep] (mode 0 one roll, 1 at most n
//   armies at stake, 2 to the end, 3 wearing down; keep: the source's floor) · move [n] (armies into the conquest) ·
//   adjust [n] (change that) ·
//   fortify [from, to, n] · phase [] · turn [] · bot [seat] (a computer player's whole turn) · seat [seat] (that
//   computer seat is a human's from now on: a game begun in its late phase)
//
// === files === core === state === events === commands === messages ===

// === files ===
const NODE = typeof process !== 'undefined' && !!process.versions?.node && typeof window === 'undefined' && typeof WorkerGlobalScope === 'undefined';

/** a file beside this one: its bytes (Node reads the disk, the browser fetches) */
async function file(rel, b) {
  if (NODE) {
    const [fs, url] = await Promise.all([import('node:fs/promises'), import('node:url')]);
    return new Uint8Array(await fs.readFile(url.fileURLToPath(new URL(rel, import.meta.url))));
  }
  const r = await fetch(new URL(rel + '?b=' + b, import.meta.url));
  if (!r.ok) throw new Error(rel + ': ' + r.status);
  return new Uint8Array(await r.arrayBuffer());
}

const PHASES = ['reinforce', 'attack', 'fortify'];
const hex = (lo, hi) => (hi >>> 0).toString(16).padStart(8, '0') + (lo >>> 0).toString(16).padStart(8, '0');

/** one engine: one core, one game at a time */
export function createEngine() {
  // === core ===
  let X = null, view = -1, last = null, humans = [];
  const utf8 = new TextDecoder(), utf8enc = new TextEncoder();
  /** the numbers of the core's last answer (a copy: the core's memory moves) */
  const nums = (n) => (n > 0 ? Array.from(new Int32Array(X.memory.buffer, X.bw_out(), n)) : []);
  const text = (n) => (n > 0 ? utf8.decode(new Uint8Array(X.memory.buffer, X.bw_text(), n)) : '');
  const why = () => text(X.bw_text_len());
  /** bytes or a text into the core's input buffer -> the length */
  function put(bytes) {
    if (typeof bytes === 'string') bytes = utf8enc.encode(bytes);
    const at = X.bw_in(bytes.length);            // first: making room may move the memory
    new Uint8Array(X.memory.buffer, at, bytes.length).set(bytes);
    return bytes.length;
  }
  /** the next game's seats, all eight: they are part of the saved state, a larger game before this one must leave nothing in it */
  const sit = (seats, teams) => { for (let i = 0; i < 8; i++) { X.bw_seat(i, seats[i] ?? 0); X.bw_team(i, teams?.[i] ?? i); } };
  /** the rules a game is begun with, as one number (core/wasm bw_growth) */
  const bonusOf = (msg) => (msg.growth || 0) | (msg.cards || 0) << 8 | (msg.relief ? 1 : 0) << 16 | (msg.rounds ? 1 : 0) << 17 | (msg.spoils ? 1 : 0) << 18 | (msg.even ? 1 : 0) << 19 | (msg.bond ? 1 : 0) << 20 | (msg.levy || 0) << 21 | (msg.lot ? 1 : 0) << 28;
  const hash = () => { const [lo, hi] = nums(X.bw_state_hash()); return hex(lo, hi); };

  async function boot({ rules, nets = [], b = 'dev' }) {
    X = (await WebAssembly.instantiate(await file('./core.wasm', b), {})).instance.exports;
    if (X.bw_map(put(rules)) < 0) throw new Error('map: ' + why());
    const loaded = [];
    // a net keeps its slot whatever happens to the others: rooms and saved games name the slot
    const files = await Promise.all(nets.map(name => file(`./nets/${name}.net`, b).catch(e => e)));
    nets.forEach((name, i) => {
      const bad = files[i] instanceof Error ? files[i].message : X.bw_net(i, put(files[i])) < 0 ? why() : '';
      if (bad) console.warn(`Netz ${name} nicht geladen:`, bad);
      loaded.push(bad ? '' : name);
    });
    const m = nums(X.bw_map_info()), [n, conts, sides] = m;
    let i = 4;
    const bonus = m.slice(i, i + conts); i += conts;
    const cont = [], adj = [];
    for (let t = 0; t < n; t++) { cont.push(m[i]); const deg = m[i + 1]; adj.push(m.slice(i + 2, i + 2 + deg)); i += 2 + deg; }
    const name = (kind, k) => text(X.bw_name(kind, k));
    return { info: { n, bonus, cont, adj, names: cont.map((_, t) => name(0, t)), contNames: bonus.map((_, c) => name(1, c)),
      sides: Array.from({ length: sides }, (_, s) => name(2, s)) }, rules: text(X.bw_rules()), nets: loaded };
  }

  // === state ===
  /** what changed since the last answer: the head (20 numbers, core/wasm bw_state), the seats, the territories that
   *  differ as [id, owner, armies, may march], the hand of the seat the page shows and the set it could trade */
  function state(whole) {
    const v = nums(X.bw_state());
    if (!v.length) return null;
    const n = v[14], seats = v[15], terr = v.slice(20, 20 + 3 * n);
    const t = [];
    for (let k = 0; k < n; k++) {
      if (whole || !last || last[3 * k] !== terr[3 * k] || last[3 * k + 1] !== terr[3 * k + 1] || last[3 * k + 2] !== terr[3 * k + 2]) t.push(k, terr[3 * k], terr[3 * k + 1], terr[3 * k + 2]);
    }
    last = terr;
    humans = [];
    for (let p = 0; p < seats; p++) humans.push(v[20 + 3 * n + 4 * p + 2] === -1);
    const st = { hd: v.slice(0, 20), seats: v.slice(20 + 3 * n, 20 + 3 * n + 4 * seats), t, hand: [], set: null };
    if (view >= 0 && view < seats) {
      st.hand = nums(X.bw_hand(view));
      if (v[1] === view && v[2] < 0) { const b = nums(X.bw_best_set()); if (b.length === 3) st.set = b; }
    }
    return st;
  }

  // === events ===
  /** what happened since the last call, as the 'bollwerk:action' details (core/wasm bw_events) */
  function events() {
    const v = nums(X.bw_events()), out = [];
    for (let i = 0; i < v.length; i += 16) {
      const [kind, p, a, b, c, d, e, f, g, h, j, k, l, m, n, o] = v.slice(i, i + 16);
      if (kind === 1) out.push({ t: 'turn', p, turnNo: a });
      else if (kind === 2) out.push({ t: 'phase', p, phase: PHASES[a] });
      else if (kind === 3) out.push({ t: 'trade', p, cards: [a, b, c], value: d, bonus: [a, b, c].filter((x, q) => [e, f, g][q] === 1) });
      else if (kind === 4) out.push({ t: 'place', p, terr: a, n: b });
      else if (kind === 5) out.push({ t: 'attack', p, from: a, to: b, a: [e, f, g].slice(0, d), d: [j, k].slice(0, h), lossA: l, lossD: m, conquered: n === 1, moved: o, foe: c });
      else if (kind === 6) out.push({ t: 'fortify', p, from: a, to: b, n: c });
      else if (kind === 7) out.push(humans[p] ? { t: 'card', p, card: a } : { t: 'card', p });      // a computer player's card stays hidden
      else if (kind === 8) out.push({ t: 'eliminated', p, by: a });
      else if (kind === 9) out.push({ t: 'over', winner: p, turnNo: a });
    }
    return out;
  }

  const pack = (more, whole) => ({ ...more, st: state(whole), ev: events(), h: hash() });

  // === commands ===
  /** a wire command into the core -> >= 0 done, < 0 refused (-code) */
  function exec(c) {
    const a = c.a || [];
    switch (c.k) {
      case 'trade': return X.bw_trade_cards(a[0], a[1], a[2]);
      case 'place': return X.bw_place(a[0], a[1]);
      case 'fight': return X.bw_fight(a[0], a[1], a[2], a[3], a[4]);
      case 'adjust': return X.bw_adjust(a[0]);
      case 'seat': return X.bw_take_seat(a[0]);
      case 'move': return X.bw_move_in(a[0]);
      case 'fortify': return X.bw_fortify(a[0], a[1], a[2]);
      case 'phase': return X.bw_end_phase();
      case 'turn': return X.bw_end_turn();
      case 'bot': return X.bw_bot_seat(a[0]);
      default: return -4;
    }
  }
  const refused = (r) => ({ r, code: -r, reason: text(X.bw_reason(-r)) });
  const head = () => nums(Math.min(20, X.bw_state()));

  /** how many armies follow a conquest: 'all' but one (the default), 'half', 'min' (the dice rolled) or a number */
  function moving(min, max, move) {
    const n = typeof move === 'number' ? move : move === 'min' ? min : move === 'half' ? Math.ceil((min + max) / 2) : max;
    return Math.max(min, Math.min(max, Math.trunc(n)));
  }
  const STOPS = ['once', 'conquered', 'cannot', 'commit', 'keep', 'weardown'];
  /** a fight's mode as the core's numbers: 'once' | 'all' | 'weardown' | {commit: n} -> [mode, n] */
  const modeOf = (m) => (m && typeof m === 'object' && m.commit !== undefined ? [1, Math.max(0, Math.trunc(m.commit))] : m === 'all' ? [2, 0] : m === 'weardown' ? [3, 0] : [0, 0]);
  const rollOf = (v) => ({ a: v.slice(1, 1 + v[0]), d: v.slice(5, 5 + v[4]), lossA: v[7], lossD: v[8], conquered: v[9] === 1, moved: v[10], min: v[11], max: v[12],
    eliminated: v[14] === 1 ? v[13] : null, foe: v[13], waits: v[15] === 1 });

  /** one wish of the local player -> its result; the wire commands it became are added to `wire` */
  function intent(it, wire) {
    const seat = head()[1];
    /** a wire command: done -> on the wire with the hash after it; `n`: that many numbers of the core's answer */
    const run = (c, n = 0) => {
      const r = exec(c);
      if (r < 0) return { r };
      const out = n ? nums(n) : null;
      wire.push({ ...c, s: seat, h: hash() });
      return { r, out };
    };
    if (it.k === 'place') {
      const before = head(), n = it.all ? before[4] : Math.min(it.n, before[4]);
      const { r } = run({ k: 'place', a: [it.t, n] });
      if (r < 0) return refused(r);
      // the last army placed at the turn's start opens the attack
      if (before[0] === 0 && head()[4] === 0) run({ k: 'phase', a: [] });
      return { r: n };
    }
    if (it.k === 'attack') {
      const { r, out } = run({ k: 'fight', a: [it.from, it.to, ...modeOf(it.mode), Math.max(0, Math.trunc(it.keep || 0))] }, 20);
      if (r < 0) return refused(r);
      const roll = rollOf(out.slice(3, 19));
      if (roll.waits) {
        roll.moved = moving(roll.min, roll.max, it.move);
        if (run({ k: 'move', a: [roll.moved] }).r === 1) roll.eliminated = roll.foe;
      }
      return { r, rolls: out[0], lossA: out[1], lossD: out[2], conquered: roll.conquered, last: roll, eliminated: roll.eliminated, stop: STOPS[out[19]] };
    }
    if (it.k === 'trade') {
      const h = nums(X.bw_hand(seat)), set = it.set || nums(X.bw_best_set());
      if (!set || set.length !== 3) return refused(-10);
      if (set.some(i => !(Number.isInteger(i) && i >= 0 && 2 * i < h.length))) return refused(-9);
      const { r } = run({ k: 'trade', a: set.map(i => h[2 * i]) });
      return r < 0 ? refused(r) : { r };
    }
    if (!['bot', 'adjust', 'move', 'fortify', 'phase', 'turn'].includes(it.k)) return refused(-4);
    const { r } = run(it.k === 'bot' ? { k: 'bot', a: [seat] } : { k: it.k, a: it.a || [] });
    return r < 0 ? refused(r) : { r };
  }

  // === the late start ===
  /** a game that begins in its late phase: computer players play the opening from the seed until the board is what
   *  `late` asks for, at the start of a turn; then one of the survivors' seats is the human's.
   *  late: {alive, armies, stack, minTurns, turns, seat: 'strong' | 'mid' | 'weak'}: stop when at most `alive` players
   *  are left or `armies` stand on the board (stack > 0 instead: when the largest stack has that many), never before
   *  minTurns, at the latest after `turns`. A seed whose game ends before that: the next seed. */
  function late(msg) {
    const L = msg.late, seats = msg.seats.map(k => (k === -1 ? 0 : k));
    let wire = [], found = null;
    const board = () => {
      const v = nums(X.bw_state()), n = v[14], count = v[15], own = new Array(count).fill(0), arm = new Array(count).fill(0);
      let total = 0, max = 0;
      for (let t = 0; t < n; t++) { const o = v[20 + 3 * t], a = v[21 + 3 * t]; own[o]++; arm[o] += a; total += a; if (a > max) max = a; }
      const alive = [];
      for (let p = 0; p < count; p++) if (v[20 + 3 * n + 4 * p] === 1 && v[20 + 3 * n + 4 * p + 2] !== -2) alive.push(p);
      return { cur: v[1], won: v[2] >= 0, turns: v[3], total, max, alive, own, arm };
    };
    /** the opening from a seed -> the board where it stops, or null when the game ends first; stopAt: stop there at the latest */
    const open = (seed, stopAt) => {
      X.bw_growth(bonusOf(msg));
      sit(seats, msg.teams);
      if (X.bw_new(Math.floor(seed / 2 ** 32) >>> 0, seed >>> 0, seats.length, msg.scenario ? 1 : 0) < 0) throw new Error(why());
      X.bw_events();
      wire = [];
      for (let i = 0; i < 6000; i++) {
        const b = board();
        if (b.won) return { ended: b.turns };
        const met = L.stack > 0 ? b.max >= L.stack : b.alive.length <= L.alive || b.total >= L.armies;
        if ((met && b.turns >= L.minTurns && b.alive.length >= 2) || b.turns >= (stopAt ?? L.turns)) return b;
        if (X.bw_bot_seat(b.cur) < 0) return { ended: b.turns };
        X.bw_events();
        wire.push({ k: 'bot', a: [b.cur], s: b.cur, h: hash() });
      }
      return { ended: 6000 };
    };
    let seed = msg.seed, first = null;
    for (let variant = 0; variant < 40 && !found; variant++) {
      seed = msg.seed + variant;
      const b = open(seed, null);
      if (b.ended === undefined) found = b; else if (variant === 0) first = b.ended;
    }
    // no seed gets there (a small map, a high target): the first seed's game at two thirds of its length
    if (!found) { seed = msg.seed; found = open(seed, Math.max(1, Math.floor(first * 2 / 3))); }
    const rank = found.alive.slice().sort((p, q) => found.own[q] - found.own[p] || found.arm[q] - found.arm[p] || p - q);
    const seat = rank[L.seat === 'strong' ? 0 : L.seat === 'weak' ? rank.length - 1 : Math.floor(rank.length / 2)];
    if (X.bw_take_seat(seat) < 0) throw new Error('the late start found no seat');
    wire.push({ k: 'seat', a: [seat], s: found.cur, h: hash() });
    X.bw_events();
    view = seat; last = null;
    return pack({ total: nums(X.bw_state())[15], kinds: nums(X.bw_kinds()), wire,
      late: { seed, seat, opening: found.turns, alive: found.alive.length, armies: found.total, stack: found.max, rank: rank.indexOf(seat) + 1 } }, true);
  }

  // === messages ===
  const WHY = ['', 'must_trade', 'set_ready', 'border_threat', 'target_group', 'weak_neighbour', 'front', 'finish_player', 'breaks_bonus', 'completes_group',
    'nothing_worth_it', 'hold_border', 'advance', 'to_front', 'nothing_to_move', 'next_phase'];
  /** a command the core names (bw_suggest, bw_overdue), in the page's words */
  function actionOf(v) {
    if (v[0] === 1) { const h = nums(X.bw_hand(head()[1])).filter((_, i) => i % 2 === 0), cards = [v[1], v[2], v[3]]; return { k: 'trade', cards, set: cards.map(c => h.indexOf(c)) }; }
    if (v[0] === 2) return { k: 'place', terr: v[1], n: v[2] };
    if (v[0] === 3) return { k: 'attack', from: v[1], to: v[2] };
    if (v[0] === 4) return { k: 'move', n: v[1] };
    if (v[0] === 5) return { k: 'fortify', from: v[1], to: v[2], n: v[3] };
    return { k: v[0] === 6 ? 'endPhase' : 'endTurn' };
  }
  function handle(msg) {
    switch (msg.op) {
      case 'new': {
        if (msg.late) return late(msg);
        X.bw_growth(bonusOf(msg));
        sit(msg.seats, msg.teams);
        const total = X.bw_new(Math.floor(msg.seed / 2 ** 32) >>> 0, msg.seed >>> 0, msg.seats.length, msg.scenario ? 1 : 0);
        if (total < 0) return { error: why() };
        view = msg.view ?? -1; last = null;
        return pack({ total, kinds: nums(X.bw_kinds()) }, true);
      }
      case 'do': {
        const wire = [], results = [];
        for (const it of msg.list) { const r = intent(it, wire); results.push(r); if (r.r < 0) break; }
        return pack({ results, wire });
      }
      case 'apply': {
        let applied = 0, bad = null;
        for (const c of msg.cmds) {
          const seat = head()[1];
          if (c.s !== undefined && c.s !== null && c.s !== seat) { bad = { at: applied, cmd: c, code: 18, reason: `seat ${c.s} sent it, seat ${seat} is to move` }; break; }
          const r = exec(c);
          if (r < 0) { bad = { at: applied, cmd: c, code: -r, reason: text(X.bw_reason(-r)) }; break; }
          applied++;
          if (c.h) { const mine = hash(); if (mine !== c.h) { bad = { at: applied - 1, cmd: c, hash: mine, theirs: c.h, reason: 'the states differ' }; break; } }
        }
        return pack({ applied, bad });
      }
      case 'think': {
        X.bw_listen();
        const r = X.bw_bot_seat(msg.seat);
        if (r < 0) return { error: text(X.bw_reason(-r)) };
        const n = X.bw_thoughts(), v = new Int32Array(X.memory.buffer, X.bw_out(), n).slice(), f = new Float32Array(v.buffer), thoughts = [];
        for (let i = 0; i < n;) {
          const [seat, kind, mark, pick, best, count, k] = v.slice(i, i += 7), options = [];
          for (let o = 0; o < count; o++, i += 3 + k) options.push({ a: v[i], d: v[i + 1], y: f[i + 2], x: f.slice(i + 3, i + 3 + k) });
          thoughts.push({ seat, kind: ['place', 'attack', 'more', 'move', 'march'][kind], mark, pick, best, options });
        }
        return pack({ thoughts });
      }
      case 'save': {
        const n = X.bw_save();
        if (n < 0) return { error: 'no game' };
        return { blob: new Uint8Array(X.memory.buffer, X.bw_text(), n).slice(), h: hash() };
      }
      case 'load': {
        const total = X.bw_load(put(msg.blob));
        if (total < 0) return { error: why() };
        view = msg.view ?? -1; if (!msg.keep) last = null;
        X.bw_events();                           // a loaded game begins with nothing to tell
        return pack({ total, kinds: nums(X.bw_kinds()) }, !msg.keep);
      }
      case 'view': view = msg.view ?? -1; return pack({}, true);
      case 'chance': {
        const n = X.bw_chance(msg.from, msg.to, ...modeOf(msg.mode), Math.max(0, Math.trunc(msg.keep || 0)));
        if (n < 0) return { odds: null };
        const v = nums(n);
        return { odds: { take: v[0] / 1e6, lossA: v[1] / 1e3, lossD: v[2] / 1e3 } };
      }
      case 'suggest': {
        const n = X.bw_suggest(msg.net || 0);
        if (n < 0) return { hint: null };
        const v = nums(n), action = actionOf(v);
        return { hint: { action, why: WHY[v[4]] || '', a: v[5], d: v[6], n: v[7], chance: v[8] < 0 ? null : { take: v[8] / 1e6, lossA: v[9] / 1e3, lossD: v[10] / 1e3 } } };
      }
      case 'overdue': { const n = X.bw_overdue(); return { action: n < 0 ? null : actionOf(nums(n)) }; }
      case 'simhash': { const [lo, hi] = nums(X.bw_hash()); return { sim: hex(lo, hi) }; }
      default: return { error: 'unknown message ' + msg.op };
    }
  }

  return { boot, handle };
}
