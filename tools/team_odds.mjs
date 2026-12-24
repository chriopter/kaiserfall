// team_odds.mjs -- how often each alliance of a historical map wins (a fictional one: each seat of a dealt game), computers among themselves: the rules of a new table (continents
// +3 % a round, card sets 4 6 8 10 …, rounds counted), the nets Pip to Atlas in turn on every seat. Comparing nets: 5 % of one core
//   docker run --rm --cpus=0.05 --cpuset-cpus=$(($(nproc)-1)) --cpu-shares=64 --memory=512m --network none -v "$PWD":/app:ro -w /app node:22-alpine node tools/team_odds.mjs [games] [map …]
import { createEngine } from '../web/static/engine.js';
import { SLOTS } from '../web/static/site/bots.js';
import { EDITION, inEdition } from '../web/static/maps/edition.js';

/** a map without sides: six equal computer players on dealt lands. Is a seat favoured, and is a bad deal hopeless? The deals are
 *  ranked by how many borders between two of its own lands a seat has at the start */
function dealt(id, MAP, E) {
  const wins = Array(6).fill(0), ranked = Array(6).fill(0);
  let turns = 0, long = 0;
  for (let g = 0; g < games; g++) {
    let r = E.handle({ op: 'new', seed: 7000 + g, seats: Array(6).fill(0), scenario: false, growth: 3, cards: 1, relief: 1, rounds: 1, view: -1 }), n = 0;
    const of = r.st.t.filter((_, i) => i % 4 === 1), held = wins.map((_, p) => MAP.adj.filter(([a, b]) => of[a] === p && of[b] === p).length);
    while (r.st.hd[2] < 0 && n++ < 1500) r = E.handle({ op: 'do', list: [{ k: 'bot' }] });
    const won = r.st.hd[2]; if (won < 0) { long++; continue; }
    turns += n; wins[won]++; ranked[held.filter((h, p) => h > held[won] || (h === held[won] && p < won)).length]++;
  }
  const share = list => list.map(x => (100 * x / (games - long)).toFixed(0)).join(' ');
  console.log(`${id}: ${games} dealt games of six, ${Math.round(turns / (games - long))} turns in the mean, ${long} without an end | wins % by seat: ${share(wins)} | by deal, best to worst: ${share(ranked)}`);
}

// FREE=1: everybody for himself, though the map has alliances
const FREE = !!process.env.FREE, games = Number(process.argv[2]) || 500, maps = process.argv.slice(3), nets = ['pip', 'juno', 'rook-2', 'nova', 'atlas-2'].map(n => SLOTS.indexOf(n) + 1);
for (const id of maps.length ? maps : ['weltkrieg', 'mittelmeer', 'mesopotamien', 'nordamerika']) {
  const MAP = inEdition((await import(`../web/static/maps/${id}.js`)).MAP, EDITION), sides = MAP.sides, E = createEngine();
  await E.boot({ rules: MAP.rules, nets: SLOTS });
  if (!sides.length) { dealt(id, MAP, E); continue; }
  const first = {}, teams = sides.map((s, i) => (s.neutral ? i : FREE || !s.ally ? i : first[s.ally] ??= i)), won = {}, by = sides.map(() => 0);
  let turns = 0, long = 0;
  for (let g = 0; g < games; g++) {
    const seats = sides.map((s, i) => (s.neutral ? -2 : nets[(i + g) % nets.length]));
    let r = E.handle({ op: 'new', seed: 7000 + g, seats, teams, scenario: true, growth: 3, cards: 1, relief: 1, rounds: 1, lot: 1, view: -1 }), n = 0;
    while (r.st.hd[2] < 0 && n++ < 1500) r = E.handle({ op: 'do', list: [{ k: 'bot' }] });
    if (r.st.hd[2] < 0) { long++; continue; }
    turns += n; won[sides[r.st.hd[2]].ally] = (won[sides[r.st.hd[2]].ally] || 0) + 1; by[r.st.hd[2]]++;
  }
  const names = a => sides.filter(s => s.ally === +a).map(s => s.name).join(', ');
  console.log(`${id}: ${games} games, ${Math.round(turns / (games - long))} turns in the mean, ${long} without an end | ` + Object.keys(first).map(a => `${names(a)}: ${(100 * (won[a] || 0) / games).toFixed(1)} %`).join(' | ') + ' | wins by power: ' + sides.map((s, i) => (s.neutral ? '' : `${s.name} ${(100 * by[i] / games).toFixed(0)}`)).filter(Boolean).join(', '));
}
