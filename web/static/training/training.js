// training.js -- the CPU Coach: what the computer players do right now, and how good they are
//
//   the six faces, the chosen one's brain  ─▶ brain.js: his moves in a running room (/api/lobby), as they are made there
//   GET /api/arena/cup  ─▶ the cup (core/src/bin/cup.rs, played day and night): who beats whom in duels, and who wins most.
//                          Few games say little: they are shown as they are (3 von 5), not as a share
//                          its "learn": how far each has learnt from those games, against himself as he plays on the site
//   ?bot=<id> chooses; as long as nobody was chosen, the whole table is shown, seat after seat (brain.js)
//
// === the parts === the live game === the cup === the brain ===
import { $t, num, locale } from '/lang/t.js';
import { $, el, clear, api } from '/site/site.js?v=15';
import { BOTS, bot, face, level } from '/site/bots.js?v=6';
import { holdings, shareBar, balance } from '/lobby/share.js?v=6';
import { LIST } from '/maps/list.js';
import { loadMap } from '/maps/index.js';

// === the parts ===
const inline = $('training'), page = inline || $('page');
const about = el('p', 'coach-about', $t`Hier siehst du den sechs Computergegnern live beim Denken zu: was sie abwägen und wofür sie sich entscheiden. Darunter steht, wer im Dauerturnier wen schlägt und wer am meisten gewinnt.`);
const table = el('div', 'duels'), kinds = el('div', 'kinds'), said = el('div', 'cup-said');
const power = el('div', 'power'), six = el('div', 'six'), mind = el('div', 'mind'), contest = el('div', 'contest'), profile = el('div', 'profile'), fields = el('section', 'fields');
profile.hidden = true;
contest.append(el('section', null, null, [el('h3', null, $t`Leistung`), kinds]), el('section', null, null, [el('h3', null, $t`Duelle`), table]));
clear(page).append(el('div', 'head', null, [el('div', null, null, [el(inline ? 'h2' : 'h1', null, $t`CPU Coach`)])]), el('div', 'coach-top', null, [about, said]), six, profile, power, mind, contest, fields);
contest.hidden = fields.hidden = true;
let visible = false;
const big = n => num(Math.round(n));

// === the live game === the running room of computer players in which the chosen one sits; when it is over, the next
let room = null;
const fit = r => r.kind === 'bots' && r.state === 'running' && r.seats.every(s => s.kind === 'neutral' || bot(s.version));
const sits = (r, id) => r.seats.some(s => bot(s.version)?.id === id);
async function follow() {
  const rooms = (await api('/api/lobby')).rooms.filter(fit), wanted = r => !mine || sits(r, chosen);
  const now = room && rooms.find(r => r.id === room.id && wanted(r)) || rooms.filter(wanted).sort((a, b) => b.seats.length - a.seats.length || a.turns - b.turns)[0] || null;
  const moved = now?.id !== room?.id; room = now;
  if (moved) think(); else mark();
}

// === the cup ===
const FEW = 20;                      // below this many games a share would say more than is known
/** wins of games, as far as it can be told: {text, share (0 to 1, drawn to the middle while there are few games)} */
const told = (games, wins, even = .5) => ({ text: !games ? '–' : games < FEW ? $t`${wins} von ${games}` : Math.round(100 * wins / games) + ' %', share: (wins + even * 6) / (games + 6), few: games < FEW });
const ALONE = ['3', '4', '6'], ALLIED = ['2v2', '3v3'];      // the uneven tables (one against several) go one way only: they tell nothing
/** the strongest first, in the list and in the duels beside it: a line is the same player in both */
const byStrength = rows => { const of = b => { const r = rows.filter(x => x[1] === b.id && ALONE.includes(x[0])); return r.reduce((s, x) => s + x[4], 0) / (r.reduce((s, x) => s + x[3], 0) || 1); }; return [...BOTS].sort((a, b) => of(b) - of(a)); };
function duels(pairs, order) {
  const won = {};
  for (const [a, b, n, w] of pairs) { won[a + b] = [n, w]; won[b + a] = [n, n - w]; }
  const t = el('table', 'cross'), head = el('tr', null, null, [el('td')]), body = el('tbody');
  for (const b of order) { const th = el('th', null, null, [face(b)]); th.scope = 'col'; th.title = b.name; th.setAttribute('aria-label', $t`gegen ${b.name}`); head.append(th); }
  for (const a of order) {
    const name = el('th', null, null, [face(a), el('span', null, a.name)]), tr = el('tr', null, null, [name]); name.scope = 'row';
    for (const b of order) {
      const [n, w] = won[a.id + b.id] || [0, 0], r = told(n, w), td = el('td', null, a === b || !n ? '' : r.few ? w + ':' + (n - w) : Math.round(100 * w / n));
      if (a === b) td.className = 'self'; else if (n) { td.className = r.few ? 'few' : ''; td.title = $t`${a.name} gewinnt ${w} von ${n} gegen ${b.name}`; td.style.background = r.share > .5 ? `rgba(240,160,70,${((r.share - .5) * 1.1).toFixed(2)})` : `rgba(96,150,196,${((.5 - r.share) * 1.1).toFixed(2)})`; }
      tr.append(td);
    }
    body.append(tr);
  }
  t.append(el('caption', null, $t`Siege der Zeile gegen die Spalte`), el('thead', null, null, [head]), body);
  return t;
}
/** the one list: who wins most when everybody fights everybody, and with allies; how they play, counted in the same games; how they did
 *  against people (finished rooms, server.py met); below, for comparison, how people play */
function ranking(d) {
  const { rows } = d, of = (b, at) => { const r = rows.filter(x => x[1] === b.id && at.includes(x[0])), n = r.reduce((s, x) => s + x[3], 0), w = r.reduce((s, x) => s + x[4], 0); return { n, w, ...told(n, w) }; };
  const games = (n, w) => $t`${w} {0|Sieg|Siege} in ${n} {1|Partie|Partien}`, one = v => num(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const bar = r => { const i = el('i'), td = el('td', r.few ? 'few' : null, null, [el('span', 'part', r.text), el('span', 'track', null, [i])]); i.style.width = 100 * r.w / (r.n || 1) + '%'; td.title = games(r.n, r.w); return td; };
  const plain = (text, title, few) => { const td = el('td', few ? 'few' : null, null, [el('span', 'part', text)]); if (title) td.title = title; return td; };
  /** how somebody plays: [turns, lands, turns without any attack] */
  const pace = p => { const [n, lands, quiet] = p || [0, 0, 0], text = $t`in ${num(n)} Zügen`; return n < 100 ? [plain('–'), plain('–')] : [plain(one(lands / n), text), plain(Math.round(100 * quiet / n) + ' %', text)]; };
  const met = b => { const [, n, w] = (d.people || []).find(x => x[0] === b.id) || [0, 0, 0], r = told(n, w); return plain(r.text, n ? games(n, w) : '', r.few); };
  const th = (text, title) => { const n = el('th', null, text); n.scope = 'col'; if (title) n.title = title; return n; };
  const head = el('tr', null, null, [el('td'), el('td'), th($t`Jeder gegen jeden`), th($t`Im Team`), th($t`Länder je Zug`, $t`So viele Länder erobert er im Schnitt in einem Zug`), th($t`Ohne Angriff`, $t`Anteil der Züge, in denen er niemanden angreift`), th($t`Gegen Menschen`, $t`Echte Partien, die bis zum Sieger gespielt wurden`)]);
  const list = byStrength(rows).map((b, i) => { const name = el('th', null, null, [face(b), el('b', null, b.name)]); name.scope = 'row'; return el('tr', null, null, [el('td', 'place', i + 1), name, bar(of(b, ALONE)), bar(of(b, ALLIED)), ...pace((d.play || []).find(x => x[0] === b.id)?.slice(1)), met(b)]); });
  if (d.human?.[0] >= 100) { const name = el('th', null, null, [el('b', null, $t`Menschen`)]); name.scope = 'row'; name.colSpan = 2; list.push(el('tr', 'people', null, [name, plain(''), plain(''), ...pace(d.human), plain('')])); }
  return el('table', 'ladder', null, [el('thead', null, null, [head]), el('tbody', null, null, list)]);
}
/** every scenario the cup plays: how the six do where the lands are dealt, and how the sides of a war do from its own start */
const armies = new Map();              // map -> its sides, once loaded
async function scenarios(d) {
  const of = (list, map, who) => { const r = (list || []).find(x => x[0] === map && x[1] === who); return r ? told(r[2], r[3], .25) : told(0, 0); };
  const wars = LIST.filter(m => m.sides);
  await Promise.all(wars.filter(m => !armies.has(m.id)).map(async m => { try { armies.set(m.id, (await loadMap(m.id)).sides); } catch { /* shown without its sides */ } }));
  const head = el('tr', null, null, [el('th', null, $t`Szenario`), el('th', null, $t`Partien`), ...BOTS.map(b => { const th = el('th', 'one', null, [face(b)]); th.title = b.name; th.setAttribute('aria-label', b.name); return th; }), el('th', 'war', $t`Mächte ab Startaufstellung`)]);
  const rows = LIST.map(m => {
    const n = [...(d.maps || []).filter(x => x[0] === m.id), ...(d.sides || []).filter(x => x[0] === m.id)].reduce((s, x) => s + x[3], 0), six = BOTS.map(b => ({ b, r: of(d.maps, m.id, b.id) })), best = Math.max(...six.filter(x => !x.r.few).map(x => x.r.share));
    const name = el('th', null, $t(m.title)); name.scope = 'row';
    const sides = (armies.get(m.id) || []).map((s, i) => ({ s, r: of(d.sides, m.id, 's' + i) })).filter(x => !x.s.neutral && x.r.text !== '–').sort((a, b) => b.r.share - a.r.share);
    return el('tr', null, null, [name, el('td', 'count', n ? num(n) : '–'),
      ...six.map(({ b, r }) => { const td = el('td', 'one' + (r.few ? ' few' : r.share === best ? ' best' : ''), r.few ? '–' : r.text.replace(' %', '')); td.title = b.name + ': ' + r.text; return td; }),
      el('td', 'war', null, sides.filter(x => !x.r.few).map(({ s, r }) => { const i = el('i'); i.style.background = s.color; return el('span', null, null, [i, $t(s.name), el('b', null, r.text)]); }))]);
  });
  const t = el('table', null, null, [el('thead', null, null, [head]), el('tbody', null, null, rows)]);
  clear(fields).append(el('h3', null, $t`Szenarien`), el('p', null, $t`Siege in Prozent: die sechs, wenn jeder gegen jeden um zugeloste Länder spielt, und die Mächte, wenn der Krieg beginnt wie damals.`), el('div', 'wide', null, [t]));
  fields.hidden = false;
}
async function cup() {
  const [d, mass] = await Promise.all([api('/api/arena/cup'), api('/api/arena/recent').catch(() => null)]);
  if (!d || !d.games) return;
  const short = n => (n >= 1e6 ? num(n, { notation: 'compact', maximumFractionDigits: 2 }) : big(n));       // 1,2 Mrd. · 1.2bn · 12億
  clear(said).append(...[[mass?.games_total, $t`Spiele simuliert`, $t`Testspiele des klassischen Computerspielers, rund um die Uhr`], [mass?.rate, $t`pro Sekunde`, $t`So viele Testspiele laufen gerade je Sekunde`], [d.games, $t`Partien im Turnier`, $t`Die sechs gegeneinander`]]
    .filter(([n]) => n).map(([n, text, hint]) => { const f = el('div', 'figure', null, [el('b', null, short(n)), el('span', null, text)]); f.title = hint; return f; }));
  results = d; if (mine) portray();
  clear(table).append(duels(d.pairs, byStrength(d.rows)));
  clear(kinds).append(ranking(d));
  contest.hidden = false;
  scenarios(d);
}

// === the chosen one ===
/** what draws a net to an attack and what holds it back: it is asked about 170 attacks that were weighed in real games (samples.json, the
 *  inputs: brain.js SEES); how far its answer goes with each of these five things, the others being equal (least squares), measured
 *  in its answers' own spread. The six share one scale, so a bold one looks bold */
const DRIVES = [[$t`Übermacht`, x => x[3]], [$t`Kontinent`, x => Math.max(x[6], x[4] * x[5])], [$t`Schwacher Gegner`, x => x[38]], [$t`Gefahr ringsum`, x => (x[14] + x[15]) / 2], [$t`Schon etwas erobert`, x => x[18]]], FULL = .6;
/** for each column of `rows` how far y goes with it, per standard deviation of both */
function weigh(rows, y) {
  const n = rows.length, even = v => { const m = v.reduce((s, a) => s + a, 0) / n, d = Math.sqrt(v.reduce((s, a) => s + (a - m) ** 2, 0) / n) || 1; return v.map(a => (a - m) / d); };
  const cols = rows[0].map((_, k) => even(rows.map(r => r[k]))), goal = even(y), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0) / n;
  const m = cols.map((a, i) => [...cols.map((b, j) => dot(a, b) + (i === j ? .05 : 0)), dot(a, goal)]);
  m.forEach((row, i) => { const d = row[i]; row.forEach((_, k) => { row[k] /= d; }); m.forEach((other, j) => { if (j !== i) { const f = other[i]; other.forEach((_, k) => { other[k] -= f * row[k]; }); } }); });
  return m.map(row => row.at(-1));
}
let results = null, asking = '';
const drives = new Map();
let samples = null;
async function drivesOf(b) {
  if (!drives.has(b.id)) {
    const [{ parseNet, score }, text] = await Promise.all([import('/training/brain-net.js?v=5'), fetch('/nets/' + b.net + '.net').then(r => (r.ok ? r.text() : Promise.reject(new Error(b.net))))]);
    const net = parseNet(text), real = await (samples ||= fetch('/training/samples.json?v=3').then(r => r.json())), pulls = weigh(real.map(x => DRIVES.map(d => d[1](x))), real.map(x => score(net.attack, x.slice(0, net.attack.size[0]))));
    drives.set(b.id, { pulls: DRIVES.map(([name], i) => [name, pulls[i]]), net });
  }
  return drives.get(b.id);
}
/** how he has learnt: his pupil's wins against himself as he plays here, examination after examination; the line in the middle is even */
function progress(b) {
  const [, games, , ...marks] = (results?.learn || []).find(x => x[0] === b.id) || []; if (!games) return null;
  const NS = 'http://www.w3.org/2000/svg', make = (tag, at) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); return n; };
  const box = el('div', 'learnt', null, [el('span', null, $t`Lernt weiter: ${num(games)} {0|Partie|Partien}`)]); if (marks.length < 2) return box;
  const reach = Math.max(6, ...marks.map(m => Math.abs(m - 50))), x = i => 3 + 194 * i / (marks.length - 1), y = m => 22 - 18 * (m - 50) / reach, last = marks.at(-1);
  const g = make('svg', { viewBox: '0 0 200 44', role: 'img', 'aria-label': $t`Zuletzt ${num(last, { maximumFractionDigits: 1 })} % gegen sich selbst auf der Seite` });
  g.append(make('path', { d: 'M0 22H200', class: 'even' }), make('path', { d: marks.map((m, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(m).toFixed(1)).join(''), class: 'line' }), make('circle', { cx: x(marks.length - 1), cy: y(last), r: 2.6 }));
  box.append(g, el('span', null, $t`Zuletzt ${num(last, { maximumFractionDigits: 1 })} % gegen sich selbst auf der Seite`)); return box;
}
/** his character beyond his misses (core/src/net.rs Rule), in a sentence each; it wears off as the game goes on */
const manner = n => [n.shy && $t`Greift anfangs erst ab ${num(n.shy / 10)}-facher Übermacht an.`, n.wreck && $t`Bricht lieber fremde Kontinente auf.`,
  n.wall && $t`Nimmt lieber Kontinente ein und hält sie.`, n.rush && $t`Zieht nach einer Eroberung immer ganz nach.`].filter(Boolean).map(x => ' ' + x).join('');
async function portray() {
  profile.hidden = !mine; asking = ''; if (!mine) return;
  const b = bot(chosen), id = asking = b.id;
  const d = await drivesOf(b).catch(() => null); if (asking !== id || !mine) return;
  const mindOf = el('div', 'pulls', null, [el('h3', null, $t`Was ihn zum Angriff treibt`)]);
  if (b.id === 'juno' || b.id === 'nova') mindOf.firstChild.textContent = $t`Was sie zum Angriff treibt`;
  for (const [name, v] of d?.pulls || []) {
    const i = el('i', v < 0 ? 'less' : 'more'); i.style.width = Math.min(50, 50 * Math.abs(v) / FULL) + '%';
    const row = el('div', 'pull', null, [el('span', null, name), el('span', 'scale', null, [i])]); row.title = name + ': ' + (Math.abs(v) < .08 ? $t`fast egal` : v < 0 ? $t`bremst` : $t`reizt`); mindOf.append(row);
  }
  if (d) mindOf.append(el('p', 'rule', (d.net.miss ? $t`Wählt bei ${num(Math.round(d.net.miss / 10))} % der Entscheidungen absichtlich nicht das Beste.` + (d.net.quit >= 100 ? ' ' + $t`Nach einer Eroberung ist oft Schluss.` : '') : $t`Wählt immer das Beste.`) + manner(d.net)));
  const learnt = progress(b); if (learnt) mindOf.append(learnt);
  const won = el('div', 'record'), of = at => { const r = (results?.rows || []).filter(x => x[1] === b.id && at.includes(x[0])); return told(r.reduce((s, x) => s + x[3], 0), r.reduce((s, x) => s + x[4], 0)); };
  if (results) {
    const met = results.pairs.filter(x => x[0] === b.id || x[1] === b.id).map(([a, c, n, w]) => ({ o: bot(a === b.id ? c : a), n, w: a === b.id ? w : n - w })).filter(x => x.n >= 5).sort((x, y) => y.w / y.n - x.w / x.n);
    const figure = (big, text) => el('div', 'figure', null, [el('b', null, big), el('span', null, text)]), versus = (x, text) => el('div', 'figure', null, [el('b', null, null, [face(x.o), x.w + ':' + (x.n - x.w)]), el('span', null, text)]);
    won.append(figure(of(ALONE).text, $t`Siege jeder gegen jeden`), figure(of(['duel']).text, $t`Siege im Duell`));
    if (met.length && met[0].w * 2 > met[0].n) won.append(versus(met[0], $t`Lieblingsgegner ${met[0].o.name}`));
    const last = met.at(-1); if (last && last.w * 2 < last.n) won.append(versus(last, $t`Angstgegner ${last.o.name}`));
  }
  const back = el('button', 'to-live', $t`Zum Live-Spiel`); back.type = 'button'; back.onclick = live;
  clear(profile).append(el('div', 'self', null, [face(b), el('div', null, null, [el('b', null, b.name), el('small', null, b.title + ' · ' + b.trait), el('p', null, b.about)])]), mindOf, won, back);
}
/** back to the table that plays now */
function live() { mine = false; if (!brain) room = null; think(); follow(); }

// === the brain ===
const asked = bot(new URLSearchParams(location.search).get('bot'));
let brain = null, chosen = asked ? asked.id : '', mine = !!asked, shown = '';      // shown: whose turn the brain tells now
const inRoom = id => room && room.seats.find(s => bot(s.version)?.id === id);
const faces = new Map(), tableOf = el('div', 'at-table'), bench = el('div', 'bench');
for (const b of BOTS) {
  const n = el('button', null, null, [el('span', 'portrait', null, [face(b)]), el('b', null, null, [b.name, el('span', 'lands')]), level(b)]);
  n.type = 'button'; n.title = b.title; n.dataset.bot = b.id;
  n.onclick = () => { if (mine && chosen === b.id) return live(); chosen = b.id; mine = true; if (room && !sits(room, chosen)) room = null; think(); follow(); };
  faces.set(b.id, n);
}
six.setAttribute('role', 'group'); six.setAttribute('aria-label', $t`Wessen Gedanken?`);
/** who sits at the live table stands together, in the seats' colours, on one rail that leads into the game below; who is to
 *  move there glows; the others wait beside it */
let seated = '', parts = [];              // the room on show; its seats in the order of the faces
function mark() {
  const button = id => faces.get(id), at = room ? room.seats.map((s, i) => ({ ...s, i, b: bot(s.version) })).filter(s => s.b) : [];
  const teams = room?.config?.teams, order = teams ? [...at].sort((a, b) => teams[a.i] - teams[b.i] || a.i - b.i) : at, key = room ? room.id : '';
  if (key !== seated || !six.childElementCount) {
    seated = key; clear(tableOf); clear(bench);
    order.forEach((s, k) => { if (teams && k && teams[s.i] !== teams[order[k - 1].i]) tableOf.append(el('i', 'versus', $t`gegen`)); button(s.b.id).style.setProperty('--seat', s.color); tableOf.append(button(s.b.id)); });
    for (const b of BOTS) if (!tableOf.contains(button(b.id))) bench.append(button(b.id));
    tableOf.hidden = !at.length; bench.hidden = !bench.childElementCount;
    six.replaceChildren(tableOf, bench); clear(power);
    parts = room ? [...order.map(s => s.i), ...room.seats.map((_, i) => i).filter(i => !order.some(s => s.i === i))] : [];
    if (room) power.append(shareBar(parts.map(i => ({ color: room.seats[i].color, n: 1 }))));
  }
  // who holds how much of the world right now
  const held = room?.o ? holdings(room.o, room.seats) : null;
  if (held && power.firstChild) balance(power.firstChild, parts.map(i => held[i]));
  for (const [id, n] of faces) {
    const seat = inRoom(id), out = seat && room.alive && room.alive[room.seats.indexOf(seat)] === 0;
    n.setAttribute('aria-pressed', String(mine && id === chosen)); n.classList.toggle('shown', id === shown && (!mine || id === chosen));
    n.classList.toggle('moves', !!seat && room.turn?.seat === room.seats.indexOf(seat)); n.classList.toggle('out', held && seat ? !held[room.seats.indexOf(seat)] : !!out);
    n.querySelector('.lands').textContent = seat && held ? held[room.seats.indexOf(seat)] : '';
    n.title = [bot(id).title, seat ? room.turn?.seat === room.seats.indexOf(seat) ? $t`ist am Zug` : $t`spielt mit` : $t`wartet`].join(', ');
  }
}
/** the chosen one thinks, at the live table when he sits there; as long as nobody was chosen, all of them in turn */
const wish = () => ({ bot: mine ? chosen : '', room: room && (!mine || inRoom(chosen)) ? room.id : '' });
function think() {
  if (!mine) chosen = '';
  mark(); portray();
  if (brain) { const w = wish(); brain.select(w.bot, w.room); }
}
const near = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  near.disconnect();
  Promise.all([import('/training/brain.js?v=15'), first]).then(([m]) => { think(); brain = m.mountBrain(mind, { ...wish(), onShow: id => { shown = id; mark(); } }); }).catch(() => { mind.hidden = true; });
}, { rootMargin: '250px' });

// === the round ===
let busy = false, at = 0;
async function refresh() {
  if (busy) return;
  busy = true;
  await Promise.allSettled([follow(), Date.now() - at > 30000 ? cup().then(() => { at = Date.now(); }) : null]);
  busy = false;
}
const first = refresh();
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) refresh(); }).observe(page);
setInterval(() => { if (visible && !document.hidden) refresh(); }, 3000);
think();
near.observe(mind);
