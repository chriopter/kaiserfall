// replay-worker.js -- the war room's own thread: arena games played again with the rules core (replay.js).
//
//   page ── {id, row} ──▶ playGame ── {id, ok, frames, hits, turns, winner, trades, hash} ──▶ page     one after the other
//   first: {ready: true, build, n} or {ready: false, why}
//
// The core is the page's own bundle (core/status.json's build: engine.js, core.wasm), not changed and not copied.
import { rulesText, playGame } from './replay.js';
const waiting = [];
let run = null;
self.onmessage = (e) => { if (run) run(e.data); else waiting.push(e.data); };
try {
  const status = await (await fetch('/core/status.json', { cache: 'no-store' })).json();
  const [{ createEngine }, { loadMap }] = await Promise.all([import('/engine.js?b=' + status.build), import('/maps/index.js')]);
  const map = await loadMap('welt');
  const engine = createEngine(), boot = await engine.boot({ rules: rulesText(map), nets: [], b: status.build });
  const n = boot.info.n;
  run = ({ id, row }) => {
    let out;
    try { out = playGame(engine, n, row); } catch (err) { out = { ok: false, why: String(err && err.message || err) }; }
    self.postMessage({ id, ...out }, out.frames ? [out.frames.buffer, out.hits.buffer] : []);
  };
  self.postMessage({ ready: true, build: status.build, n });
  waiting.splice(0).forEach(run);
} catch (err) {
  self.postMessage({ ready: false, why: String(err && err.message || err) });
}
