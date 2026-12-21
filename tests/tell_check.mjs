// tell_check.mjs -- a computer's turn on the screen: the armies the view shows are the core's. 3 stand there, 14 are placed, and they march on.
//   node tests/tell_check.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../web/static/view.js', import.meta.url), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert(i >= 0 && j > i, 'not found in view.js: ' + a); return src.slice(i, j); };
const listener = cut('if (G.onAction) G.onAction(', '/** one fight in a mode'), tell = cut('async function tellTurn(', 'async function runAI()');
const group = cut('const evs = foreign.splice(0)', 'let feed = null;');
const land = (owner, armies) => ({ owner, armies });
const state = { terr: [land(1, 3), land(0, 1), land(0, 1), land(0, 2)] }, seen = [];
let hear;
const env = { state, seen, foreign: [], raised: [], rollLog: null, aiBusy: true, presentation: {}, colors: [], plan: { strike() {} }, human: () => null, UI: { racing: () => false }, beginBattle() {},
  clamp: (x, a, b) => Math.min(b, Math.max(a, x)), battles: { start: b => seen.push(b.force) }, board: { terr: state.terr.map(() => ({})) }, revealAfterCombat: async () => {},
  paintLand: s => { env.last = s.terr.map(t => [t.owner, t.armies]); }, G: { placedSince: () => false, onAction: f => { hear = f; } } };
const roll = (from, to, lossA, lossD, moved = 0) => ({ t: 'attack', p: 1, foe: 0, from, to, a: [6], d: [1], lossA, lossD, conquered: moved > 0, moved });
const run = new Function('env', `with (env) { ${listener}\n${tell}\nreturn async () => { const before = state.terr.map(t => t.owner), armies = state.terr.map(t => t.armies); ${group}\nawait tellTurn(fights, before, stood, () => true); }; }`)(env);
for (const e of [{ t: 'trade', p: 1, bonus: [0] }, { t: 'place', p: 1, terr: 0, n: 12 }, roll(0, 1, 1, 0), roll(0, 1, 0, 1, 15), roll(1, 3, 1, 1), roll(1, 2, 0, 1, 1), roll(1, 3, 0, 1, 12)]) hear(e);
await run();
assert.deepEqual(env.last, [[1, 1], [1, 1], [1, 1], [1, 12]]);
assert.deepEqual(seen, [16, 14, 13, 12]);
console.log('ok: the armies shown are the ones that marched');
