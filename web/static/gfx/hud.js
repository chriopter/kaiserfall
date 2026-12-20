// The HUD's drawn parts: the counters' icons, the dice, the minimap. (The stone and the paper of the panels are
// pictures: assets/stone.png and assets/parchment.png, painted by tools/build_assets.py, used by style.css.)
//
//   Minimap: the board's own land (gfx/terrain.js `raster`: the real coast, the light of its relief) in the owners'
//            colours; draw(state) repaints it once per change, view(quad) lays the camera's frame over it; flat: as the flat view has it (gfx/plan.js),
//            without relief and without the lands nobody plays, the walls drawn
//
// === icons and dice ===  === minimap ===

// === icons and dice ===
// one set, all on 24 units, filled; each stands with its word in the title line
const svg = d => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
export const ICON = {
  troops: svg('M7.6 5.4L8.4 2.7L10.0 1.2L13.6 1.2L15.6 2.9L16.4 5.1L15.0 5.6L14.4 8.3L17.8 9.8L19.6 15.2L17.0 15.9L15.4 12.5L16.0 17.6L15.4 20.8L19.2 21.8L19.8 24.0L4.2 24.0L4.8 21.8L8.6 20.8L8.0 17.6L8.6 12.5L7.0 15.9L4.4 15.2L6.2 9.8L9.6 8.3L9.0 5.6Z'),      // a soldier, as the figures of the board
  terr: svg('M4 2h2.600v20H4ZM8 3.200c3.600-1.700 5.700 1.500 12.500-.2l-2.800 5.200 2.800 5.300c-6.800 1.700-8.900-1.500-12.500.2Z'),      // a flag
  plus: svg('M12 3l9 7.500v4.300L12 7.300 3 14.800v-4.300ZM12 10.700l9 7.500v4.300L12 15 3 22.500v-4.300Z'),      // two chevrons up: who is coming
  cards: svg('M8.500 2.500h10.800c1 0 1.700.7 1.700 1.700v13.600c0 1-.7 1.700-1.700 1.700H18V7.200c0-1.500-1-2.500-2.500-2.500H6.800v-.5c0-1 .7-1.700 1.700-1.700ZM4.700 6.500h9.600c1 0 1.700.7 1.700 1.700v11.600c0 1-.7 1.700-1.700 1.700H4.700c-1 0-1.700-.7-1.700-1.700V8.200c0-1 .7-1.700 1.700-1.700Z'),      // two cards
  round: svg('M12 3.200c2.600 0 4.900 1.100 6.500 2.900l2.300-2.300v7.400h-7.400l2.900-2.900A6 6 0 0 0 6.100 11H3.200A8.900 8.900 0 0 1 12 3.200ZM12 20.800c-2.600 0-4.900-1.100-6.500-2.900l-2.300 2.300v-7.400h7.400l-2.900 2.900a6 6 0 0 0 10.200-2.700h2.900a8.900 8.900 0 0 1-8.800 7.800Z'),      // round again
};

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
/** one die as a picture (bone or red), drawn at once: there is no rolling animation */
export function dieSVG(n, cls) {
  const pips = (PIPS[n] || []).map(i => `<circle cx="${8 + 8 * (i % 3)}" cy="${8 + 8 * Math.floor(i / 3)}" r="2.5"/>`).join('');
  return `<svg class="die ${cls}" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="${n}"><rect x="1.5" y="1.5" width="29" height="29" rx="5"/>${pips}</svg>`;
}

// === minimap ===
export class Minimap {
  /** onGo(x, z): the player clicked or dragged on the minimap */
  constructor(canvas, G, onGo) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.base = document.createElement('canvas');
    this.G = G; this.state = null; this.land = null;
    this.x0 = -G.SQ3 / 2 - 1; this.z0 = -2; this.w = G.SQ3 * (G.COLS + 0.5) + 2; this.d = 1.5 * G.ROWS + 3;
    this.s = 1; this.ox = 0; this.oz = 0; this.quad = null; this.flat = false;
    const go = e => {
      const r = canvas.getBoundingClientRect(), k = canvas.width / Math.max(1, r.width);
      onGo(((e.clientX - r.left) * k - this.ox) / this.s, ((e.clientY - r.top) * k - this.oz) / this.s);
    };
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture?.(e.pointerId); go(e); e.preventDefault(); });
    canvas.addEventListener('pointermove', e => { if (e.buttons & 1 || e.pointerType === 'touch') go(e); });
  }

  resize() {
    const r = this.cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.round(r.width * k)), h = Math.max(2, Math.round(r.height * k));
    if (w !== this.cv.width || h !== this.cv.height) { this.cv.width = this.base.width = w; this.cv.height = this.base.height = h; }
    this.s = Math.min(w / this.w, h / this.d);
    this.ox = (w - this.w * this.s) / 2 - this.x0 * this.s; this.oz = (h - this.d * this.s) / 2 - this.z0 * this.s;
    if (this.state) this.draw(this.state);
  }

  /** the land's raster from the terrain: {w, h, R, x0, z0, tid, light} */
  setLand(raster) { this.land = raster; }

  /** pixel by pixel what does not change with the owners: whose land (255: the sea, 254: nobody's), its light, the lines between (1: a border or the coast, 2: a wall) */
  survey(state) {
    const { land, s, ox, oz, flat } = this, w = this.base.width, h = this.base.height, key = [w, h, s, ox, oz, flat].join();
    if (this.plot?.land === land && this.plot.key === key) return this.plot;
    const id = new Uint8Array(w * h).fill(255), light = new Float32Array(w * h).fill(1), line = new Uint8Array(w * h);
    if (land) for (let j = 0, p = 0; j < h; j++) {
      const v = Math.floor(((j + 0.5 - oz) / s - land.z0) * land.R);
      for (let i = 0; i < w; i++, p++) {
        const u = Math.floor(((i + 0.5 - ox) / s - land.x0) * land.R); if (u < 0 || v < 0 || u >= land.w || v >= land.h) continue;
        const k = v * land.w + u, t = land.tid[k]; id[p] = t; light[p] = t === 255 ? 1 : flat ? t === 254 ? 1 : 0.88 : 0.35 + land.light[k] / 200;
      }
    }
    if (land) for (let j = 1; j < h; j++) for (let i = 1, p = j * w + 1; i < w; i++, p++) {
      const t = id[p], west = id[p - 1], north = id[p - w]; if (t === west && t === north) continue;
      const by = t === west ? north : west; line[p] = flat && t < 254 && by < 254 && !state.terr[t].adj.includes(by) ? 2 : 1;
    }
    return (this.plot = { land, key, id, light, line });
  }

  draw(state) {
    this.state = state;
    const { base, s, ox, oz, flat } = this, w = base.width, h = base.height, { id, light, line } = this.survey(state);
    const own = state.players.map(p => { const v = parseInt(String(p.color).slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; }), seen = [...state.terr.map(t => t.owner), '|', ...own].join();
    if (this.drawn === this.plot && this.seen === seen) return;       // the same owners: only the armies have changed, and they are not on it
    this.drawn = this.plot; this.seen = seen;
    const x = base.getContext('2d'), im = x.createImageData(w, h), px = im.data, deep = { space: [5, 6, 12], lava: [92, 24, 8] }[this.G.MAP_DATA?.theme?.sea], hue = state.terr.map(t => own[t.owner] || [128, 128, 128]), bare = flat ? [20, 37, 48] : [74, 70, 58];
    for (let j = 0, p = 0, q = 0; j < h; j++) {
      const t = j / h, sea = flat ? bare : deep || [9 - 2 * t, 27 - 7 * t, 41 - 9 * t];
      for (let i = 0; i < w; i++, p++, q += 4) {
        if (line[p] === 2) { px[q] = 216; px[q + 1] = 207; px[q + 2] = 186; px[q + 3] = 255; continue; }      // a wall
        const c = id[p] === 255 ? sea : id[p] === 254 ? bare : hue[id[p]] || [128, 128, 128], l = light[p] * (line[p] ? flat ? 0.3 : 0.55 : 1);      // a thin dark line where two territories meet and along the coast
        px[q] = c[0] * l; px[q + 1] = c[1] * l; px[q + 2] = c[2] * l; px[q + 3] = 255;
      }
    }
    x.putImageData(im, 0, 0);
    // the ways between lands that do not touch: over the sea, and the caravans' over land
    x.save(); x.lineCap = 'round'; x.beginPath();
    for (const { from: p, to: q, wrap } of state.map?.links || []) {
      const [l, r] = p.x < q.x ? [p, q] : [q, p], X = v => ox + v * s, Z = v => oz + v * s;
      if (!wrap) { x.moveTo(X(p.x), Z(p.z)); x.lineTo(X(q.x), Z(q.z)); } else { x.moveTo(X(l.x), Z(l.z)); x.lineTo(0, Z(l.z)); x.moveTo(X(r.x), Z(r.z)); x.lineTo(w, Z(r.z)); }
    }
    const k = Math.max(1, w / 240); x.setLineDash([2.5 * k, 3 * k]); x.lineWidth = 2.2 * k; x.strokeStyle = 'rgba(12,9,5,.55)'; x.stroke(); x.lineWidth = 1.1 * k; x.strokeStyle = 'rgba(246,236,200,.85)'; x.stroke(); x.restore();
    this.view(this.quad);
  }

  /** quad: the four ground points of the camera's view (world x, z) */
  view(quad) {
    this.quad = quad;
    const x = this.ctx;
    x.drawImage(this.base, 0, 0);
    if (!quad) return;
    x.beginPath();
    quad.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](this.ox + p.x * this.s, this.oz + p.z * this.s));
    x.closePath();
    x.lineWidth = Math.max(1.5, this.cv.width / 160); x.strokeStyle = '#fff6d0'; x.stroke();
    x.fillStyle = 'rgba(255,246,208,.1)'; x.fill();
  }
}
