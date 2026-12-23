// tell_check.mjs -- somebody else's turn on the screen: the armies shown fighting are the ones that marched, and the board has the result before
// anything of it is shown. 3 stand there, 14 are placed, and they march on.
//   node tests/tell_check.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../web/static/view.js', import.meta.url), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert(i >= 0 && j > i, 'not found in view.js: ' + a); return src.slice(i, j); };
const listener = cut('if (G.onAction) G.onAction(', '/** one fight in a mode'), group = cut('function fightsOf(', "/** The others' fights, beside the game");
const turn = cut('async function runAI()', '/** the recording was set to another moment');
const land = (owner, armies) => ({ owner, armies }), state = { terr: [land(1, 3), land(0, 1), land(0, 1), land(0, 2)] };
let hear;
const env = { state, foreign: [], raised: [], rollLog: null, aiBusy: true, colors: ['blue', 'red'], plan: { strike() {} }, human: () => null, G: { onAction: f => { hear = f; } } };
const roll = (from, to, lossA, lossD, moved = 0) => ({ t: 'attack', p: 1, foe: 0, from, to, a: [6], d: [1], lossA, lossD, conquered: moved > 0, moved });
const run = new Function('env', `with (env) { ${listener}\n${group}\nreturn () => { const stood = state.terr.map(t => t.armies); for (const [t, n] of raised) stood[t] += n; return fightsOf(foreign, state.terr.map(t => t.owner), stood); }; }`)(env);
for (const e of [{ t: 'trade', p: 1, bonus: [0] }, { t: 'place', p: 1, terr: 0, n: 12 }, roll(0, 1, 1, 0), roll(0, 1, 0, 1, 15), roll(1, 3, 1, 1), roll(1, 2, 0, 1, 1), roll(1, 3, 0, 1, 12)]) hear(e);
const fights = run();
assert.deepEqual(fights.map(g => g.force), [16, 14, 13, 12]);
assert.deepEqual(fights.map(g => [g.colorA, g.colorD, g.conquered]), [['red', 'blue', true], ['red', 'blue', false], ['red', 'blue', true], ['red', 'blue', true]]);
const at = turn.indexOf('\n  refresh();'); assert(at > 0 && at < turn.indexOf('stage(fights)') && at < turn.indexOf('fx.place(') && at < turn.indexOf('toast('), 'the board first, then the show');
assert(!/await (?!G\.aiTurn)/.test(turn), 'nothing but the next step is waited for');
console.log('ok: the board first; the armies shown are the ones that marched');
