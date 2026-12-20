// The workshop: computes samples beside the page, so the picture never waits. {id, jobs, sr} in, one message per piece out.
import { bake, answer } from './cut.js?v=28';

onmessage = (e) => {
  const { id, jobs, sr, what } = e.data;
  if (what) { try { const b = answer(what); postMessage({ id, job: 'answer', b }, b.data.map(d => d.buffer)); } catch (err) { postMessage({ id, job: 'answer', error: String(err && err.message || err) }); } return; }
  for (const job of jobs) {
    try { const b = bake(job, sr); postMessage({ id, job, b }, b.data.map(d => d.buffer)); }
    catch (err) { postMessage({ id, job, error: String(err && err.message || err) }); }
  }
};
