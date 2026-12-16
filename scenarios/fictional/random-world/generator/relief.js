// relief.js -- the land of a world that was drawn by chance (server/wild.py): from its raster of heights, a byte for every three quarters
// of a unit, to all that the board wants to know of a land (gfx/terrain.js loadShape, where the other maps have pictures):
//
//   map.relief.data ─▶ laid out finer (a smooth curve through the samples) ─▶ + noise: the coast frays, the slopes break up
//        ─▶ up       the height at every texel, the sea below nothing
//        ─▶ coast    the signed distance to the shore, 128 on the line, half a unit each way
//        ─▶ light    light from the north-west on the great forms and the small ones, 128: level ground
//   groundOf(map) ─▶ (x, z) ─▶ the ground there (gfx/ground.js KIND): its cell's, the cells' edges broken up by a little noise
//
// The world is the server's, whole: what is added here is only the paint's grain, the same every time. No DOM.
//
// === noise === layers === ground ===

const SQ3 = Math.sqrt(3);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// === noise ===
/** a small generator of numbers in 0..1 (mulberry32) */
function dice(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** a lattice gw x gh laid out on w x h texels: texel i stands at (i + 0.5) / k + from lattice steps. curve: its four neighbours' weights for a place between two of them */
function layOut(lat, gw, gh, w, h, step, from, curve) {
  const along = (n, m) => {
    const at = new Int32Array(n * 4), wt = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) * step + from, f = Math.floor(t), c = curve(t - f); for (let q = 0; q < 4; q++) { at[i * 4 + q] = clamp(f - 1 + q, 0, m - 1); wt[i * 4 + q] = c[q]; } }
    return [at, wt];
  };
  const [ax, wx] = along(w, gw), [az, wz] = along(h, gh), wide = new Float32Array(w * gh), out = new Float32Array(w * h);
  for (let j = 0; j < gh; j++) for (let i = 0, o = j * gw, m = 0; i < w; i++, m += 4) wide[j * w + i] = lat[o + ax[m]] * wx[m] + lat[o + ax[m + 1]] * wx[m + 1] + lat[o + ax[m + 2]] * wx[m + 2] + lat[o + ax[m + 3]] * wx[m + 3];
  for (let j = 0; j < h; j++) {
    const [a, b, c, d] = [0, 1, 2, 3].map(q => az[j * 4 + q] * w), [p, q, r, s] = [0, 1, 2, 3].map(n => wz[j * 4 + n]), o = j * w;
    for (let i = 0; i < w; i++) out[o + i] = wide[a + i] * p + wide[b + i] * q + wide[c + i] * r + wide[d + i] * s;
  }
  return out;
}
const round = f => [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6];                     // the calmest curve: for noise
const through = f => { const g = f * f, h = g * f; return [(-h + 2 * g - f) / 2, (3 * h - 5 * g + 2) / 2, (-3 * h + 4 * g + f) / 2, (h - g) / 2]; };      // meets every sample: for the heights
/** smooth noise on w x h texels, about -1..1, `size` texels a wave */
function noise(w, h, size, seed) {
  const gw = Math.ceil(w / size) + 4, gh = Math.ceil(h / size) + 4, rnd = dice(seed), lat = Float32Array.from({ length: gw * gh }, () => rnd() * 4.2 - 2.1);
  return layOut(lat, gw, gh, w, h, 1 / size, 1, round);
}

// === layers ===
const PIECE = 150000;      // texels between two pauses
/** the land on w x h texels, k a unit, the first one `margin` units outside the board's first cell -> {w, h, up, coast, light}; pause: the page's turn between two pieces */
export async function layers(map, w, h, k, margin, pause = () => {}) {
  const r = map.relief, raw = atob(r.data), seed = map.seed >>> 0, lat = new Float32Array(r.w * r.h), n = w * h;
  for (let i = 0; i < lat.length; i++) lat[i] = raw.charCodeAt(i) / 255 * (r.high - r.low) + r.low;
  const up = layOut(lat, r.w, r.h, w, h, 1 / k / r.step, (r.edge - margin) / r.step, through); await pause();
  const a = noise(w, h, 2.3 * k, seed + 1); await pause(); const b = noise(w, h, 1.05 * k, seed + 2); await pause(); const c = noise(w, h, 0.5 * k, seed + 3); await pause();
  for (let i = 0; i < n; i++) {
    if (i % PIECE === PIECE - 1) await pause();
    const v = up[i]; if (v < -0.5) continue;
    const near = 1 - Math.min(1, Math.abs(v) / 0.3), high = v > 0.45 ? Math.min(1.4, v - 0.45) : 0, ridge = 0.55 - Math.abs(a[i]), spur = 0.5 - Math.abs(b[i]);
    up[i] = v + near * (a[i] * 0.07 + b[i] * 0.042 + c[i] * 0.018) + high * (ridge * 0.34 + spur * 0.2 + c[i] * 0.07) + (v > 0 ? (a[i] * 0.02 + b[i] * 0.015) * (1 - near) : 0);
  }
  const coast = new Uint8Array(n).fill(0), light = new Uint8Array(n).fill(128), far = Math.max(1, Math.round(k * 0.45));
  for (let j = 0; j < h; j++) for (let i = 0, m = j * w; i < w; i++, m++) {
    if (m % PIECE === PIECE - 1) await pause();
    const v = up[m]; if (v < -0.5) continue;
    const l = i ? m - 1 : m, q = i < w - 1 ? m + 1 : m, o = j ? m - w : m, u = j < h - 1 ? m + w : m, gx = (up[q] - up[l]) * k / 2, gz = (up[u] - up[o]) * k / 2;
    coast[m] = clamp(127.5 + 255 * v / Math.max(0.12, Math.hypot(gx, gz)), 0, 255);
    if (v <= -0.1) continue;
    const L = m - Math.min(i, far), Q = m + Math.min(w - 1 - i, far), O = m - Math.min(j, far) * w, N = m + Math.min(h - 1 - j, far) * w, wide = (up[Q] - up[L] + up[N] - up[O]) / (2 * far / k);
    const s = (gx + gz) * 0.8 + wide * 1.9;                // rises to the south-east: turned to the light
    light[m] = clamp(128 + 92 * s / Math.sqrt(1 + s * s * 0.9), 8, 250);
  }
  return { w, h, up, coast, light };
}

// === ground ===
/** (x, z) -> the kind of ground at a place on land, as a number of gfx/ground.js KIND; out at sea the nearest land's */
export function groundOf(map) {
  const { cols, rows } = map, kinds = map.relief.kinds, cell = new Uint8Array(cols * rows), seed = map.seed >>> 0, n = 64, rnd = dice(seed + 9), tile = Float32Array.from({ length: n * n }, () => rnd() - 0.5);
  for (let i = 0; i < cell.length; i++) {
    let k = kinds[i];
    for (let d = 1; k === '.' && d < 3; d++) for (let dr = -d; dr <= d && k === '.'; dr++) for (let dc = -d; dc <= d && k === '.'; dc++) { const c = i % cols + dc, r = Math.floor(i / cols) + dr; if (c >= 0 && r >= 0 && c < cols && r < rows) k = kinds[r * cols + c]; }
    cell[i] = k === '.' ? 0 : +k;
  }
  const toss = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, at = (p, q) => tile[((j + q) & 63) * n + ((i + p) & 63)]; return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b; };
  return (x, z) => {
    const fray = (p, q) => 1.5 * toss(x * 2.9 + p, z * 2.9 + q);          // the finest: one kind passes into the other in specks
    const px = x + fray(5, 41) + 2.4 * toss(x * 0.5 + 70, z * 0.5 + 70) + 1.1 * toss(x * 1.3 + 7, z * 1.3 + 17), pz = z + fray(23, 11) + 2.4 * toss(x * 0.5 + 91, z * 0.5 + 113) + 1.1 * toss(x * 1.3 + 31, z * 1.3 + 3), r0 = Math.round(pz / 1.5);
    let best = 0, bd = 1e9;
    for (let r = r0 - 1; r <= r0 + 1; r++) { const c = Math.round(px / SQ3 - 0.5 * (r & 1)); if (r < 0 || c < 0 || r >= rows || c >= cols) continue; const d = (SQ3 * (c + 0.5 * (r & 1)) - px) ** 2 + (1.5 * r - pz) ** 2; if (d < bd) { bd = d; best = cell[r * cols + c]; } }
    return best;
  };
}
