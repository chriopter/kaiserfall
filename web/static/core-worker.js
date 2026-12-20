// The rules core's own thread: the engine (engine.js) behind messages, so the page never waits for it.
//
//   page ── {id, msg} ──▶ boot (once) │ handle(msg) ── {id, reply} ──▶ page       one message, one answer, in order
//
// A long job is many small messages (one computer turn, one batch of a room's log), so a command of the human that
// arrives in between is answered next. The bundle's build (?b=<id> of this file's address) goes on to engine.js, which
// fetches core.wasm and the nets with it. Also runs as a Node worker thread (the tests).
const web = typeof self !== 'undefined' && typeof self.postMessage === 'function';
const b = web ? new URL(self.location.href).searchParams.get('b') : null;
const ready = import('./engine.js' + (b ? '?b=' + b : '')).then(m => m.createEngine());
let port = web ? self : null;
const answer = async (data) => {
  const { id, msg } = data;
  let reply;
  try { const engine = await ready; reply = msg.op === 'init' ? await engine.boot(msg) : engine.handle(msg); } catch (e) { reply = { error: String(e && e.message || e) }; }
  port.postMessage({ id, reply }, reply && reply.blob ? [reply.blob.buffer] : []);
};
// one after the other: the first message's boot is awaited before the next is handled
let chain = Promise.resolve();
const on = (data) => { chain = chain.then(() => answer(data)); };
if (web) self.onmessage = (e) => on(e.data);
else import('node:worker_threads').then(m => { port = m.parentPort; port.on('message', on); });
