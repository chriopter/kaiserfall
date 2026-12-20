// roomtile.js -- the one compact tile of a room, used on Live and in Replay
//
//   roomTile(room, {mine?, here?}) ─▶ <a class="bw-tile room-tile" href=…>
//        the map being played, small, in the owners' colours (map2d.js; the game's own picture of the room when this
//        browser has one: localStorage 'bollwerk.preview.<room>')
//        name · status          Live-Partie / Feldpost / nur Computer · the map · Zug n
//        ● 1 Spieler ● 3 Computer        who is awaited ("wartet auf Gast"), or "Du bist am Zug"
//        the seats with who is here: the tile's tooltip (no list on the tile)
//   update(tile, room): the same tile with newer facts (the picture is redrawn only when an owner changed)
import { $t, $name } from '/lang/t.js';
import { el, clear, icon, tag, kindTag, mapName, victorNames, STATUS, STATUS_TAG, gameUrl, replayUrl, href, ago } from '/site/site.js?v=15';
import { mapOnce, MapView } from '/site/map2d.js?v=11';

function preview(id) { try { const s = localStorage.getItem('bollwerk.preview.' + id); return s && /^data:image\/(png|jpeg|webp);base64,/.test(s) ? s : null; } catch { return null; } }

export function roomTile(r, opt = {}) {
  const pic = el('div', 'rt-pic'), body = el('div', 'rt-body');
  const a = el('a', 'card link room-tile' + (opt.mine ? ' mine' : ''), null, [pic, body]);
  const t = { node: a, pic, body, view: null, map: null, key: null, opt };
  const shot = opt.mine ? preview(r.id) : null;
  if (shot) { const i = el('img'); i.src = shot; i.alt = ''; pic.appendChild(i); }
  else { const cv = el('canvas'); pic.appendChild(cv); mapOnce(r.map, r.config?.edition || 1).then(m => { t.map = m; t.view = new MapView(cv, m); t.key = null; update(t, t.room); }).catch(() => {}); }
  update(t, r);
  return t;
}

export function update(t, r) {
  t.room = r;
  const o = t.opt, humans = r.seats.filter(s => s.kind === 'human'), bots = r.seats.length - humans.length, turn = r.turn && r.seats[r.turn.seat];
  const myTurn = o.mine && r.turn && r.turn.seat === o.mine.seat && r.state !== 'finished';
  // a room that is not over opens in the game itself (the 3D map): as a player when the seat is ours, else as an observer;
  // only a finished one opens as its recording
  t.node.href = r.state !== 'finished' ? gameUrl(r.id) : href(replayUrl(r.id));
  if (r.state !== 'finished') t.node.target = '_top'; else t.node.removeAttribute('target');     // the game replaces the whole page, also from the overlay
  t.node.classList.toggle('due', !!myTurn);
  t.node.setAttribute('aria-label', [mapName(r.map), r.id, STATUS[r.state], $t`${r.seats.length} {0|Platz|Plätze}`].join(', '));
  const key = r.o ? r.o.join('') : '';
  if (t.view && key !== t.key) { t.key = key; t.view.drawMini(r.o && r.o.length === t.map.terr.length ? r.o : null, r.seats); }
  if (o.compact) {
    clear(t.body).appendChild(el('div', 'rt-top', null, [el('b', null, mapName(r.map)), el('span', 'muted', $t`Zug ${r.turns}`)]));
    t.body.appendChild(el('div', 'rt-top', null, [el('span', 'muted', humans.length ? $t`${r.seats.length} Spieler` : $t`${r.seats.length} Computer`), el('span', 'watch', $t`Zuschauen →`)]));
    return;
  }
  let line = '';
  if (r.state === 'finished') line = r.seats[r.winner] ? $t`Sieg: ${victorNames(r)}` : $t`beendet`;
  else if (myTurn) line = $t`Du bist am Zug`;
  else if (turn && turn.kind === 'human' && !turn.present && r.state !== 'waiting') line = $t`Wartet auf ${$name(turn.name)}`;
  else if (turn && r.state === 'running') line = $t`Am Zug: ${$name(turn.name)}`;
  clear(t.body);
  t.body.appendChild(el('div', 'rt-top', null, [el('b', null, r.id), tag(STATUS_TAG[r.state] || 'over', STATUS[r.state] || r.state)]));
  t.body.appendChild(el('div', 'muted', null, [kindTag(r.kind), ' · ' + mapName(r.map) + (r.started ? ' · ' + $t`Zug ${r.turns}` : '')]));
  t.body.appendChild(el('div', 'rt-counts', null, [icon('soldier'), ' ' + $t`${humans.length} Spieler`, bots ? icon('room-ai') : null, bots ? ' ' + $t`${bots} Computer` : null,
    r.watchers ? icon('watch') : null, r.watchers ? ' ' + r.watchers : null]));
  t.body.appendChild(el('div', 'rt-line' + (myTurn ? ' due' : ''), line || ' '));
  t.body.appendChild(el('span', 'btn' + (o.mine && r.state !== 'finished' ? ' primary' : ''), o.mine && r.state !== 'finished' ? (o.here ? $t`zurück ins Spiel` : $t`weiter spielen`) : r.state === 'finished' ? $t`ansehen` : $t`zuschauen`));
}

/** keep a grid of tiles in step with a list of rooms: tiles = Map(id -> tile) */
export function sync(grid, tiles, rooms, optOf) {
  const seen = new Set();
  for (const r of rooms) {
    seen.add(r.id);
    if (!tiles.has(r.id)) { const t = roomTile(r, optOf ? optOf(r) : {}); tiles.set(r.id, t); grid.appendChild(t.node); }
    else update(tiles.get(r.id), r);
  }
  for (const [id, t] of tiles) if (!seen.has(id)) { t.node.remove(); tiles.delete(id); }
}
