// The stories' test: the films' data against the maps, the pictures and the sources, the voice, and the page module's
// control flow on a small DOM (tests/dom_stub.mjs).
//
//   data ......... one map, one story; every place, side, territory, picture and sentence a film names exists; every
//                  picture has its proof of rights; every scene has its sources; the versions are up to date
//   logic.js ..... a story file made safe; every power of a briefing is a side of its map, in the seats' order
//   voice.js ..... only voices of the device; what fails is tried again, then ends in text
//   timeline.js .. the plan of the time bar: the recording's word times, else the reading speed; every second has its place
//   film.js ...... a sentence as words: what is shown and what is said have the same words
//   story.js ..... the film opens by itself once per room, in the first round, for a player; never after a reload, for a
//                  spectator, in a recording; whose turn it is; what the film's last picture is told; facts; the closing text
//
// Run: docker run --rm --network none --cpus=2 --memory=700m -v "$PWD":/app:ro -w /app node:22-alpine node tests/story_check.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { install } from './dom_stub.mjs';
import { MAPS, loadMap } from '../web/static/maps/index.js';
import * as L from '../web/static/story/logic.js';
import { STORIES } from '../web/static/story/index.js';

let failed = 0, n = 0, before = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('  FAIL: ' + what); } };
const done = (name) => { console.log((failed === before ? 'ok  ' : 'FAIL') + ' ' + name); before = failed; };
const DIR = new URL('../web/static/story/', import.meta.url), file = (p) => new URL(p, DIR), json = (p) => JSON.parse(readFileSync(file(p), 'utf8'));
const realTimeout = globalThis.setTimeout, sleep = (ms) => new Promise(r => realTimeout(r, ms));
const until = async (cond, ms = 3000) => { const t0 = Date.now(); while (!cond() && Date.now() - t0 < ms) await sleep(5); return cond(); };

// === data ===
const SCENARIOS = new URL('../content/scenarios/', import.meta.url), scenario = (p) => new URL(p, SCENARIOS);       // a scenario's folder: content/scenarios/README.md
const FILMS = MAPS.filter(m => existsSync(scenario(m.id + '/film/film.json'))), ids = FILMS.map(m => m.id).sort().join(), FICTION = MAPS.filter(m => !existsSync(scenario(m.id + '/spec.json'))).map(m => m.id);       // a fictional war's film says so (a journey has no sides either, but it was one)
check(Object.keys(STORIES).sort().join() === ids, 'one map, one story: index.js lists exactly the maps');
check(readdirSync(SCENARIOS, { withFileTypes: true }).filter(d => d.isDirectory() && existsSync(scenario(d.name + '/film/film.json'))).map(d => d.name).sort().join() === ids, 'one map, one story: the folders are exactly those maps');
check(FILMS.every(({ id }) => existsSync(file(id + '/film.json'))), 'every film is at its address (story/<id>/: tools/content.py)');
const lobby = readFileSync(new URL('../web/static/lobby/stories.js', import.meta.url), 'utf8');
check(FILMS.length === MAPS.length || MAPS.filter(m => !FILMS.includes(m)).every(m => lobby.includes(`\n  ${m.id}: { focus: `)), 'a map whose film is still to come shows itself on the main page');
for (const m of FILMS) check(new RegExp(`\\n  ${m.id}: \\{ picture: `).test(lobby), m.id + ': has its panel on the main page');
const pictures = json('pictures.json'), shown = new Set();
for (const [name, p] of Object.entries(pictures)) {
  check(existsSync(file(p.file)) && p.w > 600 && p.h > 400, name + ': the file exists, its size is written down');
  if (p.licence === 'own') { check(FICTION.includes(p.file.split('/')[0]) && p.by === 'Kaiserfall' && p.title && p.date && p.basis && existsSync(scenario(p.file.split('/')[0] + '/shots.json')), name + ': our own picture, for an invented war only'); continue; }
  check(p.title && p.by && p.date && p.where && p.basis && /^\d{4}-\d\d-\d\d$/.test(p.checked) && /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(p.page), name + ': title, creator, date, source, reason and day of the check');
  check(/^(PD|CC0|CC BY(-SA)? \d\.\d)$/.test(p.licence), name + ': an allowed licence (' + p.licence + ')');
  const died = [...p.by.matchAll(/–(\d{4})\)/g)].map(m => +m[1]);
  // nobody knows when the maker died, but the work is older than 1900 (its own year says so) and an archive has it: anonymous, or by someone who had grown up by then
  const old = /^Werk vor 1900, (Urheber unbekannt|Lebensdaten des Urhebers unbekannt|der Fotograf ist 18\d\d geboren)/.test(p.basis) && Math.max(...(p.date.match(/\d{4}/g) || [9999]).map(Number)) < 1900 && / \/ Wikimedia Commons$/.test(p.where);
  // taken in Australia before 1946 by nobody knows whom: free there since 1996 at the latest, and so in the United States as well
  const south = /^Australisches Foto vor 1946, Urheber unbekannt/.test(p.basis) && /^Unbekannt/.test(p.by) && Math.max(...(p.date.match(/\d{4}/g) || [9999]).map(Number)) < 1946;
  if (p.licence === 'PD' && !old && !south && !/^(Dienstwerk der US-Bundesregierung|Werk vor 1700)/.test(p.basis)) check(died.length && died.every(y => y < new Date().getFullYear() - 70), name + ': every creator has been dead for more than 70 years');
}
for (const { id } of FILMS) {
  const film = json(id + '/film.json'), dir = json(id + '/direction.json'), map = await loadMap(id), part = existsSync(file(id + '/quellen.md')) ? readFileSync(file(id + '/quellen.md'), 'utf8') : '';
  const world = dir.world && await loadMap(dir.world.map), keys = new Set(dir.lands ? [...Object.keys(dir.lands), ...Object.keys(dir.world?.lands || {})] : map.terr.map((_, i) => i)), sides = new Set(['neutral', 'gold', ...Object.keys(dir.sides || {}), ...map.sides.map(s => s.id)]);
  const within = (m, over) => ([x, y]) => x >= m.lon0 - over && x <= m.lon0 + (m.cols + 1) * m.lonStep + over && y >= m.latTop - m.rows * m.latStep - over && y <= m.latTop + over, inside = within(world || map, 2), used = new Set();
  check(film.title && film.subtitle && film.scenes.length >= (map.relief ? 3 : 6) && film.scenes.length <= 10 && film.scenes.length === dir.scenes.length, id + ': six to ten scenes (the film of every world drawn by chance: three or more), each with its direction');
  if (dir.lands && world) check(Object.values(dir.lands).flat().every(k => map.terr.some(t => t.key === k)) && new Set(Object.values(dir.lands).flat()).size === Object.values(dir.lands).flat().length, id + ': the holders name countries of the map, each one once');
  if (world) { const land = new Set(world.terr.flatMap(t => t.cells.reduce((l, c, i, all) => (i % 2 ? l : [...l, c + ',' + all[i + 1]]), []))), seen = new Set(); let twice = 0, off = 0; for (const flat of Object.values(dir.world.lands)) for (let i = 0; i < flat.length; i += 2) { const c = flat[i] + ',' + flat[i + 1]; if (seen.has(c)) twice++; if (!land.has(c)) off++; seen.add(c); } check(!twice && !off, `${id}: every hex of a holder is land and has one holder (${twice}, ${off})`); }
  check(dir.size > 0.2 && dir.size <= 1.2 && (dir.open || []).every(k => sides.has(k)), id + ': the size of the figures, the sides without forts');
  for (const [k, v] of Object.entries(dir.start)) check(keys.has(dir.lands ? k : +k) && sides.has(v), `${id}: start ${k} ${v}`);
  film.scenes.forEach((z, i) => {
    const d = dir.scenes[i], at = `${id}, scene ${i + 1}`, all = (list, f) => (list || []).forEach(c => { check(Number.isInteger(c[0]) && c[0] >= 0 && c[0] < z.sentences.length, `${at}: sentence ${c[0]} exists (${c[1]})`); f(c); });
    check(z.title && z.place && z.date && z.sentences.length >= 3 && z.sentences.every(x => x.length > 10 && x.length <= 180 && /[.!?]$/.test(x)), at + ': title, place, date, sentences of at most 180 characters');
    check(part.includes('**' + z.title.replace(/[?.]$/, '')), at + ': its sources are in ' + id + '/quellen.md');
    check(d.camera?.[0]?.[0] === 0, at + ': the camera has a place from the first sentence');
    all(d.camera, ([k, b]) => { check(b.length === 4 && b[0] < b[2] && b[1] < b[3] && inside([b[0], b[1]]) && inside([b[2], b[3]]), `${at}: camera ${k} stays on the map`); });
    if (world) d.camera.forEach(([k, b, , o]) => check(o?.board === 'world' || (within(map, 4)([b[0], b[1]]) && within(map, 4)([b[2], b[3]])), `${at}: camera ${k} stays on its board, or names the world's`));
    all(d.places, ([, kind, name, p]) => { used.add(name); check(['city', 'camp', 'dot', 'battle', 'siege'].includes(kind) && inside(p) && film.names[name], `${at}: place ${name}`); });
    all(d.names, ([, name, p]) => { used.add(name); check(inside(p) && film.names[name], `${at}: name ${name}`); });
    all(d.routes, ([, side, kind, p]) => check(sides.has(side) && ['army', 'sea', 'flight', 'trail'].includes(kind) && p.length > 1 && p.every(inside), `${at}: route of ${side}`));
    all(d.battles, ([, b]) => check([b.a, b.d].every(k => sides.has(k) && k !== 'gold') && inside(b.at) && inside(b.from) && b.force < 100 && Object.keys(b).every(k => ['at', 'from', 'a', 'd', 'force', 'garrison', 'win', 'sea', 'wait'].includes(k)), `${at}: battle of ${b.a} and ${b.d}`));
    all(d.light, ([, h]) => check(h >= 0 && h <= 1, at + ': the hour')); all(d.hush, () => {});
    all(d.fronts, ([, , a, b, p]) => check(sides.has(a) && sides.has(b) && p.length > 2 && p.every(inside), at + ': front'));
    all(d.areas, ([, side, list, from]) => check(sides.has(side) && list.every(k => keys.has(k)) && inside(from), `${at}: areas of ${side}`));
    all(d.pictures, ([k, name, ends, a, b, late = 0]) => { shown.add(name); check(pictures[name] && film.pictures[name] && (ends === null || ends > k) && late >= 0 && late < 0.8 && [a, b].every(q => q.length === 3 && q[2] >= 1), `${at}: picture ${name}`); });
  });
  check(/^Fiktives Szenario\b/.test(film.scenes[0].sentences[0]) === FICTION.includes(id), id + ': a film of a fictional war says so in its first words, no other does');
  shown.add(dir.cover); check(pictures[dir.cover]?.file.startsWith(id + '/') && lobby.includes(pictures[dir.cover].file.match(/(\w+)\.webp$/)[1]), id + ': the cover is the picture on the main page');
  check(Object.keys(film.names).every(k => used.has(k)), id + ': no name without a place');
  const hash = createHash('sha256'), own = readdirSync(file(id), { recursive: true }).filter(f => f.includes('.') && !f.startsWith('voice/')).sort();
  for (const f of own) hash.update(readFileSync(file(id + '/' + f)));
  check(hash.update(readFileSync(file('pictures.json'))).digest('hex').slice(0, 8) === STORIES[id], id + ': its version is up to date (python3 tools/build_story.py)');
}
for (const [, id, name] of lobby.matchAll(/\n  (\w+): \{ picture: '(\w+)'/g)) { const k = Object.keys(pictures).find(k => pictures[k].file === `${id}/img/${name}.webp`); check(k, `${id}: its picture on the main page has its proof of rights`); shown.add(k); }
check(Object.keys(pictures).every(k => shown.has(k)), 'no picture that nothing shows');
const files = new Set(Object.values(pictures).map(p => p.file));
for (const { id } of FILMS) for (const f of readdirSync(file(id + '/img'))) check(files.has(`${id}/img/${f}`), `${id}/img/${f}: has its proof of rights`);
const credits = readFileSync(file('CREDITS.md'), 'utf8');
check(Object.values(pictures).every(p => (p.licence === 'own' || credits.includes(p.page)) && credits.includes(p.file)), 'CREDITS.md names every picture');
done('films: data, rights, sources');

// === logic ===
check(L.normalise(null) === null && L.normalise({}) === null && L.normalise({ briefing: {}, facts: [' '] }) === null, 'no content normalises to null');
const tiny = L.normalise({ closing: 'Ende.', facts: ['F', '', 3] });
check(tiny && tiny.closing[0] === 'Ende.' && tiny.facts.length === 1 && tiny.briefing === null, 'a sparse story is made safe');
for (const info of FILMS.filter(m => m.sides)) {
  const s = L.normalise(json(info.id + '/story.json'));
  check(s.briefing.facts.length === 3 && s.briefing.facts.every(f => f.length <= 110) && s.briefing.situation.join(' ').length <= 330 && s.briefing.sides.every(x => x.line.length <= 50 && x.short.length <= 22), info.id + ': the briefing is short');
  { const map = await loadMap(info.id), powers = map.sides.filter(x => !x.neutral); check(s.briefing.sides.map(x => x.id).join() === powers.map(x => x.id).join() && powers.every(x => map.start.some(h => map.sides[h[1]].id === x.id)), info.id + ': the briefing’s powers are the map’s sides, in the order of the seats, and each holds land'); }
  check(s.closing.length && s.facts.length >= 8, info.id + ': closing and facts');
}
done('logic');

// === the narrator ===
// every film is recorded, scene by scene, and the recording says the film's words (else: tools/narrate.sh)
{
  const { execFileSync } = await import('node:child_process');
  let told = ''; try { told = execFileSync(process.execPath, ['--experimental-default-type=module', new URL('../tools/narrate.mjs', import.meta.url).pathname, new URL('../web/static', import.meta.url).pathname, new URL('../web/static', import.meta.url).pathname, '--check'], { encoding: 'utf8' }); } catch (e) { told = String(e.stdout || e.message); }
  check(/narrator: complete/.test(told), 'every scene has its narrator: ' + told.trim().split('\n').slice(-3).join(' │ '));
  done('narrator');
}

// === the voice ===
{
  install();
  const { pick, voices, Voice } = await import('../web/static/story/voice.js');
  const v = (name, lang, localService = true, more = {}) => ({ name, lang, localService, ...more });
check(pick([v('Google Deutsch', 'de-DE', false), v('Microsoft Katja Online (Natural)', 'de-DE', false)]) === null, 'a voice that sends the text away is never used');
  check(pick([v('Eddy (Deutsch)', 'de-DE'), v('Anna', 'de-DE'), v('Petra (Premium)', 'de-DE'), v('Google Deutsch', 'de-DE', false)]).name === 'Petra (Premium)', 'the natural voice of the device wins');
  check(pick([v('Grandma', 'de-DE', true, { default: true }), v('Anna', 'de_DE')]).name === 'Anna' && pick([v('eSpeak German', 'de'), v('Microsoft Hedda', 'de-DE')]).name === 'Microsoft Hedda', 'novelty and robot voices last');
  check(pick([v('Daniel', 'en-GB'), v('Anna', 'de-DE'), v('Kyoko', 'ja-JP')], 'ja').name === 'Kyoko' && pick([v('Daniel', 'en-GB')], 'de') === null && pick(undefined) === null, 'the page’s language, or none');
  check((await voices(10)).length === 0, 'no speech synthesis: no voices');
  const spoken = []; let late = null, how = 'fine';
  globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  globalThis.speechSynthesis = { list: [], getVoices() { return this.list; }, addEventListener: (_, f) => { late = f; }, removeEventListener() {}, cancel() { const u = this.now; this.now = null; this.speaking = false; u?.onerror?.({ error: 'interrupted' }); },
    speak(u) { this.now = u; this.speaking = true; spoken.push(u.text); realTimeout(() => { if (this.now !== u) return; if (how === 'blocked') { this.now = null; return u.onerror({ error: 'not-allowed' }); } u.onstart?.(); u.onboundary?.({ name: 'word', charIndex: 4 }); this.now = null; this.speaking = false; u.onend(); }, 4); } };
  realTimeout(() => { speechSynthesis.list = [v('Anna', 'de-DE')]; late(); }, 8);
  const voice = new Voice('de'); check(await voice.find() && voice.voice.name === 'Anna', 'voices that arrive late are waited for');
  const heard = []; const on = { word: (c) => heard.push('w' + c), end: () => heard.push('end'), fail: (w) => heard.push(w) };
  voice.say('Ein Satz.', on); await until(() => heard.includes('end')); check(heard.join() === 'w4,end' && voice.marks, 'a sentence: its word marks, its end');
  heard.length = 0; how = 'blocked'; voice.say('Noch einer.', on); await until(() => heard.length); check(heard.join() === 'blocked', 'no gesture yet: blocked, said once');
  heard.length = 0; how = 'fine'; voice.say('Eins.', on); voice.hush(); await sleep(20); check(heard.length === 0, 'hushed: nothing more is reported');
  done('voice');

  const { words } = await import('../web/static/story/words.js');
  const { Film } = await import('../web/static/story/film.js');
  for (const { id } of FILMS) {
    const film = json(id + '/film.json'), direction = json(id + '/direction.json'), all = film.scenes.flatMap(z => z.sentences);
    for (const s of all) {
      const ws = words(s, 'de', direction.say);
      check(ws.map(w => w.text).join(' ') === s && ws.every((w, i) => w.spoken && !/ /.test(w.spoken) && (!i || w.at > ws[i - 1].at)) && ws.total > ws.at(-1).at, `${id}: the words of „${s.slice(0, 40)}…“`);
      check(!/v\. Chr|\u202f/.test(ws.map(w => w.spoken).join(' ')), `${id}: abbreviations and thin spaces are read out`);
    }
    for (const k of Object.keys(direction.say)) check(all.some(s => s.split(' ').some(w => w.replace(/[.,;:!?]+$/, '') === k)), `${id}: „${k}“ occurs as a word`);
  }
  for (const { id } of FILMS) {                                    // the other languages: the same words are shown and said, and one voice can say them
    const dict = JSON.parse(readFileSync(new URL(`../web/static/lang/story-${id}.json`, import.meta.url), 'utf8'));
    for (const s of json(id + '/film.json').scenes.flatMap(z => z.sentences)) ['en', 'ja'].forEach((lang, i) => {
      const t = dict[s.replace(/\s+/g, ' ')]?.[i], ws = t && words(t, lang), glue = lang === 'ja' ? '' : ' ';
      check(ws && ws.map(w => w.text).join(glue) === t && ws.map(w => w.spoken).join(glue) === t && ws.every((w, k) => !k || w.at > ws[k - 1].at), `${id}, ${lang}: the words of „${s.slice(0, 40)}…“`);
    });
  }
  done('film: words');

  const { timeline, locate, clock, REST, TURN } = await import('../web/static/story/timeline.js');
  for (const { id } of FILMS) for (const book of [...(existsSync(file(id + '/voice/de.json')) && !json(id + '/voice/de.json').partial ? [json(id + '/voice/de.json')] : []), null]) {      // (a film not recorded yet: === the narrator === says so)
    const film = json(id + '/film.json'), plan = timeline(film.scenes, 'de', json(id + '/direction.json').say, book), at = id + (book ? ', recorded' : ', read'), lines = plan.scenes.flatMap(z => z.lines);
    check(plan.scenes.length === film.scenes.length && plan.scenes[0].at === 0 && plan.scenes.every((z, i) => z.end === (plan.scenes[i + 1]?.at ?? plan.total)), at + ': the scenes follow each other without a hole');
    check(lines.every(l => l.len > 1 && l.len < 25 && l.words[0].sec === 0 && l.words.every((w, k) => w.sec < l.len && (!k || w.sec > l.words[k - 1].sec))), at + ': the words of every sentence in their order, within it');
    if (book) check(plan.scenes.every((z, i) => z.lines.every((l, s) => { const t = book.scenes[i].times[s]; return l.words.every((w, k) => Math.abs(w.sec - (t[k] - t[0])) < 1e-9) && l.len >= t.at(-1) - t[0]; })), at + ': the recording’s own times');
    let ok = true; for (let t = 0; t < plan.total - 0.01; t += 0.37) { const q = locate(plan, t), l = plan.scenes[q.i].lines[q.s], rest = q.s < plan.scenes[q.i].lines.length - 1 ? REST : TURN; if (Math.abs((q.gap ? l.at + l.len + rest - q.gap : l.at + q.pos) - t) > 1e-6) ok = false; } check(ok, at + ': every second is one place in the film, and back');
  }
  check(clock(83.9) === '1:23' && clock(0) === '0:00', 'the time as one reads it');
  done('timeline');
}

// === the page module ===
const STORY = { title: 'Hannibals Krieg', war: 'Zweiter Punischer Krieg', dates: '218 – 201 v. Chr.', closing: ['Bei Zama siegte Scipio.'], facts: ['Fakt A', 'Fakt B'],
  briefing: { headline: 'Hannibals Krieg', date: '218 v. Chr.', place: 'Mittelmeer', facts: ['Eins', 'Zwei'], situation: ['Die Lage.'],
              sides: [{ id: 'karthago', name: 'Karthago', human: true, color: '#7b2d8b', line: 'Handelsmacht.' }, { id: 'rom', name: 'Römische Republik', color: '#b3261e' }] } };
async function page({ storage = {}, game = 'mittelmeer', mode = 'scenario', room = null, me = 0, turnNo = 1, tape = null, players, more = {} } = {}) {
  const env = install({ storage, files: { 'mittelmeer/story.json': STORY } });
  env.toasts = []; env.films = [];
  const over = env.doc.body.appendChild(env.el('div', 'over')); over.hidden = true;
  const stone = over.appendChild(env.el('div')); stone.className = 'stone'; stone.appendChild(env.el('button', 'again'));
  if (game) globalThis.bollwerk = { toast: (t) => env.toasts.push(t), state: { mapId: game, mode, me, turnNo, tape, winner: null, myTurn: false, ...more, room: room ? { id: room } : { id: 'lokal', local: true }, players: players || [{ name: 'Karthago', human: true, kind: 'human' }, { name: 'Rom', kind: 'bot' }] } };
  const mod = await import('../web/static/story/story.js?case=' + (++n));
  env.api = mod.default; env.api.opener = (id, o) => { env.films.push({ id, ...o }); };
  if (game) { await env.api.ready; await sleep(5); }
  return env;
}
{
  const first = await page({ room: 'goldene-gans-913' }), kept = { 'bollwerk.story': first.store.get('bollwerk.story') };
  check(first.films.length === 1 && first.films[0].auto === true && first.films[0].id === 'mittelmeer', 'a fresh room: the film opens by itself, once, with "skip"');
  check(JSON.parse(kept['bollwerk.story']).rooms.includes('goldene-gans-913'), 'the room is remembered');
  first.api.action({ t: 'newgame', map: 'mittelmeer', resumed: true }); await sleep(20);
  check(first.films.length === 1, 'the same game told twice: one film');
  check((await page({ room: 'goldene-gans-913', storage: kept })).films.length === 0, 'a reload: no film');
  check((await page({ room: 'stiller-fuchs-211', storage: kept })).films.length === 1, 'the next room: its film');
  check((await page({ room: 'r1', turnNo: 3 })).films.length === 0, 'a game that has been going on: no film');
  check((await page({ room: 'r2', turnNo: 2 })).films.length === 1, 'the first round is still the beginning');
  check((await page({ room: 'r3', me: -1 })).films.length === 0, 'a spectator: no film by itself');
  check((await page({ room: 'r4', tape: { playing: true } })).films.length === 0, 'a recording: no film by itself');
  { const none = await page({ room: 'r5', game: 'welt', mode: 'random' }); check(none.films.length === 1 && none.films[0].id === 'welt' && !none.doc.body.classList.contains('no-film'), 'the fictional war has its film, too'); }
  check((await page({ room: 'r7', game: 'weltkrieg' })).films[0]?.id === 'weltkrieg', 'the First World War has its film');
  const local = await page(); check(local.films.length === 1, 'a new game without a room: the film');
  const tape = await page({ room: 'r6', me: -1, tape: {} }); check(tape.api.film() === true && tape.films.length === 1 && tape.films[0].auto === false, 'the sign opens it at any time, in a recording and for a spectator too');
  const none = await page({ game: null }); await sleep(20); check(none.films.length === 0 && none.api.film() === false, 'a game that names no map: nothing');
  check(local.films[0].small === true && local.api.film() && local.films.every(f => f.small), 'always small in the corner; a button makes it big');
  done('the film opens');
}
{
  const human = [{ name: 'Ida', human: true, kind: 'human' }, { name: 'Bo', kind: 'human' }], solo = [{ name: 'Ida', human: true, kind: 'human' }, { name: 'Juno', kind: 'bot' }];
  const env = await page({ room: 'w1', players: human, more: { myTurn: true } });
  check(/am Zug/.test(env.films[0].turn()), 'others wait: the film says whose turn it is');
  globalThis.bollwerk.state.myTurn = false; check(env.films[0].turn() === '', 'not my turn: nothing');
  check((await page({ room: 'w2', players: solo, more: { myTurn: true } })).api.waiting() === '', 'alone with the computer: nobody waits');
  done('whose turn it is');
}
{
  const dealt = (await page({ room: 'b4', mode: 'random', me: 1 })).films[0].seats(); check(dealt.players.length === 2 && dealt.players[1].you && !dealt.players[0].you && dealt.players[0].short === 'Karthago', 'dealt lands: who plays, instead of a picture of history');
  const env = await page({ room: 'b1' }), lage = env.films[0].seats();
  check(env.api.available() && lage.you === 0 && !lage.players, 'the film’s last picture: the historical line-up, whose side one leads');
  env.api.action({ t: 'turn', turnNo: 1 }); env.api.action({ t: 'turn', turnNo: 1 }); check(env.toasts.length === 0, 'the first round: no fact');
  env.api.action({ t: 'turn', turnNo: 3 }); env.api.action({ t: 'turn', turnNo: 3 }); env.api.action({ t: 'turn', turnNo: 4, p: 1 });
  check(env.toasts.length === 1 && env.toasts[0].kind === 'fact' && /Wusstest du\? Fakt A/.test(env.toasts[0].text), 'a fact per round, at the own turn');
  env.api.setFacts(false); env.api.action({ t: 'turn', turnNo: 5 }); check(env.toasts.length === 1 && env.api.facts() === false, 'switched off at once');
  env.api.action({ t: 'over', winner: 0 }); env.api.action({ t: 'over', winner: 0 });
  const box = env.doc.getElementById('story-closing');
  check(box && /Bei Zama siegte Scipio\./.test(box.textContent) && env.doc.querySelectorAll('#story-closing').length === 1 && box.parentNode.children.indexOf(box) < box.parentNode.children.indexOf(env.doc.getElementById('again')), 'the end: the closing text, once, above the button');
  const world = await page({ game: 'welt', room: 'b2', mode: 'random' }); world.api.action({ t: 'turn', turnNo: 1 }); world.api.action({ t: 'turn', turnNo: 4 }); world.api.action({ t: 'over' });
  check(world.toasts.length === 0 && !world.doc.getElementById('story-closing'), 'the world stays the dealt game: no facts, no closing');
  done('the last picture, facts, closing');
}

if (failed) { console.log(failed + ' checks failed'); process.exit(1); }
console.log('story ok');
process.exit(0);
