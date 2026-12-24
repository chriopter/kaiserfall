// The maps' editions: a map may change, a game that has begun keeps the map it was begun on.
//
//   maps/<id>.js (the first edition, as its file has it) ──▶ inEdition(map, edition) ──▶ the map as that edition plays it
//
// A room's config says its edition (none noted: 1); a new game has the newest, EDITION. A change is one line of the core's
// map text, the old one and the new one (maps/README.md): '' ─▶ 'A a b' a way more, 'A a b' ─▶ '' one less, 'C …' a group's
// bonus and name, '' ─▶ 'C …' a group more (with its colour; it comes behind the last), 'T …' a territory goes to another
// group, 'H …' who holds a territory at the start. A way between two lands that do not touch goes over land unless it is
// marked 'sea'. The server has the same list (server/referee.py MOVED, tests/maps_check.mjs compares them).
export const EDITION = 7;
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
  [5, 'hammurabi', 'H 0 0 11', 'H 0 0 9'],      // with their alliances (the way a war begins) Babylon's side won every game: Elam came with the greater host
  [5, 'hammurabi', 'H 1 0 15', 'H 1 0 12'],
  [5, 'hammurabi', 'H 2 3 5', 'H 2 3 10'],
  [5, 'hammurabi', 'H 3 3 3', 'H 3 3 6'],
  [5, 'hammurabi', 'H 4 1 13', 'H 4 1 11'],
  [5, 'hammurabi', 'H 5 2 14', 'H 5 2 10'],
  [5, 'hammurabi', 'H 6 4 8', 'H 6 4 15'],
  [5, 'hammurabi', 'H 7 5 9', 'H 7 5 21'],
  [5, 'hammurabi', 'H 8 3 5', 'H 8 3 10'],
  [5, 'hammurabi', 'H 10 3 3', 'H 10 3 6'],
  [5, 'hammurabi', 'H 12 2 5', 'H 12 2 4'],
  [5, 'hammurabi', 'H 15 0 9', 'H 15 0 7'],
  [5, 'hammurabi', 'H 16 0 6', 'H 16 0 5'],
  [5, 'hammurabi', 'H 17 3 3', 'H 17 3 6'],
  [5, 'hammurabi', 'H 18 0 6', 'H 18 0 5'],
  [5, 'hammurabi', 'H 19 0 6', 'H 19 0 5'],
  [5, 'hammurabi', 'H 20 0 6', 'H 20 0 5'],
  [5, 'hammurabi', 'H 21 5 3', 'H 21 5 7'],
  [5, 'hammurabi', 'H 22 5 4', 'H 22 5 10'],
  [5, 'hammurabi', 'H 23 5 3', 'H 23 5 7'],
  [5, 'hammurabi', 'H 24 5 4', 'H 24 5 10'],
  [5, 'hammurabi', 'H 25 5 3', 'H 25 5 7'],
  [5, 'hammurabi', 'H 28 3 2', 'H 28 3 4'],
  [5, 'hammurabi', 'H 29 3 2', 'H 29 3 4'],
  [5, 'hammurabi', 'H 30 3 2', 'H 30 3 4'],
  [5, 'hammurabi', 'H 31 3 2', 'H 31 3 4'],
  [5, 'hammurabi', 'H 32 3 2', 'H 32 3 4'],
  [5, 'hammurabi', 'H 33 3 2', 'H 33 3 4'],
  [5, 'hammurabi', 'H 34 3 1', 'H 34 3 2'],
  [5, 'hammurabi', 'H 37 3 3', 'H 37 3 6'],
  [5, 'hammurabi', 'H 38 3 2', 'H 38 3 4'],
  [5, 'hammurabi', 'H 48 3 3', 'H 48 3 6'],
  [5, 'hammurabi', 'H 49 1 3', 'H 49 1 2'],
  [5, 'hammurabi', 'H 50 1 5', 'H 50 1 4'],
  [5, 'hammurabi', 'H 51 1 5', 'H 51 1 4'],
  [5, 'hammurabi', 'H 52 3 2', 'H 52 3 4'],
  [5, 'hammurabi', 'H 56 1 5', 'H 56 1 4'],
  [5, 'hammurabi', 'H 57 1 5', 'H 57 1 4'],
  [5, 'hammurabi', 'H 58 1 3', 'H 58 1 2'],
  [5, 'hammurabi', 'H 59 1 3', 'H 59 1 2'],
  [5, 'hammurabi', 'H 60 1 3', 'H 60 1 2'],
  [5, 'hammurabi', 'H 61 1 5', 'H 61 1 4'],
  [5, 'hammurabi', 'H 62 2 7', 'H 62 2 5'],
  [5, 'hammurabi', 'H 64 2 5', 'H 64 2 4'],
  [5, 'hammurabi', 'H 65 2 5', 'H 65 2 4'],
  [5, 'hammurabi', 'H 66 2 5', 'H 66 2 4'],
  [5, 'hammurabi', 'H 76 4 4', 'H 76 4 8'],
  [5, 'hammurabi', 'H 77 4 2', 'H 77 4 4'],
  [5, 'hammurabi', 'H 78 4 2', 'H 78 4 4'],
  [5, 'hammurabi', 'H 79 4 3', 'H 79 4 6'],
  [5, 'kreuzzug', 'H 0 5 2', 'H 0 5 4'],      // with their alliances the crusaders won four games of five
  [5, 'kreuzzug', 'H 2 1 2', 'H 2 1 3'],
  [5, 'kreuzzug', 'H 5 1 5', 'H 5 1 9'],
  [5, 'kreuzzug', 'H 6 1 2', 'H 6 1 3'],
  [5, 'kreuzzug', 'H 9 1 3', 'H 9 1 5'],
  [5, 'kreuzzug', 'H 10 3 8', 'H 10 3 9'],
  [5, 'kreuzzug', 'H 11 3 5', 'H 11 3 6'],
  [5, 'kreuzzug', 'H 12 3 12', 'H 12 3 14'],
  [5, 'kreuzzug', 'H 13 3 6', 'H 13 3 7'],
  [5, 'kreuzzug', 'H 14 1 2', 'H 14 1 3'],
  [5, 'kreuzzug', 'H 15 1 13', 'H 15 1 22'],
  [5, 'kreuzzug', 'H 18 1 2', 'H 18 1 3'],
  [5, 'kreuzzug', 'H 20 1 3', 'H 20 1 5'],
  [5, 'kreuzzug', 'H 21 1 2', 'H 21 1 3'],
  [5, 'kreuzzug', 'H 22 1 2', 'H 22 1 3'],
  [5, 'kreuzzug', 'H 23 1 3', 'H 23 1 5'],
  [5, 'kreuzzug', 'H 25 1 2', 'H 25 1 3'],
  [5, 'kreuzzug', 'H 26 1 2', 'H 26 1 3'],
  [5, 'kreuzzug', 'H 27 1 3', 'H 27 1 5'],
  [5, 'kreuzzug', 'H 28 1 2', 'H 28 1 3'],
  [5, 'kreuzzug', 'H 29 2 2', 'H 29 2 3'],
  [5, 'kreuzzug', 'H 30 2 2', 'H 30 2 3'],
  [5, 'kreuzzug', 'H 31 2 4', 'H 31 2 6'],
  [5, 'kreuzzug', 'H 33 2 5', 'H 33 2 7'],
  [5, 'kreuzzug', 'H 34 2 6', 'H 34 2 9'],
  [5, 'kreuzzug', 'H 35 2 5', 'H 35 2 7'],
  [5, 'kreuzzug', 'H 36 2 11', 'H 36 2 16'],
  [5, 'kreuzzug', 'H 37 2 4', 'H 37 2 6'],
  [5, 'kreuzzug', 'H 38 2 4', 'H 38 2 6'],
  [5, 'kreuzzug', 'H 39 2 5', 'H 39 2 7'],
  [5, 'kreuzzug', 'H 40 2 4', 'H 40 2 6'],
  [5, 'kreuzzug', 'H 41 2 2', 'H 41 2 3'],
  [5, 'kreuzzug', 'H 46 0 2', 'H 46 0 4'],
  [5, 'kreuzzug', 'H 50 0 3', 'H 50 0 6'],
  [5, 'kreuzzug', 'H 51 4 21', 'H 51 4 22'],
  [5, 'kreuzzug', 'H 52 0 1', 'H 52 0 2'],
  [5, 'kreuzzug', 'H 53 0 2', 'H 53 0 4'],
  [5, 'kreuzzug', 'H 54 4 13', 'H 54 4 14'],
  [5, 'kreuzzug', 'H 55 4 14', 'H 55 4 15'],
  [5, 'kreuzzug', 'H 56 0 1', 'H 56 0 2'],
  [5, 'kreuzzug', 'H 57 5 10', 'H 57 5 18'],
  [5, 'kreuzzug', 'H 58 5 12', 'H 58 5 21'],
  [5, 'kreuzzug', 'H 59 0 4', 'H 59 0 8'],
  [5, 'kreuzzug', 'H 60 0 1', 'H 60 0 2'],
  [5, 'kreuzzug', 'H 61 0 4', 'H 61 0 8'],
  [5, 'kreuzzug', 'H 62 0 3', 'H 62 0 6'],
  [5, 'kreuzzug', 'H 63 0 2', 'H 63 0 4'],
  [5, 'kreuzzug', 'H 64 0 1', 'H 64 0 2'],
  [5, 'kreuzzug', 'H 65 0 1', 'H 65 0 2'],
  [5, 'kreuzzug', 'H 66 0 1', 'H 66 0 2'],
  [5, 'kreuzzug', 'H 67 0 1', 'H 67 0 2'],
  [5, 'kreuzzug', 'H 68 0 4', 'H 68 0 8'],
  [6, 'maurya', 'C 6 2 Tosali', 'C 6 5 Tosali'],      // every free people of the south lives from what its cities and lands bring: with these it holds against Maurya and Seleucus
  [6, 'maurya', 'C 7 2 Dhanyakataka', 'C 7 4 Dhanyakataka'],
  [6, 'maurya', 'C 11 2 Baktra', 'C 11 1 Baktra'],
  [6, 'maurya', 'C 12 2 Alexandria in Arachosien', 'C 12 1 Alexandria in Arachosien'],
  [6, 'maurya', 'C 18 2 Kalinga und Waldländer', 'C 18 5 Kalinga und Waldländer'],
  [6, 'maurya', 'C 20 2 Andhra', 'C 20 4 Andhra'],
  [6, 'maurya', 'C 22 3 Ariana', 'C 22 2 Ariana'],
  [6, 'maurya', 'C 23 2 Baktrien und Sogdien', 'C 23 1 Baktrien und Sogdien'],
  [6, 'kreuzzug', 'H 10 3 9', 'H 10 3 8'],      // a tenth fewer crusaders: with their alliances they still won more than half of the games
  [6, 'kreuzzug', 'H 11 3 6', 'H 11 3 5'],
  [6, 'kreuzzug', 'H 12 3 14', 'H 12 3 13'],
  [6, 'kreuzzug', 'H 13 3 7', 'H 13 3 6'],
  [6, 'kreuzzug', 'H 51 4 22', 'H 51 4 20'],
  [6, 'kreuzzug', 'H 54 4 14', 'H 54 4 13'],
  [6, 'kreuzzug', 'H 55 4 15', 'H 55 4 14'],
  [6, 'kreuzzug', 'H 57 5 18', 'H 57 5 16'],
  [6, 'kreuzzug', 'H 58 5 21', 'H 58 5 19'],
  [7, 'sternenzitadelle', '', 'A 14 23'],      // the third bridge to the citadel, drawn but shut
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
