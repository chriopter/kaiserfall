// narrate.mjs -- has the films' narrator recorded (ElevenLabs), once. It finds out by itself what is missing: a new
// map's film, a new language, a scene whose words, voice or settings have changed. Everything else stays as it is and costs
// nothing. Run by tools/narrate.sh; tools/deploy_view.sh calls that for every film it brings in.
//
//   narrate.mjs <static dir> <out dir> [--check]      --check: only says what is missing (exit 1)
//   story/<id>/film.json, lang/story-<id>.json ─▶ the words of each scene (story/words.js) ─▶ the voice of the language
//   ─▶ story/<id>/voice/<lang>-<n>.mp3 and <lang>.json: every word's time (web/static/story/tape.js plays them)
//   --soldiers: instead the soldiers' lines (web/static/gfx/words.js) ─▶ gfx/voice/<tongue>/<line>.mp3 and index.json; only when asked for
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** who speaks; a language without an entry is spoken by the visitor's device */
const VOICES = {
  de: { id: 'elrPOnQZaau5IoISMrJe', name: 'Clemens Hartmann' },
  en: { id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George' },
  ja: { id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George' },      // ElevenLabs lists this voice as checked for Japanese, too
};
const MODEL = 'eleven_multilingual_v2', FORMAT = 'mp3_44100_64';
const SETTINGS = { stability: 0.5, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: 0.96 };

const [site, out] = process.argv.slice(2), check = process.argv.includes('--check');
const of = (rel) => (existsSync(path.join(out, rel)) ? path.join(out, rel) : path.join(site, rel));      // the new file before the live one
const json = (rel) => JSON.parse(readFileSync(of(rel), 'utf8'));
const { words, joined } = await import(pathToFileURL(of('story/words.js')).href);
const { LIST } = await import(pathToFileURL(of('maps/list.js')).href);

/** the film's sentences, scene by scene, in a language; null: not translated (yet) */
async function sentences(id, lang) {
  const film = json(`story/${id}/film.json`).scenes.map(z => z.sentences);
  if (lang === 'de') return film;
  if (!existsSync(of(`lang/story-${id}.json`))) return null;
  const book = json(`lang/story-${id}.json`), n = ['en', 'ja'].indexOf(lang);             // {German: [English, Japanese]}
  const said = film.map(z => z.map(x => book[x.replace(/\s+/g, ' ').trim()]?.[n]));
  return said.flat().every(Boolean) ? said : null;
}
async function record(voice, text, before, after, model = MODEL, settings = SETTINGS) {
  const key = readFileSync('/key', 'utf8').trim();
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice.id}/with-timestamps?output_format=${FORMAT}`, { method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: model, seed: 1914, voice_settings: settings, ...(before ? { previous_text: before } : {}), ...(after ? { next_text: after } : {}) }) });
    if (r.ok) return { ...(await r.json()), cost: Number(r.headers.get('character-cost')) || 0 };
    if ((r.status === 429 || r.status >= 500) && attempt < 4) { await new Promise(done => setTimeout(done, 3000 * (attempt + 1))); continue; }
    throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 300)}`);
  }
}

let missing = 0, cost = 0;
/** the men near the ground: three voices, rough and friendly, none of them the narrator's. [voice, how it is read (the model's own directions, not spoken), spelled for the ear] */
const MEN = { callum: { id: 'N2lVS1w4EtoT3dr4eOWO', name: 'Callum' }, harry: { id: 'SOYHLrjzK2X1ezoPC6cr', name: 'Harry' }, bill: { id: 'pqHfZKP75CvOlQylNhV4', name: 'Bill' } };
const CAST = { de: 'callum', alt: 'bill', en: 'harry', fr: 'callum', es: 'harry', it: 'bill', pl: 'harry', ru: 'bill', nl: 'callum', sv: 'harry', tr: 'bill', sr: 'callum', sq: 'harry', ar: 'bill', fa: 'callum', he: 'harry', hi: 'bill', zh: 'callum', ja: 'bill', ko: 'harry', mn: 'bill', vi: 'callum', la: 'harry', grc: 'bill' };
const TONE = { hello: 'friendly', ask1: 'curious', ask2: 'inviting', sit: 'cheerful', turn: 'calm', no: 'dry', ouch1: 'indignant', ouch2: 'grumbling' }, TALK = 'eleven_v3', TALKING = { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true };
async function soldiers() {
  const src = readFileSync(of('gfx/words.js'), 'utf8').replace(/^import .*$/gm, 'const $t = s => s[0], lang = "";'), { SAID, LINES } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
  const book = 'gfx/voice/index.json', index = existsSync(of(book)) ? json(book) : {};      // {tongue: {line: key}}: the page asks only for what is in it
  for (const [tongue, said] of Object.entries(SAID)) for (const [i, text] of said.entries()) {
    const line = LINES[i], voice = MEN[CAST[tongue]], file = `gfx/voice/${tongue}/${line}.mp3`, key = createHash('sha256').update(JSON.stringify([text, voice.id, TONE[line], TALK, TALKING])).digest('hex').slice(0, 10);
    if (index[tongue]?.[line] === key && existsSync(of(file))) continue; missing++;
    if (check) { console.log([tongue, line, voice.name, TONE[line], text].join('\t')); continue; }
    const got = await record(voice, `[${TONE[line]}] ${text}`, null, null, TALK, TALKING); cost += got.cost; mkdirSync(path.dirname(path.join(out, file)), { recursive: true }); writeFileSync(path.join(out, file), Buffer.from(got.audio_base64, 'base64'));
    (index[tongue] ||= {})[line] = key; writeFileSync(path.join(out, book), JSON.stringify(index) + '\n'); console.log(`recorded: ${tongue} ${line}`);
  }
  console.log(check ? (missing ? `soldiers: ${missing} lines to record (tools/narrate.sh --soldiers)` : 'soldiers: complete') : `soldiers: ${missing} lines recorded, ${cost} credits`); process.exit(check && missing ? 1 : 0);
}
if (process.argv.includes('--soldiers')) await soldiers();
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');                // --only=<id>,…: these films alone
const film3 = id => Promise.all(Object.entries(VOICES).map(([lang, voice]) => tell(id, lang, voice)));      // the three languages at once, no more: the service allows few at a time
async function tell(id, lang, voice) {
  if (!existsSync(of(`story/${id}/film.json`))) return;                                 // a map without a film (the fictional war)
  const film = await sentences(id, lang); if (!film) return;
  const book = `story/${id}/voice/${lang}.json`, old = existsSync(of(book)) ? json(book).scenes : [], scenes = [];
  const texts = film.map(z => z.map(x => joined(words(x, lang), lang)));
  const whole = texts.map(z => z.map(x => x.text).join(lang === 'ja' ? '' : ' '));
  let fresh = old.length !== film.length;
  for (let i = 0; i < film.length; i++) {
    const key = createHash('sha256').update(JSON.stringify([whole[i], voice.id, MODEL, FORMAT, SETTINGS])).digest('hex').slice(0, 10), file = `story/${id}/voice/${lang}-${i + 1}.mp3`;
    if (old[i]?.key === key && existsSync(of(file))) { scenes.push(old[i]); continue; }
    missing++; fresh = true;
    if (check) { console.log(`missing: ${id} ${lang}, scene ${i + 1}`); continue; }
    const got = await record(voice, whole[i], whole[i - 1], whole[i + 1]), a = got.alignment; cost += got.cost;
    if (a.characters.join('') !== whole[i]) throw new Error(`${file}: the recording's text is another one`);
    let at = 0;
    const times = texts[i].map(({ text, starts }) => {
      const t = starts.map(p => a.character_start_times_seconds[at + p]); t.push(a.character_end_times_seconds[at + text.length - 1]);
      at += text.length + (lang === 'ja' ? 0 : 1);
      return t.map(x => Math.round(x * 1000) / 1000);
    });
    mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
    writeFileSync(path.join(out, file), Buffer.from(got.audio_base64, 'base64'));
    scenes.push({ key, times });
    console.log(`recorded: ${id} ${lang}, scene ${i + 1} (${times.at(-1).at(-1).toFixed(0)} s)`);
    writeFileSync(path.join(out, book), JSON.stringify({ voice: voice.name, by: 'ElevenLabs', partial: true, scenes }));       // what is paid for is kept; the film speaks once all is there (tape.js)
  }
  if (fresh && !check) writeFileSync(path.join(out, book), JSON.stringify({ voice: voice.name, by: 'ElevenLabs', scenes }) + '\n');
}
for (const { id } of LIST) if (!only || only.includes(id)) await film3(id);
console.log(check ? (missing ? `narrator: ${missing} scenes to record (tools/narrate.sh)` : 'narrator: complete') : `narrator: ${missing} scenes recorded, ${cost} credits`);
process.exit(check && missing ? 1 : 0);
