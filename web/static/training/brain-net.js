// brain-net.js -- the nets and what they weighed, as the rules core tells it (no page, no drawing)
//
//   nets/<id>.net ─▶ parseNet ─▶ {attack, place: layers of weights, and the rule: miss, bold, firm, quit, idle, first, his character: shy, wreck,
//                                 wall, rush (0 in nets before 2026-12-20)}                                    format 2: core/src/net.rs `Deep`
//   the core's saved game ─▶ readGame ─▶ {owner, armies, turns, players, …}                        core/src/play.rs save()
//   engine.js op 'think': a turn's events and thoughts ─▶ turnDecisions ─▶ every decision with the board it was made on, its
//        options {a, d, x: the inputs, y: the score}, what was taken, what the net liked best, and the events it led to
//   lit(net, x) ─▶ the value of every neuron, layer by layer. Every sum is rounded to 32 bits like the core's
//   manner(net, d, …) ─▶ why his character took another than the net's best
//
// === nets === his character === the saved game === a turn ===
const f = Math.fround;

// === nets ===
/** a net file's text -> its two nets and its rule; throws when it is none of format 2 */
export function parseNet(text) {
  const lines = text.trim().split('\n'), [what, format, attack, place, ...rule] = lines.shift().trim().split(' '), w = Float32Array.from(lines, Number);
  if (what !== 'bollwerk-net' || format !== '2' || w.some(v => !Number.isFinite(v))) throw new Error('not a net of format 2');
  let at = 0;
  const layers = sizes => { const s = sizes.split('-').map(Number), out = { size: s, layers: [] }; for (let l = 0; l + 1 < s.length; l++) { const n = (s[l] + 1) * s[l + 1]; out.layers.push(w.subarray(at, at + n)); at += n; } return out; };
  const net = { attack: layers(attack), place: layers(place), miss: +rule[0], bold: +rule[1], firm: +rule[2], quit: +rule[3], idle: +rule[4], first: +rule[5], shy: +rule[6] || 0, wreck: +rule[7] || 0, wall: +rule[8] || 0, rush: +rule[9] || 0, reap: +rule[10] || 0, weights: w.length };
  if (at !== w.length) throw new Error('a net with ' + w.length + ' weights, not ' + at);
  return net;
}
/** every neuron's value for the inputs x -> [x, the inner layers (−1 … 1), [the score]] */
export function lit(net, x) {
  const out = [Float32Array.from(x)];
  net.layers.forEach((w, l) => {
    const from = out[l], n = net.size[l + 1], to = w.slice(from.length * n, (from.length + 1) * n);
    for (let i = 0; i < from.length; i++) if (from[i] !== 0) for (let k = 0; k < n; k++) to[k] = f(to[k] + f(w[i * n + k] * from[i]));
    if (l + 1 < net.layers.length) for (let k = 0; k < n; k++) to[k] = f(to[k] / f(1 + Math.abs(to[k])));
    out.push(to);
  });
  return out;
}
export const score = (net, x) => lit(net, x).at(-1)[0];

// === his character ===
/** how much of his restraint is left in a round (core/src/mind.rs patience, of 28): all for twelve rounds, none after forty */
const calm = round => Math.min(28, Math.max(0, 40 - round)), share = (v, round) => Math.floor(v * calm(round) / 28);
/** Juno's least ratio in a round, in tenths */
export const shyNeed = (net, round) => share(net.shy || 0, round);
/** why a decision `d` (turnDecisions) went another way than his net's best: 'reap' | 'shy' | 'wreck' | 'wall' | 'rush', or '' when it did not or was
 *  a miss. The same sums as `choose` in core/src/mind.rs: what he likes is added to the net's score, what he shies away from is not taken.
 *  me: his seat, round: the rounds played (the core's state, hd[17]), cont: the continent of every land */
export function manner(net, d, me, round, cont) {
  if (d.pick === d.best) return '';
  if (d.kind === 'move') return net.rush && d.pick === 0 ? 'rush' : '';
  // the last land of a continent, and enough armies beside it (core/src/net.rs reaps)
  if (net.reap && round > 0 && d.pick >= 0 && ['attack', 'more'].includes(d.kind)) { const o = d.options[d.pick], a = d.armies[o.a]; if (a > 1 && (a - 1) * 10 >= net.reap * d.armies[o.d] + 10 && cont.every((k, t) => k !== cont[o.d] || t === o.d || d.owner[t] === me)) return 'reap'; }
  if (!(net.shy || net.wreck || net.wall) || d.kind === 'march') return '';
  const attack = d.kind === 'attack' || d.kind === 'stop', fight = attack || d.kind === 'more', need = shyNeed(net, round);
  const whole = (p, c) => cont.every((k, t) => k !== c || d.owner[t] === p);
  const likes = o => [fight && d.owner[o.d] !== me && whole(d.owner[o.d], cont[o.d]) ? share(net.wreck, round) / 1000 : 0,
    (d.kind === 'place' ? whole(me, cont[o.d]) : fight && o.x[4] === 1) ? share(net.wall, round) / 1000 : 0];
  const ok = o => !attack || d.armies[o.a] * 10 >= need * d.armies[o.d];
  let want = -1, most = fight ? 0 : -Infinity;
  d.options.forEach((o, i) => { const [w, l] = likes(o), v = Math.fround(Math.fround(o.y + Math.fround(w)) + Math.fround(l)); if (v > most && ok(o)) { most = v; want = i; } });
  if (want !== d.pick) return '';
  const best = d.options[d.best], [w, l] = d.pick >= 0 ? likes(d.options[d.pick]) : [0, 0], [bw, bl] = best ? likes(best) : [0, 0];
  return best && !ok(best) ? 'shy' : w > bw ? 'wreck' : l > bl ? 'wall' : '';
}

// === the saved game ===
/** engine.js op 'save': who plays the seats, then the core's state; only what is drawn */
export function readGame(blob) {
  const v = new DataView(blob.buffer, blob.byteOffset, blob.byteLength);
  let at = 8 + 4 + 8;
  const u8 = () => v.getUint8(at++), u32 = () => { at += 4; return v.getUint32(at - 4, true); }, list = (n, read) => Array.from({ length: n }, read);
  const n = u8(), players = u8(), cur = u8(), winner = u8(); at += 4;
  u32(); const turns = u32(); at += 8 + 8;
  return { players, cur, winner, turns, owner: list(n, u8), armies: list(n, u32) };
}

// === a turn ===
/** an event of a turn on the board g */
export function happen(g, e) {
  if (e.t === 'place') g.armies[e.terr] += e.n;
  else if (e.t === 'trade') for (const t of e.bonus) g.armies[t] += 2;
  else if (e.t === 'attack') { g.armies[e.from] -= e.lossA; g.armies[e.to] -= e.lossD; if (e.conquered) { g.owner[e.to] = e.p; g.armies[e.from] -= e.moved; g.armies[e.to] = e.moved; } }
  else if (e.t === 'fortify') { g.armies[e.from] -= e.n; g.armies[e.to] += e.n; }
}
/** the thoughts of one turn on the board it began with -> the decisions in their order, each {kind: 'place' | 'attack' | 'more' |
 *  'move' | 'march' | 'stop' (an attack not begun), options, pick, best, missed, owner, armies, events: what it led to}. The four
 *  portions of the new armies are told at the end of the last one: `n` is what each brings */
export function turnDecisions(board, events, thoughts) {
  const g = { owner: board.owner.slice(), armies: board.armies.slice() }, out = [];
  let at = 0;
  thoughts.forEach((t, i) => {
    while (at < t.mark) happen(g, events[at++]);
    const next = thoughts[i + 1]?.mark ?? events.length, led = events.slice(t.mark, next).filter(e => e.t !== 'phase' && e.t !== 'turn');
    const d = { ...t, kind: t.kind === 'attack' && t.pick < 0 ? 'stop' : t.kind, missed: t.pick !== t.best, owner: g.owner.slice(), armies: g.armies.slice(), events: led };
    out.push(d);
    // the portions: as deep_place in core/src/mind.rs divides them; each stands before the next one is thought about
    if (d.kind === 'place' && thoughts[i + 1]?.mark !== t.mark) {
      const all = out.filter(x => x.kind === 'place' && x.mark === t.mark); let left = led.filter(e => e.t === 'place').reduce((n, e) => n + e.n, 0);
      for (let k = 4, j = 0; k > 0; k--) { const now = Math.ceil(left / k); if (!now) continue; all[j++].n = now; left -= now; }
      for (let j = 1; j < all.length; j++) { const o = all[j - 1].options[all[j - 1].pick]; all[j].armies = all[j - 1].armies.slice(); all[j].armies[o.d] += all[j - 1].n; }
    }
  });
  return out;
}
