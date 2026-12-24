// friends.js -- friends at the top right, invitations as a sealed letter at the top
// (a classic script, no imports; the header loads it on every page: /api/pulse `header`, menu.js; a page without the header
//  loads it itself: <script defer src="/site/friends.js"></script>. friends.css comes along)
//
//   GET /api/friends/state (server/plugins/friends.py) every 3 s while the page is visible (15 s in a running game): also the sign "I am online"
//     ├─▶ the button   "Freunde" under the own name on the title page, and whoever is online right below it; in the header of the other pages, in the corner of a
//     │                table's page; none in a running game, none for guests ─▶ the list: requests, friends, last played with
//     └─▶ the top      an invitation: a letter; a click opens it ─▶ "Beitreten" ─▶ the core's join ─▶ the table's page
//                      a request: a slip with "Annehmen" (not in a running game)
//     every friend at a table with a free chair: "Beitreten"; in a running game: "Zuschauen". The title page puts such tables above its menu (lobby.js)
//   "Einladen"         to the table I sit at; without one a table is made first (as newroom.js makes it), then we go there
//
//   window.bollwerkFriends: { state(), refresh(), open(), close(), tables(), join({room}), invite(id) }; the event 'bollwerk-friends': something has changed
(function () {
  'use strict';
  if (window.bollwerkFriends || (/[?&]embed=1(&|$)/.test(location.search) && window.parent !== window)) return;
  var L = window.bollwerkLang, $t = L.t;
  var POLL = 3000, REST = 15000, ROOM = /^\/([a-z]{2,24}-[a-z]{2,24}-\d{3})\/?$/;
  var MAPS = { welt: $t`Schlacht um die Kontinente`, weltkrieg: $t`Der Erste Weltkrieg`, mittelmeer: $t`Mittelmeer`, mesopotamien: $t`Mesopotamien`, nordamerika: $t`Nordamerika`, bauernkrieg: $t`Der Bauernkrieg`, kosovo: $t`Der Kosovokrieg`, emukrieg: $t`Der Emu-Krieg`, odyssee: $t`Die Odyssee`, polo: $t`Die Reise des Marco Polo`, zhenghe: $t`Die Fahrten des Zheng He`, dreissig: $t`Der Dreißigjährige Krieg`, europa1939: $t`Der Zweite Weltkrieg in Europa`, vietnam: $t`Der Vietnamkrieg`, ibnbattuta: $t`Die Reisen des Ibn Battuta`, napoleon: $t`Die Napoleonischen Kriege`, mongolen: $t`Die Eroberungen der Mongolen`, peloponnes: $t`Der Peloponnesische Krieg`, imjin: $t`Der Imjin-Krieg`, sezession: $t`Der Sezessionskrieg`, xuanzang: $t`Xuanzangs Pilgerfahrt`, kreuzzug: $t`Der Dritte Kreuzzug`, streitende: $t`Die Streitenden Reiche`, alexander: $t`Alexanders Zug`, hammurabi: $t`Hammurabi`, heraclius: $t`Der letzte Krieg der Antike`, maurya: $t`Chandragupta`, reichskrise: $t`Drei Kaiser, ein Reich`, kadesch: $t`Kadesch`,
    burg: $t`Der Sturm auf Grauwacht`, weltraum: $t`Krieg der Trabanten`, unterwelt: $t`Das Reich unter dem Berg`, piraten: $t`Die Kaperinseln`, drachenwinter: $t`Drachenwinter`, kaiserstadt: $t`Die Kaiserstadt`, erben: $t`Die sechs Erben`, sternenzitadelle: $t`Die Sternenzitadelle`, haefen: $t`Die zwölf Häfen`, moor: $t`Der Turm im Moor`, sturmfels: $t`Sturmfels`, zufall: $t`Zufallswelt` };
  var header = document.getElementById('site-menu'), game = !!header && header.dataset.page === 'game';
  var at = !game && ROOM.test(location.pathname) ? ROOM.exec(location.pathname)[1] : '';        // the table this page shows
  var state = { user: null }, drawn = '', asked = 0, crest = null, opened = false, met = {};

  // === parts ===
  function el(tag, cls, text, kids) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== null && text !== undefined) n.textContent = String(text);
    (kids || []).forEach(function (k) { if (k) n.append(k); });
    return n;
  }
  var SIGNS = {
    friends: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20v-1.5A5 5 0 0 1 7.5 13.5h3a5 5 0 0 1 5 5V20M15.5 4.3a3.5 3.5 0 0 1 0 6.4M18 14a5 5 0 0 1 3.5 4.7V20',
    letter: 'M3 6h18v12H3ZM3 6.5l9 7 9-7', plus: 'M12 5v14M5 12h14', close: 'M6.5 6.5l11 11M17.5 6.5l-11 11', check: 'M5 12.5l4.5 4.5L19 7',
    playing: 'M4 4l12 12M20 4L8 16M6 14l4 4M18 14l-4 4M7 17l-3 3M17 17l3 3', table: 'M3 9.5h18M5 9.5V19M19 9.5V19M8 9.5V6h8v3.5'
  };
  function sign(name) {
    var n = el('span', 'fr-sign');
    n.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + SIGNS[name] + '"/></svg>';
    return n.firstChild;
  }
  function button(cls, label, kids, fn) {
    var b = el('button', cls, null, kids);
    b.type = 'button'; b.dataset.key = cls + label;
    if (label) { b.setAttribute('aria-label', label); b.title = label; }
    b.onclick = fn;
    return b;
  }
  /** the same coat of arms as on the profile (crest.js) */
  function arms(p) { return el('span', 'fr-arms', null, [crest && crest(p.id, p.name)]); }
  function keep(key, value) {
    try { if (value !== undefined) sessionStorage.setItem(key, JSON.stringify(value)); return JSON.parse(sessionStorage.getItem(key)) || {}; } catch (e) { return value || {}; }
  }

  // === the server ===
  function http(path, body) {
    var opt = { credentials: 'same-origin', headers: {} };
    if (body) { opt.method = 'POST'; opt.headers = { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }; opt.body = JSON.stringify(body); }
    return fetch(path, opt).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (d) {
        if (!r.ok) { var e = new Error((d && d.error) || $t`Fehler ${r.status}`); e.status = r.status; throw e; }
        return d;
      });
    });
  }
  function take(d) { state = d; draw(); befriend(); }
  /** somebody's link brought us here: he is asked as soon as we are somebody */
  function befriend() {
    var m = /^#freunde?=(.+)$|^#friend=(.+)$/.exec(location.hash);
    if (m) { try { localStorage.setItem('bollwerk.friend', decodeURIComponent(m[1] || m[2]).slice(0, 20)); } catch (e) { /* then not */ } history.replaceState(null, '', location.pathname + location.search); if (!state.user && location.pathname === '/') location.hash = '#profile'; }
    var who = null; try { who = localStorage.getItem('bollwerk.friend'); } catch (e) { /* none */ }
    if (!who || !state.user) return;
    localStorage.removeItem('bollwerk.friend'); if (who === state.user.name) return;
    http('/api/friends/ask', { name: who }).then(function (d) { state = d; drawn = ''; draw(); show(); say.textContent = $t`Anfrage an ${who} gesendet.`; }).catch(function (e) { show(); say.textContent = e.status ? e.message : ''; });
  }
  function refresh() {
    var n = ++asked;
    return http('/api/friends/state' + (at ? '?at=' + at : '')).then(function (d) { if (n === asked) take(d); }).catch(function () { /* the next one */ });
  }
  function send(what, body) {
    var n = ++asked;                                     // an older answer that is still on its way no longer counts
    if (at) body.at = at;
    return http('/api/friends/' + what, body).then(function (d) { if (n === asked) take(d); return d; });
  }
  function remember(id, seat, name) {                      // "Meine Spiele" of this browser (room.js)
    return import('/site/room.js?v=16').then(function (m) { m.remember(id, seat, name); }).catch(function () { /* the account knows it too */ });
  }
  /** a click's work: its button waits, a refusal is said in `msg` */
  function run(b, msg, work) {
    b.disabled = true; msg.textContent = '';
    return work().catch(function (e) { msg.textContent = e.status ? $t(e.message) : $t`Gerade keine Verbindung.`; refresh(); }).then(function () { b.disabled = false; });
  }

  // === inviting and joining ===
  function makeTable() {
    var last = {};
    try { last = JSON.parse(localStorage.getItem('bollwerk.table') || '{}') || {}; } catch (e) { /* the usual one */ }
    return http('/api/rooms', Object.assign({ kind: 'live', map: 'welt', mode: 'random', bots: [], max: 6 }, last, { lobby: true, name: state.user.name })).then(function (d) {
      return remember(d.room.id, d.you.seat, state.user.name).then(function () { return d.room.id; });
    });
  }
  function invite(friend) {
    return (state.table ? Promise.resolve(state.table.room) : makeTable()).then(function (room) {
      return send('invite', { id: friend.id, room: room }).then(function () { if (room !== at) location.href = '/' + room; });
    });
  }
  function join(i) {
    return http('/api/rooms/' + i.room + '/join', { join: true, account: true, name: state.user.name }).then(function (d) {
      if (d.role !== 'player') throw Object.assign(new Error($t`Dieses Spiel hat schon begonnen.`), { status: 409 });
      return remember(i.room, d.seat, state.user.name).then(function () { location.href = '/' + i.room; });
    }).catch(function (e) {
      if (e.status === 404) e.message = $t`Diesen Tisch gibt es nicht mehr.`;
      else if (e.status === 409 && /full/.test(e.message)) e.message = $t`Der Tisch ist gerade voll.`;
      else if (e.status === 429) e.message = $t`Das war zu oft. Bitte warte einen Moment.`;
      throw e;
    });
  }

  /** where friends wait for company: [{room, map, title, seats, max, friends}] */
  function tables() {
    var by = {};
    (state.friends || []).forEach(function (p) { if (!p.at || p.at.go !== 'join') return; var t = by[p.at.room] = by[p.at.room] || Object.assign({ title: titled(p.at.map), friends: [] }, p.at); t.friends.push(p); });
    return Object.keys(by).map(function (k) { return by[k]; });
  }
  function titled(map) { return MAPS[map.replace(/^zufall-.*/, 'zufall')] || map; }

  // === the button and the list ===
  var count = el('b', 'fr-count'), open = button('fr-open', '', [sign('friends'), el('span', 'fr-word', $t`Freunde`), count], function () { if (panel.open) close(); else show(); }); open.title = $t`Freunde`; open.setAttribute('aria-label', $t`Freunde`);
  open.setAttribute('aria-haspopup', 'dialog'); open.setAttribute('aria-expanded', 'false');
  // a <dialog>, not modal: the header's number keys and its reload wait while one is open (menu.js)
  var panel = el('dialog', 'fr-panel'), lists = el('div', 'fr-lists'), say = el('p', 'fr-say'), form = el('form', 'fr-add'), name = el('input');
  panel.setAttribute('aria-label', $t`Freunde`); say.setAttribute('role', 'status');
  name.type = 'text'; name.maxLength = 20; name.placeholder = $t`Spielername`; name.autocomplete = 'off'; name.spellcheck = false; name.setAttribute('aria-label', $t`Freund über den Spielernamen hinzufügen`);
  var add = button('fr-round', $t`Anfrage senden`, [sign('plus')], null); add.type = 'submit';
  var link = button('fr-round', $t`Einladungslink kopieren`, [sign('letter')], function () { share(link); });
  var top_ = el('header', 'fr-title', null, [el('h2', null, $t`Freunde`), el('small')]);
  form.append(name, add, link); panel.tabIndex = -1; panel.append(top_, lists, form, say);      // one line: a name to ask, or the link to hand on
  /** a link that makes its reader ask for my friendship, once he has an account (befriend() below) */
  function share(b) {
    var url = location.origin + '/#friend=' + encodeURIComponent(state.user.name);
    navigator.clipboard.writeText(url).then(function () { b.replaceChildren(sign('check')); say.textContent = $t`Einladungslink kopiert.`; setTimeout(function () { b.replaceChildren(sign('letter')); say.textContent = ''; }, 2200); }, function () { prompt($t`Einladungslink`, url); });
  }
  form.onsubmit = function (e) {
    e.preventDefault();
    var who = name.value.trim();
    if (who) run(add, say, function () { return send('ask', { name: who }).then(function () { name.value = ''; say.textContent = $t`Anfrage gesendet.`; }); });
  };
  function act(what, body) { return function () { run(this, say, function () { return send(what, body); }); }; }
  function row(p, cls, kids) { return el('li', cls, null, [arms(p), el('span', 'fr-name', p.name)].concat(kids)); }
  function part(title, rows) { if (!rows.length) return; if (title) lists.append(el('h2', null, title)); lists.append(el('ul', null, null, rows)); }
  var GO = { join: $t`Beitreten`, watch: $t`Zuschauen`, back: $t`Fortsetzen` };
  var DOING = { online: 'online', table: $t`am Tisch`, playing: $t`spielt gerade` };
  function friend(p) {
    var side, go = null, full = state.table && state.table.seats >= state.table.max;
    if (p.at && GO[p.at.go] && !p.here) { go = button('fr-go', p.name + ': ' + GO[p.at.go], [GO[p.at.go]], function () { if (p.at.go === 'join') run(go, say, function () { return join(p.at); }); else location.href = '/' + p.at.room; }); go.title = titled(p.at.map); }
    if (p.here) side = el('small', 'fr-done', null, [sign('check'), $t`bei dir`]);
    else if (p.invited) { side = el('small', p.invited === 'open' ? 'fr-done' : '', null, p.invited === 'open' ? [sign('letter'), !go && $t`eingeladen`] : [$t`kann nicht`]); side.title = p.invited === 'open' ? $t`eingeladen` : ''; }
    else {
      side = button('fr-invite' + (p.state && !go ? '' : ' quiet'), $t`${p.name} einladen`, [sign('letter'), p.state && !go && el('span', null, $t`Einladen`)], function () { run(side, say, function () { return invite(p); }); });
      if (full) { side.disabled = true; side.title = $t`Der Tisch ist voll`; }
    }
    var out = button('fr-x', $t`${p.name} entfernen`, [sign('close')], function () {
      var sure = button('fr-sure', '', [$t`Entfernen?`], act('remove', { id: p.id }));
      if (go) go.remove(); side.replaceWith(sure); out.remove(); sure.focus();
      sure.onblur = function () { setTimeout(function () { if (sure.isConnected && !sure.disabled) { drawn = ''; draw(); } }, 150); };
    });
    var n = row(p, p.state ? 'on' : 'off', [go, side, out]);
    n.children[1].append(el('small', null, null, p.state ? [p.state === 'online' ? null : sign(p.state), DOING[p.state]] : [$t`nicht da`]));
    return n;
  }
  function drawLists() {
    var key = panel.contains(document.activeElement) && document.activeElement.dataset.key;
    lists.textContent = '';
    part($t`Anfragen`, state.requests.map(function (p) {
      return row(p, '', [button('fr-round yes', $t`${p.name}: Anfrage annehmen`, [sign('check')], act('answer', { id: p.id, accept: true })), button('fr-round', $t`${p.name}: Anfrage ablehnen`, [sign('close')], act('answer', { id: p.id, accept: false }))]);
    }));
    part('', state.friends.map(friend).concat(state.asked.map(function (p) {
      return row(p, 'off', [el('small', null, $t`angefragt`), button('fr-x', $t`${p.name}: Anfrage zurücknehmen`, [sign('close')], act('remove', { id: p.id }))]);
    })));
    if (!state.friends.length && !state.asked.length) lists.append(el('p', 'fr-none', $t`Noch niemand hier.`));
    part($t`Zuletzt gespielt`, state.recent.map(function (p) { return row(p, '', [button('fr-add-one', $t`${p.name} als Freund anfragen`, [sign('plus'), el('span', null, $t`Hinzufügen`)], act('ask', { id: p.id }))]); }).concat((state.guests || []).map(function (n) {
      var b = button('fr-round', $t`Einladungslink für ${n} kopieren`, [sign('letter')], function () { share(b); });
      return row({ id: '', name: n }, 'guest', [b]);
    })));
    if (key) (panel.querySelector('[data-key="' + CSS.escape(key) + '"]') || name).focus({ preventScroll: true });
  }
  function place() {
    var low = innerWidth <= 720 && letter.firstChild ? 58 : 0;       // a narrow page: the letter lies above the list
    var r = open.getBoundingClientRect(), width = document.documentElement.clientWidth, right = Math.max(10, width - r.right - 8);
    if (width - right < 350) right = 10;
    panel.style.left = ''; panel.style.top = Math.round(r.bottom + scrollY + 6 + low) + 'px'; panel.style.right = right + 'px';
    panel.style.maxHeight = Math.max(260, innerHeight - r.bottom - 22 - low) + 'px';
  }
  function show() {
    if (!open.isConnected) return;
    say.textContent = ''; drawLists(); place(); panel.show(); panel.focus({ preventScroll: true });              // in its place first: showing moves the focus, and the page would follow it
    open.setAttribute('aria-expanded', 'true'); drawSlip(); refresh();
  }
  function close(back) {
    if (!panel.open) return;
    panel.close(); open.setAttribute('aria-expanded', 'false'); drawSlip();
    if (back) open.focus();
  }
  function mount() {
    if (game || !state.user) { close(); open.remove(); return; }
    if (open.isConnected) return;
    if ((location.pathname === '/' || at) && !document.querySelector('.menu-audio')) { setTimeout(mount, 200); return; }      // the page is still being built
    var title = document.querySelector('.menu-audio'), slot = document.getElementById('site-account');
    if (title) title.prepend(open);
    else if (slot && !/^\/(index\.html)?$/.test(location.pathname)) slot.before(open);      // the title page: its corner is still to come
    if (open.isConnected && !panel.isConnected) document.body.append(panel);
  }

  // === the top: letters and slips ===
  var top = el('div', 'fr-top' + (game ? ' in-game' : at ? ' at-table' : '')), news = el('p', 'fr-hear'), letter = el('div'), slip = el('div');
  news.setAttribute('role', 'status'); top.append(news, letter, slip);
  var SEAL = '<svg viewBox="0 0 76 52" aria-hidden="true"><path class="paper" d="M1.5 1.5h73v49h-73z"/><path class="fold" d="M2 50L31 25M74 50L45 25"/><path class="flap" d="M1.5 1.5h73L38 31z"/>' +
    '<path class="wax" d="M38 17.5c3 0 4 1.6 6.3 2.5s3.9 2.5 4.2 5-.4 4-1.3 6-2.6 3.8-5 4.3-3.7.9-6.2.2-4.7-1.2-6-3.5-1.5-3.7-1.2-6.2 1.5-4.1 3.6-5.5 3-2.8 5.6-2.8z"/><path class="stamp" d="M33.5 31.5v-8h2v1.8h1.6v-1.8h1.9v1.8h1.6v-1.8h2v8z"/></svg>';
  /** "Ada lädt dich ein", the name set apart wherever the language puts it */
  function invites(name) { var part = $t('{0} lädt dich ein', '\n').split('\n'); return [part[0], el('b', null, name), part[1]]; }
  function drawLetter() {
    var list = state.invites || [], first = list[0], had = letter.contains(document.activeElement);
    letter.textContent = '';
    if (!first) { opened = false; news.textContent = ''; return; }
    var fresh = list.filter(function (i) { return !met[i.room]; });
    if (!opened) {
      var b = button('fr-letter' + (fresh.length ? ' new' : ''), $t`Einladung von ${first.from.name} öffnen`, [], function () { opened = true; drawLetter(); var go = letter.querySelector('.fr-join'); (go.disabled ? go.nextSibling : go).focus(); });
      b.innerHTML = SEAL;
      if (list.length > 1) b.append(el('b', null, list.length));
      letter.append(b);
      if (fresh.length) news.textContent = $t`${fresh[0].from.name} lädt dich ein`;
    } else {
      var card = el('div', 'fr-card');
      card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', $t`Einladung`);
      list.forEach(function (i) {
        var msg = el('p', 'fr-say'), full = i.seats >= i.max; msg.setAttribute('role', 'status');
        var go = button('fr-join', '', [full ? $t`Tisch voll` : $t`Beitreten`], function () { run(go, msg, function () { return join(i); }); });
        go.disabled = full; go.dataset.key += i.room;
        var no = button('fr-no', $t`Einladung ablehnen`, [$t`Ablehnen`], function () { run(no, msg, function () { return send('decline', { room: i.room }); }); });
        no.dataset.key += i.room;
        card.append(el('section', null, null, [arms(i.from), el('h2', null, null, invites(i.from.name)),
          el('p', null, titled(i.map) + ' · ' + $t`${i.seats} von ${i.max} am Tisch`), game && el('p', null, $t`Du verlässt dafür dieses Spiel.`), el('div', 'fr-do', null, [go, no]), msg]));
      });
      letter.append(card);
    }
    list.forEach(function (i) { met[i.room] = 1; });
    if (had) (letter.querySelector('button:enabled') || document.body).focus();
  }
  function drawSlip() {
    var later = keep('bollwerk.later'), p = !game && (state.requests || []).filter(function (r) { return !later[r.id]; })[0];
    slip.textContent = '';
    if (!p || panel.open) return;                          // the open list has it too
    var msg = el('p', 'fr-say');
    slip.append(el('div', 'fr-slip', null, [arms(p), el('span', null, null, [el('b', null, p.name), $t`möchte mit dir befreundet sein`]),
      button('fr-join', $t`${p.name}: Anfrage annehmen`, [sign('check'), el('span', null, $t`Annehmen`)], function () { run(this, msg, function () { return send('answer', { id: p.id, accept: true }); }); }),
      button('fr-x', $t`Später`, [sign('close')], function () { later[p.id] = 1; keep('bollwerk.later', later); drawSlip(); }), msg]));
  }

  function draw() {
    mount();
    var now = JSON.stringify(state);
    if (now === drawn) return;
    drawn = now;
    window.dispatchEvent(new Event('bollwerk-friends'));
    if (!state.user) { top.remove(); return; }
    if (!top.isConnected) document.body.prepend(top);
    count.textContent = state.online; count.hidden = !state.online; top_.lastChild.textContent = state.online ? $t`${state.online} online` : '';
    open.classList.toggle('wanted', state.requests.length > 0);
    open.setAttribute('aria-label', $t`Freunde, ${state.online} online` + (state.requests.length ? ', ' + $t`neue Anfrage` : ''));
    open.title = $t`${state.online} online`;
    drawLetter(); drawSlip();
    if (panel.open) { place(); if (!lists.querySelector('.fr-sure:enabled')) drawLists(); }
  }

  // === events ===
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || document.querySelector('dialog:modal')) return;
    if (opened) { opened = false; drawLetter(); } else if (panel.open) close(true); else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
  document.addEventListener('pointerdown', function (e) {
    if (panel.open && !panel.contains(e.target) && !open.contains(e.target)) close();
    if (opened && !letter.contains(e.target)) { opened = false; drawLetter(); }
  }, true);
  window.addEventListener('resize', function () { if (panel.open) place(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) refresh(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
  // logging in or out (account.js); it also tells what we know already
  window.addEventListener('bollwerk-account', function (e) { if (e.detail.loaded && (e.detail.user && e.detail.user.id) !== (state.user && state.user.id)) refresh(); });
  if (!document.querySelector('link[href^="/site/friends.css"]')) {
    var css = el('link'); css.rel = 'stylesheet'; css.href = '/site/friends.css?v=14'; document.head.append(css);
  }
  // the title page builds its corner late, and anew
  if (!game) new MutationObserver(function () { if (state.user && !open.isConnected) mount(); }).observe(document.documentElement, { childList: true, subtree: true });
  import('/site/crest.js?v=2').then(function (m) { crest = m.crest; drawn = ''; if (state.user) draw(); }).catch(function () { /* names alone */ });
  refresh();
  setInterval(function () { if (!document.hidden && state.user) refresh(); }, game ? REST : POLL);

  // a guest has no list to load: the link he came by is kept all the same
  window.addEventListener('bollwerk-account', function (e) { if (e.detail.loaded) setTimeout(befriend, 0); }); if (window.bollwerkAccount && window.bollwerkAccount.me().loaded) setTimeout(befriend, 0);
  window.addEventListener('hashchange', befriend);
  window.bollwerkFriends = { state: function () { return state; }, refresh: refresh, open: show, close: close, tables: tables, join: join, invite: function (id) { return send('invite', { id: id, room: at }); } };
})();
