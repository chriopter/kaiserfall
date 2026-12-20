// replay.js -- Aufzeichnungen: the finished rooms as tiles. One plays on the game's own board (game-core.js openTape);
// old links to a recording (/replay/?s=<room>[&e=<seq>]) lead there.
import { $t } from '/lang/t.js';
import { $, el, clear, api, KINDS, mapFilter, choice, withQuery, roomId, replayUrl, empty } from '/site/site.js?v=15';
import { sync } from '/site/roomtile.js?v=16';

const q = new URLSearchParams(location.search), sid = roomId(q.get('s')), page = $('page');
if (sid) window.top.location.replace(replayUrl(sid, q.get('e') || undefined));
else list(q.get('map') || '', q.get('kind') || '').catch(e => clear(page).appendChild(el('div', 'empty', $t`Nicht geladen: ${e.message}`)));

// === list ===
async function list(map, kind) {
  const url = before => '/api/rooms?state=finished&limit=50' + (map ? '&map=' + encodeURIComponent(map) : '') + (kind ? '&kind=' + encodeURIComponent(kind) : '') + (before ? '&before=' + before : '');
  let d = await api(url());
  clear(page);
  page.appendChild(el('div', 'head', null, [
    el('div', null, null, [el('h1', null, $t`Aufzeichnungen`)]),
    choice($t`Art`, [['', $t`alle Arten`], ['live', KINDS.live], ['turn', KINDS.turn], ['bots', KINDS.bots]], kind, k => { location.href = withQuery('/live/', { tab: 'history', map, kind: k }); }),
    mapFilter(d.maps, map, m => { location.href = withQuery('/live/', { tab: 'history', map: m, kind }); })]));
  if (!d.rooms.length) { page.appendChild(empty($t`Noch keine Aufzeichnung.`, 'rooms')); return; }
  const grid = el('div', 'room-tiles'), made = new Map(), all = [];
  page.appendChild(grid);
  const more = el('button', null, $t`Ältere laden`);
  function add(rows) { all.push(...rows); sync(grid, made, all); more.hidden = rows.length < 50; }
  add(d.rooms);
  more.onclick = async () => { d = await api(url(d.rooms[d.rooms.length - 1].num)); add(d.rooms); };
  page.appendChild(el('p', null, null, [more]));
}
