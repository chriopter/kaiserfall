// What is computed once and then only played back: the orchestra's notes, the drums, the battle's shots, blasts and
// boots, and the spaces they sound in. Pure arithmetic on Float32Arrays, no audio context: the same code runs in the
// worker (worker.js), in Node (check.mjs, render.mjs) and, where a browser has no module workers, piece by piece on the page.
//
//   jobs(names) ─▶ ['strings/0', 'strings/1', …]      bake(job, sr) ─▶ {data: [channels], sr, root (MIDI), loop: [a, b] | null}
//   A name is an instrument (its zones, a few semitones apart), a drum or a battle sound (its variants), or a space.
//
//   bowed and blown: every player is a band-limited wave read at his own pitch, vibrato and strength. The length of
//        the loop holds a whole number of every player's cycles and wobbles, so it closes without a seam; two tables
//        (dark, bright) are mixed while the tone opens; breath and bow noise are crossfaded over the seam.
//   plucked: a string as a delay line with its own losses, the place where it is plucked as a comb, a wooden body
//   struck: the skin's or the metal's modes, each dying at its own speed, and the noise of the stroke
//   battle: a pressure wave (Friedlander's pulse: up at once, down through zero), the burst behind it, the ground's
//        reflection, the land's late answers; earth and gravel are many small grains, boots are heel, sole and gravel
//
// === tools === bowed and blown === plucked === struck === battle === spaces === table ===
import { rng, clamp, mtof } from './core.js?v=28';

// === tools ===
const TAU = 2 * Math.PI;
const lerp = (a, b, k) => a + (b - a) * k;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const peakOf = (d) => { let m = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > m) m = a; } return m; };
function toPeak(d, v = 0.9) { const k = v / (peakOf(d) || 1); for (let i = 0; i < d.length; i++) d[i] *= k; return d; }
/** the last `sec` seconds go to zero, the first few samples come from it */
function edges(d, sr, sec = 0.05, start = 12) {
  const n = d.length, m = Math.min(n, Math.floor(sec * sr));
  for (let i = 0; i < m; i++) d[n - 1 - i] *= i / m;
  for (let i = 0; i < start; i++) d[i] *= i / start;
  return d;
}
const white = (r) => r() * 2 - 1;
/** a state variable filter, one sample at a time: f(x) -> the band it was made for; set(freq) moves it */
function svf(sr, freq, q, kind = 'bp') {
  let a = 0, b = 0, g = 0, k = 1 / q, h = 0;
  const f = (x) => {
    const hp = (x - (k + g) * a - b) * h, bp = g * hp + a, lp = g * bp + b;
    a = g * hp + bp; b = g * bp + lp;
    return kind === 'bp' ? bp * k : kind === 'lp' ? lp : hp;
  };
  f.set = (fr) => { g = Math.tan(Math.PI * clamp(fr, 10, sr * 0.45) / sr); h = 1 / (1 + g * (g + k)); };
  f.set(freq);
  return f;
}
/** add `src` into `dst` at `at` seconds */
function mixIn(dst, src, sr, at, g = 1, rate = 1) {
  const i0 = Math.max(0, Math.floor(at * sr)), n = Math.min(dst.length - i0, Math.floor(src.length / rate) - 1);
  if (rate === 1) { for (let i = 0; i < n; i++) dst[i0 + i] += g * src[i]; return; }
  for (let i = 0; i < n; i++) { const p = i * rate, j = p | 0, k = p - j; dst[i0 + i] += g * (src[j] + (src[j + 1] - src[j]) * k); }
}

// === bowed and blown ===
const TABLE = 2048;
function table(amps, phases) {
  const t = new Float32Array(TABLE + 1);
  amps.forEach((a, k) => { if (a < 1e-5) return; const w = TAU * (k + 1) / TABLE, p = phases[k]; for (let i = 0; i < TABLE; i++) t[i] += a * Math.sin(w * i + p); });
  t[TABLE] = t[0];
  return t;
}
/** the body: humps at fixed places, whatever the note */
const body = (peaks, floor) => (f) => { let v = floor; for (const [c, g, w] of peaks) { const d = Math.log2(f / c) / w; v += g * Math.exp(-d * d); } return v; };
// n players, det cents apart, vib Hz / depth / when it has grown, att: how fast the tone opens, tilt and body: the
// spectrum, cut: where it ends (dark, bright), amps: the harmonics themselves, air: [level, Hz, Q] (Hz 0: at the pitch)
const SUS = {
  strings: { half: 1, lo: 36, hi: 88, n: 6, det: 9, vib: [4.9, 6.1], dep: 0.0048, grow: 0.7, att: 0.24, tilt: 1.1, body: body([[290, 0.5, 0.5], [500, 0.9, 0.5], [950, 0.5, 0.5], [2300, 0.55, 0.6]], 0.35), cut: [1400, 4800], air: [0.035, 2800, 0.7] },
  cello: { half: 1, lo: 36, hi: 76, n: 2, det: 3, vib: [5, 5.6], dep: 0.007, grow: 0.6, att: 0.11, tilt: 1, body: body([[215, 0.9, 0.4], [420, 0.6, 0.45], [1000, 0.55, 0.5], [2100, 0.45, 0.5]], 0.3), cut: [1300, 4400], air: [0.04, 2200, 0.7] },
  fiddle: { lo: 55, hi: 91, n: 1, det: 0, vib: [5.5, 5.5], dep: 0.0062, grow: 0.75, att: 0.07, tilt: 1, body: body([[285, 0.7, 0.3], [470, 0.9, 0.3], [900, 0.35, 0.3], [1250, 0.45, 0.35], [2500, 0.8, 0.5]], 0.28), cut: [1800, 5200], air: [0.05, 3200, 0.7] },
  horn: { half: 1, lo: 36, hi: 77, n: 2, det: 4, vib: [4.4, 5], dep: 0.0012, grow: 0.9, att: 0.1, tilt: 0.55, body: body([[340, 0.7, 0.7], [720, 0.5, 0.6]], 0.3), cut: [480, 1250], air: [0.02, 900, 0.8] },
  brass: { half: 1, lo: 31, hi: 65, n: 3, det: 6, vib: [4.4, 5], dep: 0.001, grow: 0.9, att: 0.07, tilt: 0.45, body: body([[480, 0.8, 0.8], [1200, 0.5, 0.7]], 0.35), cut: [550, 2000], air: [0.02, 1200, 0.8] },
  oboe: { lo: 58, hi: 86, n: 1, det: 0, vib: [5.1, 5.1], dep: 0.0042, grow: 0.8, att: 0.05, tilt: 0.75, body: body([[1050, 1, 0.45], [2800, 0.5, 0.35]], 0.22), cut: [1700, 3800], air: [0.02, 3000, 0.8] },
  aulos: { lo: 50, hi: 84, n: 2, det: 5, vib: [4.9, 5.7], dep: 0.0038, grow: 0.8, att: 0.045, tilt: 0.65, odd: 0.55, body: body([[850, 0.9, 0.45], [2300, 0.55, 0.4]], 0.25), cut: [1600, 4200], air: [0.035, 2600, 0.8] },
  flute: { lo: 60, hi: 93, n: 1, det: 0, vib: [4.9, 4.9], dep: 0.0034, grow: 0.7, att: 0.07, amps: [1, 0.42, 0.2, 0.07, 0.04, 0.016], am: 0.1, air: [0.09, 0, 1.5] },
  fife: { lo: 66, hi: 96, n: 1, det: 0, vib: [5.3, 5.3], dep: 0.0028, grow: 0.8, att: 0.028, amps: [1, 0.55, 0.26, 0.12, 0.06, 0.03], am: 0.06, air: [0.07, 0, 1.2] },
  ney: { lo: 55, hi: 88, n: 1, det: 0, vib: [4.5, 4.5], dep: 0.0062, grow: 1, att: 0.12, amps: [0.8, 0.75, 0.42, 0.2, 0.13, 0.07, 0.035], am: 0.14, air: [0.28, 0, 0.9] },
  voices: { half: 1, lo: 45, hi: 79, n: 7, det: 13, vib: [4.7, 5.9], dep: 0.0075, grow: 0.9, att: 0.4, tilt: 0.9, body: body([[430, 1, 0.4], [820, 0.6, 0.3], [2600, 0.12, 0.3]], 0.03), cut: [900, 2600], air: [0.03, 1500, 0.6] },
};
const A = 0.95, L = 2.5, X = 0.5;                  // seconds until the tone stands, of the loop, of the noise's crossfade
const STEP = 5;                                    // semitones between two zones
function sustain(S, midi, srFull, r) {
  const sr = S.half ? srFull / 2 : srFull, f0 = mtof(midi), n = Math.floor(sr * (A + L)), nA = Math.floor(sr * A), nL = n - nA, sec = nL / sr, out = new Float32Array(n);
  const K = Math.max(1, Math.min(S.amps ? S.amps.length : 48, Math.floor(Math.min(sr * 0.42, 9000) / (f0 * 1.25))));
  const spec = (cut) => Array.from({ length: K }, (_, i) => {
    const k = i + 1, f = f0 * k;
    if (S.amps) return S.amps[i];
    return Math.pow(k, -S.tilt) * S.body(f) * (S.odd && k % 2 === 0 ? S.odd : 1) / (1 + Math.pow(f / cut, 4));
  });
  let root = 0;
  for (let p = 0; p < S.n; p++) {
    const ph = Array.from({ length: K }, () => r() * TAU * (S.n > 1 ? 1 : 0.15));
    let dark, bright;
    if (S.amps) { bright = table(S.amps.slice(0, K), ph); dark = table(S.amps.slice(0, K).map((a, i) => a * Math.pow(0.45, i)), ph); }
    else { bright = table(spec(S.cut[1]), ph); dark = table(spec(S.cut[0]), ph); }
    const want = f0 * Math.pow(2, (S.n > 1 ? lerp(-S.det, S.det, p / (S.n - 1)) : 0) / 1200), f = Math.max(1, Math.round(want * sec)) / sec;
    root += f / S.n;
    const fv = Math.max(1, Math.round(lerp(S.vib[0], S.vib[1], r()) * sec)) / sec, vp = r() * TAU, w1 = Math.round(1 + 2 * r()) / sec, w2 = Math.round(3 + 3 * r()) / sec, p1 = r() * TAU, p2 = r() * TAU;
    const g = 1 / Math.sqrt(S.n), late = S.n > 1 ? r() * 0.06 : 0, scoop = r.range(-0.006, 0.002);
    let x = r();
    for (let i = 0; i < n; i++) {
      const t = i / sr, tt = Math.max(0, t - late), grow = t < A ? Math.min(1, Math.max(0, (t - 0.18) / (S.grow * A - 0.1))) : 1, v = Math.sin(TAU * fv * t + vp) * grow * grow;
      x += f * (1 + S.dep * v + (t < 0.12 ? scoop * (1 - t / 0.12) : 0)) / sr; if (x >= 1) x -= 1;
      const q = x * TABLE, j = q | 0, k = q - j, open = Math.min(1, tt / (S.att * 2.2)), o = open * open * (3 - 2 * open);
      const s = lerp(dark[j] + (dark[j + 1] - dark[j]) * k, bright[j] + (bright[j + 1] - bright[j]) * k, o);
      const on = Math.min(1, tt / S.att), am = 1 + (S.am || 0.03) * v + 0.045 * Math.sin(TAU * w1 * t + p1) + 0.03 * Math.sin(TAU * w2 * t + p2);
      out[i] += g * s * am * on * on * (3 - 2 * on);
    }
  }
  let e = 0; for (let i = nA; i < n; i++) e += out[i] * out[i];
  const k = 0.15 / Math.sqrt(e / nL); for (let i = 0; i < n; i++) out[i] *= k;
  // the bow's or the breath's noise: louder at the start, crossfaded over the loop's seam
  const [lv, at, q] = S.air, nX = Math.floor(X * sr), bp = svf(sr, at || Math.min(f0 * 2, 3200), q), raw = new Float32Array(n + 1);
  let ne = 0;
  for (let i = 0; i < n; i++) { raw[i] = bp(white(r)); ne += raw[i] * raw[i]; }
  const ng = 0.15 * lv / Math.sqrt(ne / n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let v = raw[i];
    if (i >= n - nX) { const c = (i - (n - nX)) / nX; v = v * Math.cos(c * Math.PI / 2) + raw[i - nL] * Math.sin(c * Math.PI / 2); }
    out[i] += ng * v * Math.min(1, t / (S.att * 0.4)) * (1 + 1.6 * Math.exp(-t / 0.07));
  }
  for (let i = 0; i < 24; i++) out[i] *= i / 24;
  return { data: [out], sr, root: 69 + 12 * Math.log2(root / 440), loop: [nA / sr, n / sr] };
}

// === plucked ===
// t60 at the middle of the range, keep: how little of the top is lost each time round (0.5 soft .. 0.1 metal), pos: where
// it is plucked, course: cents between the two strings of a pair, wood: the body's resonances [Hz, level, Q], nail: the click
const PLUCK = {
  harp: { half: 1, lo: 36, hi: 91, t60: 4.2, keep: 0.5, soft: 0.28, pos: 0.42, wood: [[180, 0.12, 4], [330, 0.08, 5]], nail: 0.02, sec: 3.2 },
  lyra: { lo: 40, hi: 86, t60: 2.1, keep: 0.4, soft: 0.5, pos: 0.23, wood: [[230, 0.25, 6], [470, 0.2, 7], [900, 0.1, 6]], nail: 0.05, sec: 2.4 },
  oud: { half: 1, lo: 33, hi: 74, t60: 1.7, keep: 0.42, soft: 0.55, pos: 0.14, course: 5, wood: [[110, 0.3, 4], [215, 0.35, 6], [400, 0.22, 6], [760, 0.1, 6]], nail: 0.09, sec: 2.2 },
  cittern: { lo: 40, hi: 86, t60: 2.6, keep: 0.28, soft: 0.6, pos: 0.18, course: 4, wood: [[200, 0.2, 5], [430, 0.16, 6], [980, 0.08, 6]], nail: 0.06, sec: 2.6 },
  dulcimer: { lo: 48, hi: 91, t60: 3, keep: 0.2, soft: 0.42, pos: 0.12, course: 5, wood: [[250, 0.16, 5], [520, 0.14, 6], [1300, 0.06, 5]], nail: 0.05, sec: 2.8 },
  pizz: { half: 1, lo: 33, hi: 76, t60: 0.75, keep: 0.5, soft: 0.34, pos: 0.3, wood: [[120, 0.25, 3], [250, 0.35, 5], [480, 0.25, 5]], nail: 0.03, sec: 1.1 },
};
const PSTEP = 6;
function pluck(P, midi, srFull, r) {
  const sr = P.half ? srFull / 2 : srFull, f0 = mtof(midi), n = Math.floor(sr * P.sec), out = new Float32Array(n), t60 = P.t60 * Math.pow(2, -(midi - 60) / 30);
  for (let c = 0; c < (P.course ? 2 : 1); c++) {
    const f = f0 * Math.pow(2, (c ? 1 : P.course ? -1 : 0) * (P.course || 0) / 2 / 1200), period = sr / f - P.keep, len = Math.ceil(period) + 2, y = new Float32Array(n);
    let lp = 0, mean = 0;
    for (let i = 0; i < len; i++) { lp += P.soft * (white(r) - lp); y[i] = lp; }
    const d = Math.max(1, Math.round(period * P.pos));
    for (let i = len - 1; i >= d; i--) y[i] -= 0.85 * y[i - d];
    for (let i = 0; i < len; i++) mean += y[i] / len;
    for (let i = 0; i < len; i++) y[i] -= mean;
    const loss = Math.pow(0.001, 1 / (f * t60)), k0 = 1 - P.keep, k1 = P.keep;
    for (let i = len; i < n; i++) { const p = i - period, j = Math.floor(p), k = p - j; y[i] = loss * (k0 * (y[j] + (y[j + 1] - y[j]) * k) + k1 * (y[j - 1] + (y[j] - y[j - 1]) * k)); }
    mixIn(out, y, sr, c * r.range(0.004, 0.009), c ? 0.8 : 1);
  }
  toPeak(out, 1);
  const wood = P.wood.map(([f, g, q]) => [svf(sr, f, q), g * 3]), tick = svf(sr, 3400, 0.8);
  for (let i = 0; i < n; i++) { const x = out[i]; let v = x; for (const [b, g] of wood) v += g * b(x); out[i] = v + P.nail * 4 * tick(white(r)) * Math.exp(-i / sr / 0.004); }
  toPeak(edges(out, sr, 0.25, 16), 1);
  let e = 0; const m = Math.floor(0.3 * sr); for (let i = 0; i < m; i++) e += out[i] * out[i];
  const g = Math.min(0.95, 0.2 / Math.sqrt(e / m)); for (let i = 0; i < n; i++) out[i] *= g;
  return { data: [out], sr, root: midi, loop: null };
}

// === struck ===
/** modes [[Hz, level, seconds to -60 dB]] with a pitch that settles, and a noise [level, Hz, Q, seconds] */
function modal(sr, sec, modes, noise, r, { bend = 0, bendT = 0.03, start = 10, drive = 0 } = {}) {
  const n = Math.floor(sr * sec), out = new Float32Array(n);
  for (const [f, a, t60] of modes) {
    const ph0 = r() * 0.4, kd = Math.pow(0.001, 1 / (t60 * sr));
    let ph = ph0, e = a;
    for (let i = 0; i < n && e > 1e-5; i++) { ph += TAU * f * (bend ? 1 + bend * Math.exp(-i / sr / bendT) : 1) / sr; out[i] += e * Math.sin(ph); e *= kd; }
  }
  for (const [a, f, q, t60] of noise) { const b = svf(sr, f, q), kd = Math.pow(0.001, 1 / (t60 * sr)); let e = a * 2.2; for (let i = 0; i < n && e > 1e-5; i++) { out[i] += e * b(white(r)); e *= kd; } }
  if (drive) for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * drive);
  return edges(out, sr, Math.min(0.08, sec * 0.3), start);
}
const jit = (r, v, k = 0.04) => v * (1 + k * (r() * 2 - 1));
const stroke = (sr, r, v = 1) => modal(sr, 0.28, [[jit(r, 188), 0.55, 0.16], [jit(r, 331), 0.3, 0.1], [jit(r, 452), 0.14, 0.07]], [[0.5 * v, 2300, 0.6, 0.15], [0.28 * v, 5200, 0.7, 0.11]], r, { bend: 0.05, bendT: 0.012 });
const DRUM = {
  timp: { n: 2, fn: (sr, r) => modal(sr / 2, 2.6, [[82, 0.9, 2.3], [123, 0.5, 1.6], [163, 0.3, 1.2], [200, 0.16, 0.9], [237, 0.08, 0.6]], [[0.16, 300, 0.7, 0.07]], r, { bend: 0.03, start: 30 }), half: 1 },
  dum: { n: 3, fn: (sr, r) => { const f = jit(r, 74, 0.02); return modal(sr / 2, 1.1, [[f, 1, 0.8], [f * 1.59, 0.4, 0.42], [f * 2.14, 0.24, 0.3], [f * 2.65, 0.13, 0.2]], [[0.25, 420, 0.7, 0.05]], r, { bend: 0.16, bendT: 0.03, start: 16 }); }, half: 1 },
  tak: { n: 4, fn: (sr, r) => modal(sr, 0.22, [[jit(r, 372), 0.35, 0.12], [jit(r, 610), 0.3, 0.09], [jit(r, 985), 0.2, 0.06]], [[0.5, jit(r, 2600, 0.1), 0.9, 0.06], [0.16, 5600, 0.8, 0.04]], r) },
  ka: { n: 3, fn: (sr, r) => modal(sr, 0.16, [[jit(r, 300), 0.3, 0.08], [jit(r, 520), 0.22, 0.06]], [[0.4, jit(r, 1500, 0.1), 0.8, 0.045]], r) },
  big: { n: 2, fn: (sr, r) => modal(sr / 2, 1.6, [[jit(r, 47, 0.02), 1, 1.3], [78, 0.45, 0.7], [112, 0.22, 0.45]], [[0.3, 260, 0.7, 0.07]], r, { bend: 0.2, bendT: 0.04, start: 24 }), half: 1 },
  field: { n: 5, fn: (sr, r) => stroke(sr, r) },
  ruff: { n: 3, fn: (sr, r) => { const o = new Float32Array(Math.floor(sr * 0.42)); mixIn(o, stroke(sr, r, 0.8), sr, 0, 0.32); mixIn(o, stroke(sr, r, 0.8), sr, r.range(0.034, 0.042), 0.4); mixIn(o, stroke(sr, r), sr, r.range(0.078, 0.088), 1); return o; } },
  roll: { n: 2, fn: (sr, r) => { const o = new Float32Array(Math.floor(sr * 1.5)), parts = Array.from({ length: 5 }, () => stroke(sr, r, 0.9)); let t = 0, i = 0; while (t < 1.12) { mixIn(o, parts[i % 5], sr, t, 0.2 + 0.45 * Math.pow(t / 1.12, 1.4) * (i % 2 ? 0.85 : 1), r.range(0.97, 1.03)); t += r.range(0.037, 0.045); i++; } return o; } },
  jing: { n: 3, fn: (sr, r) => modal(sr, 0.35, [4300, 5650, 6900, 8200].map(f => [jit(r, f), 0.16, r.range(0.1, 0.26)]), [[0.16, 7200, 1.2, 0.07]], r) },
  swell: { n: 1, fn: (sr, r) => { const n = Math.floor(sr * 4.2), o = new Float32Array(n), a = svf(sr, 3300, 0.6), b = svf(sr, 7200, 0.8); for (let i = 0; i < n; i++) { const t = i / sr, w = white(r), e = t < 2 ? Math.pow(t / 2, 2.4) : Math.exp(-(t - 2) / 0.6); o[i] = e * (a(w) * 0.7 + b(w) * (0.3 + 0.5 * Math.min(1, t / 2))); } return edges(o, sr, 0.3); } },
  gong: { n: 1, fn: (sr, r) => modal(sr / 2, 5, [[98, 0.9, 5], [147, 0.5, 4.2], [163, 0.42, 3.8], [219, 0.35, 3], [271, 0.3, 2.6], [352, 0.2, 2], [466, 0.12, 1.5], [605, 0.08, 1]], [[0.05, 500, 0.6, 0.15]], r, { start: 120 }), half: 1 },
};

// === battle ===
/** Friedlander's pulse: the pressure of a blast t seconds after its front (tp: how long it stays above the air's) */
const blast = (t, tp, b = 1.6) => t < 0 ? 0 : (1 - t / tp) * Math.exp(-b * t / tp);
/** grains: many small hard or soft bits between t0 and t1, thinning out; each a few ms of its own band */
function grains(out, sr, r, { n = 40, t0 = 0, t1 = 0.5, f = [800, 4500], ms = [2, 9], g = 0.3, thin = 1.6 } = {}) {
  for (let i = 0; i < n; i++) {
    const u = Math.pow(r(), thin), at = Math.floor((t0 + (t1 - t0) * u) * sr), d = r.range(ms[0], ms[1]) / 1000, len = Math.floor(d * 6 * sr), fr = f[0] * Math.pow(f[1] / f[0], r()), bp = svf(sr, fr, r.range(1, 4)), a = g * (1 - 0.75 * u) * Math.pow(r(), 1.7) * 2;
    for (let j = 0; j < len && at + j < out.length; j++) out[at + j] += a * bp(j < 0.0015 * sr ? white(r) * 3 : white(r) * 0.6) * Math.exp(-j / sr / d);
  }
}
/** noise with a closing lowpass and its own envelope */
function burst(out, sr, r, { at = 0, f0 = 2000, f1 = 300, sweep = 0.1, q = 0.7, kind = 'lp', g = 1, att = 0.0005, dec = 0.1, wobble = 0 } = {}) {
  const b = svf(sr, f0, q, kind), i0 = Math.floor(at * sr), n = Math.min(out.length - i0, Math.floor(sr * (att + dec * 7)));
  let w = 1, goal = 1;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if (i % 32 === 0) b.set(f1 + (f0 - f1) * Math.exp(-t / sweep));
    if (wobble && i % Math.floor(0.05 * sr) === 0) goal = 1 - wobble * r();
    w += (goal - w) * 0.0012;
    out[i0 + i] += g * w * b(white(r)) * (t < att ? t / att : Math.exp(-(t - att) / dec));
  }
}
/** what came before again, `at` s later, duller: the ground, a wall, a wood's edge */
function reflect(out, sr, at, g, cut) {
  const d = Math.floor(at * sr), k = 1 - Math.exp(-TAU * cut / sr), src = out.slice(0, out.length - d);
  let a = 0, b = 0;
  for (let i = 0; i < src.length; i++) { a += k * (src[i] - a); b += k * (a - b); out[i + d] += g * b; }
}
const squash = (out, k) => { for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * k); return out; };

/** one musket: the front, the powder's burst, the chest of it at 130 Hz, the ground 3 ms later, smoke hissing out */
function musket(sr, r) {
  const n = Math.floor(sr * 0.75), o = new Float32Array(n), p = r.range(0.82, 1.22), tp = 0.0011 * p, low = 0.0052 * p;
  for (let i = 0; i < 0.06 * sr; i++) { const t = i / sr; o[i] += 1.2 * blast(t, tp) + 0.6 * blast(t - 0.0002, low, 1.2); }
  burst(o, sr, r, { f0: 3100 / p, f1: 1900, sweep: 0.02, q: 0.6, kind: 'bp', g: 3.4, att: 0.0002, dec: 0.0085 * p });             // the crack
  burst(o, sr, r, { f0: 6200 / p, f1: 1300, sweep: 0.016, g: 1.7, dec: 0.012 * p });
  burst(o, sr, r, { f0: 1500 / p, f1: 420, sweep: 0.03, g: 1.5, dec: 0.033 * p });
  burst(o, sr, r, { f0: 480, f1: 190, sweep: 0.05, g: 0.8, dec: 0.055 * p });
  reflect(o, sr, r.range(0.0022, 0.0048), -0.45, 3800);
  squash(o, 1.5);
  for (let i = 0, at = r.range(0.012, 0.022); i < 5; i++) { reflect(o, sr, at, 0.16 * Math.pow(0.8, i) * (i % 2 ? -1 : 1), 2400 - 330 * i); at += r.range(0.008, 0.02); }
  burst(o, sr, r, { at: 0.02, f0: 2600, f1: 700, sweep: 0.2, g: 0.045, att: 0.02, dec: 0.11 });
  return [toPeak(edges(o, sr, 0.15, 3))];
}
/** a field gun: the front, a body that closes from 2 kHz to 90 Hz, a chest at 45 Hz, the land answering twice, the roll */
function cannon(sr, r, { size = 1, crack = 1, sec = 3.1 } = {}) {
  const n = Math.floor(sr * sec), o = new Float32Array(n), p = r.range(0.9, 1.12) * size, f = 47 / p;
  for (let i = 0; i < 0.3 * sr; i++) { const t = i / sr; o[i] += crack * blast(t, 0.0021 * p) + 0.7 * blast(t - 0.0004, 0.0075 * p, 1.1); }
  burst(o, sr, r, { f0: 2900, f1: 1500, sweep: 0.02, q: 0.6, kind: 'bp', g: 4.2 * crack, att: 0.0003, dec: 0.013 });
  burst(o, sr, r, { f0: 4600, f1: 700, sweep: 0.03, g: 1.5 * crack, dec: 0.028 });
  burst(o, sr, r, { f0: 1900 / p, f1: 260, sweep: 0.09, g: 2.4, dec: 0.115 * size });
  burst(o, sr, r, { f0: 520 / p, f1: 230, sweep: 0.16, q: 0.9, kind: 'bp', g: 3.2, dec: 0.17 * size });              // the bark: what small speakers can carry
  reflect(o, sr, r.range(0.004, 0.008), -0.35, 2200);
  squash(o, 1.5);
  // the chest under it, added after the overload so that it does not swallow the rest; its octave carries it further
  let ph = 0; for (let i = 0; i < 1.1 * sr; i++) { const t = i / sr, e = Math.min(1, t / 0.003) * Math.exp(-t / (0.17 * size)); ph += TAU * f * (1 + 1.5 * Math.exp(-t / 0.028)) / sr; o[i] += 0.5 * Math.sin(ph) * e + 0.24 * Math.sin(2 * ph) * e * e; }
  const dry = o.slice(0, Math.floor(0.5 * sr));
  for (const [at, g, cut] of [[r.range(0.3, 0.42), 0.2, 620], [r.range(0.62, 0.8), 0.13, 380], [r.range(1.05, 1.3), 0.07, 260]]) {
    const e = new Float32Array(dry.length); let a = 0, b = 0; const k = 1 - Math.exp(-TAU * cut / sr);
    for (let i = 0; i < dry.length; i++) { a += k * (dry[i] - a); b += k * (a - b); e[i] = b; }
    for (let j = 0; j < 3; j++) mixIn(o, e, sr, at + j * r.range(0.013, 0.04), g * (1 - 0.25 * j));
  }
  burst(o, sr, r, { at: 0.05, f0: 700, f1: 150, sweep: 0.7, g: 0.5, att: 0.12, dec: 0.5 * size, wobble: 0.75 });
  return [toPeak(edges(o, sr, 0.4, 3))];
}
/** earth struck: a thud, the clod, stones and soil coming down */
function earth(sr, r) {
  const n = Math.floor(sr * 1), o = new Float32Array(n), f = r.range(62, 92); let ph = 0;
  for (let i = 0; i < 0.35 * sr; i++) { const t = i / sr; ph += TAU * f * (1 + 1.3 * Math.exp(-t / 0.016)) / sr; o[i] += Math.sin(ph) * Math.min(1, t / 0.002) * Math.exp(-t / 0.05); }
  burst(o, sr, r, { f0: 1500, f1: 240, sweep: 0.02, g: 1.7, dec: 0.03 });
  burst(o, sr, r, { f0: 380, f1: 130, sweep: 0.06, g: 1.4, dec: 0.06 });
  squash(o, 1.3);
  grains(o, sr, r, { n: 60, t0: 0.03, t1: 0.75, f: [500, 3800], ms: [2, 8], g: 0.7 });
  return [toPeak(edges(o, sr, 0.15, 4))];
}
/** a shell bursting: two sizes; the pressure, the fire's body in two pushes, the ground at 35 Hz, earth raining down */
function burstShell(sr, r, size) {
  const sec = 1.7 + 2 * size, n = Math.floor(sr * sec), l = new Float32Array(n), p = r.range(0.92, 1.1), f = (54 - 15 * size) * p;
  for (let i = 0; i < 0.3 * sr; i++) { const t = i / sr; l[i] += 1.1 * blast(t, 0.0028) + 0.7 * blast(t - 0.0006, 0.009 + 0.004 * size, 1); }
  burst(l, sr, r, { f0: 2500, f1: 1200, sweep: 0.03, q: 0.6, kind: 'bp', g: 2.5, att: 0.0003, dec: 0.02 });
  burst(l, sr, r, { f0: 5600, f1: 900, sweep: 0.03, g: 1.7, dec: 0.034 });
  burst(l, sr, r, { f0: 2500, f1: 300, sweep: 0.12 + 0.08 * size, g: 2.3, dec: 0.12 + 0.11 * size });
  burst(l, sr, r, { f0: 460, f1: 210, sweep: 0.2, q: 0.9, kind: 'bp', g: 3.1, dec: 0.16 + 0.12 * size });
  burst(l, sr, r, { at: 0.07, f0: 1100, f1: 240, sweep: 0.25, g: 1.7, att: 0.05, dec: 0.2 + 0.18 * size });
  reflect(l, sr, 0.006, -0.35, 1800);
  squash(l, 1.5);
  let ph = 0; for (let i = 0; i < 1.6 * sr; i++) { const t = i / sr, e = Math.min(1, t / 0.004) * Math.exp(-t / (0.14 + 0.22 * size)); ph += TAU * f * (1 + 1.8 * Math.exp(-t / 0.035)) / sr; l[i] += 0.5 * Math.sin(ph) * e + 0.26 * Math.sin(2 * ph) * e * e; }
  const R = l.slice();
  for (const o of [l, R]) {                                           // left and right apart: the roll, the land's answer, the falling earth
    reflect(o, sr, r.range(0.28, 0.5), 0.14, 460);
    burst(o, sr, r, { at: 0.08, f0: 750, f1: 150, sweep: 0.8, g: 0.6, att: 0.15, dec: 0.3 + 0.38 * size, wobble: 0.7 });
    grains(o, sr, r, { n: Math.round(70 + 120 * size), t0: 0.12, t1: sec - 0.5, f: [350, 4200], ms: [2, 11], g: 0.34 + 0.16 * size });
    edges(o, sr, 0.4, 3);
  }
  const k = 0.9 / Math.max(peakOf(l), peakOf(R)); for (let i = 0; i < n; i++) { l[i] *= k; R[i] *= k; }
  return [l, R];
}
/** a foot: heel, then sole, on gravel */
function foot(out, sr, r, at, g, run) {
  const f = r.range(85, 150), i0 = Math.floor(at * sr); let ph = 0;
  for (let i = 0; i < 0.06 * sr && i0 + i < out.length; i++) { const t = i / sr; ph += TAU * f * (1 + Math.exp(-t / 0.007)) / sr; out[i0 + i] += 0.2 * g * Math.sin(ph) * Math.min(1, t / 0.002) * Math.exp(-t / 0.014); }
  burst(out, sr, r, { at, f0: r.range(900, 1700), f1: 420, sweep: 0.012, g: 0.6 * g, att: 0.001, dec: 0.012 });
  grains(out, sr, r, { n: 7, t0: at + 0.004, t1: at + 0.05, f: [1000, 4200], ms: [1, 4], g: 0.45 * g, thin: 1 });
  grains(out, sr, r, { n: 6, t0: at + (run ? 0.05 : 0.09), t1: at + (run ? 0.1 : 0.16), f: [900, 4200], ms: [1, 5], g: 0.28 * g, thin: 1 });
}
/** gear: a strap's slap, a buckle, a blade against its sheath */
function gear(out, sr, r, at, g) {
  if (r.chance(0.5)) { burst(out, sr, r, { at, f0: r.range(500, 900), f1: 300, sweep: 0.02, g: 0.5 * g, att: 0.002, dec: 0.016 }); return; }
  const base = r.range(1900, 3600);
  mixIn(out, modal(sr, 0.22, [1, 1.47, 2.09, 2.56].map(k => [base * k, 0.14, r.range(0.04, 0.16)]), [[0.1, base * 1.4, 1.5, 0.02]], r), sr, at, 0.5 * g);
}
/** a column: `men` on every step, each a little early or late, each with his own place left to right */
function column(sr, r, { steps, gap, men, run = false, away = 0, drum = false }) {
  const sec = steps * gap + 0.5, l = new Float32Array(Math.floor(sr * sec)), R = new Float32Array(l.length);
  const who = Array.from({ length: men }, () => ({ off: r.range(-1, 1) * (run ? 0.11 : 0.032), pan: r(), g: r.range(0.35, 1) }));
  const tmp = new Float32Array(Math.floor(sr * 0.24));
  for (let s = 0; s < steps; s++) for (const w of who) {
    const at = Math.max(0.002, s * gap + 0.06 + w.off + r.range(-0.008, 0.008)), g = w.g * r.range(0.75, 1.1) * (1 - away * s / steps);
    tmp.fill(0); foot(tmp, sr, r, 0, g, run); if (r.chance(run ? 0.3 : 0.16)) gear(tmp, sr, r, r.range(0.01, 0.07), g);
    mixIn(l, tmp, sr, at, Math.cos(w.pan * 1.2 + 0.18)); mixIn(R, tmp, sr, at, Math.sin(w.pan * 1.2 + 0.18));
  }
  if (drum) for (let s = 0; s < steps; s += 2) for (const [k, g] of s % 4 === 2 ? [[0, 0.5], [0.5, 0.28], [0.75, 0.34]] : [[0, 0.6]]) { const d = stroke(sr, r, 0.6), at = 0.06 + (s + k * 1) * gap; mixIn(l, d, sr, at, g * 0.8); mixIn(R, d, sr, at, g * 0.6); }
  const k = 0.9 / Math.max(peakOf(l), peakOf(R)); for (const o of [l, R]) { for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * k * 1.8) / 1.05; edges(o, sr, 0.25, 8); }
  return [l, R];
}
/** cloth in the wind: slaps of a heavy linen, irregular, the first one the hardest */
function cloth(sr, r) {
  const n = Math.floor(sr * 1.7), l = new Float32Array(n), R = new Float32Array(n);
  let at = 0.03, g = 1;
  while (at < 1.35) {
    for (const o of [l, R]) { burst(o, sr, r, { at: at + r() * 0.006, f0: r.range(1300, 2400), f1: 380, sweep: 0.03, q: 0.8, g: g * r.range(0.5, 1), att: 0.006, dec: r.range(0.022, 0.045) }); burst(o, sr, r, { at, f0: 260, f1: 140, sweep: 0.04, g: 0.6 * g, att: 0.004, dec: 0.03 }); }
    at += r.range(0.09, 0.19); g *= r.range(0.78, 0.97);
  }
  for (const o of [l, R]) { burst(o, sr, r, { f0: 900, f1: 500, sweep: 0.8, g: 0.12, att: 0.25, dec: 0.4, wobble: 0.6 }); edges(o, sr, 0.3); }
  const k = 0.85 / Math.max(peakOf(l), peakOf(R)); for (let i = 0; i < n; i++) { l[i] *= k; R[i] *= k; }
  return [l, R];
}
/** the fray behind the near shots: muskets and guns far off, feet, metal; loops (its end is folded into its start) */
function fray(sr0, r) {
  const sr = sr0 / 2, sec = 5, n = Math.floor(sr * sec), x = Math.floor(sr * 1), l = new Float32Array(n + x), R = new Float32Array(n + x);
  const shots = Array.from({ length: 4 }, () => musket(sr, r)[0]), gun = cannon(sr, r, { sec: 1.6 })[0];
  for (const d of shots) { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { a += 0.3 * (d[i] - a); b += 0.3 * (a - b); d[i] = b; } }
  const put = (d, at, g, rate) => { const p = r(); mixIn(l, d, sr, at, g * Math.cos(p * 1.57), rate); mixIn(R, d, sr, at, g * Math.sin(p * 1.57), rate); };
  for (let t = 0; t < sec + 0.8;) { put(shots[r.int(0, 3)], t, r.range(0.15, 0.6), r.range(0.75, 1.15)); t += r.chance(0.3) ? r.range(0.01, 0.04) : r.range(0.05, 0.26); }
  for (let i = 0; i < 3; i++) { let a = 0; const g = gun.slice(); for (let j = 0; j < g.length; j++) { a += 0.09 * (g[j] - a); g[j] = a; } put(g, r.range(0, sec), 0.9, r.range(0.8, 1.1)); }
  const t1 = new Float32Array(Math.floor(sr * 0.24));
  for (let i = 0; i < 90; i++) { t1.fill(0); if (i % 3) foot(t1, sr, r, 0, 0.4, true); else gear(t1, sr, r, 0, 0.4); put(t1, r.range(0, sec + 0.7), r.range(0.2, 0.6), 1); }
  const out = [l, R].map(o => { const d = o.slice(0, n); for (let i = 0; i < x; i++) { const k = i / x; d[i] = d[i] * Math.sin(k * 1.5708) + o[n + i] * Math.cos(k * 1.5708); } return d; });
  const k = 0.8 / Math.max(peakOf(out[0]), peakOf(out[1])); for (const o of out) for (let i = 0; i < n; i++) o[i] *= k;
  return out;
}
// --- the older wars, and the water ---
/** something thin passing: a band of air that rises and sinks */
function swish(out, sr, r, { at = 0, sec = 0.3, f = 2400, g = 0.4, q = 1.6 } = {}) {
  const b = svf(sr, f, q), i0 = Math.floor(at * sr), n = Math.min(out.length - i0, Math.floor(sec * sr)), flap = r.range(34, 60);
  for (let i = 0; i < n; i++) { const u = i / n, e = Math.sin(Math.PI * Math.pow(u, 0.6)); if (i % 32 === 0) b.set(f * (1.15 - 0.5 * u)); out[i0 + i] += g * e * e * b(white(r)) * (0.75 + 0.25 * Math.sin(TAU * flap * i / sr)); }
}
/** a bow: the string slaps the wood, the wood answers, the arrow is gone */
function bow(sr, r) {
  const o = new Float32Array(Math.floor(sr * 0.5)), f = r.range(105, 165);
  mixIn(o, modal(sr, 0.2, [[f, 0.5, 0.11], [f * 2.02, 0.35, 0.08], [f * 3.3, 0.22, 0.06], [r.range(600, 900), 0.2, 0.04]], [[0.5, 1700, 0.8, 0.02], [0.25, 4200, 0.8, 0.012]], r, { bend: 0.12, bendT: 0.02, start: 5 }), sr, 0, 0.8);
  swish(o, sr, r, { at: 0.012, sec: r.range(0.24, 0.4), f: r.range(2000, 3300), g: 1.1 });
  return [toPeak(edges(o, sr, 0.1, 4))];
}
function hurl(sr, r) { const o = new Float32Array(Math.floor(sr * 0.5)); swish(o, sr, r, { sec: 0.42, f: r.range(650, 1000), g: 1, q: 1.1 }); swish(o, sr, r, { at: 0.05, sec: 0.3, f: r.range(1500, 2200), g: 0.4 }); return [toPeak(edges(o, sr, 0.08, 8))]; }
/** iron on iron: a short bright blow whose partials belong to no scale, and the blade sliding off */
function clash(sr, r) {
  const b = r.range(620, 1150), long = r.range(0.12, 0.42), o = modal(sr, 0.62, [1, 1.58, 2.31, 2.97, 3.83, 5.1, 6.4].map((k, i) => [b * k * r.range(0.97, 1.03), 0.34 / (1 + i * 0.3), long / (1 + i * 0.22)]), [[0.7, 3800, 0.7, 0.012], [0.4, 900, 0.8, 0.02]], r, { start: 3 });
  if (r.chance(0.5)) swish(o, sr, r, { at: 0.02, sec: 0.16, f: r.range(4200, 6000), g: 0.4, q: 3 });
  return [toPeak(edges(o, sr, 0.1, 3))];
}
/** a blow on a shield of wood and hide */
function shield(sr, r) {
  const f = r.range(120, 175), o = modal(sr, 0.35, [[f, 0.8, 0.14], [f * 1.63, 0.5, 0.1], [f * 2.7, 0.3, 0.07], [f * 4.4, 0.16, 0.045]], [[0.8, 700, 0.7, 0.03], [0.3, 2400, 0.8, 0.012]], r, { bend: 0.1, bendT: 0.015, start: 5, drive: 1.3 });
  return [toPeak(o)];
}
/** a great frame of beams: the arm strikes the crossbar, the ropes groan */
function timber(sr, r) {
  const o = new Float32Array(Math.floor(sr * 1)), f = r.range(68, 92);
  mixIn(o, modal(sr, 0.7, [[f, 0.9, 0.34], [f * 1.9, 0.6, 0.24], [f * 3.1, 0.42, 0.16], [f * 5.3, 0.22, 0.09], [f * 8.2, 0.12, 0.06]], [[0.9, 900, 0.6, 0.05], [0.4, 2600, 0.8, 0.02]], r, { bend: 0.06, start: 5, drive: 1.4 }), sr, 0, 1);
  for (let i = 0, at = 0.1; i < 14; i++) { mixIn(o, modal(sr, 0.08, [[r.range(380, 620), 0.2, 0.03], [r.range(900, 1400), 0.12, 0.02]], [[0.2, 1500, 1.5, 0.01]], r), sr, at, 0.24 * (1 - i / 16)); at += r.range(0.018, 0.05); }
  grains(o, sr, r, { n: 14, t0: 0.03, t1: 0.4, f: [700, 3000], ms: [2, 6], g: 0.3 });
  return [toPeak(edges(o, sr, 0.15, 4))];
}
/** horses: six of them in three-beat gallop, turf and harness */
function hooves(sr, r) {
  const n = Math.floor(sr * 2), l = new Float32Array(n), R = new Float32Array(n);
  for (let h = 0; h < 6; h++) {
    const gap = r.range(0.4, 0.46), pan = r(), g = r.range(0.45, 1); let t = r() * 0.3;
    while (t < 1.75) { for (const [d, k] of [[0, 0.7], [0.1, 0.85], [0.19, 1]]) { const x = new Float32Array(Math.floor(sr * 0.16)), f = r.range(75, 120); mixIn(x, modal(sr, 0.12, [[f, 0.8, 0.07], [f * 2.3, 0.4, 0.045]], [[0.9, 520, 0.7, 0.03], [0.2, 2200, 0.8, 0.015]], r, { bend: 0.3, bendT: 0.01, start: 6 }), sr, 0, 1); grains(x, sr, r, { n: 4, t0: 0.01, t1: 0.08, f: [900, 3200], ms: [1, 4], g: 0.35 }); mixIn(l, x, sr, t + d + r.range(-0.01, 0.01), g * k * Math.cos(pan * 1.57)); mixIn(R, x, sr, t + d + r.range(-0.01, 0.01), g * k * Math.sin(pan * 1.57)); } if (r.chance(0.3)) gear(l, sr, r, t, 0.35 * g); t += gap; }
  }
  const k = 0.9 / Math.max(peakOf(l), peakOf(R)); for (const o of [l, R]) { for (let i = 0; i < n; i++) o[i] = Math.tanh(o[i] * k * 1.6) / 1.05; edges(o, sr, 0.3, 8); }
  return [l, R];
}
/** water struck: the slap, the hollow that closes a moment later, drops falling back */
function water(sr, r) {
  const n = Math.floor(sr * 1.5), o = new Float32Array(n);
  burst(o, sr, r, { f0: 2600, f1: 600, sweep: 0.06, g: 1.3, att: 0.004, dec: 0.06 });
  burst(o, sr, r, { at: 0.03, f0: 1500, f1: 700, sweep: 0.3, q: 0.6, kind: 'bp', g: 1.5, att: 0.05, dec: 0.17, wobble: 0.4 });
  burst(o, sr, r, { at: 0.05, f0: 360, f1: 170, sweep: 0.15, g: 1.3, att: 0.03, dec: 0.1 });
  for (let i = 0; i < 26; i++) { const at = 0.08 + 0.95 * Math.pow(r(), 1.3), f = r.range(420, 1500), m = Math.floor(0.06 * sr), i0 = Math.floor(at * sr), g = 0.16 * (1 - at * 0.7) * r(); let ph = 0; for (let j = 0; j < m && i0 + j < n; j++) { const t = j / sr; ph += TAU * f * (1 + 5 * t) / sr; o[i0 + j] += g * Math.sin(ph) * Math.min(1, t / 0.002) * Math.exp(-t / 0.013); } }
  grains(o, sr, r, { n: 60, t0: 0.1, t1: 1.1, f: [1800, 6000], ms: [1, 4], g: 0.18 });
  return [toPeak(edges(o, sr, 0.25, 8))];
}
/** oars: two strokes, the looms against the tholes, the blades in the water */
function oars(sr, r) {
  const n = Math.floor(sr * 2), l = new Float32Array(n), R = new Float32Array(n);
  for (let s = 0; s < 2; s++) for (let i = 0; i < 7; i++) {
    const at = 0.05 + s * 0.86 + r() * 0.07, k = modal(sr, 0.12, [[r.range(190, 300), 0.5, 0.07], [r.range(520, 760), 0.3, 0.05]], [[0.3, 900, 0.8, 0.02]], r), w = new Float32Array(Math.floor(sr * 0.7)), p = r();
    burst(w, sr, r, { f0: 1300, f1: 600, sweep: 0.2, q: 0.6, kind: 'bp', g: 0.5, att: 0.07, dec: 0.1, wobble: 0.5 }); grains(w, sr, r, { n: 7, t0: 0.05, t1: 0.5, f: [900, 3500], ms: [1, 4], g: 0.2 });
    for (const [o, g] of [[l, Math.cos(p * 1.57)], [R, Math.sin(p * 1.57)]]) { mixIn(o, k, sr, at, 0.4 * g); mixIn(o, w, sr, at + 0.05, 0.6 * g); }
  }
  const k = 0.85 / Math.max(peakOf(l), peakOf(R)); for (const o of [l, R]) { for (let i = 0; i < n; i++) o[i] *= k; edges(o, sr, 0.3, 8); }
  return [l, R];
}
/** a landing craft's diesel: uneven strokes through a pipe; loops after a whole number of them */
function motor(sr0, r) {
  const sr = sr0 / 2, n = sr * 2, o = new Float32Array(n), ks = 52, gap = n / ks;
  for (let i = 0; i < ks; i++) { const m = modal(sr, 0.16, [[62, 0.9, 0.1], [124, 0.6, 0.08], [205, 0.4, 0.05], [390, 0.2, 0.035]], [[0.5, 480, 0.8, 0.03]], r, { start: 12 }), g = r.range(0.6, 1), at = Math.floor(i * gap + r.range(0, gap * 0.12)); for (let j = 0; j < m.length; j++) o[(at + j) % n] += g * m[j]; }
  return [toPeak(o, 0.8)];
}
/** an elephant far down the line: breath through a long tube, a note that breaks upwards, hoarse */
function trunk(sr, r) {
  const n = Math.floor(sr * 1.5), o = new Float32Array(n), f1 = svf(sr, 780, 2.2), f2 = svf(sr, 1650, 3), f3 = svf(sr, 2900, 3); let ph = 0, lp = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, u = t / 1.15; lp += 0.02 * (white(r) - lp); const f = (300 + 260 * Math.min(1, u * 3.2) - 120 * Math.max(0, u - 0.55)) * (1 + 0.9 * lp + 0.012 * Math.sin(TAU * 27 * t)); ph += f / sr; const p = ph % 1, saw = Math.tanh(3 * (2 * p - 1)) * (0.8 + 0.2 * Math.sin(Math.PI * ph)), e = u < 1 ? Math.min(1, t / 0.07) * Math.pow(1 - u, 0.45) : 0, x = saw * 0.7 + white(r) * 0.5; o[i] = e * (f1(x) + 0.8 * f2(x) + 0.4 * f3(x)); }
  return [toPeak(edges(o, sr, 0.2, 20))];
}
/** the fray of the older wars: blades and shields, bows, feet; loops */
function frayOld(sr0, r) {
  const sr = sr0 / 2, n = Math.floor(sr * 5), x = Math.floor(sr * 1), l = new Float32Array(n + x), R = new Float32Array(n + x), set = [...Array.from({ length: 4 }, () => clash(sr, r)[0]), ...Array.from({ length: 4 }, () => shield(sr, r)[0]), ...Array.from({ length: 2 }, () => bow(sr, r)[0])];
  for (const d of set) { let a = 0; for (let i = 0; i < d.length; i++) { a += 0.32 * (d[i] - a); d[i] = a; } }
  const put = (d, at, g, rate) => { const p = r(); mixIn(l, d, sr, at, g * Math.cos(p * 1.57), rate); mixIn(R, d, sr, at, g * Math.sin(p * 1.57), rate); };
  for (let t = 0; t < 5.8;) { const i = r.int(0, 9); put(set[i], t, r.range(0.2, 0.7) * (i < 4 ? 0.5 : 1), r.range(0.8, 1.2)); t += r.range(0.02, 0.16); }
  const f = new Float32Array(Math.floor(sr * 0.24)); for (let i = 0; i < 130; i++) { f.fill(0); if (i % 4) foot(f, sr, r, 0, 0.5, true); else gear(f, sr, r, 0, 0.4); put(f, r.range(0, 5.7), r.range(0.3, 0.8), 1); }
  const out = [l, R].map(o => { const d = o.slice(0, n); for (let i = 0; i < x; i++) { const k = i / x; d[i] = d[i] * Math.sin(k * 1.5708) + o[n + i] * Math.cos(k * 1.5708); } return d; });
  const k = 0.8 / Math.max(peakOf(out[0]), peakOf(out[1])); for (const o of out) for (let i = 0; i < n; i++) o[i] *= k;
  return out;
}
/** one die of bone on a wooden board: the hard little body (three modes above 2 kHz), the board under it, two or three
 *  ever quicker hops, over within 0.16 s */
function dieThrow(sr, r) {
  const o = new Float32Array(Math.floor(sr * 0.24)), b = r.range(2050, 2700), w = r.range(225, 290);
  let at = 0.001, gap = r.range(0.034, 0.052), g = 1;
  for (let i = 0, n = r.int(3, 4); i < n; i++) {
    const k = r.range(0.94, 1.07);
    mixIn(o, modal(sr, 0.1, [[b * k, 0.3, 0.022], [b * 1.62 * k, 0.2, 0.015], [b * 2.4 * k, 0.1, 0.009], [w, 0.75, 0.05], [w * 2.3, 0.4, 0.035], [w * 3.9, 0.2, 0.022]], [[0.5, 3600, 0.7, 0.006], [0.3, 500, 0.7, 0.018]], r, { start: 4 }), sr, at, g);
    at += gap; gap *= r.range(0.55, 0.72); g *= r.range(0.4, 0.58);
  }
  return [toPeak(edges(o, sr, 0.03, 3))];
}
/** a card: fibres brushing past (fine grains, rising), then the edge snapping on the table */
function paper(sr, r) {
  const o = new Float32Array(Math.floor(sr * 0.3)), land = r.range(0.1, 0.13);
  for (let i = 0; i < 4; i++) burst(o, sr, r, { at: i * land * 0.2, f0: 1500 + 700 * i, f1: 2600 + 600 * i, sweep: 0.03, q: 0.7, kind: 'bp', g: 0.25 + 0.1 * i, att: 0.012, dec: 0.018 });
  grains(o, sr, r, { n: 46, t0: 0.004, t1: land, f: [2200, 7500], ms: [0.6, 2.5], g: 0.5, thin: 0.8 });
  burst(o, sr, r, { at: land, f0: 3800, f1: 900, sweep: 0.008, g: 0.9, att: 0.0008, dec: 0.009 });
  burst(o, sr, r, { at: land + 0.001, f0: 620, f1: 250, sweep: 0.02, g: 1.1, att: 0.001, dec: 0.022 });
  grains(o, sr, r, { n: 8, t0: land + 0.02, t1: land + 0.1, f: [1800, 5200], ms: [0.6, 2], g: 0.25 });
  return [toPeak(edges(o, sr, 0.06, 6))];
}
const BATTLE = {
  paper: { n: 4, fn: paper },
  musket: { n: 8, fn: musket },
  gun: { n: 4, fn: (sr, r) => cannon(sr, r) },
  tank: { n: 3, fn: (sr, r) => { const [o] = cannon(sr, r, { size: 0.72, crack: 1.9, sec: 2.2 }); mixIn(o, modal(sr, 0.6, [[540, 0.2, 0.4], [867, 0.16, 0.34], [1420, 0.1, 0.25]], [], r), sr, 0.05, 0.22); return [toPeak(o)]; } },
  earth: { n: 5, fn: earth },
  shellS: { n: 3, fn: (sr, r) => burstShell(sr, r, 0.15) },
  shellL: { n: 3, fn: (sr, r) => burstShell(sr, r, 0.95) },
  steps: { n: 3, fn: (sr, r) => column(sr, r, { steps: 6, gap: 0.36, men: 12, drum: true }) },
  charge: { n: 3, fn: (sr, r) => column(sr, r, { steps: 6, gap: 0.19, men: 10, run: true }) },
  flight: { n: 2, fn: (sr, r) => column(sr, r, { steps: 9, gap: 0.17, men: 8, run: true, away: 0.85 }) },
  cloth: { n: 2, fn: cloth },
  fray: { n: 2, fn: fray, half: 1, loop: 5 },
  dieT: { n: 7, fn: dieThrow },
};
const OLDER = {
  bow: { n: 6, fn: bow }, hurl: { n: 3, fn: hurl }, clash: { n: 7, fn: clash }, shield: { n: 4, fn: shield }, timber: { n: 3, fn: timber }, hooves: { n: 2, fn: hooves }, water: { n: 4, fn: water }, oars: { n: 2, fn: oars },
  motor: { n: 1, fn: motor, half: 1, loop: 2 }, trunk: { n: 1, fn: trunk }, frayOld: { n: 2, fn: frayOld, half: 1, loop: 5 },
};
/** what the engine asks for at its start: the battle, the table and the land; the older wars; the orchestra of the calls */
export const KIT = [['land', ...Object.keys(BATTLE)], Object.keys(OLDER), ['timp', 'field', 'ruff', 'horn', 'brass', 'strings', 'swell']];

// === spaces ===
// hall: the orchestra's (a delay, reflections from the sides, then three bands that die at their own speeds)
// land: the open country of the battle (almost no early sound; clusters off a wood's edge, a slope, a ridge; a thin tail)
const HALL = {
  hall: { sec: 3.4, pre: 0.022, low: 3.2, mid: 2.5, top: 1.1, early: 0.5 },        // welt, the menu: a great hall
  stone: { sec: 2.8, pre: 0.014, low: 2.3, mid: 2.3, top: 1.35, early: 0.75 },     // mittelmeer: a theatre of stone
  court: { sec: 3.8, pre: 0.028, low: 3.6, mid: 2.9, top: 0.9, early: 0.4 },       // mesopotamien: a wide court of clay
  wood: { sec: 2.6, pre: 0.016, low: 1.9, mid: 2, top: 0.8, early: 0.6 },          // nordamerika: a wooden church, the forest
};
function hall(H, sr, r) {
  const n = Math.floor(sr * H.sec), pre = Math.floor(H.pre * sr);
  return [0, 1].map(c => {
    const d = new Float32Array(n), kl = 1 - Math.exp(-TAU * 320 / sr), kh = 1 - Math.exp(-TAU * 2600 / sr), kk = 1 - Math.exp(-TAU * 7000 / sr);
    let a = 0, b = 0, s = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr, w = white(r), on = Math.min(1, t / 0.045);
      a += kl * (w - a); b += kh * (w - b); s += kk * (w - s);
      d[i] = on * (2.2 * a * Math.exp(-6.9 * t / H.low) + (b - a) * Math.exp(-6.9 * t / H.mid) + 0.8 * (s - b) * Math.exp(-6.9 * t / H.top));
    }
    let ms = 8 + 5 * r() + c * 4;
    for (let j = 0; j < 12; j++) { const at = pre + Math.floor(sr * ms / 1000), g = H.early * (r() < 0.5 ? -1 : 1) * Math.exp(-ms / 55); for (let k = 0; k < 9; k++) d[at + k] += g * 0.28 * Math.sin(Math.PI * (k + 0.5) / 9); ms += 5 + 12 * r(); }
    return edges(d, sr, 0.2, 1);
  });
}
function land(sr, r) {
  const n = Math.floor(sr * 2.6), shared = [[0.06, 0.5, 0.02, 3000], [0.17, 0.42, 0.035, 1700], [0.34, 0.36, 0.05, 1000], [0.58, 0.26, 0.07, 650], [0.95, 0.15, 0.1, 420]];
  return [0, 1].map(c => {
    const d = new Float32Array(n);
    for (const [at, g, w, cut] of shared) burst(d, sr, r, { at: at * r.range(0.9, 1.12) + c * 0.006, f0: cut, f1: cut * 0.6, sweep: w, g: g * 1.1, att: w * 0.4, dec: w });
    burst(d, sr, r, { at: 0.012, f0: 1900, f1: 260, sweep: 0.5, g: 0.2, att: 0.03, dec: 0.42, wobble: 0.5 });
    return edges(d, sr, 0.4, 2);
  });
}
const SPACE = { ...Object.fromEntries(Object.entries(HALL).map(([k, H]) => [k, (sr, r) => hall(H, sr, r)])), land };
export const SPACES = Object.keys(SPACE);

// === table ===
export const SUSTAINED = Object.keys(SUS), PLUCKED = Object.keys(PLUCK), DRUMS = Object.keys(DRUM);
export const rangeOf = (name) => { const s = SUS[name] || PLUCK[name]; return s ? [s.lo, s.hi] : null; };
const zones = (S, step) => { const out = []; for (let m = S.lo + 2; m < S.hi + step / 2; m += step) out.push(m); return out; };
/** every piece of work for these names */
export function jobs(names) {
  const out = [];
  for (const n of names) {
    const c = SUS[n] ? zones(SUS[n], STEP).length : PLUCK[n] ? zones(PLUCK[n], PSTEP).length : DRUM[n] ? DRUM[n].n : BATTLE[n] ? BATTLE[n].n : OLDER[n] ? OLDER[n].n : SPACE[n] ? 1 : 0;
    if (!c) throw new Error('nothing is called ' + n);
    for (let i = 0; i < c; i++) out.push(n + '/' + i);
  }
  return out;
}
/** one piece, always the same for the same name and rate */
export function bake(job, sr) {
  const [name, idx] = job.split('/'), i = Number(idx), r = rng(hash(job));
  if (SUS[name]) return sustain(SUS[name], zones(SUS[name], STEP)[i], sr, r);
  if (PLUCK[name]) return pluck(PLUCK[name], zones(PLUCK[name], PSTEP)[i], sr, r);
  if (DRUM[name]) return { data: [toPeak(DRUM[name].fn(sr, r))], sr: DRUM[name].half ? sr / 2 : sr, root: 0, loop: null };
  if (SPACE[name]) return { data: SPACE[name](sr, r), sr, root: 0, loop: null };
  const B = BATTLE[name] || OLDER[name];
  return { data: B.fn(sr, r), sr: B.half ? sr / 2 : sr, root: 0, loop: B.loop ? [0, B.loop] : null };
}
