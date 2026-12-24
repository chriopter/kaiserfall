// system.js -- the operator's page: is everything well, and if not, where. Nothing on it is folded away
//
//   index.html (the page's frame, there at once) ─▶ the last answer of this tab, if any ─▶ GET /api/status, 10 s after the last
//     ─▶ the map (flow.js) and what needs attention ─ the machine ─ the games ─ the computer players ─ the database
//   A part that fails says so in its own place. No answer: the last one stays, a line tells since when.
import { $, el, href, fmtDur, mapName } from '/site/site.js?v=15';
import { BOTS } from '/site/bots.js?v=7';
import { makeMap } from '/system/flow.js?v=11';
import { num, big, size, bytes, percent, clock, span, level, light, bar, curve, card } from '/system/parts.js?v=6';

const EVERY = 10000, PATIENCE = 30000, KEPT = 'kaiserfall.system';
const days = t => new Date(t * 1000).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
const sum = list => list.reduce((a, b) => a + b, 0);
for (const a of document.querySelectorAll('.hero nav a')) a.href = href(a.getAttribute('href'));

// === what needs attention ===
const label = name => name.split(' (')[0];
function troubles(d) {
  const { host: h, budget: b, backup } = d, out = d.services.filter(s => s.state === 'warn' || s.state === 'down').map(s => [s.state === 'down' ? 'bad' : 'warn', label(s.name), s.detail]);
  const full = (name, x) => { if (x >= .95) out.push(['warn', name, percent(x) + ' belegt']); };
  full('Arbeitsspeicher', h.memory_total ? 1 - h.memory_available / h.memory_total : 0); full('Festplatte', h.disk_total ? 1 - h.disk_free / h.disk_total : 0);
  full('Speicher der Website', d.container.memory_bytes / d.container.memory_max || 0);
  if (d.referee?.unchecked_rooms && !out.some(x => x[1] === 'Schiedsrichter')) out.push(['warn', 'Schiedsrichter', num(d.referee.unchecked_rooms) + ' Partien laufen ungeprüft']);
  if (backup?.t && d.now - backup.t > 129600) out.push(['warn', 'Sicherung', 'zuletzt vor ' + span(d.now - backup.t)]);
  if (!b.max_bytes) out.push(['warn', 'Datenbank', 'ohne Obergrenze']);
  return out;
}
function news(host, d) {
  const bad = troubles(d), errors = d.errors.slice().reverse(), up = d.services.filter(s => s.state === 'ok').length, v = d.versions;
  const state = bad.some(x => x[0] === 'bad') ? 'bad' : bad.length || errors.length ? 'warn' : 'ok';
  const fact = (k, text) => el('div', null, null, [el('span', null, k), el('b', null, text)]);
  host.dataset.state = state;
  host.replaceChildren(
    el('h3', null, null, [light(state), bad.length ? (bad.length === 1 ? '1 Hinweis' : bad.length + ' Hinweise') : 'Alles läuft', el('small', null, up + ' von ' + d.services.length + ' Diensten')]),
    ...bad.map(([s, name, text]) => { const n = el('p', 'trouble', null, [el('b', null, name), text]); n.dataset.state = s; return n; }),
    el('h4', null, 'Fehler'),
    errors.length ? el('ol', null, null, errors.map(e => el('li', null, null, [el('time', null, (d.now - e.t > 43200 ? days(e.t) + ' ' : '') + clock(e.t)), e.text]))) : el('p', 'good', 'Keine seit dem Start'),
    el('div', 'facts', null, [fact('Läuft seit', fmtDur(d.uptime_s * 1000)), fact('Version', v.site ? v.site.rev : '–'), fact('Regelkern', v.core?.sha.slice(0, 7) || '–')]));
}

// === the machine ===
function machine(host, d) {
  const { host: h, rates: r, flush: f, history: past } = d, busy = r.host_cores_busy, share = busy === null ? null : busy / h.cores, used = h.memory_total - h.memory_available;
  const total = h.disk_total || null, free = h.disk_free ?? f.disk_free_bytes, filled = total ? 1 - free / total : null;
  const hours = past?.t?.length > 1 ? past.t.at(-1) - past.t[0] : 0;
  $('span').textContent = hours > 82800 ? 'Verläufe: 24 Stunden' : hours ? 'Verläufe seit ' + clock(past.t[0]) : '';
  host.replaceChildren(
    card('Prozessor', { state: level(share), value: num(busy, 1), unit: 'von ' + h.cores + ' Kernen', note: h.load ? 'Last ' + h.load.map(x => num(x, 1)).join(' · ') : '' }, bar(share), curve(past, 'cpu', { say: percent })),
    card('Arbeitsspeicher', { state: level(used / h.memory_total), value: size(used)[0], unit: 'von ' + bytes(h.memory_total), note: bytes(h.memory_available) + ' frei' }, bar(used / h.memory_total), curve(past, 'ram', { say: bytes })),
    card('Festplatte', { state: total ? level(filled) : 'ok', value: size(free)[0], unit: size(free)[1] + ' frei' + (total ? ' von ' + bytes(total) : ''), note: total ? percent(filled) + ' belegt' : '' }, total ? bar(filled) : null, curve(past, 'disk', { say: bytes, floor: false })),
    card('Anfragen', { state: 'ok', value: num(r.requests_per_s, 1), unit: 'pro Sekunde', note: num(d.rooms.waiting_readers) + ' warten auf Neues' }, curve(past, 'requests')));
}

// === the games ===
const STATES = [['running', 'laufen'], ['waiting', 'warten'], ['paused', 'pausiert'], ['finished', 'beendet']];
function split(name, by) {
  const all = sum(STATES.map(s => by[s[0]] || 0));
  return el('div', 'split', null, [el('h4', null, null, [name, el('b', null, num(all))]),
    el('div', 'parts', null, STATES.filter(s => by[s[0]]).map(s => { const n = el('i'); n.dataset.part = s[0]; n.style.flexGrow = by[s[0]]; return n; })),
    el('p', null, null, STATES.map(s => { const n = el('span', null, null, [el('i'), el('b', null, num(by[s[0]] || 0)), ' ' + s[1]]); n.dataset.part = s[0]; return n; }))]);
}
function games(host, d) {
  const { rooms: m, flush: f, history: past, arena } = d, people = {}, bots = {};
  for (const k of m.by_kind) { const to = k.kind === 'bots' ? bots : people; to[k.state] = (to[k.state] || 0) + k.n; }
  const ended = Math.max(0, (bots.running || 0) - arena.rooms_running);        // over, only not written yet
  bots.running = (bots.running || 0) - ended; bots.finished = (bots.finished || 0) + ended;
  host.replaceChildren(
    card('Alle Partien', { cls: 'wide' }, split('Menschen', people), split('Computer zum Zuschauen', bots)),
    card('Partien mit Menschen', { value: num(people.running || 0), unit: 'laufen', note: m.today_people === undefined ? '' : num(m.today_people) + ' in 24 h begonnen' }, curve(past, 'people')),
    card('Spieler', { value: num(f.present_seats), unit: 'am Tisch', note: num(m.chat.total) + ' Nachrichten · ' + num(m.calls.today) + ' Anrufe heute' }, curve(past, 'players')),
    card('Zuschauer', { value: num(m.watchers), unit: 'sehen zu', note: num(m.today) + ' Partien in 24 h' }, curve(past, 'watchers')));
}

// === the last rounds ===
const HOW = { waiting: ['warn', 'wartet'], running: ['ok', 'läuft'], paused: ['off', 'pausiert'], finished: ['off', 'beendet'] };
/** the last rounds and tutorials people began: asked apart from the rest, for an admin's session only */
async function rounds() {
  const host = $('rounds'); let d;
  try { const r = await fetch('/api/account/rounds', { headers: { 'X-Bollwerk': '1' } }); if (!r.ok) throw 0; d = await r.json(); } catch { host.replaceChildren(el('p', 'broken', 'Dieser Abschnitt ist gerade nicht lesbar.')); return; }
  host.replaceChildren(...d.rounds.map(r => {
    if (r.map === 'tutorial') {
      const at = new Date(r.started * 1000), day = at.toDateString() === new Date().toDateString() ? '' : days(r.started) + ' ', gone = r.state === 'running' && Date.now() / 1000 - r.updated > 600, row = el('a'); row.href = '/play?map=tutorial';
      row.append(el('time', null, day + at.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })), el('b', null, 'Tutorial'), el('span', null, r.name), el('small', null, ''), el('small', null, 'Schritt ' + r.step + ' von ' + r.steps), el('small', null, fmtDur((r.updated - r.started) * 1000)),
        el('em', null, null, r.state === 'done' ? [light('ok'), 'geschafft'] : r.state === 'skipped' ? [light('off'), 'übersprungen'] : gone ? [light('off'), 'abgebrochen'] : [light('ok'), 'läuft']));
      return row;
    }
    const people = r.seats.filter(s => s.kind === 'human'), cpus = r.seats.filter(s => s.kind !== 'human' && s.kind !== 'neutral').length, won = r.seats.find(s => s.seat === r.winner), how = HOW[r.state] || HOW.finished;
    const a = el('a'); a.href = '/' + r.id;
    const at = new Date(r.started * 1000), day = at.toDateString() === new Date().toDateString() ? '' : days(r.started) + ' ';
    a.append(el('time', null, day + at.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })), el('b', null, mapName(r.map)), el('span', null, people.map(s => s.name).join(', ')), el('small', null, cpus ? cpus + ' CPU' : ''),
      el('small', null, [r.kind === 'turn' ? 'Feldpost' : 'Live', r.public ? 'öffentlich' : 'privat'].join(' · ')), el('small', null, r.turns + ' Züge · ' + fmtDur(((r.ended || r.updated) - r.started) * 1000)), el('em', null, null, [light(how[0]), won ? 'Sieg: ' + won.name : how[1]]));
    return a;
  }));
  if (!d.rounds.length) host.replaceChildren(el('p', null, 'Noch keine.'));
}
rounds(); setInterval(() => { if (!document.hidden) rounds(); }, 30000);

// === the computer players ===
const VERDICT = { fair: ['ok', 'fair'], auffaellig: ['warn', 'auffällig'], krass: ['bad', 'stark auffällig'], offen: ['off', 'zu wenig Spiele'] };
const WHY = { kurz: 'sehr kurz', lang: 'sehr lang', viele_tausche: 'viele Kartentausche', wenige_tausche: 'wenige Kartentausche' };
const missing = (name, text) => card(name, { state: 'off', note: text });
/** a card that fails leaves the others standing */
const safe = (name, make) => { try { return make(); } catch (e) { console.error(name, e); return missing(name, 'Gerade nicht lesbar'); } };
function seats(list) {
  if (!list) return missing('Siege nach Platz', 'nicht lesbar'); if (!list.length) return missing('Siege nach Platz', 'Noch keine Meldung der Arena');
  return card('Siege nach Platz', { cls: 'wide', note: 'Anteil je Sitzplatz, 7 Tage' }, ...list.map(f => {
    const v = VERDICT[f.verdict] || VERDICT.offen, verdict = el('span', 'verdict', null, [light(v[0]), v[1]]);
    verdict.title = 'Größte Abweichung ' + num(f.deviation, 2) + ' Punkte (±' + num(f.margin, 2) + ') aus ' + big(f.games) + ' Spielen';
    return el('div', 'seats', null, [el('h4', null, null, [f.players + ' Spieler', f.map === 'welt' ? '' : ' · ' + mapName(f.map), el('small', null, 'ø ' + num(f.mean_turns, 1) + ' Züge'), verdict]),
      el('div', 'shares', null, f.shares.map((x, i) => { const n = el('i', null, num(x, 1)); n.style.flexGrow = x; n.style.setProperty('--c', `var(--bw-p${i + 1})`); n.title = 'Platz ' + (i + 1) + ': ' + num(x, 2) + ' % (gleich wären ' + num(f.even, 1) + ' %)'; return n; })),
      el('div', 'lamps', null, f.days.map(x => { const w = VERDICT[x.verdict] || VERDICT.offen, n = light(w[0]); n.title = x.day.split('-').reverse().join('.') + ': ' + w[1]; return n; }))]);
  }));
}
function cup(c) {
  const rows = (c?.four || []).map(([net, n, wins]) => [BOTS.find(b => b.id === net || b.net === net)?.name || net, n ? wins / n : 0, n]).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return missing('Turnier', c ? 'Noch keine Partien' : 'nicht lesbar');
  const most = Math.max(.5, rows[0][1]);
  return card('Turnier', { state: 'ok', note: 'Siege am Vierertisch · Strich: 25 %' }, el('div', 'ranks', null, rows.map(([name, x, n]) => {
    const line = el('span', null, null, [el('i')]); line.firstChild.style.width = 100 * x / most + '%'; line.style.setProperty('--even', 25 / most + '%');
    const row = el('div', null, null, [el('b', null, name), line, el('em', null, percent(x))]); row.title = num(n) + ' Partien'; return row;
  })));
}
function odd(u) {
  if (!u) return missing('Ungewöhnliche Partien', 'nicht lesbar'); if (!u.games.length) return missing('Ungewöhnliche Partien', 'Noch keine Meldung der Arena');
  return card('Ungewöhnliche Partien', { cls: 'wide', note: 'Letzte fünf Minuten, ' + clock(u.windows[0].t) }, el('ol', 'odd', null, u.games.slice(0, 7).map(g => {
    const n = el('li', null, null, [el('b', null, num(g.turns)), ' Züge', el('span', null, (WHY[g.why] || g.why || '') + (g.least_seat ? ', seltener Platz' : '')), el('em', null, 'Platz ' + (g.winner + 1) + ' von ' + g.players + ' gewinnt')]);
    n.title = 'Startwert ' + g.seed + ' · Wert ' + num(g.score, 2); return n;
  })));
}
function arena(d) {
  const a = d.bots;
  return a ? card('Arena', { state: a.stale ? 'warn' : a.state === 'running' ? 'ok' : 'off', value: num(a.stale ? null : a.rate, 1), unit: 'Spiele/s', note: big(a.today) + ' heute · ' + big(a.games) + ' insgesamt' }, curve(d.history, 'sims'),
      el('div', 'facts', null, a.by_players.map(p => el('div', null, null, [el('span', null, p.players + ' Spieler'), el('b', null, big(p.games))])))) : missing('Arena', 'Keine Meldung');
}
function bots(host, d) {
  host.replaceChildren(safe('Arena', () => arena(d)), safe('Siege nach Platz', () => seats(d.fairness)), safe('Turnier', () => cup(d.cup)), safe('Ungewöhnliche Partien', () => odd(d.unusual)));
}

// === the database ===
const TABLES = { arena_games: 'Ungewöhnliche Partien', log: 'Partieverläufe', snapshots: 'Spielstände', bot_games: 'Computerpartien', seats: 'Sitzplätze', rooms: 'Räume', bot_stats: 'Computerstatistik', arena_days: 'Arena je Tag',
  referee: 'Schiedsrichter', accounts: 'Konten', tickets: 'Meldungen', seat_tokens: 'Sitzschlüssel', account_credentials: 'Passkeys', account_sessions: 'Sitzungen', friend_invites: 'Einladungen', account_seats: 'Plätze der Konten', arena_runs: 'Arenaläufe',
  friends: 'Freunde', bot_ratings: 'Wertungen', meta: 'Merkposten', arena_cum: 'Arenasummen', account_days: 'Konten je Tag', account_challenges: 'Anmeldungen' };
function store(host, d) {
  const { budget: b, flush: f, history: past, backup } = d, list = d.tables || [], most = Math.max(1, ...list.map(t => t.bytes || 0)), used = b.used_bytes / b.max_bytes;
  const walls = list.slice(0, 8).map(t => {
    const wall = el('span', 'wall', null, [el('i')]); wall.firstChild.style.width = 100 * (t.bytes || 0) / most + '%';
    const n = el('div', null, null, [el('b', null, TABLES[t.name] || t.name), wall, el('em', null, bytes(t.bytes)), el('small', null, big(t.rows) + (t.rows === 1 ? ' Zeile' : ' Zeilen'))]); n.title = t.name; return n;
  });
  host.replaceChildren(
    card('Tabellen', { cls: 'wide', note: list.length ? (d.tables_at ? 'Gezählt um ' + clock(d.tables_at) : '') : 'Wird gerade gezählt …' }, el('div', 'walls', null, walls),
      list.length > 8 ? el('p', 'small-tables', null, list.slice(8).map(t => el('span', null, null, [TABLES[t.name] || t.name, el('b', null, big(t.rows))]))) : null),
    card('Größe', { state: level(used), value: size(b.used_bytes)[0], unit: size(b.used_bytes)[1] + ' von ' + bytes(b.max_bytes), note: 'Datei ' + bytes(f.db_file_bytes) + ' · Journal ' + bytes(f.wal_bytes) }, bar(used), curve(past, 'db', { say: bytes, floor: false })),
    card('Schreiben', { state: 'ok', value: num(f.hour_commits), unit: 'Mal pro Stunde', note: num(f.hour_rows) + ' Zeilen · ' + bytes(f.hour_bytes) }, curve(past, 'rows', { say: v => num(v) + ' Zeilen/min' })),
    backup?.t ? card('Letzte Sicherung', { state: d.now - backup.t > 129600 ? 'warn' : 'ok', value: clock(backup.t), unit: 'am ' + days(backup.t), note: bytes(backup.bytes) + ' · ' + num(backup.games) + ' Partien · ' + num(backup.moves) + ' Züge' })
      : missing('Letzte Sicherung', 'Noch keine Meldung'));
}

// === asking ===
let map = null, shown = null, waiting = 0, next = 0, failed = null;
const PARTS = [['map', (host, d) => { map ||= makeMap(host); map(d); }], ['news', news], ['machine', machine], ['games', games], ['bots', bots], ['store', store]];
function draw(d, at) {
  shown = { d, at };
  for (const [id, fn] of PARTS) {
    try { fn($(id), d); } catch (e) {
      console.error(id, e); if (id === 'map') map = null;
      $(id).replaceChildren(el('p', 'broken', 'Dieser Abschnitt ist gerade nicht lesbar.'));
    }
  }
}
function tell() {
  const now = Date.now(), slow = waiting && now - waiting > 3000, live = $('live'), note = $('notice'), state = failed ? 'bad' : slow || !shown ? 'warn' : $('news').dataset.state || 'off';
  const text = failed ? 'Keine Verbindung' : slow ? 'Server antwortet langsam · ' + span((now - waiting) / 1000) : !shown ? 'Lädt …' : 'Aktualisiert vor ' + span((now - shown.at) / 1000);
  live.replaceChildren(light(state), text);
  note.hidden = !failed;
  if (failed) note.textContent = failed.why + (shown ? ' Du siehst den Stand von ' + clock(shown.at / 1000, true) + '.' : '') + (waiting ? ' Neuer Versuch läuft …' : ' Neuer Versuch in ' + Math.max(0, Math.ceil((next - now) / 1000)) + ' s.');
  document.body.classList.toggle('stale', !!shown && (!!failed || now - shown.at > 60000));
}
async function ask() {
  if (waiting) return;
  waiting = Date.now();
  try {
    const r = await fetch('/api/status', { headers: { 'X-Bollwerk': '1' }, signal: AbortSignal.timeout(PATIENCE) });
    if (r.status === 403) { sessionStorage.removeItem(KEPT); return location.replace('/'); }
    if (!r.ok) throw Object.assign(new Error('status ' + r.status), { why: 'Der Server meldet Fehler ' + r.status + '.' });
    const d = await r.json();
    failed = null; draw(d, Date.now());
    try { sessionStorage.setItem(KEPT, JSON.stringify(shown)); } catch { /* not kept */ }
  } catch (e) {
    console.error(e);
    failed = { why: e.why || (e.name === 'TimeoutError' ? 'Der Server hat ' + PATIENCE / 1000 + ' Sekunden lang nicht geantwortet.' : navigator.onLine ? 'Der Server ist nicht erreichbar.' : 'Keine Internetverbindung.') };
  } finally { waiting = 0; next = Date.now() + EVERY; tell(); }
}
try { const kept = JSON.parse(sessionStorage.getItem(KEPT)); if (kept) draw(kept.d, kept.at); } catch { /* none */ }
ask();
setInterval(() => { if (document.hidden) return; if (!waiting && Date.now() >= next) ask(); tell(); }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() >= next) ask(); });
