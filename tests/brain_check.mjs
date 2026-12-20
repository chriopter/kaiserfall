// brain_check.mjs -- what the CPU Coach shows (web/static/training/brain-net.js) against the rules core: whole games of every kind of
// table; the same turn with and without notes; every score the page computes is the core's to the last bit; what was taken is what
// happened; the rule: the best is taken, or a miss is told as one. The character (brain-net.js manner): the same nets without their misses play
// whole games, and every decision that is not the net's best is told by his character, and no other. The profile's drives (drives.json) are current.
//   docker run --rm --cpus=0.5 --memory=400m --network none -v "$PWD":/app:ro -w /app node:22-alpine node tests/brain_check.mjs [games]
import { createEngine } from '../web/static/engine.js'; import { BOTS, SLOTS } from '../web/static/site/bots.js';
import { parseNet, score, readGame, turnDecisions, happen, manner } from '../web/static/training/brain-net.js'; import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { drives } from '../tools/coach_drives.mjs';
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

// === the character === the four with one, without misses, quits or idle turns: a copy of the core and its nets beside it
const tame = mkdtempSync(join(tmpdir(), 'brain-')), site = new URL('../web/static/', import.meta.url); mkdirSync(join(tame, 'nets'));
for (const f of ['engine.js', 'core.wasm']) copyFileSync(new URL(f, site), join(tame, f));
const keen = BOTS.filter(b => { const n = parseNet(readFileSync(new URL('nets/' + b.net + '.net', site), 'utf8')); return n.shy || n.wreck || n.wall || n.rush; }), plainNets = {};
for (const name of SLOTS) {
  let text = ''; try { text = readFileSync(new URL('nets/' + name + '.net', site), 'utf8'); } catch { continue; }
  if (keen.some(b => b.net === name)) { const lines = text.split('\n'), head = lines[0].trim().split(' '); for (const k of [4, 7, 8, 9]) head[k] = '0'; lines[0] = head.join(' '); text = lines.join('\n'); plainNets[name] = parseNet(text); }
  writeFileSync(join(tame, 'nets', name + '.net'), text);
}
const { createEngine: tamed } = await import(join(tame, 'engine.js')), c = tamed(), { info } = await c.boot({ rules: '', nets: SLOTS }), kept = { decisions: 0, other: 0, told: {} };
for (let seed = 1; keen.length && seed <= Math.max(4, games >> 1); seed++) {
  const players = [2, 3, 4, 6][seed % 4], seats = Array.from({ length: players }, (_, i) => SLOTS.indexOf(keen[(seed + i) % keen.length].net) + 1);
  let st = c.handle({ op: 'new', seed: 1000 + seed, seats, growth: 101, cards: 3, rounds: 1, relief: 1, spoils: 1, even: 1, view: -1 }).st;
  for (let k = 0; k < 240 && st.hd[2] < 0; k++) {
    const seat = st.hd[1], round = st.hd[17], before = readGame(c.handle({ op: 'save' }).blob), r = c.handle({ op: 'think', seat }), net = plainNets[SLOTS[seats[seat] - 1]];
    st = r.st;
    for (const d of turnDecisions(before, r.ev, r.thoughts)) {
      kept.decisions++; const why = manner(net, d, seat, round, info.cont);
      if (d.missed) { kept.other++; kept.told[why || '?'] = (kept.told[why || '?'] || 0) + 1; if (!why && round < 60) bad(`character, game ${seed} turn ${k}:`, d.kind, 'not the best, and not for his character'); }
      else if (why) bad(`character, game ${seed} turn ${k}:`, d.kind, 'told as his character, but it was the best');
    }
  }
}
if (keen.length && !kept.other) bad('character: nobody went another way than his net');
const now = JSON.stringify(drives()).replace(/\},"/g, '},\n"') + '\n'; if (readFileSync(new URL('training/drives.json', site), 'utf8') !== now) bad('drives.json is out of date: node tools/coach_drives.mjs');
console.log(JSON.stringify(told), JSON.stringify(kept), log.length ? log : 'ok'); process.exit(log.length ? 1 : 0);
