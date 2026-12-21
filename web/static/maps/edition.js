// The maps' editions: a map may change, a game that has begun keeps the map it was begun on.
//
//   maps/<id>.js (the first edition, as its file has it) ──▶ inEdition(map, edition) ──▶ the map as that edition plays it
//
// A room's config says its edition (none noted: 1); a new game has the newest, EDITION. A change is one line of the core's
// map text, the old one and the new one (maps/README.md): '' ─▶ 'A a b' a way more, 'A a b' ─▶ '' one less, 'C …' a group's
// bonus and name, '' ─▶ 'C …' a group more (with its colour; it comes behind the last), 'T …' a territory goes to another
// group, 'H …' who holds a territory at the start. A way between two lands that do not touch goes over land unless it is
// marked 'sea'. The server has the same list (server/referee.py MOVED, tests/maps_check.mjs compares them).
export const EDITION = 4;
/** [since which edition, map, the old line, the new line, 'sea' or a new group's colour] */
export const MOVED = [
  [2, 'mittelmeer', 'A 3 25', 'A 4 25', 'sea'],      // the Balearic ships land at Saguntum, not at New Carthage
  [3, 'mesopotamien', 'A 1 9', ''],      // Assur held out in 615 BC: no march straight from Babylon
  [3, 'mesopotamien', 'A 7 9', ''],      // Suhu rose against Babylon in 613 BC
  [3, 'mesopotamien', '', 'A 3 9'],      // east of the Tigris to Arrapcha, Nabopolassar's victory of 616 BC
  [3, 'mesopotamien', 'C 2 4 Babylonien', 'C 2 8 Babylonien'],      // the alliance of 614 BC carries: dossier.md, "Fassung 3"
  [3, 'mesopotamien', 'H 9 0 5', 'H 9 0 7'],      // Babylon, Uruk, Der; Media and the east; Judah
  [3, 'mesopotamien', 'H 11 0 3', 'H 11 0 4'],
  [3, 'mesopotamien', 'H 13 0 2', 'H 13 0 3'],
  [3, 'mesopotamien', 'H 18 2 5', 'H 18 2 8'],
  [3, 'mesopotamien', 'H 19 2 3', 'H 19 2 4'],
  [3, 'mesopotamien', 'H 28 4 3', 'H 28 4 5'],
  // the one group with the most foes is cut in two along a line of its time: content/scenarios/<id>/spec.json "editions"
  [4, 'europa1939', 'C 3 6 Mitteleuropa', 'C 3 3 Westliches Mitteleuropa'],
  [4, 'europa1939', '', 'C 9 3 Östliches Mitteleuropa', '#6f86a8'],
  [4, 'europa1939', 'T 15 3 Brandenburg und Pommern', 'T 15 9 Brandenburg und Pommern'],
  [4, 'europa1939', 'T 17 3 Schlesien', 'T 17 9 Schlesien'],
  [4, 'europa1939', 'T 18 3 Ostpreußen', 'T 18 9 Ostpreußen'],
  [4, 'europa1939', 'T 20 3 Böhmen, Mähren und Slowakei', 'T 20 9 Böhmen, Mähren und Slowakei'],
  [4, 'europa1939', 'H 14 1 5', 'H 14 1 4'],      // Germany holds Eastern Central Europe at the start: 24 armies instead of 28, Poland 10 instead of 8
  [4, 'europa1939', 'H 15 1 5', 'H 15 1 3'],
  [4, 'europa1939', 'H 17 1 4', 'H 17 1 3'],
  [4, 'europa1939', 'H 23 3 4', 'H 23 3 5'],
  [4, 'europa1939', 'H 24 3 2', 'H 24 3 3'],
  [4, 'europa1939', 'A 1 13', ''],      // mines in the German Bight from 3 September 1939 (Roskill, The War at Sea I, ch. VI, pp. 97-98)
  [4, 'dreissig', 'C 6 5 Böhmen und Erblande', 'C 6 3 Österreichische Erblande'],
  [4, 'dreissig', '', 'C 9 2 Böhmische Krone', '#6f86a8'],
  [4, 'dreissig', 'T 34 6 Königreich Böhmen', 'T 34 9 Königreich Böhmen'],
  [4, 'dreissig', 'T 35 6 Markgrafschaft Mähren', 'T 35 9 Markgrafschaft Mähren'],
  [4, 'dreissig', 'T 36 6 Herzogtum Schlesien', 'T 36 9 Herzogtum Schlesien'],
  [4, 'dreissig', 'H 34 0 4', 'H 34 0 3'],      // the Emperor holds both new groups at the start: one army less in Bohemia and in Austria
  [4, 'dreissig', 'H 37 0 4', 'H 37 0 3'],
  [4, 'mongolen', 'C 6 4 Kiptschakische Steppe und Wolga', 'C 6 2 Kiptschakische Steppe und Wolga'],
  [4, 'mongolen', '', 'C 8 2 Kumanien und Alanien', '#8c9a3e'],
  [4, 'mongolen', 'T 42 6 Donsteppe und Alanien', 'T 42 8 Donsteppe und Alanien'],
  [4, 'mongolen', 'T 43 6 Pontische Steppe und Krim', 'T 43 8 Pontische Steppe und Krim'],
  [4, 'sezession', 'C 5 4 Tennessee, Arkansas und Indianerterritorium', 'C 5 2 Tennessee'],
  [4, 'sezession', '', 'C 8 2 Arkansas und Indianerterritorium', '#6f86a8'],
  [4, 'sezession', 'T 32 5 Arkansas', 'T 32 8 Arkansas'],
  [4, 'sezession', 'T 33 5 Land der Cherokee und Muscogee', 'T 33 8 Land der Cherokee und Muscogee'],
  [4, 'sezession', 'T 34 5 Land der Choctaw und Chickasaw', 'T 34 8 Land der Choctaw und Chickasaw'],
  [4, 'vietnam', 'C 4 4 Saigon und Südostvietnam', 'C 4 2 Saigon und Biên Hòa'],
  [4, 'vietnam', '', 'C 8 2 Kriegszonen C und D', '#8c9a3e'],
  [4, 'vietnam', 'T 19 4 Tây Ninh und Kriegszone C', 'T 19 8 Tây Ninh und Kriegszone C'],
  [4, 'vietnam', 'T 20 4 Kriegszone D und Phước Long', 'T 20 8 Kriegszone D und Phước Long'],
];

const numbers = line => line.split(' ').slice(1).map(Number);
const order = (p, q) => p[0] - q[0] || p[1] - q[1];

/** the core's text with one line changed; a new line goes behind the last one of its kind */
function retold(text, old, now) {
  if (old) return text.replace(`\n${old}\n`, now ? `\n${now}\n` : '\n');
  const at = text.indexOf('\n', text.lastIndexOf(`\n${now[0]} `) + 1);
  return text.slice(0, at + 1) + now + '\n' + text.slice(at + 1);
}

/** a map's data (as maps/<id>.js has it) as an edition plays it; `ways`: the new ones over land */
export function inEdition(map, edition = 1) {
  return MOVED.filter(m => m[1] === map.id && edition >= m[0]).reduce((d, [, , old, now, sea]) => {
    const out = { ...d, ...(typeof d.rules === 'string' ? { rules: retold(d.rules, old, now) } : {}) }, kind = (old || now)[0];
    if (kind === 'A') {
      const a = old && numbers(old), b = now && numbers(now), swap = (list = [], add) => [...list.filter(p => !a || p[0] !== a[0] || p[1] !== a[1]), ...(b && add ? [b] : [])].sort(order);
      Object.assign(out, { adj: swap(d.adj, true), sea: swap(d.sea, sea), ways: swap(d.ways, !sea) });
    } else if (kind === 'C') {
      const [c, n] = numbers(now), name = now.split(' ').slice(3).join(' '), was = d.continents[c];
      Object.assign(out, { bonus: Object.assign([...d.bonus], { [c]: n }), continents: Object.assign([...d.continents], { [c]: typeof was === 'object' ? { ...was, name } : name }),
        ...(old ? {} : { colors: [...d.colors, sea] }) });
    } else if (kind === 'T') { const [t, c] = numbers(now); out.terr = d.terr.map((x, i) => (i === t ? { ...x, cont: c } : x)); }
    else if (kind === 'H') { const h = numbers(now); out.start = d.start.map(x => (x[0] === h[0] ? h : x)); }
    return out;
  }, map);
}
