// latency_view.cjs -- tests/latency.mjs goes as far as the other player's reader; this one as far as his screen: two real pages
// (Chromium, Playwright) in one room with two people and a computer player, armies placed one at a time.
//
//   BASE=<a test server> [RTT=60] [ROUNDS=4] [SEED=44] node tests/latency_view.cjs
//
//   click ─▶ told     the other page has the entry (its transport's onEntries)
//   told ─▶ played    its rules core has run it (the 'place' action)
//   played ─▶ drawn   refresh() has put it on the board (the list of players is drawn anew in the same step), and the next frame is there
const { chromium } = require(process.env.PLAYWRIGHT || '/tmp/node_modules/playwright-core');
const BASE = process.env.BASE || 'http://localhost:8788', RTT = Number(process.env.RTT ?? 60), ROUNDS = Number(process.env.ROUNDS || 4);
const q = (list, f) => { const s = list.slice().sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : NaN; };
const show = list => `${q(list, 0.5).toFixed(0).padStart(5)} /${q(list, 0.95).toFixed(0).padStart(5)}`;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const open = async () => {
    const page = await (await browser.newContext({ viewport: { width: 420, height: 320 } })).newPage();
    page.setDefaultTimeout(90000);
    page.on('pageerror', e => console.log('page error', e.message));
    // without a graphics card the pictures would take all the time: nothing is painted (GL=1: it is), all the rest is the page's own
    if (!process.env.GL) await page.addInitScript(() => { for (const c of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) if (c?.prototype[f]) c.prototype[f] = () => {}; });
    // the way to the server: half of RTT before a request, half after it
    await page.addInitScript(rtt => { const real = window.fetch, wait = () => new Promise(r => setTimeout(r, rtt / 2)); window.fetch = async (...a) => { await wait(); const r = await real(...a); await wait(); return r; }; }, RTT);
    await page.goto(BASE + '/api/pulse');
    return { page };
  };
  const A = await open(), B = await open(), pages = [A, B];
  const rules = await A.page.evaluate(async () => (await (await fetch('/core/status.json')).json()).rules || 'core-1');
  const made = await A.page.evaluate(([rules, seed]) => fetch('/api/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: JSON.stringify({ kind: 'live', map: 'welt', mode: 'random', rules, seed, name: 'Zwei',
    growth: 3, cards: 3, relief: 1, edition: 3, start: 'normal', seats: [{ kind: 'human', person: 'Ada' }, { kind: 'human', person: 'Bea' }, { kind: 'builtin', name: 'Dorn' }] }) }).then(r => r.json()), [rules, Number(process.env.SEED || 44)]);
  for (const [i, p] of pages.entries()) {
    await p.page.goto(BASE + '/' + made.room.id + '#p=' + made.codes[i].code);
    await p.page.waitForFunction(() => window.bollwerk?.state?.room?.online && window.bollwerk.camera);
    await p.page.evaluate(() => {
      const w = window.lat = { told: new Map(), played: [], drawn: [], frames: 0 }, clock = () => performance.timeOrigin + performance.now(), s = window.bollwerk.state;
      s.room.T.onEntries(es => { for (const e of es) if (e.kind === 'cmd') w.told.set(e.data.n ?? e.data.h, clock()); });
      window.addEventListener('bollwerk:action', e => { if (e.detail.t === 'place' && e.detail.p !== s.me && s.players[e.detail.p].kind === 'human') w.played.push(clock()); });
      new MutationObserver(() => { const n = w.played.length; requestAnimationFrame(() => { while (w.drawn.length < n) w.drawn.push(clock()); }); }).observe(document.getElementById('players'), { childList: true });
      const tick = () => { w.frames++; requestAnimationFrame(tick); }; tick();
      w.t0 = clock();
    });
  }
  await A.page.waitForTimeout(6000);
  const marks = [[], []];                                        // by the page that places: {n, click, first}
  for (let round = 0; round < ROUNDS * 2; round++) {
    const i = round % 2, p = pages[i].page;
    await p.waitForFunction(() => { const s = window.bollwerk.state; return s.myTurn && s.phase === 'reinforce' && !window.bollwerk.battlePending; });
    marks[i].push(...await p.evaluate(async () => {
      const { G, state: s } = window.bollwerk, out = [];
      while (s.mustTrade) await G.trade(s);
      while (s.left > 0) {
        const own = G.owned(s, s.me), t = own[out.length % Math.min(5, own.length)], n = s.led ? s.led.n + s.led.ahead.length + 1 : s.room.next, click = performance.timeOrigin + performance.now();
        if (!await G.place(s, t.id, 1)) break;
        out.push({ n, click, first: !out.length });
        await new Promise(r => setTimeout(r, 500));
      }
      await new Promise(r => setTimeout(r, 1500));
      await G.endTurn(s);
      window.bollwerk.refresh();
      return out;
    }));
  }
  await A.page.waitForTimeout(3000);
  const rows = [];
  for (const i of [0, 1]) {
    const w = await pages[1 - i].page.evaluate(() => { const w = window.lat; return { told: [...w.told], played: w.played, drawn: w.drawn, fps: w.frames / ((performance.timeOrigin + performance.now() - w.t0) / 1000), error: window.bollwerk.state.room.error }; });
    const told = new Map(w.told);
    if (w.error) console.log('room error:', w.error);
    console.log(`page ${1 - i}: ${w.fps.toFixed(0)} frames a second, ${marks[i].length} placed by the other, ${w.played.length} played, ${w.drawn.length} drawn`);
    marks[i].forEach((m, k) => rows.push({ first: m.first, v: [told.get(m.n) - m.click, w.played[k] - told.get(m.n), w.drawn[k] - w.played[k], w.drawn[k] - m.click] }));
  }
  console.log(`${RTT} ms there and back; median / 95 % in ms\n${''.padEnd(34)}click>told  | told>played | played>drawn| click>drawn`);
  for (const [title, f] of [['the first of a turn', r => r.first], ['the others', r => !r.first], ['all', () => true]]) { const l = rows.filter(f); console.log(`${title} (${l.length})`.padEnd(32) + [0, 1, 2, 3].map(k => show(l.map(r => r.v[k]))).join('  |')); }
  await browser.close();
})().catch(e => { console.log(String(e.stack || e).slice(0, 1200)); process.exit(1); });
