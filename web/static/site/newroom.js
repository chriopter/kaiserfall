// newroom.js -- "Neues Spiel": a room is made at once and its table opens (lobby/tisch.js). There people arrive by the
// room's one link while the creator chooses the map and the opponents; the game begins when he starts it.
//
//   openNewRoom({map}) ─▶ POST /api/rooms {lobby: true, what was chosen last time} ─▶ /<room>
import { $t } from '/lang/t.js';
import { api, playerName } from '/site/site.js?v=15';
import { BONUS } from '/site/bots.js?v=6';
import { remember } from '/site/room.js?v=15';
import { LIST } from '/maps/list.js';
import { WILD, isWorld, kindred } from '/maps/index.js?v=10';

const KEY = 'bollwerk.table.4';      // counted up when a table begins with other rules than before: the old choice is forgotten once
/** what the creator chose last time: the next table begins with it (on a world drawn by chance: with another one) */
export function lastTable() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } }
export function keepTable(t) { try { localStorage.setItem(KEY, JSON.stringify({ ...t, map: kindred(t.map) })); } catch { /* not remembered */ } }

let busy = false;
/** go: the game begins at once, against `bots` alone ("Nächste Karte"), with the usual bonuses whatever the last table had: nobody is waited for */
export async function openNewRoom({ map, public: open, kind, film, bots, go } = {}) {
  if (busy) return;
  busy = true;
  const last = lastTable(), want = { kind: 'live', map: 'welt', mode: 'random', bots: ['pip', 'juno', 'rook'], max: 6, ...BONUS, public: true, ...last };
  if (isWorld(want.map)) want.map = WILD;                // the server draws a new one and answers with its name
  if (open !== undefined) want.public = open;
  if (kind) want.kind = kind;
  if (go) Object.assign(want, { kind: 'live', sides: 0, ...BONUS, ...(bots?.length ? { bots, max: bots.length + 1 } : {}) });
  // a story is played with its own sides and armies; where nobody stood against anybody (a journey, the world) the lands are dealt
  const sides = id => !!LIST.find(m => m.id === id)?.sides;
  if (map && map !== want.map) Object.assign(want, { map, mode: sides(map) ? 'scenario' : 'random' });
  if (!sides(want.map)) want.mode = 'random';
  if (!want.bots?.length) want.bots = ['pip', 'juno', 'rook'];
  if (want.mode === 'scenario') want.sides = LIST.find(m => m.id === want.map)?.allies ? 2 : 0;      // with the alliances of its time, else every power for itself
  if (want.mode === 'random' && last.mode !== 'random') want.sides = 0;      // dealt lands begin without teams
  try {
    // a table for others keeps a place free for somebody from the start; the rest are computer players
    if (want.mode === 'scenario') {
      const sides = (await import('/maps/' + want.map + '.js')).MAP.sides, play = sides.map((_, i) => i).filter(i => !sides[i].neutral).sort((a, b) => !sides[a].human - !sides[b].human);
      want.chairs = { [play[0]]: 0, ...(want.public && !go ? { [play[1]]: -1 } : {}) };
    } else { want.chairs = {}; if (want.public && !go) want.bots = want.bots.slice(0, want.max - 2); }
    const d = await api('/api/rooms', { lobby: true, name: playerName() || 'Gast', kind: want.kind, map: want.map, mode: want.mode, bots: want.bots, max: want.max, growth: want.growth, cards: want.cards, clock: want.clock || 0, sides: want.mode === 'scenario' || want.max === 4 || want.bots.length >= want.max - 1 ? want.sides || 0 : 0, public: want.public, chairs: want.chairs });
    remember(d.room.id, d.you.seat, d.room.seats[0].name);
    if (film) try { sessionStorage.setItem('bollwerk.tell', d.room.id); } catch { /* then without */ }      // he has seen the war's film: the game does not begin with it again (lobby/tisch.js)
    window.top.location.href = '/' + d.room.id + (go ? '?go' : '');
  } catch (e) {
    busy = false;
    alert(e.status === 429 ? $t`Zu viele neue Spiele in kurzer Zeit. Bitte gleich noch einmal.` : $t`Das Spiel konnte nicht angelegt werden: ${e.message}`);
  }
}
