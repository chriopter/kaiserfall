// clock.js -- one clock for everybody at a table: the server's. What has to sound at the same moment for all goes by it, and no
// message between the players is needed: each works out from it where the piece, the film or the next move stands.
//
//   GET /api/clock ─▶ {t: the server's ms}      asked a few times; the quickest answer knows it best (its half way there and back is
//                                               the error), and an old one is trusted less: two clocks drift apart by some 50 millionths
//   now() ─▶ the server's ms        sure() ─▶ a promise: it has been read (or after 2 s: it could not be)      known() ─▶ has it?
//   heard(ctx) ─▶ {at: the audio clock's second that is leaving the loudspeaker now}      its way there differs from device to device
//   since(game) ─▶ seconds since a game with several people began, for all of them; null: he is alone, or there is no clock
const DRIFT = 5e-5, EVERY = 45000, best = { off: 0, err: Infinity, at: 0 };
let begun = null, watch = null;
const err = (at) => best.err + (at - best.at) * DRIFT;

async function ask() {
  const url = '/api/clock?n=' + Math.random().toString(36).slice(2, 9), a = performance.now();
  const r = await fetch(url, { cache: 'no-store' }); let b = performance.now(), from = a;
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const { t } = await r.json();
  // the browser's own record of the request: a busy page does not get into it
  const seen = performance.getEntriesByName(new URL(url, location.href).href)[0] || watch?.get(url);
  if (seen?.requestStart > 0 && seen.responseStart >= seen.requestStart) { from = seen.requestStart; b = seen.responseStart; }
  watch?.delete(url);
  const half = (b - from) / 2;
  if (half <= err(b)) Object.assign(best, { off: t - (from + half), err: half, at: b });
}
async function round(n) { for (let i = 0; i < n; i++) { try { await ask(); } catch { /* the next one */ } await new Promise(r => setTimeout(r, 60)); } }
function begin() {
  if (typeof document === 'undefined') return Promise.resolve();      // the tests' games have no page
  try {                                                       // the browser's list of requests is full after a while: this one is told of each
    watch = new Map(); new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name.includes('/api/clock?')) { watch.set(new URL(e.name).pathname + new URL(e.name).search, e); if (watch.size > 20) watch.clear(); } }).observe({ type: 'resource' });
  } catch { watch = null; }
  const first = round(8);
  setInterval(() => { if (!document.hidden) round(3); }, EVERY);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) round(4); });      // a computer that slept
  return Promise.race([first, new Promise(r => setTimeout(r, 2000))]);
}
export const sure = () => begun ||= begin();
export const known = () => best.err < 1000;
export const now = () => performance.now() + best.off;
/** how far it may be off, ms */
export const error = () => err(performance.now());

export function heard(ctx) {
  const late = Math.min(0.5, ctx.outputLatency || ctx.baseLatency || 0), plain = ctx.currentTime - late;
  try {
    const s = ctx.getOutputTimestamp(), at = s.contextTime + (performance.now() - s.performanceTime) / 1000;
    if (s.contextTime > 0 && at <= ctx.currentTime + 0.02 && at > ctx.currentTime - 0.6) return at;
  } catch { /* an older browser */ }
  return plain;
}

export const together = (g) => !!g?.room && !g.room.local && !!g.room.id && g.room.started > 0 && ((g.players || []).filter(p => p.kind === 'human').length > 1 || g.me < 0);
export function since(g) { if (!together(g)) return null; sure(); return known() ? now() / 1000 - g.room.started : null; }
