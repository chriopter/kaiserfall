// map2d.js -- a map as a flat picture on a canvas (the replay player's board). No 3D, no game code.
//
//   loadMap(id, edition)  (a room's config.edition || 1; else the newest, maps/edition.js)
//              ─▶ maps/<id>.js when there is one (an export shaped like worldmap.js's WORLD), else worldmap.js
//              ─▶ {id, found, cols, rows, terr: [{name, cells: [[c, r]], x, y}], adj, links}
//   MapView(canvas, map).draw(state, players, mark)
//       the territories in their owners' colours ─ the borders ─ the sea links ─ the attack's arrow ─ the army counts
//
// The grid: pointy-top hexes of size 1, odd rows shifted right by half a cell (as the game's own).
import { $t } from '../lang/t.js';
import { EDITION, inEdition } from '../maps/edition.js?v=1';
const SQ3 = Math.sqrt(3);
const pos = (c, r) => [SQ3 * (c + 0.5 * (r & 1)), 1.5 * r];
// the neighbour across edge k (the edge between corner k and k + 1; corner k at −30° + 60° k, y down)
const NB = [[[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]];
const CORNER = Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 180 * (60 * k - 30); return [Math.cos(a), Math.sin(a)]; });

function shape(raw, id, found) {
  const cellTerr = new Map();
  const terr = raw.terr.map((w, i) => {
    const cells = [];
    for (let j = 0; j + 1 < w.cells.length; j += 2) { cells.push([w.cells[j], w.cells[j + 1]]); cellTerr.set(w.cells[j] + ',' + w.cells[j + 1], i); }
    let sx = 0, sy = 0, best = Infinity, x = 0, y = 0;
    for (const [c, r] of cells) { const p = pos(c, r); sx += p[0]; sy += p[1]; }
    sx /= cells.length || 1; sy /= cells.length || 1;
    for (const [c, r] of cells) { const p = pos(c, r), d = (p[0] - sx) ** 2 + (p[1] - sy) ** 2; if (d < best) { best = d; x = p[0]; y = p[1]; } }
    return { name: $t(String(w.name)), cont: w.cont, cells, x, y };
  });
  const W = SQ3 * (raw.cols + 0.5), links = [];
  for (const [a, b] of raw.adj || []) {
    if (!terr[a] || !terr[b]) continue;
    const touch = terr[a].cells.some(([c, r]) => NB[r & 1].some(([dc, dr]) => cellTerr.get((c + dc) + ',' + (r + dr)) === b));
    if (touch) continue;
    let best = null;
    for (const [c, r] of terr[a].cells) for (const [c2, r2] of terr[b].cells) {
      const p = pos(c, r), q = pos(c2, r2), d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
      if (!best || d < best.d) best = { d, p, q };
    }
    if (best) links.push({ a, b, p: best.p, q: best.q, wrap: Math.sqrt(best.d) > W / 2 });
  }
  return { id, found, cols: raw.cols, rows: raw.rows, terr, adj: raw.adj || [], links, cellTerr, W, H: 1.5 * raw.rows + 0.5 };
}

const okShape = m => m && Number.isInteger(m.cols) && Number.isInteger(m.rows) && Array.isArray(m.terr) && m.terr.length > 0 && m.terr.every(t => Array.isArray(t.cells));

/** the map of a session; `found` false when its own file is missing and the world map stands in */
const cache = new Map();
/** loadMap, once per id and edition */
export function mapOnce(id, edition = EDITION) { const key = id + ' ' + edition; if (!cache.has(key)) cache.set(key, loadMap(id, edition)); return cache.get(key); }
export async function loadMap(id, edition = EDITION) {
  const world = id === 'welt' || id === 'world-42';
  if (/^[a-z0-9][a-z0-9_-]{0,31}$/.test(id || '')) {
    try {
      const url = '/maps/' + id + '.js';
      const head = await fetch(url, { method: 'HEAD' });
      if (head.ok) {
        const m = await import(url);
        const raw = [m.WORLD, m.MAP, m.default, m.map].find(okShape);
        if (raw) return shape(inEdition(raw, edition), id, true);
      }
    } catch { /* the stand-in below */ }
  }
  const m = await import('/worldmap.js?v=3');
  return shape(m.WORLD, id, world);
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = v => Math.round(v * k).toString(16).padStart(2, '0');
  return '#' + f(n >> 16 & 255) + f(n >> 8 & 255) + f(n & 255);
}

export class MapView {
  constructor(canvas, map) {
    this.cv = canvas; this.map = map; this.ctx = canvas.getContext('2d');
    this.fill = []; this.edge = [];
    map.terr.forEach((t, i) => {
      const f = new Path2D(), e = new Path2D();
      for (const [c, r] of t.cells) {
        const [x, y] = pos(c, r);
        CORNER.forEach(([dx, dy], k) => (k ? f.lineTo(x + dx, y + dy) : f.moveTo(x + dx, y + dy)));
        f.closePath();
        NB[r & 1].forEach(([dc, dr], k) => {
          if (map.cellTerr.get((c + dc) + ',' + (r + dr)) === i) return;
          e.moveTo(x + CORNER[k][0], y + CORNER[k][1]); e.lineTo(x + CORNER[(k + 1) % 6][0], y + CORNER[(k + 1) % 6][1]);
        });
      }
      this.fill.push(f); this.edge.push(e);
    });
    this.resize();
  }
  resize() {
    const w = Math.max(200, this.cv.clientWidth), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.k = w / (this.map.W + 1);
    const h = Math.round(this.k * (this.map.H + 1.5));
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.cv.style.height = h + 'px';
    this.dpr = dpr;
  }
  /** the territory under a point of the canvas (CSS pixels), or -1 */
  hit(px, py) {
    const x = px / this.k - 1.2, y = py / this.k - 1.2, r0 = Math.round(y / 1.5);
    let best = -1, bd = 1.1;
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      const c0 = Math.round(x / SQ3 - 0.5 * (r & 1));
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        const p = pos(c, r), d = (p[0] - x) ** 2 + (p[1] - y) ** 2, t = this.map.cellTerr.get(c + ',' + r);
        if (t !== undefined && d < bd) { bd = d; best = t; }
      }
    }
    return best;
  }
  /** a tile's miniature: the owners' colours and the borders, nothing else */
  drawMini(owners, players) {
    const g = this.ctx, k = this.k * this.dpr, m = this.map;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0d2238'; g.fillRect(0, 0, this.cv.width, this.cv.height);       // the theme's sea
    g.setTransform(k, 0, 0, k, 1.2 * k, 1.2 * k);
    m.terr.forEach((t, i) => {
      const p = owners ? players[owners[i]] : null;
      g.fillStyle = g.strokeStyle = p ? shade(p.color, 0.8) : '#8d8778'; g.lineWidth = 0.1; g.fill(this.fill[i]); g.stroke(this.fill[i]);
    });
    g.strokeStyle = 'rgba(14, 11, 7, .8)'; g.lineWidth = 0.3;
    m.terr.forEach((t, i) => g.stroke(this.edge[i]));
  }
  draw(state, players, mark) {
    const g = this.ctx, k = this.k * this.dpr, m = this.map;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0d2238'; g.fillRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(k, 0, 0, k, 1.2 * k, 1.2 * k);
    const col = i => { const o = state.o[i], p = players[o]; return o >= 0 && p ? shade(p.color, 0.72) : '#8d8778'; };
    m.terr.forEach((t, i) => { g.fillStyle = g.strokeStyle = col(i); g.lineWidth = 0.08; g.fill(this.fill[i]); g.stroke(this.fill[i]); });
    g.strokeStyle = 'rgba(14, 11, 7, .85)'; g.lineWidth = 0.22; g.lineCap = 'round';
    m.terr.forEach((t, i) => g.stroke(this.edge[i]));
    g.strokeStyle = 'rgba(228, 228, 231, .35)'; g.lineWidth = 0.16; g.setLineDash([0.5, 0.6]);
    for (const l of m.links) {
      g.beginPath();
      if (l.wrap) { const [a, b] = l.p[0] < l.q[0] ? [l.p, l.q] : [l.q, l.p]; g.moveTo(a[0], a[1]); g.lineTo(-1.2, a[1]); g.moveTo(b[0], b[1]); g.lineTo(m.W + 1, b[1]); }
      else { g.moveTo(l.p[0], l.p[1]); g.lineTo(l.q[0], l.q[1]); }
      g.stroke();
    }
    g.setLineDash([]);
    if (mark && m.terr[mark.from] && m.terr[mark.to]) {
      const a = m.terr[mark.from], b = m.terr[mark.to];
      g.strokeStyle = '#fffaec'; g.lineWidth = 0.3;
      for (const i of [mark.from, mark.to]) g.stroke(this.edge[i]);
      if (Math.abs(a.x - b.x) < m.W / 2) {
        const ang = Math.atan2(b.y - a.y, b.x - a.x), hx = b.x - 1.3 * Math.cos(ang), hy = b.y - 1.3 * Math.sin(ang);
        g.lineWidth = mark.conq ? 0.5 : 0.32; g.strokeStyle = g.fillStyle = mark.color || '#fffaec';
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(hx, hy); g.stroke();
        g.beginPath(); g.moveTo(hx + 1.1 * Math.cos(ang), hy + 1.1 * Math.sin(ang));
        g.lineTo(hx + 0.8 * Math.cos(ang + 2.4), hy + 0.8 * Math.sin(ang + 2.4)); g.lineTo(hx + 0.8 * Math.cos(ang - 2.4), hy + 0.8 * Math.sin(ang - 2.4)); g.closePath(); g.fill();
      }
    }
    // the army counts: a dark plate, the number in the text colour (the owner is the land's colour)
    const fs = Math.max(1.5, 11 / this.k);
    g.font = `600 ${fs}px Tahoma, Verdana, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    m.terr.forEach((t, i) => {
      const txt = String(state.a[i]), w = Math.max(fs * 1.25, g.measureText(txt).width + fs * 0.6), h = fs * 1.25;
      g.fillStyle = 'rgba(14, 11, 7, .78)';
      g.beginPath(); if (g.roundRect) g.roundRect(t.x - w / 2, t.y - h / 2, w, h, h / 2); else g.rect(t.x - w / 2, t.y - h / 2, w, h); g.fill();
      g.fillStyle = '#fffaec'; g.fillText(txt, t.x, t.y + fs * 0.04);
    });
  }
}
