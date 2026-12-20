// The material of the decisive moments (an attack, how it went, a conquest, a continent, the victory), computed once in the
// worker like the rest (bake.js; apart from it because the rendered music hangs on bake.js, tools/music.mjs).
//
//   snap    the first three milliseconds: what makes a blow near, 2 to 5 kHz
//   blow    powder: a crack, a body that falls from 420 to 170 Hz within 70 ms, a short low support, grit; over in a quarter second
//   steel   before powder: blade on shield: the rim's modes, the board behind it, the same body
//   thud    it went wrong: the same weight without an edge, falling, gone in 130 ms
//   plate   a small cymbal held at once by the hand
//   trumpet bright brass: the harmonics open within 40 ms (the blare) and stay open far above the orchestra's horns
//
// === bits === takes === table ===
import { rng, mtof, clamp } from './core.js?v=28';

// === bits ===
const TAU = 2 * Math.PI;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** a two-pole band or high pass, sample by sample */
function band(sr, f, q, high = false) {
  const g = Math.tan(Math.PI * Math.min(f, sr * 0.45) / sr), k = 1 / q, a = 1 / (1 + g * (g + k));
  let s1 = 0, s2 = 0;
  return (x) => { const hp = (x - (g + k) * s1 - s2) * a, bp = g * hp + s1, lp = g * bp + s2; s1 = g * hp + bp; s2 = g * bp + lp; return high ? hp : bp * k; };
}
/** noise through a band: up within `att`, then falling by `dec` */
function hiss(o, sr, r, { at = 0, f = 3000, q = 0.8, g = 1, att = 0.0003, dec = 0.003, high = false }) {
  const b = band(sr, f, q, high), i0 = Math.floor(at * sr), n = Math.min(o.length - i0, Math.ceil(sr * (att + dec * 8)));
  for (let i = 0; i < n; i++) { const t = i / sr; o[i0 + i] += g * b(r() * 2 - 1) * Math.min(1, t / att) * Math.exp(-Math.max(0, t - att) / dec); }
}
/** a tone that falls from f0 to f1 (time constant `fall`) and dies by `dec`; its second and third harmonic carry it on small speakers */
function fall(o, sr, { at = 0, f0 = 420, f1 = 170, fall: s = 0.025, g = 1, dec = 0.06, h2 = 0.35, h3 = 0.15, att = 0.0012 }) {
  const i0 = Math.floor(at * sr); let p = 0;
  for (let i = i0; i < o.length; i++) { const t = (i - i0) / sr; p += TAU * (f1 + (f0 - f1) * Math.exp(-t / s)) / sr; const e = Math.min(1, t / att) * Math.exp(-t / dec); if (t > dec * 9) break; o[i] += g * e * (Math.sin(p) + h2 * Math.sin(2 * p) * e + h3 * Math.sin(3 * p) * e * e); }
}
const squash = (o, d) => { for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * d) / d; return o; };
function done(o, sr, tail = 0.02) { let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); const n = Math.floor(tail * sr); for (let i = 0; i < o.length; i++) o[i] *= 0.95 / m * Math.min(1, (o.length - 1 - i) / n); return o; }
const vary = (r, v, k = 0.06) => v * r.range(1 - k, 1 + k);

// === takes ===
function snap(sr, r) { const o = new Float32Array(Math.floor(sr * 0.03)); hiss(o, sr, r, { f: vary(r, 3400, 0.15), q: 0.6, g: 1, dec: 0.0016 }); hiss(o, sr, r, { f: 5200, q: 0.7, g: 0.35, dec: 0.0028 }); return done(o, sr, 0.005); }
function blow(sr, r) {
  const o = new Float32Array(Math.floor(sr * 0.3));
  hiss(o, sr, r, { f: vary(r, 3300, 0.1), q: 0.55, g: 5, dec: 0.0034 });
  hiss(o, sr, r, { at: 0.001, f: vary(r, 1700), q: 0.7, g: 2.8, dec: 0.013 });
  fall(o, sr, { f0: vary(r, 430), f1: vary(r, 172), g: 0.85, dec: 0.048 });
  fall(o, sr, { f0: 130, f1: 72, fall: 0.02, g: 0.26, dec: 0.05, h2: 0.2, h3: 0 });
  squash(o, 1.6);
  for (let i = 0; i < 9; i++) hiss(o, sr, r, { at: r.range(0.03, 0.16), f: r.range(1600, 4200), q: 2, g: r.range(0.08, 0.24), dec: r.range(0.002, 0.006) });      // what comes down again
  return done(o, sr, 0.06);
}
function steel(sr, r) {
  const o = new Float32Array(Math.floor(sr * 0.3)), p = r.range(0.9, 1.12);
  hiss(o, sr, r, { f: 3600 * p, q: 0.6, g: 4, dec: 0.003 });
  for (const [f, g, d] of [[705, 0.3, 0.05], [1180, 0.26, 0.04], [2140, 0.26, 0.034], [3370, 0.2, 0.026], [4620, 0.1, 0.018]]) { const w = TAU * vary(r, f * p, 0.03) / sr, a = r() * TAU; for (let i = 0; i < o.length; i++) { const t = i / sr; o[i] += g * Math.sin(a + w * i) * Math.min(1, t / 0.0005) * Math.exp(-t / d); } }
  hiss(o, sr, r, { at: 0.0015, f: 620 * p, q: 1.1, g: 2, dec: 0.018 });                                   // the board
  fall(o, sr, { f0: vary(r, 360), f1: vary(r, 185), g: 0.85, dec: 0.045, h2: 0.4 });
  squash(o, 1.5);
  return done(o, sr, 0.06);
}
function thud(sr, r) {
  const o = new Float32Array(Math.floor(sr * 0.2));
  hiss(o, sr, r, { f: vary(r, 430), q: 0.8, g: 2, att: 0.002, dec: 0.022 });
  fall(o, sr, { f0: vary(r, 290), f1: vary(r, 138), fall: 0.05, g: 0.8, dec: 0.045, h2: 0.5, h3: 0.2, att: 0.003 });
  return done(squash(o, 1.8), sr, 0.05);
}
function plate(sr, r) { const o = new Float32Array(Math.floor(sr * 0.6)); for (const [f, g] of [[3100, 0.5], [4700, 0.8], [7200, 0.7]]) hiss(o, sr, r, { f: vary(r, f), q: 2.2, g, att: 0.0008, dec: 0.085 }); hiss(o, sr, r, { f: 4000, q: 0.7, g: 1, dec: 0.004, high: true }); return done(o, sr, 0.1); }
/** a note of three players: each harmonic swells later the higher it is, then all settle a little */
function trumpet(midi, sr, r) {
  const n = Math.floor(sr * 1.9), o = new Float32Array(n), f0 = mtof(midi), K = Math.min(26, Math.floor(8200 / f0));
  for (const cents of [-5, 1, 6]) {
    const f = f0 * Math.pow(2, cents / 1200), late = r.range(0, 0.008), vib = r.range(4.8, 5.6), a0 = r() * TAU;
    for (let k = 1; k <= K; k++) {
      const F = f * k, body = 1 + 1.1 * Math.exp(-(((F - 1250) / 520) ** 2)) + 0.8 * Math.exp(-(((F - 2500) / 700) ** 2)), g = body * Math.pow(k, -0.45) / (1 + (F / 4300) ** 3), open = 0.006 + 0.0022 * k, p0 = r() * TAU;
      let p = p0, w = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr - late; if (t < 0) continue;
        if ((i & 15) === 0) w = TAU * F / sr * (1 - 0.018 * Math.exp(-t / 0.018) + 0.0035 * Math.sin(a0 + TAU * vib * t) * Math.min(1, Math.max(0, t - 0.25) / 0.4));
        p += w;
        const up = t < open * 4 ? 1 - Math.exp(-t / open) : 1, settle = 1 - clamp(0.05 * (k - 1), 0, 0.5) * (1 - Math.exp(-Math.max(0, t - 0.07) / 0.12));
        o[i] += g * up * settle * Math.sin(p);
      }
    }
  }
  hiss(o, sr, r, { f: 1900, q: 0.7, g: 1.2, att: 0.002, dec: 0.012 });                                    // the tongue
  return done(o, sr, 0.05);
}

// === table ===
const ROOTS = [57, 61, 65, 69, 73, 77, 81];
export const PUNCH = { snap: { n: 4, fn: snap }, blow: { n: 5, fn: blow }, steel: { n: 5, fn: steel }, thud: { n: 4, fn: thud }, plate: { n: 2, fn: plate }, trumpet: { n: ROOTS.length } };
export function punch(job, sr) {
  const [name, i] = job.split('/'), r = rng(hash(job));
  return { data: [name === 'trumpet' ? trumpet(ROOTS[i], sr / 2, r) : PUNCH[name].fn(sr, r)], sr: name === 'trumpet' ? sr / 2 : sr, root: name === 'trumpet' ? ROOTS[i] : 0, loop: null };
}
