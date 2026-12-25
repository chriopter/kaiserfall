// bots.js -- the six computer players: one list for the game, the table, the profiles and the lists. Each is two small nets (content/bots/<id>/<net>.net,
// core/src/mind.rs) that are as good as they can be, and a rule that takes a worse choice now and then, or stops, so that he is as hard as he should be:
// the numbers of that rule stand in tools/fit.sh. Zero has no such rule: always the best. Since juno-6, nova-6, rook-8 and pip-7 the rule holds his
// character too (core/src/net.rs Rule): what he shies away from, what he likes better than his net does.
// `plain`: a plain player against three of him wins so many per cent, over all maps. `level`: 1 to 6. `trait`: how he plays, in a word.
// No page is needed to read this file: the game's layer loads it in a test and in the showcase too.
import { $t, addWords } from '../lang/t.js';
// each of them lives in a folder of his own, content/bots/<id>/ (served as /bots/<id>/): bot.js says who he is, in every language
import { BOT as pip } from '../bots/pip/bot.js';
import { BOT as juno } from '../bots/juno/bot.js';
import { BOT as rook } from '../bots/rook/bot.js';
import { BOT as nova } from '../bots/nova/bot.js';
import { BOT as atlas } from '../bots/atlas/bot.js';
import { BOT as zero } from '../bots/zero/bot.js';
const SIX = [pip, juno, rook, nova, atlas, zero];
for (const b of SIX) addWords(b.words);
export const BOTS = SIX.map(b => ({ id: b.id, net: b.net, plain: b.plain, name: b.name, trait: $t(b.trait), title: $t(b.title), level: b.level, icon: b.icon, about: $t(b.about) }));
/** the nets by their slots in the core; never reordered, only added to: rooms and saved games name the slot, and
 *  zero-2.net, the Zero of older games, is a council of three others that plays every turn through first (core/src/council.rs) and names them by it (atlas-2, rat-3, nova). pip-4 to atlas-3 are the first of format 2. rook and atlas hold the same nets as rook-2 and atlas-2: older
 *  games name them */
export const SLOTS = ['A', 'B', 'pip', 'juno', 'rook', 'atlas', 'rat-1', 'rat-2', 'zero', 'rook-2', 'nova', 'atlas-2', 'rat-3', 'zero-2', 'pip-2', 'juno-2', 'rook-3', 'nova-2', 'pip-3', 'juno-3', 'pip-4', 'juno-4', 'rook-4', 'nova-3', 'atlas-3', 'rook-5', 'nova-4', 'zero-3', 'pip-5', 'juno-5', 'rook-6', 'zero-4', 'zero-5', 'atlas-4', 'nova-5', 'rook-7', 'pip-6', 'juno-6', 'nova-6', 'rook-8', 'pip-7', 'juno-7', 'rook-9', 'nova-7', 'atlas-5', 'zero-6'];
/** per cent a round by which continents and card sets gain in worth: the computer players' own games, and people's begun
 *  before a table could choose (the core's Game::growth) */
export const GROWTH = 5;
/** what a table chooses, and what it begins with: the continents' growth and the cards' row (bonus.js). FORMER: what it began with until December 2026; a room
 *  that does not say what it chose was begun with that */
export const BONUS = { levy: 101, growth: 101, cards: 3 }, FORMER = { growth: 102, cards: 1 };
/** the rules a new game is begun with beside them: who stood alone may march on when others have come (Game::relief) */
export const RELIEF = 1;
/** the late seats of a random deal get the stronger make-up (core/src/lib.rs EVEN; games begun since 2026-12-20): every seat wins about as often */
export const EVEN = 1;
/** the rounds that let the bonuses grow are counted as they are played (Game::rounds) */
export const ROUNDS = 1;
/** a land taken needs one army to move in, not as many as rolled; who drives an enemy out may trade a set at once (Game::spoils) */
export const SPOILS = 1;
/** allies share the bonus of a continent that is all theirs, and one land of an ally's may be crossed (Game::bond) */
export const BOND = 1;
/** who has the first turn is drawn (Game::first; games begun since 2026-12-24) */
export const LOT = 1;
/** the computer player of an id, or of a net, an older one of his too (a seat keeps the net it plays with) */
export const bot = id => BOTS.find(b => b.id === id || b.net === id) || BOTS.find(b => b.id === String(id).replace(/-\d+$/, ''));
/** a computer player's seat as a room and the game keep it */
export const botSeat = b => ({ kind: 'net', net: b.net, bot: b.id });
export const LEVELS = ['', $t`leicht`, $t`mittel`, $t`fordernd`, $t`schwer`, $t`sehr schwer`, $t`meisterhaft`];
/** six lozenges, filled to the level */
export function level(b) {
  const n = document.createElement('span');
  n.className = 'level'; n.title = LEVELS[b.level]; n.setAttribute('role', 'img'); n.setAttribute('aria-label', $t`Stärke ${b.level} von 6: ${LEVELS[b.level]}`);
  for (let i = 1; i <= 6; i++) { const d = document.createElement('i'); if (i <= b.level) d.className = 'on'; n.append(d); }
  return n;
}

// === faces ===
// a portrait each, carved like the playing pieces, in a brass ring: [tag, attributes]; {f}, {i}, {m}, {s} are the gradients of
// field, ivory, metal and shadow. Drawn on a field of 96 by 96
const LINE = '#24160c', SHINE = '#fff6dc';
const EYES = (x, y, r, d) => [['circle', { cx: x, cy: y, r, fill: LINE }], ['circle', { cx: x + d, cy: y, r, fill: LINE }], ['circle', { cx: x - r * .3, cy: y - r * .4, r: r * .36, fill: '#fff' }], ['circle', { cx: x + d - r * .3, cy: y - r * .4, r: r * .36, fill: '#fff' }]];
const FACES = Object.fromEntries(SIX.map(b => [b.id, { field: b.face.field, art: b.face.art({ EYES, LINE, SHINE }) }]));
let drawn = 0;
/** a player's portrait as an SVG (class "bot-face", as large as its place): face(bot) or face('zero') */
export function face(b) {
  const NS = 'http://www.w3.org/2000/svg', id = 'bot' + ++drawn, { field, art } = FACES[b.id || b];
  const make = (tag, attrs, kids = []) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, String(attrs[k]).replace(/^\{(.)\}$/, `url(#${id}$1)`)); n.append(...kids.map(k => (Array.isArray(k) ? make(...k) : k))); return n; };
  const ramp = (tag, key, attrs, stops) => make(tag, { id: id + key, ...attrs }, stops.map(([offset, c, o = 1]) => ['stop', { offset, 'stop-color': c, 'stop-opacity': o }]));
  return make('svg', { viewBox: '0 0 96 96', class: 'bot-face', 'aria-hidden': 'true' }, [
    make('defs', {}, [ramp('radialGradient', 'f', { cx: .34, cy: .26, r: .85 }, [[0, field[0]], [1, field[1]]]), ramp('linearGradient', 'i', { x1: 0, y1: 0, x2: 1, y2: .7 }, [[0, '#fff3d6'], [.45, '#ecd2a0'], [1, '#b48650']]),
      ramp('linearGradient', 'm', { x1: 0, y1: 0, x2: 1, y2: 1 }, [[0, '#fff0c2'], [.35, '#c9954d'], [.6, '#f3cd84'], [1, '#7d5228']]), ramp('radialGradient', 's', { cx: .4, cy: .3, r: .75 }, [[.55, '#000', 0], [1, '#000', .55]]), ['clipPath', { id: id + 'c' }, [['circle', { cx: 48, cy: 48, r: 43.500 }]]]]),
    ['circle', { cx: 48, cy: 48, r: 44, fill: '{f}' }], ['g', { 'clip-path': `url(#${id}c)` }, [...art, ['circle', { cx: 48, cy: 48, r: 44, fill: '{s}' }]]],
    ['circle', { cx: 48, cy: 48, r: 45, fill: 'none', stroke: '#1b1008', 'stroke-width': 5.500 }], ['circle', { cx: 48, cy: 48, r: 45, fill: 'none', stroke: '{m}', 'stroke-width': 3.200 }]]);
}
