// The way from one territory to another: over land or across the water. One search per pair of territories, kept.
//
//   way(a, b) ──▶ the map says "sea link" ──▶ (a link over `land`, a caravan's way: as below, through the lands between) a path over the water from a's beach to b's beach
//             └─▶ the two touch ───────────▶ a path over a's land to the front, and from the front over b's land
//                  (a neck that the smoothed coast has swallowed is crossed by boat after all)
//   {sea: false, a: points fort a → front, b: points front → fort b}
//   {sea: true, wrap, path: points on the water from beach to beach, a: fort a → beach, b: beach → fort b, narrow: the
//    least distance to the shore on the open part of the path}     a point is {x, z}; every one of them is dry or wet as it should be
//   across the map's edge (Alaska–Kamtschatka): out = the path from a's beach to the edge, path = from the other edge to b's beach
//
// === the field ===  === search ===  === ways ===
const H = 0.5;                                          // the grid of the search, world units

/** a texel of the land's field as a distance */
const depth = (d, k) => { const s = d[k * 4 + 3] / 255 - 0.5; return s > 0.49 ? -d[k * 4 + 1] / 255 * 2 : s < -0.49 ? d[k * 4 + 2] / 255 * 10 : -s; };

export class Routes {
  constructor(land, state) {
    this.land = land; this.cache = new Map();
    this.links = new Map();
    for (const l of state?.map?.links || []) this.links.set(Math.min(l.a, l.b) + ',' + Math.max(l.a, l.b), l);
    this.terr = state?.terr || null;
    // the rows of peaks that stand on the land (gfx/ambient.js features()): a march goes round them where it can
    this.peaks = [];
    const at = p => Array.isArray(p) ? { x: p[0], z: p[1] } : p;
    for (const r of state?.map?.features?.mountains || []) { const pts = (r.points || []).map(at).filter(p => p && Number.isFinite(p.x)); pts.forEach((p, i) => { const q = pts[i + 1], n = q ? Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z))) : 1; for (let k = 0; k < n; k++) this.peaks.push(q ? { x: p.x + (q.x - p.x) * k / n, z: p.z + (q.z - p.z) * k / n } : p); }); }
  }

  // === the field ===
  /** how far a point lies from the shore: positive at sea, negative on the land (world units) */
  sea(x, z) {
    const { tex, org, size } = this.land.field, im = tex.image, w = im.width, h = im.height, d = im.data;
    const u = (x - org.x) / size.x * w - 0.5, v = (z - org.y) / size.y * h - 0.5;
    const i = Math.min(w - 2, Math.max(0, Math.floor(u))), j = Math.min(h - 2, Math.max(0, Math.floor(v))), a = Math.min(1, Math.max(0, u - i)), b = Math.min(1, Math.max(0, v - j));
    const k = j * w + i; return (depth(d, k) * (1 - a) + depth(d, k + 1) * a) * (1 - b) + (depth(d, k + w) * (1 - a) + depth(d, k + w + 1) * a) * b;
  }
  dry(x, z) { return this.land.tidAt(x, z) !== null; }
  /** the last point on the straight way from p to q that is still dry, `shore` away from the water */
  clip(px, pz, qx, qz, shore = 0.12) {
    const l = Math.hypot(qx - px, qz - pz), n = Math.max(1, Math.ceil(l / 0.2));
    let x = px, z = pz;
    for (let i = 1; i <= n; i++) { const a = px + (qx - px) * i / n, b = pz + (qz - pz) * i / n; if (!this.dry(a, b) || this.sea(a, b) > -shore) break; x = a; z = b; }
    return { x, z };
  }

  // === search ===
  /** Dijkstra from many seeds to the first node that `goal` accepts; cost(x, z): the price of a step there, 0 = closed.
   *  seeds: [{x, z, c}]; goal(x, z): undefined or the extra price of ending there. -> [{x, z}] or null */
  _search(seeds, cost, goal, box) {
    const w = Math.ceil((box.x1 - box.x0) / H) + 1, h = Math.ceil((box.z1 - box.z0) / H) + 1, n = w * h;
    const best = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), price = new Float64Array(n).fill(-1);
    const heap = [], push = (c, k, e) => { let i = heap.length; heap.push([c, k, e]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= c) break; heap[i] = heap[p]; i = p; } heap[i] = [c, k, e]; };
    const pop = () => { const top = heap[0], x = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= x[0]) break; heap[i] = heap[c]; i = c; } heap[i] = x; } return top; };
    const worth = k => (price[k] < 0 ? (price[k] = cost(X(k), Z(k))) : price[k]);      // a place is judged once
    const X = k => box.x0 + (k % w) * H, Z = k => box.z0 + Math.floor(k / w) * H;
    for (const s of seeds) { const i = Math.round((s.x - box.x0) / H), j = Math.round((s.z - box.z0) / H), k = j * w + i; if (i >= 0 && j >= 0 && i < w && j < h && s.c < best[k] && worth(k) > 0) { best[k] = s.c; push(s.c, k, 0); } }
    while (heap.length) {
      const [c, k, end] = pop();
      if (end) { const out = []; for (let i = k; i >= 0; i = from[i]) out.push({ x: X(i), z: Z(i) }); return out.reverse(); }
      if (c > best[k]) continue;
      const g = goal(X(k), Z(k));
      if (g !== undefined) push(c + g, k, 1);
      const i = k % w, j = Math.floor(k / w);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj || i + di < 0 || j + dj < 0 || i + di >= w || j + dj >= h) continue;
        const q = k + dj * w + di;
        if (!worth(q)) continue;
        if (di && dj && !(worth(k + di) > 0 && worth(k + dj * w) > 0)) continue;      // no cut corners
        const v = c + price[q] * H * (di && dj ? 1.414 : 1);
        if (v < best[q]) { best[q] = v; from[q] = k; push(v, q, 0); }
      }
    }
    return null;
  }
  /** the corners rounded off, as long as every point stays where `ok` allows */
  _smooth(p, ok, rounds = 14) {
    for (let r = 0; r < rounds; r++) for (let i = 1; i + 1 < p.length; i++) {
      const x = (p[i - 1].x + 2 * p[i].x + p[i + 1].x) / 4, z = (p[i - 1].z + 2 * p[i].z + p[i + 1].z) / 4;
      if (ok(x, z)) { p[i].x = x; p[i].z = z; }
    }
    return p;
  }
  _box(pts, m) { const b = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity }; for (const p of pts) { b.x0 = Math.min(b.x0, p.x - m); b.x1 = Math.max(b.x1, p.x + m); b.z0 = Math.min(b.z0, p.z - m); b.z1 = Math.max(b.z1, p.z + m); }
    const f = this.land.field; b.x0 = Math.max(b.x0, f.org.x + 0.6); b.z0 = Math.max(b.z0, f.org.y + 0.6); b.x1 = Math.min(b.x1, f.org.x + f.size.x - 0.6); b.z1 = Math.min(b.z1, f.org.y + f.size.y - 0.6); return b; }
  _cells(tid) { const t = this.terr?.[tid], S3 = Math.sqrt(3); return t ? t.cells.map(([c, r]) => ({ x: S3 * (c + 0.5 * (r & 1)), z: 1.5 * r })) : []; }

  // === ways ===
  /** A, D: the forts {x, z} of the territories a and d */
  way(a, d, A, D) {
    const key = a + ',' + d;
    if (!this.cache.has(key)) this.cache.set(key, this._find(a, d, A, D));
    return this.cache.get(key);
  }
  _find(a, d, A, D) {
    const link = this.links.get(Math.min(a, d) + ',' + Math.max(a, d));
    return (link && !link.land ? null : this._land(a, d, A, D, link)) || this._sea(a, d, A, D, link) || { sea: false, a: [A, mid(A, D)], b: [mid(A, D), D], rough: true };
  }
  _land(a, d, A, D, link) {
    const land = this.land, S = land.S || 1, box = this._box([A, D, ...this._cells(a), ...this._cells(d)], 1.5), r2 = (1.1 * S) ** 2;
    const near = this.peaks.filter(p => p.x > box.x0 - 3 && p.x < box.x1 + 3 && p.z > box.z0 - 3 && p.z < box.z1 + 3), rocky = (x, z) => near.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < r2) ? 3 : 0;
    const ground = (least, other = 0) => (x, z) => { const t = land.tidAt(x, z); if (t === null || (t !== a && t !== d && !other)) return 0; const s = -this.sea(x, z); return s < least ? 0 : (t === a || t === d ? 1 : other) + 1.6 * Math.max(0, 1 - s / (0.9 * S)) + 0.5 * Math.max(0, land.groundAt(x, z).y - 1) + rocky(x, z); };
    const go = (least, other) => this._search([{ x: A.x, z: A.z, c: 0 }], ground(least, other), (x, z) => Math.hypot(x - D.x, z - D.z) < 0.6 ? 0 : undefined, box), p = link ? go(0.2, 1) || go(0.04, 1) : go(0.2) || go(0.04) || go(0.04, 4);      // the last: over a corner of a neighbour
    if (!p) return null;
    this._smooth(p, (x, z) => { const t = land.tidAt(x, z); return t !== null && this.sea(x, z) < -0.15; });
    p[0] = { x: A.x, z: A.z }; p[p.length - 1] = { x: D.x, z: D.z };
    let i = p.findIndex(q => land.tidAt(q.x, q.z) === d);
    if (i < 1) i = p.length >> 1;                        // two territories that only meet in a neighbour's corner
    return { sea: false, a: p.slice(0, i + 1), b: p.slice(i) };
  }
  /** from a fort over its own land to the shore point nearest to `p` (as far as the land goes) */
  _shore(tid, F, p) {
    const land = this.land, ground = (x, z) => land.tidAt(x, z) === tid && this.sea(x, z) < -0.1 ? 1 + Math.max(0, 1 + this.sea(x, z)) : 0;
    const q = this._search([{ x: F.x, z: F.z, c: 0 }], ground, (x, z) => { const e = Math.hypot(x - p.x, z - p.z); return e < 1.6 ? 3 * e : undefined; }, this._box([F, p, ...this._cells(tid)], 2));
    if (q) return this._smooth(q, (x, z) => land.tidAt(x, z) === tid && this.sea(x, z) < -0.15);
    // the beach lies on another island of the territory: the troops stand there already
    let best = null;
    for (let r = 0.2; r < 3 && !best; r += 0.2) for (let k = 0; k < 16; k++) { const x = p.x + Math.cos(k * 0.3927) * r, z = p.z + Math.sin(k * 0.3927) * r; if (land.tidAt(x, z) === tid && this.sea(x, z) < -0.25) { best = { x, z }; break; } }
    if (!best) return null;
    const l = Math.hypot(best.x - p.x, best.z - p.z) || 1, in2 = this.clip(best.x, best.z, best.x + (best.x - p.x) / l * 4, best.z + (best.z - p.z) / l * 4);
    return [in2, best];
  }
  /** the last stretch of a path over the water turned so that it runs straight at the shore */
  _head(p) {
    const e = p[p.length - 1], g = 0.6, S = this.land.S || 1;
    let nx = this.sea(e.x + g, e.z) - this.sea(e.x - g, e.z), nz = this.sea(e.x, e.z + g) - this.sea(e.x, e.z - g);
    const l = Math.hypot(nx, nz); if (l < 0.05) return p;
    nx /= l; nz /= l;
    let r = 0; while (r < 1.7 * S && this.sea(e.x + nx * (r + 0.5), e.z + nz * (r + 0.5)) > 0.3) r += 0.25;
    if (r < 0.75) return p;
    const q = { x: e.x + nx * r, z: e.z + nz * r }, wet = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2); for (let i = 0; i <= n; i++) if (this.sea(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n) < 0.3) return false; return true; };
    // the point of the path from which the approach is in sight
    let k = p.length - 2; while (k > 0 && (Math.hypot(p[k].x - e.x, p[k].z - e.z) < r + 0.8 * S || !wet(p[k], q))) k--;
    if (k <= 0 && !wet(p[0], q)) return p;
    const line = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / H)), o = []; for (let i = 1; i <= n; i++) o.push({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n }); return o; };
    return this._smooth([...p.slice(0, k + 1), ...line(p[k], q), ...line(q, e)], (x, z) => this.sea(x, z) > 0.3, 5);
  }
  _sea(a, d, A, D, link) {
    const land = this.land, S = land.S || 1, f = land.field;
    const la = link ? (link.a === a ? link.from : link.to) : null, ld = link ? (link.a === a ? link.to : link.from) : null;
    const water = (x, z) => { const s = this.sea(x, z); return s < 0.3 ? 0 : 1 + 2.2 * Math.max(0, 1 - s / (1.5 * S)); };
    // the water's edge of a territory near a point: where boats put off and land
    const edge = (tid, near, fort, far = 7) => {
      const out = [], cells = this._cells(tid), seen = new Set();
      for (const c of cells) {
        if (near && Math.hypot(c.x - near.x, c.z - near.z) > far) continue;
        for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
          const x = Math.round((c.x + i * H) / H) * H, z = Math.round((c.z + j * H) / H) * H, k = x * 8192 + z;
          if (seen.has(k)) continue; seen.add(k);
          const s = this.sea(x, z);
          if (s < 0.3 || s > 1.05) continue;
          let own = false;
          for (let q = 0; q < 8 && !own; q++) own = land.tidAt(x + Math.cos(q * 0.785) * (s + 0.45), z + Math.sin(q * 0.785) * (s + 0.45)) === tid;
          if (own) out.push({ x, z, c: (near ? 0.8 * Math.hypot(x - near.x, z - near.z) : 0) + 0.25 * Math.hypot(x - fort.x, z - fort.z) });
        }
      }
      return out;
    };
    const run = (seeds, goals, pts) => {
      if (!seeds.length) return null;
      const g = goals && new Map(goals.map(q => [Math.round(q.x / H) + ',' + Math.round(q.z / H), q.c]));
      let p = null;
      for (const m of [8, 30, 70]) {
        const box = this._box(pts, m); box.x0 = Math.ceil(box.x0 / H) * H; box.z0 = Math.ceil(box.z0 / H) * H;
        p = this._search(seeds, water, g ? (x, z) => g.get(Math.round(x / H) + ',' + Math.round(z / H)) : (x, z) => x <= box.x0 + H || x >= box.x1 - H ? 0 : undefined, box);
        if (p) break;
      }
      return p && this._smooth(p, (x, z) => this.sea(x, z) > 0.3, 20);
    };
    const ea = edge(a, la, A), ed = edge(d, ld, D);
    let path, out = null, wrap = !!link?.wrap;
    if (wrap) {
      // out over one edge of the map, in over the other: the open sea beyond it is the same water
      const left = la.x < ld.x, xl = f.org.x + 1.5, xr = f.org.x + f.size.x - 1.5, zm = (la.z + ld.z) / 2;
      const run2 = (e, p, x) => { const q = run(e, [{ x: Math.round(x / H) * H, z: Math.round(((p.z + zm) / 2) / H) * H, c: 0 }], [p, { x, z: p.z }, { x, z: zm }]); return q; };
      out = run2(ea, la, left ? xl : xr); path = run2(ed, ld, left ? xr : xl);
      if (!path) return null;
      path.reverse();
    } else {
      path = run(ea, ed, la ? [la, ld] : [...ea, ...ed]);
      if (!path && la) { const ga = edge(a, la, A, 60), gd = edge(d, ld, D, 60); path = run(ga, gd, [la, ld]); }      // a closed bay: from another coast of the same land
      if (!path && la) {                                // waters that do not meet on this map: out of sight on one side, into sight on the other
        const open = (e, p) => { for (const r of [3.4 * S, 2 * S, 1.2 * S]) { const b = this._box([p], 20); b.x0 = Math.ceil(b.x0 / H) * H; b.z0 = Math.ceil(b.z0 / H) * H; const q = this._search(e, water, (x, z) => Math.hypot(x - p.x, z - p.z) > r ? 0 : undefined, b); if (q && q.length > 1) return this._smooth(q, (x, z) => this.sea(x, z) > 0.3); } return null; };
        const from = (tid, e, p, F) => { const q = open(e, p); if (q) return q; for (const c of edge(tid, p, F, 25).sort((x, y) => x.c - y.c).filter((_, i) => i % 12 === 0)) { const r = open([c], c); if (r) return r; } return null; };
        out = from(a, ea, la, A); path = from(d, ed, ld, D)?.reverse(); wrap = true;
      }
      // a strait: the boats put off further along the coast, so that there is a crossing to see (some boat lengths)
      const want = 3.4 * S;
      if (path && !wrap && path.length * H < want) {
        const e = path[path.length - 1], s0 = path[0], far = edge(a, s0, A, 16).map(q => ({ ...q, c: 0.25 * Math.hypot(q.x - s0.x, q.z - s0.z) + 3.4 * Math.max(0, want - Math.hypot(q.x - e.x, q.z - e.z)) }));
        const p = run([{ ...e, c: 0 }], far, [s0, e]);
        if (p && p.length > path.length) path = p.reverse();
      }
    }
    if (!path || path.length < 2) return null;
    // put off from the beach and come in to it head on
    path = this._head(path); path = this._head(path.reverse()).reverse();
    if (out) out = this._head(out.reverse()).reverse();
    const pa = this._shore(a, A, (out || path)[0]), pb = this._shore(d, D, path[path.length - 1]);
    if (!pb) return null;
    let narrow = Infinity; for (let i = 2; i < path.length - 2; i++) narrow = Math.min(narrow, this.sea(path[i].x, path[i].z));
    return { sea: true, wrap, path, out, a: pa || [A, A], b: pb.reverse(), narrow: Number.isFinite(narrow) ? narrow : 0.5 };
  }
}
const mid = (p, q) => ({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 });

/** a line of points as something to travel on: {len, at(s) -> {x, z, ux, uz}} (s in world units, clamped) */
export function track(pts) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const len = acc[acc.length - 1], o = { x: 0, z: 0, ux: 0, uz: 1 };
  const pos = s => { s = Math.min(len, Math.max(0, s)); let i = 1; while (i < pts.length - 1 && acc[i] < s) i++; const d = acc[i] - acc[i - 1], k = d > 1e-6 ? (s - acc[i - 1]) / d : 0, p = pts[i - 1], q = pts[i] || p; o.x = p.x + (q.x - p.x) * k; o.z = p.z + (q.z - p.z) * k; return o; };
  return { len, pts, at(s, look = 0.5) {
    const a = pos(s - look), ax = a.x, az = a.z, b = pos(s + look), dx = b.x - ax, dz = b.z - az, l = Math.hypot(dx, dz), c = pos(s);
    return { x: c.x, z: c.z, ux: l > 1e-5 ? dx / l : 0, uz: l > 1e-5 ? dz / l : 1 };
  } };
}
