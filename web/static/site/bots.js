// bots.js -- the six computer players: one list for the game, the table, the profiles and the lists. Each is two small nets (web/static/nets/<net>.net,
// core/src/mind.rs) that are as good as they can be, and a rule that takes a worse choice now and then, or stops, so that he is as hard as he should be:
// the numbers of that rule stand in tools/fit.sh. Zero has no such rule: always the best. Since juno-6, nova-6, rook-8 and pip-7 the rule holds his
// character too (core/src/net.rs Rule): what he shies away from, what he likes better than his net does.
// `plain`: a plain player against three of him wins so many per cent, over all maps. `level`: 1 to 6. `trait`: how he plays, in a word.
// No page is needed to read this file: the game's layer loads it in a test and in the showcase too.
import { $t } from '../lang/t.js';
export const BOTS = [
  { id: 'pip', net: 'pip-7', plain: 95, name: 'Pip', trait: $t`Draufgängerisch`, title: $t`Der Rekrut`, level: 1, icon: 'soldier', about: $t`Stürmt gern los und vergisst die Grenze.` },
  { id: 'juno', net: 'juno-6', plain: 84, name: 'Juno', trait: $t`Vorsichtig`, title: $t`Die Strategin`, level: 2, icon: 'gun', about: $t`Hält ihre Grenzen und greift erst ab anderthalbfacher Übermacht an.` },
  { id: 'rook', net: 'rook-8', plain: 58, name: 'Rook', trait: $t`Beharrlich`, title: $t`Der Belagerer`, level: 3, icon: 'tank', about: $t`Nimmt Kontinent um Kontinent und hält ihn.` },
  { id: 'nova', net: 'nova-6', plain: 20, name: 'Nova', trait: $t`Angriffslustig`, title: $t`Die Angreiferin`, level: 4, icon: 'bomber', about: $t`Bricht am liebsten fremde Kontinente auf.` },
  { id: 'atlas', net: 'atlas-4', plain: 10, name: 'Atlas', trait: $t`Planvoll`, title: $t`Der Feldherr`, level: 5, icon: 'map', about: $t`Überblickt das ganze Brett.` },
  { id: 'zero', net: 'zero-5', plain: 1, name: 'Zero', trait: $t`Berechnend`, title: $t`Der Vordenker`, level: 6, icon: 'strategic', about: $t`Sieht, wie weit seine Truppen reichen, und nimmt immer den besten Zug.` },
];
/** the nets by their slots in the core; never reordered, only added to: rooms and saved games name the slot, and
 *  zero-2.net, the Zero of older games, is a council of three others that plays every turn through first (core/src/council.rs) and names them by it (atlas-2, rat-3, nova). pip-4 to atlas-3 are the first of format 2. rook and atlas hold the same nets as rook-2 and atlas-2: older
 *  games name them */
export const SLOTS = ['A', 'B', 'pip', 'juno', 'rook', 'atlas', 'rat-1', 'rat-2', 'zero', 'rook-2', 'nova', 'atlas-2', 'rat-3', 'zero-2', 'pip-2', 'juno-2', 'rook-3', 'nova-2', 'pip-3', 'juno-3', 'pip-4', 'juno-4', 'rook-4', 'nova-3', 'atlas-3', 'rook-5', 'nova-4', 'zero-3', 'pip-5', 'juno-5', 'rook-6', 'zero-4', 'zero-5', 'atlas-4', 'nova-5', 'rook-7', 'pip-6', 'juno-6', 'nova-6', 'rook-8', 'pip-7'];
/** per cent a round by which continents and card sets gain in worth: the computer players' own games, and people's begun
 *  before a table could choose (the core's Game::growth) */
export const GROWTH = 5;
/** what a table chooses, and what it begins with: the continents' growth and the cards' row (bonus.js). FORMER: what it began with until December 2026; a room
 *  that does not say what it chose was begun with that */
export const BONUS = { growth: 101, cards: 3 }, FORMER = { growth: 102, cards: 1 };
/** the rules a new game is begun with beside them: who stood alone may march on when others have come (Game::relief) */
export const RELIEF = 1;
/** the late seats of a random deal get the stronger make-up (core/src/lib.rs EVEN; games begun since 2026-12-20): every seat wins about as often */
export const EVEN = 1;
/** the rounds that let the bonuses grow are counted as they are played (Game::rounds) */
export const ROUNDS = 1;
/** a land taken needs one army to move in, not as many as rolled; who drives an enemy out may trade a set at once (Game::spoils) */
export const SPOILS = 1;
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
const FACES = {
  // the recruit: ears, freckles, a helmet two sizes too big
  pip: { field: ['#7f9a55', '#1d2a17'], art: [
    ['path', { d: 'M13 98C14 78 30 72 48 72S82 78 83 98Z', fill: '#5d6b38' }], ['path', { d: 'M48 72C66 72 82 78 83 98H56Z', fill: '#39441f' }], ['path', { d: 'M36 73L48 86L60 73L56 69H40Z', fill: '#d9c796' }], ['path', { d: 'M41 60H55V74L48 81L41 74Z', fill: '#c09a64' }],
    ['ellipse', { cx: 27.5, cy: 51, rx: 5.5, ry: 6.5, fill: '{i}' }], ['ellipse', { cx: 68.5, cy: 51, rx: 5.5, ry: 6.5, fill: '#b98d57' }], ['path', { d: 'M29 45C29 63 38 71 48 71S67 63 67 45Z', fill: '{i}' }],
    ...EYES(40.5, 51.5, 3.4, 15), ['path', { d: 'M41 60.500Q48.500 67 56 59.500', fill: 'none', stroke: LINE, 'stroke-width': 1.9, 'stroke-linecap': 'round' }], ['path', { d: 'M48 54.500Q50 57 47.500 57.500', fill: 'none', stroke: '#8f6739', 'stroke-width': 1.5, 'stroke-linecap': 'round' }],
    ['path', { d: 'M34 58H34.100M37 60H37.100M60 58H60.100M63 59.500H63.100', stroke: '#a8713e', 'stroke-width': 1.900, 'stroke-linecap': 'round' }], ['path', { d: 'M30 45Q32 70 48 73.500Q64 70 66 45', fill: 'none', stroke: '#5a3a1c', 'stroke-width': 1.800 }],
    ['g', { transform: 'rotate(-7 48 42)' }, [['path', { d: 'M24 41C23 21 35 11.500 48 11.500S73 21 72 41Z', fill: '{m}' }], ['path', { d: 'M18 43.500C26 37 70 37 78 43.500C70 49.500 26 49.500 18 43.500Z', fill: '#8c6831' }], ['path', { d: 'M18 43.500C26 38.500 70 38.500 78 43.500C70 45.500 26 45.500 18 43.500Z', fill: '#e0b86f' }], ['path', { d: 'M32 33C33 23 38 18 45 16', fill: 'none', stroke: SHINE, 'stroke-width': 2.600, 'stroke-linecap': 'round', opacity: .75 }], ['path', { d: 'M54 29L60 25.500L66 29M54 34L60 30.500L66 34', fill: 'none', stroke: '#6b4a20', 'stroke-width': 2.200, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]]] ] },
  // the strategist: a level look, laurel, one pearl
  juno: { field: ['#4d8f95', '#0d2730'], art: [
    ['path', { d: 'M25 62C18 44 22 20 48 18C74 20 78 44 71 62C70 74 64 78 60 80H36C32 78 26 74 25 62Z', fill: '#4a2418' }], ['circle', { cx: 48, cy: 17, r: 9.500, fill: '#5b2d1d' }], ['path', { d: 'M41 14Q48 8.500 55 14', fill: 'none', stroke: '#a5623f', 'stroke-width': 1.600 }],
    ['path', { d: 'M12 98C14 82 30 77 40 74H56C66 77 82 82 84 98Z', fill: '#1f5664' }], ['path', { d: 'M48 98L56 74C66 77 82 82 84 98Z', fill: '#123643' }], ['path', { d: 'M42 62H54V75C54 80 42 80 42 75Z', fill: '#c69d68' }], ['path', { d: 'M30 80Q48 94 66 80', fill: 'none', stroke: '{m}', 'stroke-width': 3.200 }], ['circle', { cx: 48, cy: 87.500, r: 3.600, fill: '#f3e7cd' }],
    ['path', { d: 'M33 42C33 59 41 70 48 70S63 59 63 42C63 32 57 27 48 27S33 32 33 42Z', fill: '{i}' }], ['path', { d: 'M48 27C57 27 63 32 63 42C63 59 55 70 48 70C53 60 52 40 48 27Z', fill: '#8a5e33', opacity: .34 }],
    ['path', { d: 'M32 42C32 28 40 24 48 24S64 28 64 42C60 35 55 32 48 32S36 35 32 42Z', fill: '#4a2418' }],
    ['path', { d: 'M36.500 46.500Q41 42.800 45 46.800Q41 49 36.500 46.500ZM51 46.800Q55 42.800 59.500 46.500Q55 49 51 46.800Z', fill: '#fff8e8', stroke: LINE, 'stroke-width': 1 }], ['circle', { cx: 41.200, cy: 46.200, r: 1.900, fill: '#1c4a50' }], ['circle', { cx: 55, cy: 46.200, r: 1.900, fill: '#1c4a50' }],
    ['path', { d: 'M35.500 42Q40 38.800 45 41.500M51 41.500Q56 38.800 60.500 42', fill: 'none', stroke: '#3d1d13', 'stroke-width': 1.700, 'stroke-linecap': 'round' }], ['path', { d: 'M48 47L46.500 55H49.500', fill: 'none', stroke: '#916638', 'stroke-width': 1.300 }], ['path', { d: 'M43 61Q48 58.500 53 61Q48 65 43 61Z', fill: '#8f3528' }],
    ['path', { d: 'M26 43Q26 30 40 25M70 43Q70 30 56 25', fill: 'none', stroke: '#8b6730', 'stroke-width': 1.500 }], ['path', { d: 'M26 42Q20 38 22 32Q28 35 26 42ZM28 35Q24 29 28 24Q32 29 28 35ZM33 29Q32 22 38 19Q40 26 33 29ZM70 42Q76 38 74 32Q68 35 70 42ZM68 35Q72 29 68 24Q64 29 68 35ZM63 29Q64 22 58 19Q56 26 63 29Z', fill: '{m}' }], ['circle', { cx: 31.500, cy: 57, r: 2.300, fill: '#f6ecd4' }], ['circle', { cx: 64.500, cy: 57, r: 2.300, fill: '#cdb88f' }] ] },
  // the besieger: a tower for a helm, embers behind the slit
  rook: { field: ['#a8492f', '#2b0f0b'], art: [
    ['path', { d: 'M6 98C6 80 18 74 32 73H64C78 74 90 80 90 98Z', fill: '#4d5963' }], ['path', { d: 'M48 98V73H64C78 74 90 80 90 98Z', fill: '#2c353d' }], ['path', { d: 'M9 88C13 79 22 76.500 31 76M87 88C83 79 74 76.500 65 76', fill: 'none', stroke: '{m}', 'stroke-width': 3 }],
    ['path', { d: 'M28 80L31.500 37H25V15H34V22.500H43V15H53V22.500H62V15H71V37H64.500L68 80Q48 87 28 80Z', fill: '{i}' }], ['path', { d: 'M53 15V22.500H62V15H71V37H64.500L68 80Q60 83.500 52 84Q56 60 53 37Z', fill: '#4f331c', opacity: .42 }], ['path', { d: 'M25 33H71V38.500H25Z', fill: '{m}' }],
    ['path', { d: 'M31 44H65L64 55.500Q48 60 32 55.500Z', fill: '#150b08' }], ['ellipse', { cx: 40, cy: 50, rx: 4.600, ry: 2.500, fill: '#ff8a3a' }], ['ellipse', { cx: 56, cy: 50, rx: 4.600, ry: 2.500, fill: '#ff8a3a' }], ['ellipse', { cx: 40, cy: 50, rx: 2, ry: 1.300, fill: '#fff0c0' }], ['ellipse', { cx: 56, cy: 50, rx: 2, ry: 1.300, fill: '#fff0c0' }], ['path', { d: 'M48 44V59', stroke: '#b98a4a', 'stroke-width': 3 }],
    ['path', { d: 'M39 65V75M45 66V77M51 66V77M57 65V75', stroke: '#2a180d', 'stroke-width': 2.400, 'stroke-linecap': 'round' }], ['path', { d: 'M29 29H38M44 26H52M58 29H67M31 62H35M61 62H65', stroke: '#7d5a33', 'stroke-width': 1.200 }], ['path', { d: 'M28 17V31', stroke: SHINE, 'stroke-width': 1.800, opacity: .7 }] ] },
  // the attacker: wings on her helm, a stripe of war paint, a star breaking behind her
  nova: { field: ['#eda23c', '#4a1708'], art: [
    ['path', { d: 'M48 46L38 2L58 2ZM48 46L72 4L86 14ZM48 46L24 4L10 14ZM48 46L94 30V48ZM48 46L2 30V48Z', fill: '#ffe1a0', opacity: .42 }],
    ['path', { d: 'M28 40C20 58 24 76 34 84H62C72 76 76 58 68 40Z', fill: '#e9e3d6' }], ['path', { d: 'M48 40H68C76 58 72 76 62 84H48Z', fill: '#9c968c' }],
    ['path', { d: 'M9 98C10 82 26 78 38 75H58C70 78 86 82 87 98Z', fill: '#8c2f22' }], ['path', { d: 'M48 98V75H58C70 78 86 82 87 98Z', fill: '#54150f' }], ['path', { d: 'M14 88C20 80 30 80 35 84L26 96ZM82 88C76 80 66 80 61 84L70 96Z', fill: '{m}' }], ['path', { d: 'M41 62H55V75L48 83L41 75Z', fill: '#8a5230' }],
    ['path', { d: 'M32 40C32 59 40 71 48 71S64 59 64 40Z', fill: '#c98a57' }], ['path', { d: 'M48 40H64C64 59 56 71 48 71Z', fill: '#7e4727', opacity: .6 }],
    ['path', { d: 'M32.500 47.500L63.500 44V51L33.500 54.500Z', fill: '#b3281c' }], ['path', { d: 'M36.500 48.800Q41 45.500 45.500 49.500Q41 51.500 36.500 48.800ZM51 49Q55.500 44.800 60 47.600Q55.500 51 51 49Z', fill: '#fff8e8' }], ['circle', { cx: 41.500, cy: 48.500, r: 1.900, fill: LINE }], ['circle', { cx: 55.500, cy: 47.700, r: 1.900, fill: LINE }], ['path', { d: 'M35 45.500L45.500 46.800M51 46.300L61 43.300', stroke: '#3a1d10', 'stroke-width': 2, 'stroke-linecap': 'round' }],
    ['path', { d: 'M48 49L46.500 57H50', fill: 'none', stroke: '#6b3a1e', 'stroke-width': 1.400 }], ['path', { d: 'M42.500 63Q49 65 54.500 60.500', fill: 'none', stroke: '#5e2114', 'stroke-width': 2.100, 'stroke-linecap': 'round' }],
    ['path', { d: 'M29.500 43C28 24 38 15 48 15S68 24 66.500 43L57 36.500L48 45L39 36.500Z', fill: '{m}' }], ['path', { d: 'M48 15C58 15 68 24 66.500 43L57 36.500L48 45Z', fill: '#6d4420', opacity: .4 }], ['path', { d: 'M48 14V44', stroke: '#fff0c2', 'stroke-width': 2.400 }],
    ['path', { d: 'M31 33C22 31 14 24 13 10C18 15 22 16 25 16C23 13 23 11 23.500 8C28 14 34 18 35 27ZM65 33C74 31 82 24 83 10C78 15 74 16 71 16C73 13 73 11 72.500 8C68 14 62 18 61 27Z', fill: '#f7ecd2', stroke: '#8d6a3a', 'stroke-width': 1.100 }], ['path', { d: 'M17 17Q22 25 31 28M79 17Q74 25 65 28', fill: 'none', stroke: '#b08d58', 'stroke-width': 1.200 }] ] },
  // the commander: the two-pointed hat, a great beard, the world behind him
  atlas: { field: ['#3f6ca8', '#0b1730'], art: [
    ['path', { d: 'M48 4V92M4 48H92M11 27Q48 38 85 27M11 69Q48 58 85 69M48 4Q14 48 48 92M48 4Q82 48 48 92M48 4Q-14 48 48 92M48 4Q110 48 48 92', fill: 'none', stroke: '#e8c27c', 'stroke-width': 1, opacity: .5 }],
    ['path', { d: 'M8 98C8 80 24 74 36 72H60C72 74 88 80 88 98Z', fill: '#24375c' }], ['path', { d: 'M48 98V72H60C72 74 88 80 88 98Z', fill: '#121f3a' }], ['path', { d: 'M7 86C11 77 20 75 28 77L26 85ZM89 86C85 77 76 75 68 77L70 85Z', fill: '{m}' }], ['path', { d: 'M10 87V93M14 86V92M18 86V92M22 85V91M86 87V93M82 86V92M78 86V92M74 85V91', stroke: '#d9a955', 'stroke-width': 2 }],
    ['path', { d: 'M32 34H64V54C64 64 56 70 48 70S32 64 32 54Z', fill: '{i}' }], ['path', { d: 'M48 34H64V54C64 64 56 70 48 70Z', fill: '#7a5230', opacity: .3 }],
    ['path', { d: 'M30 46C28 66 36 86 48 88C60 86 68 66 66 46C64 55 58 57 48 57S32 55 30 46Z', fill: '#e9e2d2' }], ['path', { d: 'M48 57C58 57 64 55 66 46C68 66 60 86 48 88Z', fill: '#a9a091' }], ['path', { d: 'M38 66Q40 76 46 83M58 66Q56 76 50 83M48 66V86', fill: 'none', stroke: '#8d8475', 'stroke-width': 1.200 }],
    ['path', { d: 'M48 56.500C43 52.500 36 54 32.500 59C39 62.500 45 61.500 48 59C51 61.500 57 62.500 63.500 59C60 54 53 52.500 48 56.500Z', fill: '#fbf6ea', stroke: '#8d8475', 'stroke-width': .8 }], ...EYES(41, 45.5, 2.1, 14), ['path', { d: 'M35.500 42.500Q41 38 46 42M50 42Q55 38 60.500 42.500', fill: 'none', stroke: '#f5efe0', 'stroke-width': 3, 'stroke-linecap': 'round' }], ['path', { d: 'M48 44L45.800 53H50', fill: 'none', stroke: '#8d6238', 'stroke-width': 1.400 }],
    ['path', { d: 'M11 40C20 20 34 11 48 11S76 20 85 40C72 33 60 32 48 32S24 33 11 40Z', fill: '#16233f' }], ['path', { d: 'M11 40C24 33 36 32 48 32S72 33 85 40', fill: 'none', stroke: '{m}', 'stroke-width': 3 }], ['path', { d: 'M25 25C32 18 40 15 48 15', fill: 'none', stroke: '#6c88b8', 'stroke-width': 1.800, 'stroke-linecap': 'round' }], ['circle', { cx: 48, cy: 22, r: 5.400, fill: '{m}' }], ['circle', { cx: 48, cy: 22, r: 2.700, fill: '#a3342a' }] ] },
  // the one who thinks ahead: a hood, a calm mask, a ring on its brow, its thoughts circling behind
  zero: { field: ['#6d5aa6', '#120d26'], art: [
    ['circle', { cx: 48, cy: 46, r: 36, fill: 'none', stroke: '#ffc37a', 'stroke-width': 1.100, 'stroke-dasharray': '1 4.500', 'stroke-linecap': 'round' }], ['path', { d: 'M17 28A36 36 0 0 1 40 11M79 28A36 36 0 0 1 84 46', fill: 'none', stroke: '#ffc37a', 'stroke-width': 1.500 }],
    ...[[17, 28, 3.400], [40, 11, 2.500], [79, 28, 3.400], [84, 46, 2.200], [12.500, 50, 2.200]].map(([cx, cy, r]) => ['circle', { cx, cy, r, fill: '#ffdca6' }]),
    ['path', { d: 'M8 98C9 84 20 77 26 70C19 42 30 17 48 13C66 17 77 42 70 70C76 77 87 84 88 98Z', fill: '#3a2f63' }], ['path', { d: 'M48 13C66 17 77 42 70 70C76 77 87 84 88 98H48Z', fill: '#221a42' }], ['path', { d: 'M27.500 68C22 44 31 21 48 17.500S74 44 68.500 68', fill: 'none', stroke: '{m}', 'stroke-width': 2.400 }],
    ['path', { d: 'M29 50C29 31 37 24 48 24S67 31 67 50C67 68 58 80 48 81C38 80 29 68 29 50Z', fill: '#090614' }], ['path', { d: 'M32 49C32 35 38 29 48 29S64 35 64 49C64 63 57 75 48 77.500C39 75 32 63 32 49Z', fill: '{i}' }], ['path', { d: 'M48 29C58 29 64 35 64 49C64 63 57 75 48 77.500Z', fill: '#4a3564', opacity: .38 }],
    ['path', { d: 'M34.500 50.500Q40.500 46.500 46 52.500Q39.500 55 34.500 50.500ZM50 52.500Q55.500 46.500 61.500 50.500Q56.500 55 50 52.500Z', fill: '#180d22' }], ['circle', { cx: 41, cy: 51, r: 1.900, fill: '#ffb25c' }], ['circle', { cx: 55, cy: 51, r: 1.900, fill: '#ffb25c' }],
    ['circle', { cx: 48, cy: 39, r: 4.600, fill: '#2a1840', stroke: '#ff9a45', 'stroke-width': 2.200 }], ['path', { d: 'M48 54.500V62', stroke: '#8b6a4a', 'stroke-width': 1.300 }], ['path', { d: 'M43 68H53', stroke: '#5c3b2a', 'stroke-width': 1.500, 'stroke-linecap': 'round' }], ['path', { d: 'M36 40Q38 34 43 32', fill: 'none', stroke: SHINE, 'stroke-width': 1.700, 'stroke-linecap': 'round', opacity: .9 }],
    ['path', { d: 'M22 88Q48 101 74 88', fill: 'none', stroke: '{m}', 'stroke-width': 2.600 }] ] },
};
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
