// live.js -- Live: the open rooms in detail: who sits where, who is here, whose turn it is and since when
//
//   GET /api/rooms?state=active[&kind=&map=] (every 5 s) ─▶ the compact room tile per room (waiting, running, paused)
//        zuschauen     ─▶ /replay/?s=<id>   the player follows the room live (observer mode)
//        weiter spielen ─▶ the room's address (this browser's cookie holds the seat)
//        Platz nehmen  ─▶ an open human seat is claimed (room.js): its code is made, kept here, and opens the game
//   "Neues Spiel" ─▶ newroom.js
import { $t, $name } from '/lang/t.js';
import { el, clear, api, KINDS, gameUrl, empty, playerName, choice, mapFilter } from '/site/site.js?v=15';
import { RoomClient, myRooms } from '/site/room.js?v=15';
import { openNewRoom } from '/site/newroom.js?v=22';
import { sync, roomTile, update as refreshTile } from '/site/roomtile.js?v=16';
import { roomTitle } from '/lobby/parties.js?v=20';

/** `party`, `view`: the main page's: its tile renderer, and {tools, count(n)} of the tab this stands in. There it
 *  returns {show(on)}; nothing is asked of the server before show(true) or after show(false). */
export function renderLive(page, party, view) {
const inline = !!view, q = new URLSearchParams(location.search);
let map = inline ? '' : q.get('map') || '', kind = inline ? '' : q.get('kind') || '';
clear(page);
const make = el('button', 'primary', $t`Neues Spiel`); make.type = 'button'; make.onclick = () => openNewRoom();
const filters = el('span', 'row');
const counts = el('span', 'muted');
if (!inline) page.appendChild(el('div', 'head', null, [el('div', 'row', null, [el('h1', null, $t`Live`), counts]), filters, make]));
const grid = el('div', 'room-tiles'), extra = el('div', 'stack'); page.appendChild(grid); page.appendChild(extra);
if (!inline && q.get('new')) openNewRoom();
let filtersDone = false;

const made = new Map();
/** under a tile: the open seats of the room, to take */
function seatsToTake(r) {
  const box = el('div', 'row');
  for (const s of r.seats.filter(x => x.open)) {
    const b = el('button', null, $t`Platz nehmen`); b.type = 'button'; b.title = $name(s.name);
    b.onclick = async () => {
      b.disabled = true;
      try { const c = new RoomClient(); await c.join(r.id, { seat: s.seat, name: playerName() || undefined }); c.stop(); top.location.href = gameUrl(r.id); }
      catch (e) { b.textContent = e.status === 409 ? $t`schon vergeben` : $t`nicht möglich`; }
    };
    box.appendChild(b);
  }
  return box;
}
const more = el('button', null, $t`Mehr`); more.setAttribute('aria-label', $t`Mehr laufende Partien`);
let request = 0, limit = inline ? 3 : Infinity;
more.hidden = true;
grid.after(more);
if (inline) {
  const room = follow();
  more.onclick = () => { limit += 3; room.arrange(); };
  return { show: room.show };
}
async function update() {
  const token = ++request;
  try {
    const d = await api('/api/rooms?state=active&limit=60' + (map ? '&map=' + encodeURIComponent(map) : '') + (kind ? '&kind=' + encodeURIComponent(kind) : ''));
    if (token !== request) return;
    if (!filtersDone) {
      filtersDone = true;
      filters.append(choice($t`Art`, [['', $t`alle Arten`], ['live', KINDS.live], ['turn', KINDS.turn], ['bots', KINDS.bots]], kind, k => { kind = k; update(); }),
        mapFilter(d.maps, map, m => { map = m; update(); }));
    }
    const codes = Object.fromEntries(myRooms().map(m => [m.id, m]));
    const rooms = d.rooms.filter(r => r.state !== 'paused' || r.kind === 'turn' || codes[r.id] || d.now - r.updated < 86400);
    rooms.sort((a, b) => (codes[b.id] ? 1 : 0) - (codes[a.id] ? 1 : 0));
    counts.textContent = $t`${rooms.length} {0|Partie|Partien}`;
    sync(grid, made, rooms, r => ({ mine: codes[r.id] && { seat: codes[r.id].seat } }));
    clear(extra);
    for (const r of rooms.filter(x => x.seats.some(s => s.open) && !codes[x.id])) extra.appendChild(el('div', 'row', null, [el('span', null, $t`Freier Platz in ${r.id}:`), seatsToTake(r)]));
    const none = grid.querySelector('.empty');
    if (!rooms.length && !none) grid.appendChild(empty($t`Gerade ist kein Raum offen. Leg einen an: „Neues Spiel“.`, 'rooms'));
    else if (rooms.length && none) none.remove();
  } catch (e) { if (token === request) counts.textContent = $t`Nicht geladen: ${e.message}`; }
}
setInterval(() => { if (!document.hidden) update(); },5000);
return update();

// === the main page: boards that move ===
//   every 2,5 s  GET /api/lobby        the running rooms (the server builds it once a second for everybody)
//   every 20 s   GET /api/rooms        all open rooms, also the waiting and paused ones behind "Mehr"
//   only while its tab is open and on screen. A tile keeps its place until its match is over; then the next match takes it.
function follow() {
  let rooms = new Map(), now = 0, active = false, onScreen = false, pulled = 0, loaded = false, polling = false, extraKey = '';
  const slots = [];                              // {id, tile}, as on the page
  const fits = r => (!kind || r.kind === kind) && (!map || r.map === map);
  /** 0 a free seat, 1 people at play, 2 computers at play, 3 over, 4 nothing moves */
  function order(r) {
    if (r.state === 'finished') return 3;
    if (r.state === 'waiting') return r.seats.some(s => s.open) && now - r.updated < 1800 ? 0 : 4;
    if (r.state !== 'running') return 4;
    return r.kind === 'bots' ? 2 : r.turn && now - r.turn.since > 180 ? 4 : 1;
  }
  async function pull() {
    const token = ++request;
    try {
      const d = await api('/api/rooms?state=active&limit=60' + (map ? '&map=' + encodeURIComponent(map) : '') + (kind ? '&kind=' + encodeURIComponent(kind) : ''));
      if (token !== request) return;
      const mine = new Set(myRooms().map(m => m.id));
      now = d.now; pulled = Date.now(); loaded = true;
      const next = new Map(d.rooms.filter(r => r.state !== 'paused' || r.kind === 'turn' || mine.has(r.id) || now - r.updated < 86400).map(r => [r.id, r]));
      for (const [id, r] of rooms) if (r.state === 'finished' && fits(r) && !next.has(id)) next.set(id, r);     // its winner still stands
      rooms = next;
      if (!kind && !map) view.count(d.rooms.filter(r => r.state === 'running').length);
      arrange();
    } catch (e) { if (token === request && !loaded) clear(grid).append(empty($t`Nicht erreichbar.`)); }
  }
  async function poll() {
    if (polling) return;
    polling = true;
    const token = request;
    try {
      const d = await api('/api/lobby');
      if (token !== request) return;             // the filter changed meanwhile
      now = d.now;
      view.count(d.counts.running);
      const seen = new Set(d.rooms.map(r => r.id));
      for (const r of d.rooms) if (fits(r) && (r.state !== 'finished' || rooms.has(r.id))) rooms.set(r.id, r);
      // What was running and is no longer told of is over; the server lists 24 at most.
      if (d.rooms.length < 24) for (const [id, r] of rooms) if (!seen.has(id) && ['running', 'finished'].includes(r.state)) rooms.delete(id);
      arrange();
    } catch { /* the next round */ } finally { polling = false; }
  }
  const held = node => node.contains(document.activeElement) || node.matches(':hover');
  function arrange() {
    const codes = Object.fromEntries(myRooms().map(m => [m.id, m]));
    const list = [...rooms.values()].filter(r => r.state !== 'finished').sort((a, b) => order(a) - order(b) || b.updated - a.updated);
    const shown = new Set(slots.map(s => s.id)), waiting = list.filter(r => !shown.has(r.id));
    const tile = r => roomTile(r, { party, mine: codes[r.id] && { seat: codes[r.id].seat } });
    const put = (i, r) => { const t = tile(r), old = slots[i]; t.node.classList.add('arrives'); old ? old.tile.node.replaceWith(t.node) : grid.append(t.node); slots[i] = { id: r.id, tile: t }; };
    for (let i = slots.length - 1; i >= 0; i--) {
      const { id, tile: t } = slots[i], r = rooms.get(id);
      if (r) refreshTile(t, r);
      if (i >= limit || (r && !fits(r))) { t.node.remove(); slots.splice(i, 1); continue; }
      const rest = r ? order(r) : 5, next = waiting[0];
      if (rest < 3 && !(next && order(next) < 2 && rest === 2 && i === slots.length - 1)) continue;
      if (r && r.state === 'finished') continue;                 // the winner stays as long as the server tells of it
      if (held(t.node)) continue;                                // never under a pointer or the focus
      if (next && (!r || order(next) < rest)) put(i, waiting.shift());
      else if (!r) { t.node.remove(); slots.splice(i, 1); }
    }
    while (slots.length < limit && waiting.length) put(slots.length, waiting.shift());
    more.hidden = list.length <= limit;
    const free = slots.map(s => rooms.get(s.id)).filter(r => r && r.seats.some(s => s.open) && !codes[r.id]), key = free.map(r => r.id + r.seats.map(s => +s.open)).join();
    if (key !== extraKey) { extraKey = key; clear(extra).append(...free.map(r => el('div', 'row', null, [el('span', null, roomTitle(r.id)), seatsToTake(r)]))); }
    const none = grid.querySelector('.empty');
    if (!slots.length && !none) grid.appendChild(empty($t`Gerade spielt niemand.`));
    else if (slots.length && none) none.remove();
  }
  const beat = () => { if (active && onScreen && !document.hidden) return Date.now() - pulled > 20000 ? pull() : poll(); };
  new IntersectionObserver(([entry]) => { const before = onScreen; onScreen = entry.isIntersecting; if (onScreen && !before && loaded) beat(); }).observe(page);
  document.addEventListener('visibilitychange', beat);
  setInterval(beat, 2500);
  return { pull, arrange, show(on) { active = on; if (on) return loaded ? beat() : pull(); } };
}
}
