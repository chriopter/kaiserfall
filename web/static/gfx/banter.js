// banter.js -- the computer players talk along when one plays alone against them: a hundred lines each (bots/banter/<id>.json),
// chosen by what has just happened. Only here in the page: nothing of it is sent, stored or part of the game.
//
//   bollwerk:action (the game's own news) ─▶ the strongest thing of a turn ─▶ now and then one line ─▶ say({seat, name, text, bot})
//   the player writes ─▶ one of them answers
import { bot } from '../site/bots.js?v=6';
import { lang } from '../lang/t.js';

const TONGUE = { de: 0, en: 1, ja: 2 }[lang] ?? 1;
/** how often a thing is worth a line, the weightiest last */
const ODDS = { turn: .3, attack: .3, repelled: .4, lost: .5, conquer: .5, cards: .6, continent: .9, kill: 1, out: 1, start: 1, reply: 1 }, ORDER = Object.keys(ODDS);

/** G: the game layer; get() -> its state, or null when nobody should talk; say(line) */
export function banter(G, get, say) {
  const books = new Map(), bags = new Map(), held = new Map(); let best = null, timer = 0, quiet = 0, game = null;
  const book = id => { if (!books.has(id)) books.set(id, fetch(new URL(`../bots/banter/${id}.json?v=1`, import.meta.url)).then(r => r.ok ? r.json() : null).catch(() => null)); return books.get(id); };
  const who = p => p?.bot && p.kind !== 'human' ? bot(p.bot) : null, name = p => p && p.kind !== 'neutral' ? p.person || p.name : '';
  async function speak(seat, kind, words = {}, wait = 600) {
    const s = get(), b = who(s?.players[seat]); if (!b) return;
    const lines = ((await book(b.id))?.[kind] || []).filter(l => words.name || !l[0].includes('{name}')); if (!lines.length) return;      // nobody is called by name who is nobody (the independent lands)
    const key = b.id + kind + !words.name; let bag = bags.get(key); if (!bag?.length) { bag = lines.map((_, i) => i).sort(() => Math.random() - .5); bags.set(key, bag); }      // none twice before all were said
    const text = lines[bag.pop()][TONGUE].replace(/\{(\w+)\}/g, (_, k) => words[k] ?? '');
    setTimeout(() => { if (get() !== s) return; quiet = Date.now() + 5000; say({ seat, name: b.name, text, t: Math.floor(Date.now() / 1000), bot: true }); }, wait);
  }
  const offer = (seat, kind, words) => { if (!best || ORDER.indexOf(kind) >= ORDER.indexOf(best.kind)) best = { seat, kind, words }; clearTimeout(timer); timer = setTimeout(settle, 500); };
  function settle() {
    const s = get(), b = best; best = null; if (!s) return;
    // a continent that has come into one hand since the last time
    G.CONTINENTS.forEach((k, ci) => { const p = s.players.find(p => p.alive && G.ownsContinent(s, p.id, ci)), was = held.get(ci); held.set(ci, p?.id); if (p && was !== p.id && who(p) && s.turnNo > s.players.length) b2 = { seat: p.id, kind: 'continent', words: { land: k.name } }; });
    const pick = b2 && (!b || ORDER.indexOf(b.kind) < ORDER.indexOf('continent')) ? b2 : b; b2 = null;
    if (pick && (Date.now() > quiet || pick.kind === 'kill' || pick.kind === 'out') && Math.random() < ODDS[pick.kind]) speak(pick.seat, pick.kind, pick.words, 400 + Math.random() * 1800);
  }
  let b2 = null;
  addEventListener('bollwerk:action', ({ detail: d }) => {
    const s = get(); if (!s || !d) return;
    if (s !== game) { game = s; held.clear(); best = null; const all = s.players.filter(who); if (all.length && s.turnNo <= s.players.length) speak(all[Math.floor(Math.random() * all.length)].id, 'start', {}, 2500); }
    const land = s.terr[d.to]?.name;
    if (d.t === 'turn') offer(d.p, 'turn', {});
    else if (d.t === 'trade') offer(d.p, 'cards', {});
    else if (d.t === 'eliminated') { offer(d.p, 'out', {}); if (who(s.players[d.by])) setTimeout(() => speak(d.by, 'kill', { name: name(s.players[d.p]) }, 2600), 0); }
    else if (d.t === 'attack') {
      const words = { land, name: name(s.players[d.foe]) };
      if (who(s.players[d.p])) offer(d.p, d.conquered ? 'conquer' : d.lossA > d.lossD ? 'repelled' : 'attack', words);
      if (d.conquered && who(s.players[d.foe])) offer(d.foe, 'lost', { land, name: name(s.players[d.p]) });
    }
  });
  /** the player has written something: one of them answers */
  return { answer() { const all = get()?.players.filter(p => p.alive && who(p)) || []; if (all.length) speak(all[Math.floor(Math.random() * all.length)].id, 'reply', {}, 1200 + Math.random() * 1800); } };
}
