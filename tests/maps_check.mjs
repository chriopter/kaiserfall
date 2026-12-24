// The maps' test: every generated map loads through web/static/maps/index.js and satisfies the invariants the
// game, the core and the view rely on.
//
//   MAPS ──▶ loadMap(id) ──▶ grid, cells (inside the grid, in one territory each), borders (valid, connected, sea
//            crossings do not touch, land borders do), groups, start position (every territory held once), the core's
//            text (`rules`) equal to core/data/<id>.txt and to the picture data, features in world units
//
// Run: docker run --rm --cpus=1 --cpu-shares=128 --memory=512m --cgroup-parent=socom-heavy.slice --network none \
//        -v /home/bollwerk/game:/app:ro -w /app node:22-alpine node tests/maps_check.mjs [<folder of worlds>]
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { MAPS as LISTED, giveMap, loadMap, selectedId, mapUrl, mapInfo, lonLatPos, cellPos } from '../web/static/maps/index.js';
import { EDITION, MOVED, inEdition } from '../web/static/maps/edition.js';
import { WORLD } from '../web/static/worldmap.js';
import { KIND } from '../web/static/gfx/ground.js';

let failed = 0;
// with a folder: the worlds in it instead (tests/worlds_test.py writes them there), by the same rules
const FOLDER = process.argv[2], MAPS = FOLDER ? readdirSync(FOLDER).filter(f => f.endsWith('.json')).map(f => { const m = JSON.parse(readFileSync(FOLDER + '/' + f, 'utf8')); giveMap(m); return { ...mapInfo(m.id), id: m.id }; }) : LISTED;
const check = (ok, what) => { if (!ok) { failed++; console.log('  FAIL: ' + what); } };
const key = (c, r) => c + ',' + r;
const neighbours = (c, r) => (r & 1 ? [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]] : [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]]).map(([dc, dr]) => [c + dc, r + dr]);
const pairKey = ([a, b]) => (a < b ? a + '-' + b : b + '-' + a);

check(LISTED.length >= 5 && ['welt', 'weltkrieg', 'mittelmeer', 'mesopotamien', 'nordamerika'].every(id => mapInfo(id)), 'the five maps are listed');
check(selectedId('') === 'welt' && selectedId('?map=mittelmeer') === 'mittelmeer' && selectedId('?map=nirgendwo') === 'welt' && selectedId('?x=1&map=nordamerika') === 'nordamerika', 'selectedId');
check(mapUrl('mittelmeer', 'http://h/?room=7') === 'http://h/?room=7&map=mittelmeer' && mapUrl('welt', 'http://h/?map=x&room=7') === 'http://h/?room=7', 'mapUrl keeps the other parameters');
check(await loadMap('nirgendwo') === null, 'an unknown map loads as null');

for (const info of MAPS) {
  const m = await loadMap(info.id);
  const before = failed;
  if (!m) { check(false, info.id + ': does not load'); continue; }
  const hist = m.sides.length > 0, n = m.terr.length;
  check(m.id === info.id && Number.isInteger(m.cols) && Number.isInteger(m.rows) && m.cols > 10 && m.rows > 10, 'grid');
  check([m.lon0, m.latTop, m.lonStep, m.latStep].every(Number.isFinite) && m.lonStep > 0 && m.latStep > 0, 'lon/lat parameters');
  // cells
  const owner = new Map();
  let bad = 0, twice = 0;
  m.terr.forEach((t, i) => {
    check(t.cells.length >= 2 && t.cells.length % 2 === 0, `${t.name}: has cells`);
    if (info.id !== 'welt') check(t.cells.length / 2 >= 5, `${t.name}: at least 5 cells (${t.cells.length / 2})`);
    for (let k = 0; k < t.cells.length; k += 2) {
      const c = t.cells[k], r = t.cells[k + 1];
      if (!(Number.isInteger(c) && Number.isInteger(r) && c >= 0 && r >= 0 && c < m.cols && r < m.rows)) bad++;
      if (owner.has(key(c, r))) twice++;
      owner.set(key(c, r), i);
    }
    check(Array.isArray(t.seed) && owner.get(key(t.seed[0], t.seed[1])) === i, `${t.name}: its seed cell is its own`);
    check(Number.isInteger(t.cont) && t.cont >= 0 && t.cont < m.continents.length, `${t.name}: its group exists`);
  });
  check(bad === 0, `${bad} cells outside the grid`);
  check(twice === 0, `${twice} cells in two territories`);
  const most = n > 60 ? 3600 : 2200;                     // a great map has more lands, and needs more ground for them
  check(owner.size >= 1200 && owner.size <= most, `land cells ${owner.size} within 1200–${most}`);
  for (const name of ['inert', 'lakes']) {
    let clash = 0;
    for (let k = 0; k < m[name].length; k += 2) if (owner.has(key(m[name][k], m[name][k + 1]))) clash++;
    check(clash === 0, `${name}: ${clash} cells are also territory cells`);
  }
  // borders
  const touching = new Set();
  for (const [k, i] of owner) {
    const [c, r] = k.split(',').map(Number);
    for (const [nc, nr] of neighbours(c, r)) { const j = owner.get(key(nc, nr)); if (j !== undefined && j !== i) touching.add(pairKey([i, j])); }
  }
  const adj = new Set(m.adj.map(pairKey)), sea = new Set(m.sea.map(pairKey));
  check(adj.size === m.adj.length, 'no border twice');
  check(m.adj.every(([a, b]) => Number.isInteger(a) && Number.isInteger(b) && a !== b && a >= 0 && b >= 0 && a < n && b < n), 'borders name territories');
  check([...sea].every(p => adj.has(p) && !touching.has(p)), 'a sea crossing is a border between territories that do not touch');
  check([...adj].every(p => sea.has(p) || touching.has(p)), 'a land border touches');
  check([...m.blocked, ...m.closed].map(pairKey).every(p => !adj.has(p) && touching.has(p)), 'blocked and closed pairs touch and are no borders');
  const near = m.terr.map(() => []);
  for (const [a, b] of m.adj) { near[a].push(b); near[b].push(a); }
  const seen = new Set([0]), queue = [0];
  for (const a of queue) for (const b of near[a]) if (!seen.has(b)) { seen.add(b); queue.push(b); }
  check(seen.size === n, `connected (${seen.size} of ${n} reachable)`);
  check(near.every(x => x.length >= 1), 'every territory has a border');
  // groups
  check(m.bonus.length === m.continents.length && m.colors.length === m.continents.length && m.bonus.every(b => Number.isInteger(b) && b > 0), 'groups: a bonus and a colour each');
  check(m.continents.every((_, ci) => m.terr.some(t => t.cont === ci)), 'every group has territories');
  // start position
  if (hist) {
    check(m.sides.length >= 2 && m.sides.filter(s => s.human).length === 1 && m.sides[m.player]?.human === true, 'sides: one human, `player` names it');
    check(m.sides.every(s => s.name && /^#[0-9a-f]{6}$/.test(s.color || '')), 'every side has a name and a colour');
    const held = new Map(m.start.map(h => [h[0], h]));
    check(m.start.length === n && held.size === n && m.start.every(h => h[1] >= 0 && h[1] < m.sides.length && Number.isInteger(h[2]) && h[2] >= 1), 'every territory is held once, by a side, with armies');
    check(m.sides.every((s, i) => m.start.some(h => h[1] === i)), 'every side holds a territory');
  }
  // the core's text
  if (typeof m.rules === 'string') {
    const lines = (m.rules || '').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(' '));
    const of = (k) => lines.filter(l => l[0] === k);
    check(of('C').length === m.continents.length && of('T').length === n && of('A').length === m.adj.length && of('S').length === m.sides.length && of('H').length === m.start.length, 'rules: as many C, T, A, S, H lines as the picture data');
    check(of('T').every((l, i) => +l[1] === i && +l[2] === m.terr[i].cont && l.slice(3).join(' ') === m.terr[i].name), 'rules: territories in order, with group and name');
    check(of('A').every(l => adj.has(pairKey([+l[1], +l[2]]))), 'rules: the same borders');
    check(of('S').every((l, i) => +l[1] === i && l.slice(2).join(' ') === m.sides[i].name), 'rules: the sides in order');
    const file = new URL('../core/data/' + info.id + '.txt', import.meta.url);
    if (!FOLDER) check(existsSync(file) && readFileSync(file, 'utf8') === m.rules, 'core/data/' + info.id + '.txt is the same text');
    check(n <= 200, 'at most 200 territories (the core)');
  } else if (info.id === 'welt') {
    check(m.terr.length === WORLD.terr.length && m.terr.every((t, i) => t.name === WORLD.terr[i].name && t.cont === WORLD.terr[i].cont && t.cells.join() === WORLD.terr[i].cells.join()), 'welt: the cells of worldmap.js');
    check(m.adj.length === WORLD.adj.length && WORLD.adj.every(p => adj.has(pairKey(p))), 'welt: the borders of worldmap.js');
  }
  // a fictional map's theme: a ground for every territory, and what stands there lies on the map
  if (m.theme) {
    check(m.theme.ground?.length === n && m.theme.ground.every(k => k in KIND), 'theme: every territory has a ground the view knows');
    check((m.features.scenery || []).every(o => (o.points || [[o.x, o.z]]).every(([x, z]) => x >= 0 && z >= 0 && x <= Math.sqrt(3) * m.cols && z <= 1.5 * m.rows)), 'scenery: on the map');
    check(m.relief || existsSync(new URL('../web/static/maps/ground/' + info.id + '-nah.webp', import.meta.url)), 'its drawn land is there (a world drawn by chance brings its own)');
    check(near.every(x => x.length >= 2), 'every territory has two neighbours');
  }
  // features: world units
  const W = Math.sqrt(3) * (m.cols + 1), H = 1.5 * (m.rows + 1), inside = ([x, z]) => Number.isFinite(x) && Number.isFinite(z) && x >= -3 && z >= -3 && x <= W + 3 && z <= H + 3;
  const f = m.features;
  check(['rivers', 'mountains', 'cities', 'marks'].every(k => Array.isArray(f[k])), 'features: rivers, mountains, cities, marks');
  check([...f.rivers, ...f.mountains].every(l => l.points.length >= 2 && l.points.every(inside)), 'rivers and mountains: points in world units on the map');
  check(f.cities.every(c => c.name && inside([c.x, c.z])), 'cities: in world units on the map');
  for (const c of f.cities.slice(0, 3)) { const p = lonLatPos(m, c.lon, c.lat); check(Math.abs(p.x - c.x) < 0.02 && Math.abs(p.z - c.z) < 0.02, 'lonLatPos agrees with the generator: ' + c.name); }
  if (f.cities.length) { const c = f.cities.find(x => x.terr !== null) || f.cities[0], t = m.terr[c.terr]; if (t) { const p = cellPos(t.seed[0], t.seed[1]); check(Math.hypot(p.x - c.x, p.z - c.z) < 60, 'a city lies near its territory'); } }
  const sizes = m.terr.map(t => t.cells.length / 2), deg = near.map(x => x.length);
  console.log(`${failed === before ? 'ok  ' : 'FAIL'} ${info.id}: ${m.cols} x ${m.rows}, ${owner.size} land cells, ${n} territories (cells ${Math.min(...sizes)}–${Math.max(...sizes)}), `
    + `${m.adj.length} borders (${m.adj.length - m.sea.length} land, ${m.sea.length} sea; degree ${Math.min(...deg)}–${Math.max(...deg)}), ${m.continents.length} groups, ${m.sides.length} sides`);
}
// the editions: each one's borders, bonuses and start are the same in the picture and in the core's text, and the server has the same list
for (const info of MAPS) {
  const first = await loadMap(info.id), was = JSON.stringify(first);
  check(inEdition(first, 1) === first, info.id + ': the first edition is the file');
  if (typeof first.rules !== 'string') { check(!MOVED.some(m => m[1] === info.id), info.id + ': without a text it cannot change'); continue; }
  for (let e = 2; e <= EDITION; e++) {
    const m = inEdition(first, e), of = k => m.rules.split('\n').filter(l => l.startsWith(k + ' ')), n = m.terr.length, same = (a, b) => a.sort().join() === b.sort().join(), what = `${info.id}, edition ${e}: `;
    const moved = MOVED.filter(x => x[1] === info.id && x[0] <= e);      // a line may change more than once: the last change counts
    for (const [since, , old, now] of moved) if (!moved.some(x => x[0] > since && x[2] === now)) check((!now || m.rules.includes(`\n${now}\n`)) && (!old || !m.rules.includes(`\n${old}\n`)), what + (old || '+') + ' -> ' + (now || '-'));
    check(same(of('A'), m.adj.map(p => 'A ' + p.join(' '))) && new Set(of('A')).size === m.adj.length && m.adj.every(([a, b]) => a < b && b < n), what + 'the same borders');
    check(same(of('C'), m.continents.map((c, i) => `C ${i} ${m.bonus[i]} ${c}`)) && same(of('H'), m.start.map(h => 'H ' + h.join(' '))), what + 'the same bonuses and start');
    check(same(of('T'), m.terr.map((t, i) => `T ${i} ${t.cont} ${t.name}`)) && m.colors.length === m.continents.length && m.continents.every((_, c) => m.terr.some(t => t.cont === c)), what + 'the same groups, each with a colour and a land');
    check(m.rules.split('\n').map(l => 'CTASH'.indexOf(l[0])).filter(k => k >= 0).every((k, i, a) => !i || a[i - 1] <= k), what + 'the lines in the order the core reads them');
    const owner = new Map(m.terr.flatMap((t, i) => Array.from({ length: t.cells.length / 2 }, (_, k) => [key(t.cells[2 * k], t.cells[2 * k + 1]), i])));
    const touch = new Set([...owner].flatMap(([k, i]) => { const [c, r] = k.split(',').map(Number); return neighbours(c, r).map(([x, y]) => owner.get(key(x, y))).filter(j => j !== undefined && j !== i).map(j => pairKey([i, j])); }));
    const ways = new Set([...m.sea, ...(m.ways || [])].map(pairKey));
    check(m.adj.every(p => touch.has(pairKey(p)) || ways.has(pairKey(p))), what + 'a border touches, or is a way over the sea or over land');
    const seen = new Set([0]), open = [0]; while (open.length) { const t = open.pop(); for (const [a, b] of m.adj) for (const o of a === t ? [b] : b === t ? [a] : []) if (!seen.has(o)) { seen.add(o); open.push(o); } }
    check(seen.size === n, what + 'all connected');
  }
  check(JSON.stringify(first) === was, info.id + ': the first edition stays as it is');
}
const py = readFileSync(new URL('../server/referee.py', import.meta.url), 'utf8');
check(Number(/^EDITION = (\d+)/m.exec(py)?.[1]) === EDITION && JSON.stringify([.../^MOVED = \[([^]*?)^\]/m.exec(py)[1].matchAll(/^ +\((\d+), '([^']*)', '([^']*)', '([^']*)'\)/gm)].map(m => [+m[1], m[2], m[3], m[4]])) === JSON.stringify(MOVED.map(m => m.slice(0, 4))), 'server/referee.py has the same editions');
const real = /^const REAL = \[(.*?)\]/m.exec(readFileSync(new URL('../web/static/gfx/terrain.js', import.meta.url), 'utf8'))[1];
for (const d of readdirSync(new URL('../content/scenarios/', import.meta.url))) if (existsSync(new URL(`../content/scenarios/${d}/spec.json`, import.meta.url))) check(real.includes(`'${d}'`), d + ': its real ground is shown (REAL in gfx/terrain.js), or it lies alone in the sea');
if (failed) { console.log(failed + ' checks failed'); process.exit(1); }
console.log('all maps ok');
