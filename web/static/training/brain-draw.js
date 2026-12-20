// brain-draw.js -- what the brains are drawn with: curves, the map lying on the table, glows
//
//   tableOf(map, box) ─▶ {lands: [{name, fill, edge, x, y}], at(x, y)}     the board in perspective
//   drawTable(g, table, owners, me, team)                                        the seats in their colours, me the brightest
//   flatOf(map), drawFlat(g, flat, owners, me, team, w)                          the small boards of brain-tree.js
//
// === geometry === drawing === small boards ===
// === geometry ===
export const TAU = Math.PI * 2, STEPS = 18;
const SQ3 = Math.sqrt(3), CORNER = Array.from({ length: 6 }, (_, k) => [Math.cos(Math.PI / 180 * (60 * k - 30)), Math.sin(Math.PI / 180 * (60 * k - 30))]);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = t => t * t * (3 - 2 * t);
/** a wire's points: a curve that leaves and arrives upright (bend 0 … 1) */
export function curve(a, b, bend = .5) {
  const p = new Float32Array(2 * STEPS + 2), dy = (b.y - a.y) * bend;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS, u = 1 - t, c0 = u * u * u, c1 = 3 * u * u * t, c2 = 3 * u * t * t, c3 = t * t * t;
    p[2 * i] = (c0 + c1) * a.x + (c2 + c3) * b.x;
    p[2 * i + 1] = c0 * a.y + c1 * (a.y + dy) + c2 * (b.y - dy) + c3 * b.y;
  }
  return p;
}
/** the map on the table, seen from its near edge: lands as paths, their centres */
export function tableOf(map, box) {
  const K = .34, far = 1 / (1 + K), cx = box.x + box.w / 2;
  const at = (x, y) => { const v = clamp(y / map.H, -.06, 1.06), s = 1 / (1 + K * (1 - v)); return [cx + (x / map.W - .5) * box.w * s, box.y + box.h * (s - far) / (1 - far)]; };
  const NB = [[[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]];
  const lands = map.terr.map((t, i) => {
    const fill = new Path2D(), edge = new Path2D();
    for (const [c, r] of t.cells) {
      const x = SQ3 * (c + .5 * (r & 1)) + SQ3 / 2, y = 1.5 * r + 1, q = [];
      for (const [a, b] of CORNER) q.push(at(x + 1.03 * a, y + 1.03 * b));
      q.forEach(([px, py], k) => (k ? fill.lineTo(px, py) : fill.moveTo(px, py))); fill.closePath();
      NB[r & 1].forEach(([dc, dr], k) => { if (map.cellTerr.get((c + dc) + ',' + (r + dr)) !== i) { edge.moveTo(...q[k]); edge.lineTo(...q[(k + 1) % 6]); } });
    }
    const [x, y] = at(t.x + SQ3 / 2, t.y + 1);
    return { name: t.name, fill, edge, x, y };
  });
  return { lands, at, box, map };
}

// === drawing ===
export const WARM = [255, 160, 79], COOL = [125, 180, 222], IVORY = [246, 232, 202], BRASS = [214, 168, 92];
export const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')';
export const tone = v => (v < 0 ? COOL : WARM);
// the players in the colours of the game that is watched: mine bright, the others a little deeper
let SEATS = ['#e04848', '#3d8bf0', '#3fbf6f', '#e6b322', '#b266e0', '#e07a2e'];
export const setSeats = list => { if (list?.length) SEATS = list; };
const deeper = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .7 + [16, 26, 34][(i - 1) / 2] * .3).toString(16).padStart(2, '0')).join('');
export const colorOf = (o, me) => { const c = SEATS[o] || '#8d8a80'; return o === me ? c : deeper(c); };
const sprites = new Map();
export function glow(c) {
  const key = c.join();
  if (!sprites.has(key)) {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const g = s.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(255,250,236,1)'); q.addColorStop(.14, rgba(c, .95)); q.addColorStop(.4, rgba(c, .28)); q.addColorStop(1, rgba(c, 0));
    g.fillStyle = q; g.fillRect(0, 0, 64, 64); sprites.set(key, s);
  }
  return sprites.get(key);
}
export function trace(g, p, from = 0, to = STEPS) { g.moveTo(p[2 * from], p[2 * from + 1]); for (let i = from + 1; i <= to; i++) g.lineTo(p[2 * i], p[2 * i + 1]); }
export function spot(p, t) { const q = clamp(t) * STEPS, i = Math.min(STEPS - 1, q | 0), k = q - i; return [p[2 * i] + (p[2 * i + 2] - p[2 * i]) * k, p[2 * i + 1] + (p[2 * i + 3] - p[2 * i + 1]) * k]; }
export function drawTable(g, table, owner, me, team) {
  const { box, map } = table, pad = box.w * .018, c = (x, y) => table.at(x * map.W, y * map.H);
  const frame = grow => { const q = [c(-.012, -.05), c(1.012, -.05), c(1.012, 1.05), c(-.012, 1.05)]; g.beginPath(); q.forEach(([x, y], i) => { const dx = i === 0 || i === 3 ? -grow : grow, dy = i < 2 ? -grow * .5 : grow * .7; if (i) g.lineTo(x + dx, y + dy); else g.moveTo(x + dx, y + dy); }); g.closePath(); };
  g.save(); g.lineJoin = 'round'; g.lineWidth = pad; g.shadowColor = '#000b'; g.shadowBlur = 26; g.shadowOffsetY = 12;
  frame(pad * .4); g.fillStyle = '#3a2716'; g.strokeStyle = '#3a2716'; g.fill(); g.stroke(); g.restore();
  g.lineJoin = 'round';
  frame(0); const sea = g.createLinearGradient(0, box.y, 0, box.y + box.h); sea.addColorStop(0, '#0f1c26'); sea.addColorStop(1, '#1a2d39'); g.fillStyle = sea; g.fill();
  g.lineWidth = 1.2; g.strokeStyle = '#b98f50'; g.stroke();
  g.strokeStyle = 'rgba(200,170,110,.075)'; g.lineWidth = 1; g.beginPath();
  for (let i = 1; i < 12; i++) { g.moveTo(...c(i / 12, -.05)); g.lineTo(...c(i / 12, 1.05)); } for (let i = 1; i < 6; i++) { g.moveTo(...c(-.012, i / 6)); g.lineTo(...c(1.012, i / 6)); } g.stroke();
  const order = table.lands.map((_, i) => i).sort((a, b) => table.lands[a].y - table.lands[b].y), color = i => colorOf(owner[i], me, team);
  g.fillStyle = '#060b10'; g.save(); g.translate(0, Math.max(2, box.h * .016)); for (const i of order) g.fill(table.lands[i].fill); g.restore();
  for (const i of order) { g.fillStyle = color(i); g.fill(table.lands[i].fill); }
  const light = g.createLinearGradient(0, box.y, 0, box.y + box.h); light.addColorStop(0, 'rgba(8,14,20,.3)'); light.addColorStop(1, 'rgba(8,14,20,.1)'); g.fillStyle = light; for (const l of table.lands) g.fill(l.fill);
  g.strokeStyle = 'rgba(10,14,18,.85)'; g.lineWidth = 1; for (const l of table.lands) g.stroke(l.edge);
}

// === small boards ===
/** the map seen from above, in its own units */
export function flatOf(map) {
  return { W: map.W, H: map.H, at: map.terr.map(t => [t.x + SQ3 / 2, t.y + 1]), lands: map.terr.map(t => { const p = new Path2D(); for (const [c, r] of t.cells) { const x = SQ3 * (c + .5 * (r & 1)) + SQ3 / 2, y = 1.5 * r + 1; CORNER.forEach(([a, b], k) => (k ? p.lineTo(x + 1.08 * a, y + 1.08 * b) : p.moveTo(x + 1.08 * a, y + 1.08 * b))); p.closePath(); } return p; }) };
}
/** on a canvas w wide */
export function drawFlat(g, flat, owner, me, team, w) {
  const k = w / flat.W; g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#12222e'; g.fillRect(0, 0, w, g.canvas.height); g.setTransform(k, 0, 0, k, 0, 0);
  const by = new Map(); owner.forEach((o, t) => { const c = colorOf(o, me, team); if (!by.has(c)) by.set(c, []); by.get(c).push(t); });
  for (const [c, list] of by) { g.fillStyle = c; for (const t of list) g.fill(flat.lands[t]); }
}
