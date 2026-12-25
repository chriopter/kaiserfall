// brain.js -- the computer players' brains, drawn as what they are, while they play a real game
//
//   mountBrain(host, {bot, room, onShow}) ─▶ {select(bot, room), stop()}      bot: an id of site/bots.js, or '': the whole table, seat after
//   seat; room: the one to prefer; onShow(id): whose turn is on show now
//
//   /api/lobby ─▶ a running room of computer players (in which this one has a seat) ─▶ its saved game (…/snapshot) ─▶ the rules
//   core (core-worker.js, in the browser) goes on from there, turn by turn; when the room is far ahead, from its newest
//   saved game. No such room: a game of our own.
//   Each turn comes with what the player weighed in it (engine.js op 'think': the core notes it as it plays), shown step by step:
//     one important decision as boards (brain-tree.js): what each choice would bring and how the net values it, until one is left
//     his two nets as they are, every neuron; of the connections the strongest; what he weighed, what he took, and where his rule made
//     him miss on purpose or his character chose (brain-net.js manner), what his net would have done. On a phone only the net that is asked
//   Warm strengthens, cool holds back; width and light are the size of weight × signal. Nothing shown is made up.
//
// One 2D canvas: a still layer (table, wires), then what glows. Frames only while it is on screen and the tab is shown.
// A neuron under the pointer (or chosen with the arrow keys) shows its own connections; the script waits meanwhile.
//
// === words === the nets === the game === mount: layout, script, frame, pointer ===
import { $t, num } from '/lang/t.js';
import { parseNet, lit, readGame, turnDecisions, manner as mannerOf, shyNeed } from '/training/brain-net.js?v=6';
import { makeTree, stageTime } from '/training/brain-tree.js?v=3';
import { TAU, STEPS, clamp, ease, curve, tableOf, drawTable, WARM, COOL, IVORY, BRASS, rgba, tone, glow, trace, spot, setSeats } from '/training/brain-draw.js?v=3';
import { BOTS, SLOTS, BONUS, ROUNDS, RELIEF, SPOILS, EVEN, face, bot as botOf } from '/site/bots.js?v=7';
import { mapOnce } from '/site/map2d.js?v=11';
import { loadMap } from '/maps/index.js?v=10';
import { inEdition } from '/maps/edition.js?v=1';

// === words ===
const de = (v, n = 0) => num(v, { maximumFractionDigits: n, minimumFractionDigits: n });
const whole = x => { const v = Math.max(0, x * 8), e = Math.floor(v); return v ? Math.round((1 + v - e) * 2 ** e) : 0; };       // the core's logarithm (mind.rs lg) backwards
const armies = x => (x >= 2 ? $t`über ${de(65000)} Truppen` : $t`${whole(x)} {0|Truppe|Truppen}`);
const yes = x => (x ? $t`ja` : $t`nein`), part = x => de(x * 100) + ' %', count = k => x => de(x * k);
// an input: its name, its value in words, whose land it is read from (a: the own one, d: the attacked one)
// the table as everybody sees it, the last thirty of both nets: zero-4 is the first who hears them (mind.rs `round`, `table`)
const TABLE = [
    [$t`Truppen des Nächsten am Zug`, part, 'd'], [$t`Sein Anteil am Einkommen`, part, 'd'], [$t`Seine Karten`, count(5), 'd'], [$t`Er kann vielleicht tauschen`, yes, 'd'], [$t`Sein Heer an meiner Grenze`, part, 'd'], [$t`Er ist der stärkste Gegner`, yes, 'd'],
    [$t`Truppen des Übernächsten`, part, 'd'], [$t`Sein Anteil am Einkommen`, part, 'd'], [$t`Seine Karten`, count(5), 'd'], [$t`Er kann vielleicht tauschen`, yes, 'd'], [$t`Sein Heer an meiner Grenze`, part, 'd'], [$t`Er ist der stärkste Gegner`, yes, 'd'],
    [$t`Truppen des Stärksten`, part, 'd'], [$t`Einkommen des Stärksten`, part, 'd'], [$t`Truppen des Zweitstärksten`, part, 'd'], [$t`Einkommen des Zweitstärksten`, part, 'd'], [$t`Gegner mit mehr Truppen`, count(5), 'd'], [$t`Gegner mit mehr Einkommen`, count(5), 'd'],
    [$t`Gefahr für meinen Bonus`, part, 'd'], [$t`Dieser Bonus neben meinem Einkommen`, part, 'd'], [$t`Bester Bonus eines Gegners`, part, 'd'], [$t`Ich habe einen Kartensatz`, yes, 'd'], [$t`Gegner im Spiel`, count(5), 'd'],
    [$t`Wie spät er am Zug ist`, part, 'd'], [$t`Er ist als Nächster am Zug`, yes, 'd'], [$t`Wie spät ein Nachbar am Zug ist`, part, 'd'], [$t`Truppen des Nächsten daneben`, part, 'd'], [$t`Truppen des Übernächsten daneben`, part, 'd'], [$t`Eigene Nachbarn`, count(6), 'd'], [$t`Feinde eine Reihe dahinter`, part, 'd'],
];
// the hunt for cards, the gates of the continents, the front after a conquest, how steep the cards' row is: the last 29 of both nets,
// zero-5 is the first who hears them (mind.rs `hunt`); where armies are put, all of it is read from that land
const HUNT_A = [
    [$t`Reicht, um das lohnendste Opfer zu besiegen`, part, 'a'], [$t`Seine Karten geben mir einen Satz`, part, 'a'], [$t`Ein Kartensatz gegen meine Kraft`, part, 'a'], [$t`Länder des Opfers`, part, 'a'], [$t`Das Ziel gehört dem Opfer`, yes, 'd'], [$t`Gegner, die nacheinander fallen`, count(5), 'a'],
    [$t`Reicht danach für den nächsten`, part, 'a'], [$t`Reicht, um den Angegriffenen zu besiegen`, part, 'd'], [$t`Seine Karten sind mir einen Satz wert`, part, 'd'], [$t`Truppen je Land des Angegriffenen`, count(8), 'd'], [$t`Die meisten Karten eines Gegners`, count(5), 'a'], [$t`Dessen Anteil an allen Truppen`, part, 'a'],
    [$t`Dessen Heer an meiner Grenze`, part, 'a'], [$t`Größter feindlicher Stapel gegen mich`, part, 'a'], [$t`Alle Feinde an meiner Grenze gegen mich`, part, 'a'], [$t`Meine Karten`, count(5), 'a'], [$t`Mit einer Karte mehr ein Satz`, part, 'a'], [$t`Nächster Kartensatz gegen mein Heer`, part, 'a'],
    [$t`Das Opfer hängt zusammen`, yes, 'a'], [$t`Karten des Opfers`, count(5), 'a'], [$t`Tore dieses Kontinents`, count(6), 'd'], [$t`Länder vor seinen Toren`, count(8), 'd'], [$t`Tore des Wunsch-Kontinents`, count(6), 'a'], [$t`Länder vor dessen Toren`, count(8), 'a'],
    [$t`Ein Tor zu einem anderen Kontinent`, yes, 'd'], [$t`Der brechbare Bonus gehört dem Stärksten`, yes, 'a'], [$t`Fronten nach der Eroberung`, count(4), 'd'], [$t`Eigene Truppen neben dem Ziel`, part, 'd'], [$t`Wie viel mehr der übernächste Satz bringt`, part, 'a'],
];
const HUNT_P = [
    [$t`Reicht, um das lohnendste Opfer zu besiegen`, part, 'd'], [$t`Seine Karten geben mir einen Satz`, part, 'd'], [$t`Ein Kartensatz gegen meine Kraft`, part, 'd'], [$t`Länder des Opfers`, part, 'd'], [$t`Das Ziel gehört dem Opfer`, yes, 'd'], [$t`Gegner, die nacheinander fallen`, count(5), 'd'],
    [$t`Reicht danach für den nächsten`, part, 'd'], [$t`Reicht, um den Angegriffenen zu besiegen`, part, 'd'], [$t`Seine Karten sind mir einen Satz wert`, part, 'd'], [$t`Truppen je Land des Angegriffenen`, count(8), 'd'], [$t`Die meisten Karten eines Gegners`, count(5), 'd'], [$t`Dessen Anteil an allen Truppen`, part, 'd'],
    [$t`Dessen Heer an meiner Grenze`, part, 'd'], [$t`Größter feindlicher Stapel gegen mich`, part, 'd'], [$t`Alle Feinde an meiner Grenze gegen mich`, part, 'd'], [$t`Meine Karten`, count(5), 'd'], [$t`Mit einer Karte mehr ein Satz`, part, 'd'], [$t`Nächster Kartensatz gegen mein Heer`, part, 'd'],
    [$t`Das Opfer hängt zusammen`, yes, 'd'], [$t`Karten des Opfers`, count(5), 'd'], [$t`Tore dieses Kontinents`, count(6), 'd'], [$t`Länder vor seinen Toren`, count(8), 'd'], [$t`Tore des Wunsch-Kontinents`, count(6), 'd'], [$t`Länder vor dessen Toren`, count(8), 'd'],
    [$t`Ein Tor zu einem anderen Kontinent`, yes, 'd'], [$t`Der brechbare Bonus gehört dem Stärksten`, yes, 'd'], [$t`Fronten nach der Eroberung`, count(4), 'd'], [$t`Eigene Truppen neben dem Ziel`, part, 'd'], [$t`Wie viel mehr der übernächste Satz bringt`, part, 'd'],
];
const SEES = {
  attack: [[$t`Eigene Truppen`, armies, 'a'], [$t`Truppen am Ziel`, armies, 'd'], [$t`Vorsprung`, x => (x < 0 ? '1 : ' : '') + de(2 ** Math.abs(x * 3), 1) + (x < 0 ? '' : ' : 1'), 'a'], [$t`Kräfteverhältnis`, part, 'a'],
    [$t`Im Wunsch-Kontinent`, yes, 'd'], [$t`Davon schon mein`, part, 'd'], [$t`Das letzte fehlende Land`, yes, 'd'], [$t`Nimmt einen Bonus weg`, yes, 'd'], [$t`Bonus neben meinem Einkommen`, part, 'd'], [$t`Meine Kraft gegen den Rest dort`, part, 'a'],
    [$t`Größe des Gegners`, part, 'd'], [$t`Sein letztes Land`, yes, 'd'], [$t`Meine Kraft gegen sein ganzes Heer`, part, 'a'], [$t`Karten des Gegners`, count(5), 'd'],
    [$t`Andere Feinde am Start`, part, 'a'], [$t`Feinde hinter dem Ziel`, part, 'd'], [$t`Danach ist der Start sicher`, yes, 'a'], [$t`Feindliche Nachbarn des Ziels`, count(6), 'd'], [$t`Schon etwas erobert`, yes, 'a'], [$t`Eigene Größe`, part, 'a'],
    [$t`Mein Heer gegen seines`, part, 'd'], [$t`Mein Einkommen gegen seines`, part, 'd'], [$t`Er ist der stärkste Gegner`, yes, 'd'], [$t`Mein Anteil an allen Truppen`, part, 'a'],
    [$t`Runde`, x => (x >= 2 ? '…' : de(whole(x * .75) - 1)), 'a'], [$t`Wert des nächsten Kartensatzes`, part, 'a'], [$t`Meine Karten`, count(5), 'a'], [$t`Mein Anteil am Einkommen`, part, 'a'],
    [$t`Besatzung ohne Spieler`, yes, 'd'], [$t`Spieler im Spiel`, count(6), 'a'], [$t`Nur zwei Truppen am Start`, yes, 'a'], [$t`Nur drei Truppen am Start`, yes, 'a'], [$t`Nur eine Truppe am Ziel`, yes, 'd'], [$t`Feinde am Start`, count(6), 'a'],
    [$t`Nur noch ein Gegner`, yes, 'a'], [$t`Sein Teil dieses Kontinents`, part, 'd'], [$t`Größter Teil eines anderen dort`, part, 'd'], [$t`Fehlende Länder dort`, x => de(1 / x), 'd'], [$t`Länder des Gegners`, x => de(1 / x), 'd'], [$t`Davon hier zusammenhängend`, part, 'd'], [$t`Meine Kraft gegen diese`, part, 'a'],
    [$t`Sein Heer an meiner Grenze`, part, 'd'], [$t`Sein Anteil an allen Truppen`, part, 'd'], [$t`Er ist der schwächste Gegner`, yes, 'd'], [$t`Mit seinen Karten kann ich tauschen`, yes, 'd'], [$t`Mein größter Stapel`, yes, 'a'], [$t`Sein Anteil am Einkommen`, part, 'd'], [$t`Dritte neben dem Ziel`, count(6), 'd'],
    [$t`Reicht, um einen Gegner zu besiegen`, part, 'd'], [$t`Seine Karten`, count(5), 'd'], [$t`Mit seinen Karten kann ich tauschen`, yes, 'd'], [$t`Sein Anteil an allen Truppen`, part, 'd'], [$t`Reicht für einen ganzen Kontinent`, part, 'd'], [$t`Dessen Bonus neben meinem Einkommen`, part, 'd'], [$t`Lohn des besten Kontinents`, part, 'd'],
    [$t`Länder in Reichweite`, part, 'd'], [$t`Reicht, um einen Bonus zu brechen`, part, 'd'], [$t`Der gebrochene Bonus`, part, 'd'], ...TABLE, ...HUNT_A],
  place: [[$t`Truppen hier`, armies, 'd'], [$t`Feinde ringsum`, armies, 'd'], [$t`Schwächster Nachbar`, armies, 'd'], [$t`Stärkster Nachbar`, armies, 'd'], [$t`Meine Kraft gegen alle ringsum`, part, 'd'], [$t`Meine Kraft gegen den schwächsten`, part, 'd'],
    [$t`Die Truppen, um die es geht`, part, 'd'], [$t`Kraft danach gegen den stärksten`, part, 'd'], [$t`Am Wunsch-Kontinent`, yes, 'd'], [$t`Davon schon mein`, part, 'd'], [$t`Kontinent vollständig`, yes, 'd'], [$t`Bonus neben meinem Einkommen`, part, 'd'],
    [$t`Feindliche Nachbarn`, count(6), 'd'], [$t`Neben dem letzten fehlenden Land`, yes, 'd'], [$t`Neben einem feindlichen Bonus`, yes, 'd'], [$t`Neben einem fast Besiegten`, yes, 'd'], [$t`Neben dem stärksten Gegner`, yes, 'd'], [$t`Nach einer Eroberung`, yes, 'd'], [$t`Beim Verlegen`, yes, 'd'],
    [$t`Eigene Größe`, part, 'd'], [$t`Mein Anteil an allen Truppen`, part, 'd'], [$t`Mein Anteil am Einkommen`, part, 'd'], [$t`Runde`, x => (x >= 2 ? '…' : de(whole(x * .75) - 1)), 'd'], [$t`Wert des nächsten Kartensatzes`, part, 'd'],
    [$t`Kraft danach gegen den Wunsch-Kontinent`, part, 'd'], [$t`Spieler im Spiel`, count(6), 'd'], [$t`Schon etwas erobert`, yes, 'd'], [$t`Meine Karten`, count(5), 'd'], [$t`Anteil meines Heeres hier`, part, 'd'], [$t`Im Wunsch-Kontinent`, yes, 'd'],
    [$t`Nur noch ein Gegner`, yes, 'd'], [$t`Kraft danach gegen den nächsten Kontinent`, part, 'd'], [$t`Davon schon mein`, part, 'd'], [$t`Dessen Bonus neben meinem Einkommen`, part, 'd'], [$t`Kraft danach gegen das Heer eines Nachbarn`, part, 'd'], [$t`Seine Karten`, count(5), 'd'], [$t`Seine Länder`, x => (x ? de(1 / x) : '–'), 'd'],
    [$t`Mein größter Stapel`, yes, 'd'], [$t`Eigene Truppen nebenan`, part, 'd'], [$t`Eigene Nachbarn`, count(6), 'd'], [$t`Sein Heer an meiner Grenze`, part, 'd'], [$t`Anteil meiner Länder an der Front`, part, 'd'], [$t`Verschiedene Gegner ringsum`, count(5), 'd'], [$t`Schließt einem Gegner den Kontinent`, yes, 'd'],
    [$t`Reicht, um einen Gegner zu besiegen`, part, 'd'], [$t`Seine Karten`, count(5), 'd'], [$t`Mit seinen Karten kann ich tauschen`, yes, 'd'], [$t`Sein Anteil an allen Truppen`, part, 'd'], [$t`Reicht für einen ganzen Kontinent`, part, 'd'], [$t`Dessen Bonus neben meinem Einkommen`, part, 'd'], [$t`Lohn des besten Kontinents`, part, 'd'],
    [$t`Länder in Reichweite`, part, 'd'], [$t`Reicht, um einen Bonus zu brechen`, part, 'd'], [$t`Der gebrochene Bonus`, part, 'd'], ...TABLE, ...HUNT_P],
};
const GROUPS = {
  attack: [[$t`Truppen`, [0, 1, 2, 3, 30, 31, 32, 45]], [$t`Gefahr`, [14, 15, 16, 17, 33, 47]], [$t`Kontinent`, [4, 5, 37, 6, 7, 8, 9, 35, 36]], [$t`Gegner`, [10, 38, 39, 40, 11, 12, 20, 21, 41, 42, 46, 22, 43, 28]], [$t`Lage`, [18, 19, 23, 24, 27, 29, 34]], [$t`Karten`, [13, 25, 26, 44, 49, 50, 60, 61, 66, 67, 79, 89, 90, 96, 98, 103, 104, 105, 107, 116]], [$t`Weitblick`, [48, 51, 52, 53, 54, 55, 56, 57]], [$t`Reihenfolge`, [58, 59, 62, 63, 64, 65, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 80, 81, 82, 83, 84, 85, 86, 87]], [$t`Jagd`, [88, 91, 92, 93, 94, 95, 97, 99, 100, 101, 102, 106]], [$t`Tore`, [108, 109, 110, 111, 112, 113]], [$t`Front`, [114, 115]]],
  place: [[$t`Truppen`, [0, 6, 28, 37, 38, 39]], [$t`Gefahr`, [1, 2, 3, 4, 5, 7, 12, 42, 43]], [$t`Kontinent`, [8, 29, 9, 10, 11, 24, 13, 31, 32, 33]], [$t`Gegner`, [14, 15, 16, 34, 36, 40]], [$t`Lage`, [17, 18, 19, 20, 21, 22, 25, 26, 30, 41]], [$t`Karten`, [23, 27, 35, 45, 46, 56, 57, 62, 63, 75, 85, 86, 92, 94, 99, 100, 101, 103, 112]], [$t`Weitblick`, [44, 47, 48, 49, 50, 51, 52, 53]], [$t`Reihenfolge`, [54, 55, 58, 59, 60, 61, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 76, 77, 78, 79, 80, 81, 82, 83]], [$t`Jagd`, [84, 87, 88, 89, 90, 91, 93, 95, 96, 97, 98, 102]], [$t`Tore`, [104, 105, 106, 107, 108, 109]], [$t`Front`, [110, 111]]],
};
/** the groups of a net's inputs; a net may hear only the first ones */
const SPREAD = .7;      // a card takes so much more room than a dot
const groupsOf = (key, size) => GROUPS[key].map(([name, list]) => [name, list.filter(i => i < size)]).filter(g => g[1].length);
const ASK = { place: $t`Wo setzen?`, attack: $t`Wen angreifen?`, more: $t`Weiter?`, stop: $t`Aufhören?`, move: $t`Alle nachrücken?`, march: $t`Wohin verlegen?` };
const roomName = id => id.split('-').map(s => s[0].toUpperCase() + s.slice(1)).join(' ');

// === the nets ===
/** neurons and the strongest wires of the nets in `show` (both, or the one that is asked) between top and the table */
function netPlan(brain, show, W, top, low, narrow) {
  const nodes = [], wires = [], groups = [], pad = narrow ? 14 : W * .035, gap = narrow ? 1 : 1.3, wide = k => brain[k].size[0] + (groupsOf(k, brain[k].size[0]).length - 1) * gap + SPREAD * (groupsOf(k, brain[k].size[0]).find(g => g[0] === $t`Karten`)?.[1].length || 0), between = 4;
  const step = (W - 2 * pad) / (show.reduce((s, k) => s + wide(k), 0) + between * (show.length - 1));
  let left = pad;
  for (const key of show) {
    const net = brain[key], size = net.size, width = wide(key) * step, cx = left + width / 2, R = width / 2, last = size.length - 1, dome = narrow ? 12 : 26, rows = [[]];
    let at = left + step / 2;
    for (const [name, list] of groupsOf(key, size[0])) {
      const from = at, card = name === $t`Karten`;      // what the net knows of the cards: each a little card instead of a dot
      for (const i of list) { const u = (at - cx) / R; nodes.push(rows[0][i] = { net: key, kind: 'in', l: 0, i, card, x: at, y: low - dome + dome * u * u * 1.3, r: clamp(step * .34, 2, 5) }); at += step * (card ? 1 + SPREAD : 1); }
      groups.push({ net: key, name, x: (from + at - step * (card ? 1 + SPREAD : 1)) / 2 }); at += gap * step;
    }
    for (let l = 1; l <= last; l++) {
      const n = size[l], w = net.layers[l - 1], from = rows[l - 1], y = low + (top - low) * (l / last) ** .92, row = rows[l] = [], made = [];
      let big = 0; for (let i = 0; i < from.length * n; i++) big = Math.max(big, Math.abs(w[i]));
      // the inner neurons stand over what they listen to most
      const order = Array.from({ length: n }, (_, h) => { let s = 0, m = 1e-9; from.forEach((q, i) => { const v = w[i * n + h] ** 2; s += v * q.x; m += v; }); return [s / m, h]; }).sort((a, b) => a[0] - b[0]);
      const room = R * (l === last ? 0 : 1.86 - .3 * l) / n, tall = n > 1 ? clamp(room * .9, narrow ? 5 : 7, 15) : 0;
      order.forEach(([, h], j) => { const u = (j + .5) / n * 2 - 1; nodes.push(row[h] = { net: key, kind: l === last ? 'out' : 'hid', l, i: h, x: cx + u * R * (l === last ? 0 : .93 - .15 * l), y: y + dome * u * u + (n > 1 ? (j % 2 ? tall : -tall) / 2 : 0), r: l === last ? (narrow ? 9 : 13) : clamp(room * .42, 2.4, 7.5) }); });
      from.forEach((a, i) => { for (let h = 0; h < n; h++) made.push({ a, b: row[h], w: w[i * n + h], k: Math.abs(w[i * n + h]) / big, big, l, net: key }); });
      made.sort((x, y) => y.k - x.k);
      for (const q of made.slice(0, l === last ? n * from.length : narrow ? 260 : 460)) wires.push(Object.assign(q, { p: curve(q.a, q.b, l === last ? .62 : .5) }));
    }
    groups.push({ net: key, ask: true, x: clamp(cx, narrow ? 92 : 0, narrow ? W - 58 : W), w: narrow ? W * .94 : width });
    left += width + between * step;
  }
  return { nodes, wires, groups };
}

// === the game ===
/** the rules core in its worker: ask(message) -> its answer */
function core(build) {
  const worker = new Worker('/core-worker.js?b=' + build, { type: 'module' }), open = new Map();
  let id = 0;
  worker.onmessage = e => { const q = open.get(e.data.id); open.delete(e.data.id); if (q) e.data.reply.error ? q[1](new Error(e.data.reply.error)) : q[0](e.data.reply); };
  worker.onerror = () => { for (const q of open.values()) q[1](new Error('the rules core did not start')); open.clear(); };
  return { ask: msg => new Promise((ok, no) => { open.set(++id, [ok, no]); worker.postMessage({ id, msg }); }), end: () => worker.terminate() };
}
const json = (path, opt) => fetch(path, { headers: { 'X-Bollwerk': '1' }, ...opt }).then(r => (r.ok ? r.json() : Promise.reject(new Error(path + ': ' + r.status))));
/** a game of computer players, told seat after seat: who has not been shown yet comes next; or, with `only`, one of them alone */
class Match {
  static async open() {
    const m = new Match(); m.seen = new Set(); m.known = new Map(); m.only = ''; m.told = new Set(); m.who = []; m.brains = [];
    m.build = (await json('/core/status.json', { cache: 'no-store' })).build; m.core = core(m.build);
    return m;
  }
  /** a seat's nets; null: none that can be shown (a garrison, the built-in player, a net of an older game) */
  async brain(net) {
    if (!this.known.has(net)) this.known.set(net, !BOTS.some(b => b.net === net) ? null : await fetch('/nets/' + net + '.net?b=' + this.build).then(r => (r.ok ? r.text() : '')).then(parseNet).catch(() => null));
    return this.known.get(net);
  }
  async sit(nets) { this.brains = await Promise.all(nets.map(n => (n ? this.brain(n) : null))); this.who = nets.map((n, i) => (this.brains[i] ? botOf(n).id : '')); }
  /** the rules core on another map */
  async lay(id, edition = 1) {
    if (id === this.mapId && edition === this.edition) return;
    const data = id === 'welt' ? null : await loadMap(id); await this.core.ask({ op: 'init', rules: data ? inEdition(data, edition).rules : '', nets: SLOTS, b: this.build });
    this.mapId = id; this.edition = edition;
  }
  end() { this.core.end(); }
  take({ st }) { this.cur = st.hd[1]; this.turns = st.hd[3]; this.played = st.hd[17]; this.alive = this.who.map((_, p) => st.seats[4 * p] === 1); this.won = st.hd[2] >= 0; }
  /** nobody is left to be shown here */
  get over() { return this.won || !this.who.some((w, p) => w && this.alive[p] && (!this.only || w === this.only)); }
  async read() { return readGame((await this.core.ask({ op: 'save' })).blob); }
  /** a room's newest saved game: {blob, config}; null: it has none yet */
  async saved(id) {
    const { snapshot } = await json('/api/rooms/' + id + '/snapshot');
    if (!snapshot) return null;
    const { core: text, config } = JSON.parse(snapshot.blob);
    return { blob: Uint8Array.from(atob(text), c => c.charCodeAt(0)), config };
  }
  /** a running room (`prefer` first; with `only` one where he sits), from its saved game on; else a game of our own */
  async begin(prefer) {
    const net = this.only && botOf(this.only).net; let rooms = [];
    try { rooms = (await json('/api/lobby')).rooms; } catch { /* the game of our own */ }
    for (const r of rooms.sort((a, b) => (b.id === prefer) - (a.id === prefer) || b.seats.length - a.seats.length || a.turns - b.turns)) {
      if (r.kind !== 'bots' || r.state !== 'running' || (this.seen.has(r.id) && r.id !== prefer) || !r.seats.some(s => (net ? s.version === net : BOTS.some(b => b.net === s.version)))) continue;
      try {
        const save = await this.saved(r.id);
        if (!save || save.config.build !== this.build) continue;
        await this.lay(save.config.map, save.config.edition || 1); await this.sit(save.config.seats.map(s => s.net));
        this.take(await this.core.ask({ op: 'load', blob: save.blob, view: -1 }));
        this.seen.add(r.id); this.team = save.config.teams || null;
        if (this.over) continue;
        this.room = r; this.start = await this.read(); return;
      } catch { /* the next room */ }
    }
    await this.lay('welt');
    this.room = null; this.team = null; this.seed = (this.seed || Math.floor(Date.now() / 6e5)) + 1;
    const at = net ? [net, ...BOTS.filter(b => b.net !== net).slice(-3).map(b => b.net)] : BOTS.map((_, i) => BOTS[(i * 5 + this.seed) % 6].net);
    await this.sit(at);
    this.take(await this.core.ask({ op: 'new', seed: this.seed, seats: at.map(n => SLOTS.indexOf(n) + 1), growth: BONUS.growth, levy: BONUS.levy, cards: BONUS.cards, rounds: ROUNDS, relief: RELIEF, spoils: SPOILS, even: EVEN, view: -1 }));
    this.start = await this.read();
  }
  /** where the room is now: its turns, or -1 when its game is over */
  async live() { try { const r = await json('/api/rooms/' + this.room.id); return r.state === 'running' ? r.turns : -1; } catch { return -1; } }
  /** up to where the room is now: from its newest saved game, then turn by turn (the same core plays the same game) */
  async keepUp() {
    if (!this.room) return;
    const turns = await this.live();
    if (turns < 0) { this.won = true; return; }
    try {
      if (turns > this.turns + 2) {
        const save = await this.saved(this.room.id), g = save && readGame(save.blob);
        if (g && g.turns > this.turns) this.take(await this.core.ask({ op: 'load', blob: save.blob, view: -1 }));
      }
      while (!this.won && this.turns < turns - 1) await this.skip();
    } catch { this.won = true; }                            // the room is gone: its game ends here
  }
  async skip() { this.take(await this.core.ask({ op: 'apply', cmds: [{ k: 'bot', a: [this.cur] }] })); }
  /** how many rounds the room has gone on since this turn; 9: its game is over */
  async late(t) { if (!this.room) return 0; const turns = await this.live(); return turns < 0 ? 9 : Math.max(0, turns - 1 - t.game.turns) / t.game.players; }
  /** is the seat to move the one to show? When all at this table have been shown, all over again, but nobody twice in a row; a new table
   *  goes on with those who were not shown at the last one */
  due() {
    const w = this.who[this.cur]; if (!w) return false; if (this.only) return w === this.only;
    const here = this.who.filter((x, p) => x && this.alive[p]);
    if (here.every(x => this.told.has(x))) this.told = new Set(here.length > 1 ? [this.last] : []);
    return !this.told.has(w);
  }
  /** on to the next turn to show and through it -> {game, me (its seat), bot, brain, decisions}; null: the game is over */
  async next() {
    await this.keepUp();
    while (!this.over && !this.due()) await this.skip();
    if (this.over) return null;
    const me = this.cur, played = this.played, game = await this.read(), r = await this.core.ask({ op: 'think', seat: me });
    this.told.add(this.last = this.who[me]); this.take(r);
    return { game, me, played, bot: this.last, brain: this.brains[me], decisions: turnDecisions(game, r.ev, r.thoughts) };
  }
}

// === mount ===
const node = (tag, cls, text, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; if (parent) parent.appendChild(n); return n; };
function styles() {
  if (document.querySelector('link[href*="/training/brain.css"]')) return;
  const l = node('link'); l.rel = 'stylesheet'; l.href = '/training/brain.css?v=7'; document.head.appendChild(l);
}
/** how long one picture dissolves into the next */
const FADE = 520;
export function mountBrain(host, opt = {}) {
  styles();
  const root = node('section', 'brain', null, host), head = node('div', 'brain-head', null, root), who = node('div', 'brain-who', null, head), key = node('div', 'brain-key', null, head);
  const stage = node('div', 'brain-stage', null, root), cv = node('canvas', null, null, stage), old = document.createElement('canvas'), words = node('div', 'brain-words', null, stage), tip = node('div', 'brain-tip', null, words), note = node('div', 'brain-note', null, stage);
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); words.setAttribute('aria-hidden', 'true');
  const g = cv.getContext('2d'), still = document.createElement('canvas'), sg = still.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  // bot: whom to stay with, '' the table, seat after seat; him, me, brain: whose turn is on show; view: his nets, or the boards of one decision (brain-tree.js)
  let bot = '', him = '', me = 0, round = 0, brain = null, view = 'net', tree = null, plans = new Map(), turns = 0, pending = null, ghost = null, fading = 0, asked = 'attack', prefer = '', run = 0, map = null, match = null, plan = null, table = null, W = 0, H = 0, dpr = 1, narrow = false, stopped = false, shown = false, raf = 0, last = 0, dirty = true, base = null;
  // now: the script's own time (it stands while a neuron is looked at); show: the step on screen; script: the steps to come
  let at = 0, rate = 1, now = 0, show = null, laid = null, script = [], wake = null, pulses = [], asks = {}, focus = null, beat = 0, flash = [], level = { attack: .6, place: .6 };

  // --- the words ---
  const land = t => map.terr[t].name, place = d => (d.kind === 'place' || d.kind === 'move' || d.kind === 'march' ? 'place' : 'attack');
  function say(box, question, text, better = '') {
    const a = asks[box]; if (!a) return;
    a.q.textContent = question; a.m.textContent = better; if (a.t.textContent === text) return;
    a.t.textContent = text; a.box.classList.remove('new'); void a.box.offsetWidth; a.box.classList.add('new');
  }
  function answer(d, i = d.pick) {
    const o = d.options[i];
    if (d.kind === 'place') return land(o.d) + ' +' + de(i === d.pick ? d.n : 0).replace(/^0$/, '');
    if (d.kind === 'attack' || (d.kind === 'stop' && o)) return land(o.a) + ' → ' + land(o.d);
    if (d.kind === 'march') return o.a === o.d ? $t`${land(o.a)} bleibt` : land(o.a) + ' → ' + land(o.d);
    if (d.kind === 'move') return i === 0 ? $t`Ja` : $t`Nein, ${land(o.a)} halten`;
    return d.kind === 'stop' ? $t`Ja, genug` : i < 0 ? $t`Nein` : $t`Ja`;
  }
  /** his character made him take another than his net's best (brain-net.js `manner`): why, in words; '' when it was a miss */
  const manner = d => {
    const why = mannerOf(brain || {}, d, me, round, map.terr.map(t => t.cont));
    return why === 'reap' ? $t`Macht den Kontinent voll` : why === 'rush' ? $t`Zieht immer ganz nach` : why === 'shy' ? $t`Zu knapp, unter ${de(shyNeed(brain, round) / 10, 1)} : 1` : why === 'wreck' ? $t`Bricht lieber den Kontinent auf`
      : why === 'wall' ? (d.kind === 'place' ? $t`Lieber in den eigenen Kontinent` : $t`Lieber in den Wunsch-Kontinent`) : '';
  };
  /** he missed on purpose, or his character chose: what his net would have done */
  const better = d => {
    if (!d.missed) return '';
    const net = d.kind === 'more' ? (d.best < 0 ? $t`aufhören` : $t`Weiter`) : d.best < 0 ? $t`aufhören` : answer(d, d.best).replace(/ \+$/, ''), why = manner(d);
    return why ? $t`${why}. Das Netz wollte: ${net}` : $t`Absichtlich daneben. Besser: ${net}`;
  };
  function label() {
    if (!him) return; const b = botOf(him), s = show, now = s && s.d ? ASK[s.d.kind] + ' ' + answer(s.d) + (s.d.missed ? '. ' + better(s.d) : '') : '';
    cv.setAttribute('aria-label', $t`So denkt ${b.name}` + '. ' + $t`Aus Eindrücken vom Brett werden in zwei Netzen aus Nervenzellen zwei Antworten: wohin mit den Truppen, und wen angreifen oder aufhören.` + (now ? ' ' + $t`Zuletzt: ${now}.` : ''));
  }
  /** a word that goes fades, the one that comes fades in */
  function wordsFor() {
    for (const n of [...words.children]) if (n !== tip && !n.classList.contains('gone')) { if (calm.matches) n.remove(); else { n.classList.add('gone'); setTimeout(() => n.remove(), FADE); } }
    asks = {};
    if (!plan) return;
    // the neuron that decides is the player himself
    for (const n of plan.nodes) if (n.kind === 'out') { const p = node('div', 'brain-self ' + n.net, null, words), r = n.r + (narrow ? 7 : 12); p.append(face(botOf(him))); Object.assign(p.style, { left: n.x + 'px', top: n.y + 'px', width: 2 * r + 'px', height: 2 * r + 'px' }); }
    for (const q of plan.groups) {
      if (q.ask) { const box = node('div', 'brain-ask ' + q.net, null, words); box.style.left = q.x + 'px'; box.style.width = q.w + 'px'; asks[q.net] = { box, q: node('i', null, ASK[q.net] || '', box), t: node('b', null, '', box), m: node('small', null, '', box) }; continue; }
      q.el = node('span', 'brain-group', q.name, words);
    }
    // the names under the inputs: each in the first row where it does not touch the one before, kept inside the picture
    const ends = [], rows = narrow ? 3 : 2;
    for (const q of plan.groups.filter(g => g.el)) {
      const w = q.el.offsetWidth, x = clamp(q.x, w / 2 + 2, W - w / 2 - 2); let r = 0;
      while (r < rows - 1 && (ends[r] ?? -1e9) + 8 > x - w / 2) r++;
      ends[r] = x + w / 2; Object.assign(q.el.style, { left: x + 'px', top: plan.low + (narrow ? 4 + r * 12 : 9 + r * 15) + 'px' });
    }
  }
  function heading() {
    who.textContent = ''; key.textContent = ''; if (!him) return;
    who.append(face(botOf(him))); node('b', null, botOf(him).name, who);
    if (match && match.room) { const a = node('a', null, $t`in „${roomName(match.room.id)}“`, who); a.href = '/' + match.room.id; a.target = '_top'; if (at) node('span', 'now', $t`live, Zug ${at}`, who); } else if (match) node('span', null, $t`in einer Übungspartie`, who);
    if (view === 'tree') { node('span', 'more', $t`so wertet das Netz`, key); return; }
    node('span', 'more', $t`verstärkt`, key); node('span', 'less', $t`bremst`, key);
  }
  /** the picture as it is stays for a moment and dissolves into the next one */
  function dissolve() { if (calm.matches || !plan || !cv.width) return; old.width = cv.width; old.height = cv.height; old.getContext('2d').drawImage(cv, 0, 0); ghost = old; fading = 0; }

  // --- layout ---
  function layout() {
    W = Math.max(260, Math.round(stage.clientWidth)); narrow = W < 620; dpr = Math.min(2, devicePixelRatio || 1);
    if (!map || !match || !brain) return;
    ghost = null; plans.clear();
    const tw = W * (narrow ? .9 : .84), th = tw * (narrow ? .4 : .27);
    const top = narrow ? 118 : 122, room = narrow ? 230 : clamp(W * .24, 210, 320);
    H = Math.round(top + room + (narrow ? 42 : 54) + th * 1.05 + (narrow ? 18 : 28));
    const box = { x: (W - tw) / 2, y: H - th * 1.05 - (narrow ? 14 : 24), w: tw, h: th }, low = box.y - (narrow ? 46 : 54);
    cv.style.height = H + 'px'; for (const c of [cv, still]) { c.width = W * dpr; c.height = H * dpr; }
    table = tableOf(map, box);
    base = { top, low }; tree = makeTree(map, table, W, narrow ? 78 : 82, box.y - (narrow ? 16 : 22), narrow, dpr, match.team);
    showView();
    if (show && show.tiles) tree.stage({ ...show.tiles, first: true }, show.at); else if (show && show.d) aim(show);
    kick();
  }
  /** the neurons of both his nets (on a phone of the one that is asked), or the boards */
  function showView() {
    const was = Object.entries(asks).map(([k, a]) => [k, a.q.textContent, a.t.textContent, a.m.textContent]);
    if (view === 'tree') plan = { nodes: [], wires: [], groups: [{ net: 'all', ask: true, x: W / 2, w: W * .94 }] };
    else { const id = him + (narrow ? asked : ''); if (!plans.has(id)) plans.set(id, netPlan(brain, narrow ? [asked] : ['attack', 'place'], W, base.top, base.low, narrow)); plan = plans.get(id); }
    plan.low = base.low; plan.nodes.forEach(n => { n.v = 0; n.to = 0; });
    wordsFor(); for (const [k, q, t, m] of was) if (asks[k]) { asks[k].q.textContent = q; asks[k].t.textContent = t; asks[k].m.textContent = m; }
    pulses = []; look(null); heading(); dirty = true; label();
  }
  function turnTo(v, k = asked) { if (view === v && (asked === k || !narrow || v === 'tree')) { asked = k; return; } dissolve(); view = v; asked = k; asks = {}; showView(); }
  /** another seat's turn: his face, his nets, the board in his eyes */
  function open(t) {
    dissolve(); him = t.bot; me = t.me; round = t.played; brain = t.brain; at = t.game.turns + 1; asks = {}; view = t.tree ? 'tree' : 'net'; tree.clear();
    showView(); opt.onShow?.(him);
  }
  /** the still layer: the table as the board stands, every wire */
  function paintStill() {
    dirty = false;
    sg.setTransform(dpr, 0, 0, dpr, 0, 0); sg.clearRect(0, 0, W, H);
    const b = show && show.d || match.start;
    drawTable(sg, table, b.owner, me, match.team);
    sg.lineCap = 'round'; sg.globalCompositeOperation = 'lighter';
    for (const w of plan.wires) {
      sg.strokeStyle = rgba(tone(w.w), .035 + .36 * w.k ** 1.5); sg.lineWidth = .35 + (narrow ? 1.5 : 2.6) * w.k;
      sg.beginPath(); trace(sg, w.p); sg.stroke();
    }
    sg.globalCompositeOperation = 'source-over';
  }

  // --- what passes through the net ---
  /** the option of a step that is on show */
  const shownOption = s => s.d.options[s.i];
  /** the neurons' next values for a step of the script, and the pulses that carry them there */
  function aim(s) {
    const o = shownOption(s), net = place(s.d), full = s.kind === 'full' && !calm.matches, span = s.kind === 'full' ? 1 : s.kind === 'quick' ? .5 : .3, values = lit(brain[net], o.x), last = values.length - 1;
    const when = l => span * (180 + 1220 * l / last);
    for (const n of plan.nodes) { if (n.net !== net) { n.to = 0; n.when = now; continue; } n.to = clamp(values[n.l][n.i] * (n.l === last ? .5 : 1), -1, 1); n.when = now + when(n.l); if (calm.matches) { n.v = n.to; n.when = now; } }
    const from = { a: table.lands[o.a], d: table.lands[o.d] };
    s.threads = plan.nodes.filter(n => n.net === net && n.kind === 'in').map(n => ({ p: curve(from[SEES[net][n.i][2]], { x: n.x, y: n.y + n.r }, .55), s: clamp(Math.abs(o.x[n.i])), n }));
    if (calm.matches) return;
    for (const t of s.threads) if (t.s > .03) pulses.push({ p: t.p, c: IVORY, s: .2 + .4 * t.s, at: now, for: 420 * span + 120 });
    const going = plan.wires.filter(w => w.net === net).map(w => [w.w * values[w.l - 1][w.a.i], w]).sort((a, b) => Math.abs(b[0] / b[1].big) - Math.abs(a[0] / a[1].big)).slice(0, full ? 170 : 60);
    for (const [v, w] of going) {
      const k = clamp(Math.abs(v) / w.big); if (k < .04) break;
      pulses.push({ p: w.p, c: tone(v), s: .25 + .8 * Math.sqrt(k), at: now + when(w.l - 1) + span * (60 + ((w.a.i * 7 + w.b.i * 5) % 9) / 9 * 200), for: span * 520 + 60 });
    }
  }
  /** one decision as boards: at most fourteen of what he weighed, the best and, evenly, weaker ones; what falls when */
  function treeOf(d) {
    const fight = d.kind !== 'place', all = d.options.map((o, i) => ({ id: i, score: o.y, land: o.d, from: fight ? o.a : -1, n: fight ? 0 : d.n, name: land(o.d), long: fight ? land(o.a) + ' → ' + land(o.d) : '' }));
    if (fight) all.push({ id: -1, score: 0, land: -1, from: -1, n: 0, name: $t`Aufhören` });
    all.sort((a, b) => b.score - a.score || a.id - b.id);
    const must = t => t.id === d.pick || t.id === d.best, rest = all.slice(7), some = all.length <= 14 ? all : all.filter((t, i) => i < 7 || rest.some((q, k) => q === t && Math.floor(k * 7 / rest.length) !== Math.floor((k - 1) * 7 / rest.length)));
    const list = some.concat(all.filter(t => must(t) && !some.includes(t))), high = Math.max(...list.map(t => t.score)), low = Math.min(...list.map(t => t.score)), rank = [...list.filter(must), ...list.filter(t => !must(t))];
    for (const t of list) Object.assign(t, { bar: .05 + .95 * (t.score - low) / (high - low || 1), best: t.id === d.best, pick: t.id === d.pick });
    const stages = []; let left = [...list].sort((a, b) => a.land - b.land || a.from - b.from);
    for (let n = left.length; ;) {
      const last = left.every(must); n = last ? 0 : Math.max(left.filter(must).length, n >> 1);
      const keep = last ? left : rank.slice(0, n);
      stages.push({ last, first: !stages.length, owner: d.owner, me: 0, of: all.length, list: left.map(t => ({ ...t, stays: keep.includes(t) })) });
      if (last) return stages;
      left = left.filter(t => keep.includes(t));
    }
  }
  /** a turn as steps: the boards of one important decision, turn about where the armies go and the first attack; then the nets: for each decision
   *  {kind: 'glance' | 'quick' | 'full', d, i (the option shown)}; each with its ms. A miss is always told */
  function steps(t) {
    const out = [], still = calm.matches, worth = d => d && d.options.length > 2, main = t.decisions.find(d => d.kind === 'place'), strike = t.decisions.find(d => d.kind === 'attack' || d.kind === 'stop');
    const pair = turns++ % 2 ? [strike, main] : [main, strike], shown = pair.find(d => worth(d) && d.missed) || pair.find(worth);
    let fights = 0, rolls = 0, puts = 0, moves = 0, quick = bot ? 9 : 4;             // at a whole table the next one is waiting
    for (const d of t.decisions) {
      const best = d.pick >= 0 ? d.pick : d.options.reduce((b, o, i) => (o.y > d.options[b].y ? i : b), 0), add = (kind, i, ms) => { if (kind !== 'quick' || d.missed || quick-- > 0) out.push({ kind, d, i, ms }); };
      if (d === shown) { const all = treeOf(d); (still ? all.slice(0, 1).map(s => ({ ...s, last: true })) : all).forEach(s => { s.me = t.me; out.push({ tiles: s, d, kind: 'tiles', i: best, ms: still ? 6000 : stageTime(s.list.length, s.last) }); }); }
      if (d.kind === 'more') { if (!still && (d.missed || (fights <= 4 && ++rolls <= 2))) add('quick', 0, d.missed ? 1500 : 620); continue; }
      if (d.kind === 'move' || d.kind === 'march') { if (!still && d.options[d.pick].d !== (d.kind === 'march' ? d.options[d.pick].a : -1) && ++moves <= 4) add('quick', d.pick, 850); continue; }
      if (d.kind === 'attack') { fights++; rolls = 0; }
      const brief = d.kind === 'attack' ? fights > (bot ? 3 : 1) : d.kind === 'place' ? puts++ > 0 : !bot && fights > 0;
      if (!still && !brief && d !== shown) {
        const rest = d.options.map((o, i) => [o.y, i]).filter(q => q[1] !== best).sort((a, b) => a[0] - b[0]), n = Math.min(rest.length, fights > 1 ? 3 : bot ? 6 : 4);
        for (let k = 0; k < n; k++) add('glance', rest[Math.floor((k + 1) / n * rest.length) - 1][1], 300);
      }
      add(brief && !still ? 'quick' : 'full', best, still ? 5500 : d.missed ? (brief ? 1700 : 4200) : brief ? 800 : d === shown ? 2900 : 3300);
    }
    if (out.length) { out[0].open = t; t.tree = !!out[0].tiles; }
    return out;
  }
  function enter(s) {
    if (s.open) open(s.open);
    const before = show && show.d || match.start, after = s.d;
    show = Object.assign(s === show ? s : { ...s }, { at: now, said: false }); show.until = now + s.ms;
    if (before !== after) { const fresh = after.owner.flatMap((o, t) => (o !== before.owner[t] ? [{ t, at: now, mine: o === me }] : [])); flash = flash.filter(f => now - f.at < 900).concat(fresh); dirty = true; }
    if (s.tiles) {
      turnTo('tree'); tree.stage(s.tiles, now); plan.nodes = tree.tiles;
      const n = s.tiles.list.length; if (!s.tiles.last) say('all', $t`Was wäre wenn …?`, s.tiles.first && s.tiles.of > n ? $t`${n} von ${s.tiles.of} Möglichkeiten` : $t`${n} Möglichkeiten`); else say('all', ASK[s.d.kind], answer(s.d), better(s.d));
      label(); return;
    }
    const box = place(s.d); turnTo('net', box);
    aim(show);
    const a = asks[box];
    for (const k in asks) asks[k].box.classList.toggle('off', k !== box);
    for (const p of words.querySelectorAll('.brain-self')) p.classList.toggle('off', !p.classList.contains(box));
    for (const q of plan.groups) if (q.el) q.el.style.opacity = q.net === box ? 1 : .4;
    if (a && s.d !== before && s.kind === 'glance') { a.q.textContent = ASK[s.d.kind]; a.t.textContent = ''; a.m.textContent = ''; }
  }
  async function play(id) {
    const alive = () => id === run && !stopped;
    /** until the script has run out (it waits off screen and while a neuron is looked at) */
    const done = () => new Promise(ok => { wake = ok; kick(); });
    try {
      if (!match) { const m = await Match.open(); if (!alive()) return m.end(); match = m; }
      const m = match; await pending?.catch(() => {}); if (!alive()) return;         // what the last run asked of the core comes first
      while (alive()) {
        m.only = bot; pending = m.begin(prefer); await pending; if (!alive()) return;
        map = await mapOnce(m.mapId, m.edition); if (!alive()) return;
        for (;;) {
          pending = m.next(); const t = await pending; if (!alive()) return;
          if (!t) break;
          if (bot && t.bot !== bot) continue;               // he was chosen while another one's turn was worked out
          if (laid !== m.start) { dissolve(); const keep = ghost; laid = m.start; setSeats(m.room ? m.room.seats.map(s => s.color) : null); show = null; flash = []; asks = {}; him = t.bot; me = t.me; brain = t.brain; view = 'net'; layout(); ghost = keep; fading = 0; }
          rate = 1; script.push(...steps(t));
          // the next turn is the room's newest one, whatever passed meanwhile; only a game that is over or far ahead is not told to the end
          const watch = setInterval(async () => { const late = await m.late(t); if (!alive()) return; rate = 1 + .8 * clamp(late - 1.5); if (late > 5) { script.length = 0; if (show) show.until = now; kick(); } }, 2500);
          try { await done(); } finally { clearInterval(watch); } if (!alive()) return;
        }
        if (show) { script.push({ wait: 1600 }); await done(); }
      }
    } catch (e) { if (alive()) { console.warn('brain:', e); if (!show) note.textContent = $t`Der Coach ist gerade nicht zu erreichen.`; } }
  }

  // --- a frame ---
  function frame(t) {
    raf = 0; if (stopped || !shown || document.hidden || !plan) return;
    const dt = Math.min(50, t - (last || t)), began = performance.now(); last = t;
    if (!focus) now += dt * rate; else beat += dt;
    if (!focus) advance();
    if (dirty) paintStill();
    draw(focus ? now + beat : now, dt);
    if (api.stat) api.stat(performance.now() - began);
    if (!calm.matches || dirty || script.length || (show && show.until > now)) kick();
  }
  function advance() {
    if (show && now < show.until) {
      if (show.d && !show.tiles && !show.said && show.kind !== 'glance' && now - show.at > (calm.matches || show.kind !== 'full' ? 60 : 1450)) { show.said = true; say(place(show.d), ASK[show.d.kind], answer(show.d), better(show.d)); label(); }
      return;
    }
    const s = script.shift();
    if (!s) { if (wake) { const w = wake; wake = null; w(); } return; }
    if (s.wait) { if (show) show.until = now + s.wait; return; }
    enter(s);
  }
  function kick() { if (!raf && !stopped && shown && !document.hidden && plan) raf = requestAnimationFrame(frame); }
  const blob = (c, x, y, r, a) => { if (a <= .01) return; g.globalAlpha = Math.min(1, a); g.drawImage(glow(c), x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; };
  function draw(time, dt) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    if (focus && view === 'net') g.globalAlpha = .34;
    g.drawImage(still, 0, 0); g.globalAlpha = 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round';
    if (view === 'tree') { drawTiles(now); return fade(dt); }
    drawNet(time, dt);
    // the pulses: a bright head, a short tail
    g.globalCompositeOperation = 'lighter';
    if (focus && !calm.matches && beat - (focus.beat ?? -1e9) > 1100) { focus.beat = beat; sendFocus(time); }
    pulses = pulses.filter(q => time < q.at + q.for);
    for (const q of pulses) {
      const u = (time - q.at) / q.for; if (u < 0 || (focus && !q.focus)) continue;
      const e = ease(u), fade = Math.min(1, u * 6, (1 - u) * 6), [x, y] = spot(q.p, e), i = Math.round(e * STEPS), j = Math.max(0, i - 4);
      if (i !== j) { g.strokeStyle = rgba(q.c, .5 * q.s * fade); g.lineWidth = (narrow ? 1.1 : 1.8) * q.s + .3; g.beginPath(); trace(g, q.p, j, i); g.stroke(); }
      blob(q.c, x, y, (narrow ? 7 : 12) * q.s, fade * (.45 + .55 * q.s));
    }
    g.globalCompositeOperation = 'source-over'; fade(dt);
  }
  /** what was there before, on its way out */
  function fade(dt) { if (!ghost) return; fading += dt; const a = 1 - ease(clamp(fading / FADE)); if (a <= 0) { ghost = null; return; } g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.drawImage(ghost, 0, 0); g.globalAlpha = 1; }
  /** the boards; when the last one has come down, its land lights up */
  function drawTiles(time) {
    const s = show; for (const f of flash) { const a = 1 - (time - f.at) / 1100; if (a > 0) { g.fillStyle = rgba(f.mine ? WARM : COOL, .75 * a); g.fill(table.lands[f.t].fill); } }
    if (!s || !s.tiles) return;
    const o = s.tiles.last && s.d.options[s.d.pick], down = calm.matches ? 1 : clamp((time - s.until + 260) / 260);
    if (o && down > 0) { const l = table.lands[o.d]; g.fillStyle = rgba(WARM, .5 * down); g.fill(l.fill); g.strokeStyle = rgba(IVORY, down); g.lineWidth = 1.8; g.stroke(l.edge); }
    tree.draw(g, time, calm.matches, focus && focus.n);
  }
  function drawNet(time, dt) {
    const s = show && show.d ? show : null, net = s && place(s.d), k = calm.matches ? 1 : 1 - Math.exp(-dt / 110);
    for (const n of plan.nodes) if (now >= (n.when || 0)) n.v += (n.to - n.v) * k;
    for (const q of ['attack', 'place']) level[q] += ((q === net ? 1 : .35) - level[q]) * k * .6;
    if (s && !focus) board(s, time);
    g.globalCompositeOperation = 'lighter';
    if (s && !focus) for (const t of s.threads || []) if (t.s > .02) { g.strokeStyle = rgba(IVORY, .06 + .3 * t.s); g.lineWidth = .7; g.beginPath(); trace(g, t.p); g.stroke(); }
    // the wires that carry something now: weight × signal
    for (const w of plan.wires) {
      const on = focus && (w.a === focus.n || w.b === focus.n);
      if (focus && !on) continue;
      const v = w.w * w.a.v, c = clamp(Math.abs(v) / w.big);
      if (on) { g.strokeStyle = rgba(tone(w.w), .2 + .75 * w.k); g.lineWidth = .7 + (narrow ? 2.4 : 4) * w.k; } else { if (c < .02) continue; g.strokeStyle = rgba(tone(v), .62 * c ** .8); g.lineWidth = .4 + (narrow ? 1.8 : 3) * c; }
      g.beginPath(); trace(g, w.p); g.stroke();
    }
    const lit = n => !focus || focus.n === n || focus.near.has(n);
    for (const n of plan.nodes) { const a = Math.abs(n.v); if (lit(n)) blob(n.kind === 'in' ? IVORY : tone(n.v), n.x, n.y, n.r * (2.4 + 2.6 * a), .12 + .85 * a); }
    g.globalCompositeOperation = 'source-over';
    for (const n of plan.nodes) {
      g.globalAlpha = lit(n) ? .55 + .45 * Math.max(level[n.net], focus ? 1 : 0) : .22;
      disk(n, n.kind === 'in' ? IVORY : tone(n.v), n.kind === 'out' ? 2 : 1.2, focus && focus.n === n ? '#fff3d6' : '#b98f50');
      if (n.kind === 'out') { g.beginPath(); g.arc(n.x, n.y, n.r + (narrow ? 4 : 6), 0, TAU); g.lineWidth = 1; g.strokeStyle = rgba(BRASS, .5); g.stroke(); }
      g.globalAlpha = 1;
    }
  }
  function disk(n, c, line, edge) { g.beginPath(); if (n.card) { const w = n.r * .95, h = n.r * 1.45; g.roundRect(n.x - w, n.y - h, 2 * w, 2 * h, n.r * .35); } else g.arc(n.x, n.y, n.r, 0, TAU); g.fillStyle = '#111c26'; g.fill(); g.fillStyle = rgba(c, .1 + .9 * clamp(Math.abs(n.v))); g.fill(); g.lineWidth = line; g.strokeStyle = edge; g.stroke(); }

  // --- on the table ---
  const arc = (a, b) => [(a.x + b.x) / 2, Math.min(a.y, b.y) - Math.min(46, 8 + .22 * Math.hypot(a.x - b.x, a.y - b.y))], far = (a, b) => Math.abs(a.x - b.x) > table.box.w * .5;
  /** an arrow's flight from a to b, drawn up to e (0 … 1) */
  function arrow(a, b, c, strong, no, e) {
    if (far(a, b)) return;
    const [x, y] = arc(a, b), m = [a.x + (x - a.x) * e, a.y + (y - a.y) * e], n = [x + (b.x - x) * e, y + (b.y - y) * e], q = [m[0] + (n[0] - m[0]) * e, m[1] + (n[1] - m[1]) * e];
    g.save(); g.lineWidth = strong ? (narrow ? 3 : 4.5) : 1.8; g.strokeStyle = rgba(c, .95); if (no) g.setLineDash([4, 6]); if (strong) { g.shadowColor = rgba(c, 1); g.shadowBlur = 14; }
    g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(m[0], m[1], q[0], q[1]); g.stroke(); g.restore();
  }
  /** the armies of both lands, moved apart where they would cover each other */
  function coins(a, b, n, m, c) {
    const gap = Math.hypot(b.x - a.x, b.y - a.y), push = Math.max(0, (narrow ? 21 : 30) - gap) / 2, ux = (b.x - a.x) / (gap || 1) * push, uy = (b.y - a.y) / (gap || 1) * push;
    coin(a.x - ux, a.y - uy, n, IVORY, 1); coin(b.x + ux, b.y + uy, m, c, 1);
  }
  function coin(x, y, text, c, a) {
    const r = narrow ? 8.5 : 12; g.globalAlpha = a; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#131c24'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = rgba(c, 1); g.stroke();
    g.fillStyle = '#fff6e2'; g.font = '600 ' + (narrow ? 10.5 : 13.5) + 'px Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + .7); g.globalAlpha = 1;
  }
  /** the options as arrows or outlined lands, the one in question bright, its armies */
  function board(s, time) {
    const d = s.d, o = shownOption(s), L = table.lands, wait = calm.matches || s.kind !== 'full' ? 40 : 1400, chosen = s.kind !== 'glance' && (calm.matches || time - s.at > wait);
    for (const f of flash) { const a = 1 - (time - f.at) / 1100; if (a > 0) { g.fillStyle = rgba(f.mine ? WARM : COOL, .75 * a); g.fill(L[f.t].fill); } }
    const instead = chosen && d.missed && d.options[d.best];           // what would have been better
    if (d.kind === 'place') {
      const l = L[o.d];
      for (const q of d.options) { g.strokeStyle = rgba(IVORY, .5); g.lineWidth = 1; g.stroke(L[q.d].edge); }
      g.fillStyle = rgba(IVORY, .34); g.fill(l.fill); g.strokeStyle = rgba(IVORY, 1); g.lineWidth = 1.8; g.stroke(l.edge);
      if (instead) { g.save(); g.setLineDash([4, 5]); g.strokeStyle = rgba(WARM, .95); g.lineWidth = 2; g.stroke(L[instead.d].edge); g.restore(); }
      if (chosen) { const w = clamp((time - s.at - wait) / 450); g.fillStyle = rgba(WARM, .5 * w); g.fill(l.fill); coin(l.x, l.y - (1 - ease(w)) * 34, '+' + de(d.n), WARM, w); }
      else coin(l.x, l.y, d.armies[o.d], IVORY, 1);
      return;
    }
    if (d.kind === 'move' || d.kind === 'march') {
      const a = L[o.a], b = L[d.options[d.kind === 'move' ? 0 : s.i].d], go = d.kind === 'march' || d.pick === 0;
      g.fillStyle = rgba(IVORY, .3); g.fill(b.fill); g.strokeStyle = rgba(IVORY, .95); g.lineWidth = 1.6; g.stroke((go ? b : a).edge);
      arrow(a, b, IVORY, go, !go, ease(clamp((time - s.at) / 420))); coins(a, b, d.armies[o.a], d.armies[d.options[d.kind === 'move' ? 0 : s.i].d], IVORY); return;
    }
    for (const q of d.options) { if (q === o || far(L[q.a], L[q.d])) continue; const [x, y] = arc(L[q.a], L[q.d]); g.strokeStyle = rgba(tone(q.y), .12 + .4 * clamp(Math.abs(q.y))); g.lineWidth = .8; g.beginPath(); g.moveTo(L[q.a].x, L[q.a].y); g.quadraticCurveTo(x, y, L[q.d].x, L[q.d].y); g.stroke(); }
    const a = L[o.a], b = L[o.d], no = chosen && d.pick < 0, go = chosen && !no, c = chosen ? (no ? COOL : WARM) : IVORY;
    for (const [l, q] of [[a, IVORY], [b, c]]) { g.fillStyle = rgba(q, .3); g.fill(l.fill); g.strokeStyle = rgba(q, .95); g.lineWidth = 1.6; g.stroke(l.edge); }
    if (instead) arrow(L[instead.a], L[instead.d], IVORY, false, true, ease(clamp((time - s.at - wait) / 500)));
    arrow(a, b, c, go, no, go ? 1 : .999 * ease(clamp((time - s.at) / (s.kind === 'full' ? 900 : 130))));
    coins(a, b, d.armies[o.a], d.armies[o.d], go ? WARM : IVORY);
  }

  // --- looking at one neuron ---
  function sendFocus(time) {
    for (const w of plan.wires) if (w.a === focus.n || w.b === focus.n) {
      const v = w.w * w.a.v, k = clamp(Math.abs(v) / w.big);
      if (k > .03) pulses.push({ p: w.p, c: tone(v), s: .35 + .85 * Math.sqrt(k), at: time + (w.b === focus.n ? 0 : 420), for: 760, focus: true });
    }
  }
  function look(n) {
    if ((focus && focus.n) === n || (!focus && !n)) return;
    focus = n ? { n, near: new Set(plan.wires.flatMap(w => (w.a === n ? [w.b] : w.b === n ? [w.a] : []))) } : null;
    beat = 0; pulses = pulses.filter(q => !q.focus); hint(); kick();
  }
  /** the three inputs an inner neuron hears most, through all layers below it */
  function listens(n) {
    const { layers, size } = brain[n.net]; let pull = new Float32Array(size[n.l]); pull[n.i] = 1;
    for (let l = n.l; l > 0; l--) { const w = layers[l - 1], k = size[l], next = new Float32Array(size[l - 1]); for (let i = 0; i < next.length; i++) for (let h = 0; h < k; h++) next[i] += Math.abs(w[i * k + h]) * pull[h]; pull = next; }
    return [...pull.keys()].sort((a, b) => pull[b] - pull[a]).slice(0, 3);
  }
  function hint() {
    tip.classList.toggle('on', !!focus); if (!focus) return;
    const n = focus.n, d = show && show.d; tip.textContent = '';
    let title, text = '';
    if (view === 'tree') { title = n.from >= 0 ? land(n.from) + ' → ' + land(n.land) : n.name + (n.n ? ' +' + de(n.n) : ''); text = $t`Wert: ${de(n.score, 2)}` + (n.best ? ' · ' + $t`für das Netz das Beste` : ''); }
    else {
    const o = d && place(d) === n.net ? shownOption(show) : null, see = SEES[n.net];
    if (n.kind === 'in') { title = see[n.i][0]; text = o ? see[n.i][1](o.x[n.i]) : ''; }
    else if (n.kind === 'hid') { title = $t`Achtet vor allem auf`; text = listens(n).map(i => see[i][0]).join(', '); }
    else { title = n.net === 'place' ? $t`Wohin mit den Truppen?` : $t`Angreifen oder aufhören?`; text = !o ? '' : n.net === 'place' ? $t`Das Land mit dem höchsten Wert gewinnt: ${de(o.y, 2)}` : o.y > 0 ? $t`Über null, also angreifen: ${de(o.y, 2)}` : $t`Nicht über null, also lassen: ${de(o.y, 2)}`; }
    }
    node('b', null, title, tip); if (text) node('span', null, text, tip);
    const w = tip.offsetWidth, h = tip.offsetHeight, r = n.r; tip.style.left = clamp(n.x - w / 2, 6, W - w - 6) + 'px'; tip.style.top = (n.y - h - r - 14 > 4 ? n.y - h - r - 14 : n.y + r + 14) + 'px';
  }
  function hit(e, slack) {
    if (!plan) return null;
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, d = Infinity;
    for (const n of plan.nodes) { const q = view === 'tree' ? Math.max(Math.abs(n.x - x) - n.w / 2, Math.abs(n.y - y) - n.h / 2) : Math.hypot(n.x - x, n.y - y) - n.r; if (q < slack && q < d) { d = q; best = n; } }
    return best;
  }
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const n = hit(e, view === 'tree' ? 2 : 8); cv.style.cursor = n ? 'pointer' : ''; look(n); } });
  cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') look(null); });
  cv.addEventListener('click', e => { if (e.pointerType === 'mouse') return; const n = hit(e, 14); look(focus && focus.n === n ? null : n); });
  cv.addEventListener('keydown', e => {
    if (!plan || !plan.nodes.length) return;
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === 'Escape') look(null); else if (step) { e.preventDefault(); const l = plan.nodes, i = focus ? l.indexOf(focus.n) : step > 0 ? -1 : 0; look(l[(i + step + l.length) % l.length]); }
  });
  cv.addEventListener('blur', () => look(null));

  // --- on, off ---
  const seen = new IntersectionObserver(([e]) => { shown = e.isIntersecting; last = 0; kick(); }, { rootMargin: '60px' });
  const size = new ResizeObserver(() => { if (Math.round(stage.clientWidth) !== W) layout(); });
  const back = () => { last = 0; kick(); };
  seen.observe(stage); size.observe(stage); document.addEventListener('visibilitychange', back);
  const api = {
    /** whom to stay with ('': the table, seat after seat) and in which room. Within the room on show nothing begins anew */
    select(next, room = '') {
      next = next ? (botOf(String(next).toLowerCase()) || BOTS[0]).id : ''; if (stopped || (run && next === bot && room === prefer)) return;
      const here = match && laid === match.start && (match.room ? match.room.id : '') === room && (!next || match.who.some((w, p) => w === next && match.alive[p]));
      bot = next; prefer = room; note.textContent = ''; look(null);
      if (here && run) { match.only = bot; if (bot !== him) { script.length = 0; if (show) show.until = now; } kick(); return; }
      const w = wake; wake = null; script = []; run++; w?.(); play(run);
    },
    stop() { if (stopped) return; run++; stopped = true; if (match) match.end(); cancelAnimationFrame(raf); seen.disconnect(); size.disconnect(); document.removeEventListener('visibilitychange', back); root.remove(); },
    /** for tests: what is on show */
    get state() { return { bot, him, view, asked, room: match && match.room && match.room.id, kind: show && show.d ? show.kind + ':' + show.d.kind : null, missed: !!(show && show.d && show.d.missed), left: script.length, nodes: plan && plan.nodes.length, wires: plan && plan.wires.length, spots: plan && plan.nodes.map(n => [n.x, n.y]), running: !!raf }; },
  };
  api.select(opt.bot || '', opt.room);
  return api;
}
