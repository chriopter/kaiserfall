// talk_check.mjs -- the soldiers' lines (web/static/gfx/words.js): every tongue has all of them, short ones; every power and every group of lands of
// every map, as a new game plays it (its newest edition: a group may have been cut in two), has a tongue; what is said to be recorded is there.      node tests/talk_check.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const ROOT = new URL('../web/static/', import.meta.url), { SAID, LINES, SIDES, LANDS, tongue, line } = await import(new URL('gfx/words.js', ROOT)), { LIST } = await import(new URL('maps/list.js', ROOT)), { EDITION, inEdition } = await import(new URL('maps/edition.js', ROOT));
let letters = 0; for (const [t, said] of Object.entries(SAID)) { assert.equal(said.length, LINES.length, t); for (const x of said) { assert(x && x.length <= 48 && x === x.trim(), `${t}: ${x}`); letters += x.length; } assert.equal(new Set(said).size, said.length, t + ' says something twice'); }
assert(letters <= 5000, letters + ' letters');
const OWN = new Set(['burg', 'kaiserstadt', 'erben', 'sternenzitadelle', 'haefen', 'moor', 'sturmfels', 'drachenwinter', 'piraten', 'unterwelt', 'weltraum', 'zufall']), used = new Set(['en', 'ja', 'de']);
for (const { id } of LIST) {
  const MAP = inEdition((await import(new URL(`maps/${id}.js`, ROOT))).MAP, EDITION), lands = LANDS[id], powers = (MAP.sides || []).filter(s => !s.neutral); if (OWN.has(id)) { assert(!lands && !SIDES[id], id); continue; }
  assert(lands, id + ' has no tongues'); assert(lands.length === 1 || lands.length === MAP.continents.length, `${id}: ${lands.length} tongues, ${MAP.continents.length} groups: ${MAP.continents.map(c => c.name)}`); assert.equal(SIDES[id]?.split(' ').length || 0, powers.length, id + ' powers');
  for (const t of [...lands.join(' ').split(' '), ...(SIDES[id]?.split(' ') || [])]) { assert(SAID[t], `${id}: ${t}`); used.add(t); }
}
assert.deepEqual(Object.keys(SAID).filter(t => !used.has(t)), [], 'nobody speaks it');
const s = { mapId: 'mittelmeer', mode: 'scenario', terr: [{ owner: 1, cont: 2 }, { owner: 9, cont: 4 }] }; assert.equal(tongue(s, 0), 'la'); assert.equal(tongue(s, 1), 'he'); assert.deepEqual(line('la', 'turn'), ['Nunc tu.', 'Du bist dran.']);
const index = JSON.parse(readFileSync(new URL('gfx/voice/index.json', ROOT), 'utf8')); let n = 0; for (const t in index) for (const l in index[t]) { assert(existsSync(new URL(`gfx/voice/${t}/${l}.mp3`, ROOT)), `${t}/${l}.mp3 is missing`); n++; }
console.log(`talk: ${Object.keys(SAID).length} tongues, ${letters} letters, ${n} of ${Object.keys(SAID).length * LINES.length} lines recorded: all well`);
