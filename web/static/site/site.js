// site.js -- what the site's pages share: the API call, text-only DOM building, formats, the player's name
//
//   every value from the server reaches the page through el(…, text) / textContent: no innerHTML with data anywhere
import { $t, $name, num, date, ago, lasts, unit, lang, locale } from '/lang/t.js';
import { bot } from '/site/bots.js?v=7';
import { kindred } from '/maps/index.js?v=10';
export const $ = id => document.getElementById(id);
/** where the game itself lives (one place to change when it moves to its own address) */
export const GAME = '/play';   // without a room: a game that makes its own
/** a room's address: the game opens it; the browser's seat cookie decides whether as a player or as an observer */
export const gameUrl = roomId => '/' + roomId;
/** a room's name as the server spells it (goldene-gans-913); '' when the text is none */
export function roomId(text) { const t = String(text || '').toLowerCase(); return /^[a-z]{2,24}-[a-z]{2,24}-\d{3}$/.test(t) ? t : ''; }

// The look is theme.css (the game's skin), never local styling: el() gives every element its theme class.
//   class 'card' -> .bw-panel (a 'tile' or a 'link' card: .bw-tile) · 'btn' and every <button> -> .bw-btn · 'tag' -> .bw-badge
//   (live, fixed: ok · open, left, progress: warn) · input, select, textarea -> .bw-input · table -> .bw-table ·
//   'table-wrap' -> .bw-panel · 'empty' -> .bw-well · 'muted' -> .bw-quiet · 'dot' (a player's colour) -> .bw-swatch ·
//   a tile's 'k' / 'v' / 's' -> .bw-tile-title / .bw-num / .bw-quiet · 'lamp' -> .bw-dot
const THEME = { btn: 'bw-btn', tag: 'bw-badge', 'table-wrap': 'bw-panel', empty: 'bw-well', muted: 'bw-quiet', dot: 'bw-swatch', k: 'bw-tile-title', v: 'bw-num', s: 'bw-quiet', lamp: 'bw-dot',
                live: 'ok', fixed: 'ok', open: 'warn', left: 'warn', progress: 'warn' };
function themed(tag, cls) {
  const have = cls ? cls.split(/\s+/).filter(Boolean) : [], out = have.slice();
  for (const c of have) {
    if (c === 'card') out.push(have.includes('tile') || have.includes('link') || have.includes('tile-room') || have.includes('mg-card') ? 'bw-tile' : 'bw-panel');
    else if (THEME[c] && (have.includes('tag') || !['live', 'fixed', 'open', 'left', 'progress'].includes(c))) out.push(THEME[c]);
  }
  if (tag === 'button' && !out.includes('bw-btn')) out.push('bw-btn');
  if (tag === 'input' || tag === 'select' || tag === 'textarea') out.push('bw-input');
  if (tag === 'table') out.push('bw-table');
  return out.join(' ');
}
/** an element: el('td', 'r num', '12') or el('div', 'row', null, [child, 'text']) */
export function el(tag, cls, text, kids) {
  const n = document.createElement(tag);
  const c = themed(tag, cls);
  if (c) n.className = c;
  if (text !== null && text !== undefined) n.textContent = String(text);
  for (const k of kids || []) if (k !== null && k !== undefined) n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k);
  return n;
}
// a pressed toggle (aria-pressed) wears the theme's .on, wherever it is set
if (typeof MutationObserver !== 'undefined') new MutationObserver(list => {
  for (const m of list) if (m.target.classList) m.target.classList.toggle('on', m.target.getAttribute('aria-pressed') === 'true');
}).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
/** a symbol of the theme's sprite (/assets/icons.svg; the names: assets/icons.json) */
export function icon(name) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
  s.setAttribute('class', 'bw-ico'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '/assets/icons.svg#' + name); s.appendChild(u);
  return s;
}
/** an empty list: its picture (rooms | training) and a line */
export function empty(text, picture) {
  if (!picture) return el('div', 'empty', text);
  const i = el('img'); i.src = '/assets/empty-' + picture + '.svg'; i.alt = ''; i.className = 'empty-pic';
  return el('div', 'empty', null, [i, el('div', null, text)]);
}
export function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }

/** -> the JSON; throws Error(message from the server) */
export async function api(path, body) {
  const opt = { headers: { 'X-Bollwerk': '1' } };
  if (body !== undefined) { opt.method = 'POST'; opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const r = await fetch(path, opt);
  let d = null;
  try { d = await r.json(); } catch { /* not JSON */ }
  if (!r.ok) { const e = new Error((d && $t(d.error)) || $t`Fehler ${r.status}`); e.status = r.status; throw e; }
  return d;
}

const store = { get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
                set(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* not remembered */ } } };
export const playerName = () => store.get('bollwerk.name').trim().slice(0, 24);
export const setPlayerName = v => store.set('bollwerk.name', String(v).replace(/\s+/g, ' ').trim().slice(0, 24));

const menu = () => window.bollwerkMenu || { embedded: false, link: u => u, close() { location.href = '/'; } };
/** a link to a site page that stays inside the game's overlay when the page is shown there */
export const href = url => menu().link(url);
/** to the game: the overlay closes, or the game page loads */
export function toGame() { menu().close(); }

export function fmtDate(unix) {
  return date(unix, { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + date(unix, { hour: '2-digit', minute: '2-digit' });
}
export function fmtDur(ms) {
  const s = Math.round(ms / 1000);
  return s < 60 ? s + ' s' : s < 3600 ? Math.floor(s / 60) + ' min ' + (s % 60) + ' s' : Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min';
}
export function fmtBytes(n) { return n < 1024 ? n + ' B' : n < 1048576 ? num(n / 1024, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' KB' : num(n / 1048576, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' MB'; }
export const pct = (a, b) => (b ? Math.round(100 * a / b) + ' %' : '–');

export const STATUS = { waiting: $t`wartet auf den Beginn`, running: $t`läuft`, paused: $t`pausiert`, finished: $t`beendet` };
export const STATUS_TAG = { waiting: 'open', running: 'live', paused: 'left', finished: 'over' };
export const KINDS = { live: $t`Live-Partie`, turn: $t`Feldpost`, bots: $t`Nur Computer` };
export const KIND_HINT = { live: $t`Alle sitzen gleichzeitig am Spiel.`, turn: $t`Jeder zieht, wann er Zeit hat; man kann jederzeit zurückkommen.`, bots: $t`Computergegner unter sich, zum Zuschauen.` };
/** the badge of a room's kind, its one-line explanation as the tooltip */
export function kindTag(kind) {
  const t = el('span', 'kind', null, [icon({ live: 'room-live', turn: 'room-turn', bots: 'room-ai' }[kind] || 'map'), ' ' + (KINDS[kind] || kind)]);
  t.title = KIND_HINT[kind] || '';
  return t;
}
/** "Raum ABC234 · #12": the room number people pass on, and the running number */
export const roomLabel = r => $t`Raum ${r.id} · #${String(r.num)}`;
/** the short address of a moment in a room's recording */
export const replayUrl = (id, seq) => '/' + id + '/replay' + (seq === undefined ? '' : '?t=' + seq);
export { $t, $name, num, date, ago, lasts, unit, lang, locale };
export const MAPS = { welt: $t`Schlacht um die Kontinente`, weltkrieg: $t`Der Erste Weltkrieg`, mittelmeer: $t`Mittelmeer`, mesopotamien: $t`Mesopotamien`, nordamerika: $t`Nordamerika`, bauernkrieg: $t`Der Bauernkrieg`, kosovo: $t`Der Kosovokrieg`, emukrieg: $t`Der Emu-Krieg`, odyssee: $t`Die Odyssee`, polo: $t`Die Reise des Marco Polo`, zhenghe: $t`Die Fahrten des Zheng He`, dreissig: $t`Der Dreißigjährige Krieg`, europa1939: $t`Der Zweite Weltkrieg in Europa`, vietnam: $t`Der Vietnamkrieg`, ibnbattuta: $t`Die Reisen des Ibn Battuta`, napoleon: $t`Die Napoleonischen Kriege`, mongolen: $t`Die Eroberungen der Mongolen`, peloponnes: $t`Der Peloponnesische Krieg`, imjin: $t`Der Imjin-Krieg`, sezession: $t`Der Sezessionskrieg`, xuanzang: $t`Xuanzangs Pilgerfahrt`, kreuzzug: $t`Der Dritte Kreuzzug`, streitende: $t`Die Streitenden Reiche`, alexander: $t`Alexanders Zug`, hammurabi: $t`Hammurabi`, heraclius: $t`Der letzte Krieg der Antike`, maurya: $t`Chandragupta`, reichskrise: $t`Drei Kaiser, ein Reich`, kadesch: $t`Kadesch`,
    burg: $t`Der Sturm auf Grauwacht`, weltraum: $t`Krieg der Trabanten`, unterwelt: $t`Das Reich unter dem Berg`, piraten: $t`Die Kaperinseln`, drachenwinter: $t`Drachenwinter`, kaiserstadt: $t`Die Kaiserstadt`, erben: $t`Die sechs Erben`, sternenzitadelle: $t`Die Sternenzitadelle`, haefen: $t`Die zwölf Häfen`, moor: $t`Der Turm im Moor`, sturmfels: $t`Sturmfels`, zufall: $t`Zufallswelt` };
export const mapName = id => MAPS[kindred(id)] || id;
export function kindName(k) { return k === 'human' ? $t`Mensch` : k === 'builtin' ? $t`Eingebauter Gegner` : k === 'net' ? $t`Netz` : k.startsWith('net:') ? bot(k.slice(4))?.name || $t`Netz ${k.slice(4).toUpperCase()}` : k; }

export function tag(cls, text) { return el('span', 'tag ' + cls, text); }
/** who has won: the seat that ended the game and, with teams, everybody on its side; their names */
export const victors = r => (r.winner === null || r.winner === undefined ? [] : r.seats.filter(p => p.seat === r.winner || (p.kind !== 'neutral' && r.config?.teams && r.config.teams[p.seat] === r.config.teams[r.winner])));
/** how the sides of a game stand, "3 gegen 3"; '' without teams. sizes: how many on each side */
export const versus = sizes => (sizes.length === 2 ? $t`${sizes[0]} gegen ${sizes[1]}` : sizes.join(' · '));
export const sidesOf = r => {
  const t = r.config?.teams, n = new Map();
  if (t) { for (const p of r.seats) if (p.kind !== 'neutral') n.set(t[p.seat], (n.get(t[p.seat]) || 0) + 1); return versus([...n.values()]); }
  return r.config?.lobby && r.config.sides ? (r.mode === 'scenario' ? $t`Bündnisse` : $t`Teams`) : '';
};
/** how many more people a table has room for (server.py free_chairs) */
export const freeSeats = r => { const c = r.config || {}, n = r.seats.filter(s => s.kind === 'human').length; return !c.chairs ? c.max - n : r.mode === 'scenario' ? Object.values(c.chairs).filter(v => v === -1).length : c.max - n - (c.bots || []).length; };
export const victorNames = r => victors(r).map(p => $name(p.name)).join(' & ');
/** the players of a room in seat order: colour dot and name, the winner bold */
export function players(r) {
  return el('span', null, null, r.seats.map(p => el('span', 'who' + (victors(r).includes(p) ? ' won' : ''), null, [dot(p.color), nameOf(p)])));
}
export function profileUrl(name) {
  // Keep old ID links unambiguous, even if a player chooses an ID-shaped name.
  const escape = /^[a-z0-9]{12}$/.test(name) || ['index.html','profil.js','profil.css'].includes(name);
  return '/profile/' + (escape ? '@' : '') + encodeURIComponent(name);
}
/** a player's name: a link to the profile when the seat belongs to an account (seat.profile, the accounts plug-in) */
export function nameOf(p) {
  if (!p.profile || !/^[A-Za-z0-9_-]{1,64}$/.test(p.profile)) return $name(p.name);
  const a = el('a', 'profile', $name(p.name)); a.href = profileUrl(p.name);
  if (window.bollwerk || window.parent !== window) { a.target = '_blank'; a.rel = 'noopener'; }       // over the running game: a new tab, the game stays
  a.addEventListener('click', e => e.stopPropagation());
  return a;
}
/** state, and the winner's name when there is one */
export function result(r) {
  const w = victorNames(r);
  return el('span', null, null, [tag(STATUS_TAG[r.state] || 'over', STATUS[r.state] || r.state), w ? ' ' + $t`Sieg: ${w}` : '']);
}
/** a <select> of a few fixed choices: [[value, label]]; onchange(value) */
export function choice(label, options, value, onchange) {
  const sel = el('select'); sel.setAttribute('aria-label', label);
  for (const [v, t] of options) sel.appendChild(new Option(t, v));
  sel.value = value || '';
  sel.onchange = () => onchange(sel.value);
  return sel;
}
/** the address of this page with these query values (empty ones dropped), inside the overlay too */
export function withQuery(path, values) {
  const q = Object.entries(values).filter(([, v]) => v).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  return href(path + (q ? '?' + q : ''));
}
export function dot(color) {
  const d = el('i', 'dot');
  d.style.background = /^#[0-9a-f]{6}$/i.test(color) ? color : '#888888';
  return d;
}
/** a <select> of maps: '' = all; onchange(id) */
export function mapFilter(maps, value, onchange) {
  const sel = el('select'); sel.setAttribute('aria-label', $t`Karte§Spiel`);
  sel.appendChild(new Option($t`alle Karten`, ''));
  for (const m of maps) sel.appendChild(new Option(mapName(m), m));
  sel.value = value || '';
  sel.onchange = () => onchange(sel.value);
  return sel;
}
/** run fn now and every `ms` while the page is visible */
export function every(ms, fn) { fn(); return setInterval(() => { if (!document.hidden) fn(); }, ms); }
