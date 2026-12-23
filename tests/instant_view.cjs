// instant_view.cjs -- two people at one table: one attacks and moves on again and again; how long until the other one's screen has the lands and numbers
//   BASE=<a test server with BOLLWERK_LED=on> node tests/instant_view.cjs
const { chromium } = require(process.env.PLAYWRIGHT || '/tmp/node_modules/playwright-core'), BASE = process.env.BASE;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const open = async () => { const p = await (await b.newContext({ viewport: { width: 700, height: 500 } })).newPage(); p.setDefaultTimeout(120000); p.on('pageerror', e => console.log('PAGE ERROR', e.stack || e.message));
    p.on('console', m => m.type() === 'error' && !/404|Failed to load/.test(m.text()) && console.log('console', m.text().slice(0, 300)));
    await p.addInitScript(() => { for (const c of [WebGL2RenderingContext, WebGLRenderingContext]) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (c.prototype[f]) c.prototype[f] = () => {}; });
    await p.goto(BASE + '/api/pulse'); return p; };
  const A = await open(), B = await open();
  const rules = await A.evaluate(async () => (await (await fetch('/core/status.json')).json()).rules);
  const made = await A.evaluate(rules => fetch('/api/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: JSON.stringify({ kind: 'live', map: 'welt', mode: 'random', growth: 3, cards: 1, name: 'Ada', seats: [{ kind: 'human', person: 'Ada' }, { kind: 'human', person: 'Bea' }, { kind: 'nova' }] }) }).then(r => r.json()), rules);
  if (!made.room) return console.log(JSON.stringify(made)), b.close();
  for (const [i, p] of [A, B].entries()) { await p.goto(BASE + '/' + made.room.id + '#p=' + made.codes[i].code); await p.waitForFunction(() => window.bollwerk?.state?.room?.online && window.bollwerk.camera);
    await p.evaluate(() => { const seen = window.seen = [], clock = () => performance.timeOrigin + performance.now(); let was = '';
      new MutationObserver(() => { const s = window.bollwerk.state, k = s.terr.map(t => t.owner + ':' + t.armies).join(); if (k !== was) { was = k; seen.push([clock(), k]); } }).observe(document.getElementById('players'), { childList: true }); }); }
  console.log('led', await A.evaluate(() => !!window.bollwerk.state.led));
  const lat = [];
  for (let turn = 0; turn < 4; turn++) {
    await Promise.race([A, B].map(p => p.waitForFunction(() => window.bollwerk.state.myTurn && !window.bollwerk.battlePending, null, { polling: 100 }).catch(() => {})));
    const mine = await A.evaluate(() => window.bollwerk.state.myTurn), P = mine ? A : B, O = mine ? B : A;
    const did = await P.evaluate(async () => { const { G, state: s } = window.bollwerk, clock = () => performance.timeOrigin + performance.now(), out = [], key = () => s.terr.map(t => t.owner + ':' + t.armies).join();
      if (s.mayTrade && G.bestSet(s)) await G.trade(s);
      const edge = G.owned(s, s.me).filter(t => t.adj.some(o => s.terr[o].owner !== s.me)).sort((a, b) => b.armies - a.armies)[0]; await G.place(s, edge.id, Infinity); out.push([clock(), key(), 'place']);
      let at = edge.id; for (let i = 0; i < 9; i++) { const to = s.terr[at].adj.find(o => G.canAttack(s, at, o)); if (to === undefined || s.terr[at].armies < 3) break;
        const r = await G.attack(s, at, to, { mode: 'all', move: 'min' }); if (!r) break; if (r.conquered && r.last.max > r.last.min) await G.moveIn(s, r.last.max); out.push([clock(), key(), 'attack']); if (!r.conquered) break; at = to; }
      if (s.phase === 'attack') await G.endAttack(s); if (s.phase === 'fortify') await G.endTurn(s); out.push([clock(), key(), 'end']); window.bollwerk.refresh(); return out; });
    await O.waitForTimeout(4000); const seen = await O.evaluate(() => window.seen);
    for (const [t, k, what] of did) { const at = seen.find(x => x[1] === k); lat.push(at ? at[0] - t : null); console.log(turn, what, at ? Math.round(at[0] - t) + ' ms' : 'told with the next one'); }
  }
  const L = lat.filter(x => x !== null).sort((a, b) => a - b); console.log('median', Math.round(L[L.length >> 1]), 'at most', Math.round(L.at(-1)), 'of', lat.length);
  await b.close();
})().catch(e => { console.error('FAILED', e.message.slice(0, 600)); process.exit(1); });
