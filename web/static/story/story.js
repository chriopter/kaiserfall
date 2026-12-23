// The story of the map that is played: its film when a game begins and whenever somebody asks (its last picture: who
// stands where at the beginning), a "Wusstest du?" line between the rounds, and how it really ended. Nothing blocks play.
//
//   the game names its map ──▶ story/index.js: every map has a film; that of a fictional war says so in its first words
//        │ a new game, its first round, a player's seat ─▶ film(auto): film.js, small in the corner
//        │ the film sign on the minimap                 ─▶ film()
//        └ story.json
//             ├─ 'turn' ─▶ one "Wusstest du?" line per round as a notice of the game; setFacts(false) switches them off
//             └─ 'over' ─▶ the closing text in the end panel (a page without one: a card in the corner)
//
//   When does the film open by itself?  action 'newgame' and: not a recording (state.tape), a seat of one's own
//   (state.me >= 0), the first round, and this room not yet seen in this browser. Nobody has to wait for it. A reload, a later visit, a spectator,
//   a recording: never. The game goes on behind it; waiting() tells the film whose turn it is.
//
// === helpers === preferences === loading === film === facts === closing === start ===
import { $t } from '../lang/t.js';
import { told } from '../lang/story.js';
import { gameMap, kindred } from '../maps/index.js?v=10';
import { normalise } from './logic.js?v=14';
import { since } from '../site/clock.js?v=1';
import { STORIES as VERSION } from './index.js?v=14';
import { openFilm, loadFilm, hasFilm, filmCovers, filmOpen } from './film.js?v=42';

// === helpers ===
const doc = typeof document !== 'undefined' ? document : null;
const $ = (id) => doc.getElementById(id);

/** an element: el('button', {class: 'x', onclick: f, text: '…'}, child, …) */
function el(tag, props = {}, ...kids) {
  const n = doc.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'text') n.textContent = v;
    else if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'hidden') n.hidden = true;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid) n.appendChild(typeof kid === 'string' ? doc.createTextNode(kid) : kid);
  return n;
}
const clear = (n) => { while (n.firstChild) n.removeChild(n.firstChild); };

// === preferences ===  (localStorage 'bollwerk.story': {rooms, facts}; a browser without it: defaults)
const PREFS_KEY = 'bollwerk.story';
const prefs = { rooms: [], facts: true };
try { const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'); if (Array.isArray(p.rooms)) prefs.rooms = p.rooms; prefs.facts = p.facts !== false; } catch { /* private mode, no storage */ }
function save() { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* not kept, that is all */ } }

// === loading ===
const state = { id: null, story: null, fact: -1, turn: null, log: [], shown: new WeakSet() };
/** the running game's state (view.js puts it into window.bollwerk) */
const game = () => (typeof window !== 'undefined' && window.bollwerk && window.bollwerk.state) || null;
const note = (what) => { state.log.push(what); if (state.log.length > 200) state.log.shift(); };   // the control flow, for checks

/** briefing, facts and closing of a map; null when it has none */
async function loadStory(id) {
  if (!hasFilm(id)) return null;
  try {
    const r = await fetch(new URL('./' + kindred(id) + '/story.json?v=' + VERSION[kindred(id)], import.meta.url).href);
    return r.ok ? normalise(await told(kindred(id), await r.json())) : null;
  } catch { return null; }
}

// === film ===
/** what waits behind the film, in a few words; '' when nothing does (nobody else plays, or it is another's turn); `alone`: the computer waits too */
function waiting(alone = false) {
  const g = game();
  if (!g || g.tape || g.winner !== null || !g.myTurn) return '';
  const others = (g.players || []).some(p => p.kind === 'human' && !p.human && p.alive !== false);
  return others || alone ? $t`Du bist am Zug` : '';
}
/** for the film's last picture: with the historical line-up whose side one leads (the sides are the seats, in order);
 *  with dealt lands there is no such picture of history, but who plays and in which colour */
function seats() {
  const g = game(), me = g && typeof g.me === 'number' ? g.me : -1;
  return g?.mode === 'scenario' ? { you: me } : { players: (g?.players || []).map((p, i) => ({ short: p.name, color: p.color, you: i === me })) };
}
const OPENS = 12;
/** the film of the played map over the running game; closing it leads back to exactly where one was */
function film(auto = false) {
  const id = state.id || game()?.mapId;
  if (!hasFilm(id)) return false;
  if (auto && filmOpen()) return true;
  note('film ' + id + (auto ? ' auto' : ''));
  // with others at the table: OPENS seconds after the game began, whoever comes a minute later sees it from its start by himself
  const g = game(), t = auto ? since(g) : null, all = t !== null && t < OPENS + 60 ? () => { const s = since(g); return s === null ? null : s - OPENS; } : null;
  api.opener(id, { auto, since: all, small: true, seats, turn: waiting, board: () => window.bollwerk?.filmWay, closed: () => note('film closed') });
  return true;
}
/** a round begins: everybody sees the film once, each for himself, small beside the running game. The action may come before the page has the new game. */
async function premiere(d) {
  await new Promise(r => setTimeout(r, 0));
  for (let i = 0; i < 100 && (!game() || state.shown.has(game())); i++) { if (!d && game()) return false; await new Promise(r => setTimeout(r, 200)); }
  const g = game();
  if (!g || g.tape || state.shown.has(g) || (typeof g.me === 'number' && g.me < 0) || g.winner !== null) return false;
  state.shown.add(g);
  const room = g.room && !g.room.local && g.room.id ? String(g.room.id) : '';
  const begun = (g.turnNo || 1) > Math.max(1, (g.players || []).length) || (!room && d?.resumed);
  const seen = room && prefs.rooms.includes(room);
  if (room && !seen) { prefs.rooms = [...prefs.rooms, room].slice(-40); save(); }
  const again = state.told === state.id; state.told = state.id;      // "Erneut spielen" on the same page: he knows the film
  if (begun || seen || again) return false;
  for (let i = 0; i < 150 && doc.getElementById('board') && !window.bollwerk?.camera; i++) await new Promise(r => setTimeout(r, 200));      // the board is built first
  return film(true);
}

// === facts ===
/** the next "Wusstest du?" line as one of the game's notices (window.bollwerk.toast, kind 'fact'): one per round at
 *  most, none while the film is open or when switched off */
function showFact() {
  const s = state.story, toast = window.bollwerk && window.bollwerk.toast;
  if (!s || !s.facts.length || !prefs.facts || filmOpen() || typeof toast !== 'function') return false;
  state.fact = (state.fact + 1) % s.facts.length;
  toast({ icon: '?', text: $t`Wusstest du? ${s.facts[state.fact]}`, color: '#e3c067', ttl: Math.min(9000, 2500 + 40 * s.facts[state.fact].length), kind: 'fact' });      // as long as it takes to read
  note('fact ' + state.fact);
  return true;
}

/** a new round began: `label` is whatever names it (the same label twice is one round) */
function turn(label) {
  if (label !== undefined && label === state.turn) return;
  const first = state.turn === null;
  state.turn = label === undefined ? (state.turn || 0) + 1 : label;
  if (!first || label === undefined) showFact();
}

// === closing ===
/** the game is over: the closing text goes into the end panel (above its button), once per game */
function over() {
  const s = state.story;
  if (!s || !s.closing.length) return false;
  const panel = $('over');
  const host = panel && (panel.querySelector ? panel.querySelector('.stone') : null) || panel;
  let box = $('story-closing');
  if (!box) {
    box = el('div', { id: 'story-closing' });
    const again = $('again');
    if (host && again && again.parentNode === host) host.insertBefore(box, again);
    else if (host) host.appendChild(box);
    else { box.className = 'stone card'; doc.body.appendChild(box); }          // a page without an end panel (a replay): a card in the corner
  }
  clear(box);
  if (!host) box.appendChild(el('button', { type: 'button', class: 'x', title: $t`Schließen`, 'aria-label': $t`Schließen`, text: '×', onclick: () => box.remove() }));
  box.appendChild(el('h3', { text: $t`Wie es wirklich ausging` }));
  s.closing.forEach(x => box.appendChild(el('p', { text: x })));
  box.appendChild(el('button', { type: 'button', text: $t`Film ansehen`, onclick: () => film() }));
  note('closing shown');
  return true;
}

// === start ===
/** the story of map `id` becomes the current one (the map the game names) */
let loading = Promise.resolve();
function useMap(id) {
  loading = loading.then(async () => {
    if (!id || id === state.id) return;
    Object.assign(state, { id, story: null, fact: -1, turn: null }); doc.body.classList.toggle('no-film', !hasFilm(id));      // then there is no tab and no button for it
    const story = await loadStory(id);
    if (state.id !== id) return;
    state.story = story;
    note((story ? 'ready ' : 'no story: ') + id);
  });
  return loading;
}

/** the game's actions (game.js: window event 'bollwerk:action'): a new game names the map, a turn is a moment for a
 *  "Wusstest du?" line, the end shows the closing text */
function onAction(d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'newgame') {
    state.turn = null;
    const box = $('story-closing'); if (box) box.remove();
    const id = d.map || state.id;
    if (hasFilm(id)) loadFilm(id).catch(() => {});                 // on its way while the board is built
    useMap(id).then(() => premiere(d));
  } else if (d.t === 'turn') {                                        // one line per round: at the player's own turn (a spectator: every turn of seat 0)
    const g = game(), me = g && typeof g.me === 'number' && g.me >= 0 ? g.me : 0;
    if (d.p === undefined || d.p === me) turn(d.turnNo);
  }
  else if (d.t === 'over') over();
}

async function start() {
  if (new URLSearchParams(location.search).get('sim') === '1') return;      // the board alone (view.js, SIM)
  window.addEventListener('bollwerk:action', (e) => {
    const pending = window.bollwerk?.battlePending, current = game();
    if (pending && ['over','turn'].includes(e.detail?.t)) pending.then(() => {
      if (current === game()) onAction(e.detail);
    });
    else onAction(e.detail);
  });
  // a game that began before this module was ready has its map in its state
  const id = await gameMap();
  if (!id) { note('the game names no map'); return null; }
  await useMap(state.id || id);
  premiere(null);
  return state.story;
}

/** the "Wusstest du?" lines on or off, at once (the settings' switch) */
function setFacts(on) { prefs.facts = !!on; save(); note('facts ' + (prefs.facts ? 'on' : 'off')); return prefs.facts; }

/** window.bollwerk.story, for the page:
 *    film()            the film over the game           watching()  is it open (the board need not be drawn)
 *    available()       has the played map notes of its own ("Wusstest du?", the closing text)
 *    setFacts(on)      "Wusstest du?" on / off, at once            facts()      is it on
 *  and for the checks: action(detail) (as a 'bollwerk:action' event), waiting(), opener, state, prefs, ready */
const api = { film: () => film(), watching: filmCovers, setFacts, facts: () => !!prefs.facts, available: () => !!state.story, action: onAction, waiting, opener: openFilm, state, prefs, ready: null };
/** view.js builds window.bollwerk anew when it starts: the entry is put back whenever it is missing */
function publish() { window.bollwerk = window.bollwerk || {}; if (window.bollwerk.story !== api) window.bollwerk.story = api; }
if (doc) {
  publish();
  window.addEventListener('bollwerk:action', publish);
  api.ready = start().catch((e) => { note('story failed: ' + (e && e.message)); return null; }).then((v) => { publish(); return v; });
  let tries = 0; const again = setInterval(() => { publish(); if (++tries > 40) clearInterval(again); }, 500);
}
export default api;
