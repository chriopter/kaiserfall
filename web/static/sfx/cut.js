// What the worker does besides baking (bake.js), so that the page never goes through samples:
//   bake(job, sr)   the takes of the battle cut where nothing is left to hear: a source that plays silence costs as much as one
//                   that is heard (the orchestra's samples stay whole)
//   the decisive moments' own material (punch.js)
//   answer(what)    what a space gives back to a sound, as a ConvolverNode would (engine.js, freeze())
import * as B from './bake.js?v=28';
import { PUNCH, punch } from './punch.js?v=28';
import { fft } from './core.js?v=28';

/** ends where but `rest` of the energy is left */
function cut(data, sr, rest) {
  const f = Math.round(sr * 0.03);
  let all = 0, e = 0, n = data[0].length;
  for (const d of data) for (const v of d) all += v * v;
  while (n > 0 && e < all * rest) { n--; for (const d of data) e += d[n] * d[n]; }
  n = Math.min(data[0].length, n + f);
  return data.map(d => { const o = d.slice(0, n); for (let i = 0; i < f; i++) o[n - 1 - i] *= i / f; return o; });
}

const SHORT = new Set(B.KIT.slice(0, 2).flat().filter(n => n !== 'land'));
/** every piece of work for these names, of bake.js and of punch.js; KIT: what the engine asks for, the decisive moments first */
export const jobs = (names) => names.flatMap(n => PUNCH[n] ? Array.from({ length: PUNCH[n].n }, (_, i) => n + '/' + i) : B.jobs([n]));
export const KIT = [['land', 'timp', 'field', ...Object.keys(PUNCH)], ...B.KIT.map(part => part.filter(n => !['land', 'timp', 'field'].includes(n)))];
export function bake(job, sr) {
  if (PUNCH[job.split('/')[0]]) return punch(job, sr);
  const b = B.bake(job, sr);
  if (b.loop || !SHORT.has(job.split('/')[0])) return b;
  return { ...b, data: cut(b.data, b.sr, 1e-5) };
}

const spaces = new Map();                   // 'name/size' -> its response's spectrum, for a transform of that size
/** {data: the dry sound, ir: the space's response, space: its name, sr, by: the answer at 1/by of the rate (the land gives back nothing above 5 kHz)} */
export function answer({ data, ir, space, sr, by }) {
  const len = data[0].length + ir[0].length;
  let n = 1; while (n < len) n <<= 1;
  const key = space + '/' + n, q = n / by;
  if (!spaces.has(key)) {
    let e = 0; for (const d of ir) for (const v of d) e += v * v;
    const k = 0.00125 * 44100 / sr / Math.max(0.000125, Math.sqrt(e / ir.length / ir[0].length));       // as loud as the node makes it
    spaces.set(key, ir.map(d => { const re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < d.length; i++) re[i] = d[i] * k; fft(re, im); return [re, im]; }));
  }
  const out = spaces.get(key).map(([hr, hi], c) => {
    const re = new Float64Array(n), im = new Float64Array(n), a = new Float64Array(q), b = new Float64Array(q);
    re.set(data[c] || data[0]); fft(re, im);
    // the product, of its spectrum only what the lower rate can hold
    for (let i = 0; i < q; i++) { const j = i < q / 2 ? i : n - q + i; a[i] = (re[j] * hr[j] - im[j] * hi[j]) / by; b[i] = (re[j] * hi[j] + im[j] * hr[j]) / by; }
    fft(a, b, true);
    return Float32Array.from(a.subarray(0, Math.ceil(len / by)));
  });
  return { data: cut(out, sr / by, 1e-4), sr: sr / by };
}
