// tisch.js -- the table of a new game: the room exists already, its game does not.
//
//   /<room> ─▶ room.js join(id)  seated (cookie, account, #p=code) or a visitor ─▶ "Mitspielen" ─▶ join {join: true, name}
//   the creator (seat 0):  every choice ─▶ POST …/setup {map, kind, mode, bots, max, public} ─▶ everybody's page follows
//                          "Spiel starten" ─▶ "Sind alle da?" ─▶ POST …/start {seats} ─▶ everybody's page loads the game
//   news come through the room's log (a system entry per join, leave, setup, start): then the room is read anew
import { $t, $name } from '/lang/t.js';
import { el, icon, clear, api, dot, victors, MAPS, KINDS, playerName, setPlayerName, versus, freeSeats } from '/site/site.js?v=15';
import { RoomClient, fromUrl, forget } from '/site/room.js?v=15';
import { FORMER, BOTS, bot, botSeat, face, level } from '/site/bots.js?v=6';
import { CHOICES, NO_CARDS, grown, kindOf, levied, percent, setWorth } from '/site/bonus.js?v=2';
import { crest as arms } from '/site/crest.js?v=2';
import { keepTable } from '/site/newroom.js?v=22';
import { load as myGames } from '/site/mygames.js?v=22';
import { LIST } from '/maps/list.js';
import { WILD, isWorld, kindred, loadMap } from '/maps/index.js?v=10';
import { ALLIANCES } from '/maps/alliances.js?v=1';
import { dress, familyOf } from '/maps/families.js?v=1';
import { SCENE, divide, years } from './stories.js?v=50';
import { corner } from './corner.js?v=2';
import { aim, photo } from '/maps/photo.js?v=8';
import { openFilm, hasFilm, loadFilm } from '/story/film.js?v=42';

const here = fromUrl(), page = document.getElementById('table');
const title = here.id.replace(/-\d+$/, '').split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
const COLORS = ['#e04848', '#3d8bf0', '#3fbf6f', '#e6b322', '#b266e0', '#e07a2e'];
// the maps' pictures (maps/bild, tools/map_pictures.sh writes their version here)
let client = null, room = null, seat = null, said = '', gone = false;
document.title = title + ' · ' + $t`Kaiserfall`;

/** the powers of a war; fit: the computer player who is about as strong as the power is at the beginning (its armies and lands against the greatest one's) */
const sidesOf = async map => {
  const { sides = [], start = [] } = (await import('/maps/' + map + '.js')).MAP, might = sides.map((_, i) => start.reduce((n, [, side, armies]) => (side === i ? n + armies + 1 : n), 0)), top = Math.max(1, ...might.filter((_, i) => !sides[i].neutral));
  return sides.map((s, i) => { const level = Math.max(1, Math.round(BOTS.length * might[i] / top)); return { ...s, fit: (BOTS.find(b => b.level === level) || BOTS.at(-1)).id }; });
};
/** the computer players of a war, each at the power that fits him: what is neither a person's nor free */
const fitted = (all, chairs) => all.filter((s, i) => !s.neutral && chairs?.[i] === undefined).map(s => s.fit);
let dealt = null;      // who played before the war was chosen: with dealt lands they are back
const people = () => room.seats.filter(s => s.kind === 'human');
const conf = () => room.config;
const leads = () => seat === 0;                 // the creator sets the game up

// === news ===
async function join(what) {
  const c = new RoomClient();
  const j = await c.join(here.id, what);
  client?.stop(); client = c;
  room = j.config; seat = j.role === 'player' ? j.seat : null;
  for (const e of j.entries) heard(e, true);
  c.onEntries(es => { es.forEach(e => heard(e)); if (es.some(e => e.kind !== 'chat')) news(); else tint(lineup()); }); c.onPresence(news);
}
// === the talk at the table === (entries of the kind 'chat' in the room's log, as in the game, where it goes on)
const talk = el('ol', 'talk'); talk.setAttribute('aria-live', 'polite'); talk.setAttribute('aria-label', $t`Chat`);
function line(who, text, from) {
  const low = talk.scrollHeight - talk.scrollTop - talk.clientHeight < 40, b = who && el('b', null, who); if (b) b.dataset.seat = from;
  talk.append(el('li', who ? null : 'told', null, [b, ' ' + text])); while (talk.children.length > 200) talk.firstChild.remove();
  if (low) talk.scrollTop = talk.scrollHeight;
}
/** everybody's name in the colour he has in the list */
function tint(table) { for (const b of talk.querySelectorAll('b')) b.style.color = table.find(x => x.person && String(x.person.seat) === b.dataset.seat)?.color || ''; }
function heard(e, past) { const d = e.data || {}, text = e.text ?? d.text; if (e.kind === 'chat' && text) line($name(String(e.name ?? d.name ?? '')), String(text).slice(0, 300), e.seat); }
/** who came and who went, told between the lines */
let sat = null;
function company() {
  const now = new Map(people().map(s => [s.seat + s.name, $name(s.name)]));
  if (sat) { for (const [k, n] of now) if (!sat.has(k)) line('', $t`${n} setzt sich an den Tisch.`); for (const [k, n] of sat) if (!now.has(k)) line('', $t`${n} ist gegangen.`); }
  sat = now;
}
function speak() {
  const form = el('form', 'speak'), text = el('input'); text.type = 'text'; text.maxLength = 300; text.autocomplete = 'off'; text.placeholder = $t`Nachricht schreiben …`; text.setAttribute('aria-label', $t`Nachricht schreiben …`);
  form.append(text); form.onsubmit = e => { e.preventDefault(); const t = text.value.trim(); if (!t) return; text.value = ''; client.sendChat(t).catch(() => { text.value ||= t; line('', $t`Nicht gesendet. Versuch es gleich noch einmal.`); }); };
  return form;
}
// a closed tab leaves at once, so that nobody finds an abandoned table in the list (lobby.js waitingTables); the step into the
// game is no leaving
let going = false; const onward = () => { going = true; location.reload(); };
addEventListener('pagehide', () => { if (!going) client?.beacon(); });
let reading = false, again = false;
async function news() {
  if (reading) { again = true; return; }
  reading = true;
  try {
    do { again = false; room = await api('/api/rooms/' + here.id); } while (again);
    if (!conf().lobby || room.state !== 'waiting') return onward();
    if (seat !== null && !people().some(s => s.seat === seat)) { seat = null; forget(here.id); gone = true; }
    draw();
  } catch (e) { if (e.status === 404) { going = true; forget(here.id); location.href = '/'; } /* its creator closed the table; else: the next news */ } finally { reading = false; }
}
let sending = 0;
/** had the powers of this war alliances? where every one stood for itself none are made up */
const allied = map => !!LIST.find(m => m.id === map)?.allies;
/** another world is drawn: the server does it and answers with its name; until then the old one stays */
const another = () => { drawing = true; return setup({ map: WILD, mode: 'random' }).finally(() => { drawing = false; draw(); }); };
let drawing = false;
async function setup(change) {
  const next = { kind: room.kind, map: room.map, mode: room.mode, bots: conf().bots, max: conf().max, public: conf().public, growth: conf().growth ?? FORMER.growth, levy: conf().levy || 0, cards: conf().cards ?? FORMER.cards, clock: conf().clock || 0, sides: conf().sides || 0, team: conf().team || {}, chairs: conf().chairs, auto: !!conf().auto, ...change };
  // a war as it was has the alliances of its time, dealt lands begin without teams
  const sides = next.mode === 'scenario' ? (allied(next.map) ? 2 : 0) : next.mode !== room.mode && !('sides' in change) ? 0 : next.sides;
  if (sides !== next.sides || next.mode !== room.mode || (next.mode === 'scenario' && next.map !== room.map)) Object.assign(next, { sides, team: {} });
  if (next.mode === 'scenario') next.max = Math.min(6, (await sidesOf(next.map)).filter(s => !s.neutral).length);
  else if (next.mode !== room.mode) next.max = 6;      // else as many places as were chosen
  if (next.mode !== room.mode) { if (next.mode === 'scenario') dealt = conf().bots; else if (dealt && !change.bots) { next.bots = dealt; dealt = null; } }
  // another map or beginning: as many places stay free as were
  if (next.chairs && (next.map !== room.map || next.mode !== room.mode)) {
    const free = freeSeats(room), here = people().map(s => s.seat);
    if (next.mode === 'scenario') { const s = await sidesOf(next.map), play = s.map((_, i) => i).filter(i => !s[i].neutral).sort((a, b) => !s[a].human - !s[b].human); next.chairs = Object.fromEntries([...here, ...Array(free).fill(-1)].slice(0, play.length).map((v, i) => [play[i], v])); }
    else { next.chairs = {}; next.bots = next.bots.slice(0, Math.max(0, next.max - here.length - free)); }
  }
  if (next.mode === 'scenario' && !change.bots && (next.map !== room.map || next.mode !== room.mode)) next.bots = fitted(await sidesOf(next.map), next.chairs || chairs());
  if (next.kind !== 'turn') next.auto = false;
  Object.assign(room, { kind: next.kind, map: next.map === WILD ? room.map : next.map, mode: next.mode, config: { ...conf(), ...next } });
  said = ''; draw();
  const mine = ++sending;
  try {
    if (next.auto) next.ready = await seats(true);
    const d = await api('/api/rooms/' + here.id + '/setup', next);
    if (mine === sending) { room = d.room; keepTable({ kind: next.kind, map: d.room.map, mode: next.mode, bots: next.bots, max: next.max, growth: next.growth, levy: next.levy, cards: next.cards, clock: next.clock, sides: next.sides, public: next.public }); draw(); }
  } catch (e) { said = e.status === 409 ? $t`So viele Plätze hat diese Karte nicht.` : e.status === 429 && next.map === WILD ? $t`So schnell entstehen keine neuen Welten. Bitte gleich noch einmal.` : $t`Nicht übernommen: ${e.message}`; news(); }
}

// === the start ===
let sides = [], sidesFor = '';              // the war's own sides, of the map `sidesFor`
/** who sits where when the game begins now: [{person (his seat) | bot | neutral, side, color, key, team}]. In a war of history every
 *  side is led: the creator leads the one the map gives its player, the guests the next, computers all the rest */
function lineup() {
  const guests = people(), bots = conf().bots.map(bot).filter(Boolean);
  if (room.mode !== 'scenario') {                      // everybody keeps his colour from round to round, the computers too
    const worn = new Set(), wear = wish => { const c = wish && !worn.has(wish) ? wish : COLORS.find(x => !worn.has(x)); worn.add(c); return c; };
    const all = guests.map(person => ({ person, color: wear(person.color) })), kept = conf().colors || {};
    const free = conf().chairs ? Math.max(0, freeSeats(room)) : 0, next = [0, 1, 2, 3, 4, 5].filter(n => !guests.some(g => g.seat === n));
    return dress(teamed([...all, ...bots.map((b, n) => ({ bot: b, n, color: wear(kept[b.id]) })), ...Array.from({ length: free }, (_, i) => ({ free: 'h' + next[i], color: wear() }))]));
  }
  if (sidesFor !== room.map) return [];
  let first = sides.findIndex(s => s.human); if (first < 0) first = sides.findIndex(s => !s.neutral);
  const order = [first, ...sides.map((_, i) => i).filter(i => i !== first && !sides[i].neutral)], chairs = conf().chairs;
  const who = new Map(chairs ? Object.entries(chairs).map(([i, n]) => [+i, guests.find(s => s.seat === n)]).filter(x => x[1]) : guests.map((s, i) => [order[i], s]));
  let k = 0;
  return teamed(sides.map((s, i) => ({ ally: s.ally, at: i, side: s.name, color: s.color, ...(who.has(i) ? { person: who.get(i) } : s.neutral ? { neutral: true } : chairs?.[i] !== undefined ? { free: 's' + i } : { bot: bots[k] || bot(s.fit), n: k++ }) })));
}
/** the same computer player may sit at a table more than once: then they are counted, Nova 1, Nova 2 */
function number(list) { const bots = list.filter(x => x.bot); for (const x of bots) { const twins = bots.filter(y => y.bot === x.bot); x.nth = twins.indexOf(x) + 1; x.called = x.bot.name + (twins.length > 1 ? ' ' + x.nth : ''); } return list; }
/** with teams: who is on which side (0, 1, 2) under the name the room keeps it by; a free place by the number of the person who will come. What nobody
 *  has said stands alone. In a war of history the team belongs to the country, not to who leads it: the alliance of the map (maps/<id>.js sides[].ally) */
function teamed(list) {
  number(list);
  const n = conf().sides || 0, said = conf().team || {}, war = room.mode === 'scenario';
  for (const x of list) if (!x.neutral) {
    x.key = war ? 's' + x.at : x.person ? 'h' + x.person.seat : x.free || x.bot.id + (x.nth > 1 ? '-' + x.nth : '');
    const t = war ? n && x.ally ? x.ally - 1 : undefined : said[x.key]; if (t < n) x.team = t;
  }
  return list;
}
/** how many sides stand against each other: every team, and everybody without one */
const against = list => new Set(list.filter(x => !x.neutral).map((x, i) => x.team ?? 'alone' + i)).size;
/** other computer players at the table: each keeps the team of his place. was: the place that changes, k: its number among them */
function reteam(bots, was, k) {
  if (room.mode === 'scenario' || !conf().sides) return {};
  const of = lineup().filter(y => y.bot).sort((y, z) => y.n - z.n).map(y => y.team), team = Object.fromEntries(Object.entries(conf().team || {}).filter(([key]) => /^h\d$/.test(key) && key !== was.key)), seen = {};
  if (bots.length !== of.length || was.free) of.splice(k, was.free ? 0 : 1, ...(bots.length > of.length - (was.free ? 0 : 1) ? [was.team] : []));
  bots.forEach((id, i) => { const nth = seen[id] = (seen[id] || 0) + 1; if (of[i] !== undefined) team[id + (nth > 1 ? '-' + nth : '')] = of[i]; });
  return { team };
}
/** dealt lands: somebody gets his team (-1: none); a guest says it himself */
async function side_with(x, to) {
  if (!leads()) { try { const d = await api('/api/rooms/' + here.id + '/setup', { own: to }); room = d.room; draw(); } catch { news(); } return; }
  const all = lineup().filter(y => !y.neutral), team = Object.fromEntries(all.filter(y => y.team !== undefined).map(y => [y.key, y.team])); delete team[x.key]; if (to >= 0) team[x.key] = to;
  setup({ team, sides: Object.keys(team).length ? 3 : 0 });
}
/** as it begins now: in a war a computer player takes every place still free, else it stays empty */
function settled() {
  const all = lineup(), fill = room.mode === 'scenario';
  return number(all.filter(x => !x.free || fill).map(x => (x.free ? { ...x, free: undefined, bot: bot(sides[x.at].fit) } : x)));
}
/** the seats of the game; waits: the free ones still wait for their people (server.py begin_by_itself) */
async function seats(waits) {
  if (room.mode === 'scenario' && sidesFor !== room.map) { sides = await sidesOf(room.map); sidesFor = room.map; }
  const order = waits ? lineup() : settled();
  const play = order.filter(x => !x.neutral), whole = play.some(x => x.team !== undefined && play.some(y => y !== x && y.team === x.team)), used = new Set(play.map(x => x.team));      // who stands alone is a side of his own
  const own = () => { let t = 0; while (used.has(t)) t++; used.add(t); return t; };
  return order.map(x => x.free ? { kind: 'human', from: -1, color: x.color } : x.person ? { kind: 'human', from: x.person.seat, color: x.color } : { ...(x.neutral ? { kind: 'neutral' } : botSeat(x.bot)), name: x.side || x.called, color: x.color }).map((s, i) => (!whole || order[i].neutral ? s : { ...s, team: order[i].team ?? own() }));
}
function ask() {
  const box = el('dialog', 'ask'), guests = people().slice(1);
  const no = el('button', null, $t`Noch warten`), yes = el('button', 'primary', $t`Spiel starten`);
  no.onclick = () => box.close();
  yes.onclick = async () => {
    yes.disabled = true;
    try { await api('/api/rooms/' + here.id + '/start', { seats: await seats() }); onward(); }
    catch (e) { box.close(); said = e.status === 409 ? $t`Gerade hat sich am Tisch etwas geändert. Sieh kurz nach und starte noch einmal.` : $t`Nicht gestartet: ${e.message}`; await news(); }
  };
  box.append(el('h2', null, guests.length ? $t`Sind alle Menschen da?` : $t`Ohne Mitspieler starten?`),
    el('ul', null, null, settled().filter(x => !x.neutral).map(x => el('li', x.person && !x.person.present ? 'away' : '', null, [dot(x.color), x.person ? $name(x.person.name) : x.called, el('small', null, [x.team === undefined ? '' : called(x.team), $t(x.side), x.bot ? $t`Computer` : x.person.present ? '' : $t`gerade weg`].filter(Boolean).join(' · '))]))),
    el('p', null, !lineup().some(x => x.free) ? $t`Nach dem Start kann niemand mehr dazukommen.` : room.mode === 'scenario' ? $t`Freie Plätze übernimmt der Computer. Nach dem Start kann niemand mehr dazukommen.` : $t`Freie Plätze bleiben leer. Nach dem Start kann niemand mehr dazukommen.`),
    el('div', 'row', null, [no, yes]));
  box.onclose = () => box.remove();
  document.body.append(box); box.showModal(); yes.focus();
}

// === the picture ===
/** what a choice means, as a small picture in the words of the rules page (regeln.html) */
const drawn = (html, cls = '') => { const n = el('span', 'art ' + cls); n.setAttribute('aria-hidden', 'true'); n.innerHTML = html; return n; };
/** a menu as a table: columns side by side, in each a head and one line per choice: a tick at the chosen one, its name, what it means at the right.
 *  columns: [title, what stands above the right side, lines: [key, name, its right side, chosen, go, not now]] */
function table(label, columns) {
  const list = choices(label, 'table');
  for (const [title, head, lines] of columns) list.append(el('div', null, null, [el('h3', null, null, [title, head]), ...lines.map(([id, name, means, on, go, off]) => {
    const o = el('button', null, null, [el('i', 'tick'), el('b', null, name), means]); o.type = 'button'; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', String(on)); o.dataset.key = id; o.disabled = !!off; o.onclick = go; return o; })]));
  return list;
}
const numbers = (list, cls = '') => el('span', 'numbers ' + cls, null, list.map(v => el('span', null, String(v))));
/** how the three bonuses grow (the lands, the continents, the sets of cards), one setting: the same step for all, or each its own; under it what they
 *  bring: twelve lands and a continent worth 5 by the round, the sets of cards one after the other (site/bonus.js). His own: for each the kind (in whole
 *  armies, by per cent) and its steps */
const KIND = { fixed: $t`Fest`, percent: $t`Prozentual`, off: $t`Aus` }, STEP = [$t`Gleich§Bonus`, $t`Normal§Bonus`, $t`Zügig§Bonus`, $t`Steil`];      // by the round, or by the set; "normal" is what a table begins with (site/bots.js BONUS)
const stepName = (what, v) => (kindOf(what, v) === 'off' ? KIND.off : percent[what](v) ? `+${percent[what](v)} %` : STEP[CHOICES[what].fixed.indexOf(v)]);
let ownSteps = false;      // he has opened the steps one by one, though they are still all the same
const kept = {};      // the step a kind had when another was chosen: it comes back with it
function bonuses(levy, growth, cards) {
  // a table from before the sets had a per cent of their own: theirs was the continents'
  if (!cards) cards = percent.growth(growth) ? 100 + growth : 1;
  const now = { levy, growth, cards };
  const all = CHOICES.levy.fixed.findIndex((x, i) => x === levy && CHOICES.growth.fixed[i] === growth && CHOICES.cards.fixed[i] === cards), own = all < 0 || ownSteps;
  const column = (what, title, head, at, worth, look) => {
    if (!own) return el('div', null, null, [el('p', null, null, [head, numbers(at)]), el('p', 'brings', null, [title, numbers(at.map(n => worth(now[what], n)), look)])]);
    const v = now[what], kind = kindOf(what, v), set = to => setup({ ...now, [what]: to });
    const ways = el('span', 'ways', null, Object.entries(KIND).filter(([k]) => CHOICES[what][k]).map(([k, name]) => {
      const b = el('button', null, name); b.type = 'button'; b.dataset.key = what + k; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === kind));
      b.onclick = () => { if (k === kind) return; kept[what + kind] = v; set(kept[what + k] ?? CHOICES[what][k][k === 'fixed' ? 1 : 0]); }; return b; }));
    ways.setAttribute('role', 'radiogroup'); ways.setAttribute('aria-label', title);
    if (kind === 'off') return el('div', null, null, [el('h3', null, title), ways, el('p', 'none', $t`Ohne Karten: Niemand zieht oder tauscht welche.`)]);
    const steps = el('div', 'steps', null, CHOICES[what][kind].map(x => {
      const o = el('button', null, null, [el('i', 'tick'), el('b', null, stepName(what, x)), numbers(at.map(n => worth(x, n)), look)]);
      o.type = 'button'; o.dataset.key = what + x; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', String(x === v)); o.onclick = () => { if (x !== v) set(x); }; return o; }));
    steps.setAttribute('role', 'listbox'); steps.setAttribute('aria-label', title + ': ' + KIND[kind]);
    return el('div', null, null, [el('h3', null, title), ways, el('p', null, null, [head, numbers(at)]), steps]);
  };
  const key = 'bonus', said = [stepName('levy', levy), stepName('growth', growth), stepName('cards', cards)], title = [$t`Länder`, $t`Kontinente`, $t`Kartensätze`].map((x, i) => x + ': ' + said[i]).join(' · '), name = all < 0 ? $t`Eigene§Bonus` : STEP[all];
  const box = setting(pick(key, $t`Boni`, name, title, leads(), [signed('lands', $t`Boni` + ': ' + name)]), 'wide');
  if (!leads() || unfolded !== key) return box;
  const list = choices($t`Boni`, 'table bonus'); list.setAttribute('role', 'group'); list.classList.toggle('own', own);
  const ways = el('span', 'ways', null, [...STEP, $t`Eigene§Bonus`].map((x, i) => {
    const b = el('button', null, x), on = own ? i === STEP.length : i === all; b.type = 'button'; b.dataset.key = 'all' + i; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on));
    b.onclick = () => { if (on) return; ownSteps = i === STEP.length; if (ownSteps || i === all) draw(); else setup({ levy: CHOICES.levy.fixed[i], growth: CHOICES.growth.fixed[i], cards: CHOICES.cards.fixed[i] }); }; return b; }));
  ways.setAttribute('role', 'radiogroup'); ways.setAttribute('aria-label', $t`Boni`);
  list.append(ways, column('levy', $t`Länder`, $t`12 Länder in Runde`, [1, 10, 20], (x, n) => levied(12, x, n - 1), 'counters'),
    column('growth', $t`Kontinente`, $t`Bonus 5 in Runde`, [1, 10, 20], (x, n) => grown(5, x, n - 1), 'counters'),
    column('cards', $t`Kartensätze`, $t`Truppen für Satz`, [1, 5, 10], (x, n) => setWorth(x, n - 1), 'cards'));
  box.append(list); return box;
}
/** the seconds a player has: the dial they fill; none: a dial without a hand */
const dial = sec => drawn(`<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="${sec ? '#ffffff12' : 'none'}" stroke="#c9b48a" stroke-width="2"${sec ? '' : ' stroke-dasharray="3 5"'}/>${!sec ? '' : sec >= 120 ? '<circle cx="24" cy="24" r="15" fill="#efc986"/>' : `<path d="M24 24V9A15 15 0 ${sec > 60 ? 1 : 0} 1 ${sec === 30 ? '39 24' : '24 39'}z" fill="#efc986"/>`}</svg>`);
/** a setting stands under the players: a sign with what holds, that opens a menu */
const setting = (control, cls = '') => el('div', 'setting ' + cls, null, [control]);
const SIGN = { clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
  lands: '<path d="M6 21V3.500M6 4.500h12l-3 4 3 4H6"/>', land: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c3.800 4.600 3.800 12.400 0 17M12 3.500c-3.800 4.600-3.800 12.400 0 17"/>', cards: '<rect x="4" y="6" width="10" height="14" rx="1.500"/><path d="M9 3.500h9.500A1.500 1.500 0 0 1 20 5v12"/>',
  live: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', turn: '<rect x="3.500" y="6" width="17" height="12.500" rx="1.500"/><path d="M4 7l8 6.500L20 7"/>' };
const signed = (key, text) => { const n = el('span', 'signed', null, [el('b', null, text)]); n.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${SIGN[key]}</svg>`); return n; };
/** the tile that opens a menu */
function pick(key, label, said, means, can, signs = [signed(key, said)]) {
  const b = el('button', 'tile', null, [...signs, el('i', can ? 'fold' : '')]);
  b.type = 'button'; b.disabled = !can; b.dataset.key = key; b.title = means; b.setAttribute('aria-label', label + ': ' + said); b.onclick = () => fold(unfolded === key ? '' : key);
  b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', String(unfolded === key)); return b;
}
/** a setting with a menu of one column: lines as in table() */
function menu(key, label, said, means, lines) {
  const can = leads() && lines.length > 1, box = setting(pick(key, label, said, means, can, [signed(key, said)]));
  if (can && unfolded === key) box.append(table(label, [[label, key === 'clock' ? el('small', null, means) : '', lines]]));
  return box;
}
/** the time for a turn; by field post there is none */
function clock() {
  const now = room.kind === 'live' ? conf().clock || 0 : 0, all = [[0, $t`Ohne Limit`], ...[30, 60, 120].map(v => [v, $t`Max. ${v} s`])];
  return menu('clock', $t`Zugzeit`, all.find(x => x[0] === now)?.[1] || $t`Max. ${now} s`, $t`Höchstens so lange pro Zug, ab zwei Menschen`, (room.kind === 'live' ? all : all.slice(0, 1)).map(([v, name]) => ['clock' + v, name, dial(v), v === now, () => setup({ clock: v })]));
}
/** a map as it lies at the beginning, small: every land in the colour of who holds it. as: 'scenario' (the war's own start) or 'random' (dealt, the same way every time) */
const lands = new Map();
async function atStart(map, as) {
  const key = map + '|' + as; if (lands.has(key)) return lands.get(key);
  const m = await loadMap(map), S3 = Math.sqrt(3), k = 640 / (S3 * (m.cols + 1)), cv = document.createElement('canvas'), x = cv.getContext('2d'), of = new Map(), held = new Map();
  cv.width = 640; cv.height = Math.ceil((1.5 * m.rows + 0.5) * k);
  if (as === 'scenario') for (const [t, side] of m.start) held.set(t, m.sides[side].neutral ? '#7d7768' : m.sides[side].color);
  else { const deal = m.terr.map((_, i) => i).sort((p, q) => (p * 7919 + 13) % 101 - (q * 7919 + 13) % 101 || p - q); deal.forEach((t, i) => held.set(t, COLORS[i % 5])); }
  m.terr.forEach((t, i) => { const c = t.cells.flat(); for (let n = 0; n < c.length; n += 2) of.set(c[n] + ',' + c[n + 1], i); });
  const lines = new Path2D(), corner = (cx, cy, n) => [cx + k * Math.sin(n * Math.PI / 3), cy - k * Math.cos(n * Math.PI / 3)];
  for (const [at, i] of of) {
    const [c, r] = at.split(',').map(Number), odd = r & 1, cx = S3 * (c + 0.5 + 0.5 * odd) * k, cy = (1.5 * r + 1) * k, hex = new Path2D();
    for (let n = 0; n < 6; n++) hex.lineTo(...corner(cx, cy, n)); hex.closePath(); x.fillStyle = x.strokeStyle = held.get(i) || '#7d7768'; x.fill(hex); x.stroke(hex);
    // the six neighbours, each beyond the edge between two corners: where another land begins there runs a border
    [[odd, -1], [1, 0], [odd, 1], [odd - 1, 1], [-1, 0], [odd - 1, -1]].forEach(([dc, dr], n) => { if (of.get((c + dc) + ',' + (r + dr)) !== i) { lines.moveTo(...corner(cx, cy, n)); lines.lineTo(...corner(cx, cy, n + 1)); } });
  }
  x.lineWidth = 3; x.lineCap = 'round'; x.strokeStyle = '#0a1016'; x.stroke(lines);
  const url = cv.toDataURL('image/webp', 0.9); lands.set(key, url); return url;
}
/** above the players, for it says who they are (a journey or an invented world has no powers of its own: there the second one cannot be chosen): how the war begins (as it was, with its alliances, or the lands dealt) */
function beginning(m) {
  const can = leads();
  const choice = (key, on, inner, go, off) => { const b = el('button', null, null, inner); b.type = 'button'; b.dataset.key = key; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on)); b.disabled = !can || !!off; b.onclick = () => { if (!on) go(); }; return b; };
  const group = (cls, label, list) => { const g = el('div', cls, null, list); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', label); return g; };
  const ways = [['random', $t`Klassisch`, $t`Zufällige Verteilung`], ['scenario', $t`Historisch`, m.sides ? $t`Ungleiche Kräfte – Schwer` : $t`Nicht auf dieser Karte`]].map(([v, name, means]) => {
    const art = el('i', 'lands'), show = url => { art.style.backgroundImage = `url(${url})`; }, had = lands.get(room.map + '|' + v); art.setAttribute('aria-hidden', 'true');
    if (v === 'scenario' && !m.sides) return choice('setup' + v, false, [el('b', null, name), el('small', null, means)], () => {}, true);
    if (had) show(had); else atStart(room.map, v).then(show, () => {});
    return choice('setup' + v, room.mode === v, [art, el('b', null, name), el('small', null, means)], () => setup({ mode: v })); });
  return el('div', 'beginning', null, [group('start-ways', $t`Aufstellung`, ways)]);
}
let unfolded = '';      // the menu that is open
/** one of two: a press turns to the other. all: [value, its word, what it means] */
function flip(key, label, all, value, set) {
  const now = all.find(x => x[0] === value) || all[0], other = all.find(x => x !== now), can = leads() && !!other, b = el('button', 'tile', null, [signed(now[0], now[1])]);
  b.type = 'button'; b.disabled = !can; b.dataset.key = key; b.title = now[2] + (can ? ' · ' + $t`Klick: wechseln` : ''); b.setAttribute('aria-label', label + ': ' + now[1]); b.onclick = () => set(other[0]);
  return setting(b);
}
/** live or by field post changes the whole game: pressed, a window says what each is, side by side; only a choice there changes it */
const PACE = [['live', $t`Live`, $t`Alle sitzen gleichzeitig am Tisch und ziehen nacheinander. Wer länger als eine Minute weg ist, wird vom Computer vertreten.`],
  ['turn', $t`Feldpost`, $t`Jeder zieht, wann er Zeit hat. Eine Partie dauert Tage oder Wochen, und niemand muss online bleiben.`]];
function pace() {
  const box = flip('pace', $t`Tempo`, PACE, room.kind, () => {}); box.firstChild.title = $t`Tempo`; box.firstChild.onclick = choosePace; return box;
}
function choosePace() {
  const box = el('dialog', 'ask paces'), shut = el('button', 'shut', '×'); shut.type = 'button'; shut.setAttribute('aria-label', $t`Schließen`); shut.onclick = () => box.close();
  box.setAttribute('aria-label', $t`Tempo`);
  box.append(shut, el('h2', null, $t`Wie wollt ihr spielen?`), el('div', 'two', null, PACE.map(([v, name, means]) => {
    const b = el('button', null, null, [signed(v, name), el('p', null, means)]); b.type = 'button'; b.setAttribute('aria-pressed', String(v === room.kind));
    b.onclick = () => { box.close(); if (v !== room.kind) setup({ kind: v }); }; return b; })));
  box.onclick = e => { if (e.target === box) box.close(); }; box.onclose = () => box.remove();
  document.body.append(box); box.showModal(); box.querySelector('[aria-pressed=true]')?.focus();
}
/** the box a line unfolds into; the arrow keys walk through it */
function choices(label, cls = '') {
  const list = el('div', 'options ' + cls); list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', label);
  list.onkeydown = e => {
    const all = [...list.querySelectorAll('button:enabled')], at = all.indexOf(document.activeElement), to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); all[(to + all.length) % all.length].focus();
  };
  return list;
}
function fold(label) {
  const was = unfolded; unfolded = label; draw();
  page.querySelector('.options.bots')?.scrollIntoView({ block: 'nearest' });
  if (label) (page.querySelector('.options [aria-selected=true]') || page.querySelector('.options button:enabled'))?.focus({ preventScroll: true }); else page.querySelector(`[data-key="${was}"]`)?.focus({ preventScroll: true });
}
addEventListener('pointerdown', e => { if (unfolded && !e.target.closest?.('.field,.setting,.strip')) { unfolded = ''; draw(); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && unfolded) { e.preventDefault(); fold(''); } });
// how often I have played each map (of the games this browser and my account know); null: not known yet
let played = null;
const times = id => played?.get(id) || 0;
myGames().then(list => { played = new Map(); for (const { room: r } of list) if (r.started) { const id = kindred(r.map); played.set(id, (played.get(id) || 0) + 1); } draw(); }).catch(() => {});
/** what a team is called: in a war as history has it */
const called = t => (room.mode === 'scenario' ? t === undefined ? $t`Ohne Bündnis` : ALLIANCES[room.map]?.[t] : '') || (t === undefined ? $t`Kein Team` : $t`Team ${t + 1}`);
/** a team's coat of arms: a shield in its colour with its number; none: only its outline */
const ARMS = [['#d8584c', '#7d241f'], ['#4c8ddb', '#1d3f70'], ['#4fae70', '#1c5433']];
const crest = t => { const [light, deep] = ARMS[room.mode === 'scenario' && t !== undefined ? familyOf(sides.filter(s => s.ally === t + 1).map(s => s.color)) ?? t : t] || ['none', 'none'], n = el('span', 'crest'); n.setAttribute('aria-hidden', 'true');
  n.innerHTML = t === undefined ? '<svg viewBox="0 0 24 28"><path d="M3 3.500h18v11c0 5.500-4 9-9 11-5-2-9-5.500-9-11z" fill="none" stroke="#6f7f8b" stroke-width="1.400" stroke-dasharray="2.600 2.600"/></svg>'
    : `<svg viewBox="0 0 24 28"><path d="M3 3.500h18v11c0 5.500-4 9-9 11-5-2-9-5.500-9-11z" fill="${deep}" stroke="#e6bd78" stroke-width="1.500" stroke-linejoin="round"/><path d="M4.600 5.100H12v18.400c-4.300-1.800-7.400-4.700-7.400-9z" fill="${light}"/><path d="M12 5.100h7.400v9.400c0 4.300-3.100 7.200-7.400 9z" fill="${light}" opacity=".62"/><text x="12" y="17.600" text-anchor="middle" fill="#fff8e6" stroke="#0007" stroke-width=".6" paint-order="stroke" font-size="13" font-family="var(--display)">${t + 1}</text></svg>`;
  return n; };
const union = t => { const n = el('li', 'union', called(t)); n.dataset.team = t ?? ''; return n; };
/** may I lead this power? */
const open_to = y => y.free || y.bot && (leads() || !conf().auto);
/** the powers of a war by their alliances: where x is to go. The creator moves everybody, and whoever is there changes places with him */
function countries(x) {
  const list = choices($t`Land wechseln`, 'bots'), all = lineup().filter(y => !y.neutral).sort((a, b) => (a.team ?? 9) - (b.team ?? 9));
  for (const [j, y] of all.entries()) {
    if (conf().sides && (!j || all[j - 1].team !== y.team)) list.append(el('p', 'union', null, [crest(y.team), called(y.team)]));
    const same = y.at === x.at, o = el('button', 'who-way', null, [dot(y.color), el('b', null, $t(y.side)), el('small', null, y.person ? (y.person.seat === seat ? $t`Du` : $name(y.person.name)) : y.bot ? y.called : $t`Frei`)]); o.type = 'button'; o.dataset.key = 'power' + y.at;
    o.setAttribute('role', 'option'); o.setAttribute('aria-selected', String(same)); o.disabled = !same && !leads() && !open_to(y); o.onclick = () => { unfolded = ''; if (same) draw(); else go_to(x, y); }; list.append(o);
  }
  return list;
}
/** x leads y's power, and y his */
function go_to(x, y) {
  if (x.person?.seat === seat && !y.person) return take(y.at);
  const all = lineup().filter(z => !z.neutral), who = z => (z.at === x.at ? y : z.at === y.at ? x : z), next = {}, bots = [];
  for (const z of all) { const w = who(z); if (w.bot) bots.push(w.bot.id); else next[z.at] = w.person ? w.person.seat : -1; }
  return setup({ chairs: next, bots });
}
// === the creator carries somebody to another place: with the mouse at once, with a finger after a short hold ===
let carried = null, late = false;      // {key, x, y, touch, ghost: while he is carried}; late: there was news meanwhile
const over = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('.who .place[data-who], .who li.union');
function lift() {
  const from = document.querySelector(`.who .place[data-who="${carried.key}"]`), x = lineup().find(y => y.key === carried.key); if (!from || !x) { carried = null; return; }
  if (unfolded) { unfolded = ''; draw(); }
  carried.ghost = el('div', 'carried', null, [dot(x.color), el('b', null, x.person ? $name(x.person.name) : x.bot ? x.called : $t`Wartet auf Spieler`)]); document.body.append(carried.ghost); document.body.classList.add('carrying'); hover(carried);
}
function hover(e) {
  carried.ghost.style.transform = `translate(${e.clientX + 12}px, ${e.clientY - 20}px)`;
  const to = over(e); for (const n of document.querySelectorAll('.who .onto')) if (n !== to) n.classList.remove('onto');
  if (to && to.dataset.who !== carried.key) to.classList.add('onto');
}
function put(e) {
  const was = carried, to = was?.ghost && e ? over(e) : null; if (!was) return; clearTimeout(was.timer); carried = null; if (!was.ghost) return;
  was.ghost.remove(); document.body.classList.remove('carrying'); for (const n of document.querySelectorAll('.who .onto')) n.classList.remove('onto');
  const stop = c => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 50);
  if (late) { late = false; draw(); }
  const all = lineup().filter(y => !y.neutral), x = all.find(y => y.key === was.key); if (!to || !x) return;
  if (room.mode === 'scenario') {
    const side = all.filter(y => String(y.team ?? '') === to.dataset.team), y = to.dataset.who ? all.find(z => z.key === to.dataset.who) : side.includes(x) ? null : side.find(z => z.free) || side.find(z => z.bot) || side[0];      // on an alliance's name: the place there that is easiest to give
    if (y && y !== x) go_to(x, y);
    return;
  }
  const y = all.find(z => z.key === to.dataset.who); if (!y || y === x) return;
  if (x.team !== y.team) return side_with(x, y.team ?? -1);
  const fresh = [0, 1, 2].find(t => all.every(z => z.team !== t)); if (x.team !== undefined || fresh === undefined) return;      // two who stood alone: a team of their own
  setup({ sides: 3, team: { ...Object.fromEntries(all.filter(z => z.team !== undefined).map(z => [z.key, z.team])), [x.key]: fresh, [y.key]: fresh } });
}
addEventListener('pointerdown', e => {
  const from = e.target.closest?.('.who .place[data-who]'); if (!room || !leads() || !from || e.button || !e.isPrimary || e.target.closest('.options, .x')) return;
  carried = { key: from.dataset.who, clientX: e.clientX, clientY: e.clientY, touch: e.pointerType === 'touch' }; if (carried.touch) carried.timer = setTimeout(lift, 350);
});
addEventListener('pointermove', e => {
  if (!carried) return;
  if (!carried.ghost) { if (Math.hypot(e.clientX - carried.clientX, e.clientY - carried.clientY) < 8) return; if (carried.touch) return put(); lift(); }
  if (carried) hover(e);
});
addEventListener('pointerup', put); addEventListener('pointercancel', () => put()); addEventListener('blur', () => put());
addEventListener('touchmove', e => { if (carried?.ghost) e.preventDefault(); }, { passive: false });
addEventListener('contextmenu', e => { if (carried?.touch) e.preventDefault(); });
/** one of the seats, all alike: a person, a computer player or free, which is to say it waits for a person. The creator presses a computer's or a
 *  free one and chooses who sits there: himself (in a war, where each place is a power), a person to come, or a computer player. In a war
 *  everybody presses his own place to choose another power, or that power itself */
function place(x, i) {
  const s = x?.person, b = x?.bot, me = s && s.seat === seat, war = room.mode === 'scenario', key = 'seat' + i, can = seat === 0 && !s, free = !s && !b, move = x && war && seat > 0 && !s && open_to(x);
  // the arrow belongs to the name: it changes who sits there; how strong he is has a column of its own
  const asked = x?.free && friends().filter(f => f.invited === 'open' && !f.here)[lineup().filter(y => y.free).findIndex(y => y.key === x.key)];      // somebody has a letter to this table: a free place says whom it waits for
  const words = me ? $t`Du` : s && !s.present ? $t`gerade weg` : asked ? $t`${asked.name} eingeladen` : '', might = b ? level(b) : ''; if (b) might.className = 'might';
  const inner = more => [x ? dot(x.color) : el('i', 'nobody'), b ? face(b) : el('span', 'person', null, [s ? icon('person') : '']),
    el('span', 'name', null, [el('b', null, s ? $name(s.name) : b ? x.called : $t`Wartet auf Spieler`), words ? el('small', me ? 'you' : null, words) : null]), more ? el('i', 'fold') : '', el('span', 'side', x?.side ? $t(x.side) : ''), might];
  const n = el('li', 'place field' + (s && !s.present ? ' away' : '') + (free ? ' free' : '')), side = () => {
    if (war && !conf().sides || !x) return;
    // in a war the arms open the same list as the name: the countries by their alliances
    const at = war && me ? key : 'team' + x.key, may = leads() || me && (war || !conf().auto), who = s ? $name(s.name) : b ? x.called : $t`Freier Platz`;
    const t = el('button', 'team' + (x.team === undefined ? ' none' : ''), null, [crest(x.team), el('i', may ? 'fold' : '')]); t.type = 'button'; t.disabled = !may; t.dataset.key = at;
    t.title = called(x.team); t.setAttribute('aria-haspopup', 'listbox'); t.setAttribute('aria-expanded', String(unfolded === at)); t.setAttribute('aria-label', who + ': ' + called(x.team)); t.onclick = () => fold(unfolded === at ? '' : at); n.append(t);
    if (war) t.dataset.key = 'team' + x.key;
    if (!may || unfolded !== at || war && me) return;
    if (war) return n.append(countries(x));
    const list = choices($t`Team`, 'teams-of');
    for (const v of [undefined, 0, 1, 2]) {
      const o = el('button', null, null, [crest(v), el('b', null, called(v)), el('i', 'tick')]); o.type = 'button'; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', String(v === x.team)); o.dataset.key = at + (v ?? 'no');
      o.onclick = () => { unfolded = ''; if (v === x.team) draw(); else side_with(x, v ?? -1); }; list.append(o);
    }
    n.append(list);
  };
  if (x) n.dataset.who = x.key;
  if (s) {
    if (me && war) {
      const line = el('button', 'sit', null, inner(true)); line.type = 'button'; line.dataset.key = key; line.title = $t`Land wechseln`;
      line.setAttribute('aria-haspopup', 'listbox'); line.setAttribute('aria-expanded', String(unfolded === key)); line.onclick = () => fold(unfolded === key ? '' : key); n.append(line);
      if (unfolded === key) n.append(countries(x));
    } else n.append(el('div', 'sit', null, inner(false)));
    if (seat === 0 && !me) { const out = el('button', 'x', '×'); out.type = 'button'; out.setAttribute('aria-label', $t`${$name(s.name)} vom Tisch nehmen`); side(); out.onclick = async () => { await api('/api/rooms/' + here.id + '/setup', { remove: s.seat }).catch(() => {}); news(); }; n.append(out); } else side();
    return n;
  }
  const line = el('button', 'sit', null, inner(can || move)); line.type = 'button'; line.disabled = !can && !move; line.dataset.key = key;
  line.setAttribute('aria-haspopup', 'listbox'); line.setAttribute('aria-expanded', String(unfolded === key)); line.title = can ? $t`Platz besetzen` : move ? $t`Diese Macht führen` : ''; line.onclick = () => (move ? take(x.at) : fold(unfolded === key ? '' : key));
  n.append(line);
  if (can && unfolded === key) {
    const at = lineup().filter(y => y.bot).sort((y, z) => y.n - z.n).map(y => y.bot.id), k = b ? x.n : war ? lineup().filter(y => y.bot && y.at < x.at).length : at.length, list = choices($t`Platz besetzen`, 'bots');
    const way = (key, sign, name, means, on, act) => { const o = el('button', 'who-way', null, [icon(sign), el('b', null, name), el('small', null, means)]); o.type = 'button'; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', String(on)); o.dataset.key = key; o.onclick = () => { unfolded = ''; if (on) return draw(); act(); }; return o; };
    const seated = change => ({ ...chairs(), ...change });
    const vacate = () => { const next = at.filter((_, j) => !b || j !== k); return setup({ bots: next, ...(war ? { chairs: seated({ [x.at]: -1 }) } : { chairs: {} }), ...(b ? reteam(next, x, k) : {}) }); };
    list.append(
      way('person', 'person', $t`Spieler`, $t`Bleibt frei, bis jemand beitritt`, free, vacate),
      ...friendWays(free ? null : vacate),
      ...(!war && conf().max > 2 ? [way('nobody', 'close', $t`Niemand`, $t`Der Platz fällt weg`, false, () => { const next = at.filter((_, j) => !b || j !== k); setup({ max: conf().max - 1, chairs: {}, bots: next, ...(b ? reteam(next, x, k) : {}) }); })] : []),
      ...(war ? [way('self', 'rank', $t`Ich`, $t`Diese Macht führe ich selbst`, false, () => take(x.at))] : []));
    for (const c of BOTS) {
      const o = el('button', 'bot', null, [face(c), el('b', null, c.name), level(c), el('small', null, c.trait)]); o.type = 'button'; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', String(c === b)); o.dataset.key = 'bot' + c.id;
      o.title = c.title + ': ' + c.about; o.setAttribute('aria-label', $t`${c.name}, ${c.trait}, Stärke ${c.level} von 6`);
      o.onclick = () => { unfolded = ''; if (c === b) return draw(); const next = [...at]; next.splice(k, free ? 0 : 1, c.id); const { [x?.at]: gone, ...rest } = chairs(); setup({ bots: next, chairs: war && free ? rest : chairs(), ...reteam(next, x, k) }); };
      list.append(o);
    }
    n.append(list);
  }
  side();
  return n;
}
const friends = () => window.bollwerkFriends?.state().friends || [];
/** the friends who are online, each a line of the place's menu: pressed, he gets a letter to this table, and the place becomes free for him (vacate) */
function friendWays(vacate) {
  if (!window.bollwerkFriends?.state().user) return [];
  const line = (key, sign, name, means, go) => { const o = el('button', 'who-way friend', null, [sign, el('b', null, name), el('small', null, means)]); o.type = 'button'; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', 'false'); o.dataset.key = key; o.disabled = !go; o.onclick = go; return o; };
  const there = friends().filter(f => f.state && !f.here);
  if (!there.length) return [line('friend', icon('online'), $t`Freund einladen`, $t`Gerade ist niemand online`, () => { unfolded = ''; draw(); window.bollwerkFriends.open(); })];
  return there.map(f => line('friend' + f.id, arms(f.id, f.name), f.name, f.invited === 'open' ? $t`eingeladen` : f.invited ? $t`kann nicht` : $t`Freund einladen`, f.invited ? null : async () => {
    unfolded = ''; draw();
    try { if (vacate) await vacate(); await window.bollwerkFriends.invite(f.id); } catch (e) { said = $t`Nicht eingeladen: ${$t(e.message)}`; draw(); }
  }));
}
addEventListener('bollwerk-friends', () => { if (room) draw(); });
/** who sits where, as the room keeps it; a table that follows a game learns it with the creator's first choice */
const chairs = () => conf().chairs || (room.mode === 'scenario' ? Object.fromEntries(lineup().filter(x => x.person).map(x => [x.at, x.person.seat])) : {});
/** to lead another power oneself */
async function take(at) {
  const as = String(conf().bots) === String(fitted(sides, chairs()));      // nobody has chosen the computers by hand: they change places with him
  try { if (leads() && !conf().chairs) await setup({ chairs: chairs() }); const d = await api('/api/rooms/' + here.id + '/setup', { chair: at }); room = d.room; if (leads() && (as || conf().auto)) await setup(as ? { bots: fitted(sides, conf().chairs) } : {}); draw(); } catch { news(); }
}
/** dealt lands: one place more, for a person to come */
function more() {
  const b = el('button', 'sooner another', '+ ' + $t`Platz hinzufügen`); b.type = 'button'; b.dataset.key = 'more'; b.onclick = () => setup({ max: conf().max + 1, chairs: {} }); return b;
}
/** may anybody come, or only who has the link: a switch */
function open() {
  const on = !!conf().public, b = el('button', 'now switch', null, [el('span', 'sign', null, [icon(on ? 'online' : 'link')]), el('span', 'what', $t`Beitritt`), el('small', null, on ? $t`Öffentlich` : $t`Privat`), el('i', 'knob')]);
  b.type = 'button'; b.dataset.key = 'public'; b.disabled = !leads(); b.title = on ? $t`Jeder kann beitreten` : $t`Nur mit Link`; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', $t`Öffentlich: jeder kann beitreten`);
  b.onclick = () => setup({ public: !on });
  return el('div', 'field', null, [b]);
}
function invite() {
  const url = location.origin + '/' + here.id, link = el('button', 'link', null, [el('span', null, location.host + '/'), el('b', null, here.id), icon('copy')]); link.type = 'button'; link.dataset.key = 'copy'; link.title = $t`Link kopieren`; link.setAttribute('aria-label', $t`Link kopieren` + ': ' + url);
  link.onclick = async () => {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title: $t`Kaiserfall`, text: $t`Spiel mit mir Kaiserfall`, url }).catch(() => {});      // a phone has its own way to pass it on
    try { await navigator.clipboard.writeText(url); link.classList.add('done'); link.lastChild.replaceWith(icon('ok')); link.append(el('i', null, $t`Kopiert`)); setTimeout(() => link.isConnected && link.replaceWith(invite()), 1800); }
    catch { prompt($t`Einladungslink`, url); }
  };
  return link;
}
function comeIn() {
  if (freeSeats(room) < 1) return el('p', 'full', $t`Alle Plätze sind besetzt.`);
  const form = el('form', 'come'), name = el('input'), go = el('button', 'primary', $t`Mitspielen`);
  name.maxLength = 24; name.value = playerName(); name.placeholder = $t`Dein Name`; name.setAttribute('aria-label', $t`Dein Name`); name.dataset.key = 'name';
  if (window.bollwerkAccount) name.hidden = true;
  form.append(name, go);
  form.onsubmit = async e => {
    e.preventDefault(); go.disabled = true; gone = false; setPlayerName(name.value);
    try { await join({ join: true, name: name.value }); said = ''; await news(); }
    catch (err) { said = err.status === 409 ? $t`Der letzte Platz ist gerade vergeben worden.` : $t`Das hat nicht geklappt. Bitte noch einmal.`; news(); }
  };
  return form;
}
// === the screen === a game between computer players on this map, as it was played, a little faster; and the map's film, when it is asked for (the
// painting of the situation begins it, its cross ends it). Who saw the film here to its end (or closed it) does not get it again in the game (story/story.js keeps the list of rooms)
let film = null, filmed = '', tab = 'sim', playing = '';
function seen() {
  try { const p = JSON.parse(localStorage.getItem('bollwerk.story') || '{}'); p.rooms = [...(p.rooms || []).filter(x => x !== here.id), here.id].slice(-40); localStorage.setItem('bollwerk.story', JSON.stringify(p)); } catch { /* then once more in the game */ }
}
/** who came by a war's film on the title page has seen it */
function cameByFilm() { try { if (sessionStorage.getItem('bollwerk.tell') === here.id) seen(); sessionStorage.removeItem('bollwerk.tell'); } catch { /* then once more in the game */ } }
function showFilm() {
  if (tab === 'film' && !hasFilm(room.map)) tab = 'sim';
  if (film && (tab !== 'film' || filmed !== room.map)) { film.closed = null; film.close(); film = null; filmed = ''; }
  if (tab === 'film' && !film) {
    const map = filmed = room.map;
    film = openFilm(map, { auto: true, asked: true, small: true, closed: () => {
      film = null; filmed = ''; tab = 'sim'; showFilm();
      seen();
    } });
  }
  simulate(); overMap();
}
/** how things stand when this war begins: its painting and the situation the film's last picture tells */
let told = '';
async function situation() {
  const id = kindred(room.map), scene = SCENE[id]; if (told === id || !scene) return; told = id;
  const brief = hasFilm(id) ? await loadFilm(id).then(x => x[4]).catch(() => null) : null; if (told !== id) return;
  const img = el('img'); img.src = `/story/${id}/img/${scene.picture}.webp`; img.alt = ''; img.style.objectPosition = scene.focus;
  // the painting begins the film; it plays in the large place above
  const play = hasFilm(id) ? el('button', 'tell', null, [img, el('span', null, null, [icon('play')])]) : img;
  if (play !== img) { play.type = 'button'; play.title = $t`Geschichte ansehen`; play.setAttribute('aria-label', play.title); play.onclick = () => { tab = 'film'; showFilm(); scrollTo({ top: 0, behavior: 'smooth' }); play.blur(); }; }
  frame.lage.replaceChildren(play, el('div', null, null, [el('h2', null, $t`Die Lage`), el('small', null, (brief?.date || scene.years || '').replace(/\s*[(（].*$/, '')), ...(brief ? brief.situation : [$t`Die Länder der Erde sind unter den Mächten verlost. Wer einen Kontinent ganz hält, bekommt jede Runde Verstärkung, und wer alle anderen vertreibt, gewinnt.`]).map(x => el('p', null, x))]));
}
/** who wins on this map: the last games between computer players, as the war began (its powers) or dealt (the players). A team's win counts for each of it */
let counted = '';
async function odds() {
  const want = room.map + ' ' + room.mode; if (want === counted) return; counted = want;
  let list = []; try { list = (await api('/api/rooms?state=finished&kind=bots&limit=50&map=' + kindred(room.map))).rooms; } catch { /* nobody */ }
  const war = room.mode === 'scenario', own = war ? await sidesOf(room.map).catch(() => []) : []; if (counted !== want) return;
  const tally = new Map(), games = list.filter(g => g.mode === room.mode && victors(g).length);
  for (const g of games) { const won = victors(g); for (const p of g.seats) { if (p.kind === 'neutral') continue;
    const key = p.name, x = tally.get(key) || tally.set(key, { name: key, color: war ? own.find(o => o.name === key)?.color || p.color : '', n: 0, won: 0 }).get(key); x.n++; if (won.includes(p)) x.won++; } }
  const rows = [...tally.values()].map(x => ({ ...x, share: x.won / x.n })).sort((a, b) => b.share - a.share).slice(0, 6), top = rows[0]?.share || 1;
  frame.odds.replaceChildren(el('h2', null, $t`Wer hier gewinnt`), el('small', 'from', games.length ? $t`Letzte ${games.length} Partien der Computer` : $t`Noch keine Partien`), el('ol', null, null, rows.map(x => {
    const who = !war && BOTS.find(b => b.name === x.name), bar = el('i', 'bar'), li = el('li', null, null, [who ? face(who) : dot(x.color || '#c9a262'), el('span', null, $t(x.name)), bar, el('b', null, Math.round(x.share * 100) + ' %')]);
    bar.style.setProperty('--w', x.share / (top || 1)); bar.style.setProperty('--c', x.color || '#d9b273'); return li; })));
}
/** one of the last games between computer players on this map plays in a frame of its own (view.js, SIM); until it stands, and should none be found, the map's photograph is there */
async function simulate() {
  const want = tab === 'sim' ? room.map + ' ' + room.mode : ''; if (want === playing) return;
  playing = want; frame.sim.replaceChildren(); if (!want) return;
  const map = room.map, mode = room.mode, still = el('img'); still.alt = ''; frame.sim.append(still); aim(still, map, isWorld(map) ? { bottom: .22 } : {});      // (under a world stand its name and the dice)
  let list = []; if (!isWorld(map)) try { list = (await api('/api/rooms?state=finished&kind=bots&limit=50&map=' + map)).rooms; } catch { /* the photograph stays */ }
  const fits = r => r.turns >= 12 && r.turns <= 90, pool = list.filter(r => r.mode === mode && fits(r)), from = pool.length ? pool : list.filter(fits);
  for (let n = 0; n < 3 && from.length && playing === want; n++) {
    const r = from.splice(Math.floor(Math.random() * from.length), 1)[0], f = el('iframe'); f.src = '/' + r.id + '?film&sim=1'; f.title = $t`Computerspieler auf dieser Karte`; f.tabIndex = -1; frame.sim.append(f);
    for (let k = 0; k < 140 && playing === want; k++) {
      await new Promise(done => setTimeout(done, 250));
      let state; try { state = f.contentWindow.bollwerk?.state; } catch { break; }
      if (state?.tape && f.contentWindow.bollwerk.sim?.ready) { f.classList.add('on'); setTimeout(() => { if (playing === want) f.contentWindow?.bollwerk?.sim?.play(); }, 1300); return; }
    }
    f.remove();
  }
}
/** the film lies over its place */
function overMap() {
  if (!film || !frame.map) return;
  const r = frame.map.getBoundingClientRect();
  Object.assign(film.el.style, { position: 'absolute', inset: 'auto', left: r.left + scrollX + 'px', top: r.top + scrollY + 'px', width: r.width + 'px', height: r.height + 'px', zIndex: 2 });
  film.size?.();
}
addEventListener('resize', () => requestAnimationFrame(overMap));
const frame = {};
function build() {
  const home = el('a', 'home', '‹ ' + $t`Kaiserfall`); home.href = '/';
  frame.board = el('img'); frame.board.alt = ''; frame.name = el('div', 'map-name');
  for (const k of ['state', 'who', 'chat', 'game', 'foot']) frame[k] = el('section', k);
  frame.game.className = 'settings'; frame.speak = speak(); frame.chat.append(talk, frame.speak);
  clear(page).append(el('div', 'lead', null, [home, el('header', null, null, [frame.title = el('h1')]), frame.tools = el('div', 'lead-tools'), frame.go = el('div', 'lead-go')]),      // home │ the war │ friends, sound, language, one's name │ the start
    el('div', 'halves', null, [
      el('div', 'left', null, [el('div', 'scene-card', null, [el('div', 'screen', null, [frame.map = el('figure', 'map', null, [frame.board, frame.name, frame.sim = el('div', 'sim')])]), frame.lage = el('section', 'lage')]), frame.maps = el('nav', 'strip')]),
      el('div', 'side', null, [el('div', 'panel', null, [el('div', 'top about', null, [frame.state, frame.entry = el('div', 'entry')]), frame.who, frame.game, frame.foot])])]),
    el('div', 'below', null, [frame.odds = el('section', 'odds'), frame.chat]));       // the screen, in one frame with how things stand, and the maps │ the room: its name, who may come, the players, the rules as tiles, the start; under them who wins on this map │ the talk
  corner(frame.tools); frame.all = el('div', 'chooser all');
  frame.maps.setAttribute('aria-label', $t`Alle Karten`); new ResizeObserver(overMap).observe(frame.map);
}
/** all maps in a window over the page, each with its picture, its years and how often one has played it */
function everyMap(all, now, name, take) {
  const box = el('dialog', 'account-box maps-box'), shut = el('button', 'shut', '×'); shut.type = 'button'; shut.setAttribute('aria-label', $t`Schließen`); shut.onclick = () => box.close();
  const tile = x => {
    const wild = x.id === WILD, t = played && times(x.id), o = el('button', wild ? 'world' : '', null, [el(wild ? 'i' : 'img', wild ? 'planet' : ''), el('span', null, null, [el('b', null, name(x)), el('small', null, null, [wild ? $t`Jedes Mal eine neue Karte` : SCENE[x.id].years || years($t(x.dates)), t && !wild ? el('em', null, $t`${t}× gespielt`) : ''])])]);
    if (wild) o.firstChild.style.backgroundImage = `url(${photo(WILD, true)})`; else { o.firstChild.alt = ''; aim(o.firstChild, x.id, { bottom: .27 }); }
    o.type = 'button'; o.title = SCENE[x.id].line || ''; o.onclick = () => { box.close(); take(x); }; if (x.id === now) o.setAttribute('aria-current', 'true'); return o;
  };
  box.setAttribute('aria-label', $t`Alle Karten`); box.append(el('header', null, null, [el('h2', null, $t`Alle Karten`), shut]), ...[false, true].flatMap(made => [made && divide(), el('div', 'maps', null, all.filter(x => !!SCENE[x.id].fiction === made).sort((a, b) => (b.id === WILD) - (a.id === WILD)).map(tile))]).filter(Boolean));
  box.onclick = e => { if (e.target === box) box.close(); }; box.onclose = () => box.remove(); document.body.append(box); box.showModal(); box.querySelector('[aria-current]')?.focus();
}
/** under the screen one row: three maps, the one that is played lit, and beside them the list of all and the dice */
function strip() {
  const now = kindred(room.map), all = LIST.filter(x => SCENE[x.id]), at = all.findIndex(x => x.id === now), name = x => SCENE[x.id].title || $t(x.title), can = leads();
  const take = x => { if (x.id === WILD) { unfolded = ''; return another(); } if (x.id === room.map) return fold(''); unfolded = ''; setup({ map: x.id, mode: x.sides ? room.mode : 'random' }); };
  const card = (x, place) => {
    const t = played && times(x.id), img = el('img'), o = el('button', null, null, [img, el('b', null, name(x)), el('span', 'line', SCENE[x.id].line || ''), el('small', null, [SCENE[x.id].years || years($t(x.dates)), t === null ? '' : t ? $t`${t}× gespielt` : $t`Neu`].filter(Boolean).join(' · '))]);
    img.alt = ''; aim(img, x.id, place); o.title = SCENE[x.id].line || ''; o.type = 'button'; o.onclick = () => take(x); return o;
  };
  const bar = frame.all, way = (key, art, label, act) => { const b = el('button', 'way', null, [el('span', null, label)]); b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${art}</svg>`); b.type = 'button'; b.disabled = !can; b.dataset.key = key; b.onclick = act; return b; };
  const every = way('maps', '<path d="M4 5h6v6H4zM14 5h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>', $t`Alle Karten`, () => everyMap(all, now, name, take)); every.setAttribute('aria-haspopup', 'dialog');
  const wild = now === WILD, others = all.filter(x => x.id !== now), dice = way('mapdice', '<rect x="4" y="4" width="16" height="16" rx="3.500"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/>', wild ? $t`Neu würfeln` : $t`Würfeln§Karte`, () => wild ? another() : take(others[Math.floor(Math.random() * others.length)])); dice.disabled ||= drawing;      // on a world drawn by chance it draws the next world, not some other map
  bar.replaceChildren(every, dice);
  // three stand there in their own order, the played one among them
  const MOST = 3, from = Math.max(0, Math.min(all.length - MOST, at - 1));
  const rows = all.slice(from, from + MOST).map(x => { const o = card(x, { bottom: .3 }); o.dataset.key = 'near' + x.id; o.disabled = !can; if (x.id === now) o.setAttribute('aria-current', 'true'); return o; });
  frame.maps.replaceChildren(el('div', 'near', null, rows), bar);      // one row: three maps, then the list of all and the dice
}
/** a world drawn by chance has a name of its own, and a button for another one */
async function worldName(when) {
  const id = room.map, map = await loadMap(id); if (!map || room.map !== id) return;
  const roll = el('button', 'roll', null, [el('span', null, drawing ? $t`Einen Moment …` : $t`Neu würfeln`)]); roll.type = 'button'; roll.disabled = drawing; roll.dataset.key = 'roll'; roll.onclick = another; roll.title = $t`Eine andere Welt auswürfeln`;
  roll.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.500"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/></svg>');
  frame.name.replaceChildren(el('h2', null, $t(map.title)), el('span', null, [when, $t`${map.terr.length} Länder`, $t`${map.continents.length} Kontinente`].filter(Boolean).join(' · ')), leads() ? roll : '');
}
let shown = '';
/** the war's painting under its film and behind the page */
function board() {
  const id = kindred(room.map), art = SCENE[id];
  if (id === shown) return;
  shown = id; const painting = `/story/${id}/img/${art.picture}.webp`;
  document.body.style.setProperty('--art', `url(${painting})`); frame.board.src = painting; frame.board.style.objectPosition = art.focus;
}
function draw() {
  if (carried?.ghost) { late = true; return; }
  const focus = document.activeElement?.dataset?.key, c = conf(), guests = people(), m = LIST.find(x => x.id === kindred(room.map)) || LIST[0];
  if (room.mode === 'scenario' && sidesFor !== room.map) { const map = room.map; sidesOf(map).then(x => { sides = x; sidesFor = map; draw(); }).catch(() => {}); }
  const table = lineup().filter(x => !x.neutral), war = room.mode === 'scenario', teams = !war || !!c.sides;
  const self = table.findIndex(x => x.person && x.person.seat === seat); if (self > 0) table.unshift(...table.splice(self, 1));      // who looks stands first
  if (war && teams) table.sort((a, b) => (a.team ?? 9) - (b.team ?? 9));
  const vacant = table.filter(x => x.free).length, taken = table.length - vacant, all = against(table) < 2, enough = war ? !all : against(table.filter(x => !x.free)) > 1, waits = c.kind === 'turn' && vacant > 0;
  const count = war && teams ? versus([...Array(c.sides).keys()].map(t => table.filter(x => x.team === t).length)) : war ? '' : $t`${taken} von ${c.max}`;
  clear(frame.state).append(el('i', 'pulse'), invite(), seat === 0 ? '' : el('span', null, seat === null ? $t`Du bist eingeladen` : $t`${$name(guests[0].name)} bereitet das Spiel vor`));
  if (count) frame.state.title = count; else frame.state.removeAttribute('title');
  const free = war || c.chairs ? 0 : Math.max(0, c.max - table.length);
  frame.entry.replaceChildren(...(seat === null ? [] : [open()]));
  clear(frame.who).append(
    beginning(m),
    el('ul', null, null, [...table, ...Array(free).fill(null)].flatMap((x, i, all) => (war && teams && (!i || all[i - 1].team !== x.team) ? [union(x.team), place(x, i)] : [place(x, i)]))),
    leads() && !war && c.max < 6 ? more() : '',
    seat === null ? comeIn() : '');
  frame.speak.hidden = seat === null; company(); tint(table);
  frame.who.classList.toggle('teams', teams); frame.who.classList.toggle('war', war);
  if (gone) frame.who.append(el('p', 'full', $t`Dein Platz wurde freigegeben.`));
  document.documentElement.dataset.theme = kindred(room.map);      // its material: frames and colours (themes.css)
  const scene = SCENE[kindred(room.map)], when = scene?.years || (m.dates ? years($t(m.dates)) : '');
  // the war stands above; the room's name, by which one finds it in the list, at the head of the players
  frame.title.textContent = scene?.title || $t(m.title); document.title = frame.title.textContent + ' · ' + $t`Kaiserfall`;
  clear(frame.name).append(el('h2', null, scene?.title || $t(m.title)), el('span', null, [when, $t`${m.regions} Länder`].filter(Boolean).join(' · '))); if (isWorld(room.map)) worldName(when); strip();
  clear(frame.game).append(
    el('h2', null, $t`Regeln`),
    pace(), bonuses(c.levy || 0, c.growth ?? FORMER.growth, c.cards ?? FORMER.cards), clock());      // how one plays, what it brings, how long one has
  clear(frame.foot); clear(frame.go);
  if (said) { const p = el('p', 'said', said); p.setAttribute('role', 'alert'); frame.foot.append(p); }
  if (seat === 0) { // the start: on a wide screen at the top right, on a phone under the rules (tisch.css)
    const start = key => { const go = el('button', 'primary start', $t`Spiel starten`); go.type = 'button'; go.dataset.key = key; go.disabled = !enough; go.onclick = ask; if (!enough) go.title = $t`Es fehlt noch ein Gegner.`; return go; };
    // by field post nobody has to sit and wait: the game begins by itself when the last free place is taken
    if (waits) {
      const wait = key => { const b = el('button', 'primary start', c.auto ? $t`Wartet auf Spieler` : $t`Auf Spieler warten`); b.type = 'button'; b.dataset.key = key; b.disabled = !!c.auto || all; b.onclick = () => setup({ auto: true }); return b; };
      const now = el('button', 'sooner', $t`Jetzt starten`), stop = el('button', 'sooner', $t`Nicht mehr warten`), home = el('button', 'sooner', $t`Zum Hauptmenü`); now.type = stop.type = home.type = 'button'; now.dataset.key = 'now'; stop.dataset.key = 'stop';
      now.disabled = !enough; now.onclick = ask; stop.onclick = () => setup({ auto: false }); home.onclick = () => { going = true; location.href = '/'; };
      frame.go.append(wait('go')); frame.foot.append(el('p', null, c.auto ? $t`Du kannst die Seite schließen. Sobald ${vacant} {0|Spieler|Spieler} beigetreten {0|ist|sind}, beginnt die Partie von selbst, und du findest sie unter „Fortsetzen“.` : $t`${vacant} {0|Platz wartet|Plätze warten} auf Spieler.`), wait('go2'), el('div', 'ways-out', null, c.auto ? [home, stop] : [now]));
    } else { frame.foot.append(enough ? '' : el('p', null, $t`Es fehlt noch ein Gegner.`)); frame.go.append(start('go')); frame.foot.append(start('go2')); } }
  else if (seat !== null) { const out = el('button', null, $t`Tisch verlassen`); out.type = 'button'; out.dataset.key = 'out'; out.onclick = async () => { await api('/api/rooms/' + here.id + '/setup', { leave: true }).catch(() => {}); forget(here.id); client.stop(); location.href = '/'; }; frame.foot.append(el('p', null, c.auto ? $t`Die Partie beginnt von selbst, sobald alle Plätze besetzt sind.` : $t`${$name(guests[0].name)} startet das Spiel.`), out); }
  if (focus) document.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  board(); situation(); odds(); showFilm(); requestAnimationFrame(overMap);
}

try {
  await join(here.code ? { code: here.code } : { account: true });
  if (!conf().lobby) onward();
  else {
    build(); cameByFilm(); draw();
    // "Erneut spielen" after a game against computers: the same once more, nobody to wait for
    if (new URLSearchParams(location.search).has('go') && seat === 0 && people().length === 1) { history.replaceState(null, '', location.pathname); try { await api('/api/rooms/' + here.id + '/start', { seats: await seats() }); onward(); } catch { /* then by hand */ } }
  }
} catch (e) { console.error(e); clear(page).append(el('h1', null, title), el('p', null, $t`Dieses Spiel ist gerade nicht erreichbar.`)); }
