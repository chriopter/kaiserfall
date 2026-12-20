// mygames.js -- the rooms in which this browser (its seat codes) or the logged-in account holds a seat: for the title page's "Fortsetzen",
// the profile and the table (POST /api/rooms/mine {account: true, rooms: [{id}]}; the seat cookies say which seats)
import { $t } from '/lang/t.js';
import { el, api } from '/site/site.js?v=15';
import { myRooms, forget } from '/site/room.js?v=15';

/** the visitor's rooms -> [{id, seat, code, my_turn, room}], "my turn" first, then the newest, the finished last */
export async function load() {
  const have = myRooms();
  const d = await api('/api/rooms/mine', { account: true, rooms: have.map(h => ({ id: h.id })) });
  const out = [];
  for (const m of d.rooms) {
    const h = have.find(x => x.id === m.id);
    if (m.gone) { if (h) forget(m.id); continue; }
    if (m.room.state !== 'finished' && m.room.config?.gave?.includes(m.seat)) continue;      // given up: the others play on
    out.push(m);
  }
  const rank = m => (m.room.state === 'finished' ? 2 : m.my_turn ? 0 : 1);
  return out.sort((a, b) => rank(a) - rank(b) || b.room.updated - a.room.updated);
}

/** nobody but the computer waits in this game: it is no hurry. (A table that is still open waits for people) */
export const alone = room => !room.config?.lobby && room.seats.filter(s => s.kind === 'human').length < 2;

/** the games one can go on with: "Fortsetzen" and the own profile both show these, in this order. A table nobody has come
 *  to is none yet, unless it waits for field post; nor is one left in its first round against the computer a day ago */
export async function openGames() {
  return (await load()).filter(({ room }) => {
    if (room.state === 'finished') return false;
    if (room.config?.lobby) return room.seats.filter(s => s.kind === 'human').length > 1 || (room.kind === 'turn' && !!(room.config.public || room.config.auto));
    return !(alone(room) && room.turns <= 1 && room.updated < Date.now() / 1000 - 86400);
  });
}

/** "Aufgeben": a small flag, or a cross where `cross` says so; pressed, it asks once more in its own place. done() after the server has it. word: a table that waits is closed or left */
export function surrender(id, done, word = $t`Aufgeben`, cross = false) {
  const b = el('button', 'give-up' + (cross ? ' cross' : '')); b.type = 'button'; if (cross) { b.title = word; b.setAttribute('aria-label', word); }
  const calm = () => { b.classList.remove('sure'); b.replaceChildren(); if (cross) { b.textContent = '×'; return; } b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4M6 4.500C10 2.500 13 7 18.500 4.500V13.500C13 16 10 11.500 6 13.500"/></svg>'; const w = document.createElement('span'); w.className = 'word'; w.textContent = word; b.append(w); b.setAttribute('aria-label', word); };
  calm();
  b.onclick = async e => {
    e.preventDefault(); e.stopPropagation();
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.replaceChildren(Object.assign(document.createElement('span'), { className: 'word', textContent: word + '?' })); return; }
    b.disabled = true;
    try { await api('/api/rooms/' + id + '/giveup', { account: true }); b.classList.remove('sure'); done(); } catch { b.disabled = false; calm(); }
  };
  b.onblur = () => { if (!b.disabled) calm(); };
  return b;
}
