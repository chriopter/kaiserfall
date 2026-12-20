// The tutorial's test: its steps (web/static/tutorial/tutorial.js) played to the end on the real core, as a player who
// does what the box says. Whatever changes the dice, the cards or the built-in player shows here.
//   node tests/tutorial_check.mjs     (in the Node container, as tests/game_check.mjs)
import { MAPS, loadMap } from '../web/static/maps/index.js';
import { GAME, STEPS } from '../web/static/tutorial/tutorial.js';
const G = await import('../web/static/game-core.js?map=tutorial');
const must = (ok, what) => { if (!ok) throw new Error(what); };
must(G.MAP === 'tutorial' && G.MAP_DATA.terr.length === 6, 'the little map');
must(!MAPS.some(m => m.id === 'tutorial') && await loadMap('tutorial') === null, 'it stands in no list');

// the drawing and the borders are the same
const m = G.buildMap(), touch = new Set();
for (const t of m.terr) for (const [c, r] of t.cells) for (const [a, b] of G.cellNeighbors(c, r)) { const o = m.cellTerr.get(a + ',' + b); if (o !== undefined && o > t.id) touch.add(t.id + '-' + o); }
must(JSON.stringify([...touch].sort()) === JSON.stringify(G.MAP_DATA.adj.map(p => p.join('-')).sort()), 'borders: ' + [...touch].sort());

const s = await G.newGame(GAME), seen = { roll: null, all: false };
G.onAction(d => { if (d.t === 'attack' && d.p === s.me && !seen.roll) seen.roll = d; });
must(s.me === 0 && s.myTurn && s.room.local && s.hand.length === 2, 'the first picture');
const said = [];
for (const p of STEPS) {
  let n = 0;
  said.push(p.text(t => s.terr[t].name));
  if (p.dice) { const { a, d } = seen.roll; must(a[0] === d[0] && a[1] > d[1] || a[0] > d[0] && a[1] === d[1], 'the first roll shows a win and a tie'); }
  if (p.show === 'bonus') { must(G.ownsContinent(s, s.me, 0) && s.set, 'the continent and a set of cards'); continue; }
  while (!p.done(s, seen)) {
    must(++n < 9, `step "${said.at(-1)}" does not end`);
    const before = s.hash;
    if (p.id === 'place') await G.place(s, p.at, p.at === 1 ? 1 : s.left);
    else if (p.id === 'attack') await G.attack(s, p.from, p.at, { mode: 'once', move: 'min' });
    else if (p.id === 'follow') { const from = p.at - 1; await G.moveIn(s, s.terr[p.at].armies + s.terr[from].armies - 1); }
    else if (p.id === 'march') await G.fortify(s, p.from, p.at, 1);
    else if (p.id === 'next') await (s.phase === 'attack' ? G.endAttack(s) : G.endTurn(s));
    else if (p.id === 'wait') await G.aiTurn(s);
    else if (p.id === 'trade') await G.trade(s, G.bestSet(s));
    must(s.hash !== before, `step "${said.at(-1)}" was refused: ${s.error?.reason}`);
  }
}
must(s.winner === s.me, 'the last step wins');
console.log(said.join('\n') + '\ntutorial: ok, ' + STEPS.length + ' steps');
process.exit(0);
