// profil.js -- the profile page: a player's record, the own account, System › Konten
//
//   /profil/<nickname> or legacy ID ─▶ crest and name, four numbers, the last games (each leads to its recording, a
//                         running one into the room). Nothing private.
//                         The own profile also has: log out (top right), the passkeys and the devices (add, remove),
//                         log out everywhere, delete the account
//   /profil/              the own profile when logged in, else the way to log in
//   /profil/?konten=1     GET /api/account/system ─▶ System › Konten: accounts, passkeys, sessions, registrations per
//                         day, refused ceremonies; with an admin account's session the account list
//   every value reaches the page as text (el / textContent), never as HTML
import { $t, num, date, locale } from '/lang/t.js';
import { $, el, icon, clear, api, href, pct, fmtDate, mapName, tag, dot, nameOf, profileUrl, gameUrl, STATUS } from '/site/site.js?v=15';
import { languageButton } from '/lang/language.js?v=6';
import { surrender, openGames } from '/site/mygames.js?v=22';
import { crest, sign } from '/site/crest.js?v=2';

const page = $('page'), acct = window.bollwerkAccount, q = new URLSearchParams(location.search);
const segment = decodeURIComponent(location.pathname.split('/')[2] || '');
const nickname = segment && segment !== 'index.html' && !/^[a-z0-9]{12}$/.test(segment) ? segment.replace(/^@/, '') : '';
const id = /^[a-z0-9]{12}$/.test(segment) ? segment : (/^[a-z0-9]{12}$/.test(q.get('id') || '') ? q.get('id') : '');
const EMBED = document.documentElement.classList.contains('embedded');       // on the title page's tab: short (lobby/lobby.js)
const day = unix => date(unix, { day: '2-digit', month: '2-digit', year: 'numeric' });
/** heute, gestern, 3. Okt., 3. Okt. 2025 */
function when(unix) {
  const d = new Date(unix * 1000), now = new Date(), midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const ago = Math.ceil((midnight - d) / 86400000);
  return ago <= 0 ? $t`heute` : ago === 1 ? $t`gestern`
    : d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

function tile(k, v, s) { return el('div', 'pf-stat', null, [el('span', null, k), el('strong', null, v), s ? el('small', null, s) : null]); }
function table(heads, rows, empty) {
  if (!rows.length) return el('div', 'empty', empty);
  for (const row of rows) Array.from(row.cells).forEach((cell, i) => { cell.dataset.label = heads[i][0]; });
  return el('div', 'pf-scroll', null, [el('table', null, null, [
    el('thead', null, null, [el('tr', null, null, heads.map(h => el('th', h[1] || null, h[0])))]), el('tbody', null, null, rows)])]);
}
function button(text, fn, cls) { const b = el('button', cls || null, text); b.type = 'button'; b.onclick = () => fn(b); return b; }
function message() { const m = el('p', 'msg'); m.setAttribute('role', 'status'); return m; }
function say(m, text, bad) { m.className = 'msg' + (bad ? ' bad' : ''); m.textContent = text; }
/** a button that is only its sign; the label is read aloud and shown on hover */
function signButton(name, label, fn) {
  const b = button('', fn, 'pf-sign'); b.appendChild(sign(name)); b.title = label; b.setAttribute('aria-label', label);
  return b;
}

// === a profile ===
let drawn = 0;                                           // a slow answer never draws over a newer one
async function profile(pid) {
  const turn = ++drawn;
  let p;
  try { p = await api('/api/account/profile' + (nickname ? '?name=' + encodeURIComponent(nickname) : '/' + pid)); } catch (e) {
    if (turn === drawn) lost(e.status === 404 ? $t`Dieses Profil gibt es nicht.` : $t`Das Profil lässt sich gerade nicht laden.`);
    return;
  }
  // the own open games are the ones "Fortsetzen" offers, from the same place; what is left out there waits under "Mehr"
  if (acct?.me().user?.id === p.id) try {
    const open = (await openGames()).map(m => ({ ...m.room, ...p.rooms.find(r => r.id === m.id), state: m.room.state, seat: m.seat, my_turn: m.my_turn, won: null, going: true }));
    p.rooms = [...open, ...p.rooms.filter(r => !open.some(o => o.id === r.id))];
  } catch { /* the profile's own list, then */ }
  if (turn !== drawn) return;
  document.title = p.name + ' · ' + $t`Kaiserfall`;
  history.replaceState(null, '', href(profileUrl(p.name)) + location.hash);
  clear(page);
  const mine = acct?.me().user?.id === p.id;
  if (!EMBED) corner(mine);
  const since = new Date(p.since * 1000).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const line = el('p', 'pf-since', null, [p.admin ? el('b', null, $t`Betreiber`) : null, $t`dabei seit ${since}`]);
  page.appendChild(el('header', 'pf-head', null, [crest(p.id, p.name), el('div', null, null, [title(p, mine), line])]));
  if (EMBED) corner(mine);
  const fresh = mine && !p.rooms.length;
  if (fresh) { if (!EMBED) page.appendChild(el('p', 'pf-first', null, [play()])); }
  else {
    (EMBED ? page.querySelector('.pf-head') : page).appendChild(score(p));
    if (p.rooms.length) page.appendChild(games(p, mine));
  }
  if (mine && location.hash === '#konto') account();
}
/** the name; the own one is changed right where it stands */
function title(p, mine) {
  const h = el('h1', null, p.name);
  if (!mine) return h;
  const pen = button('', edit, 'pf-pen'); pen.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20L5 15.500L16 4.500L19.500 8L8.500 19L4 20ZM13.500 7L17 10.500"/></svg>'; pen.title = $t`Namen ändern`; pen.setAttribute('aria-label', $t`Namen ändern`);
  const cog = button('', account, 'pf-pen'); cog.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.400 13.500L21 14.800L19.200 17.900L17.200 17.200A7.500 7.500 0 0 1 14.900 18.500L14.600 20.600H10.900L10.600 18.500A7.500 7.500 0 0 1 8.300 17.200L6.300 17.900L4.500 14.800L6.100 13.500A7.500 7.500 0 0 1 6.100 10.500L4.500 9.200L6.300 6.100L8.300 6.800A7.500 7.500 0 0 1 10.600 5.500L10.900 3.400H14.600L14.900 5.500A7.500 7.500 0 0 1 17.200 6.800L19.200 6.100L21 9.200L19.400 10.500A7.500 7.500 0 0 1 19.400 13.500Z"/></svg>'; cog.title = $t`Passkeys und Geräte`; cog.setAttribute('aria-label', $t`Passkeys und Geräte`);
  const row = el('div', 'pf-name', null, [h, pen, cog]);
  function edit() {
    const form = el('form', 'pf-rename'), input = el('input', 'bw-input'), m = message(), ok = el('button', 'bw-btn primary', $t`Speichern`), no = button($t`Abbrechen`, () => form.replaceWith(row));
    ok.type = 'submit'; input.value = p.name; input.maxLength = 20; input.autocomplete = 'off'; input.setAttribute('aria-label', $t`Dein Name`);
    form.append(input, ok, no, m);
    form.onkeydown = e => { if (e.key === 'Escape') form.replaceWith(row); };
    form.onsubmit = async e => {
      e.preventDefault(); ok.disabled = true; say(m, '');
      try { const u = await acct.rename(input.value.trim()); location.replace(href(profileUrl(u.name))); } catch (err) { say(m, acct.explain(err), true); ok.disabled = false; input.focus(); }
    };
    row.replaceWith(form); input.focus(); input.select();
  }
  return row;
}
/** passkeys and devices: a window. Inside the title page that page opens it (a frame's own would be cut at its edge) */
function account() {
  try { if (EMBED && window.parent.bollwerkHouse) return window.parent.bollwerkHouse.account(); } catch { /* here, then */ }
  const box = el('dialog', 'acct-dialog bw-panel bw-dialog pf-konto'), shut = button('×', () => box.close(), 'pf-shut'); shut.setAttribute('aria-label', $t`Schließen`);
  box.setAttribute('aria-label', $t`Passkeys und Geräte`); box.append(shut);
  box.addEventListener('close', () => box.remove()); box.addEventListener('click', e => { if (e.target === box) box.close(); });
  page.append(box); own(acct.me().user, box); box.showModal();
}
function lost(text) { corner(false); clear(page).appendChild(el('div', 'pf-lost', null, [crest('', '?'), el('h1', null, text)])); }
function play() { const a = el('a', 'pf-go', $t`Erste Partie beginnen`); a.href = '/?new=1'; a.target = '_top'; return a; }
/** the own profile's corner of the header: "Abmelden" in place of the name, which stands large below */
function corner(mine) {
  document.body.classList.toggle('pf-mine', mine);
  document.querySelector('.pf-exit')?.remove();
  document.querySelector('.pf-lang')?.remove();
  if (!mine) return;
  const b = acct.exitButton(), host = document.querySelector('#site-menu .sm-panel');
  b.classList.add('pf-exit');
  if (EMBED) { b.replaceChildren(b.querySelector('svg')); page.querySelector('.pf-name').append(b); return; }               // the title page around it has the language in its own corner
  const tongue = languageButton(); tongue.classList.add('pf-lang');
  if (host) host.append(tongue, b); else page.prepend(tongue, b);
}

/** the four numbers: wins, games, win rate, the run of wins (with the best one); before the first finished game what runs */
function score(p) {
  const cell = (name, value, label, small) => el('div', null, null, [el('dt', null, null, [icon(name), label]), el('dd', null, null, [value, small ? el('small', null, small) : null])]);
  const run = p.streak.kind === 'win' ? p.streak.n : 0, best = p.streak.best_wins;
  const cells = [cell('rank', num(p.wins), p.wins === 1 ? $t`Sieg§einer` : $t`Siege`)];
  if (p.games) cells.push(cell('map', num(p.games), p.games === 1 ? $t`Partie` : $t`Partien`), cell('chance', pct(p.wins, p.games), $t`Siegquote`), cell('speed', num(run), $t`Siegesserie`, best > run ? $t`Rekord ${best}` : ''));
  else if (p.running) cells.push(cell('room-live', num(p.running), p.running === 1 ? $t`läuft` : $t`laufen`));
  return el('dl', 'pf-score', null, cells);
}

/** the last games: the board in the winner's colour, the map, the table, how it ended */
function games(p, mine) {
  const list = el('ol', 'pf-games');
  const add = rooms => { for (const r of rooms) {
    const over = r.won !== null, me = r.seats.find(s => s.seat === r.seat), winner = r.seats.find(s => s.seat === r.winner);
    const a = el('a', null, mapName(r.map)), board = el('canvas');
    a.href = over ? href(r.replay) : gameUrl(r.id);
    if (!over) a.target = '_top';
    const how = over ? (r.won ? $t`Sieg` : $t`Niederlage`) : mine && r.my_turn ? $t`Du bist am Zug` : r.state === 'waiting' ? $t`Wartet` : r.state === 'paused' ? $t`Pause` : $t`Läuft`;
    a.title = over ? $t`Aufzeichnung ansehen` : mine ? $t`Weiterspielen` : $t`Zuschauen`;
    a.setAttribute('aria-label', [mapName(r.map), how, when(r.ended || r.created), a.title].join(', '));
    board.setAttribute('aria-hidden', 'true');
    paintBoard(board, r, over ? winner?.color : me?.color);
    const humans = r.seats.filter(s => s !== me && s.kind === 'human'), cpus = r.seats.filter(s => s !== me && s.kind !== 'human');
    const rivals = el('span', 'pf-rivals', null, [el('span', 'people', null, humans.map(s => el('span', null, null, [dot(s.color), nameOf(s)]))),
      cpus.length ? el('span', 'cpus', null, [...cpus.map(s => dot(s.color)), $t`${cpus.length} CPU`]) : null]);
    list.appendChild(el('li', over ? (r.won ? 'won' : 'lost') : 'open' + (mine && r.my_turn ? ' due' : ''), null, [board, el('div', null, null, [a, rivals]),
      el('b', 'pf-how', null, [over ? (r.won ? icon('rank') : null) : icon(mine ? 'play' : 'watch'), how]), el('time', null, when(r.ended || r.created))]));
    if (mine && !over) list.lastChild.append(surrender(r.id, () => profile(p.id)));
  } };
  // one list: what is going on first (where one is awaited on top), under a line what is over, paler (profil.css)
  const going = p.rooms.filter(r => r.won === null).sort((a, b) => !!b.my_turn - !!a.my_turn), over = p.rooms.filter(r => r.won !== null).sort((a, b) => (b.ended || b.created) - (a.ended || a.created)), few = EMBED ? 5 : 8, offered = mine && going.some(r => r.going) ? going.filter(r => r.going) : going;
  let all = false; const draw = () => { clear(list); add(all ? going : offered.slice(0, 12)); add(all ? over : over.slice(0, Math.max(3, few - offered.length))); more.hidden = all || list.childElementCount >= p.rooms.length; };
  const more = button($t`Mehr ↓`, () => { all = true; draw(); }, 'pf-do');
  draw();
  return el('section', 'pf-last', null, [el('h2', null, $t`Partien`), list, more]);
}
// the title page's cast-metal board; without it the row simply has no picture
async function paintBoard(canvas, r, color) {
  try {
    const [{ mapOnce }, { paint }] = await Promise.all([import('/site/map2d.js?v=11'), import('/lobby/relief.js?v=12')]);
    const map = await mapOnce(r.map, r.config?.edition || 1);
    paint(canvas, map, r.o ? { num: r.num, seats: r.seats, o: r.o } : { num: r.num, seats: [{ color }], o: map.terr.map(() => 0) });
    canvas.classList.add('in');
  } catch { canvas.remove(); }
}

// === the own account ===
/** a question before something that cannot be undone; `word`: what must be typed first; go() may throw */
function ask({ title, text, word, yes, go }) {
  const box = el('dialog', 'acct-dialog bw-panel bw-dialog pf-ask'), m = message(), form = el('form');
  box.setAttribute('aria-label', title);
  const input = word ? el('input') : null;
  if (input) { input.type = 'text'; input.maxLength = 20; input.autocomplete = 'off'; input.placeholder = word; input.setAttribute('aria-label', $t`Dein Name zur Bestätigung`); }
  const no = button($t`Abbrechen`, () => box.close()), ok = el('button', 'danger', yes);
  ok.type = 'submit';
  form.append(el('h2', null, title), el('p', null, text), ...(input ? [input] : []), m, el('div', 'acct-row', null, [no, ok]));
  form.onsubmit = async e => {
    e.preventDefault();
    if (input && input.value !== word) { say(m, $t`Gib zur Bestätigung „${word}“ ein.`, true); input.focus(); return; }
    ok.disabled = true; say(m, '');
    try { await go(); box.close(); } catch (err) { say(m, acct.explain(err), true); ok.disabled = false; }
  };
  box.addEventListener('close', () => box.remove());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  box.appendChild(form);
  document.body.appendChild(box);
  box.showModal();
  (input || no).focus();
}

async function own(p, host = page) {
  const box = el('section', 'pf-own'), m = message(), turn = drawn;
  box.id = 'konto';
  host.appendChild(box);
  const fail = e => say(m, acct.explain(e), true);
  const entry = (s, name, small, mark, act) => el('li', null, null, [sign(s), el('div', null, null, [el('span', null, name), mark ? el('b', null, mark) : null, el('small', null, small)]), act]);
  async function draw(d) {
    try { d = d || await api('/api/account/passkeys'); } catch { if (turn === drawn) { clear(box).append(m); say(m, $t`Dein Konto lässt sich gerade nicht laden.`, true); } return; }
    if (turn !== drawn) return;
    if (d.logged_out) { acct.refresh(); return; }

    const keys = el('ul');
    for (const k of d.passkeys) {
      const name = $t(k.label || $t`Passkey`), last = d.passkeys.length < 2;
      keys.appendChild(entry('key', name, k.last_used ? $t`zuletzt ${when(k.last_used)}` : $t`neu`, k.rollbacks ? $t`auffällig` : '',
        last ? null : signButton('close', $t`Passkey „${name}“ entfernen`, () => ask({
          title: $t`Passkey entfernen?`, text: (k.rollbacks ? $t`Eine Anmeldung damit wurde abgewiesen, vielleicht gibt es eine Kopie.` + ' ' : '') + $t`${name} öffnet dein Konto danach nicht mehr.`, yes: $t`Entfernen`,
          async go() { await acct.fresh(); const next = await acct.call('passkeys/' + k.id + '/delete', {}); say(m, ''); draw(next); } }))));
    }
    const add = button('', async b => {
      b.disabled = true; say(m, '');
      try { draw(await acct.addPasskey()); } catch (e) { fail(e); b.disabled = false; }
    }, 'pf-do');
    add.append(sign('plus'), $t`Passkey hinzufügen`);

    const devices = el('ul');
    for (const s of d.sessions) {
      const name = $t(s.label || $t`Gerät`);
      const row = devices.appendChild(entry(/Android|iOS/.test(name) ? 'phone' : 'laptop', name, s.current ? $t`dieses Gerät` : $t`zuletzt ${when(s.last_seen)}`, '',
        s.current ? null : signButton('close', $t`${name} abmelden`, async b => { b.disabled = true; try { draw(await acct.call('sessions/' + s.id + '/delete', {})); } catch (e) { fail(e); b.disabled = false; } })));
      row.classList.toggle('here', s.current);
    }
    const all = button('', async b => { b.disabled = true; try { await acct.logout(true); } catch (e) { fail(e); b.disabled = false; } }, 'pf-do');
    all.append(sign('door'), $t`Überall abmelden`);

    const bye = button('', () => ask({ title: $t`Konto löschen?`, text: $t`Das gilt für immer. In alten Partien steht dann „Ehemaliger Spieler“.`, word: p.name, yes: $t`Löschen`,
      async go() { await acct.fresh(); await acct.remove(p.name); } }), 'pf-do pf-bye');
    bye.append(sign('bin'), $t`Konto löschen`);

    clear(box).append(
      el('div', null, null, [el('h2', null, $t`Passkeys`), keys, d.passkeys.length < 2 ? el('p', 'pf-hint', $t`Ein zweiter Passkey sichert dein Konto.`) : null, d.passkeys.length < d.max_passkeys ? add : null]),
      el('div', null, null, [el('h2', null, $t`Geräte`), devices, all]), m, bye);
  }
  return draw();
}

// === nobody yet ===
function invite() {
  drawn++;
  document.title = $t`Profil · Kaiserfall`;
  corner(false);
  const st = acct ? acct.me() : { available: false };
  clear(page).appendChild(el('div', 'pf-lost', null, [crest('', ''), el('h1', null, $t`Dein Wappen wartet`),
    st.available ? button($t`Anmelden`, () => acct.open(), 'pf-go') : el('p', null, st.note || $t`Anmeldung kommt bald.`)]));
}

// === System › Konten ===
async function konten() {
  document.title = $t`Konten · System · Kaiserfall`;
  document.body.classList.add('pf-konten');
  let d;
  try { d = await api('/api/account/system'); } catch (e) { clear(page).appendChild(el('div', 'empty', $t`Nicht geladen: ${e.message}`)); return; }
  clear(page);
  const back = el('a', 'btn', $t`zu System`); back.href = href('/system/');
  page.appendChild(el('div', 'head', null, [el('div', null, null, [el('h1', null, $t`Konten`), el('div', 'muted', $t`Anmeldung nur mit Passkey. Gespeichert wird je Konto der Name, sonst nichts Persönliches: keine E-Mail, keine Adresse.`)]), back]));
  const stats = el('section', null, null, [el('h2', null, $t`Anmeldungen und Kennzahlen`)]);
  stats.appendChild(el('div', 'grid pf-tiles', null, [
    tile($t`Anmeldung`, d.available ? $t`läuft` : d.enabled ? $t`gestört` : 'kommt bald', !d.enabled ? $t`ausgeschaltet, bis die Adresse der Seite feststeht` : d.available ? d.library + ' · ' + d.rp_id : $t`die WebAuthn-Bibliothek fehlt im Image`),
    tile($t`Konten`, num(d.accounts), $t`${d.admins} Betreiber · ${d.accounts_one_passkey} mit nur einem Passkey`),
    tile($t`Passkeys`, num(d.passkeys), d.user_verification === 'required' ? $t`${d.passkeys_synced} synchronisiert · Prüfung des Nutzers: verlangt` : $t`${d.passkeys_synced} synchronisiert · Prüfung des Nutzers: bevorzugt`),
    tile($t`Aktive Sitzungen`, num(d.sessions), $t`${d.sessions_day} in den letzten 24 h benutzt`),
    tile($t`Plätze von Konten`, num(d.seats_linked), $t`Plätze in Räumen, die zu einem Konto gehören`),
    tile($t`Zähler auffällig`, num(d.counter_rollbacks), $t`abgewiesene Anmeldungen, weil ein Passkey-Zähler nicht weiterlief`),
    tile($t`Offene Anmeldevorgänge`, num(d.ceremonies_open), $t`laufen nach 5 Minuten ab`)]));
  stats.appendChild(el('div', 'pf-two', null, [
    el('section', null, null, [el('h2', null, $t`Je Tag (letzte 30 Tage)`), table([[$t`Tag`], [$t`Registrierungen`, 'r'], [$t`Anmeldungen`, 'r'], [$t`Löschungen`, 'r']],
      d.days.map(x => el('tr', null, null, [el('td', 'mono', x.day), el('td', 'r', x.registrations), el('td', 'r', x.logins), el('td', 'r', x.deletions)])), $t`Noch keine Registrierung.`)]),
    el('section', null, null, [el('h2', null, $t`Abgewiesene Vorgänge seit dem Start des Servers`), table([[$t`Vorgang und Grund`], [$t`Anzahl`, 'r']],
      Object.entries(d.refused).map(([k, v]) => el('tr', null, null, [el('td', 'mono', k), el('td', 'r', v)])), $t`Keiner.`)])]));
  const rows = (d.list || []).map(a => {
    const link = el('a', 'profile', a.name); link.href = href(profileUrl(a.name));
    return el('tr', null, null, [el('td', null, null, [link, tag('plain', a.admin ? 'Admin' : 'User')]), el('td', 'mono', a.id), el('td', 'r', a.passkeys), el('td', 'r', a.sessions), el('td', 'r', a.seats),
      el('td', 'r muted', day(a.since)), el('td', 'r muted', a.last_login ? fmtDate(a.last_login) : '–')]);
  });
  const directory = table([[$t`Name`], [$t`Profil`], [$t`Passkeys`, 'r'], [$t`Sitzungen`, 'r'], [$t`Plätze`, 'r'], [$t`seit`, 'r'], [$t`letzte Anmeldung`, 'r']], rows, $t`Noch kein Konto.`);
  const search = el('input'); search.type = 'search'; search.placeholder = $t`Name oder Profil-ID`;
  search.setAttribute('aria-label', $t`Nutzerverzeichnis durchsuchen`);
  const count = el('span', 'muted', num(rows.length)); count.setAttribute('role', 'status');
  search.oninput = () => {
    const term = search.value.trim().toLocaleLowerCase();
    let matches = 0;
    rows.forEach((row, i) => {
      const a = d.list[i];
      row.hidden = !a.name.toLocaleLowerCase().includes(term) && !a.id.includes(term);
      if (!row.hidden) matches++;
    });
    count.textContent = matches ? num(matches) : $t`Keine Treffer`;
  };
  page.append(el('section', 'pf-directory', null, [
    el('div', 'row', null, [el('h2', null, $t`Nutzerverzeichnis`), count, search]), directory]), stats);
}

// === which view ===
let shown = null, user = null, claimed = 0;
async function show() {
  if (acct) await acct.ready;
  const me = acct && acct.me().user;
  user = me ? me.id : null;
  if (q.get('konto') && me) { clear(page); drawn++; document.body.classList.add('pf-only'); return own(me); }       // the title page's window
  if (q.get('konten')) return me?.admin ? konten() : location.replace('/');
  const what = nickname || id || user || '';
  if (what === shown && what) return;
  shown = what;
  if (!what) return invite();
  return profile(what);
}
show();
// somebody logged in or out (the header, another tab's cookie), or games of this browser came to the account: draw again
if (acct) acct.onChange(st => {
  const now = st.user ? st.user.id : null;
  if (!st.loaded || (now === user && st.claimed === claimed)) return;
  claimed = st.claimed; shown = null; show();
});
