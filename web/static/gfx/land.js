// land.js -- a board's land from its cells, beside the page: the long reckoning (core/land, Rust) runs in a worker of its own, which ends with it.
//
//   gfx/terrain.js ─▶ landOf({the cells, the real relief, sizes}) ─▶ worker (this file again) ─▶ land.wasm ─▶ the fields, the shares, the mesh's heights
//   Without a worker (Node, the tests; a browser that gives none) the same happens here and now.
//
// After a change of core/land: core/land/build.sh, and one more on LAND, so that every browser fetches the new file.
const LAND = 4, NODE = typeof process !== 'undefined' && !!process.versions?.node && typeof window === 'undefined' && typeof WorkerGlobalScope === 'undefined';

let code = null, module = null;                         // the compiled module: every worker gets it, it is fetched once
async function compiled() {
  if (NODE) { const [fs, url] = await Promise.all([import('node:fs/promises'), import('node:url')]); return WebAssembly.compile(await fs.readFile(url.fileURLToPath(new URL('./land.wasm', import.meta.url)))); }
  const r = await fetch(new URL('./land.wasm?v=' + LAND, import.meta.url)); if (!r.ok) throw new Error('land.wasm: ' + r.status);
  return WebAssembly.compile(await r.arrayBuffer());
}

/** the module, once a land has been made of it (gfx/near.js) */
export const landModule = () => module;

/** ask: core/land `Ask`, with real: {land, high, light, coast, nw, nh} or null -> {fieldPx, idPx, sharePx, whose, light, sF, dB, hN, sN} */
export async function landOf({ real, ...ask }) {
  const wasm = module = await (code ||= compiled().catch(e => { code = null; throw e; }));
  if (real) { const { land, high, light, coast, nw, nh } = real; Object.assign(ask, { land, high, light, coast, nw, nh }); }
  if (typeof Worker === 'undefined' || NODE) return reckon(wasm, ask);
  let worker = null;
  try {
    return await new Promise((done, fail) => {
      worker = new Worker(new URL(import.meta.url), { type: 'module', name: 'land' });
      worker.onmessage = e => (e.data.error ? fail(new Error(e.data.error)) : done(e.data)); worker.onerror = e => fail(new Error(e.message || 'no worker')); worker.postMessage({ wasm, ask });
    });
  } catch (e) { console.info('the land is made without a worker:', e.message); return reckon(wasm, ask); } finally { worker?.terminate(); }
}

async function reckon(wasm, ask) {
  const X = (await WebAssembly.instantiate(wasm, {})).exports;
  const put = a => { if (!a) return 0; const p = X.room(a.byteLength); new Uint8Array(X.memory.buffer, p, a.byteLength).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); return p; };
  const n = ask.fw * ask.fh, nodes = (ask.mx + 1) * (ask.mz + 1);
  // in the order of core/land `Ask`
  const at = X.land(put(Float64Array.of(ask.fw, ask.fh, ask.R, ask.x0, ask.z0, ask.cols, ask.rows, ask.pad, ask.lands, ask.round ? 1 : 0, ask.size, ask.step, ask.mx, ask.mz, ask.nw || 0, ask.nh || 0,
    put(ask.cells), put(ask.seats), put(ask.land), put(ask.high), put(ask.light), put(ask.coast))));
  const list = new Uint32Array(X.memory.buffer, at, 9), get = (k, Type, length) => new Type(X.memory.buffer, list[k], length).slice();
  return { fieldPx: get(0, Uint8Array, n * 4), idPx: get(1, Uint8Array, n * 4), sharePx: get(2, Uint8Array, n * 4), whose: get(3, Uint8Array, n), light: get(4, Uint8Array, n),
    sF: get(5, Float32Array, n), dB: get(6, Float32Array, n), hN: get(7, Float32Array, nodes), sN: get(8, Float32Array, nodes) };
}

// in the worker
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope && self.name === 'land') self.onmessage = async ({ data }) => {
  try { const out = await reckon(data.wasm, data.ask); self.postMessage(out, Object.values(out).map(a => a.buffer)); } catch (e) { self.postMessage({ error: String(e?.message || e) }); }
};
