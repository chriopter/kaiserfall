// The workshop: computes samples beside the page, so the picture never waits. {id, jobs, sr} in, one message per piece out.
import { bake } from './bake.js?v=23';

onmessage = (e) => {
  const { id, jobs, sr } = e.data;
  for (const job of jobs) {
    try { const b = bake(job, sr); postMessage({ id, job, b }, b.data.map(d => d.buffer)); }
    catch (err) { postMessage({ id, job, error: String(err && err.message || err) }); }
  }
};
