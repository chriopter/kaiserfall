// The sounds rendered and measured without a browser and without loudspeakers (Node, offline.mjs): one WAV file per
// scene, written one at a time, and its numbers.
//
//   node render.mjs <out dir> [name filter …] [--synth=<file>]     (--synth: another recipe file, for old against new)
//     for every scene of scenes.js: build it on an OfflineCtx ─▶ render ─▶ <out>/<name>.wav ─▶ stats ─▶ <out>/stats.json
//   numbers: peak, RMS, integrated loudness (ITU BS.1770 K-weighting, gated; whole signal when shorter than 0.4 s),
//            the loudest 400 ms, where the energy is (below 80 Hz, 80-250, 250-2k, 2-5k, above 5k), centroid,
//            attack (ms from the start to half the peak), length, the level of the last 50 ms, clipped samples
//
// The measuring context is not a browser: its compressor has no look-ahead and its oscillators are band-limited by
// another method. Levels below the limiter and the spectra carry over; what the limiter does to the loudest peaks
// is confirmed in the browser run.
//
// Run: docker run --rm --cpus=1 --cpu-shares=128 --memory=512m --cgroup-parent=socom-heavy.slice --network none
//        -v /home/bollwerk/game:/app:ro -v <scratch>:/out -w /app node:22-alpine node web/static/sfx/render.mjs /out
// === stats === wav === main ===
import { writeFileSync, mkdirSync } from 'node:fs';
import { OfflineCtx, fft } from './offline.mjs';
import { Engine } from './engine.js?v=28';
import { Director } from './director.js?v=28';
import { Music } from './music.js?v=28';
import { Beds as Ambience } from './beds.js?v=28';
import { buildRenders, setup, SR, TARGETS } from './scenes.js?v=28';

// === stats ===
function biquad(x, b0, b1, b2, a1, a2) {
  const y = new Float64Array(x.length);
  let z0 = 0, z1 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + z0; z0 = b1 * v - a1 * o + z1; z1 = b2 * v - a2 * o; y[i] = o; }
  return y;
}
/** K-weighting (BS.1770): a high shelf of +4 dB above 1.7 kHz, a highpass at 38 Hz */
function kWeight(x, sr) {
  let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
  let K = Math.tan(Math.PI * f0 / sr), Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416), a0 = 1 + K / Q + K * K;
  const y = biquad(x, (Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
  f0 = 38.13547087602444; Q = 0.5003270373238773; K = Math.tan(Math.PI * f0 / sr); a0 = 1 + K / Q + K * K;
  return biquad(y, 1 / a0, -2 / a0, 1 / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
}
const lk = (ms) => ms > 1e-12 ? -0.691 + 10 * Math.log10(ms) : -120;
function loudness(l, r, sr) {
  const kl = kWeight(l, sr), kr = kWeight(r, sr), n = l.length, win = Math.round(0.4 * sr), hop = Math.round(0.1 * sr);
  const whole = () => { let e = 0; for (let i = 0; i < n; i++) e += kl[i] * kl[i] + kr[i] * kr[i]; return lk(e / n); };
  if (n < win) return { lufs: whole(), momentary: whole() };
  const blocks = [];
  for (let s = 0; s + win <= n; s += hop) { let e = 0; for (let i = s; i < s + win; i++) e += kl[i] * kl[i] + kr[i] * kr[i]; blocks.push(e / win); }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  let g = blocks.filter(b => lk(b) > -70);
  if (!g.length) return { lufs: -120, momentary: -120 };
  const rel = lk(mean(g)) - 10;
  g = g.filter(b => lk(b) > rel);
  return { lufs: lk(mean(g)), momentary: lk(Math.max(...blocks)) };
}
function stats(l, r, sr) {
  const n = l.length;
  let peak = 0, e = 0, clipped = 0, first = -1, last = 0;
  for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(l[i]), Math.abs(r[i])); if (a > peak) peak = a; e += l[i] * l[i] + r[i] * r[i]; if (a >= 0.999) clipped++; }
  const thr = Math.max(peak * 0.001, 1e-5);
  for (let i = 0; i < n; i++) if (Math.max(Math.abs(l[i]), Math.abs(r[i])) > thr) { if (first < 0) first = i; last = i; }
  let half = first;
  for (let i = Math.max(0, first); i < n; i++) if (Math.max(Math.abs(l[i]), Math.abs(r[i])) >= peak * 0.5) { half = i; break; }
  let tail = 0;
  for (let i = Math.max(0, n - Math.round(0.05 * sr)); i < n; i++) tail = Math.max(tail, Math.abs(l[i]), Math.abs(r[i]));
  // the spectrum of the whole signal (mono), up to 2^20 samples
  let size = 1; while (size < Math.min(n, 1 << 20)) size <<= 1;
  const re = new Float64Array(size), im = new Float64Array(size), m = Math.min(n, size);
  for (let i = 0; i < m; i++) re[i] = (l[i] + r[i]) * 0.5 * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (m - 1)));
  fft(re, im);
  const band = [0, 0, 0, 0, 0], edges = [80, 250, 2000, 5000];
  let tot = 0, cen = 0;
  for (let k = 1; k < size / 2; k++) {
    const f = k * sr / size, p = re[k] * re[k] + im[k] * im[k];
    tot += p; cen += p * f;
    band[f < edges[0] ? 0 : f < edges[1] ? 1 : f < edges[2] ? 2 : f < edges[3] ? 3 : 4] += p;
  }
  const db = (v) => v > 1e-9 ? Math.round(200 * Math.log10(v)) / 10 : -180, pc = (v) => Math.round(1000 * v / Math.max(tot, 1e-30)) / 10;
  const L = loudness(l, r, sr);
  return { dur: Math.round(n / sr * 100) / 100, peak: Math.round(peak * 1000) / 1000, peak_db: db(peak), rms_db: db(Math.sqrt(e / n / 2)), lufs: Math.round(L.lufs * 10) / 10, mom: Math.round(L.momentary * 10) / 10,
    sub: pc(band[0]), low: pc(band[1]), mid: pc(band[2]), harsh: pc(band[3]), air: pc(band[4]), centroid: Math.round(cen / Math.max(tot, 1e-30)),
    attack_ms: Math.round((half - first) / sr * 10000) / 10, sounding: Math.round((last - first) / sr * 100) / 100, tail_db: db(tail), clipped };
}

// === wav ===
function wav(l, r, sr) {
  const n = l.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + i * 4); }
  return b;
}

// === main ===
const args = process.argv.slice(2), out = args.find(a => !a.startsWith('--')) || '/out', only = args.filter(a => !a.startsWith('--')).slice(1);
const synthFile = (args.find(a => a.startsWith('--synth=')) || '').slice(8);
const { RECIPES } = await import(synthFile ? './' + synthFile : './synth.js?v=28');
const kit = { Engine, Director, Music, Ambience, RECIPES }, renders = buildRenders(kit);
mkdirSync(out, { recursive: true });
const table = {}, t00 = performance.now();
for (const name of Object.keys(renders)) {
  if (only.length && !only.some(o => name.includes(o))) continue;
  try {
    const probe = setup(new OfflineCtx(128, SR), name, kit, renders), dur = Math.min(40, Math.max(0.3, probe.end + 0.35));
    const ctx = new OfflineCtx(Math.ceil(dur * SR), SR), { e } = setup(ctx, name, kit, renders), t = performance.now();
    const { l, r } = ctx.render(), ms = performance.now() - t;
    const s = stats(l, r, SR);
    Object.assign(s, { nodes: ctx.count, started: e.stats.started, stolen: e.stats.stolen, dropped: e.stats.dropped, errors: e.stats.errors, render_s: Math.round(ms / 100) / 10 });
    if (e.lastError) s.error = e.lastError;
    const tg = TARGETS[name.replace(/^s\//, '')];
    if (tg !== undefined && name.startsWith('s/')) s.off_target = Math.round((s.mom - tg) * 10) / 10;
    table[name] = s;
    writeFileSync(`${out}/${name.replace(/[\/ ]/g, '_')}.wav`, wav(l, r, SR));
    console.log(name.padEnd(34), `${String(s.dur).padStart(5)} s  peak ${String(s.peak_db).padStart(6)} dB  ${String(s.lufs).padStart(6)} LUFS  mom ${String(s.mom).padStart(6)}  sub ${String(s.sub).padStart(5)} low ${String(s.low).padStart(5)} mid ${String(s.mid).padStart(5)} 2-5k ${String(s.harsh).padStart(5)} air ${String(s.air).padStart(5)}  cen ${String(s.centroid).padStart(5)}  att ${String(s.attack_ms).padStart(5)} ms  tail ${String(s.tail_db).padStart(6)}${s.off_target === undefined ? '' : '  Δ ' + (s.off_target > 0 ? '+' : '') + s.off_target}${s.clipped ? '  CLIPPED ' + s.clipped : ''}${s.errors ? '  ERRORS ' + s.errors + ' ' + (s.error || '') : ''}  [${s.nodes} nodes, ${s.render_s} s]`);
  } catch (err) { table[name] = { error: String(err && err.stack || err).slice(0, 400) }; console.log(name, 'ERROR', table[name].error); }
}
writeFileSync(`${out}/stats.json`, JSON.stringify(table, null, 1));
console.log(`rendered ${Object.keys(table).length} scenes in ${Math.round((performance.now() - t00) / 1000)} s`);
