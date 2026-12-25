// bonus.js -- where the bonuses stand over the map: looked for once while the camera is still; while it moves they go with their lands
//
//   arrange(groups, {width, height, top, foot, full}) ─▶ for each group {home, x, y, r, words: [x, y, k], bare, away}
//     groups   [{at: [{x, y, d, far, ...}], size: [w, h], name: [w, h]}]: every tile of it on the screen, how far it lies from the group's rim and from
//              its middle; its words with the owner, and the name alone
//     home     the tile its disc belongs to, x, y: the disc from there, r: its radius, words: the name's middle from the disc's, k: its scale, null: no room
//     bare     a small land: a small disc on it, the name alone beside it      away: no room there, it stands outside and a line leads home
// Nothing ever lies on another group's disc or name.
const STEP = 6, SCALES = [1, .84, .7], NARROW = .68;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** how many of the points lie in a rectangle, asked in no time: sums over a grid */
function crowd(points, width, height) {
  const w = Math.ceil(width / STEP) + 1, h = Math.ceil(height / STEP) + 1, sum = new Uint32Array((w + 1) * (h + 1));
  for (const p of points) { const x = Math.floor(p.x / STEP), y = Math.floor(p.y / STEP); if (x >= 0 && y >= 0 && x < w && y < h) sum[(y + 1) * (w + 1) + x + 1]++; }
  for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) sum[y * (w + 1) + x] += sum[y * (w + 1) + x - 1] + sum[(y - 1) * (w + 1) + x] - sum[(y - 1) * (w + 1) + x - 1];
  const at = (x, y) => sum[clamp(Math.floor(y / STEP), 0, h) * (w + 1) + clamp(Math.floor(x / STEP), 0, w)];
  return (x0, y0, x1, y1) => at(x1 + STEP, y1 + STEP) - at(x0, y1 + STEP) - at(x1 + STEP, y0) + at(x0, y0);
}

export function arrange(groups, { width, height, top, foot, full }) {
  const REACH = full * full / 15;                        // how long a line may be: on a phone short
  const all = groups.filter(g => g.at.length), taken = [], spots = new Map(), deep = new Map(all.map(g => [g, Math.max(...g.at.map(p => p.d))]));
  const free = (x, y, w, h) => x - w / 2 >= 6 && x + w / 2 <= width - 6 && y - h / 2 >= top && y + h / 2 <= foot && !taken.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 3 && Math.abs(o.y - y) < (o.h + h) / 2 + 2);
  const best = (g, worth) => g.at.reduce((a, p) => (worth(p) > worth(a) ? p : a));
  const small = Math.max(15, full / 2 * NARROW), wide = [], inmost = p => p.d * 3 - p.far;
  /** a small disc on the group's own land, as large as there is room */
  const tuck = g => {
    for (const r of [small, small * .8, 11, 9]) {
      const own = g.at.filter(p => (p.d > r * .5 || p.d === deep.get(g)) && free(p.x, p.y, 2 * r, 2 * r)); if (!own.length) continue;
      const home = own.reduce((a, p) => (inmost(p) > inmost(a) ? p : a)); return { home, x: 0, y: 0, r, words: null, bare: true, box: { x: home.x, y: home.y, w: 2 * r, h: 2 * r } };
    }
    return null;
  };
  const keep = g => { const s = tuck(g); if (s) { taken.push(s.box); spots.set(g, s); } };
  // --- small lands first: they have one place only ---
  for (const g of [...all].sort((a, b) => deep.get(a) - deep.get(b))) {
    if (deep.get(g) > full / 2 * .68) { wide.push(g); continue; }
    keep(g);
  }
  // --- the others where their land is widest, all of them a little smaller if then all have room ---
  let r = full / 2;
  for (const k of [1, .92, .85]) {
    r = full / 2 * k; const put = [];
    for (const g of wide.sort((a, b) => deep.get(b) - deep.get(a))) {
      const room = g.at.filter(p => p.d > r * .8 && free(p.x, p.y, 2 * r, 2 * r) && put.every(o => Math.hypot(o.home.x - p.x, o.home.y - p.y) > 2 * r + 6)); if (!room.length) continue;
      const worth = p => Math.min(p.d, r * 1.25) * 3 - p.far * .5; put.push({ g, home: room.reduce((a, p) => (worth(p) > worth(a) ? p : a)) });
    }
    if (put.length < wide.length && k > .85) continue;
    for (const { g, home } of put) { const box = { x: home.x, y: home.y, w: 2 * r, h: 2 * r }; taken.push(box); spots.set(g, { home, x: 0, y: 0, r, box }); }
    break;
  }
  for (const g of wide) if (!spots.has(g)) keep(g);       // before any name takes the room
  // --- the names: below, else above, else beside; a wide land's disc looks for another place in it before it leaves ---
  const named = (s, [W, H], scales) => {
    for (const k of scales) {
      const w = W * k, h = H * k, x = s.r + w / 2 + 4, y = s.r + h / 2 + 3, u = w / 2 + s.r * .3, v = s.r * .75 + h / 2;
      const spot = [[0, y], [0, -y], [x, 0], [-x, 0], [u, v], [-u, v], [u, -v], [-u, -v]].find(([a, b]) => free(s.home.x + a, s.home.y + b, w, h));
      if (spot) { s.words = [...spot, k]; taken.push({ x: s.home.x + spot[0], y: s.home.y + spot[1], w, h }); return true; }
    }
    return false;
  };
  const leave = s => taken.splice(taken.indexOf(s.box), 1);
  for (const g of [...wide.sort((a, b) => a.at.length - b.at.length), ...all.filter(g => !wide.includes(g))]) {
    let s = spots.get(g); if (s && named(s, s.bare ? g.name : g.size, s.bare ? [.84, .7, .62] : [1, .84])) continue;
    if (s?.bare) { s.words = null; continue; }            // it keeps its place, the name may stand outside
    if (s) { leave(s); spots.delete(g); }
    // wherever there is room in it, a small disc with the name alone at last
    for (const [rr, words, scales] of [[r, g.size, SCALES], [r, g.name, SCALES], [Math.max(15, r * .8), g.name, [.84, .7, .62]]]) {
      const bare = words === g.name, worth = p => p.d * 2 - p.far, places = g.at.filter(p => p.d > rr * .7 && free(p.x, p.y, 2 * rr, 2 * rr)).sort((a, b) => worth(b) - worth(a)).slice(0, 40);
      for (const home of places) { s = { home, x: 0, y: 0, r: rr, bare, box: { x: home.x, y: home.y, w: 2 * rr, h: 2 * rr } }; taken.push(s.box); if (named(s, words, scales)) { spots.set(g, s); break; } leave(s); }
      if (spots.has(g)) break;
    }
    if (!spots.has(g)) keep(g);
  }
  // --- outside, off every land, but close by and with a line that crosses nothing; else the number alone, on its land ---
  const side = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)), cross = (a, b, c, d) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
  const near = (a, b, o) => { const x = b.x - a.x, y = b.y - a.y, t = clamp(((o.x - a.x) * x + (o.y - a.y) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(a.x + x * t - o.x, a.y + y * t - o.y); };
  const land = crowd(all.flatMap(g => g.at), width, height), lines = [];
  for (const g of all.filter(g => !spots.get(g)?.words).sort((a, b) => a.at[0].y - b.at[0].y)) {
    const home = best(g, inmost); let found = null;
    for (const k of SCALES) {
      const hh = g.size[1] * k, w = Math.max(2 * r, g.size[0] * k), h = 2 * r + hh + 3, less = 150 * (1 - k);
      for (let d = r + 16; d < REACH && !(found?.cost <= d + less); d += 15) for (let a = 0; a < 32; a++) {
        const p = { x: home.x + Math.cos(a * .19635) * d, y: home.y + Math.sin(a * .19635) * d }, my = p.y + (hh + 3) / 2;
        if (land(p.x - w / 2 - 4, my - h / 2 - 4, p.x + w / 2 + 4, my + h / 2 + 4) || !free(p.x, my, w, h)) continue;
        const cost = d + less + (near(p, home, { x: p.x, y: p.y + r + hh / 2 + 3 }) < hh / 2 + 2 ? 300 : 0) + lines.reduce((n, l) => n + (cross(p, home, l[0], l[1]) ? 400 : 0), 0) + taken.reduce((n, o) => n + (o !== spots.get(g)?.box && near(p, home, o) < Math.min(o.w, o.h) / 2 + 4 ? 900 : 0), 0);
        if (!found || cost < found.cost) found = { cost, p, k, w, h, my, hh };
      }
    }
    const kept = spots.get(g);
    if (!found || found.cost > REACH) {                  // nearer by there is room for the name too
      if (kept) continue;
      const s = tuck(g) || { home, x: 0, y: 0, r: 10, words: null, bare: true, box: { x: home.x, y: home.y, w: 20, h: 20 } }; taken.push(s.box); spots.set(g, s); continue;
    }
    if (kept) leave(kept);
    taken.push({ x: found.p.x, y: found.my, w: found.w, h: found.h }); lines.push([found.p, home]);
    spots.set(g, { home, x: found.p.x - home.x, y: found.p.y - home.y, r, words: [0, r + found.hh / 2 + 3, found.k], away: true });
  }
  return groups.map(g => spots.get(g) || null);
}
