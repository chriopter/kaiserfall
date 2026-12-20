// plan.js -- the game as the computer players see it: the bare map, flat, straight from above, to all four edges of the screen: lands as tiles, their
// armies as numbers. The fourth view (view.js VIEWS)
//
//   new Plan(before) ─▶ .on (shown?) · .draw(state, frame, {selected, hover, targets, attack, now, groups}) · .pick(x, y) · .place(x, z) · .strike(from, to)
//   groups: the colour of each group of lands instead of its owner's, without numbers (the bonuses over the map)
//   frame = {k, x, z, left, top}: k pixels for one of the world's units; the world's point (x, z) stands at (left, top) on the screen
//
// A canvas of its own over the picture of the game. The camera's pan and zoom only give the frame; nothing here is in perspective. It is drawn anew
// only when something changed; the tiles' corners are placed anew only when the frame moved.
const SQ3 = Math.sqrt(3), CORNER = Array.from({ length: 6 }, (_, k) => [Math.cos(Math.PI / 180 * (60 * k - 30)), Math.sin(Math.PI / 180 * (60 * k - 30))]);
// the neighbour across the side from corner k to k + 1, in even and in odd rows
const ACROSS = [[[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]];
const NET = 12, STRIKE = 1400;      // the sea's thin net, in the world's units; how long an attack's arrow stands (ms)
const mix = (c, d, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + parseInt(d.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

export class Plan {
  constructor(before) {
    this.cv = document.createElement('canvas'); this.cv.id = 'plan'; this.cv.hidden = true; this.cv.setAttribute('aria-hidden', 'true'); before.after(this.cv);
    this.g = this.cv.getContext('2d'); this.strikes = []; this.key = this.at = '';
  }
  get on() { return !this.cv.hidden; }
  set on(v) { this.cv.hidden = !v; this.key = this.at = ''; }
  /** an attack from land to land: its arrow */
  strike(from, to) { if (!this.on) return; const now = performance.now(); this.strikes = this.strikes.filter(s => now - s.t < STRIKE && (s.from !== from || s.to !== to)); this.strikes.push({ from, to, t: now }); }

  /** the map in the world's own measures: per land its tiles, its border and its walls, the ways over water */
  board(state) {
    if (this.of === state.terr) return; this.of = state.terr; this.at = '';
    const owner = this.owner = new Map(), touch = new Set(); state.terr.forEach((t, i) => t.cells.forEach(([c, r]) => owner.set(c + ',' + r, i)));
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    this.lands = state.terr.map((t, i) => {
      const tiles = [], sides = [], rims = [], walls = [];      // rims: the sides where its group ends;      // walls: the sides against a land one touches and yet cannot march into
      for (const [c, r] of t.cells) {
        const x = SQ3 * (c + .5 * (r & 1)), z = 1.5 * r, n = tiles.length; tiles.push(CORNER.map(([a, b]) => [x + 1.03 * a, z + 1.03 * b]));
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        ACROSS[r & 1].forEach(([dc, dr], k) => { const j = owner.get((c + dc) + ',' + (r + dr)); if (j === i) return; sides.push([n, k]); if (j !== undefined && state.terr[j].cont !== t.cont) rims.push([n, k]); if (j > i) touch.add(i + ',' + j); if (j > i && !t.adj.includes(j)) walls.push([n, k]); });
      }
      return { x: t.x, z: t.z, tiles, sides, rims, walls };
    });
    const width = x1 - x0; this.ways = [];
    state.terr.forEach((t, i) => t.adj.forEach(j => { if (j > i && !touch.has(i + ',' + j)) this.ways.push([i, j, Math.abs(t.x - state.terr[j].x) > width * .6]); }));      // the last: round the back of the world
    this.box = [x0, x1];
  }
  /** a point of the world on the screen */
  place(x, z) { const f = this.frame; return [f.left + (x - f.x) * f.k, f.top + (z - f.z) * f.k]; }
  /** the land under a point of the screen, null: the sea */
  pick(px, py) {
    const f = this.frame; if (!f || !this.owner) return null;
    const x = f.x + (px - f.left) / f.k, z = f.z + (py - f.top) / f.k, r = Math.round(z / 1.5); let best = null, far = 1.1;      // the nearest tile's middle, a tile's reach away at most
    for (let q = r - 1; q <= r + 1; q++) { const c = Math.round(x / SQ3 - .5 * (q & 1)), d = Math.hypot(SQ3 * (c + .5 * (q & 1)) - x, 1.5 * q - z); if (d < far && this.owner.has(c + ',' + q)) { far = d; best = this.owner.get(c + ',' + q); } }
    return best;
  }
  settle(frame, w, h) {
    const key = [frame.k, frame.x, frame.z, frame.left, frame.top].map(v => v.toFixed(3)).join() + w + 'x' + h; if (key === this.at) return; this.at = key; this.key = ''; this.frame = frame; this.unit = frame.k;
    const on = this.on_ = ([x, z]) => this.place(x, z);
    this.seen = this.lands.map(l => {
      const fill = new Path2D(), edge = new Path2D(), rim = new Path2D(), wall = new Path2D(), tiles = l.tiles.map(t => t.map(on));
      for (const t of tiles) { t.forEach(([x, y], k) => (k ? fill.lineTo(x, y) : fill.moveTo(x, y))); fill.closePath(); }
      for (const [n, k] of l.sides) { edge.moveTo(...tiles[n][k]); edge.lineTo(...tiles[n][(k + 1) % 6]); }
      for (const [n, k] of l.rims) { rim.moveTo(...tiles[n][k]); rim.lineTo(...tiles[n][(k + 1) % 6]); }
      for (const [n, k] of l.walls) { wall.moveTo(...tiles[n][k]); wall.lineTo(...tiles[n][(k + 1) % 6]); }
      return { fill, edge, rim, wall, at: on([l.x, l.z]) };
    });
  }
  draw(state, frame, { selected, hover, targets, attack, now, groups = null }) {
    this.board(state);
    const { g, cv } = this, w = innerWidth, h = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); this.at = ''; }
    this.settle(frame, w, h);
    this.strikes = this.strikes.filter(s => now - s.t < STRIKE);
    const key = this.strikes.length || targets.size ? '' : [!!groups, selected, hover, ...state.terr.map(t => t.owner + '.' + t.armies)].join();
    if (key && key === this.key) return; this.key = key;
    const { seen } = this, color = i => groups?.[state.terr[i].cont] || state.players[state.terr[i].owner]?.color || '#8d8a80', line = (pts, close) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the sea, and its thin net, without an end
    g.fillStyle = '#142530'; g.fillRect(0, 0, w, h); g.lineWidth = 1; g.strokeStyle = 'rgba(200,170,110,.07)'; g.beginPath(); const step = NET * frame.k, mod = v => (v % step + step) % step;
    for (let x = mod(frame.left - frame.x * frame.k); x < w; x += step) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = mod(frame.top - frame.z * frame.k); y < h; y += step) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
    const [x0, x1] = this.box;
    // the ways over water; one that leads round the back of the world runs out at both sides
    g.setLineDash([5, 6]); g.lineWidth = 1.6; g.strokeStyle = 'rgba(240,222,184,.5)';
    for (const [i, j, round] of this.ways) {
      const a = seen[i].at, b = seen[j].at; if (!round) { line([a, b]); g.stroke(); continue; }
      for (const [p, l] of [[a, this.lands[i]], [b, this.lands[j]]]) { line([p, this.on_([l.x < (x0 + x1) / 2 ? x0 - 6 : x1 + 6, l.z])]); g.stroke(); }
    }
    g.setLineDash([]);
    const beat = .5 + .5 * Math.sin(now / 170);
    seen.forEach((l, i) => {
      const shade = selected !== null && i !== selected && !targets.has(i), c = color(i);
      g.fillStyle = shade ? mix(c, '#0d161e', .55) : i === selected ? mix(c, '#ffffff', .28) : mix(c, i === hover ? '#ffffff' : '#0d161e', .12); g.fill(l.fill);
    });
    g.lineJoin = g.lineCap = 'round'; g.lineWidth = Math.max(1, this.unit * .12); g.strokeStyle = 'rgba(8,12,16,.9)'; for (const l of seen) g.stroke(l.edge);
    g.lineWidth = Math.max(2.5, this.unit * .34); for (const l of seen) g.stroke(l.rim);      // round a group the border is wider
    // the walls: where two lands touch and nobody passes
    for (const [width, tint] of [[.95, 'rgba(8,12,16,.95)'], [.5, '#d8cfba']]) { g.lineWidth = Math.max(width > .6 ? 5 : 2.5, this.unit * width); g.strokeStyle = tint; for (const l of seen) g.stroke(l.wall); }
    g.lineWidth = Math.max(2, this.unit * .22);
    for (const i of targets) { g.strokeStyle = attack ? `rgba(255,${90 + 60 * beat | 0},70,${.55 + .45 * beat})` : `rgba(120,240,140,${.55 + .45 * beat})`; g.stroke(seen[i].edge); }
    if (selected !== null) { g.strokeStyle = '#fff1cf'; g.stroke(seen[selected].edge); }
    if (groups) return;
    // the armies: a number on a dark disc, ringed in the owner's colour
    const r = Math.max(9, Math.min(21, this.unit * 1.15)); g.textAlign = 'center'; g.textBaseline = 'middle';
    seen.forEach(({ at: [x, y] }, i) => {
      const n = state.terr[i].armies, text = n > 9999 ? Math.round(n / 1000) + 'k' : String(n), wide = Math.max(r, r * .38 * text.length + r * .42);
      g.beginPath(); g.roundRect(x - wide, y - r, 2 * wide, 2 * r, r); g.fillStyle = '#0b131bea'; g.fill(); g.lineWidth = Math.max(1.5, r * .14); g.strokeStyle = mix(color(i), '#ffffff', .35); g.stroke();
      g.fillStyle = '#fff6df'; g.font = `600 ${Math.round(r * 1.12)}px Barlow, Arial, sans-serif`; g.fillText(text, x, y + r * .06);
    });
    // who strikes whom: an arc that flies over and fades
    for (const s of this.strikes) {
      const k = (now - s.t) / STRIKE, [ax, ay] = seen[s.from].at, [bx, by] = seen[s.to].at, far = Math.hypot(bx - ax, by - ay), cx = (ax + bx) / 2, cy = (ay + by) / 2 - far * .28, go = Math.min(1, k * 3), p = [];
      for (let i = 0; i <= 18; i++) { const t = i / 18 * go, u = 1 - t; p.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by]); }
      g.globalAlpha = Math.min(1, (1 - k) * 2); g.strokeStyle = '#ffa04f'; g.lineWidth = Math.max(2.5, this.unit * .3); line(p); g.stroke(); const [hx, hy] = p.at(-1); g.beginPath(); g.arc(hx, hy, Math.max(4, this.unit * .5), 0, 7); g.fillStyle = '#ffe2b0'; g.fill();
      if (go === 1) { const burst = (k * 3 - 1) / 2; g.globalAlpha = 1 - burst; g.beginPath(); g.arc(bx, by, this.unit * (1.2 + 3.2 * burst), 0, 7); g.lineWidth = Math.max(2, this.unit * .5 * (1 - burst)); g.strokeStyle = '#ffb35c'; g.stroke(); } g.globalAlpha = 1;
    }
  }
}
