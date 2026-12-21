// The crowd: as the camera comes near, every board piece dissolves into the men it stands for.
//
//   far ───────────────────────────────────────────────────────────▶ near (camera to the place before the territory's fort, at least the zoom)
//   step 0: the board's pieces, exactly as ever (1 army a soldier, 5 a gun, 10 a heavy piece; units.js)
//   step 1: every piece becomes 6 figures, step 2: 40, step 3: 250, step 4: all the men it stands for (MEN), up to the budget
//   every step smaller by one factor, from the piece's size down to the men's, while they spread from the piece's place
//   into the formation of their epoch (FORMATION): maniples in their chequer, spear blocks with the archers behind,
//   battalions three deep with their colours, rifle companies in column; horse, elephants, chariots, guns and tanks in their
//   true share, the standards in front of every block
//
//   per territory a layout, built in slices of at most 2 ms and kept for a while:
//     the ground (a grid over the territory's own land, off the fort, the border and the sea) ─▶ the blocks of the epoch
//     ─▶ the largest spacing whose rectangle finds room (narrow land: more, shorter lines; no room: fewer men, whole
//     blocks) ─▶ the men on the ground ─▶ each piece's men in the order they appear (standards, heavy pieces, then a
//     coarse lattice of every block that gets finer)
//   while the camera moves (and only then): which territories are near and in the picture, with hysteresis; how many
//   of each layout's men its step needs ─▶ copied into one instanced buffer per body kind: one draw call per kind
//   all that moves (growing, shrinking, spreading, the cross-fade with the board pieces, flags, sway, turning) is done
//   by the vertex shader from uTime, uZoom, uEye and a tiny texture per territory (uTerr); the board pieces read the same
//   texture and shrink away as their men come (crowdPatch, used by units.js). Nothing is computed while the camera is far.
//
//   the men nearest to the eye are no longer of a few boxes: whoever stands taller in the picture than uFine is drawn as the
//   board's own detailed model (FINE), at the same place and in the same step; at most FINE_MAX of a kind, the tallest, fewer on a slow machine. The
//   plain body steps aside in the shader and keeps only its shadow
//
//   the budget adapts: 700 figures on the middle quality; on the highest 1500 ─▶ 3000 while the frames stay
//   under 16 ms with the crowd in the picture, one step down at once when they do not (remembered for the session);
//   none on the lowest (then everything is as before)
//
// === numbers ===  === formation ===  === bodies ===  === shader ===  === crowd ===
import * as THREE from '../vendor/three.module.min.js';
import { hash2, merge, modelMaterial } from './geo.js?v=15';
import { HIGH, SHEET } from './earth.js';
import { parts, epochOf, wildOf, inherit } from './arsenal.js?v=2';

// === numbers ===
/** men per army, by map. Orders of magnitude, not muster rolls: an army of the world map is about a regiment, of the
 *  world war a corps, of Hannibal's war a legion with its allies. What is more than the budget cannot be drawn man by
 *  man: it is drawn up to the budget, whole blocks in their order, the rear ones stay away (stats() says how many) */
export const MEN = { welt: 1000, weltkrieg: 20000, mittelmeer: 2500, mesopotamien: 2000, nordamerika: 500, emukrieg: 60 };
const MEN_ELSE = 1000;
/** the budget's steps on the highest quality (it starts on the first); the middle quality keeps the first */
export const STEPS = [1500, 3000];      // 6000 was tried: the men get so small that it looks like less
/** what a piece becomes at steps 1, 2 and 3 (step 4: all its men) */
export const PER = [6, 40, 250];
/** the camera distance where the pieces begin to dissolve, and where the last step is complete */
export const D0 = 22, D4 = 2.5;
const LK = 4 / Math.log(D0 / D4), FADE = 0.45, BIG = 1e9;
const D_ON = D0 * 1.12, D_OFF = D0 * 1.35, MAX_ON = 10;   // hysteresis: taken in nearer than given up
/** the step (0..4, continuous) of a territory whose fort is `far` from the camera, at the zoom `zoom`; the shader has the same */
export const crowdLevel = (zoom, far) => Math.min(4, Math.max(0, LK * Math.log(D0 / Math.max(zoom, far, 1e-3))));
const SQ3 = Math.sqrt(3), G = 0.15, M = 2, FORT = 0.9, U_MAX = 0.05, U_MIN = 0.008, H_MAN = 1.8, STRIDE = 12;
// what the figures of a kind may be at most (at the largest budget), and their size at step 0 against a board piece
const CAP = { man: 6000, emu: 3000, rider: 1300, elephant: 120, chariot: 200, tank: 200, gun: 200, flag: 500, tent: 320 };
export const K0 = { man: 1, emu: 1, rider: 0.8, elephant: 0.6, chariot: 0.6, tank: 0.45, gun: 0.55, flag: 0.5, tent: 0.5 };
const HEAVY = new Set(['elephant', 'chariot', 'tank', 'gun']);
const WEIGHT = { tank: 10, gun: 5 };                    // the board pieces' armies (units.js figures())
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tz = n => { if (!n) return 6; let k = 0; while (!(n & 1) && k < 6) { n >>= 1; k++; } return k; };      // how coarse a lattice holds n
const has = (a, n, t) => { for (let i = 0; i < n; i++) if (a[i] === t) return true; return false; };
const upper = (a, v) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; } return lo; };
function sat(src, nx, nz) {                              // summed areas: any rectangle's count in four reads
  const s = new Int32Array((nx + 1) * (nz + 1));
  for (let j = 0; j < nz; j++) { let row = 0; for (let i = 0; i < nx; i++) { row += src[j * nx + i]; s[(j + 1) * (nx + 1) + i + 1] = s[j * (nx + 1) + i + 1] + row; } }
  return s;
}
const rect = (s, nx, i0, j0, i1, j1) => s[j1 * (nx + 1) + i1] - s[j0 * (nx + 1) + i1] - s[j1 * (nx + 1) + i0] + s[j0 * (nx + 1) + i0];

/** the detailed model of a kind: [the epoch it is borrowed from, its slot in the arsenal, its size against the plain body]; a flag stays as it is */
const FINE = { man: [null, 'soldier', 1], emu: [null, 'emu', 1], rider: [null, 'rider', 0.97], elephant: [null, 'tank', 0.9], tank: [null, 'tank', 2.7], gun: [null, 'gun', 1.7], chariot: [null, 'tank', 0.85] };
const FINE_OF = { welt: { rider: ['nordamerika', 'rider', 0.9] }, nordamerika: { gun: [null, 'tank', 1.7] }, emukrieg: { tank: [null, 'tank', 1.6], gun: [null, 'gun', 1] } };
const FEW = 700;                                       // the men on a slow machine: fewer, and nearly all of them detailed
const FINE_MAX = { man: 900, emu: 500, rider: 160 }, FINE_HEAVY = 48, FINE_PX = 13;            // at most so many of a kind; the height in the picture from which on it is worth it
// === formation ===
// corps of an epoch, in their strict order: kind; share of the men drawn (null: the rest); line (0 the front); a block's
// files x ranks, or `spread` rows over the main line's width; spacing across and along in files; the gap between blocks in
// block widths; `shift` half a pitch (the chequer); standards per block; `loose` (skirmishers); `wing` (on the main line's ends)
const FORMATION = {
  welt: [            // 1914-45: tanks in a wedge ahead, rifle companies in column, the battery behind
    { kind: 'tank', share: 1 / 150, line: 0, spread: 2, sx: 5, sz: 8 },
    { kind: 'man', share: null, line: 1, cols: 4, rows: 25, sx: 1, sz: 1.3, gap: 1.5, flags: 1 },
    { kind: 'gun', share: 1 / 200, line: 2, spread: 1, sx: 4.5, sz: 6 },
  ],
  emukrieg: [        // 1932: farmers and gunners in open order, the lorries behind them
    { kind: 'man', share: null, line: 0, cols: 6, rows: 2, sx: 2.2, sz: 2.4, gap: 0.6, loose: 0.5, flags: 0 },
    { kind: 'gun', share: 1 / 60, line: 1, spread: 1, sx: 4, sz: 4 },
    { kind: 'tank', share: 1 / 240, line: 2, spread: 1, sx: 5, sz: 6 },
  ],
  emus: [            // no order at all
    { kind: 'emu', share: null, line: 0, spread: 3, sx: 2.1, sz: 2.4, loose: 1 },
  ],
  weltkrieg: [       // 1914: no tanks yet (they came in 1916): companies in column, the guns behind, cavalry on the wings
    { kind: 'man', share: null, line: 1, cols: 4, rows: 25, sx: 1, sz: 1.3, gap: 1.5, flags: 1 },
    { kind: 'gun', share: 1 / 200, line: 2, spread: 1, sx: 4.5, sz: 6 },
    { kind: 'rider', share: 0.05, wing: true, cols: 8, rows: 3, sx: 1.4, sz: 3, gap: 0.3, flags: 0 },
  ],
  karthago: [        // Carthage: elephants, the light troops' screen, the peoples of its army in deep blocks, a second line, much horse
    { kind: 'elephant', share: 0.003, line: 0, spread: 1, sx: 4, sz: 5 },
    { kind: 'man', share: 0.2, line: 1, spread: 2, sx: 1.6, sz: 1.8, loose: 0.7 },
    { kind: 'man', share: 0.35, line: 2, cols: 16, rows: 12, sx: 1, sz: 1.2, gap: 0.35, flags: 1 },
    { kind: 'man', share: null, line: 3, cols: 16, rows: 12, sx: 1, sz: 1.2, gap: 0.35, flags: 1 },
    { kind: 'rider', share: 0.2, wing: true, cols: 10, rows: 4, sx: 1.4, sz: 3, gap: 0.2, flags: 1 },
  ],
  phalanx: [         // the others of Hannibal's time: light troops before one line of deep blocks, horse on the wings
    { kind: 'man', share: 0.15, line: 1, spread: 2, sx: 1.6, sz: 1.8, loose: 0.8 },
    { kind: 'man', share: null, line: 2, cols: 16, rows: 16, sx: 1, sz: 1.1, gap: 0.15, flags: 1 },
    { kind: 'rider', share: 0.12, wing: true, cols: 10, rows: 3, sx: 1.4, sz: 3, gap: 0.2, flags: 1 },
  ],
  mittelmeer: [      // Rome, 218-201 BC: the velites' screen, hastati, principes (in the gaps), triarii; horse on the wings
    { kind: 'man', share: 0.18, line: 1, spread: 2, sx: 1.6, sz: 1.8, loose: 0.7 },
    { kind: 'man', share: 0.27, line: 2, cols: 12, rows: 10, sx: 1, sz: 1.2, gap: 1, flags: 1 },
    { kind: 'man', share: 0.27, line: 3, cols: 12, rows: 10, sx: 1, sz: 1.2, gap: 1, shift: 1, flags: 1 },
    { kind: 'man', share: null, line: 4, cols: 12, rows: 5, sx: 1, sz: 1.2, gap: 1, flags: 1 },
    { kind: 'rider', share: 0.12, wing: true, cols: 10, rows: 3, sx: 1.4, sz: 3, gap: 0.2, flags: 1 },
  ],
  mesopotamien: [    // 626-609 BC: chariots ahead, deep blocks of spearmen, the archers behind them, horse on the wings
    { kind: 'chariot', share: 0.015, line: 0, spread: 1, sx: 3.5, sz: 4.5 },
    { kind: 'man', share: 0.5, line: 1, cols: 20, rows: 8, sx: 1, sz: 1.2, gap: 0.3, flags: 1 },
    { kind: 'man', share: null, line: 2, cols: 20, rows: 5, sx: 1, sz: 1.3, gap: 0.3, flags: 1 },
    { kind: 'rider', share: 0.08, wing: true, cols: 8, rows: 3, sx: 1.4, sz: 3, gap: 0.2, flags: 1 },
  ],
  mittelalter: [     // 13th-16th c.: crossbow screen, early bombards, deep pike squares (Gewalthaufen), steppe horse in loose wings
    { kind: 'man', share: 0.14, line: 0, spread: 2, sx: 1.7, sz: 1.8, loose: 0.65 },
    { kind: 'gun', share: 1 / 300, line: 1, spread: 1, sx: 5, sz: 6 },
    { kind: 'man', share: null, line: 2, cols: 14, rows: 14, sx: 1, sz: 1.05, gap: 0.45, flags: 1 },
    { kind: 'rider', share: 0.22, wing: true, cols: 9, rows: 4, sx: 1.7, sz: 3.2, gap: 0.35, loose: 0.65, flags: 1 },
  ],
  ostasien: [        // 13th-17th c.: arquebus and bow screen, chongtong battery, spear companies in two lines with twin standards each, horse on the wings
    { kind: 'man', share: 0.16, line: 0, spread: 2, sx: 1.6, sz: 1.7, loose: 0.5 },
    { kind: 'gun', share: 1 / 250, line: 1, spread: 1, sx: 4.8, sz: 5.5 },
    { kind: 'man', share: 0.38, line: 2, cols: 10, rows: 5, sx: 1, sz: 1.15, gap: 0.35, flags: 2 },
    { kind: 'man', share: null, line: 3, cols: 10, rows: 5, sx: 1, sz: 1.15, gap: 0.35, flags: 2 },
    { kind: 'rider', share: 0.14, wing: true, cols: 8, rows: 3, sx: 1.5, sz: 3, gap: 0.25, flags: 1 },
  ],
  xuanzang: [        // 629-645: Tang, Turks, Harsha's India: bows ahead, spear companies in two lines, much horse; no gunpowder yet
    { kind: 'man', share: 0.16, line: 0, spread: 2, sx: 1.6, sz: 1.7, loose: 0.5 },
    { kind: 'man', share: 0.38, line: 1, cols: 10, rows: 5, sx: 1, sz: 1.15, gap: 0.35, flags: 1 },
    { kind: 'man', share: null, line: 2, cols: 10, rows: 5, sx: 1, sz: 1.15, gap: 0.35, flags: 1 },
    { kind: 'rider', share: 0.2, wing: true, cols: 8, rows: 4, sx: 1.5, sz: 3, gap: 0.25, flags: 1 },
  ],
  sezession: [       // 1861-65: skirmishers, the batteries, regiments two deep in two lines with two colours each, cavalry on the wings
    { kind: 'man', share: 0.08, line: 0, spread: 1, sx: 2, sz: 2, loose: 0.8 },
    { kind: 'gun', share: 1 / 250, line: 1, spread: 1, sx: 5, sz: 6 },
    { kind: 'man', share: 0.5, line: 2, cols: 50, rows: 2, sx: 1, sz: 1.2, gap: 0.12, flags: 2 },
    { kind: 'man', share: null, line: 3, cols: 50, rows: 2, sx: 1, sz: 1.2, gap: 0.12, flags: 2 },
    { kind: 'rider', share: 0.1, wing: true, cols: 12, rows: 2, sx: 1.4, sz: 3, gap: 0.2, flags: 1 },
  ],
  peloponnes: [      // 431-404 BC: javelin men ahead, the hoplites' phalanx eight deep in one long line, few horse on the wings
    { kind: 'man', share: 0.15, line: 1, spread: 2, sx: 1.6, sz: 1.8, loose: 0.8 },
    { kind: 'man', share: null, line: 2, cols: 24, rows: 8, sx: 1, sz: 1.1, gap: 0.1, flags: 1 },
    { kind: 'rider', share: 0.05, wing: true, cols: 10, rows: 2, sx: 1.4, sz: 3, gap: 0.2, flags: 1 },
  ],
  mongolen: [        // 1206-60: horse archers in loose order ahead and on both wings, the levies of the conquered lands on foot in blocks; no guns yet
    { kind: 'rider', share: 0.2, line: 0, spread: 2, sx: 3, sz: 4, loose: 0.7 },
    { kind: 'man', share: null, line: 1, cols: 10, rows: 10, sx: 1, sz: 1.15, gap: 0.45, flags: 1 },
    { kind: 'rider', share: 0.35, wing: true, cols: 10, rows: 5, sx: 1.7, sz: 3.2, gap: 0.35, loose: 0.65, flags: 1 },
  ],
  weltraum: [        // no drill book knows them: rovers ahead, squads in open order, the beam guns behind
    { kind: 'tank', share: 1 / 150, line: 0, spread: 2, sx: 5, sz: 8 },
    { kind: 'man', share: null, line: 1, cols: 10, rows: 10, sx: 1.15, sz: 1.3, gap: 0.6, flags: 1 },
    { kind: 'gun', share: 1 / 200, line: 2, spread: 1, sx: 4.5, sz: 6 },
  ],
  nordamerika: [     // 1754-63: rangers ahead, the guns, battalions three deep in two lines with two colours each, dragoons on the wings
    { kind: 'man', share: 0.06, line: 0, spread: 1, sx: 2, sz: 2, loose: 0.8 },
    { kind: 'gun', share: 1 / 250, line: 1, spread: 1, sx: 5, sz: 6 },
    { kind: 'man', share: 0.55, line: 2, cols: 60, rows: 3, sx: 1, sz: 1.2, gap: 0.15, flags: 2 },
    { kind: 'man', share: null, line: 3, cols: 60, rows: 3, sx: 1, sz: 1.2, gap: 0.15, flags: 2 },
    { kind: 'rider', share: 0.06, wing: true, cols: 12, rows: 2, sx: 1.4, sz: 3, gap: 0.2, flags: 1 },
  ],
};
/** how the army of seat `owner` is drawn up: on a start position each side in its own way (the seats are the map's sides:
 *  maps/mittelmeer.js has Carthage first, then Rome), in a dealt game all alike */
const formOf = (state, owner) => wildOf(state)(owner) ? 'emus' : state.mapId === 'mittelmeer' && state.mode === 'scenario' ? ['karthago', 'mittelmeer'][owner] || 'phalanx' : listOf(state.mapId);
/** a map's own list, else its epoch's */
const listOf = map => FORMATION[map] ? map : epochOf(map);
/** the maps whose armies need more bodies than their own list has */
const ALSO = { mittelmeer: ['elephant'], emukrieg: ['emu'] };
const GAP_LINE = { welt: 6, weltkrieg: 6, mittelmeer: 4, karthago: 4, phalanx: 5, mesopotamien: 3, mittelalter: 5, ostasien: 5, nordamerika: 8, weltraum: 6, emukrieg: 3, emus: 3 };   // between two lines, in files

/** n men as blocks of the epoch, whole blocks, the last one shorter */
function plan(n, form) {
  const corps = FORMATION[form], blocks = [];
  const count = corps.map(c => c.share === null ? 0 : HEAVY.has(c.kind) ? (c.share * n >= 0.35 ? Math.max(1, Math.round(c.share * n)) : 0) : Math.round(c.share * n));
  const rest = corps.findIndex(c => c.share === null);
  count[rest] = Math.max(0, n - count.reduce((a, b) => a + b, 0));
  corps.forEach((c, ci) => {
    let m = count[ci];
    if (!m) return;
    if (c.spread) { blocks.push({ ...c, ci, n: m, cols: m, cols0: m, rows: c.spread, flags: 0 }); return; }
    for (const per = c.cols * c.rows; m > 0; m -= per) {
      const k = Math.min(per, m), f = Math.min(c.flags || 0, k - 1);
      blocks.push({ ...c, ci, n: k, cols: Math.min(c.cols, k - f), cols0: c.cols, flags: f });
    }
  });
  return blocks;
}
const depth = b => Math.ceil((b.n - b.flags) / b.cols) * b.sz + (b.flags ? 1.6 : 0);
/** the blocks laid out in files (x across, z from the front backwards); no line wider than `wrap` -> {put, spread, W, D, x0, area} */
function arrange(blocks, wrap, gapLine) {
  const lines = [...new Set(blocks.filter(b => !b.wing).map(b => b.line))].sort((a, b) => a - b), rows = [], put = [], spread = [];
  let main = null;
  for (const L of lines) {
    const bs = blocks.filter(b => b.line === L && !b.wing);
    if (bs[0].spread) { rows.push({ s: bs[0], d: 0, w: 0, z: 0 }); continue; }
    let cur = null;
    for (const b of bs) {
      const bw = b.cols * b.sx, gap = b.gap * b.cols0 * b.sx;
      if (!cur || cur.w + gap + bw > wrap) { cur = { items: [], w: 0, d: 0, z: 0, shift: (b.shift || 0) * (b.cols0 * b.sx + gap) / 2 }; rows.push(cur); main ||= cur; }
      const x = cur.items.length ? cur.w + gap : 0;
      cur.items.push({ b, x, z: 0 }); cur.w = x + bw; cur.d = Math.max(cur.d, depth(b));
    }
  }
  const mainW = main ? main.w : Math.sqrt(blocks.reduce((a, b) => a + b.n, 0)) * 1.5;
  let z = 0, x0 = Infinity, x1 = -Infinity, z1 = 0;
  for (const r of rows) {
    r.z = z;
    if (r.s) {                                           // a screen or the heavy pieces: spread over the main line, more rows if it is narrow
      const s = r.s, rowsN = Math.max(s.rows, Math.ceil(s.n * s.sx / mainW)), colsN = Math.ceil(s.n / rowsN), w = Math.max(mainW, colsN * s.sx);
      Object.assign(r, { rowsN, colsN, w, d: rowsN * s.sz }); spread.push(r); x0 = Math.min(x0, -w / 2); x1 = Math.max(x1, w / 2);
    } else for (const it of r.items) { it.x += r.shift - r.w / 2; it.z = z; put.push(it); x0 = Math.min(x0, it.x); x1 = Math.max(x1, it.x + it.b.cols * it.b.sx); }
    z += r.d + gapLine; z1 = Math.max(z1, r.z + r.d);
  }
  let l = main ? -main.w / 2 + main.shift : 0, rt = main ? main.w / 2 + main.shift : 0;
  const wz = main ? main.z : z;
  blocks.filter(b => b.wing).forEach((b, k) => {
    const bw = b.cols * b.sx, gap = b.gap * b.cols0 * b.sx + 2;
    let x;
    if (k % 2 === 0) { l -= gap + bw; x = l; } else { x = rt + gap; rt = x + bw; }
    put.push({ b, x, z: wz }); x0 = Math.min(x0, x); x1 = Math.max(x1, x + bw); z1 = Math.max(z1, wz + depth(b));
  });
  const W = Math.max(1, x1 - x0), D = Math.max(1, z1);
  return { put, spread, W, D, x0, mainW, area: W * D };
}
/** the same blocks in one line each, and in two, three ... shorter lines */
function wraps(blocks, gapLine) {
  const one = arrange(blocks, Infinity, gapLine), out = [one];
  for (const k of [2, 3, 4, 6, 9]) { const a = arrange(blocks, one.mainW / k, gapLine); if (!out.some(o => o.W === a.W && o.D === a.D)) out.push(a); }
  return out;
}
/** the free rectangle for arrangement `a` at spacing `u` nearest to (px, pz), or null */
function place(sf, nx, nz, a, u, X0, Z0, px, pz) {
  const cw = Math.ceil(a.W * u / G) + 1, ch = Math.ceil(a.D * u / G) + 1, full = cw * ch;
  if (cw > nx || ch > nz) return null;
  let best = null, bd = Infinity;
  for (let j = 0; j + ch <= nz; j++) for (let i = 0; i + cw <= nx; i++) {
    if (rect(sf, nx, i, j, i + cw, j + ch) !== full) continue;
    const cx = X0 + (i + cw / 2) * G - px, cz = Z0 + (j + ch / 2) * G - pz, d = cx * cx + cz * cz;
    if (d < bd) { bd = d; best = { i, j, cw, ch, u }; }
  }
  return best;
}

// === bodies ===
// Very plain bodies, one man high (like gfx/arsenal.js), looking along +z; every vertex carries aPart = (takes the owner's
// colour, how much it flutters, the foot). The foot is a long dark quad on the ground away from the sun: the shadow,
// baked in (no shadow map for the small ones); its normal looks down, so that only the ground's dim light falls on it.
const _c = new THREE.Color(), SUN = [0.75, -0.66];       // where the shadows fall on the ground (the sun of gfx/daylight.js at noon)
const FACE = { r: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], l: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], t: [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
               b: [[0, -1, 0], [1, 0, 0], [0, 0, 1]], f: [[0, 0, 1], [1, 0, 0], [0, 1, 0]], k: [[0, 0, -1], [0, 1, 0], [1, 0, 0]] };
/** a box w x h x d around (x, y, z), tipped by `rx` about x; `skip`: the faces nobody sees (t b f k l r) */
const box = (w, h, d, x, y, z, color, { team = 0, skip = 'b', rx = 0, flut = 0 } = {}) => (P, N, C, A) => {
  _c.set(color); const cs = Math.cos(rx), sn = Math.sin(rx), half = [w / 2, h / 2, d / 2];
  for (const [key, [n, u, v]] of Object.entries(FACE)) {
    if (skip.includes(key)) continue;
    const corner = (su, sv) => {
      const p = [0, 1, 2].map(i => n[i] * half[i] + u[i] * su * half[i] + v[i] * sv * half[i]);
      return [p[0] + x, p[1] * cs - p[2] * sn + y, p[1] * sn + p[2] * cs + z];
    };
    const nn = [n[0], n[1] * cs - n[2] * sn, n[1] * sn + n[2] * cs];
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const p = corner(su, sv);
      P.push(...p); N.push(...nn); C.push(_c.r, _c.g, _c.b); A.push(team, flut ? flut * Math.min(1, Math.max(0, (z + d / 2 - p[2]) / d)) : 0, 0);
    }
  }
};
/** a head: an octahedron of radius r, its upper half in `top` (helmet, hat), the lower in `low` */
const head = (r, x, y, z, top, low) => (P, N, C, A) => {
  const T = [0, r, 0], B = [0, -r, 0], ring = [[0, 0, r], [r, 0, 0], [0, 0, -r], [-r, 0, 0]];
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4];
    for (const [tri, col] of [[[T, a, b], top], [[B, b, a], low]]) {
      const e1 = [0, 1, 2].map(k => tri[1][k] - tri[0][k]), e2 = [0, 1, 2].map(k => tri[2][k] - tri[0][k]);
      const nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...nn);
      _c.set(col);
      for (const p of tri) { P.push(p[0] + x, p[1] + y, p[2] + z); N.push(nn[0] / l, nn[1] / l, nn[2] / l); C.push(_c.r, _c.g, _c.b); A.push(0, 0, 0); }
    }
  }
};
/** a ridge tent w wide, h high, d deep: two slopes, two gables, the way in dark */
const tent = (w, h, d) => (P, N, C, A) => {
  const a = w / 2, b = d / 2, put = (pts, n, col) => { _c.set(col); const l = Math.hypot(...n); for (const i of pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { P.push(...pts[i]); N.push(n[0] / l, n[1] / l, n[2] / l); C.push(_c.r, _c.g, _c.b); A.push(0, 0, 0); } };
  put([[a, 0, b], [a, 0, -b], [0, h, -b], [0, h, b]], [h, a, 0], '#b8aa86'); put([[-a, 0, -b], [-a, 0, b], [0, h, b], [0, h, -b]], [-h, a, 0], '#a89a78');
  put([[-a, 0, b], [a, 0, b], [0, h, b]], [0, 0, 1], '#a39573'); put([[a, 0, -b], [-a, 0, -b], [0, h, -b]], [0, 0, -1], '#9a8d6d'); put([[-a * 0.3, 0, b + 0.01], [a * 0.3, 0, b + 0.01], [0, h * 0.72, b + 0.01]], [0, 0, 1], '#4a4030');
};
/** the long shadow: w wide, reaching l away from the sun (it does not turn with the figure: aPart.z) */
const foot = (w, l) => (P, N, C, A) => {
  const [ax, az] = SUN, bx = -az, bz = ax, p = (a, b) => [ax * a + bx * b, 0.012, az * a + bz * b];
  const q = [p(-0.15, -w / 2), p(l, -w / 2), p(l, w / 2), p(-0.15, w / 2)];
  const up = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) > 0;   // seen from above
  for (const i of up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { P.push(...q[i]); N.push(0, -1, 0); C.push(0.75, 0.72, 0.68); A.push(0, 0, 1); }
};
function geometry(P, N, C, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 3));
  return g;
}
const body = list => { const P = [], N = [], C = [], A = []; for (const f of list) f(P, N, C, A); return geometry(P, N, C, A); };
const SKIN = '#e2b48a', WOOD = '#8a6440', DARK = '#2c2824', IRON = '#55595c', GOLD = '#e8c050', WHITE = '#ffffff', TINT = '#c8c8c0';
// the epochs' looks: legs, helmet or hat, the weapon [w, h, d, x, y, z, colour, tilt], a shield [w, h, z], the horses
const LOOK = {
  welt: { leg: '#5c5a46', hat: '#59624c', arm: [0.035, 0.8, 0.035, 0.15, 0.62, -0.09, DARK, -0.4], horse: '#6a4a30', gun: IRON },
  mittelmeer: { leg: SKIN, hat: '#c08a3e', arm: [0.03, 1.7, 0.03, 0.2, 0.82, 0.07, WOOD, 0], shield: [0.3, 0.48, 0.13], horse: '#7a4a2c', gun: IRON },
  mesopotamien: { leg: SKIN, hat: '#a09070', arm: [0.03, 1.9, 0.03, 0.2, 0.92, 0.06, WOOD, 0], shield: [0.26, 0.34, 0.13], horse: '#8a5a34', gun: IRON },
  mittelalter: { leg: '#524b42', hat: '#7a8086', arm: [0.03, 2.2, 0.03, 0.19, 1.08, 0.16, WOOD, 0.16], horse: '#8a5c36', gun: IRON },
  ostasien: { leg: '#3b3834', hat: '#2a2625', arm: [0.03, 2.05, 0.03, 0.19, 1.02, 0.13, WOOD, 0.13], horse: '#6e4429', gun: '#b88844' },
  nordamerika: { leg: '#e6ddc8', hat: '#25221f', arm: [0.035, 1.0, 0.035, 0.16, 0.86, -0.03, WOOD, 0.14], horse: '#5a3a24', gun: '#b08040' },
  emukrieg: { leg: '#8f8358', hat: '#a08a5c', arm: [0.035, 0.8, 0.035, 0.15, 0.62, -0.09, DARK, -0.4], horse: '#6a4a30', gun: IRON },
  weltraum: { leg: '#dfe5ea', hat: '#eef2f5', face: '#f0b24a', arm: [0.05, 0.7, 0.05, 0.16, 0.6, 0.16, '#4b535c', -1.1], horse: '#8a949e', gun: '#8fa3b5' },
};
inherit(LOOK);
// 38, 46, 56, 56, 40, 34 and 24 triangles
const BODY = {
  man: o => body([box(0.085, 0.44, 0.11, -0.062, 0.21, 0.015, o.leg, { skip: 'tb' }), box(0.085, 0.44, 0.11, 0.062, 0.21, -0.02, o.leg, { skip: 'tb' }), box(0.24, 0.2, 0.15, 0, 0.5, 0, WHITE, { team: 1, skip: 't' }), box(0.29, 0.2, 0.17, 0, 0.69, 0, WHITE, { team: 1, skip: 'b' }), box(0.07, 0.32, 0.08, -0.18, 0.61, 0.03, WHITE, { team: 1, skip: 'tb', rx: -0.25 }), box(0.07, 0.3, 0.08, 0.175, 0.62, 0.05, WHITE, { team: 1, skip: 'tb', rx: -0.5 }), head(0.1, 0, 0.87, 0.01, o.hat, o.face || SKIN),
    box(o.arm[0], o.arm[1], o.arm[2], o.arm[3], o.arm[4], o.arm[5], o.arm[6], { skip: 'tb', rx: o.arm[7] }),
    ...(o.shield ? [box(o.shield[0], o.shield[1], 0.03, -0.12, 0.5, o.shield[2], WHITE, { team: 1, skip: 'tbklr' })] : []), foot(0.32, 0.72)]),
  emu: () => body([box(0.34, 0.34, 0.66, 0, 0.62, -0.04, '#5f4833'), box(0.2, 0.05, 0.42, 0, 0.81, -0.05, WHITE, { team: 1 }), box(0.045, 0.46, 0.05, -0.08, 0.22, 0.02, '#6e675c', { skip: 'tb' }), box(0.045, 0.46, 0.05, 0.08, 0.22, -0.03, '#6e675c', { skip: 'tb' }),
    box(0.075, 0.44, 0.075, 0, 0.92, 0.29, '#58656e', { skip: 'tb', rx: 0.1 }), box(0.08, 0.075, 0.2, 0, 1.13, 0.36, '#241d19'), foot(0.42, 0.9)]),
  rider: o => body([box(0.3, 0.34, 1.3, 0, 0.78, 0, o.horse), box(0.24, 0.62, 0.12, 0, 0.31, 0.45, o.horse, { skip: 'tb' }), box(0.24, 0.62, 0.12, 0, 0.31, -0.45, o.horse, { skip: 'tb' }),
    box(0.16, 0.5, 0.22, 0, 1.1, 0.62, o.horse, { skip: 'tb', rx: 0.45 }), box(0.3, 0.55, 0.22, 0, 1.2, -0.05, WHITE, { team: 1 }), foot(0.45, 0.94)]),
  elephant: () => body([box(0.9, 0.9, 1.6, 0, 1.35, 0, '#8b8680'), box(0.8, 0.95, 0.3, 0, 0.47, 0.5, '#7f7a74', { skip: 'tb' }), box(0.8, 0.95, 0.3, 0, 0.47, -0.5, '#7f7a74', { skip: 'tb' }),
    box(0.62, 0.7, 0.5, 0, 1.5, 0.95, '#8b8680'), box(0.16, 0.95, 0.16, 0, 0.9, 1.2, '#8b8680', { skip: 'tb', rx: 0.12 }), box(0.75, 0.42, 0.75, 0, 2.0, -0.15, WHITE, { team: 1 }), foot(0.83, 1.21)]),
  chariot: o => body([box(0.6, 0.36, 1.0, 0, 0.78, 0.75, o.horse), box(0.55, 0.6, 0.1, 0, 0.3, 1.05, o.horse, { skip: 'tb' }), box(0.55, 0.6, 0.1, 0, 0.3, 0.45, o.horse, { skip: 'tb' }),
    box(0.6, 0.45, 0.45, 0, 0.62, -0.3, WHITE, { team: 1 }), box(0.85, 0.56, 0.07, 0, 0.28, -0.3, WOOD, { skip: 'tb' }), box(0.3, 0.5, 0.25, 0, 1.08, -0.3, WHITE, { team: 1 }), foot(0.68, 1.21)]),
  tank: () => body([box(1.7, 0.55, 3.3, 0, 0.28, 0, '#3e3d36'), box(1.45, 0.42, 2.7, 0, 0.76, -0.1, TINT, { team: 1 }), box(1.0, 0.42, 1.1, 0, 1.18, -0.25, TINT, { team: 1 }),
    box(0.13, 0.13, 1.6, 0, 1.22, 1.05, IRON, { skip: 'fk' }), foot(1.42, 2.2)]),
  gun: o => body([box(1.4, 0.72, 0.1, 0, 0.36, 0, DARK, { skip: 'tb' }), box(0.16, 0.16, 1.7, 0, 0.72, 0.35, o.gun, { skip: 'fk', rx: -0.1 }),
    box(0.14, 0.12, 1.5, 0, 0.32, -0.85, WOOD, { skip: 'fk', rx: 0.28 }), box(1.1, 0.5, 0.05, 0, 0.8, 0.12, TINT, { team: 1, skip: 'tb' }), foot(1.05, 1.65)]),
  // the camp: a ridge tent of canvas, its gable to the front, a strip of the owner's colour along the ridge
  tent: () => body([tent(1.5, 1.35, 2.3), box(0.16, 0.1, 2.34, 0, 1.32, 0, WHITE, { team: 1, skip: 'b' }), box(0.05, 1.3, 0.05, 0, 0.65, 1.16, WOOD, { skip: 'tb' }), foot(1.3, 1.2)]),
  flag: () => body([box(0.04, 2.0, 0.04, 0, 1.0, 0, WOOD, { skip: 'tb' }), box(0.02, 0.42, 0.62, 0, 1.68, -0.33, WHITE, { team: 1, skip: 'tb', flut: 1 }), head(0.06, 0, 2.04, 0, GOLD, GOLD)]),
};

/** the detailed model of a kind as a body of the crowd: as tall as the plain one, the owner's colour where the board piece has it; null: none */
function fineBody(epoch, kind) {
  const [from, slot, size] = FINE_OF[epoch]?.[kind] || FINE[kind] || [], list = slot ? parts(from || epoch, slot, 0) : null;
  if (!list) return null;
  const own = list.filter(p => p.team), rest = list.filter(p => !p.team), g = merge([...own, ...rest], { ao: 0.4 }), n = g.attributes.position.count;
  const k = own.reduce((a, p) => a + (p.g.index ? p.g.index.count : p.g.attributes.position.count), 0), part = new Float32Array(n * 3);
  for (let i = 0; i < k; i++) part[i * 3] = 1;
  g.setAttribute('aPart', new THREE.BufferAttribute(part, 3)); g.scale(size, size, size);
  for (const p of list) p.g.dispose();
  return g;
}

/** a kind's bodies for others who need men (gfx/patrols.js): {plain, fine} */
export const figure = (epoch, kind) => ({ plain: BODY[kind](LOOK[epoch] || LOOK.welt), fine: fineBody(epoch, kind) });
/** GLSL: the owner's colour as a uniform wears it: the cloth dull and dark, sleeves, shoulders and the band of the hat bright; k: how near one is */
export const CLOTH = `vec3 cloth(vec3 own, vec3 at, float k) { float lum = dot(own, vec3(0.3, 0.59, 0.11)); vec3 wool = mix(vec3(lum), own, 0.62) * 0.46; return mix(own, wool, k * (1.0 - smoothstep(0.12, 0.17, abs(at.x)) * 0.75) * (1.0 - step(0.74, at.y) * 0.6)); }`;

// === shader ===
// uTerr: per territory three texels: (where its men stand x, y, z, shown since) (hidden since, turned from, turned to, turning since)
// (owner's colour, -). The step comes from the camera (uEye) and the zoom (uZoom) as crowdLevel() has it.
const f6 = v => v.toFixed(6);
const HEAD = `uniform sampler2D uTerr; uniform float uTerrN; uniform float uTime; uniform float uZoom; uniform float uS, uCamp, uDone, uHide, uClear, uOnly, uLow, uMetre; uniform vec3 uFrom; uniform vec2 uOff;
${HIGH}
/** where a place (from the group's own) stands on the ground that is drawn, in units; only below the board */
float crGround(vec2 p) { return groundAt(p * uMetre + uOff) / uMetre; }
 uniform vec3 uEye;
vec4 crTex(float tid, float row) { return texture2D(uTerr, vec2((tid + 0.5) / uTerrN, (row + 0.5) / 4.0)); }
float crLevel(vec3 c) { return uOnly > 0.5 ? 4.0 * uDone : clamp(${f6(LK)} * log(${f6(D0)} / max(uZoom, distance(uEye, c))), 0.0, 4.0); }
vec3 crMid(vec4 a, float tid) { vec4 o = crTex(tid, 3.0); return a.xyz + vec3(o.x, 0.0, o.y) * uCamp; }
float crLive(vec4 a, vec4 b) { return clamp((uTime - a.w) / ${f6(FADE)}, 0.0, 1.0) * (1.0 - clamp((uTime - b.x) / ${f6(FADE)}, 0.0, 1.0)); }
`;
// a figure: shown from its step on (aFrom.w), sized from the piece's size to its own (aMisc.x) by one factor a step, on its
// way from the piece (aFrom.xyz) to its place (aFinal.xyz); turned by the territory's turn; cloth flutters, a few sway
/** fine: the detailed model, shown only from uFine on; the plain body only below it, its shadow always */
const main = fine => `
  vec4 crA = crTex(aMisc.y, 0.0), crB = crTex(aMisc.y, 1.0), crD = crTex(aMisc.y, 2.0), crO = crTex(aMisc.y, 3.0);
  float crL = crLevel(crMid(crA, aMisc.y)), crK = uS * uK, crWide = uCamp * pow(crO.z, uDone);
  float crShow = crLive(crA, crB) * smoothstep(aFrom.w, aFrom.w + 0.3, crL) * (1.0 - aMisc.w);
  float crSize = crK * pow(aMisc.x / crK, crL * 0.25) * crWide;
  vec3 crOff = vec3(crO.x, 0.0, crO.y), crAt = crA.xyz + crOff * uCamp + (mix(aFrom.xyz, aFinal.xyz, smoothstep(0.3, 2.3, crL)) - crOff) * crWide;
  if (uLow > 0.5) crAt.y = crGround(crAt.xz) - 0.04 * crSize;      // below the board every man stands on the ground that is drawn there
  vec3 crEye = crAt; if (uLow > 0.5) crEye.y = crA.y + crO.w; float crRaw = crSize / max(distance(uEye, crEye), 0.0000001);      // (who is drawn in detail is chosen by the same measure in _fine())
  if (uClear > 0.0) crSize *= smoothstep(0.62, 1.0, distance(uEye, crAt) / uClear);      // nobody stands right before the lens
  crSize *= mix(1.0, 0.93 + 0.14 * fract(aMisc.z * 17.0), uWool); crAt.xz += uWool * (fract(aMisc.z * vec2(31.0, 47.0)) - 0.5) * 0.22 * crSize;      // no two men are cast in one mould
  float crYaw = uWool * (aMisc.z - 0.5) * 0.3 + aFinal.w + mix(crB.y, crB.z, smoothstep(crB.w, crB.w + 0.7, uTime));
  ${fine ? 'crSize *= step(uFine, crRaw) * crShow;' : 'if (aPart.z < 0.5 && uCoarse > 0.5) crSize *= 1.0 - step(uFine, crRaw); crSize *= crShow;'}
  crC = cos(crYaw); crS = sin(crYaw);
  vec3 crP = position;
  crP.x += aPart.y * 0.1 * sin(uTime * 5.3 + aMisc.z * 41.0 + position.z * 8.0);
  crP.z += crP.y * step(0.7, aMisc.z) * 0.06 * sin(uTime * (1.2 + aMisc.z) + aMisc.z * 57.0);
  vec3 crPos = crAt + (aPart.z > 0.5 ? crP : vec3(crC * crP.x + crS * crP.z, crP.y, crC * crP.z - crS * crP.x)) * crSize;
  vColor.rgb = color.rgb * mix(vec3(1.0), uWool > 0.5 ? cloth(crD.rgb, position, smoothstep(0.15, 0.6, uDone)) : crD.rgb, aPart.x);`;
function crowdMaterial(U, k0, bar, fine = false, replaced = false, wool = false) {
  const m = fine ? modelMaterial() : new THREE.MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => 'bollwerk-crowd-7' + (fine ? 'f' : '');
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uK: { value: k0 }, uWool: { value: wool ? 1 : 0 }, uCoarse: { value: replaced ? 1 : 0 }, uFine: bar });
    sh.vertexShader = HEAD + 'attribute vec4 aFinal;\nattribute vec4 aFrom;\nattribute vec4 aMisc;\nattribute vec3 aPart;\nuniform float uK;\nuniform float uCoarse;\nuniform float uFine, uWool;\nfloat crC, crS;\n' + CLOTH + '\n' + sh.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>' + main(fine))
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = aPart.z > 0.5 ? normal : vec3(crC * normal.x + crS * normal.z, normal.y, crC * normal.z - crS * normal.x);')
      .replace('#include <begin_vertex>', 'vec3 transformed = crPos;');
  };
  return m;
}
/** a board piece's material (and its shadow's) learns to shrink away while its territory's men are shown: it needs the
 *  instance attribute aTid (the territory; -1: the fort, the bombers) and the crowd's uniforms */
export function crowdPatch(mat, U) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '|crowd-7';
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = HEAD + 'attribute float aTid;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      if (aTid >= 0.0) { vec4 crA = crTex(aTid, 0.0), crB = crTex(aTid, 1.0); float crL = crLevel(crMid(crA, aTid)), crN = crLive(crA, crB); transformed *= (1.0 - crN * smoothstep(0.45, 1.35, crL)) * mix(1.0, pow(${f6(U_MAX * 1.8)} / uS, crL * 0.25), crN * min(1.0, 4.0 - 4.0 * uCamp)); }      // as small as the men around it, who are there before it goes
      else if (aTid < -1.5) transformed *= -2.0 - aTid == uHide ? 0.0 : 1.0;      // a castle
      else transformed *= uCamp;`)
      // castle and pieces draw together around the castle's foot, which stands on the ground as it is seen
      .replace('#include <project_vertex>', `vec4 crW = instanceMatrix * vec4(transformed, 1.0); float crT = aTid < -1.5 ? -2.0 - aTid : aTid;
      if (crT >= 0.0 && uCamp < 1.0) { vec3 crF = crTex(crT, 0.0).xyz + uFrom; vec3 crI = instanceMatrix[3].xyz; crW.xyz = vec3(crF.x, 0.0, crF.z) + vec3(crI.x - crF.x, 0.0, crI.z - crF.z) * uCamp + (crW.xyz - crI) * uCamp; if (uLow > 0.5) crW.y += crGround(crF.xz - uFrom.xz + (crI.xz - crF.xz) * uCamp) - 0.02 * uCamp * uS; else crW.y += crF.y; }
      vec4 mvPosition = modelViewMatrix * crW; gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
      worldPosition = modelMatrix * crW;
      #endif`);
  };
  return mat;
}

// === crowd ===
export class Crowd {
  /** land: buildTerrain()'s (tidAt, groundAt); spots[tid].banner: where the fort stands; S: the board pieces' size.
   *  pieces(tid) -> [{kind, x, y, z}]: the board pieces of a territory (units.js sets it) */
  constructor(land, spots, S) {
    const n = spots.length;
    Object.assign(this, { land, spots, S, n, pieces: null, state: null, epoch: null, men: MEN_ELSE, quality: 2, B: 0, time: 0, dirty: false });
    this.group = new THREE.Group();
    const d = new Float32Array(n * 16);
    // the point a territory's step is measured from: where its men are drawn up, not the fort behind them
    spots.forEach((s, i) => { d.set([s.banner.x, s.banner.y, s.banner.z, BIG], i * 4); d.set([0, 1.4 * S, 1, 0], (3 * n + i) * 4); d.set([BIG, 0, 0, 0], (n + i) * 4); d.set([1, 1, 1, s.banner.y], (2 * n + i) * 4); });
    this.tex = new THREE.DataTexture(d, n, 4, THREE.RGBAFormat, THREE.FloatType);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    this.uniforms = { uTerr: { value: this.tex }, uTerrN: { value: n }, uTime: { value: 0 }, uZoom: { value: 1e4 }, uS: { value: S }, uOnly: { value: 0 }, uLow: { value: 0 }, uMetre: { value: 1 }, uOff: { value: new THREE.Vector2() }, ...SHEET, uFrom: { value: this.group.position }, uCamp: { value: 1 }, uDone: { value: 0 }, uHide: { value: -1 }, uClear: { value: 0 }, uEye: { value: new THREE.Vector3(0, 1e4, 0) } };
    // per territory, all allocated once
    this.armies = new Int32Array(n).fill(-1); this.forms = Array(n).fill('welt'); this.isOn = new Uint8Array(n); this.shown = new Uint8Array(n); this.fight = new Uint8Array(n);
    this.prov = new Float32Array(n); this.far = new Float32Array(n).fill(BIG); this.until = new Float32Array(n); this.rad = new Float32Array(n); this.box = new Float32Array(n * 4);
    this.drawnNow = new Int32Array(n); this.on = new Int32Array(n); this.nOn = 0; this._cand = new Int32Array(n); this._mark = new Uint8Array(n);
    this._fights = new Int32Array(16); this._now = new Int32Array(16); this.nFight = 0; this.turns = 0; this.fadeUntil = 0;
    this.bars = {}; this.cache = new Map(); this.queue = []; this.job = null; this.deadline = 0; this.recompose = false; this.away = true; this.seen = false;
    this._cam = new Float64Array(8).fill(1e9); this._pm = new THREE.Matrix4(); this._fr = new THREE.Frustum(); this._sp = new THREE.Sphere();
    this.meshes = null; this.bufs = null; this.kinds = []; this.figures = 0;
    this.win = new Float64Array(3); this.good = 0; this.step = 0; this.cap = STEPS.length - 1;
    try { const [s, c] = (sessionStorage.getItem('bollwerk.crowd') || '').split('/').map(Number); if (s >= 0 && s < STEPS.length) { this.step = s; this.cap = Math.min(this.cap, c >= 0 ? c : this.cap); } } catch { /* no session: from the start */ }
    this.tan = 0.4; this.rich = 1; this.back = 0;      // rich: the share of the detailed men the machine can bear
    this._budget();
  }

  /** 0: none (everything as before), 1: up to 700, 2: 1500 to 3000 as the frames allow */
  setLevel(q) { if (q === this.quality) return; this.quality = q; this._budget(); this.recompose = true; }
  _budget() {
    const B = this.quality >= 2 ? STEPS[this.step] : this.quality === 1 ? FEW : 0;
    if (B === this.B) return;
    this.B = B;
    if (!B) return this._dropAll();
    for (let k = 0; k < this.nOn; k++) this._need(this.on[k]);      // new layouts for the new budget; the old ones stay till then
    this.recompose = true;
  }
  _step(s) {
    this.step = s; this.good = 0;
    try { sessionStorage.setItem('bollwerk.crowd', s + '/' + this.cap); } catch { /* not remembered */ }
    this._budget();
  }
  /** the frame time while the men are in the picture: under 16 ms for a while, one step up; over it, one step down at once
   *  (and that step is not tried again in this session) */
  _pace(dt) {
    const w = this.win;
    w[0] += dt; w[1]++; if (dt > 0.021) w[2]++;
    if (w[0] < 1) return;
    const mean = w[0] / w[1], slow = w[2] / w[1];
    w[0] = w[1] = w[2] = 0;
    if ((mean > 0.0185 || slow > 0.12) && this.rich > 0.2) { this.rich /= 2; this.recompose = true; return; }      // the detailed men go first
    // smooth again for a while: they come back, twice at most (one stumble is not the machine's measure)
    if (this.rich < 1 && this.back < 2 && mean < 0.0172 && slow < 0.04) { if (++this.good >= 4) { this.good = 0; this.back++; this.rich = Math.min(1, this.rich * 2); this.recompose = true; } return; }
    if (this.quality < 2) return;
    if ((mean > 0.0185 || slow > 0.12) && this.step > 0) { this.cap = this.step - 1; this._step(this.step - 1); }
    else if (mean < 0.0172 && slow < 0.04) { if (++this.good >= 4 && this.step < this.cap) this._step(this.step + 1); }
    else this.good = 0;
  }

  /** the armies and owners as `state` has them (cheap when nothing changed) */
  update(state, colors) {
    this.state = state;
    const ep = epochOf(state.mapId);
    if (ep !== this.epoch || state.mapId !== this.mapId) this._equip(ep, state.mapId);
    this.men = MEN[state.mapId] ?? MEN_ELSE;
    if (!this.rad[0]) this._boxes(state);
    const d = this.tex.image.data, n = this.n;
    let dirty = false;
    state.terr.forEach((t, i) => {
      const c = colors[t.owner], o = (2 * n + i) * 4;
      if (c && (d[o] !== Math.fround(c.r) || d[o + 1] !== Math.fround(c.g) || d[o + 2] !== Math.fround(c.b))) { d[o] = c.r; d[o + 1] = c.g; d[o + 2] = c.b; dirty = true; }
      const form = formOf(state, t.owner);
      if (t.armies !== this.armies[i] || form !== this.forms[i]) { this.armies[i] = t.armies; this.forms[i] = form; if (this.isOn[i]) this._need(i); }
    });
    if (dirty) this.tex.needsUpdate = true;
  }
  /** every territory's extent from its cells */
  _boxes(state) {
    state.terr.forEach((t, i) => {
      const b = this.spots[i].banner;
      let x0 = b.x, z0 = b.z, x1 = b.x, z1 = b.z, r = 1;
      for (const [c, rw] of t.cells) { const x = SQ3 * (c + 0.5 * (rw & 1)), z = 1.5 * rw; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); r = Math.max(r, Math.hypot(x - b.x, z - b.z)); }
      this.box.set([x0 - 1.2, z0 - 1.2, x1 + 1.2, z1 + 1.2], i * 4); this.rad[i] = r + 1;
    });
  }
  /** the bodies of an epoch: one instanced mesh per kind */
  _equip(epoch, map) {
    this._clear();
    this.epoch = epoch; this.mapId = map; this.cache.clear(); this.queue.length = 0; this.job = null;
    for (let k = 0; k < this.nOn; k++) this._hide0(this.on[k]);
    const look = LOOK[epoch] || LOOK.welt;
    this.kinds = [...new Set([...FORMATION[listOf(map)].map(c => c.kind), ...(ALSO[map] || [])]), 'flag', 'tent'];
    this.meshes = []; this.bufs = []; this.fine = []; this._offs = new Int32Array(this.kinds.length);
    for (const kind of this.kinds) { const g = fineBody(epoch, kind), { mesh, buf } = this._mesh(BODY[kind](look), kind, CAP[kind], false, !!g); this.meshes.push(mesh); this.bufs.push(buf); this.fine.push(g && this._mesh(g, kind, FINE_MAX[kind] || FINE_HEAVY, true)); }
    this.recompose = true;
  }
  _mesh(g, kind, cap, fine = false, replaced = false) {
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aFinal', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('aFrom', new THREE.InterleavedBufferAttribute(buf, 4, 4)); g.setAttribute('aMisc', new THREE.InterleavedBufferAttribute(buf, 4, 8));
    const mesh = new THREE.InstancedMesh(g, crowdMaterial(this.uniforms, K0[kind], this.bars[kind] ||= { value: BIG }, fine, replaced, ['man', 'rider', 'gun', 'tank'].includes(kind)), cap);
    mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.castShadow = mesh.receiveShadow = false;
    this.group.add(mesh);
    return { mesh, buf };
  }
  _clear() {
    for (const m of [...this.meshes || [], ...(this.fine || []).filter(Boolean).map(f => f.mesh)]) { this.group.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); }
    this.meshes = this.bufs = this.fine = null;
  }

  // --- texture ---
  _row(tid, row, i, v) { this.tex.image.data[(row * this.n + tid) * 4 + i] = v; this.tex.needsUpdate = true; }
  /** the men of a territory come (fading in, the pieces shrink) */
  _show(tid) {
    const L = this.cache.get(tid);
    if (!L || !L.drawn) return this._hide0(tid);
    const b = this.spots[tid].banner; this._row(tid, 3, 0, L.at[0] - b.x); this._row(tid, 3, 1, L.at[1] - b.z); this._row(tid, 3, 2, U_MAX / L.u);     // the step is measured from the middle of what stands there; below, every man has his true size
    this._cam[0] = 1e9;
    if (this.shown[tid]) return;
    this.shown[tid] = 1; this._row(tid, 0, 3, this.time); this._row(tid, 1, 0, this.fight[tid] ? this.time : BIG); this.fadeUntil = this.time + FADE + 0.1;
  }
  /** gone at once: only when nobody sees it (out of the picture, too far, rebuilt to nothing) */
  _hide0(tid) { if (this.shown[tid]) { this.shown[tid] = 0; this._row(tid, 0, 3, BIG); this.fadeUntil = this.time + 0.1; } }

  // --- the territories in view ---
  _on(tid) { this.isOn[tid] = 1; this.prov[tid] = 0; this._need(tid); this.recompose = true; }
  _off(tid) { this.isOn[tid] = 0; this._hide0(tid); this.recompose = true; }
  _dropAll() { for (let k = 0; k < this.nOn; k++) this._off(this.on[k]); this.nOn = 0; this.queue.length = 0; this.job = null; this._compose(); }
  _key(tid) { return this.forms[tid] + '|' + this.armies[tid] + '|' + Math.min(this.armies[tid] * this.men, this.B || STEPS[0]); }
  _need(tid) {
    const L = this.cache.get(tid);
    if (L && L.key === this._key(tid)) { this._show(tid); this.recompose = true; }
    else if (!this.queue.includes(tid)) this.queue.push(tid);
  }
  /** near and in the picture, the nearest first; taken in nearer than given up */
  _look(camera, dist) {
    camera.updateMatrixWorld();
    this._pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this._fr.setFromProjectionMatrix(this._pm);
    const e = camera.position, O = this.group.position, f = this.uniforms.uCamp.value, d = this.tex.image.data, cand = this._cand, mark = this._mark;
    let m = 0, seen = false;
    for (let i = 0; i < this.n; i++) {
      const o = i * 4, q = (3 * this.n + i) * 4, mx = d[o] + O.x + d[q] * f, my = d[o + 1], mz = d[o + 2] + O.z + d[q + 1] * f, dx = mx - e.x, dy = my - e.y, dz = mz - e.z, far = Math.max(dist, Math.sqrt(dx * dx + dy * dy + dz * dz)), was = this.isOn[i];
      if (far > (was ? D_OFF : D_ON) || this.armies[i] <= 0) continue;
      this._sp.center.set(mx, my, mz); this._sp.radius = (this.rad[i] * (was ? 1.6 : 1.2) + 0.5) * f;
      if (!this._fr.intersectsSphere(this._sp) && i !== this.keep) continue;
      this.far[i] = far;
      let j = m++;
      while (j > 0 && this.far[cand[j - 1]] > far) { cand[j] = cand[j - 1]; j--; }
      cand[j] = i;
    }
    m = Math.min(m, MAX_ON);
    for (let k = 0; k < m; k++) mark[cand[k]] = 1;
    for (let k = 0; k < this.nOn; k++) if (!mark[this.on[k]]) this._off(this.on[k]);
    for (let k = 0; k < m; k++) {
      const t = cand[k];
      mark[t] = 0; this.on[k] = t;
      if (!this.isOn[t]) this._on(t);
      // as many men as the step needs, a little ahead; given back only well behind (no copying at every wheel turn)
      const want = this._level(this.far[t]) + 0.35, P = this.prov[t];
      if (want > P || want < P - 1.2) { this.prov[t] = Math.min(4.6, Math.ceil(want * 2) / 2 + 0.5); this.recompose = true; }
      if (this.shown[t] && want > 0.85) seen = true;
    }
    this.nOn = m; this.seen = seen;
  }

  /** there is a way down below the board: the steps of all men hang on the camera's distance alone (curves().done), so that in one picture all are of one size */
  reach(M) { const U = this.uniforms; U.uOnly.value = 1; U.uMetre.value = M; this._cam[0] = 1e9; }
  _level(far) { const U = this.uniforms; return U.uOnly.value ? 4 * U.uDone.value : crowdLevel(U.uZoom.value, far); }
  /** below the board (gfx/near.js): camps and castles draw together around their place by `camp`, and stand on the ground as it is seen there;
   *  origin: the place everything is measured from, close to the eye */
  stand(camp, done, x, z, groundY, keep = -1, off = null) {
    const U0 = this.uniforms;
    U0.uLow.value = groundY ? 1 : 0; if (off) U0.uOff.value.set(...off);
    this.keep = keep;                                    // this one stays, also while it is out of the picture
    const U = this.uniforms, d = this.tex.image.data; U.uCamp.value = camp; U.uDone.value = done; this.group.position.set(x, 0, z); this._cam[0] = 1e9;
    this.spots.forEach(({ banner: b }, i) => { d[i * 4] = b.x - x; const q = (3 * this.n + i) * 4, y = groundY ? groundY(b.x, b.z) : b.y; d[i * 4 + 1] = y; d[i * 4 + 2] = b.z - z; d[q + 3] = groundY && this.isOn[i] ? groundY(b.x + d[q] * camp, b.z + d[q + 1] * camp) - y : 0; }); this.tex.needsUpdate = true;
  }

  /** once a frame: the clock always; the rest only while the camera moves, a layout is being built or a fade runs */
  tick(dt, camera, dist) {
    this.time += dt; this.uniforms.uTime.value = this.time;
    if (!this.B || !this.state || !this.meshes) return;
    const p = camera.position, q = camera.quaternion, c = this._cam;
    if (Math.abs(p.x - c[0]) + Math.abs(p.y - c[1]) + Math.abs(p.z - c[2]) + Math.abs(dist - c[3]) > 1e-4 || Math.abs(q.x - c[4]) + Math.abs(q.y - c[5]) + Math.abs(q.z - c[6]) + Math.abs(q.w - c[7]) > 1e-5) {
      c[0] = p.x; c[1] = p.y; c[2] = p.z; c[3] = dist; c[4] = q.x; c[5] = q.y; c[6] = q.z; c[7] = q.w;
      this.uniforms.uEye.value.copy(p).sub(this.group.position); this.uniforms.uZoom.value = dist;
      this.tan = Math.tan(camera.fov * Math.PI / 360);
      if (dist > D_OFF) { if (this.nOn) this._dropAll(); this.away = true; } else { this.away = false; this._look(camera, dist); if (this.nOn && !this.recompose) this._fine(); }
      if (this.nOn) this.dirty = true;                   // the board pieces' shadows follow their size
    }
    if (this.away) return;                              // far away: nothing at all
    const busy = this.queue.length || this.job;
    if (busy) this._work(2);
    if (this.recompose) this._compose();
    if (this.turns) this._turnBack();
    if (this.time < this.fadeUntil) this.dirty = true;
    if (this.seen && !busy) this._pace(dt); else this.win.fill(0);
  }
  /** builds layouts for at most `ms` milliseconds */
  _work(ms) {
    this.deadline = performance.now() + ms;
    while (performance.now() < this.deadline) {
      if (!this.job) {
        let bi = -1;
        for (let k = 0; k < this.queue.length; k++) { const t = this.queue[k]; if (this.isOn[t] && (bi < 0 || this.far[t] < this.far[this.queue[bi]])) bi = k; }
        if (bi < 0) { this.queue.length = 0; return; }
        const tid = this.queue.splice(bi, 1)[0], key = this._key(tid);
        if (this.cache.get(tid)?.key === key) { this._show(tid); this.recompose = true; continue; }
        this.job = { tid, key, it: this._build(tid, key) };
      }
      const r = this.job.it.next();
      if (r.done) { this._done(this.job, r.value); this.job = null; }
    }
  }
  _done(job, L) {
    const { tid, key } = job;
    if (key !== this._key(tid)) { if (this.isOn[tid] && !this.queue.includes(tid)) this.queue.push(tid); return; }
    this.cache.delete(tid); this.cache.set(tid, L);
    if (this.cache.size > 16) for (const k of this.cache.keys()) if (!this.isOn[k]) { this.cache.delete(k); break; }
    if (this.isOn[tid]) this._show(tid);
    this.recompose = true;
  }
  /** a layout at once (the smoke test) */
  layoutNow(tid) {
    const key = this._key(tid), it = this._build(tid, key);
    this.deadline = Infinity;
    let r;
    do r = it.next(); while (!r.done);
    this.cache.set(tid, r.value);
    return r.value;
  }

  /** one territory's men: ground ─▶ blocks ─▶ room ─▶ men ─▶ order of appearance. Yields when its time slice is used up */
  *_build(tid, key) {
    const b = this.spots[tid].banner, S = this.S, land = this.land, men = this.armies[tid] * this.men, want = Math.min(men, this.B || STEPS[0]);
    const o4 = tid * 4, X0 = this.box[o4], Z0 = this.box[o4 + 1], nx = Math.max(1, Math.ceil((this.box[o4 + 2] - X0) / G)), nz = Math.max(1, Math.ceil((this.box[o4 + 3] - Z0) / G));
    const empty = { key, tid, men, drawn: 0, u: 0, kinds: {}, levels: [0, 0, 0, 0], expect: [0, 0, 0, 0] };
    // the ground: the territory's own land off the fort, then shrunk by the margin (border, coast)
    const own = new Uint8Array(nx * nz), fort = (FORT * S) ** 2;
    for (let j = 0; j < nz; j++) {
      const z = Z0 + (j + 0.5) * G;
      for (let i = 0; i < nx; i++) { const x = X0 + (i + 0.5) * G; own[j * nx + i] = (x - b.x) ** 2 + (z - b.z) ** 2 > fort && land.tidAt(x, z) === tid ? 1 : 0; }
      if (performance.now() > this.deadline) yield;
    }
    const so = sat(own, nx, nz), free = new Uint8Array(nx * nz), full = (2 * M + 1) ** 2;
    let area = 0;
    for (let j = M; j < nz - M; j++) for (let i = M; i < nx - M; i++) if (rect(so, nx, i - M, j - M, i + M + 1, j + M + 1) === full) { free[j * nx + i] = 1; area++; }
    if (!area || !want) return empty;
    const sf = sat(free, nx, nz), px = b.x, pz = b.z + 1.4 * S;               // drawn up before the fort, towards the viewer
    // the largest spacing at which the formation's rectangle finds room; narrow land: shorter lines; no room: fewer men
    let n = want, fit = null, A = null;
    while (!fit && n >= 1) {
      const arrs = wraps(plan(n, this.forms[tid]), GAP_LINE[this.forms[tid]] ?? 5), least = Math.min(...arrs.map(a => a.area)), u0 = Math.min(U_MAX, Math.max(U_MIN, Math.sqrt(area * G * G * 0.5 / least)));
      if (least * U_MIN * U_MIN <= area * G * G) for (let u = u0; !fit && u >= U_MIN * 0.999; u *= 0.86) for (const a of arrs) {
        fit = place(sf, nx, nz, a, u, X0, Z0, px, pz);
        if (fit) { A = a; break; }
        if (performance.now() > this.deadline) yield;
      }
      if (!fit) n = Math.floor(n * 0.75);
    }
    if (!fit) return empty;
    // the men in files: kind, x, z, yaw, block, how coarse a lattice holds them, priority (0 standard, 1 heavy, 2 the rest), the bearer of a flag
    const fk = [], fx = [], fz = [], fy = [], fb = [], fc = [], fp = [], fo = [], list = [];
    const add = (k, x, z, yw, bi, co, pr, of = -1) => { fk.push(k); fx.push(x); fz.push(z); fy.push(yw); fb.push(bi); fc.push(co); fp.push(pr); fo.push(of); return fk.length - 1; };
    for (const { b: k, x, z } of A.put) {
      const bi = list.push(k) - 1, f = k.flags, cnt = k.n - f, cols = k.cols, rc = Math.ceil(cnt / cols) >> 1, cc = cols >> 1, bw = cols * k.sx, pr = HEAVY.has(k.kind) ? 1 : 2, lo = k.loose || 0;
      for (let s = 0; s < f; s++) { const x1 = x + bw / 2 + (f > 1 ? (s - 0.5) * 3 * k.sx : 0), j = add(k.kind, x1, z + 0.4, 0, bi, 6, 0); add('flag', x1 + 0.35 * k.sx, z + 0.4, 0, bi, 6, 0, j); }
      for (let i = 0; i < cnt; i++) {
        const r = Math.floor(i / cols), c = i % cols, h1 = hash2(tid * 4099 + bi * 131 + i, 1), h2 = hash2(i * 7 + bi, tid + 2);
        add(k.kind, x + (c + 0.5 + lo * (h1 - 0.5)) * k.sx, z + (f ? 1.6 : 0) + (r + 0.5 + lo * (h2 - 0.5)) * k.sz, (h1 - 0.5) * (lo ? 0.9 : pr === 1 ? 0.25 : 0.08), bi, Math.min(tz(Math.abs(r - rc)), tz(Math.abs(c - cc))), pr);
      }
      if (performance.now() > this.deadline) yield;
    }
    for (const r of A.spread) {
      const k = r.s, bi = list.push(k) - 1, pitch = r.w / r.colsN, mid = r.colsN >> 1, lo = k.loose || 0, pr = HEAVY.has(k.kind) ? 1 : 2;
      for (let i = 0; i < k.n; i++) {
        const row = Math.floor(i / r.colsN), c = i % r.colsN, h1 = hash2(tid * 4099 + bi * 131 + i, 5), h2 = hash2(i * 7 + bi, tid + 9);
        add(k.kind, Math.min(r.w / 2 - pitch * 0.25, -r.w / 2 + (c + 0.5 + (row & 1) * 0.5 + lo * (h1 - 0.5)) * pitch), r.z + (row + 0.5 + lo * (h2 - 0.5)) * k.sz, (h1 - 0.5) * (lo ? 0.9 : 0.25), bi, tz(Math.abs(c - mid)), pr);
      }
    }
    // on the ground: from files to the world; who would stand off the territory stays away
    const N = fk.length, u = fit.u, wx = new Float32Array(N), wy = new Float32Array(N), wz = new Float32Array(N), alive = new Uint8Array(N);
    const left = X0 + fit.i * G + (fit.cw * G - A.W * u) / 2, front = Z0 + (fit.j + fit.ch) * G - (fit.ch * G - A.D * u) / 2;
    for (let i = 0; i < N; i++) {
      wx[i] = left + (fx[i] - A.x0) * u; wz[i] = front - fz[i] * u;
      const g = land.groundAt(wx[i], wz[i]);
      alive[i] = g.tid === tid && (fo[i] < 0 || alive[fo[i]]) ? 1 : 0; wy[i] = g.y;
      if ((i & 127) === 127 && performance.now() > this.deadline) yield;
    }
    // the pieces' shares: the heavy blocks first (to the heavy pieces), then the horse, then the foot; by the armies they stand for
    const P = (this.pieces && this.pieces(tid)) || [];
    if (!P.length) P.push({ kind: 'soldier', x: b.x, y: b.y, z: b.z });
    const size = new Int32Array(list.length);
    for (let i = 0; i < N; i++) if (alive[i] && fo[i] < 0) size[fb[i]]++;
    const order = list.map((_, i) => i).sort((p, q) => (HEAVY.has(list[p].kind) ? 0 : list[p].kind === 'rider' ? 1 : 2) - (HEAVY.has(list[q].kind) ? 0 : list[q].kind === 'rider' ? 1 : 2) || p - q);
    const total = size.reduce((a, v) => a + v, 0), wsum = P.reduce((a, p) => a + (WEIGHT[p.kind] || 1), 0), grp = new Int32Array(list.length);
    let acc = 0, pi = 0, accW = WEIGHT[P[0].kind] || 1;
    for (const bi of order) {
      while (pi < P.length - 1 && acc + size[bi] / 2 > accW / wsum * total) { pi++; accW += WEIGHT[P[pi].kind] || 1; }
      grp[bi] = pi; acc += size[bi];
    }
    if (performance.now() > this.deadline) yield;
    // the order of appearance within each piece: standards, heavy pieces, then from the coarsest lattice to the finest
    const keys = new Float64Array(total); let nk = 0;
    const gn = new Int32Array(P.length);
    for (let i = 0; i < N; i++) if (alive[i] && fo[i] < 0) {
      const g = grp[fb[i]], key = (fp[i] === 0 ? 0 : fp[i] === 1 ? 1 : 2 + (6 - fc[i])) + 0.999 * hash2(tid * 7919 + i, 11);
      keys[nk++] = (g * 1e6 + Math.floor(key * 1e5)) * 65536 + i; gn[g]++;
    }
    if (performance.now() > this.deadline) yield;
    keys.sort();
    const appear = new Float32Array(N), CUT = [0, ...PER];
    for (let k = 0, g = -1, r = 0; k < nk; k++) {
      const i = keys[k] % 65536, gi = grp[fb[i]];
      if (gi !== g) { g = gi; r = 0; }
      const lv = r < PER[0] ? 0 : r < PER[1] ? 1 : r < PER[2] ? 2 : 3, lo = CUT[lv], hi = lv < 3 ? Math.min(gn[g], PER[lv]) : gn[g];
      appear[i] = Math.floor((lv + 0.7 * (r - lo) / Math.max(1, hi - lo)) * 1e5) / 1e5; r++;      // on a grid: sorted it stays sorted as float32
    }
    for (let i = 0; i < N; i++) if (fo[i] >= 0) appear[i] = Math.max(appear[fo[i]], 0.3);     // a standard flies beside the pieces already
    if (performance.now() > this.deadline) yield;
    // packed per kind in the order of appearance, places from the fort: (x, y, z, yaw) (piece x, y, z, step) (size, territory, seed, hidden)
    const kinds = {}, KI = this.kinds, ord = new Float64Array(N); let no = 0;
    for (let i = 0; i < N; i++) if (alive[i]) { const ki = KI.indexOf(fk[i]); if (ki >= 0) ord[no++] = (ki * 8 * 1e5 + Math.round(appear[i] * 1e5)) * 65536 + i; }
    const sorted = ord.subarray(0, no).sort(), cnt = new Int32Array(KI.length);
    for (let k = 0; k < no; k++) cnt[Math.floor(Math.floor(sorted[k] / 65536) / 8e5)]++;
    KI.forEach((kind, ki) => { if (cnt[ki]) kinds[kind] = { data: new Float32Array(cnt[ki] * STRIDE), a: new Float32Array(cnt[ki]) }; });
    const fill = new Int32Array(KI.length), levels = [0, 0, 0, 0];
    for (let k = 0; k < no; k++) {
      const i = sorted[k] % 65536, ki = Math.floor(Math.floor(sorted[k] / 65536) / 8e5), dst = kinds[KI[ki]], j = fill[ki]++, o = j * STRIDE, pc = P[grp[fb[i]]], D = dst.data;
      D[o] = wx[i] - b.x; D[o + 1] = wy[i] - b.y; D[o + 2] = wz[i] - b.z; D[o + 3] = fy[i]; D[o + 4] = pc.x - b.x; D[o + 5] = pc.y - b.y; D[o + 6] = pc.z - b.z; D[o + 7] = appear[i];
      D[o + 8] = H_MAN * u; D[o + 9] = tid; D[o + 10] = hash2(tid * 977 + i, 3); D[o + 11] = 0; dst.a[j] = appear[i];
      if (fo[i] < 0) for (let L = 0; L < 4; L++) if (appear[i] < L + 1) levels[L]++;
      if ((k & 255) === 255 && performance.now() > this.deadline) yield;
    }
    // the camp behind the men: the more armies, the more tents, in rows, a lane between; it stands before the pieces are gone
    if (this.forms[tid] !== 'emus') { const want = Math.min(28, 5 + Math.round(3.2 * Math.sqrt(this.armies[tid]))), row = Math.ceil(want / 2), pitch = 2.9 * u, T = [], mid = left + A.W * u / 2, back = front - A.D * u - 2.6 * u;
      for (let i = 0; i < want * 3 && T.length < want; i++) { const r = Math.floor(i / row), c = i % row, x = mid + (c % 2 ? 1 : -1) * Math.ceil(c / 2) * pitch + (hash2(tid + i, 7) - 0.5) * u * 0.5, z = back - r * 3.8 * u, g = land.groundAt(x, z); if (g.tid === tid && (x - b.x) ** 2 + (z - b.z) ** 2 > fort * 1.1) T.push([x, g.y, z, (hash2(i, tid) - 0.5) * 0.16]); }
      if (T.length) { const data = new Float32Array(T.length * STRIDE), a = new Float32Array(T.length); T.forEach((q, i) => { const o = i * STRIDE; a[i] = Math.fround(0.15 + 2.7 * (i / T.length) ** 0.75); data.set([q[0] - b.x, q[1] - b.y, q[2] - b.z, q[3], q[0] - b.x, q[1] - b.y, q[2] - b.z, a[i], H_MAN * u, tid, hash2(i, 3), 0], o); }); kinds.tent = { data, a }; } }
    const expect = [0, 1, 2].map(L => [...gn].reduce((a, v) => a + Math.min(v, PER[L]), 0)).concat(total);
    return { key, tid, men, drawn: total, u, kinds, levels, expect, at: [X0 + (fit.i + fit.cw / 2) * G, Z0 + (fit.j + fit.ch / 2) * G] };
  }

  /** the needed men of the territories in view, the nearest first, within the budget, into the buffers */
  _compose() {
    this.recompose = false;
    if (!this.meshes) return;
    const off = this._offs.fill(0), count = (L, th) => { let s = 0; for (const k in L.kinds) s += upper(L.kinds[k].a, th); return s; };
    let used = 0;
    for (let k = 0; k < this.nOn; k++) {
      const tid = this.on[k], L = this.cache.get(tid);
      this.drawnNow[tid] = 0;
      if (!L || !L.drawn || !this.shown[tid]) continue;
      let th = this.prov[tid];
      const room = this.B - used;
      if (count(L, th) > room) {                         // over the budget: the latest to appear stay away
        let lo = 0, hi = th;
        for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (count(L, m) <= room) lo = m; else hi = m; }
        th = lo;
      }
      for (let m = 0; m < this.kinds.length; m++) {
        const kind = this.kinds[m], src = L.kinds[kind];
        if (!src) continue;
        const n = Math.min(upper(src.a, th), CAP[kind] - off[m]);
        if (!n) continue;
        this.bufs[m].array.set(src.data.subarray(0, n * STRIDE), off[m] * STRIDE);
        off[m] += n; used += n;
        if (kind !== 'flag' && kind !== 'tent') this.drawnNow[tid] += n;
      }
    }
    this.meshes.forEach((mesh, m) => {
      mesh.count = off[m]; mesh.visible = off[m] > 0;
      const buf = this.bufs[m];
      buf.clearUpdateRanges();
      if (off[m]) { buf.addUpdateRange(0, off[m] * STRIDE); buf.needsUpdate = true; }
    });
    this.figures = used;
    this._fine();
  }
  /** who stands tall enough in the picture for the detailed model: the same measure as in the shader (main), the tallest first when they are too many */
  _fine() {
    const share = this.rich * [0, 0.7, 1][this.quality], pick = this._pick ||= [], d = this.tex.image.data, e = this.uniforms.uEye.value, S = this.S, sp = this._sp, O = this.group.position, camp = this.uniforms.uCamp.value, done = this.uniforms.uDone.value;
    const least = FINE_PX / Math.max(300, globalThis.innerHeight || 0) * 2 * this.tan;
    this.fineNow = 0;
    this.meshes.forEach((mesh, m) => {
      const f = this.fine[m], kind = this.kinds[m];
      if (!f) return;
      const A = this.bufs[m].array, k0 = S * K0[kind], most = Math.floor(share * (FINE_MAX[kind] || FINE_HEAVY));
      let tid = -1, L = 0, way = 0, t = 0, ox = 0, oz = 0, sunk = 0, low = this.uniforms.uLow.value, wide = camp, bar = least; pick.length = 0;
      if (most && !this.away) for (let o = 0, end = mesh.count * STRIDE; o < end; o += STRIDE) {
        if (A[o + 9] !== tid) { tid = A[o + 9]; t = tid * 4; const q = (3 * this.n + tid) * 4; ox = d[q]; oz = d[q + 1]; sunk = d[q + 3]; wide = camp * Math.pow(d[q + 2], done); L = this._level(Math.hypot(d[t] + ox * camp - e.x, d[t + 1] - e.y, d[t + 2] + oz * camp - e.z)); way = smooth(0.3, 2.3, L); }
        if (A[o + 7] >= L) continue;                       // not there yet
        const x = d[t] + ox * camp + (A[o + 4] + (A[o] - A[o + 4]) * way - ox) * wide, y = d[t + 1] + (A[o + 5] + (A[o + 1] - A[o + 5]) * way) * camp * (1 - low) + sunk * low, z = d[t + 2] + oz * camp + (A[o + 6] + (A[o + 2] - A[o + 6]) * way - oz) * wide, size = k0 * Math.pow(A[o + 8] / k0, L * 0.25) * wide, tall = size / Math.max(1e-9, Math.hypot(x - e.x, y - e.y, z - e.z));
        if (tall < least * 0.998) continue;
        sp.center.set(x + O.x, y, z + O.z); sp.radius = size * 2.5;
        if (this._fr.intersectsSphere(sp)) pick.push({ o, tall });
      }
      if (pick.length > most) { pick.sort((a, b) => b.tall - a.tall); bar = pick[most].tall * 1.001; pick.length = most; }
      this.bars[kind].value = most ? bar : BIG;
      pick.forEach((c, n) => f.buf.array.set(A.subarray(c.o, c.o + STRIDE), n * STRIDE));
      f.mesh.count = pick.length; f.mesh.visible = pick.length > 0; f.buf.clearUpdateRanges();
      if (pick.length) { f.buf.addUpdateRange(0, pick.length * STRIDE); f.buf.needsUpdate = true; }
      this.fineNow += pick.length;
    });
  }

  /** for the hand (gfx/play.js): everybody of the territories in sight, as the shader places him on the ground below the board: visit(kind, x, z, yaw, size, seed, his layout's data, his offset, tid); data[offset + 11] = 1 hides him */
  each(visit) {
    const d = this.tex.image.data, e = this.uniforms.uEye.value, O = this.group.position, camp = this.uniforms.uCamp.value, done = this.uniforms.uDone.value, fr = v => v - Math.floor(v);
    if (!this.away && this.meshes) for (let k = 0; k < this.nOn; k++) {
      const tid = this.on[k], Y = this.cache.get(tid), t = tid * 4, q = (3 * this.n + tid) * 4, b = (this.n + tid) * 4; if (!Y?.drawn || !this.shown[tid]) continue;
      const ox = d[q], oz = d[q + 1], wide = camp * Math.pow(d[q + 2], done), L = this._level(Math.hypot(d[t] + ox * camp - e.x, d[t + 1] - e.y, d[t + 2] + oz * camp - e.z)), way = smooth(0.3, 2.3, L), turn = d[b + 1] + (d[b + 2] - d[b + 1]) * smooth(d[b + 3], d[b + 3] + 0.7, this.time);
      for (const kind in Y.kinds) {
        const { data: A, a } = Y.kinds[kind], k0 = this.S * K0[kind], wool = ['man', 'rider', 'gun', 'tank'].includes(kind) ? 1 : 0;
        for (let i = 0, o = 0; i < a.length && a[i] < L; i++, o += STRIDE) {
          const s = A[o + 10], size = k0 * Math.pow(A[o + 8] / k0, L * 0.25) * wide * (wool ? 0.93 + 0.14 * fr(s * 17) : 1);
          visit(kind, O.x + d[t] + ox * camp + (A[o + 4] + (A[o] - A[o + 4]) * way - ox) * wide + wool * (fr(s * 31) - 0.5) * 0.22 * size, O.z + d[t + 2] + oz * camp + (A[o + 6] + (A[o + 2] - A[o + 6]) * way - oz) * wide + wool * (fr(s * 47) - 0.5) * 0.22 * size, wool * (s - 0.5) * 0.3 + A[o + 3] + turn, size, s, A, o, tid);
        }
      }
    }
  }

  // --- life ---
  /** the territory's men turn towards (x, z) for `secs` seconds (Army.face), then back to the front */
  face(tid, x, z, secs = 3) {
    if (!(tid >= 0 && tid < this.n)) return;
    const b = this.spots[tid].banner;
    this._turn(tid, Math.atan2(x - b.x, z - b.z));
    if (!this.until[tid]) this.turns++;
    this.until[tid] = this.time + secs;
  }
  _turn(tid, to) {
    const d = this.tex.image.data, o = (this.n + tid) * 4, from = d[o + 1] + (d[o + 2] - d[o + 1]) * smooth(d[o + 3], d[o + 3] + 0.7, this.time);
    let dd = (to - from) % (Math.PI * 2);
    if (dd > Math.PI) dd -= Math.PI * 2; else if (dd < -Math.PI) dd += Math.PI * 2;
    d[o + 1] = from; d[o + 2] = from + dd; d[o + 3] = this.time; this.tex.needsUpdate = true;
  }
  _turnBack() { for (let i = 0; i < this.n; i++) if (this.until[i] && this.time >= this.until[i]) { this.until[i] = 0; this.turns--; this._turn(i, 0); } }
  /** the battles running (gfx/battle.js): their two territories' men step aside (fade), the board pieces and the battle's
   *  actors play as before; when it is over they come back */
  battle(list) {
    const now = this._now, old = this._fights;
    let m = 0;
    if (list) for (let i = 0; i < list.length && m < 15; i++) { const b = list[i]; if (!b.done || b.t < b.revealAt) { now[m++] = b.from; now[m++] = b.to; } }
    for (let i = 0; i < this.nFight; i++) if (!has(now, m, old[i]) && this.fight[old[i]]) this._fighting(old[i], false);
    for (let i = 0; i < m; i++) if (!this.fight[now[i]]) this._fighting(now[i], true);
    for (let i = 0; i < m; i++) old[i] = now[i];
    this.nFight = m;
  }
  _fighting(tid, on) {
    this.fight[tid] = on ? 1 : 0;
    if (!this.shown[tid]) return;
    if (on) this._row(tid, 1, 0, this.time); else { this._row(tid, 0, 3, this.time); this._row(tid, 1, 0, BIG); }
    this.fadeUntil = this.time + FADE + 0.1;
  }

  /** what a territory truly shows: the men it stands for, the men its layout holds, the figures drawn right now */
  stats(tid) { const L = this.cache.get(tid); return { men: Math.max(0, this.armies[tid]) * this.men, drawn: L ? L.drawn : 0, shown: this.drawnNow[tid] }; }
  dispose() { this._clear(); this.tex.dispose(); this.cache.clear(); }
}
