// brain_check.mjs -- what the CPU Coach shows (web/static/training/brain-net.js) against the rules core: whole games of every kind of
// table; the same turn with and without notes; every score the page computes is the core's to the last bit; what was taken is what
// happened; the rule: the best is taken, or a miss is told as one.
//   docker run --rm --cpus=0.5 --memory=400m --network none -v "$PWD":/app:ro -w /app node:22-alpine node tests/brain_check.mjs [games]
import { createEngine } from '../web/static/engine.js'; import { BOTS, SLOTS } from '../web/static/site/bots.js';
import { parseNet, score, readGame, turnDecisions, happen } from '../web/static/training/brain-net.js'; import { readFileSync } from 'node:fs';
const games = Number(process.argv[2] || 24), e = createEngine(), plain = createEngine(), log = [];
for (const x of [e, plain]) await x.boot({ rules: '', nets: SLOTS });
const nets = {}; for (const b of BOTS) { const text = readFileSync(new URL(`../web/static/nets/${b.net}.net`, import.meta.url), 'utf8'); if (text.startsWith('bollwerk-net 2 ')) nets[SLOTS.indexOf(b.net) + 1] = parseNet(text); }
const ids = Object.keys(nets).map(Number), told = { turns: 0, decisions: 0, options: 0, missed: 0 }, bad = (...x) => { if (log.length < 8) log.push(x.join(' ')); };
const others = BOTS.filter(b => !nets[SLOTS.indexOf(b.net) + 1]).map(b => b.net); if (others.length) bad('not of format 2:', others);
const tables = [[2], [3], [4], [6], [3, [0, 1, 1]], [4, [1, 0, 0, 1]], [6, [0, 1, 0, 1, 0, 1]], [4, [0, 1, 1, 1]]];
for (let seed = 1; ids.length && seed <= games; seed++) {
  const [players, teams] = tables[seed % tables.length], seats = Array.from({ length: players }, (_, i) => ids[(seed * 3 + i) % ids.length]);
  const begin = { op: 'new', seed, seats, teams, growth: [5, 101, 102, 103, 20][seed % 5], cards: [0, 1, 2, 3, 4, 103, 110, 120][seed % 8], rounds: 1, relief: 1, spoils: seed % 4 ? 1 : 0, view: -1 };
  let st = e.handle(begin).st; plain.handle(begin);
  for (let k = 0; k < 200 && st.hd[2] < 0; k++) {
    const seat = st.hd[1], before = readGame(e.handle({ op: 'save' }).blob), r = e.handle({ op: 'think', seat }), p = plain.handle({ op: 'apply', cmds: [{ k: 'bot', a: [seat] }] }), at = `game ${seed} turn ${k}:`;
    st = r.st; told.turns++;
    if (r.h !== p.h || JSON.stringify(r.ev) !== JSON.stringify(p.ev)) bad(at, 'noting changed the turn');
    const net = nets[seats[seat]];
    for (const d of turnDecisions(before, r.ev, r.thoughts)) {
      told.decisions++; told.missed += d.missed; const battle = ['attack', 'more', 'stop'].includes(d.kind);
      for (const o of d.options) { told.options++; if (!Object.is(score(battle ? net.attack : net.place, o.x), o.y)) bad(at, d.kind, 'the score differs', score(battle ? net.attack : net.place, o.x), o.y); if (d.owner[o.a] !== seat && d.kind !== 'move') bad(at, d.kind, 'from a land that is not his'); }
      if (d.missed && !net.miss && !net.quit && !net.idle && !net.first) bad(at, 'a miss of one who never misses');
      const top = d.options.reduce((b, o, i) => (o.y > (b < 0 ? (battle ? 0 : -Infinity) : d.options[b].y) ? i : b), -1); if (top !== d.best) bad(at, d.kind, 'the best is', top, 'not', d.best);
      if (d.kind === 'attack') { const o = d.options[d.pick], a = d.events.find(x => x.t === 'attack'); if (a && (a.from !== o.a || a.to !== o.d)) bad(at, 'another attack than the one taken'); }
    }
    const g = { owner: before.owner, armies: before.armies }; for (const x of r.ev) happen(g, x);
    const now = readGame(e.handle({ op: 'save' }).blob); if (JSON.stringify([g.owner, g.armies]) !== JSON.stringify([now.owner, now.armies])) bad(at, 'the events do not lead to the board');
  }
}
console.log(JSON.stringify(told), log.length ? log : 'ok'); process.exit(log.length ? 1 : 0);
