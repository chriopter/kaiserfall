// The store of computed samples (bake.js): asked for by name, made once, shared by everything on the page.
//
//   load(ctx, names) ─▶ Promise<{name: [{buf, root, loop}]}>      a worker computes; without one the page does, a piece at a time
//   loadNow(ctx, names) ─▶ the same at once (Node: checks and renders)      keep(names): forget the other instruments
//
// === store ===
import { jobs, bake, answer } from './cut.js?v=28';

const store = new Map();            // 'job@rate' -> a promise of the sample, or the sample itself
let worker = null, broken = typeof Worker === 'undefined', nextId = 0;
const waiting = new Map();          // 'id:job' -> {resolve, job, sr}

function shelf(ctx, b) {
  const buf = ctx.createBuffer(b.data.length, b.data[0].length, b.sr);
  b.data.forEach((d, c) => buf.getChannelData(c).set(d));
  return { buf, root: b.root, loop: b.loop };
}
// the page's own hands, when there is no worker: one piece, then a breath
let hands = Promise.resolve();
const byHand = (job, sr, what) => (hands = hands.then(() => new Promise(res => setTimeout(res, 4))).then(() => what ? answer(what) : bake(job, sr)));
function giveUp() {
  broken = true;
  if (worker) { try { worker.terminate(); } catch { /* it is gone */ } worker = null; }
  for (const w of waiting.values()) w.resolve(byHand(w.job, w.sr, w.what));
  waiting.clear();
}
function hire() {
  if (!broken && !worker) {
    try {
      worker = new Worker(new URL('./worker.js?v=28', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => { const k = e.data.id + ':' + e.data.job, w = waiting.get(k); if (!w) return; waiting.delete(k); w.resolve(e.data.error ? byHand(w.job, w.sr, w.what) : e.data.b); };
      worker.onerror = giveUp;
    } catch { giveUp(); }
  }
  return worker;
}
function order(list, sr) {
  if (!hire()) return list.map(job => byHand(job, sr));
  const id = ++nextId, out = list.map(job => new Promise(resolve => waiting.set(id + ':' + job, { resolve, job, sr })));
  try { worker.postMessage({ id, jobs: list, sr }); } catch { giveUp(); }
  return out;
}
const collect = (names, get) => { const out = {}; for (const job of jobs(names)) (out[job.split('/')[0]] ||= []).push(get(job)); return out; };

export async function load(ctx, names) {
  const sr = ctx.sampleRate, list = jobs(names), miss = list.filter(j => !store.has(j + '@' + sr));
  if (miss.length) order(miss, sr).forEach((p, i) => {
    const key = miss[i] + '@' + sr, q = p.then(b => { const s = shelf(ctx, b); if (store.get(key) === q) store.set(key, s); return s; });
    q.catch(() => store.delete(key));
    store.set(key, q);
  });
  const got = new Map(await Promise.all(list.map(async j => [j, await store.get(j + '@' + sr)])));
  return collect(names, j => got.get(j));
}
export function loadNow(ctx, names) {
  const sr = ctx.sampleRate;
  return collect(names, (j) => { const key = j + '@' + sr; let s = store.get(key); if (!s || s.then) { s = shelf(ctx, bake(j, sr)); store.set(key, s); } return s; });
}
/** what a space (its name, its convolver's buffer) answers to a sound, worked out beside the page -> a buffer (cut.js) */
export async function echo(ctx, dry, name, space, by) {
  const all = (b) => Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c).slice()), what = { data: all(dry), ir: all(space), space: name, sr: ctx.sampleRate, by }, id = ++nextId;
  return shelf(ctx, await (hire() ? new Promise(resolve => { waiting.set(id + ':answer', { resolve, what }); worker.postMessage({ id, what }); }) : byHand('', 0, what))).buf;
}
/** forget every sample whose name is not in `names` (a map was left) */
export function keep(names) { const want = new Set(names); for (const k of store.keys()) if (!want.has(k.split('/')[0])) store.delete(k); }
