// The reckoning of the land and of the country below it (core/land, web/static/gfx/land.wasm) against prints taken when it made the same board, byte for byte, as the JavaScript before it: on three maps, with and without a relief (an
// imitated one: the pictures need a browser). Another print means another board. Run by core/land/build.sh; alone:
//   docker run --rm --network none -v "$PWD":/app:ro -w /app node:22-alpine node --experimental-default-type=module tests/land_check.mjs
import { createHash } from 'node:crypto';
import { landModule, landOf } from '../web/static/gfx/land.js';
import { KINDS, Scape } from '../web/static/gfx/scape.js';
import { fbm } from '../web/static/gfx/geo.js';
import { cellPos, loadMap } from '../web/static/maps/index.js';

const WANT = { welt: '5d915fcfcf88', 'welt relief': 'e3f333957887', dreissig: '845c133f7aa4', 'dreissig relief': '236d7262175d', unterwelt: 'cf31e9ab42b7', 'unterwelt relief': '9b9563818c80',
  'country leaf': 'ca542c02e925', 'country cottage': '500670e946b3', 'country fence': '80e5b161e435', 'country tuft': '63caa8e79c27' };
const R = 4, M = 14, PAD = 10, STEP = 0.7, SQ3 = Math.sqrt(3); let bad = 0;
for (const id of ['welt', 'dreissig', 'unterwelt']) for (const relief of [false, true]) {
  const map = await loadMap(id), W = SQ3 * map.cols, D = 1.5 * map.rows, fw = Math.ceil((W + 2 * M) * R), fh = Math.ceil((D + 2 * M) * R), gw = map.cols + 2 * PAD, cells = new Int16Array(gw * (map.rows + 2 * PAD)).fill(-1), seats = [];
  map.terr.forEach((t, i) => { for (let k = 0; k < t.cells.length; k += 2) cells[(t.cells[k + 1] + PAD) * gw + t.cells[k] + PAD] = i; const p = cellPos(t.cells[0], t.cells[1]); seats.push(p.x, p.z); });
  let real = null;
  if (relief) {
    const nw = 2 * fw, nh = 2 * fh, coast = new Uint8Array(nw * nh), light = new Uint8Array(nw * nh), land = new Float32Array(fw * fh), high = new Float32Array(fw * fh);
    for (let j = 0, k = 0; j < nh; j++) for (let i = 0; i < nw; i++, k++) { const x = i / 8 - M, z = j / 8 - M; coast[k] = 255 * Math.min(1, Math.max(0, 0.5 + 4 * (fbm(x * 0.2, z * 0.2) - 0.45))); light[k] = 255 * fbm(x, z); }
    for (let j = 0, k = 0; j < fh; j++) for (let i = 0; i < fw; i++, k++) { const q = 2 * j * nw + 2 * i; land[k] = (coast[q] + coast[q + 1] + coast[q + nw] + coast[q + nw + 1]) / 1020; high[k] = fbm(i * 0.02, j * 0.02); }
    real = { land, high, light, coast, nw, nh };
  }
  const t0 = performance.now(), out = await landOf({ fw, fh, R, x0: -M, z0: -M, cols: map.cols, rows: map.rows, pad: PAD, lands: map.terr.length, round: id === 'welt', size: 1.6, step: STEP, mx: Math.ceil((W + 2 * M) / STEP), mz: Math.ceil((D + 2 * M) / STEP), cells, seats: Float64Array.from(seats), real });
  const h = createHash('sha1'); for (const a of Object.values(out)) h.update(new Uint8Array(a.buffer)); const key = id + (relief ? ' relief' : ''), print = h.digest('hex').slice(0, 12), ok = print === WANT[key]; if (!ok) bad++;
  console.log(key.padEnd(18), print, ok ? 'ok' : 'NOT the same: ' + WANT[key], Math.round(performance.now() - t0) + ' ms');
}
// the country: forty tiles of every sort, places and sizes to the centimetre
{
  const fw = 200, fh = 160, nw = 60, nh = 50, high = Float32Array.from({ length: fw * fh }, (_, k) => fbm(k % fw * 0.05, Math.floor(k / fw) * 0.05)), clim = Uint8Array.from({ length: nw * nh * 4 }, (_, k) => [70, 60, 0, 30][k % 4]), coast = new Uint8Array(fw * fh).fill(255), M = 20000;
  const s = new Scape(landModule(), new WebAssembly.Instance(landModule()).exports, { fw, fh, R, x0: 0, z0: 0, nw, nh, STEP: 0.8, M, top: 2600, reach: 6000, bare: false, craters: 0, cw: fw, ch: fh, cstep: 1, cat: 0, high, clim, coast, towns: Float64Array.of(20 * M, 18 * M, 2000), crop: new Float64Array(21).fill(0.2) });
  s.tell({ fort: { x: 20.2 * M, z: 18 * M, r: 180, h: 400 }, streams: Float64Array.of(10 * M, 10 * M, 30 * M, 30 * M) });
  KINDS.forEach((kinds, sort) => { const T = [112, 260, 66, 9][sort], h = createHash('sha1'); let n = 0; for (let k = 0; k < 40; k++) s.tile(sort, Math.floor((20 * M + (sort === 2 ? 1500 : 0)) / T) + k % 8 - 4, Math.floor(18 * M / T) + (k >> 3) - 2, T, put => { for (const name of kinds) if (put[name]) { n += put[name].length / 9; h.update(name).update(new Uint8Array(Float64Array.from(put[name], v => Math.round(v * 100)).buffer)); } });
    const key = 'country ' + kinds[0], print = h.digest('hex').slice(0, 12), ok = print === WANT[key]; if (!ok) bad++; console.log(key.padEnd(18), print, n + ' things', ok ? 'ok' : 'NOT the same: ' + WANT[key]); });
}
console.log(bad ? 'land: ' + bad + ' differ' : 'land ok'); process.exit(bad ? 1 : 0);
