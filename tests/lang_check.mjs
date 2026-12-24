// lang_check.mjs -- every German text the pages show has an English and a Japanese one, and no entry is left over
//
//   the sources ($t`…`, $t('…'), data-t in the pages), the maps, the stories, the server's own words
//        ─▶ the keys ─▶ compared with web/static/lang/*.json {key: [English, Japanese, German?]}
//   missing: a key without both · orphan: an entry nobody asks for · broken: other {0} … than the key, a plural that
//   Japanese does not have, German letters left in a translation
//
//   node tests/lang_check.mjs             the report; exits 1 when anything is wrong
//   node tests/lang_check.mjs --missing   the missing keys as JSON, per file, to translate
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), STATIC = ROOT + 'web/static/';
const read = f => readFileSync(f, 'utf8');
const files = (dir, out = []) => {
  for (const e of readdirSync(STATIC + dir, { withFileTypes: true })) {
    const p = dir + e.name;
    if (e.isDirectory()) { if (!/^(vendor|assets|nets|core)\b/.test(p)) files(p + '/', out); } else if (/\.(js|html)$/.test(e.name)) out.push(p);
  }
  return out;
};
// the owner's own rooms and workshops: not translated
const GERMAN = /^(warroom\/|sfx\/(test|hoerprobe|probe|scenes|synth)|regeln\.js|style\.css)/;
const FILE = f => (/^(system|warroom)\//.test(f) ? 'admin' : f === 'regeln.html' ? 'rules' : 'ui');
const need = new Map();                                // key -> the dictionary it belongs to
const ask = (key, where) => { key = String(key).replace(/\s+/g, ' ').trim(); if (key && !(need.has(key) && need.get(key) !== 'admin' && need.get(key) !== 'rules')) need.set(key, where); };

// === the sources ===
/** the key of the template that begins at s[i] (after its backtick) */
function template(s, i) {
  let key = '', n = 0;
  for (; s[i] !== '`'; i++) {
    if (s[i] === '\\') { key += s[++i]; continue; }
    if (s[i] !== '$' || s[i + 1] !== '{') { key += s[i]; continue; }
    key += '{' + n++ + '}';
    let depth = 1; i += 2;
    for (; depth; i++) {
      if (s[i] === '`') { let d = 0; for (i++; s[i] !== '`' || d; i++) { if (s[i] === '\\') i++; else if (s[i] === '$' && s[i + 1] === '{') d++; else if (s[i] === '}' && d) d--; else if (s[i] === '`') { i = template(s, i + 1).end; } } }
      else if (s[i] === "'") { for (i++; s[i] !== "'"; i++) if (s[i] === '\\') i++; }
      else if (s[i] === '{') depth++; else if (s[i] === '}') depth--;
    }
    i--;
  }
  return { key, end: i };
}
for (const f of files('')) {
  if (GERMAN.test(f)) continue;
  const s = read(STATIC + f).replace(/^\s*\/\/.*$/gm, '');
  for (let i = s.indexOf('$t`'); i >= 0; i = s.indexOf('$t`', i + 3)) ask(template(s, i + 3).key, FILE(f));
  for (const m of s.matchAll(/(?:\$t|L\.t)\('((?:[^'\\]|\\.)*)'/g)) ask(m[1], FILE(f));
  if (!f.endsWith('.html')) continue;
  for (const m of s.matchAll(/<([a-z][a-z0-9]*)\b[^>]*\sdata-t(?=[\s>])[^>]*>(.*?)<\/\1>/gs)) ask(m[2], FILE(f));
  for (const m of s.matchAll(/<[a-z][^>]*\sdata-t-attr="([a-z,-]+)"[^>]*>/gs)) for (const a of m[1].split(',')) ask(new RegExp(`\\s${a}="([^"]*)"`).exec(m[0])[1], FILE(f));
}

// === what is looked up by name ===
for (const k of ['Spieler {0}', 'Platz {0}', 'Computer {0}', 'Gast', 'Unabhängige', 'Ehemaliger Spieler', 'Unbekanntes Gerät', 'Passkey', 'Gerät']) ask(k, 'ui');
for (const m of /const AI_NAMES = \[(.*?)\]/.exec(read(STATIC + 'game-core.js'))[1].matchAll(/'([^']+)'/g)) ask(m[1], 'ui');
const py = f => read(ROOT + 'server/plugins/' + f);
for (const f of ['accounts.py', 'friends.py']) {
  const s = py(f), number = n => /^\d+$/.test(n) ? n : new RegExp(`\\b${n}\\b[^=\\n]*= (?:\\d+, )?(\\d+)`).exec(s)?.[1];
  for (const m of s.matchAll(/(?:Bad\(\d+, |^(?:UNAVAILABLE|SOON|LOGIN_FAILED|REGISTER_FAILED|NOT_FRIENDS|NO_TABLE) = )'((?:[^'\\]|\\.)*)'(?: % (\w+))?/gm)) {
    const text = m[1].replace(/\\'/g, "'").replace('%d', () => (m[2] === 'NAME_MIN' ? '3' : number(m[2])));
    if (/^[A-ZÄÖÜ]/.test(text)) ask(text, 'ui');
  }
}
// System: the services' names and lines, numbers as {0} (system.js detail), and what makes a game unusual
const server = read(ROOT + 'server/server.py') + py('accounts.py');
for (const m of server.matchAll(/'name': '([^'(]+?)(?: \([^']*)?'/g)) if (/'state'/.test(server.slice(m.index, m.index + 120))) ask(m[1], 'admin');
for (const k of ['Python {0}, {1} Threads, {2} wartende Leser', 'SQLite {0}, Schema {1}, {2} % des Budgets belegt', 'letzte Anfrage über den Tunnel vor {0} s', 'seit dem Start keine Anfrage über den Tunnel gesehen',
  '{0} Räume laufen, {1} Ereignisse insgesamt', 'kein laufender Lauf', 'Lauf {0}: running', 'Lauf {0}: keine Meldung mehr', 'noch nicht gestartet', '{0} Schauspiele laufen, {1} Massenspiele heute',
  '{0} Partien der Computergegner', 'ausgeschaltet: Befehle werden nicht geprüft', '{0} Befehle geprüft, im Mittel {1} ms je Anfrage, {2} Züge von Vordenkern, im Mittel {3} ms', 'keine Meldung seit {0} s', '{0} Spiele/s, {1} Spiele heute', 'webauthn {0}, Seite {1}, {2} Konten']) ask(k, 'admin');
for (const m of /'criteria': \{([^}]*)\}/s.exec(server)[1].matchAll(/: '([^']*)'/g)) ask(m[1], 'admin');

// === the maps and the stories ===
const { LIST } = await import(STATIC + 'maps/list.js');
const { MOVED } = await import(STATIC + 'maps/edition.js');
for (const info of LIST) {
  ask(info.title, 'maps'); ask(info.war, 'maps'); ask(info.dates, 'maps');
  const { MAP } = await import(STATIC + 'maps/' + info.id + '.js');
  if (MAP.kana) continue;                              // a world drawn by chance: its names are everybody's, Japanese has them in its own letters (server/tongues2.py)
  for (const c of MOVED.filter(m => m[1] === info.id && m[3][0] === 'C').map(m => m[3].split(' ').slice(3).join(' ')).concat(MAP.continents)) ask(c.name ?? c, 'maps');      // every edition's
  for (const x of [...MAP.terr, ...(MAP.sides || []), ...(MAP.features?.cities || [])]) ask(x.name, 'maps');
}
const { MAP: lesson } = await import(STATIC + 'tutorial/map.js');                   // the tutorial's map stands in no list
for (const x of [lesson.title, 'name:Gegner', ...lesson.continents, ...[...lesson.terr, ...lesson.sides].map(t => t.name)]) ask(x, 'ui');
const { STORIES } = await import(STATIC + 'story/index.js');
const KEEP = new Set(['id', 'color', 'file', 'where', 'page', 'licence', 'basis', 'checked']);       // as lang/story.js
const sentences = [], photos = JSON.parse(read(STATIC + 'story/pictures.json'));
for (const id of Object.keys(STORIES)) {
  const tell = (v, key) => {
    if (typeof v === 'string') { if (!KEEP.has(key) && /[a-zäöüß]/i.test(v)) { const k = v.replace(/\s+/g, ' ').trim(); if (!need.has(k)) need.set(k, 'story-' + id); else if (/^story-/.test(need.get(k)) && need.get(k) !== 'story-' + id) need.set(k, 'maps'); } }
    else if (Array.isArray(v)) v.forEach(x => tell(x, key));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) tell(x, k);
  };
  for (const f of ['story', 'film']) { let raw = null; try { raw = JSON.parse(read(STATIC + 'story/' + id + '/' + f + '.json')); } catch (e) { if (e.code !== 'ENOENT') throw e; } if (raw) tell(raw, ''); if (raw?.scenes) sentences.push(...raw.scenes.flatMap(z => z.sentences)); }
  tell(Object.values(photos).filter(p => p.file.startsWith(id + '/')), '');
}

// the computer players: who each is, in his own folder with his words (content/bots/<id>/bot.js, served as bots/<id>/bot.js)
const { BOTS } = await import(STATIC + 'site/bots.js'), players = [];
for (const { id } of BOTS) { const { BOT } = await import(STATIC + 'bots/' + id + '/bot.js'); for (const k of [BOT.trait, BOT.title, BOT.about]) ask(k, 'bot-' + id); players.push([id, BOT.words]); }

// === the dictionaries ===
const have = new Map(), wrong = [];
for (const f of readdirSync(STATIC + 'lang').filter(f => f.endsWith('.json'))) {
  let raw; try { raw = JSON.parse(read(STATIC + 'lang/' + f)); } catch (e) { wrong.push(`broken ${f}: ${e.message}`); continue; }
  for (const [k, v] of Object.entries(raw)) { if (have.has(k)) wrong.push(`twice: ${k} (${have.get(k).f}, ${f})`); have.set(k, { f, v }); }
}
for (const [id, words] of players) for (const [k, v] of Object.entries(words)) { const f = `bots/${id}/bot.js`; if (have.has(k)) wrong.push(`twice: ${k} (${have.get(k).f}, ${f})`); have.set(k, { f, v }); }
const slots = t => [...new Set([...t.matchAll(/\{(\d)\}/g)].map(m => m[1]))].sort().join();
const missing = {};
for (const [k, where] of need) {
  const e = have.get(k);
  if (!e || !e.v[0] || !e.v[1]) { (missing[where] ||= []).push(k); continue; }
  // a page only ever loads its own words: a key of every page must not sit in the admin's or a story's file
  if (['ui', 'maps'].includes(where) && !['ui.json', 'maps.json'].includes(e.f)) wrong.push(`${k}: belongs to ${where}.json, is in ${e.f}`);
  for (const i of [0, 1]) {
    const t = e.v[i];
    if (t === '=') continue;
    if (slots(t) !== slots(k)) wrong.push(`other placeholders (${i ? 'ja' : 'en'}): ${k} -> ${t}`);
    if (i && /\{\d\|/.test(t)) wrong.push(`a plural in Japanese: ${t}`);
    if (!i && /[äöüß„]|\b(der|das|und|nicht|ein|eine|von|mit)\b/.test(t) && !/Hannibals Übergang|Königsberg|Württemberg|Allgäu|Würzburg|Rhön|Mühlhausen|Dürer|Matthäus|von Waldburg|Böcklin|Kököchin|Toghon Temür|Lützen|Nördlingen|Münster|von Wallenstein|Rolf Müller|Anton Führer|Klaus Bärwinkel|Temüjin|Hülegü|von Bethmann|von Hötzendorf/.test(t)) wrong.push(`German in the English: ${t}`);
  }
}
// the films are directed by their sentences, and a voice speaks each of them in one breath (story/voice.js)
const stops = (t, i) => (i === 2 ? t.match(/[。！？]/g) : (i ? t : t.replace(/([vn])\. Chr\./g, '$1 Chr').replace(/\d\. (?=(Januar|Februar|März|April|Mai|Ju[nl]i|August|September|Oktober|November|Dezember)\b)|\b[IVX]+\. /g, '')).match(/[.!?](?= |$)/g) || []).length;
for (const k of sentences) {
  const e = have.get(k.replace(/\s+/g, ' ').trim())?.v; if (!e?.[0] || !e[1]) continue;
  if (e[0].length > 180 || e[1].length > 100) wrong.push(`too long to speak: ${k} (${e[0].length}, ${e[1].length})`);
  if (stops(e[0], 1) !== stops(e[1], 2) || stops(k, 0) !== stops(e[0], 1)) wrong.push(`other sentences (${stops(k, 0)}, ${stops(e[0], 1)}, ${stops(e[1], 2)}): ${k}`);
}
const server_en = /^[a-z]/;                            // the server's English refusals, with a German text of their own
const orphans = [...have].filter(([k, e]) => !need.has(k) && !(server_en.test(k) && e.v[2])).map(([k, e]) => `${e.f}: ${k}`);
const n = Object.values(missing).flat().length;
if (process.argv.includes('--missing')) { console.log(JSON.stringify(missing, null, 1)); process.exit(0); }
for (const [f, keys] of Object.entries(missing)) console.log(`missing in ${f}.json (${keys.length}):\n  ` + keys.slice(0, 40).join('\n  '));
if (orphans.length) console.log(`orphans (${orphans.length}):\n  ` + orphans.join('\n  '));
if (wrong.length) console.log(`wrong (${wrong.length}):\n  ` + wrong.join('\n  '));
console.log(`${need.size} texts, ${have.size} entries: ${n} missing, ${orphans.length} orphans, ${wrong.length} wrong`);
process.exit(n || orphans.length || wrong.length ? 1 : 0);
