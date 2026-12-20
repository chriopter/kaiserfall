// The orchestra and the ambience, played in advance: what the browser used to compute all the time becomes files.
//
//   node music.mjs <src> <site> [<stage>] --check            says what is broken or out of date (exit 1), and which pieces are not here (they
//                                                    play live); tests/music_check.mjs
//   node music.mjs <src> <site> <store> [--only=<piece>,…] [--hands=2]     renders what the store lacks, then lays every whole piece
//                                                    into the site     src: the sound's modules (sfx/*.js, offline.mjs)
//
//   every section of every piece (works.js; a map without one of its own plays welt's) ─▶ the calm, and what the tension adds to it (-f)
//     its notes, the orchestra's code (music.js, bake.js) ─▶ a name (hash): only what changed is rendered again
//     music.js on an OfflineCtx (offline.mjs: no browser) ─▶ cut LEAD before the first beat, to the end of the echo ─▶ Opus
//   every bed of beds.js ─▶ a loop with a little more at both ends, so the encoder's edges are never heard
//   ─▶ <piece>/<hash>.webm, <hash>-f.webm, beds/<bed>-<hash>.webm, and their names in sfx/music/list.js
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, writeFileSync, mkdirSync, renameSync, readdirSync, rmSync } from 'node:fs';

const RATE = { calm: 48, fight: 24, beds: 40 };                 // kbit/s; measured against the whole orchestra: the calm within 0.1 dB in every band up to 11 kHz, calm and fight together within 1.3
const [src, site, store] = process.argv.slice(2), flag = (n) => (process.argv.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1];
const sha = (...x) => createHash('sha256').update(x.join('\0')).digest('hex').slice(0, 10);
const code = (f) => readFileSync(`${src}/${f}`, 'utf8').replace(/\?v=\d+/g, '').replace(/^\s*\/\/.*$/gm, '');

// === what there should be ===
const { Score, WORKS } = await import(`${src}/score.js`), { BEDS, loopOf } = await import(`${src}/beds.js`), { FILES, LEAD, LEVEL } = await import(`${src}/tracks.js`), { Music } = await import(`${src}/music.js`), { OfflineCtx } = await import(`${src}/offline.mjs`);
const band = sha(code('music.js'), code('bake.js'), `${[LEAD, LEVEL, RATE.calm, RATE.fight]}`), air = sha(code('beds.js'), String(RATE.beds));
const full = { beds: Object.fromEntries(Object.entries(BEDS).map(([k, b]) => [k, sha(air, k, JSON.stringify(b))])) }, jobs = Object.entries(full.beds).map(([k, h]) => ({ piece: 'beds', bed: k, sec: BEDS[k].sec, file: FILES.bed(k, h) }));
for (const id of Object.keys(WORKS)) {
  const S = new Score(id, 1), W = S.work;
  full[id] = S.sections.map((s, i) => {
    const bars = Array.from({ length: s.bars }, (_, k) => { const b = S.bar(s.from + k); return [b.notes, b.beat]; }), h = sha(band, W.hall, W.gain, i, JSON.stringify(bars));
    for (const fight of id === 'menu' ? [false] : [false, true]) jobs.push({ piece: id, i, fight, sec: s.beat.slice(0, s.play).reduce((x, b) => x + b * s.T.len, 0), file: FILES.part(id, h, fight) });
    return h;
  });
}
const text = `// Written by tools/music.sh: the files of every piece, one name for each section, and of the ambience's beds. The music itself\n// is not in git: a piece that is not here plays live (tracks.js).\nexport const LIST = ${JSON.stringify(full, null, 1)};\n`;
const list = `${site}/sfx/music/list.js`, pieces = Object.keys(full), only = flag('only')?.split(','), at = (dir, f) => existsSync(`${dir}/${f}`), files = (p) => jobs.filter(j => j.piece === p).map(j => j.file), live = `${site}/sfx/music`;
if (process.argv.includes('--check')) {
  // how long a file says it is (WebM: the element Duration, in ms): the whole section has to be in it (but for the silent bars at its end)
  const dirs = [live, ...(store?.startsWith('/') ? [`${store}/sfx/music`] : [])], where = (f) => dirs.find(d => at(d, f)), whole = ({ file, sec }) => { const b = readFileSync(`${where(file)}/${file}`), i = b.subarray(0, 1000).indexOf(Buffer.from([0x44, 0x89, 0x88])); return b.readUInt32BE(0) === 0x1a45dfa3 && i > 0 && b.readDoubleBE(i + 3) >= sec * 1000; };
  const here = jobs.filter(j => where(j.file)), bad = here.filter(j => !whole(j)).map(j => j.file), late = pieces.filter(p => !files(p).every(where)), old = !at(src, 'music/list.js') || readFileSync(`${src}/music/list.js`, 'utf8') !== text;
  console.log(`music: ${here.length} of ${jobs.length} files here, ${bad.length} broken${bad.length ? ' (' + bad[0] + ')' : ''}${old ? ', list.js is old' : ''}${late.length ? `; tools/music.sh renders: ${late.join(', ')}` : ''}`);
  process.exit(bad.length || old || late.includes('beds') ? 1 : 0);
}

// === the rendering ===
const hand = Number(flag('hand') || 0), hands = Number(flag('hands') || 1);
if (!hand) writeFileSync(list, text);
if (hands > 1) await Promise.all(Array.from({ length: hands }, (_, i) => new Promise((res, rej) => spawn(process.execPath, [...process.argv.slice(1).filter(a => !a.startsWith('--hands')), '--hand=' + (i + 1), '--of=' + hands], { stdio: 'inherit' }).on('close', c => c ? rej(new Error('a hand fell: ' + c)) : res()))));
else for (const p of pieces.filter(p => !only || only.includes(p))) {
  const mine = jobs.filter(j => j.piece === p && !at(store, j.file)).filter((_, i) => !hand || i % flag('of') === hand - 1);
  mkdirSync(`${store}/${p}`, { recursive: true });
  for (const [i, j] of mine.entries()) {
    const t0 = Date.now(), { raw, peak } = render(j);
    await encode(raw, j.bed ? RATE.beds : j.fight ? RATE.fight : RATE.calm, `${store}/${j.file}`);
    console.log(`${j.file} ${(raw.length / 384000).toFixed(1)} s, peak ${peak.toFixed(2)}, ${((Date.now() - t0) / 1000).toFixed(1)} s of work, ${mine.length - i - 1} left`);
  }
  if (!hand) lay(p);
}
if (hand) process.exit(0);
pieces.forEach(lay);

/** a whole piece goes into the site, what it no longer needs goes (here and in the store) */
function lay(p) {
  const want = files(p), dir = `${live}/${p}`;
  if (!want.every(f => at(store, f))) return;
  mkdirSync(dir, { recursive: true });
  for (const f of want) if (!at(live, f)) { copyFileSync(`${store}/${f}`, `${live}/${f}.part`); renameSync(`${live}/${f}.part`, `${live}/${f}`); }
  for (const d of [dir, `${store}/${p}`]) for (const f of readdirSync(d)) if (!want.includes(`${p}/${f}`)) rmSync(`${d}/${f}`);
  console.log(`music: ${p} is in the site, ${want.length} files`);
}
function encode(raw, kbit, to) {
  return new Promise((res, rej) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', kbit + 'k', '-vbr', 'on', '-application', 'audio', '-f', 'webm', to + '.part'], { stdio: ['pipe', 'inherit', 'inherit'] });
    p.on('close', c => { if (c) return rej(new Error('ffmpeg ' + c)); renameSync(to + '.part', to); res(); });
    p.stdin.end(raw);
  });
}
/** -> {raw: stereo float samples, peak} */
function render(j) {
  const sr = 48000;
  let L, R;
  if (j.bed) [L, R] = loopOf(BEDS[j.bed], sr, OfflineCtx);
  else {
    const pre = 2, sec = new Score(j.piece, 1).sections[j.i], tension = j.fight ? 1 : 0, ctx = new OfflineCtx(Math.ceil((pre + sec.seconds + 6) * sr), sr), bus = ctx.createGain(); bus.gain.value = LEVEL; bus.connect(ctx.destination);
    const m = new Music({ ctx, bus: { music: { in: bus } } }, { seed: 1, map: j.piece, sync: true });
    m.start(0); m.tension = tension; m.applyMix(0.02, 0.001);
    if (j.fight) { m.applyMix = () => {}; const D = m.deck; for (const g of [D.dry.base, D.dry.calm, D.wet.base, D.wet.calm]) { g.gain.cancelScheduledValues(0); g.gain.value = 0; } }      // only what comes in with the tension
    m.schedule(sec.bars, () => tension, pre, sec.from);
    const { l, r } = ctx.render(), from = Math.round((pre - LEAD) * sr);
    let end = l.length; while (end > from + sr && Math.abs(l[end - 1]) < 1e-4 && Math.abs(r[end - 1]) < 1e-4) end--;
    [L, R] = [l, r].map(d => d.slice(from, end));
    for (let i = 0, n = sr * 0.05; i < n; i++) { L[L.length - 1 - i] *= i / n; R[R.length - 1 - i] *= i / n; }
  }
  const both = new Float32Array(L.length * 2); let peak = 0;
  for (let i = 0; i < L.length; i++) { both[2 * i] = L[i]; both[2 * i + 1] = R[i]; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  return { raw: Buffer.from(both.buffer), peak };
}
