// claim.js -- a group of lands is whole in one hand: a flash runs once round its border, the rest of the map stays as it is
//
//   new Claims() ─▶ .add(state, group, colour, now) · .busy(now) · .draw(g, now, place)      place(x, z) ─▶ [x, y] on the screen, null: behind the camera
const SQ3 = Math.sqrt(3), LAST = 2600, RUN = 1700, TAIL = .3;      // ms on the screen, ms for the way round; the tail's share of the way
const CORNER = Array.from({ length: 6 }, (_, k) => [Math.cos(Math.PI / 180 * (60 * k - 30)), Math.sin(Math.PI / 180 * (60 * k - 30))]);
// the neighbour across the side from corner k to k + 1, in even and in odd rows
const ACROSS = [[[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]];

/** the group's outer border as closed lines in the world's measures: one for each island of it, and for each hole */
export function outline(terr, group) {
  const mine = new Set(), from = new Map(), id = p => Math.round(p[0] * 50) + ',' + Math.round(p[1] * 50);
  for (const t of terr) if (t.cont === group) for (const [c, r] of t.cells) mine.add(c + ',' + r);
  for (const cell of mine) {
    const [c, r] = cell.split(',').map(Number), at = k => [SQ3 * (c + .5 * (r & 1)) + CORNER[k % 6][0], 1.5 * r + CORNER[k % 6][1]];
    ACROSS[r & 1].forEach(([dc, dr], k) => { if (!mine.has((c + dc) + ',' + (r + dr))) from.set(id(at(k)), [at(k), id(at(k + 1))]); });
  }
  const loops = [];
  while (from.size) {
    const loop = []; let k = from.keys().next().value;
    while (from.has(k)) { const [p, next] = from.get(k); from.delete(k); loop.push(p); k = next; }
    // the tiles' corners rounded off, as the land's own border is
    loops.push(loop.map((p, i) => { const a = loop.at(i - 1), b = loop[(i + 1) % loop.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }));
  }
  return loops;
}

const trace = (path, lines) => { for (const l of lines) { l.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath(); } };
/** all groups at once: each one's border shines in its colour, inside its own land, so two neighbours stand side by side; once a light goes round.
 *  Painted for where the camera stands (`at`: a number that changes with it), plainer while it moves; at rest nothing is painted again */
export class Zones {
  constructor(canvas) { this.cv = canvas; this.still = document.createElement('canvas'); this.list = null; }
  draw(list, age, moving, place, at, width, height, k) {
    const w = Math.round(width * k), h = Math.round(height * k), g = this.cv.getContext('2d'), light = !moving && age < RUN * 1.5 && list.some(e => !e.still);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; this.list = null; }
    const stale = this.list !== list || this.at !== at || this.plain && !moving; if (!stale && !light && !this.lit) return;
    if (moving) { if (stale) { this.paint(this.cv, list, place, k, true); this.list = list; this.at = at; this.plain = true; } this.lit = false; return; }
    if (stale) { if (this.still.width !== w || this.still.height !== h) { this.still.width = w; this.still.height = h; } this.paint(this.still, list, place, k, false); this.list = list; this.at = at; this.plain = false; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.drawImage(this.still, 0, 0); this.lit = light; if (!light) return;
    g.setTransform(k, 0, 0, k, 0, 0); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#fffbe8'; g.lineWidth = 11;
    for (const { lines, inside } of this.shown) {       // a free group has no light
      if (!lines.length) continue;
      g.save(); g.clip(inside, 'evenodd');
      for (const l of lines) {
        const n = l.length, b = Math.floor(age / RUN / 1.5 * n), on = i => l[(i % n + n) % n];
        for (let s = 1; s < 5; s++) { g.globalAlpha = .28; g.beginPath(); const p = b - Math.floor(n * TAIL * s / 5); g.moveTo(...on(p)); for (let i = p + 1; i <= b; i++) g.lineTo(...on(i)); g.stroke(); }
      }
      g.restore();
    }
  }
  paint(cv, list, place, k, plain) {
    const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, 0, 0); g.lineJoin = g.lineCap = 'round';
    this.shown = list.map(({ colour, loops, still }) => {
      const lines = loops.map(l => l.map(([x, z]) => place(x, z))).filter(l => l.every(Boolean)), inside = new Path2D(); trace(inside, lines);
      if (plain) { g.lineWidth = still ? 1.5 : 4; g.strokeStyle = still ? '#e6e2d6' : colour; g.globalAlpha = still ? .6 : 1; g.stroke(inside); return { lines: [], inside }; }
      g.save(); g.clip(inside, 'evenodd');
      for (const [width, tint, alpha] of still ? [[5, '#0a121a', .55], [2.5, '#e6e2d6', .7]] : [[26, colour, .25], [9, colour, 1], [3, '#fffbe8', .9]]) { g.lineWidth = width; g.strokeStyle = tint; g.globalAlpha = alpha; g.stroke(inside); }
      g.restore(); return { lines: still ? [] : lines, inside };
    });
  }
}

export class Claims {
  constructor() { this.list = []; }
  add(state, group, colour, now) { this.list = this.list.filter(c => c.group !== group); this.list.push({ group, colour, t: now, loops: outline(state.terr, group) }); }
  clear() { this.list = []; }
  busy(now) { if (this.list.length) this.list = this.list.filter(c => now - c.t < LAST); return this.list.length > 0; }
  /** at: a number that changes with the camera */
  draw(g, now, place, at) {
    g.save(); g.lineJoin = g.lineCap = 'round';
    for (const claim of this.list) {
      const { colour, t, loops } = claim;
      const age = now - t, gone = Math.min(1, (LAST - age) / 700), head = Math.min(1 + TAIL, age / RUN * (1 + TAIL));
      if (claim.at !== at) { claim.at = at; claim.lines = loops.map(l => l.map(([x, z]) => place(x, z))).filter(l => l.every(Boolean)); }
      const { lines } = claim;
      // the area in its new owner's colour: up quickly, gone slowly
      g.beginPath(); trace(g, lines);
      g.globalAlpha = .34 * Math.min(1, age / 250) * gone; g.fillStyle = colour; g.fill('evenodd');
      g.globalAlpha = .9 * Math.min(1, age / 250) * gone; g.strokeStyle = colour; g.lineWidth = 2.5; g.stroke();
      // the flash: a bright head, a tail that thins out
      for (const l of lines) {
        const n = l.length, at = i => l[(i % n + n) % n], a = Math.max(0, Math.floor((head - TAIL) * n)), b = Math.min(n, Math.floor(head * n));
        for (const [width, tint, alpha] of [[13, colour, .4], [4, '#fffbe8', 1]]) {
          g.strokeStyle = tint; g.lineWidth = width;
          for (let s = 0; s < 4; s++) {      // four lengths of the tail, each brighter than the one behind
            const p = a + Math.floor((b - a) * s / 4); if (b <= p) continue;
            g.globalAlpha = alpha * gone * .4; g.beginPath(); g.moveTo(...at(p)); for (let i = p + 1; i <= b; i++) g.lineTo(...at(i)); g.stroke();
          }
        }
      }
    }
    g.restore();
  }
}
