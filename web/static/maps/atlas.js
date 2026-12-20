// atlas.js -- a world drawn by chance (server/wild.py) as a picture of its own: nobody has photographed it, so the page paints it, from the
// same layers the board has (relief.js). maps/photo.js asks for it where the other maps have their photograph.
//
//   await paintWorld(map) ─▶ {canvas, land: [x, y, width, height, the picture's shape]}     as photo.js LAND: where the lands lie in it, the rest is sea
//   layers ─▶ the ground's colours, its light ─▶ the groups' tint, the borders, the ways over the sea ─▶ deep water all around
import { layers, groundOf } from './relief.js?v=1';

const SQ3 = Math.sqrt(3), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// grass, wood, jungle, steppe, desert, rock, snow
const GROUND = [[134, 146, 82], [88, 112, 62], [70, 116, 58], [164, 152, 92], [206, 176, 122], [146, 136, 124], [226, 232, 234]];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const K = 6, AIR = 1.1, WIDEST = 3.3, TALLEST = 0.95;      // texels a unit; as tools/map_pictures.cjs: so much sea around that a place of any shape can be filled

export async function paintWorld(map) {
  const W = SQ3 * (map.cols + 0.5), H = 1.5 * map.rows, own = new Int16Array(map.cols * map.rows).fill(-1), at = [];
  map.terr.forEach((t, i) => { for (let c = 0; c < t.cells.length; c += 2) { const [q, r] = [t.cells[c], t.cells[c + 1]]; own[r * map.cols + q] = i; at.push([SQ3 * (q + 0.5 * (r & 1)), 1.5 * r]); } });
  const x0 = Math.min(...at.map(p => p[0])) - 1, x1 = Math.max(...at.map(p => p[0])) + 1, z0 = Math.min(...at.map(p => p[1])) - 1, z1 = Math.max(...at.map(p => p[1])) + 1, wide = x1 - x0, high = z1 - z0;
  const full = [Math.max(wide * AIR, high * AIR * WIDEST), Math.max(high * AIR, wide * AIR / TALLEST)], left = (x0 + x1 - full[0]) / 2, top = (z0 + z1 - full[1]) / 2;
  const canvas = document.createElement('canvas'), w = canvas.width = Math.round(full[0] * K), h = canvas.height = Math.round(full[1] * K), g = canvas.getContext('2d');
  // the sea: deepest at the rim
  const deep = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.6); deep.addColorStop(0, '#12384a'); deep.addColorStop(1, '#071a28'); g.fillStyle = deep; g.fillRect(0, 0, w, h);
  const bw = Math.ceil(W * K) + 2 * K, bh = Math.ceil(H * K) + 2 * K, { up, coast, light } = await layers(map, bw, bh, K, 1), ground = groundOf(map), tint = map.colors.map(rgb), n = bw * bh;
  const whose = new Int16Array(n).fill(-1), img = new ImageData(bw, bh), px = img.data;
  // whose a texel is: the cells around it, the nearer the more (as gfx/terrain.js: no hexagon shows)
  const weigh = new Float32Array(map.terr.length);
  for (let j = 0, m = 0; j < bh; j++) for (let i = 0; i < bw; i++, m++) {
    if (coast[m] < 100) continue;
    const x = (i + 0.5) / K - 1, z = (j + 0.5) / K - 1, r0 = Math.round(z / 1.5), met = []; let best = -1, bv = 0;
    for (let r = r0 - 2; r <= r0 + 2; r++) { const c0 = Math.round(x / SQ3 - 0.5 * (r & 1)); for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (r < 0 || c < 0 || r >= map.rows || c >= map.cols) continue; const t = own[r * map.cols + c]; if (t < 0) continue;
      const v = Math.exp(-((SQ3 * (c + 0.5 * (r & 1)) - x) ** 2 + (1.5 * r - z) ** 2) / 1.9); if (!weigh[t]) met.push(t); weigh[t] += v; if (weigh[t] > bv) { bv = weigh[t]; best = t; } } }
    for (const t of met) weigh[t] = 0; whose[m] = best;
  }
  for (let j = 0, m = 0; j < bh; j++) for (let i = 0; i < bw; i++, m++) {
    const p = m * 4, dry = clamp((coast[m] - 127.5) / 255 * 0.5 * K * 2 + 0.5, 0, 1), shelf = clamp(1 + up[m] * 1.5, 0, 1);
    let c = [24 + 46 * shelf * shelf, 74 + 64 * shelf * shelf, 92 + 54 * shelf * shelf], alpha = shelf * shelf * 255;
    if (dry > 0) {
      const t = whose[m], kind = GROUND[ground((i + 0.5) / K - 1, (j + 0.5) / K - 1)] || GROUND[0], own = t >= 0 ? tint[map.terr[t].cont] : kind, l = light[m] / 128, snow = clamp((up[m] - 2.3) * 1.4, 0, 0.85);
      let edge = 0; if (t >= 0 && i > 1 && j > 1 && i < bw - 2 && j < bh - 2) for (const o of [m + 1, m - 1, m + bw, m - bw]) if (whose[o] !== t && whose[o] >= 0) edge = Math.max(edge, map.terr[whose[o]].cont !== map.terr[t].cont ? 0.92 : 0.6);
      const shade = Math.pow(l, 0.85) * (coast[m] < 150 ? 0.72 : 1);
      c = c.map((s, q) => { let v = kind[q] * 0.66 + own[q] * 0.34; v = (v * (1 - snow) + GROUND[6][q] * snow) * shade; v = v * (1 - edge) + [30, 22, 14][q] * edge; return s * (1 - dry) + v * dry; }); alpha = alpha * (1 - dry) + 255 * dry;
    }
    px[p] = c[0]; px[p + 1] = c[1]; px[p + 2] = c[2]; px[p + 3] = alpha;
  }
  const board = document.createElement('canvas'); board.width = bw; board.height = bh; board.getContext('2d').putImageData(img, 0, 0);
  const X = x => (x - left) * K, Z = z => (z - top) * K;
  // the rivers, the ways over the sea
  g.drawImage(board, X(-1), Z(-1)); g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = 'rgba(46, 96, 116, .85)'; for (const r of map.features.rivers) { r.points.slice(1).forEach(([x, z], i) => { g.lineWidth = K * (0.12 + 0.22 * i / r.points.length); g.beginPath(); g.moveTo(X(r.points[i][0]), Z(r.points[i][1])); g.lineTo(X(x), Z(z)); g.stroke(); }); }
  g.strokeStyle = 'rgba(236, 224, 190, .5)'; g.lineWidth = K * 0.24; g.setLineDash([K * 0.7, K * 0.8]);
  const cells = t => Array.from({ length: t.cells.length / 2 }, (_, i) => [SQ3 * (t.cells[2 * i] + 0.5 * (t.cells[2 * i + 1] & 1)), 1.5 * t.cells[2 * i + 1]]);
  for (const [a, b] of map.sea) { let best = null; for (const p of cells(map.terr[a])) for (const q of cells(map.terr[b])) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (!best || d < best[0]) best = [d, p, q]; } g.beginPath(); g.moveTo(X(best[1][0]), Z(best[1][1])); g.lineTo(X(best[2][0]), Z(best[2][1])); g.stroke(); }
  return { canvas, land: [(x0 - left) / full[0], (z0 - top) / full[1], wide / full[0], high / full[1], full[0] / full[1]] };
}
