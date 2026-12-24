// The land: ONE smooth relief mesh for the whole map (no hexagon is visible in it), painted by the shader of
// gfx/ground.js: the land's relief, the owners' colours over it, narrow borders, light and shadow. Plus the
// vegetation, rocks and villages standing on it. (The sea is gfx/water.js.)
//
//   hex cells ──▶ fields on a fine raster (4 texels per world unit), worked out beside the page (gfx/land.js ─▶ core/land, Rust):
//        land      the real coast (maps/ground/<id>.webp, tools/build_ground.py: how much of a texel is land, and how
//                  high); without the picture the cells' land mask, blurred and cut
//        share     how much each territory weighs around a point: the cells in reach, the nearer the more; the heaviest one owns the point,
//                  and where two weigh the same runs the border, a curve between the texels too. Neighbours never
//                  carry the same one of four colours, so four channels hold every territory's share
//                  Land in no territory (the country around a regional map's theatre) is what the four leave over
//        id        per channel the territory that is meant there (the nearest one of that colour)
//        dist      distance to the next other territory, to the coast (inland), to the land (at sea)
//   fields ──▶ heights (there as well): sea bed -> beach -> mountains (the real heights, a little noise), level where a fort and
//              its troops stand
//   mesh: a grid of 0.7 units over land and shallows; every triangle carries its three points' ground kinds
//         (grass, wood, jungle, steppe, desert, rock, snow, beach), blended across the triangle
//   shader (gfx/ground.js): the owner's band from the `dist` field and a palette texture (owner colour, glow, shade per
//         territory), so a turn changes 2 x 256 texels, never the mesh
//
// Nothing here knows the board size: everything derives from G.SQ3, G.COLS, G.ROWS and the territories' cells.
//
// === fields ===  === height ===  === mesh and shader ===  === things on the land ===
import * as THREE from '../vendor/three.module.min.js';
import { KIND, OUTLAND, groundMaterial, detailUniforms } from './ground.js?v=1';
import { clamp, smooth, hash2, fbm, vnoise, modelMaterial, shadowMesh } from './geo.js?v=15';
import { landOf } from './land.js';
import { plants } from './plants.js?v=1';
import { groundOf, layers } from '../maps/relief.js?v=1';

// the maps that lie somewhere on earth; a fictional one with a `theme` has its land drawn for it (tools/build_fiction.py); any
// other (the tutorial's) is drawn from its cells
const REAL = ['welt', 'weltkrieg', 'mittelmeer', 'mesopotamien', 'streitende', 'alexander', 'hammurabi', 'kadesch', 'reichskrise', 'maurya', 'heraclius', 'kreuzzug', 'nordamerika', 'kosovo', 'bauernkrieg', 'odyssee', 'polo', 'zhenghe', 'europa1939', 'vietnam', 'dreissig', 'ibnbattuta', 'napoleon', 'xuanzang', 'sezession', 'imjin', 'peloponnes', 'mongolen', 'emukrieg'];
/** the real land under a map (tools/build_ground.py): {land: how much of each texel, high: 0..1} in the size of the fields;
 *  near, far: the textures of the board's paint and of the world around it (null: the whole earth); shore(u, v): the fine
 *  coast, 0..255, 128 on the line; coast, light: the same picture as numbers, nw x nh; or null without the pictures.
 *  The last map's is kept: the film beside the game shows the same land. Each board has textures of its own, it gives them back */
let shape = { key: '' };
async function loadShape(id, w, h, around, theme, map) {
  const wild = !!map?.relief;                      // a world drawn by chance: its heights came with the map
  if (!REAL.includes(id) && !theme || typeof document === 'undefined') return null;
  const key = [id, w, h, around].join();
  if (shape.key !== key) shape = { key, read: wild ? layShape(map, w, h) : readShape(id, w, h, around) };
  const s = await shape.read, paint = img => { const t = wild ? new THREE.DataTexture(img, s.nw, s.nh) : new THREE.Texture(img); if (wild) { t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; } t.flipY = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return s && { ...s, near: paint(s.near), far: s.far && paint(s.far) };
}
async function readShape(id, w, h, around) {
  const load = async name => { const img = new Image(); img.src = new URL(`../maps/ground/${name}.webp${new URL(import.meta.url).search}`, import.meta.url).href; await img.decode(); return img; };
  const read = img => { const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data; };
  try {
    const [base, near, far] = await Promise.all([load(id), load(id + '-nah'), around ? load(id + '-fern') : null]);
    if (base.width !== w || base.height !== h) return null;
    const px = read(base); await breath(); const land = new Float32Array(w * h), high = new Float32Array(w * h);
    for (let k = 0; k < w * h; k++) { land[k] = px[k * 4 + 3] / 255; high[k] = px[k * 4] / 255; }
    const fine = read(near); await breath(); const nw = near.width, nh = near.height, coast = new Uint8Array(nw * nh), light = new Uint8Array(nw * nh);
    for (let k = 0; k < nw * nh; k++) { coast[k] = fine[k * 4 + 3]; light[k] = fine[k * 4]; }
    const shore = (u, v) => {
      const x = clamp(u * nw - 0.5, 0, nw - 1.001), y = clamp(v * nh - 0.5, 0, nh - 1.001), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = j * nw + i;
      return (coast[k] * (1 - a) + coast[k + 1] * a) * (1 - b) + (coast[k + nw] * (1 - a) + coast[k + nw + 1] * a) * b;
    };
    return { land, high, shore, coast, light, nw, nh, near, far };
  } catch (e) { console.info('the real land is not drawn:', e.message); return null; }
}

/** the same of a world drawn by chance (server/wild.py): maps/relief.js lays its heights out; near: the picture's bytes; kind(x, z): the ground there */
async function layShape(map, w, h) {
  const F = 2, R = 4, nw = w * F, nh = h * F, { up, coast, light } = await layers(map, nw, nh, R * F, 14, breath), land = new Float32Array(w * h), high = new Float32Array(w * h), px = new Uint8Array(nw * nh * 4);
  for (let k = 0; k < nw * nh; k++) { px[k * 4] = px[k * 4 + 1] = px[k * 4 + 2] = light[k]; px[k * 4 + 3] = coast[k]; }
  await breath();
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const q = j * F * nw + i * F, all = [q, q + 1, q + nw, q + nw + 1];
    land[k] = all.reduce((s, o) => s + coast[o], 0) / 1020; high[k] = (clamp(all.reduce((s, o) => s + up[o], 0) / 4, 0, 3.7) / 3.7) ** (1 / 1.7);
  }
  const shore = (u, v) => {
    const x = clamp(u * nw - 0.5, 0, nw - 1.001), y = clamp(v * nh - 0.5, 0, nh - 1.001), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = j * nw + i;
    return (coast[k] * (1 - a) + coast[k + 1] * a) * (1 - b) + (coast[k + nw] * (1 - a) + coast[k + nw + 1] * a) * b;
  };
  return { land, high, shore, coast, light, nw, nh, near: px, far: null, kind: groundOf(map) };
}

const SLICE = 8;
/** a land always glows a little in its owner's colour */
export const GLOW = 0.06;
/** the page's turn. A message, not a timer: timers wait 4 ms each, and a second in a tab behind */
const breath = () => new Promise(done => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); done(); }; c.port2.postMessage(0); });

/** -> {group, groundAt(x, z) -> {tid (null: the sea, -1: land in no territory), y}, tidAt, pick(ray) -> tid | null, spots(t), raster (the land for the minimap),
 *      field: {tex, org, size, near, far} (for the sea), setOwner(i, color), setState(i, glow, dim), flush(), setBand(w), setLevel(l), S, W, D, dispose()} */
export async function buildTerrain(G, state) {
  // in slices: after SLICE ms the page has its turn (a film beside the running game builds its land this way)
  let since = performance.now();
  const due = () => performance.now() - since > SLICE, pause = async () => { await breath(); since = performance.now(); };
  const T0 = Date.now();
  const SQ3 = G.SQ3, COLS = G.COLS, ROWS = G.ROWS, W = SQ3 * COLS, D = 1.5 * ROWS, nT = state.terr.length;

  // === fields ===
  const M = 14, R = 4, x0 = -M, z0 = -M, fw = Math.ceil((W + 2 * M) * R), fh = Math.ceil((D + 2 * M) * R), n = fw * fh;
  const OUT = nT, round = COLS * Math.abs((G.cellLatLon?.(1, 0).lon ?? 0) - (G.cellLatLon?.(0, 0).lon ?? 0)) > 350;   // round: the whole earth, nothing lies around it
  const theme = G.MAP_DATA?.theme || null, real = await loadShape(G.MAP, fw, fh, !round && theme?.around !== false, theme, G.MAP_DATA);
  // the cells as a grid, as far as the margin reaches
  const PAD = 10, gw = COLS + 2 * PAD, gh = ROWS + 2 * PAD, cellTid = new Int16Array(gw * gh).fill(-1);
  let nCells = 0;
  const inert = theme && new Set(Array.from({ length: G.MAP_DATA.inert.length / 2 }, (_, i) => G.MAP_DATA.inert[2 * i] + ',' + G.MAP_DATA.inert[2 * i + 1]));
  if (real && !round) for (let r = -PAD; r < ROWS + PAD; r++) for (let c = -PAD; c < COLS + PAD; c++) {        // real land that is no territory's: a cell of the country around
    if (theme && r >= 0 && c >= 0 && r < ROWS && c < COLS && !inert.has(c + ',' + r)) continue;                  // (a drawing says itself which cells those are)
    const i = Math.floor((SQ3 * (c + 0.5 * (r & 1)) - x0) * R), j = Math.floor((1.5 * r - z0) * R);
    if (i >= 0 && j >= 0 && i < fw && j < fh && real.land[j * fw + i] > 0.5) cellTid[(r + PAD) * gw + c + PAD] = OUT;
  }
  for (const t of state.terr) for (const [c, r] of t.cells) { cellTid[(r + PAD) * gw + c + PAD] = t.id; nCells++; }
  // the mesh lies over the fields in squares of STEP; forts and figures are S large
  const STEP = 0.7, mx = Math.ceil((W + 2 * M) / STEP), mz = Math.ceil((D + 2 * M) / STEP), S = clamp(Math.sqrt(nCells / Math.max(1, nT)) / 2.6, 1.1, 2.3);
  // who holds how much of a texel (four shares, ids; what is missing to 1 is the country around), the fields' picture, how far every texel lies from the coast
  // (sF, inland positive) and from the border (dB), the land for the minimap, the mesh's heights: gfx/land.js
  const { fieldPx, idPx, sharePx, whose, light: lit, sF, dB, hN, sN } = await landOf({ fw, fh, R, x0, z0, cols: COLS, rows: ROWS, pad: PAD, lands: nT, round, size: S, step: STEP, mx, mz, cells: cellTid, seats: Float64Array.from(state.terr.flatMap(t => [t.x, t.z])), real });
  const raster = { w: fw, h: fh, R, x0, z0, tid: whose, light: lit };
  const fieldTex = new THREE.DataTexture(fieldPx, fw, fh); fieldTex.minFilter = fieldTex.magFilter = THREE.LinearFilter; fieldTex.needsUpdate = true;
  const idTex = new THREE.DataTexture(idPx, fw, fh); idTex.minFilter = idTex.magFilter = THREE.NearestFilter; idTex.needsUpdate = true;
  const shareTex = new THREE.DataTexture(sharePx, fw, fh); shareTex.minFilter = shareTex.magFilter = THREE.LinearFilter; shareTex.needsUpdate = true;
  const org = new THREE.Vector2(x0, z0), size = new THREE.Vector2(fw / R, fh / R);
  const bil = (f, x, z) => {                            // a field at a world point
    const u = clamp((x - x0) * R - 0.5, 0, fw - 1.001), v = clamp((z - z0) * R - 0.5, 0, fh - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * fw + i;
    return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + fw] * (1 - a) + f[k + fw + 1] * a) * b;
  };
  const dry = (x, z) => real ? real.shore((x - x0) * R / fw, (z - z0) * R / fh) >= 127.5 : bil(sF, x, z) >= 0;        // the shore as the picture holds it
  // the territory of a point (null: the sea, -1: the country around), by the same shares the shader paints: what is pointed at is what is seen
  const tidAt = (x, z) => {
    const u = (x - x0) * R, v = (z - z0) * R;
    if (u < 0 || v < 0 || u >= fw || v >= fh || !dry(x, z)) return null;
    const uu = clamp(u - 0.5, 0, fw - 1.001), vv = clamp(v - 0.5, 0, fh - 1.001), i = Math.floor(uu), j = Math.floor(vv), a = uu - i, b = vv - j, m = (j * fw + i) * 4, q = m + fw * 4;
    let best = 0, bv = -1, sum = 0;
    for (let h = 0; h < 4; h++) {
      const w = (sharePx[m + h] * (1 - a) + sharePx[m + 4 + h] * a) * (1 - b) + (sharePx[q + h] * (1 - a) + sharePx[q + 4 + h] * a) * b;
      sum += w; if (w > bv) { bv = w; best = h; }
    }
    if (255 - sum > bv) return -1;
    return idPx[(Math.floor(v) * fw + Math.floor(u)) * 4 + best];
  };

  const T1 = Date.now();
  await pause();
  // === height ===
  // the latitude of every row and what a degree is in world units (game.js: cellLatLon; without it: 75°N to 56°S)
  const ll = (c, r) => { try { const v = G.cellLatLon ? G.cellLatLon(c, r) : null; return v && Number.isFinite(v.lat) ? v : null; } catch { return null; } };
  const lat = [];
  for (let r = 0; r < ROWS; r++) { const v = ll(COLS >> 1, r); lat.push(v ? v.lat : 75 - 131 * r / Math.max(1, ROWS - 1)); }
  const latAt = z => { const r = clamp(z / 1.5, 0, ROWS - 1), i = Math.floor(r), j = Math.min(ROWS - 1, i + 1); return lat[i] + (lat[j] - lat[i]) * (r - i); };
  const span = Math.abs(lat[0] - lat[ROWS - 1]) || 131;
  // towards the map's rim the land around lies lower (core/land)
  const rim = (x, z) => Math.min(x - x0, z - z0, x0 + fw / R - x, z0 + fh / R - z);
  // a regional map spans few degrees: the less latitude it has, the more the noise decides
  const jitter = clamp(30 - span * 0.12, 16, 28);
  const zone = (x, z) => Math.abs(latAt(z)) + (fbm(x * 0.06 + 9.1, z * 0.06 + 3.7) - 0.5) * jitter;
  const moist = (x, z) => fbm(x * 0.045 + 71.3, z * 0.045 + 12.9);
  /** the ground kind of a point: by distance from the equator, moisture, height and the coast */
  function kindAt(x, z, y, s) {
    if (real?.kind) { const k = real.kind(x, z); return s < 0.5 && k !== KIND.snow ? KIND.beach : k; }
    if (theme) { const t = tidAt(x, z); if (s < 0.5 && !theme.sea) return KIND.beach; return t === null || t < 0 ? KIND.rock : KIND[theme.ground[t]]; }      // a fictional map says it itself
    const a = zone(x, z), m = moist(x, z);
    if (state.mapId === 'emukrieg' && s >= 0.5) { const inland = x / (COLS * SQ3) + (m - 0.5) * 0.5; return inland < 0.12 ? KIND.grass : inland < 0.56 ? KIND.steppe : KIND.desert; }      // low land: wheat, then the red earth of the interior
    if (s < 0.5) return a > 66 ? KIND.snow : KIND.beach;
    const snowline = 3.2 - smooth(30, 62, a) * 1.9;
    if (y > snowline) return KIND.snow;
    if (y > 1.9) return KIND.rock;
    if (a < 13) return m > 0.34 ? KIND.jungle : KIND.grass;
    if (a < 19) return m > 0.6 ? KIND.jungle : KIND.steppe;
    if (a < 33) return m > 0.62 ? KIND.steppe : KIND.desert;
    if (a < 40) return m > 0.55 ? KIND.grass : KIND.steppe;
    if (a < 50) return m > 0.58 ? KIND.wood : m < 0.3 ? KIND.steppe : KIND.grass;
    if (a < 60) return m > 0.42 ? KIND.wood : KIND.grass;
    if (a < 66) return m > 0.5 ? KIND.wood : KIND.rock;
    return KIND.snow;
  }

  // === mesh and shader ===
  const nw = mx + 1, kN = new Uint8Array(nw * (mz + 1));
  for (let j = 0; j <= mz; j++) { if (due()) await pause(); for (let i = 0; i <= mx; i++) { const k = j * nw + i; kN[k] = sN[k] > 0.4 ? kindAt(x0 + i * STEP, z0 + j * STEP, hN[k], sN[k]) : KIND.beach; } }
  const hAt = (i, j) => hN[clamp(j, 0, mz) * nw + clamp(i, 0, mx)];
  // which grid squares carry land or shallows (the deep sea is the flat bed's); the buffers are sized once
  const use = new Uint8Array(mx * mz);
  let nq = 0;
  for (let j = 0; j < mz; j++) for (let i = 0; i < mx; i++) { const k = j * nw + i; if (Math.max(sN[k], sN[k + 1], sN[k + nw], sN[k + nw + 1]) >= -1.6) { use[j * mx + i] = 1; nq++; } }
  const pos = new Float32Array(nq * 18), nor = new Float32Array(nq * 18), col = new Float32Array(nq * 18), kind = new Float32Array(nq * 18), wt = new Float32Array(nq * 18);
  let vp = 0;
  const ks3 = [0, 0, 0];
  // a node's normal and colour are worked out once, however many triangles meet in it
  const memo = new Float32Array(nw * (mz + 1) * 6), have = new Uint8Array(nw * (mz + 1));
  const light = (i, j) => {
    const k = j * nw + i, x = x0 + i * STEP, z = z0 + j * STEP, y = hN[k], m = k * 6;
    have[k] = 1;
    const nx = hAt(i - 1, j) - hAt(i + 1, j), nz = hAt(i, j - 1) - hAt(i, j + 1), l = Math.hypot(nx, 2 * STEP, nz);
    // ambient occlusion from the shape: a hollow is darker, a crest lighter; wet sand under water darker
    const hollow = (hAt(i - 2, j) + hAt(i + 2, j) + hAt(i, j - 2) + hAt(i, j + 2)) / 4 - y;
    const basin = (hAt(i - 3, j - 3) + hAt(i + 3, j - 3) + hAt(i - 3, j + 3) + hAt(i + 3, j + 3)) / 4 - y;
    const relief = clamp(hollow * 0.86 + basin * 0.28, -0.16, 0.46);
    const open = real ? smooth(5, 13, rim(x, z)) : 1, v = 1 + open * ((1 - relief) * (0.97 + 0.06 * hash2(i * 3, j * 5)) * (0.56 + 0.44 * smooth(-0.42, 0.09, y)) - 1);
    const w2 = open * (vnoise(x * 0.23 + 5, z * 0.23 + 8) - 0.5) * 0.12;
    memo[m] = nx / l; memo[m + 1] = 2 * STEP / l; memo[m + 2] = nz / l; memo[m + 3] = v * (1 + w2); memo[m + 4] = v; memo[m + 5] = v * (1 - w2);
  };
  const vert = (i, j, ks, w) => {
    const k = j * nw + i, x = x0 + i * STEP, z = z0 + j * STEP, y = hN[k], m = k * 6;
    if (!have[k]) light(i, j);
    pos[vp] = x; pos[vp + 1] = y; pos[vp + 2] = z; nor[vp] = memo[m]; nor[vp + 1] = memo[m + 1]; nor[vp + 2] = memo[m + 2]; col[vp] = memo[m + 3]; col[vp + 1] = memo[m + 4]; col[vp + 2] = memo[m + 5];
    kind[vp] = ks[0]; kind[vp + 1] = ks[1]; kind[vp + 2] = ks[2]; wt[vp + w] = 1; vp += 3;
  };
  for (let j = 0; j < mz; j++) { if (due()) await pause(); for (let i = 0; i < mx; i++) {
    if (!use[j * mx + i]) continue;
    const k = j * nw + i, ka = kN[k], kb = kN[k + 1], kc = kN[k + nw], ke = kN[k + nw + 1];
    ks3[0] = ka; ks3[1] = kc; ks3[2] = kb; vert(i, j, ks3, 0); vert(i, j + 1, ks3, 1); vert(i + 1, j, ks3, 2);
    ks3[0] = kb; ks3[1] = kc; ks3[2] = ke; vert(i + 1, j, ks3, 0); vert(i, j + 1, ks3, 1); vert(i + 1, j + 1, ks3, 2);
  } }
  const geo = new THREE.BufferGeometry(), attr = (name, a, k) => geo.setAttribute(name, new THREE.BufferAttribute(a, k));
  attr('position', pos, 3); attr('normal', nor, 3); attr('color', col, 3); attr('aKind', kind, 3); attr('aW', wt, 3);
  // the palette: row 0 the owner's colour, row 1 glow (rgb) and shade (a), row 2 the glow it always has: one texel per territory
  const palPx = new Uint8Array(256 * 3 * 4).fill(255), palTex = new THREE.DataTexture(palPx, 256, 3);
  palTex.minFilter = palTex.magFilter = THREE.NearestFilter; palTex.needsUpdate = true;
  for (let i = 256; i < 768; i++) palPx[i * 4] = palPx[i * 4 + 1] = palPx[i * 4 + 2] = 0;
  state.terr.forEach((t, i) => { palPx[i * 4 + 3] = t.cont; });      // which group it belongs to: between two groups the border is wider
  const U = { uNear: { value: real?.near || fieldTex }, uReal: { value: real ? 1 : 0 },
              uField: { value: fieldTex }, uIds: { value: idTex }, uShare: { value: shareTex }, uPal: { value: palTex }, uOrg: { value: org }, uSize: { value: size },
              uFsize: { value: new THREE.Vector2(fw, fh) }, uBand: { value: 0.4 }, uMark: { value: 0, at: 0 }, uTheme: { value: new THREE.Vector3(theme ? 1 : 0, theme?.sea ? 0 : 1, theme?.sea ? 0 : 1) }, ...detailUniforms() };
  const group = new THREE.Group(), ground = new THREE.Mesh(geo, groundMaterial(U, theme?.outland || OUTLAND));
  ground.receiveShadow = true; ground.castShadow = true; ground.frustumCulled = false;
  group.add(ground);

  /** the territory and the ground's height under a point ({tid: null, y} in the sea) */
  const hF = (x, z) => {
    const u = clamp((x - x0) / STEP, 0, mx - 0.001), v = clamp((z - z0) / STEP, 0, mz - 0.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * nw + i;
    // Sample the actual two triangles, so props sit flush on sharp crests.
    return a + b <= 1 ? hN[k] * (1 - a - b) + hN[k + 1] * a + hN[k + nw] * b
      : hN[k + nw + 1] * (a + b - 1) + hN[k + 1] * (1 - b) + hN[k + nw] * (1 - a);
  };
  const groundAt = (x, z) => ({ tid: tidAt(x, z), y: Math.max(0, hF(x, z)) });
  /** the territory under a ray of the camera (null: the sea or nothing) */
  const _p = new THREE.Vector3();
  const surface = (x, z) => { const y = hF(x, z); return y > 0 || dry(x, z) ? y : 0; };         // the shore's mesh lies a little below the sea's sheet
  function pick(ray) {
    const o = ray.origin, d = ray.direction;
    if (d.y > -1e-4) return null;
    const t0 = Math.max(0, (6 - o.y) / d.y), t1 = (-0.3 - o.y) / d.y;
    let prev = t0;
    for (let i = 1; i <= 64; i++) {
      const t = t0 + (t1 - t0) * i / 64; _p.copy(d).multiplyScalar(t).add(o);
      if (_p.y <= surface(_p.x, _p.z)) {
        let lo = prev, hi = t;
        for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; _p.copy(d).multiplyScalar(m).add(o); if (_p.y <= surface(_p.x, _p.z)) hi = m; else lo = m; }
        _p.copy(d).multiplyScalar(hi).add(o);
        const tid = tidAt(_p.x, _p.z);
        return tid === -1 ? null : tid;                       // nobody plays in the country around
      }
      prev = t;
    }
    return null;
  }
  /** where a territory's fort and its (up to 12) figures stand */
  function spots(t) {
    const banner = { x: t.x, y: groundAt(t.x, t.z).y, z: t.z }, figs = [];
    const ring = (cnt, rad, off) => {
      for (let i = 0; i < cnt && figs.length < 12; i++) {
        const a = off + i / cnt * Math.PI * 2, x = t.x + Math.sin(a) * rad, z = t.z + Math.cos(a) * rad;
        if (tidAt(x, z) === t.id && bil(sF, x, z) > 0.45) figs.push({ x, y: groundAt(x, z).y, z, yaw: (hash2(t.id * 31 + i, cnt) - 0.5) * 0.9 });
      }
    };
    ring(6, 0.95 * S, 0.5); ring(12, 1.6 * S, 0.26);
    if (figs.length < 6) ring(6, 0.7, 0.5);            // a tiny territory: close around the fort
    if (figs.length < 3) for (let i = figs.length; i < 3; i++) figs.push({ x: t.x + Math.sin(i * 2.1) * 0.6, y: banner.y, z: t.z + Math.cos(i * 2.1) * 0.6, yaw: 0 });
    return { banner, figs };
  }
  const palCol = new THREE.Color();
  const putByte = (k, x) => { x = Math.round(clamp(x, 0, 1) * 255); if (palPx[k] === x) return 0; palPx[k] = x; changed = true; return 1; };
  const setOwner = (i, c) => { palCol.copy(c).convertLinearToSRGB(); const a = putByte(i * 4, palCol.r) | putByte(i * 4 + 1, palCol.g) | putByte(i * 4 + 2, palCol.b); const b = putByte((512 + i) * 4, c.r * GLOW) | putByte((512 + i) * 4 + 1, c.g * GLOW) | putByte((512 + i) * 4 + 2, c.b * GLOW); if (a | b) touched.add(i); };
  let changed = false; const touched = new Set();      // touched: the lands that look different since it was last emptied (gfx/still.js)
                                                       // a state that is as it was goes nowhere
  const setState = (i, glow, dim) => { const k = (256 + i) * 4; if (putByte(k, glow.r) | putByte(k + 1, glow.g) | putByte(k + 2, glow.b) | putByte(k + 3, dim)) U.uMark.at = performance.now(); };      // at: when a glow last changed
  const flush = () => { if (changed) { changed = false; palTex.needsUpdate = true; } };

  const T2 = Date.now();
  await pause();
  // === things on the land ===
  // trees by climate, bushes, rocks and a village here and there: clumps and clearings from a noise, nothing where the troops stand
  const SPECIES = plants(false), NEAR = plants(true);
  // per ground kind: [how many per cell on average, {species: share}]
  const MIX = [
    [0.9, { leaf: 0.35, bush: 0.55, rock: 0.1 }], [2.6, { leaf: 0.6, fir: 0.2, bush: 0.2 }], [3.0, { leaf: 0.5, palm: 0.3, bush: 0.2 }],
    [0.8, { acacia: 0.45, bush: 0.4, rock: 0.15 }], [0.3, { rock: 0.6, palm: 0.15, bush: 0.25 }], [0.9, { rock: 0.75, fir: 0.25 }], [0.4, { rock: 0.5, fir: 0.5 }], [0.2, { palm: 0.5, rock: 0.5 }], [0.7, { rock: 1 }], [0.12, { bush: 1 }],
  ];
  if (theme?.bare) MIX.fill([0.5, { rock: 1 }]);        // nothing grows among the stars or under a mountain
  const lists = Object.fromEntries(Object.keys(SPECIES).map(k => [k, []]));
  // Use one existing clearing per selected territory. Retain the same clearance
  // from troops and borders for both houses, even on narrow islands.
  const villages = new Map();
  for (const t of state.terr) {
    if (theme?.bare || hash2(t.id, 302) > 0.42) continue;
    for (const [c, r] of t.cells) {
      const { x, z } = G.cellPos(c, r), y = hF(x, z);
      if (y > 0.8 || bil(sF, x, z) < 1.25 || bil(dB, x, z) < R || Math.hypot(x - t.x, z - t.z) < 2 * S + 0.8) continue;
      if (Math.abs(hF(x + 0.5, z) - hF(x - 0.5, z)) + Math.abs(hF(x, z + 0.5) - hF(x, z - 0.5)) > 0.19) continue;
      villages.set(t.id, { x, z });
      for (const side of [-1, 1]) {
        const hx = x + side * 0.4, hz = z + side * 0.13;
        lists.house.push({ x: hx, y: hF(hx, hz), z: hz, s: 1.35 + side * 0.15, yaw: side * 0.21, v: 1 });
      }
      break;
    }
  }
  for (const t of state.terr) { if (due()) await pause(); for (const [c, r] of t.cells) {
    const p = G.cellPos(c, r);
    for (let j = 0; j < 4; j++) {
      const x = p.x + (hash2(c * 7 + j, r * 13 + 5) - 0.5) * SQ3, z = p.z + (hash2(c + 77 * j, r * 3 + 1) - 0.5) * 1.5;
      const s = bil(sF, x, z), tt = tidAt(x, z);
      if (s < 0.45 || tt === null || tt < 0) continue;
      const own = state.terr[tt];
      if (Math.hypot(x - own.x, z - own.z) < 1.9 * S) continue;                        // the fort and the figures stand here
      const village = villages.get(tt);
      if (village && Math.hypot(x - village.x, z - village.z) < 1.05) continue;
      const y = hF(x, z), k = kindAt(x, z, y, s), [dens, mix] = MIX[k];
      const clump = smooth(0.3, 0.7, fbm(x * 0.32 + 3.1, z * 0.32 + 7.7));              // woods and clearings
      if (hash2(c * 31 + j, r * 17 + 3) * 4 > dens * 0.7 * (0.25 + 1.5 * clump)) continue;
      let pickv = hash2(c + j * 5, r * 11 + 9), sp = 'bush';
      for (const [name, share] of Object.entries(mix)) { if (pickv < share) { sp = name; break; } pickv -= share; }
      if (sp === 'leaf' && (Math.abs(latAt(z)) > 50 || theme?.ground[tt] === 'snow')) sp = 'fir';
      if (sp === 'palm' && Math.abs(latAt(z)) > 32) sp = 'bush';
      if (state.mapId === 'emukrieg' && (sp === 'palm' || sp === 'fir')) sp = 'acacia';
      const v = 0.82 + 0.36 * hash2(c * 3 + j, r * 5);
      lists[sp].push({ x, y, z, s: (0.8 + 0.7 * hash2(r + j, c)) * (0.75 + 0.2 * S), yaw: hash2(c, r + j) * 6.283, v });
    }
  } }
  const treeMat = modelMaterial();
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), tmp = new THREE.Color();
  const total = Object.values(lists).reduce((a, l) => a + l.length, 0), shade = shadowMesh(total), flora = [];
  // Keep the windows on the house instance itself: no light objects or extra passes.
  function cottageMaterial() {
    const m = modelMaterial();
    m.customProgramCacheKey = () => 'bollwerk-cottage-1';
    m.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 vHouse;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHouse = position;');
      sh.fragmentShader = 'varying vec3 vHouse;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float wall = min(abs(vHouse.x), abs(vHouse.z));
        vec2 pane = abs(vec2(wall - 0.072, vHouse.y - 0.134)) - vec2(0.023, 0.036);
        float glass = 1.0 - smoothstep(-0.006, 0.008, max(pane.x, pane.y));
        diffuseColor.rgb *= 1.0 - glass * 0.9;
        totalEmissiveRadiance += vec3(1.0, 0.45, 0.085) * (glass + 0.23 * (1.0 - smoothstep(0.0, 0.065, length(max(pane, 0.0)))));
      `);
    };
    return m;
  }
  // Interleave reduced-detail subsets across the map, keeping blob shadows
  // in matching tiers so a hidden plant never leaves a dark spot behind.
  const counts = [0, 0, 0];
  for (const list of Object.values(lists)) {
    for (let i = 0; i < list.length; i++) counts[i % 3]++;
  }
  const next = [0, counts[0], counts[0] + counts[1]];
  let plantTris = 0;
  for (const [name, list] of Object.entries(lists)) {
    if (due()) await pause();
    if (!list.length) { SPECIES[name].dispose(); NEAR[name].dispose(); continue; }
    const im = new THREE.InstancedMesh(SPECIES[name], name === 'house' ? cottageMaterial() : treeMat, list.length);
    const tier = [0, Math.ceil(list.length / 3), Math.ceil(2 * list.length / 3)];
    im.userData.shapes = [SPECIES[name], NEAR[name]];
    im.userData.levels = [tier[1], tier[2], list.length];
    list.forEach((o, j) => {
      const slot = tier[j % 3]++;
      im.setMatrixAt(slot, m4.compose(v3.set(o.x, o.y - 0.03, o.z), q4.setFromAxisAngle(up, o.yaw), s3.setScalar(o.s)));
      im.setColorAt(slot, name === 'house' || name === 'rock' ? tmp.setRGB(o.v, o.v, o.v) : tmp.setRGB(o.v * 0.95, o.v, o.v * 0.9));
      const rr = name === 'bush' || name === 'rock' ? 0.24 : 0.4;
      shade.setMatrixAt(next[j % 3]++, m4.compose(v3.set(o.x + 0.12, o.y + 0.06, o.z + 0.08), q4.identity(), s3.set(rr * o.s, 1, rr * 0.85 * o.s)));
    });
    im.frustumCulled = false; im.renderOrder = 2; im.castShadow = true; im.receiveShadow = true;
    plantTris += list.length * (SPECIES[name].index ? SPECIES[name].index.count : SPECIES[name].attributes.position.count) / 3;
    flora.push(im); group.add(im);
  }
  shade.count = total;
  group.add(shade);
  /** 2 = everything and real shadows; 1 and 0 = two thirds / one third with blob shadows */
  function setLevel(l) {
    quality = l; U.uSides.value = l > 1 ? 1 : 0;
    shade.visible = l < 2;
    shade.count = next[l];
    for (const im of flora) im.count = im.userData.levels[l];
  }

  let quality = 2;
  /** how close the camera is, 0 (far) .. 1 .. 2 (nearly on the ground): the ground's fine paint; round: the rounder plants; not on the lowest level */
  function setClose(k, round = k > 0.5) {
    U.uClose.value = quality > 1 ? k : quality ? Math.min(k, 1) : 0;
    const shape = quality && round ? 1 : 0;
    for (const im of flora) im.geometry = im.userData.shapes[shape];
  }

  function dispose() {
    for (const im of flora) for (const g of im.userData.shapes) g.dispose();
    group.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== treeMat) o.material.dispose(); });
    treeMat.dispose(); fieldTex.dispose(); idTex.dispose(); shareTex.dispose(); real?.near.dispose(); real?.far?.dispose(); palTex.dispose();
  }
  // what the earth under the board is made of (gfx/earth.js): the fields, the nodes of the mesh, the paint's uniforms
  const nodeShade = (i, j) => { const k = j * nw + i; if (!have[k]) light(i, j); return memo.subarray(k * 6, k * 6 + 6); };
  const under = { fw, fh, R, x0, z0, real, STEP, nw, nh: mz + 1, heights: hN, kinds: kN, fieldPx, fieldTex, shade: nodeShade, U, hF, flora, blobs: shade, plain: SPECIES, detailed: NEAR };
  return { near: under, group, ground, groundAt, tidAt, pick, spots, raster, field: { tex: fieldTex, org, size, near: real?.near || null, far: real?.far || null }, setOwner, setState, flush, touched, paint: U,
           setBand: w => { U.uBand.value = w; },
           setLevel, setClose, S, W, D, tris: pos.length / 9, plants: total, plantTris, ms: { fields: T1 - T0, mesh: T2 - T1, plants: Date.now() - T2 }, dispose };
}
