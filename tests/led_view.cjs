// led_view.cjs -- a game the server leads, on the screen: two browsers at one table, real clicks on the land. Setting up, dice, armies
// moving on, cards, a turn whose time is up, a reload, a line that breaks, one who leaves, a break, giving up, the end and the next game;
// live with and without a clock, by field post, and alone against computers. And how long a click takes until its dice are on the screen.
//
//   BASE=<a test server with BOLLWERK_LED=on BOLLWERK_AWAY_S=12 BOLLWERK_PRESENT_S=15 BOLLWERK_SWEEP_S=1> HELP=<led-pruef/hilfe.py: brings a room to its
//   last fight> [RTT=0] [ONLY=live,table,clock,post,solo,race,two] [OUT=<folder for pictures>] node tests/led_view.cjs
const { chromium } = require(process.env.PLAYWRIGHT || '/tmp/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://localhost:8788', HELP = process.env.HELP || 'http://127.0.0.1:8799', RTT = Number(process.env.RTT || 0), ONLY = (process.env.ONLY || 'live,table,clock,post,solo,race,two').split(','), OUT = process.env.OUT;
let checks = 0, part = ''; const errors = [], lat = [], sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, t) => { checks++; if (!c) throw new Error('FAILED: ' + part + ': ' + t); console.log('  ok', part + ':', t); };
const until = async (fn, t, ms = 60000) => { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { if (!/context|navigat|closed/i.test(e.message)) throw e; } if (v) { ok(true, t + ` (${((Date.now() - t0) / 1000).toFixed(1)} s)`); return v; } if (Date.now() - t0 > ms) ok(false, 'in time: ' + t); await sleep(120); } };
const post = async (path, body) => { const r = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1', 'CF-Connecting-IP': '10.9.' + (checks % 250) + '.' + Math.floor(Math.random() * 250) }, body: JSON.stringify(body) }); return { status: r.status, d: await r.json() }; };
const help = async (what, room, more = '') => (await fetch(`${HELP}/?do=${what}&room=${room}${more}`)).json();

// ONE=1: a host short of memory: each browser in a single process, without pictures, sounds and the film beside the game
async function browser(name) {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', ...(process.env.ONE ? ['--renderer-process-limit=2', '--disable-extensions', '--disable-gpu-compositing', '--no-zygote', '--in-process-gpu', '--single-process', '--js-flags=--max-semi-space-size=2 --optimize-for-size'] : [])] });
  const c = await b.newContext({ viewport: { width: Number(name === 'Bea' && process.env.WIDE_B || process.env.WIDE || 900), height: Number(name === 'Bea' && process.env.HIGH_B || process.env.HIGH || 600) }, ...(process.env.ONE ? { deviceScaleFactor: 0.25 } : {}) }); await c.addCookies([{ name: 'bw_lang', value: 'de', url: BASE }]);
  // nothing is painted (there is no graphics card here), all the rest is the page's own; the line: half of RTT each way
  await c.addInitScript(([rtt, one]) => { if (!window.__paint) for (const k of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements', ...(one ? ['texImage2D', 'texImage3D', 'texSubImage2D', 'texSubImage3D', 'texStorage2D', 'texStorage3D', 'generateMipmap', 'bufferData', 'bufferSubData', 'renderbufferStorage', 'renderbufferStorageMultisample', 'blitFramebuffer', 'clear', 'compileShader', 'linkProgram', 'useProgram', 'readPixels'] : [])]) if (k?.prototype[f]) k.prototype[f] = () => {};
    if (one) for (const k of ['AudioContext', 'webkitAudioContext', 'OfflineAudioContext', 'webkitOfflineAudioContext']) delete window[k];      // no sound is made
    if (one) for (const k of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (k) k.prototype.getProgramParameter = (p, what) => (what === 0x8B82 || what === 0x91B1 ? true : 0);      // no shader is compiled: linked, and without uniforms
    if (one > 1) { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 110); window.cancelAnimationFrame = clearTimeout; }      // ONE=2: few pictures, so the page takes its plainest ones
    const real = window.fetch, w = () => new Promise(r => setTimeout(r, rtt / 2)); if (rtt) window.fetch = async (...a) => { await w(); const r = await real(...a); await w(); return r; }; }, [RTT, Number(process.env.ONE || 0)]);
  // the film beside a new game is a second land in three dimensions: not the subject here, and too much for a small machine
  if (process.env.ONE) await c.route(/\/story\/film\.js/, r => r.fulfill({ contentType: 'text/javascript', body: 'export const openFilm = () => null, loadFilm = async () => null, hasFilm = () => false, filmCovers = () => false, filmOpen = () => false, filmYields = () => false;' }));
  if (process.env.BEFORE) await c.route(/\/view\.js/, async r => { const x = await r.fetch(), t = (await x.text()).replace('function pick(ev) {', 'window.__pick = pick; function pick(ev) {'), y = t.replace('if (clicks.length < 20) clicks.push(tid);', 'if (presentation) clicks.length = 0; if (clicks.length < 20) clicks.push(tid);'); if (y === t) console.log('     no place'); await r.fulfill({ response: x, body: y }); });      // as it was
  else await c.route(/\/view\.js/, async r => { const a = await r.fetch(); let t = await a.text(); const put = (x, y) => { if (!t.includes(x)) console.log('     no place for', x); t = t.replace(x, y); };
    put('function pick(ev) {', 'window.__pick = pick; function pick(ev) {');
    if (process.env.TRACE) put('async function click(tid) {', "async function click(tid) { console.log('ACT click ' + JSON.stringify([tid, 'acting', !!acting, 'pres', !!presentation, 'wait', clicks.join(), 'sel', selected, Math.round(performance.now())]));");
    if (process.env.TRACE) put('async function order(tid) {', "async function order(tid) { console.log('ACT order ' + JSON.stringify([tid, 'sel', selected, 'can', selected != null && tid != null && G.canAttack(state, selected, tid), state.phase, state.terr[selected]?.armies, 'owner', state.terr[tid]?.owner, 'me', state.me]));"); await r.fulfill({ response: a, body: t }); });
  if (process.env.ONE) await c.route(/\.(webp|png|jpe?g|mp3|ogg|wav|woff2|glb)(\?|$)/, r => r.abort());
  const p = await c.newPage(); p.setDefaultTimeout(90000); p.name = name; if (process.env.TRACE) p.on('console', m => { if (m.text().startsWith('ACT')) console.log('     ' + m.text()); }); p.on('crash', () => { errors.push(name + ' ' + part + ': the page crashed (memory?)'); console.log('  CRASHED', name, '(short of memory?)'); process.exit(3); }); p.on('pageerror', e => { errors.push(name + ' ' + part + ' ' + String(e.stack || e.message || JSON.stringify(e)).slice(0, 300)); }); p.b = b; p.c = c; return p;
}
const S = (p, f, a) => p.evaluate(`(${f})(window.bollwerk, window.bollwerk?.state, ${JSON.stringify(a ?? null)})`);
const ready = (p, t) => { const t0 = Date.now(), look = setInterval(async () => { if (Date.now() - t0 > 30000) { clearInterval(look); console.log('  slow:', p.name, p.url(), JSON.stringify(await S(p, (b, s) => [!!b, !!s, !!s?.led, s?.room?.online, s?.room?.note, !!b?.project, b?.perf?.frames, document.body?.className, document.querySelector('#load, .loading')?.textContent?.slice(0, 80)]).catch(e => e.message.slice(0, 200)))); } }, 1000); return until(() => S(p, (b, s) => !!(s?.led && b.project && s.room?.online && b.perf?.frames !== 0)), p.name + ' ' + (t || 'has the game on the screen'), Number(process.env.OPEN_MS || 90000)).finally(() => clearInterval(look)); };
const open = async (p, id, code) => { await p.goto(BASE + '/' + id + (code ? '#p=' + code : '')); await ready(p); await S(p, (b, s) => { b.story?.close?.(); document.querySelector('.cinema-close, .film-close')?.click(); }); await sleep(800); };
const calm = p => until(() => S(p, (b, s) => !s.led.ahead.length && !s.led.sending && !s.led.steps.length), p.name + ': everything is confirmed');
/** where a click surely means this land: nothing lies over the board there, and the game's own pick() says so; near its middle first. Messages are put away */
const spot = (p, tid) => S(p, (b, s, t) => { const msgs = document.getElementById('toasts'); if (msgs) msgs.style.display = 'none'; const m = b.project(t); for (let d = 0; d <= 40; d += 4) for (let a = 0; a < (d ? 12 : 1); a++) { const x = m.x + d * Math.cos(a * Math.PI / 6), y = m.y + d * Math.sin(a * Math.PI / 6); if (document.elementFromPoint(x, y)?.tagName === 'CANVAS' && window.__pick({ clientX: x, clientY: y }) === t) return { x, y }; } return null; }, tid);
/** a real click of the mouse on a land */
async function tap(p, tid) { for (let i = 0; ; i++) { const q = await spot(p, tid); if (q) { await p.mouse.click(q.x, q.y); return; } if (i > 20) throw new Error('no place to click on land ' + tid); await sleep(150); } }
const mine = p => S(p, (b, s) => !!b?.G && s.myTurn && !b.battlePending && !b.G.sitsOut(s));
/** the rest of the turn as the hint says, without the mouse; leave: so many turns */
const auto = (p, stopAt = 'turn') => S(p, async (b, s, stopAt) => { const G = b.G, t = s.turnNo; for (let i = 0; i < 300 && s.myTurn && s.turnNo === t && !s.room.stopped; i++) { if (stopAt === s.phase) break; const x = (await G.suggest(s))?.action; if (!x) break; if (x.k === 'trade') await G.trade(s, x.set); else if (x.k === 'place') await G.place(s, x.terr, x.n); else if (x.k === 'attack') await G.attack(s, x.from, x.to, { mode: 'all', move: 'all' }); else if (x.k === 'fortify') await G.fortify(s, x.from, x.to, x.n); else if (x.k === 'endTurn') await G.endTurn(s); else await G.endAttack(s); } b.refresh(); return [s.turnNo, s.phase, s.error?.text]; }, stopAt);
const shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/led-${n}.png`, timeout: 60000 }).catch(() => {}); };
async function table(kind, rules = {}, bots = ['nova']) {
  const m = await post('/api/rooms', { lobby: true, kind, map: 'welt', mode: 'random', bots, name: 'Ada' }), id = m.d.room.id, ada = m.d.you.code, bea = (await post(`/api/rooms/${id}/join`, { join: true, name: 'Bea' })).d.code;
  const set = await post(`/api/rooms/${id}/setup`, { code: ada, kind, map: 'welt', mode: 'random', bots, growth: 3, cards: 1, ...rules }); ok(set.status === 200, 'the table is set up');
  const st = await post(`/api/rooms/${id}/start`, { code: ada, seats: [{ kind: 'human', from: 0 }, { kind: 'human', from: 1 }, ...bots.map(b => ({ kind: 'net', net: b, bot: b, name: b }))] }); ok(st.status === 200 && st.d.room.config.led, 'begun, and the server leads it');
  return { id, codes: [ada, bea] };
}
/** attacks by the mouse: from the click to the dice on the screen */
async function fights(p, most) {
  let done = 0, followed = 0;
  for (let i = 0; i < 40 && done < most; i++) {
    if (!await until(() => S(p, (b, s) => !b.battlePending || s.winner !== null), 'the last fight is shown', 30000)) break;
    const q = await S(p, (b, s) => { if (!s.myTurn || s.phase !== 'attack') return null; const open = t => { const m = b.project(t); for (let d = 0; d <= 12; d += 4) for (let a = 0; a < (d ? 12 : 1); a++) { const x = m.x + d * Math.cos(a * Math.PI / 6), y = m.y + d * Math.sin(a * Math.PI / 6); if (document.elementFromPoint(x, y)?.tagName === 'CANVAS' && window.__pick({ clientX: x, clientY: y }) === t) return true; } return false; }; let best = null; for (const t of s.terr) if (t.owner === s.me && t.armies > 2 && open(t.id)) for (const o of t.adj) if (open(o) && b.G.canAttack(s, t.id, o)) { const d = t.armies - s.terr[o].armies; if (!best || d > best.d) best = { from: t.id, to: o, d, armies: t.armies }; } return best && best.d > 0 ? best : null; });
    if (!q) break;
    if (process.env.TRACE) console.log('     ---- wanted ' + JSON.stringify(q)); await tap(p, q.from); await sleep(60); if (await S(p, (b, s, q) => !b.G.canAttack(s, q.from, q.to), q)) continue;
    // from the click to the server's result on the board (the show runs beside it since the dice field may still be open from the last fight)
    const n = await S(p, (b, s, q) => { const l = window.__lat = {}, was = [s.led.n, s.terr[q.from].armies, s.terr[q.to].armies, s.terr[q.to].owner].join(), n = s.led.n; addEventListener('pointerup', () => { l.down ??= performance.now(); }, { once: true, capture: true });
      const look = () => { if (s.led.n > n && [s.led.n, s.terr[q.from].armies, s.terr[q.to].armies, s.terr[q.to].owner].join() !== was && was.split(',').slice(1).join() !== [s.terr[q.from].armies, s.terr[q.to].armies, s.terr[q.to].owner].join()) l.done = performance.now(); else if (l === window.__lat) requestAnimationFrame(look); }; look(); return n; }, q);
    await tap(p, q.to);
    const ms = await until(() => p.evaluate(() => (window.__lat.done && window.__lat.down ? window.__lat.done - window.__lat.down : 0)), 'the result is on the board', 15000); lat.push(ms); done++;
    ok(await S(p, (b, s, n) => s.led.n > n && !s.error, n), 'they are the server\'s');
    const f = await S(p, (b, s, q) => (s.terr[q.to].owner === s.me ? { here: s.terr[q.to].armies, left: s.terr[q.from].armies } : null), q);
    if (f && f.left > 1) { await until(() => S(p, b => !b.battlePending), 'the conquest is shown', 30000); const a = f.here, k = Math.min(3, f.left - 1); for (let i = 0; i < k; i++) await tap(p, q.to); await sleep(2 * RTT + 600); const then = await S(p, (b, s, t) => s.terr[t].armies, q.to); ok(then === a + k, `${k} quick clicks after a conquest, ${then - a} armies moved on`); followed++; }
  }
  return { done, followed };
}
/** his turn comes round; the other one at the table plays his own meanwhile. When it does not: what both pages show */
async function turnOf(p, t, ms = 120000) {
  const t0 = Date.now(), o = p.other;
  while (!await mine(p)) {
    if (Date.now() - t0 > ms) { for (const x of [p, o].filter(Boolean)) console.log('     stuck', x.name, await S(x, (b, s) => JSON.stringify({ me: s.me, cur: s.cur, my: s.myTurn, turn: s.turnNo, phase: s.corePhase, winner: s.winner, pending: !!b.battlePending, sits: b.G.sitsOut(s), rest: b.G.resting(s), n: s.led.n, steps: s.led.steps.length, ahead: s.led.ahead.length, sending: s.led.sending, stopped: s.room.stopped, online: s.room.online, error: s.error, alive: s.players.map(q => q.alive) }))); ok(false, 'in time: ' + t); }
    if (o && await mine(o)) await auto(o); await sleep(200);
  }
  ok(true, `${t} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
/** MANY=n: so many attacks by the mouse, over several turns */
async function many(p) { let f = await fights(p, 3); for (let i = 0; i < 80 && lat.length < Number(process.env.MANY || 0) && await S(p, (b, s) => s.winner === null && s.players[s.me].alive); i++) { await auto(p); await sleep(200); if (await S(p, (b, s) => s.winner !== null || !s.players[s.me].alive)) break; await turnOf(p, 'my turn again'); await auto(p, 'attack'); f = await fights(p, 6); } return f.done ? f : { ...f, done: lat.length }; }
async function cards(p) {                                      // his turn begins with a set in the hand: traded by its button
  for (let i = 0; i < 40; i++) { await turnOf(p, p.name + ' is to move'); if (await S(p, (b, s) => s.mayTrade && !!b.G.bestSet(s))) break; await auto(p); }
  const w = await S(p, (b, s) => ({ hand: s.hand.length, left: s.left })); if (!w.hand) return false;
  await p.locator('#cards .trade').first().click({ force: true, timeout: 8000 }); await until(() => S(p, (b, s, w) => s.hand.length === w.hand - 3 && s.left > w.left, w), 'three cards traded for armies'); await calm(p); ok(await S(p, (b, s) => !s.error && s.hand.every(c => c.card < 255)), 'the rest of the hand is his'); return true;
}

(async () => {
  const A = await browser('Ada'), B = ONLY.some(x => !['solo', 'race', 'two'].includes(x)) ? await browser('Bea') : null; A.other = B; if (B) B.other = A;
  if (process.env.LOOK) setInterval(async () => { const v = await S(A, (b, s) => JSON.stringify([Math.round(performance.memory.usedJSHeapSize / 1048576), Math.round(performance.memory.totalJSHeapSize / 1048576), b?.perf?.fps, b?.fx?.live?.(), s?.turnNo, s?.phase, s?.led?.n, s?.led?.ahead.length, !!b?.battlePending, window.__f])).catch(e => e.message.slice(0, 80)); console.log('     look', v, 'anon', Math.round(+/anon (\d+)/.exec(require('fs').readFileSync('/sys/fs/cgroup/memory.stat', 'utf8'))[1] / 1048576)); }, 2000);
  if (ONLY.includes('live')) {
    part = 'live'; const t = await table('live'); await open(A, t.id, t.codes[0]); await open(B, t.id, t.codes[1]); await shot(A, 'live-start');
    ok(await S(A, (b, s) => s.me === 0 && !!s.players[1].person && s.players[1].remote) && await S(B, (b, s) => s.me === 1), 'both sit in their seats');
    await until(() => mine(A), 'Ada is to move'); const own = await S(A, (b, s) => b.G.owned(s, 0).find(x => x.adj.some(o => s.terr[o].owner !== 0)).id), a0 = await S(A, (b, s, t) => s.terr[t].armies, own), t0 = Date.now(); await tap(A, own);
    await until(() => S(A, (b, s, q) => s.terr[q[0]].armies > q[1], [own, a0]), 'a click places an army'); await until(() => S(B, (b, s, q) => s.terr[q[0]].armies > q[1], [own, a0]), `and Bea sees it`); console.log(`     click to the other screen: ${Date.now() - t0} ms at most`);
    await A.locator('#next').click(); await until(() => S(A, (b, s) => s.phase === 'attack'), 'the rest by the button'); await calm(A);
    let f = await fights(A, 4); for (let i = 0; i < 6 && !f.done; i++) { await auto(A); await turnOf(A, 'another turn, with room to click'); await auto(A, 'attack'); f = await fights(A, 4); } ok(f.done > 0, `${f.done} attacks by the mouse, ${f.followed} times armies moved on`);
    // a reload in the middle of the turn
    const before = await S(A, (b, s) => JSON.stringify([s.turnNo, s.phase, s.terr.map(t => [t.owner, t.armies])])); await A.reload(); await ready(A, 'is back after a reload'); ok(await S(A, (b, s) => JSON.stringify([s.turnNo, s.phase, s.terr.map(t => [t.owner, t.armies])])) === before, 'the same board, the same phase'); await sleep(800);
    await auto(A); await until(() => mine(B), 'Bea is to move', 90000); await calm(B);
    // Bea's line breaks in the middle of her orders
    const bo = await S(B, (b, s) => b.G.owned(s, 1)[0].id), left = await S(B, (b, s) => s.left); await B.c.setOffline(true); await tap(B, bo); await sleep(7000); ok(await S(B, (b, s) => s.led.ahead.length > 0 && !s.room.stopped), 'seven seconds without a line: her order waits'); await B.c.setOffline(false); await calm(B); { const v = await S(B, (b, s, left) => [left, s.left, s.error?.text || '', s.myTurn, s.phase, s.room.online], left); ok(v[1] === left - 1 && !v[2], 'then it counts, once ' + JSON.stringify(v)); }
    f = {}; await auto(B, 'attack'); f = await fights(B, 3); await auto(B);
    for (let r = 0; r < 60 && lat.length < (process.env.ONE ? 7 : 16); r++) for (const p of [A, B]) { await turnOf(p, p.name + '\'s turn'); await auto(p, 'attack'); const g = await fights(p, 2); f.followed = (f.followed || 0) + g.followed; await auto(p); }
    ok(f.followed > 0, `armies moved on by a click after a conquest, ${f.followed} times`);
  }
  if (ONLY.includes('table')) {
    part = 'table'; const t = await table('live'); await open(A, t.id, t.codes[0]); await open(B, t.id, t.codes[1]);
    ok(await cards(A), 'cards: done by the button'); await auto(A);
    // a break
    await A.locator('#rest').evaluate(b => b.click()); await until(() => B.locator('#break:not([hidden])').count(), 'Bea is asked for a break'); await B.locator('#break button.primary').click(); await until(async () => await S(A, (b, s) => b.G.resting(s)) && await S(B, (b, s) => b.G.resting(s)), 'the game rests for both'); const n = await S(A, (b, s) => s.led.n); await sleep(4000); ok(await S(A, (b, s, n) => s.led.n <= n + 1, n), 'nobody moves'); await shot(A, 'pause'); await A.locator('#break button.primary').click(); await until(() => S(B, (b, s) => !b.G.resting(s)), 'it goes on');
    // Bea closes her browser: after a while the computer plays for her; she comes back
    for (let i = 0; i < 6 && !await mine(B); i++) { if (await mine(A)) await auto(A); await sleep(1500); }
    await until(() => mine(B), 'Bea\'s turn again', 90000); const no = await S(A, (b, s) => s.turnNo); await B.goto('about:blank'); await until(() => A.locator('#away:not([hidden])').count(), 'Ada sees that she has left', 30000); await shot(A, 'weg'); await until(() => S(A, (b, s, no) => s.turnNo > no, no), 'the computer plays her turn', 60000); ok((await help('wer', t.id)).who.some(w => w[0].startsWith('deputy') && w[1] === 1), 'it was her deputy');
    await open(B, t.id); ok(await S(B, (b, s) => s.me === 1 && s.hand.length === s.players[1].cards && s.hand.every(c => c.card < 255)), 'Bea is back by the address alone, with her hand');
    // she gives up, Ada wins
    const gave = await B.evaluate(id => fetch('/api/rooms/' + id + '/giveup', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: '{}' }).then(r => r.json()), t.id); ok(gave.over === false, 'Bea gives up, the game goes on'); await turnOf(A, 'Ada is to move'); await auto(A, 'attack'); await calm(A);
    await victory(A, t.id); await shot(A, 'sieg'); if (process.env.ONE) await B.goto('about:blank'); await A.locator('#again').click(); await until(() => /^\/[a-z]+-[a-z]+-\d{3}/.test(new URL(A.url()).pathname) && !A.url().includes(t.id), 'another game with the same people: their next table');
  }
  if (ONLY.includes('clock')) {
    part = 'clock'; const t = await table('live', { clock: 30 }); await open(A, t.id, t.codes[0]); await open(B, t.id, t.codes[1]);
    await until(() => mine(A), 'Ada is to move'); await until(() => S(A, (b, s) => b.G.timeLeft(s) > 0 && b.G.timeLeft(s) <= 30000), 'her thirty seconds run', 40000); const no = await S(A, (b, s) => s.turnNo); await until(() => S(B, (b, s) => b.G.timeLeft(s) > 0), 'Bea sees them too', 5000);
    const own = await S(A, (b, s) => b.G.owned(s, 0)[0].id); await tap(A, own); await calm(A); const t0 = Date.now(); await until(() => A.locator('#clock:not([hidden])').count(), 'the last ten are large on the screen', 45000); await shot(A, 'uhr');
    await until(() => S(B, (b, s, no) => s.turnNo > no, no), 'her time is up: the server ends the turn', 40000); ok((await help('wer', t.id)).who.some(w => w[0] === 'clock' && w[1] === 0), 'by the clock'); ok(await S(A, (b, s) => !s.room.stopped), 'her page goes on');
    for (let i = 0; i < 20 && await S(A, (b, s) => s.cur !== 0); i++) { if (await mine(B)) await auto(B); await sleep(700); } await until(() => S(A, (b, s) => s.cur === 0), 'round to Ada again', 90000); await until(() => S(B, (b, s) => !!s.players[0].idle), 'a second time: the computer plays for her', 90000); await shot(A, 'abgeloest');
    await A.mouse.click(450, 300); await S(A, (b, s) => b.G.awake(s)); await until(() => S(B, (b, s) => !s.players[0].idle), 'she does something: she is back', 20000);
    for (let i = 0; i < 40 && !await mine(A); i++) { if (await mine(B)) await auto(B); await sleep(700); } await auto(A, 'attack'); const f = await fights(A, 2); ok(await S(A, (b, s) => !s.error), `and plays on: ${f.done} attacks`); await auto(A);
  }
  if (ONLY.includes('post')) {
    part = 'field post'; const t = await table('turn'); await open(A, t.id, t.codes[0]); await until(() => mine(A), 'Ada alone at her screen'); await auto(A, 'attack'); await fights(A, 2); await auto(A); await A.goto('about:blank');
    await open(B, t.id, t.codes[1]); await until(() => mine(B), 'Bea opens hers later'); const no = await S(B, (b, s) => s.turnNo); await auto(B); await until(() => S(B, (b, s) => s.cur === 0), 'the computer has moved, Ada is awaited', 60000); await sleep(16000); ok(await S(B, (b, s, no) => s.cur === 0 && s.turnNo >= no, no), 'nobody plays for her, however long'); await B.goto('about:blank');
    await open(A, t.id); await until(() => mine(A), 'Ada comes back'); ok(await S(A, (b, s) => s.hand.every(c => c.card < 255) && !s.error), 'with her hand'); await auto(A); ok((await help('wer', t.id)).who.every(w => !w[0].startsWith('deputy') && w[0] !== 'clock'), 'no deputy, no clock');
  }
  if (ONLY.includes('solo')) {
    part = 'alone'; await A.goto(BASE + '/play?map=welt'); await ready(A); await sleep(800); await A.evaluate(() => { window.__same = 1; });
    let id = await S(A, (b, s) => s.room.id);
    for (let round = 0; round < 3; round++) {
      await until(() => mine(A), `game ${round + 1}: my turn`, 90000); await auto(A, 'attack'); await calm(A); await victory(A, id); const was = id; await A.locator('#again').click();
      id = await until(() => S(A, (b, s, was) => (s.led && s.room.id !== was && s.winner === null ? s.room.id : ''), was), 'play again: the next game stands', 40000);
      ok(await A.evaluate(() => window.__same === 1) && new URL(A.url()).pathname === '/' + id, 'without loading the page anew, the address goes along'); ok(await A.locator('#over').isHidden(), 'the board is free');
      await until(() => mine(A), 'my turn in it', 60000); const own = await S(A, (b, s) => b.G.owned(s, s.me)[0].id), l = await S(A, (b, s) => s.left); await tap(A, own); await until(() => S(A, (b, s, l) => s.left < l, l), 'a click counts'); await calm(A);
    }
    await auto(A, 'attack'); const f = await many(A); ok(f.done > 0, `and its dice fall: ${f.done}`);
  }
  if (ONLY.includes('race')) {
    part = 'race'; await A.goto(BASE + '/play?map=welt'); await ready(A); await sleep(800); let id = await S(A, (b, s) => s.room.id);
    const strong = async () => { await until(() => mine(A), 'my turn', 120000); await calm(A); await help('stark', id, '&seat=' + await S(A, (b, s) => s.me)); if (await S(A, (b, s) => s.mustTrade)) await S(A, (b, s) => b.G.trade(s)); await S(A, async (b, s) => { await b.G.place(s, b.G.owned(s, s.me).find(t => t.adj.some(o => s.terr[o].owner !== s.me)).id, Infinity); b.refresh(); }); await calm(A); ok(await S(A, (b, s) => s.phase === 'attack' && Math.max(...b.G.owned(s, s.me).map(t => t.armies)) >= 30), 'strong, and ready to attack'); };
    const pairs = n => S(A, (b, s, n) => { const used = new Set(), out = [], at = s.terr.map(t => b.project(t.id)), open = t => { const q = at[t]; return document.elementFromPoint(q.x, q.y)?.tagName === 'CANVAS' && at.every((o, i) => i === t || Math.hypot(o.x - q.x, o.y - q.y) > 34); }; for (const t of s.terr) if (t.owner === s.me && t.armies > 9 && !used.has(t.id) && open(t.id)) { const o = t.adj.find(o => open(o) && b.G.canAttack(s, t.id, o) && !used.has(o) && s.terr[o].armies < 9); if (o !== undefined && out.length < n) { used.add(t.id).add(o); out.push([t.id, o]); } } return out; }, n);
    await A.evaluate(() => { window.__f = []; addEventListener('bollwerk:action', e => { const d = e.detail; if (d.t === 'attack' && d.p === window.bollwerk.state.me) { const k = d.from + '>' + d.to; if (window.__f.at(-1) !== k) window.__f.push(k); } }); });
    const fought = () => A.evaluate(() => window.__f.splice(0)), still = () => until(() => S(A, (b, s) => !b.battlePending && !s.led.ahead.length && !s.led.sending), 'it is quiet');
    await strong(); let list = await pairs(5); ok(list.length >= 2, list.length + ' attacks to make'); await fought();
    if (process.env.TRACE) { await S(A, (b, s) => { const L = s.led, load = L.load.bind(L), e = L.entries.bind(L); L.load = async (d, k) => { console.log('ACT load ' + d.n + ' ' + d.k); return load(d, k); }; L.entries = l => { for (const x of l) if (x.kind === 'cmd') console.log('ACT entry ' + [x.data.n, x.data.k, x.data.q % 100000, 'ahead', L.ahead.map(w => w.it.k + (w.batch ? w.batch % 100000 : '?')).join('+')].join(' ')); return e(l); }; });
      A.on('response', async r => { if (r.url().endsWith('/act')) { const d = await r.json().catch(() => ({})); console.log('     act', r.status(), r.request().postData().slice(-140), d.error || '', d.reason || '', JSON.stringify((d.entries || []).filter(e => e.kind === 'cmd').map(e => [e.data.n, e.data.k, e.data.q % 100000, e.data.f]))); } });
      await S(A, (b, s) => { const G = b.G, L = s.led, act = L.act.bind(L); L.act = async it => { const t = [L.steps.length, L.ahead.length, s.phase, !!s.pending], r = await act(it); console.log('ACT ' + JSON.stringify([it, t, r ? 'ok' : 'NULL', s.error?.text])); return r; }; }); }
    const t0 = Date.now(), trace = []; for (const [f, t] of list) for (const x of [f, t]) { await tap(A, x); if (process.env.TRACE) trace.push(await S(A, (b, s, x) => [x, 'sel', b.selected, 'n', s.led.n, 'ahead', s.led.ahead.length, 'pres', !!b.battlePending, Math.round(performance.now())], x)); } if (process.env.TRACE) console.log('     ' + trace.map(x => JSON.stringify(x)).join('\n     ')); const clicked = Date.now() - t0;
    await sleep(400); await until(() => A.evaluate(n => window.__f.length >= n, list.length), 'every one is fought', 30000).catch(async e => { console.log('     clicked', JSON.stringify(list), 'fought', JSON.stringify(await fought())); throw e; }); await still();
    const did = await fought(); ok(list.every(([f, t]) => did.includes(f + '>' + t)), `quick attacks, one after the other: ${list.length} clicked in ${clicked} ms, fought in ${Date.now() - t0} ms, none lost`); ok(await S(A, (b, s) => !s.error && !s.room.stopped), 'no word of an error'); await same(A, id);
    // Ctrl and Shift: everybody moves on at once, several in a row (AGAIN: so many turns of it)
    for (let again = Number(process.env.AGAIN || 1); again > 0 && await S(A, (b, s) => s.winner === null); again--) {
    await auto(A); await strong(); list = await pairs(4); await fought(); if (!list.length) continue; if (process.env.TRACE) console.log('     ---- ' + JSON.stringify(list)); await A.keyboard.down('Control'); await A.keyboard.down('Shift');
    for (const [f, t] of list) { await tap(A, f); await tap(A, t); } await until(() => A.evaluate(n => window.__f.length >= n, list.length), 'Ctrl and Shift held: every one is fought', 60000); await sleep(800); await still(); await A.keyboard.up('Shift'); await A.keyboard.up('Control');
    const went = await S(A, (b, s, l) => l.map(([f, t]) => [s.terr[t].owner === s.me, s.terr[f].armies, s.terr[t].armies]), list), won = await S(A, (b, s) => s.winner !== null); /* the conquest that wins the game: nobody moves on */ ok(went.some(w => w[0]) && went.every((w, i) => !w[0] || w[1] === 1 || won && i === went.length - 1), 'where the land fell all but one have moved on: ' + JSON.stringify(went)); ok(await S(A, (b, s) => !s.error), 'no word of an error'); await same(A, id);
    }
    // the space bar held: turn after turn by itself, until it is let go
    const r0 = await S(A, (b, s) => [s.turnNo, s.led.n]); await A.evaluate(() => document.activeElement?.blur?.()); const t1 = Date.now(); await A.keyboard.down(' ');
    await until(() => S(A, (b, s, t) => s.turnNo >= t + 16 || s.winner !== null, r0[0]), 'held: it goes on through four rounds', 180000); await A.keyboard.up(' '); const r1 = await S(A, (b, s) => [s.turnNo, s.led.n]); console.log(`     ${r1[0] - r0[0]} turns in ${((Date.now() - t1) / 1000).toFixed(1)} s`);
    ok(await S(A, (b, s) => !s.room.stopped && !s.error), 'no word of an error'); if (await S(A, (b, s) => s.winner === null)) { await until(() => mine(A), 'let go: my turn comes', 120000); await calm(A); const n = await S(A, (b, s) => s.led.n + '/' + s.phase); await sleep(4000); ok(await S(A, (b, s) => s.led.n + '/' + s.phase) === n, 'and nothing goes on by itself'); await same(A, id);
      // a second time, let go in the middle of the others' turns, and again at once
      for (let i = 0; i < 4; i++) { await A.keyboard.down(' '); await sleep(1300 + 400 * i); await A.keyboard.up(' '); await sleep(250); } await until(() => mine(A), 'pressed and let go four times: my turn', 120000); await calm(A); await same(A, id);
      for (let i = 0; i < 4 && await S(A, (b, s) => s.phase !== 'attack'); i++) { await auto(A, 'attack'); await sleep(300); await until(() => mine(A), 'my turn', 120000); } await calm(A); await victory(A, id); }
    await shot(A, 'siegkarte'); const was = id, map = await S(A, (b, s) => s.mapId); await until(() => A.locator('#next-map').isVisible(), 'the card offers the next map'); await A.locator('#next-map').click();
    await until(() => S(A, (b, s, w) => !!s?.led && s.room.id !== w[0] && s.mapId !== w[1], [was, map]), 'next map: its game stands, led by the server', 120000); id = await S(A, (b, s) => s.room.id); await until(() => mine(A), 'my turn in it', 120000); const own = await S(A, (b, s) => b.G.owned(s, s.me)[0].id), l = await S(A, (b, s) => s.left); await S(A, b => { b.story?.close?.(); }); await tap(A, own); await until(() => S(A, (b, s, l) => s.left < l, l), 'a click counts'); await calm(A);
  }
  if (ONLY.includes('two')) {                                     // one player, two windows of one browser (the same cookies)
    part = 'two windows'; await A.goto(BASE + '/play?map=welt'); await ready(A); const id = await S(A, (b, s) => s.room.id), Z = await A.c.newPage(); Z.setDefaultTimeout(90000); Z.name = 'Window 2'; Z.b = A.b; Z.c = A.c; Z.on('pageerror', e => errors.push('Window 2 ' + String(e.stack || e.message || JSON.stringify(e)).slice(0, 300)));
    await Z.goto(BASE + '/' + id); await ready(Z); ok(await S(Z, (b, s) => s.room.role === 'player' && s.me >= 0), 'both sit in the same seat'); await sleep(800);
    const look = p => S(p, (b, s) => JSON.stringify([s.terr.map(t => t.owner + ':' + t.armies).join(' '), s.turnNo, s.corePhase, s.left, s.myTurn])), drawn = p => S(p, (b, s) => document.getElementById('turn-phase').textContent);
    const same = async (t, ms = 3000) => { await until(async () => await look(A) === await look(Z), t + ': the same in both', ms); await until(async () => await drawn(A) === await drawn(Z), t + ': and so says the line above', ms); }, words = async () => (await Promise.all([A, Z].map(p => S(p, (b, s) => { const e = s.error; s.error = null; return e?.text || ''; })))).filter(Boolean);
    await until(() => mine(A), 'my turn'); await until(() => mine(Z), 'in both'); await same('the start', 10000); const own = n => S(A, (b, s, n) => b.G.owned(s, s.me)[n].id, n), got = (p, t) => S(p, (b, s, t) => s.terr[t].armies, t);
    let t = await own(0), n = await got(A, t); await tap(A, t); await until(async () => await got(Z, t) === n + 1, 'an army placed in the first stands in the second', 2000); await same('placed');
    t = await own(0); const t2 = await own(1), n1 = await got(A, t), n2 = await got(A, t2), left = await S(A, (b, s) => s.left); if (left > 1) { await Promise.all([tap(A, t), tap(Z, t2)]); await until(async () => await got(A, t) === n1 + 1 && await got(A, t2) === n2 + 1, 'placed in both at once: both count', 4000); await same('then'); }
    const on = async () => { await Promise.all([A, Z].map(p => p.evaluate(() => document.querySelector('#next').click()))); };
    if (await S(A, (b, s) => s.corePhase === 0)) { await on(); await until(() => S(A, (b, s) => s.corePhase === 1), 'both "on": the rest is placed', 6000); await same('then', 6000); } ok(await S(A, (b, s) => s.corePhase === 1), 'the attack, no further'); await words();
    await help('stark', id, '&seat=' + await S(A, (b, s) => s.me) + '&n=14'); let c = await S(A, (b, s) => { for (const t of s.terr) if (t.owner === s.me && t.armies > 1) for (const o of t.adj) if (b.G.canAttack(s, t.id, o)) return [t.id, o]; }); await S(A, async (b, s, c) => { await b.G.attack(s, ...c, { mode: 'once' }); b.refresh(); }, c); await same('a fight', 6000);
    for (let k = 0; k < 4; k++) { c = await S(A, (b, s) => { let best = null; for (const t of s.terr) if (t.owner === s.me && t.armies > 8) for (const o of t.adj) if (b.G.canAttack(s, t.id, o) && (!best || s.terr[o].armies < best[2])) best = [t.id, o, s.terr[o].armies]; return best; }); if (!c) break; const p = k % 2 ? Z : A, q = k % 2 ? A : Z;
      const r = await S(p, async (b, s, c) => { const r = await b.G.attack(s, c[0], c[1], { mode: 'all', move: 'min' }); const m = r?.conquered ? await b.G.moveIn(s, r.last.max) : 0; b.refresh(); return [r?.conquered, r?.last.max, m, s.terr[c[0]].armies]; }, c); ok(!r[0] || r[1] === r[2] && r[3] === 1, 'taken in one window, all moved on: ' + JSON.stringify(r)); await until(async () => await look(q) === await look(p), 'the other has it', 3000); }
    c = await S(A, (b, s) => { for (const t of s.terr) if (t.owner === s.me && t.armies > 1) for (const o of t.adj) if (b.G.canAttack(s, t.id, o)) return [t.id, o]; }); if (c) { const at = await S(A, (b, s) => s.led.n), r = await Promise.all([A, Z].map(p => S(p, async (b, s, c) => !!await b.G.attack(s, ...c, { mode: 'all' }), c))); await same('the same attack in both at once', 6000); const w = await words(), k = await S(A, (b, s) => s.led.n); ok(k - at === r.filter(Boolean).length && r.filter(Boolean).length + w.length >= 2, `${r.filter(Boolean).length} fought, ${k - at} steps, told: ${w}`); }
    const turn = await S(A, (b, s) => s.turnNo); await on(); await until(() => S(A, (b, s) => s.corePhase === 2), 'both "on": the last phase', 6000); await sleep(1500); await same('then', 6000); ok(await S(A, (b, s, t) => s.corePhase === 2 && s.turnNo === t, turn), 'one phase on, not two'); await words(); await on(); await until(() => S(A, (b, s, t) => s.turnNo > t, turn), 'both "on": the turn is over'); await until(async () => await mine(A) && await mine(Z), 'round to my turn in both windows', 120000); await same('the next turn', 10000); await words();
    const r = await S(A, (b, s) => s.turnNo); await auto(Z, 'attack'); await auto(Z); await until(() => S(A, (b, s, r) => s.turnNo > r, r), 'a whole turn played in the second goes on in the first', 60000); await until(async () => await mine(A) && await mine(Z), 'and round again', 120000); await same('the next turn', 10000);
    await A.reload(); await ready(A, 'reloaded'); await same('after a reload', 10000); await shot(Z, 'zwei-fenster'); await Z.close();
  }
  await A.b.close(); if (B && B.b !== A.b) await B.b.close();
  const l = lat.sort((a, b) => a - b), q = f => l[Math.min(l.length - 1, Math.floor(l.length * f))]?.toFixed(0);
  console.log(`click to the result on the board, ${RTT} ms there and back: ${l.length} attacks, median ${q(.5)} ms, 90 % ${q(.9)} ms, longest ${q(1)} ms`);
  console.log(`led_view: ${checks} checks passed, page errors: ${errors.length}`); errors.slice(0, 5).forEach(e => console.log(e)); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.log(String(e.stack || e).slice(0, 900)); errors.slice(0, 5).forEach(x => console.log(x)); process.exit(1); });

/** the board of the page is the server's, land by land */
async function same(p, id) {
  const r = await (await fetch(`${BASE}/api/rooms/${id}/log?kinds=cmd&after=-1`)).json(), b = Buffer.from(r.entries.at(-1).data.core, 'base64'), n = b[20];
  const there = Array.from({ length: n }, (_, i) => [b[52 + i], b.readUInt32LE(52 + n + 4 * i)]), here = await S(p, (b, s) => s.terr.map(t => [t.owner, t.armies])); ok(JSON.stringify(there) === JSON.stringify(here), 'the board is the server\'s, land by land');
}

/** the room is brought to its last fight (the helper), the mouse does the rest */
async function victory(p, id) {
  await until(() => S(p, (b, s) => !b.battlePending), 'nothing is being shown', 30000);
  const q = await S(p, (b, s) => { for (const t of s.terr) if (t.owner === s.me && t.armies > 1) for (const o of t.adj) if (s.terr[o].owner !== s.me) return { from: t.id, to: o }; });
  await help('sieg', id, '&land=' + q.to + '&seat=' + await S(p, (b, s) => s.me)); await tap(p, q.from); await sleep(100); await tap(p, q.to); await sleep(1500);
  for (let i = 0; i < 4 && await S(p, (b, s) => s.winner === null); i++) { await S(p, async (b, s, q) => { const f = s.terr[q.to].adj.find(o => s.terr[o].owner === s.me && s.terr[o].armies > 1); if (s.terr[q.to].owner !== s.me) await b.G.attack(s, f, q.to, { mode: 'all' }); b.refresh(); }, q); await sleep(800); }
  await until(() => S(p, (b, s) => s.winner === s.me), 'the last land falls: won', 20000); await until(() => p.locator('#over').isVisible(), 'and the screen says so', 30000);
}
