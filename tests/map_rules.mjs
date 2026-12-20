// map_rules.mjs -- the maps against a few rules of thumb: a hint, never a failure (it always ends with 0).
//
//   MAPS (newest edition), or worlds as .json/.jsonl ──▶ measure(): borders, groups, gates, ways ──▶ SPANS: green = usual, yellow = have a look, red = far out
//
// The spans are derived from well-rated maps of another game. A map need not keep them, its peculiarities are wanted; on a
// historical map history goes first. Green means usual, not good.
// A gate: a land of a group with a border to the outside. A foe: a land outside that borders on the group.
//
// Run: docker run --rm --cpus=1 --cpu-shares=64 --memory=350m --network none -v "$PWD":/app:ro -w /app node:22-alpine \
//        node tests/map_rules.mjs [-v] [<map id> | <world.json> | <worlds.jsonl> …]        (tools/deploy_view.sh asks it of a staged map)
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** the spans, here and nowhere else: [what, its measure, green from, to, red below, above, what it is about] */
export const SPANS = [
  ['Nachbarn', 'degree', 3, 5, 2.5, 5.6, 'Grenzen je Land im Mittel'],
  ['Engstellen', 'narrow', 0, .12, 0, .2, 'Anteil der Länder, ohne die die Karte zerfällt'],
  ['Zuschnitt', 'perGroup', 2.4, 9.5, 1.8, 14, 'Länder je Gruppe im Mittel'],
  ['Einstieg', 'entry', 0, 3, 0, 4, 'Torländer der am leichtesten haltbaren Gruppe'],
  ['Offenheit', 'open', 0, .56, 0, .8, 'Anteil der Gruppen mit mehr als OPEN Angreifern'],
  ['Bonus', 'odd', 0, .34, 0, .6, 'Anteil der Gruppen, deren Bonus weit neben dem Richtwert liegt'],
  ['Wege', 'path', .5, .9, .36, 1.15, 'mittlere Entfernung durch die Wurzel der Länderzahl'],
];
/** what a group's bonus is usually about (lands, gates, foes); from ODD[0] to ODD[1] times of it is usual */
export const worth = g => .4 + .28 * g.size + .42 * g.gates + .13 * g.foes;
const ODD = [.5, 1.6], OPEN = 7, LARGE = 90;                    // LARGE: the spans come from maps up to this many lands

export function measure(m) {
  const n = m.terr.length, near = m.terr.map(() => new Set()), share = (a, f) => (a.length ? a.filter(f).length / a.length : 0);
  for (const [a, b] of m.adj) { near[a].add(b); near[b].add(a); }
  /** how far everything lies from a land, with one land gone */
  const reach = (from, gone = -1) => { const d = new Map([[from, 0]]); for (const [a, k] of d) for (const b of near[a]) if (b !== gone && !d.has(b)) d.set(b, k + 1); return d; };
  const groups = m.bonus.map((bonus, c) => {
    const own = m.terr.flatMap((t, i) => (t.cont === c ? [i] : [])), out = i => [...near[i]].filter(j => m.terr[j].cont !== c);
    return { name: m.continents?.[c] ?? String(c), bonus, size: own.length, gates: own.filter(i => out(i).length).length, foes: new Set(own.flatMap(out)).size };
  }).filter(g => g.size && g.bonus > 0);
  let far = 0, pairs = 0; for (let i = 0; i < n; i++) for (const k of reach(i).values()) if (k) { far += k; pairs++; }
  const off = g => g.bonus < ODD[0] * worth(g) || g.bonus > ODD[1] * worth(g);
  return {
    lands: n, groups, degree: near.reduce((s, x) => s + x.size, 0) / n, narrow: share([...near.keys()], i => reach(i ? 0 : 1, i).size < n - 1), perGroup: n / groups.length,
    entry: Math.min(...groups.map(g => g.gates)), open: share(groups.filter(g => g.size > 2), g => g.foes > OPEN), odd: share(groups.filter(g => g.size > 1), off), path: far / pairs / Math.sqrt(n), off: groups.filter(g => g.size > 1 && off(g)),
  };
}
/** -> 0 green, 1 yellow, 2 red */
export const light = ([, key, from, to, low, high], v) => (v[key] < low || v[key] > high ? 2 : v[key] < from || v[key] > to ? 1 : 0);

async function main(args) {
  const loud = args.includes('-v'), names = args.filter(a => a !== '-v'), maps = [];
  const { MAPS, loadMap } = await import('../web/static/maps/index.js'), { EDITION, inEdition } = await import('../web/static/maps/edition.js');
  const ids = new Set(MAPS.map(m => m.id));
  for (const a of names.length ? names : [...ids]) {
    try {
      if (/\.jsonl?$/.test(a)) { const s = readFileSync(a, 'utf8').trim(); for (const l of a.endsWith('l') ? s.split('\n') : [s]) { const m = JSON.parse(l); maps.push([m.seed === undefined ? m.id : m.id + ' ' + m.seed, m]); } }
      else if (ids.has(a)) maps.push([a, inEdition(await loadMap(a), EDITION)]);
    } catch (e) { console.log(`${a}: nicht lesbar (${e.message})`); }
  }
  const show = x => (x < 1 ? x.toFixed(2) : x.toFixed(1)), sum = SPANS.map(() => [0, 0, 0]), worst = [0, 0, 0];
  console.log('Karte'.padEnd(22) + SPANS.map(r => r[0].padStart(12)).join(''));
  for (const [id, m] of maps) {
    const v = measure(m), l = SPANS.map(r => light(r, v)); l.forEach((x, i) => sum[i][x]++); worst[Math.max(...l)]++;
    if (maps.length < 60 || l.includes(2)) console.log(id.padEnd(22) + SPANS.map((r, i) => (show(v[r[1]]) + ' ' + ['grün', 'GELB', 'ROT '][l[i]]).padStart(12)).join('') + (v.lands > LARGE ? '  (größer als die Karten, aus denen die Spannen stammen)' : ''));
    if (loud) for (const g of v.groups) console.log(`    ${g.name}: ${g.size} Länder, ${g.gates} Torländer, ${g.foes} Angreifer, Bonus ${g.bonus} (üblich um ${worth(g).toFixed(1)})${v.off.includes(g) ? '  <- weit daneben' : ''}`);
  }
  console.log('grün/gelb/rot'.padEnd(22) + sum.map(s => s.join('/').padStart(12)).join(''));
  console.log(SPANS.map(r => `  ${r[0]}: ${r[6].replace('OPEN', OPEN)}, üblich ${r[2]} bis ${r[3]}`).join('\n'));
  console.log(`map_rules: ${maps.length} Karten, ${worst[0]} ganz grün, ${worst[1]} mit Gelb, ${worst[2]} mit Rot (nur ein Hinweis)`);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2)).catch(e => console.log('map_rules: ' + e.message));
