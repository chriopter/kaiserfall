// scape.js -- the country below the board, asked for (core/land/src/scape.rs, in land.wasm): the height of a place, what grows and flows there, what stands on a tile.
//
//   gfx/earth.js ─▶ new Scape(module, exports, ask): a copy for the page, single places at once; `ready` when the worker has made the survey for both
//   gfx/near.js  ─▶ scape.tile(sort, i, j, size, done): the trees, houses, fences and tufts of a tile, from a second copy in a worker (this file again);
//                   without a worker all is done at once by the page's own
//
// === the copy ===  === the page's ===  === the worker's ===
/** per sort of things their kinds, in the order of core/land */
export const KINDS = [['leaf', 'fir', 'bush', 'palm', 'acacia', 'rock', 'slab'], ['cottage', 'farm', 'barn', 'town', 'church'], ['fence'], ['tuft', 'bloom', 'stone']];
const MOST = 12;                         // tiles asked for at once: more would only wait there instead of here

// === the copy ===
/** ask: core/land `scape::Ask`, its arrays as arrays */
function survey(X, a) {
  const put = v => { if (!v || !v.length) return 0; const p = X.room(v.byteLength); new Uint8Array(X.memory.buffer, p, v.byteLength).set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); return p; };
  X.scape(put(Float64Array.of(a.fw, a.fh, a.R, a.x0, a.z0, a.nw, a.nh, a.STEP, a.M, a.top, a.reach, a.bare ? 1 : 0, a.craters, a.cw, a.ch, a.cstep, a.cat, put(a.high), put(a.clim), put(a.coast), put(a.towns), a.towns.length / 3, put(a.crop), put(a.elev))));
}
const tell = (X, { fort, streams }) => {
  if (fort) X.scape_fort(fort.x, fort.z, fort.r, fort.h);
  if (streams) { const p = streams.length ? X.room(streams.byteLength) : 0; if (p) new Float64Array(X.memory.buffer, p, streams.length).set(streams); X.scape_streams(p, streams.length / 4); }
};
/** kind ─▶ nine numbers a thing: x, how deep it sits, z, turn, width, height, hue */
function tile(X, sort, i, j, size) {
  const n = X.scape_tile(sort, i, j, size), all = new Float64Array(X.memory.buffer, X.scape_things(), n * 10), count = KINDS[sort].map(() => 0), out = {};
  for (let k = 0; k < n; k++) count[all[k * 10]]++;
  KINDS[sort].forEach((name, k) => { if (count[k]) out[name] = new Float64Array(count[k] * 9); }); count.fill(0);
  for (let k = 0; k < n; k++) { const kind = all[k * 10]; out[KINDS[sort][kind]].set(all.subarray(k * 10 + 1, k * 10 + 10), count[kind]++ * 9); }
  return out;
}

// === the page's ===
export class Scape {
  /** wasm: the module, for the worker; X: the page's own instance of it */
  constructor(wasm, X, ask) {
    Object.assign(this, { X, asked: new Map(), id: 0, worker: null, ready: false });
    const alone = () => { this.worker?.terminate(); this.worker = null; if (!this.ready) { survey(X, ask); this.ready = true; } for (const q of this.asked.values()) q.done(tile(X, ...q.what)); this.asked.clear(); };
    if (typeof Worker === 'undefined' || typeof window === 'undefined') return alone();
    try {
      const w = this.worker = new Worker(new URL(import.meta.url), { type: 'module', name: 'scape' });
      w.onmessage = ({ data }) => { if (data.elev) { survey(X, { ...ask, ...data }); this.ready = true; return; } const q = this.asked.get(data.id); this.asked.delete(data.id); q?.done(data.out); };
      w.onerror = alone; w.postMessage({ wasm, ask });
    } catch { alone(); }
  }
  /** the survey's pictures for the shader: metres and brokenness per texel, the climate per node */
  elev(n) { return new Float32Array(this.X.memory.buffer, this.X.scape_elev(), n * 4).slice(); }
  clim(n) { return new Uint8Array(this.X.memory.buffer, this.X.scape_clim(), n * 4).slice(); }
  /** what has changed: fort {x, z, r, h}, streams (four numbers a piece) */
  tell(news) { tell(this.X, news); this.worker?.postMessage({ news }); }
  _read(p, n) { return new Float64Array(this.X.memory.buffer, p, n); }
  cover(x, z) {
    const [sweep, brook, farm, river, forest, road, arid, cold, wood, town, tx, tz, r, city] = this._read(this.X.scape_cover(x, z), 14);
    return { sweep, brook, farm, river, forest, road, arid, cold, wood, town: town ? { x: tx, z: tz, r, city: !!city } : null };
  }
  way(x, z) { const w = this._read(this.X.scape_way(x, z), 5); return w[0] ? [{ x: w[1], z: w[2] }, { x: w[3], z: w[4] }] : null; }
  road([a, b], u) { const [x, z] = this._read(this.X.scape_road(a.x, a.z, b.x, b.z, u), 2); return { x, z }; }
  /** may one more tile be asked for? */
  get free() { return this.asked.size < MOST; }
  tile(sort, i, j, size, done) {
    if (!this.worker) return done(tile(this.X, sort, i, j, size));
    const id = ++this.id; this.asked.set(id, { what: [sort, i, j, size], done }); this.worker.postMessage({ id, what: [sort, i, j, size] });
  }
  dispose() { this.worker?.terminate(); this.worker = null; this.asked.clear(); }
}

// === the worker's ===
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope && self.name === 'scape') {
  let X = null; const early = [];
  const take = ({ news, id, what }) => { if (news) return tell(X, news); const out = tile(X, ...what); self.postMessage({ id, out }, Object.values(out).map(a => a.buffer)); };
  self.onmessage = async ({ data }) => {
    if (!data.wasm) return X ? take(data) : early.push(data);
    const made = (await WebAssembly.instantiate(data.wasm, {})).exports; survey(made, data.ask); X = made;
    const { fw, fh, nw, nh } = data.ask, elev = new Float32Array(X.memory.buffer, X.scape_elev(), fw * fh * 4).slice(), clim = new Uint8Array(X.memory.buffer, X.scape_clim(), nw * nh * 4).slice();
    self.postMessage({ elev, clim }, [elev.buffer, clim.buffer]); early.forEach(take);
  };
}
