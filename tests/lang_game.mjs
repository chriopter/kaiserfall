// lang_game.mjs -- the language is only what a player reads: the rules, the room's log and the hashes know nothing of it
//
//   the same seeded game played by an English, a German and a Japanese page (a process each: a page has one language)
//        ─▶ the same room log, word for word, and the same state hash; the names on the screen differ
//   the German page's log joined by a Japanese and an English page ─▶ the same state, command by command
//   node tests/lang_game.mjs
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const STATIC = '../web/static/', tick = ms => new Promise(r => setTimeout(r, ms)), [, me, lang, map] = process.argv;
if (lang) {
  const given = readFileSync(0, 'utf8'), words = f => JSON.parse(readFileSync(new URL(STATIC + 'lang/' + f + '.json', import.meta.url), 'utf8'));
  await import(STATIC + 'lang/runtime.js');
  for (const f of ['ui', 'maps']) bollwerkLang.add(lang, words(f));
  const G = await import(STATIC + 'game-core.js?map=' + map), { Hub } = await import('./roomstub.mjs');
  const hub = new Hub(), show = s => ({ hash: s.hash, terr: s.terr.map(t => t.name), players: s.players.map(p => p.name), error: s.room.error, log: s.log.slice(-3), label: s.players.map(p => p.label) });
  G.useTransport(() => hub.client());
  let out;
  if (given) {                                         // another page's room: its log through this page's core
    const room = JSON.parse(given);
    hub.rooms.set(room.id, { ...room, snaps: [], clients: [], codes: room.config.seats.map(() => null) });
    out = { shown: show(await G.joinGame(room.id, null)) };
  } else {
    const s = await G.newGame({ seed: 77, ai: 3, name: 'Ada', start: 'normal' });
    for (let i = 0; i < 400 && !(s.room.id && !s.room.pending); i++) await tick(5);
    for (let turn = 0; turn < 40 && s.winner === null && s.players[s.me].alive; turn++) {
      if (!s.myTurn) { await G.aiTurn(s); continue; }
      while (s.mayTrade && G.bestSet(s)) await G.trade(s);
      const front = G.owned(s, s.me).filter(t => t.adj.some(o => s.terr[o].owner !== s.me)).sort((a, b) => b.armies - a.armies)[0];
      await G.place(s, front.id, Infinity);
      const d = front.adj.map(o => s.terr[o]).find(o => o.owner !== s.me);
      if (d && front.armies > d.armies + 1) await G.blitz(s, front.id, d.id);
      while (s.mustTrade) await G.trade(s);
      if (s.phase === 'reinforce' && s.left) await G.place(s, front.id, Infinity);
      await G.endAttack(s); await G.endTurn(s);
    }
    for (let i = 0; i < 400 && s.room.pending; i++) await tick(5);
    const r = hub.rooms.get(s.room.id);
    out = { shown: show(s), room: { id: r.id, config: r.config, log: r.log, state: r.state, turn: r.turn } };
  }
  process.stdout.write(JSON.stringify(out), () => process.exit(0));
} else {
  const run = (l, m, input = '') => JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url), l, m], { input, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'inherit'] }));
  for (const m of ['welt', 'mittelmeer']) {
    const [de, en, ja] = ['de', 'en', 'ja'].map(l => run(l, m)), log = x => x.room.log.map(e => [e.kind, e.seat, e.data]);
    assert(de.room.log.filter(e => e.kind === 'cmd').length > 20, 'a game was played');
    assert.deepEqual(log(en), log(de)); assert.deepEqual(log(ja), log(de)); assert.deepEqual(ja.room.config, de.room.config);
    assert.equal(en.shown.hash, de.shown.hash); assert.equal(ja.shown.hash, de.shown.hash);
    assert.notDeepEqual(en.shown.terr, de.shown.terr); assert(ja.shown.terr.every(n => /[぀-鿿]/.test(n)), 'every territory has its Japanese name');
    const raw = JSON.stringify(ja.room);
    assert(!/[぀-鿿]/.test(raw), 'nothing Japanese gets into the room');
    for (const l of ['en', 'ja']) { const j = run(l, m, JSON.stringify(de.room)); assert.equal(j.shown.hash, de.shown.hash); assert.equal(j.shown.error, ''); assert.deepEqual(j.shown.terr, (l === 'en' ? en : ja).shown.terr); }
    console.log(m, de.shown.hash, '|', de.shown.log.at(-1), '|', en.shown.log.at(-1), '|', ja.shown.log.at(-1), '|', en.shown.players.join(', '), '|', en.shown.label.join(', '));
  }
  console.log('lang game ok');
}
