// menu.js -- the one header: the site's pages and the game page share it (menu.css; a classic script, no imports)
//
//   a site page   <script src="/site/menu.js"> ─▶ a <header id="site-menu" data-page="<first path part>"> first in <body>
//   the game      <nav id="site-menu" data-page="game"></nav> in the game's bar (index.html, the site-menu block)
//                 ─▶ the links open the site's pages in #site-overlay (an iframe under the bar): the game is never
//                    left, its state survives; "Spiel" closes the overlay, "Aufzeichnung" opens the own recording at
//                    the current moment (window.bollwerkRecorder.ensure(), recorder.js)
//   a page with ?embed=1 (inside that overlay) builds no header; its links to the game close the overlay instead
//
//   "Räume": the rooms this browser holds a join code for (room.js keeps them), from POST /api/rooms/mine every 45 s;
//            a counter on the button, "(n)" in the page title and a dot as the favicon while it is the visitor's turn
//            in a room he is not in right now; a browser notification when he asked for one (only while a tab is open)
//   the game page: a banner under the bar while the joined room waits for somebody who is away (room.js status())
//
//   window.bollwerkMenu: {open(url), close(), embedded, link(url), slot(name)}
//   window.bollwerkSite: {nav, setPreview(room, image)}   the site for the game page (below)
(function () {
  'use strict';
  var L = window.bollwerkLang, $t = L.t;
  var PAGES = [['live', $t`Live`, $t`wer gerade spielt`], ['rank', $t`Rank`, $t`die Rangliste`],
               ['training', $t`CPU Coach`, $t`die Computergegner im Wettkampf`], ['system', $t`System`, $t`Systemstatus`]];
  var GAME = '/play';             // where the game itself lives (site.js GAME, server.py GAME_PAGE: change together)
  var assetVersion = new URL(document.currentScript.src).searchParams.get('v');
  var LOBBY = '/';                      // the main page: my games, a new game, the running rooms
  var embedded = /[?&]embed=1(&|$)/.test(location.search) && window.parent !== window;
  var mount = document.getElementById('site-menu');
  var game = !!mount && mount.dataset.page === 'game';
  var gameStyle = new URL(document.getElementById('game-style')?.href || '/style.css', location.href).pathname;
  var here = game ? 'game' : (location.pathname === '/index.html' ? 'lobby' : location.pathname.split('/')[1] || 'lobby');
  // The CDN can strip HTML ETags. Read the stamp from the tiny HTML shell instead.
  // Never replace a running simulation, an open replay, a dialog or an edited field.
  var watching = false, previous = '', pendingRefresh = false;
  async function watchView() {
    if (document.hidden || watching) return;
    watching = true;
    try {
      var res = await fetch(game ? gameStyle + '?watch=' + Math.floor(Date.now()/10000) : location.pathname,
        {method: game ? 'HEAD' : 'GET', cache: 'no-store'});
      if (!res.ok) {
        if (['system','warroom'].includes(here) && [403,404].includes(res.status)) location.replace('/');
        return;
      }
      var tag = game ? res.headers.get('ETag') : (await res.text()).match(/\/site\/menu\.js\?v=([a-f0-9]+)/)?.[1];
      if (!tag) return;
      if (previous && tag !== previous) {
        pendingRefresh = !game && !embedded && !['replay','warroom','profil','profile'].includes(here) &&
          !location.search.includes('new=');
        document.querySelectorAll('link[rel="stylesheet"]').forEach(function (sheet) {
          var url = new URL(sheet.href);
          if (url.origin !== location.origin) return;
          var next = sheet.cloneNode();
          url.searchParams.set('v', tag.replace(/[^a-z0-9-]/gi, ''));
          next.href = url.href;
          next.onload = function () { sheet.remove(); };
          next.onerror = function () { next.remove(); };
          sheet.after(next);
        });
      }
      previous = tag;
      if (pendingRefresh && !document.querySelector('dialog[open], details[open], .sm-panel.open, .sm-mine:not([hidden])') &&
          !document.activeElement?.matches('input, textarea, select, [contenteditable]') && !window.getSelection()?.toString()) {
        location.reload();
      }
    } catch { /* offline: keep playing */ }
    finally { watching = false; }
  }
  watchView();
  setInterval(watchView, 10000);
  document.addEventListener('visibilitychange', watchView);
  var overlay = null, frame = null, links = {}, modeGame = null, modeRec = null;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  /** a site address as it must be inside the overlay (keeps embed=1) */
  function link(url) { return embedded ? url + (url.indexOf('?') < 0 ? '?' : '&') + 'embed=1' : url; }

  function mark(page) {
    if (page === 'replay') page = 'live';
    if (page === 'squad') page = 'rank';
    PAGES.forEach(function (p) { if (links[p[0]]) { links[p[0]].classList.toggle('on', p[0] === page); if (p[0] === page) links[p[0]].setAttribute('aria-current', 'page'); else links[p[0]].removeAttribute('aria-current'); } });
    if (modeGame) modeGame.setAttribute('aria-pressed', String(page === 'game'));
    if (modeRec) modeRec.setAttribute('aria-pressed', String(page === 'replay'));
  }

  // the overlay (the game page only)
  function open(url, page) {
    if (!game) { location.href = url; return; }
    if (!overlay) {
      overlay = el('div'); overlay.id = 'site-overlay';
      frame = el('iframe'); frame.title = $t`Kaiserfall: die Seite`;
      overlay.appendChild(frame); document.body.appendChild(overlay);
    }
    var bar = mount.closest('header') || mount;
    overlay.style.setProperty('--menu-overlay-top', Math.round(bar.getBoundingClientRect().bottom) + 'px');
    frame.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'embed=1';
    overlay.classList.add('open');
    mark(page || url.split('/')[1]);
  }
  function close() {
    if (embedded) { try { window.parent.bollwerkMenu.close(); } catch (e) { window.top.location.href = '/'; } return; }
    if (!game) { location.href = GAME; return; }
    if (overlay) { overlay.classList.remove('open'); frame.src = 'about:blank'; }
    mark('game');
  }
  function recording() {
    var r = window.bollwerkRecorder;
    if (!game || !r) return open('/replay/', 'replay');
    r.ensure().then(function (s) { open(s ? '/replay/?s=' + s.id + '&e=' + s.seq : '/replay/', 'replay'); });
  }
  var slots = {}, loaded = {};
  /** a place in the header for another module (the account button): slot('account') -> its element */
  function slot(name) { return slots[name] || null; }
  /** the files a server plug-in wants in the header (/api/pulse `header`), each loaded once */
  function extend(files) {
    (files || []).forEach(function (f) {
      if (loaded[f] || !/^\/site\/[a-z0-9._-]+\.(js|css)$/.test(f)) return;
      loaded[f] = 1;
      if (document.querySelector('link[href^="' + f + '"], script[src^="' + f + '"]')) return;
      var n = /\.css$/.test(f) ? document.createElement('link') : document.createElement('script');
      if (assetVersion) f += '?v=' + encodeURIComponent(assetVersion);
      if (n.tagName === 'LINK') { n.rel = 'stylesheet'; n.href = f; } else { n.src = f; n.defer = true; }
      document.head.appendChild(n);
    });
  }
  window.bollwerkMenu = { open: open, close: close, embedded: embedded, link: link, slot: slot };

  // === window.bollwerkSite: the site as data, for the game page ===
  // In the game the interface is the game's: no site menu is drawn there. The game's own controls get from here
  //   nav                 [{id, label, href, title, icon (a symbol of the theme's sprite: <use href=icon>), live, count}], kept current
  //                       (/api/pulse every 30 s; a 'bollwerk:nav' event on window when it changed)
  //   setPreview(room, image)   the game's rendered picture of a room (a data: URL or a canvas), kept in this browser
  //                       for its card (at most 6 rooms, 300 KB each)
  var ICONS = { lobby: '/assets/icons.svg#map', live: '/assets/icons.svg#live', replay: '/assets/icons.svg#replay', rank: '/assets/icons.svg#rank', squad: '/assets/icons.svg#squad', training: '/assets/icons.svg#coach',
    system: '/assets/icons.svg#system' };
  var site = { nav: [{ id: 'lobby', label: $t`Start`, href: LOBBY, title: $t`meine Spiele, ein neues Spiel, die laufenden Räume`, icon: ICONS.lobby, live: false, count: 0 }]
    .concat(PAGES.map(function (p) { return { id: p[0], label: p[1], href: '/' + p[0] + '/', title: p[2], icon: ICONS[p[0]], live: false, count: 0 }; })) };
  var systemItem = site.nav.splice(site.nav.findIndex(function (n) { return n.id === 'system'; }), 1)[0];
  window.addEventListener('bollwerk-account', function (e) {
    var admin = !!(e.detail.user && e.detail.user.admin);
    if (admin === site.nav.includes(systemItem)) return;
    if (admin) site.nav.push(systemItem); else site.nav.splice(site.nav.indexOf(systemItem), 1);
    window.dispatchEvent(new CustomEvent('bollwerk:nav', { detail: site.nav }));
  });
  function navState(d) {
    var before = JSON.stringify(site.nav.map(function (n) { return [n.live, n.count]; }));
    site.nav.forEach(function (n) { if (n.id === 'live') n.live = !!d.live; });
    if (before !== JSON.stringify(site.nav.map(function (n) { return [n.live, n.count]; }))) window.dispatchEvent(new CustomEvent('bollwerk:nav', { detail: site.nav }));
  }
  site.setPreview = function (room, image) {
    try {
      if (!/^[A-Za-z0-9-]{4,60}$/.test(String(room))) return false;
      var url = typeof image === 'string' ? image : image && image.toDataURL ? image.toDataURL('image/jpeg', 0.7) : '';
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(url) || url.length > 300000) return false;
      var idx = JSON.parse(localStorage.getItem('bollwerk.previews') || '[]').filter(function (x) { return x !== room; });
      idx.unshift(room);
      idx.splice(6).forEach(function (old) { localStorage.removeItem('bollwerk.preview.' + old); });
      localStorage.setItem('bollwerk.preview.' + room, url); localStorage.setItem('bollwerk.previews', JSON.stringify(idx));
      return true;
    } catch (e) { return false; }
  };
  window.bollwerkSite = site;
  if (game) {                                            // the game page draws no header: only the states are kept current
    var beat = function () { if (!document.hidden) fetch('/api/pulse').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d) { navState(d); /* accounts start: the account window in the game too */ extend(d.header); /* accounts end */ } }).catch(function () {}); };
    beat(); setInterval(beat, 30000);
  }
  if (embedded) { document.documentElement.classList.add('embedded'); return; }

  function build() {
    // in the game the interface is the game's alone (owner, 2026-10-02): no site menu there; the game page gets the
    // site through window.bollwerkSite
    if (game) {
      mount.hidden = true;
      // still for the player in a game: the tab's title and icon say when it is his turn in ANOTHER of his rooms, and
      // the notification he asked for comes (the list itself is drawn into nothing here)
      myRooms(el('button'), el('span'), el('div'));
      return;
    }
    // the look is /theme.css: the bar is .bw-bar, its entries .bw-btn (the current page .on), counters .bw-badge
    if (!mount) { mount = el('header', 'bw-bar'); mount.id = 'site-menu'; mount.dataset.page = here; document.body.insertBefore(mount, document.body.firstChild); }
    mount.setAttribute('aria-label', $t`Hauptmenü`);
    if (here !== 'lobby') {
      var brand = el('a', 'bw-brand', $t`Hauptmenü`);
      brand.href = LOBBY;
      mount.appendChild(brand);
    }

    var panel = el('div', 'sm-panel');
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      if (!mine.hidden) { closeRooms(); roomsB.focus(); }
    });

    var nav = el('nav', 'sm-links'); nav.setAttribute('aria-label', $t`Seiten`);
    nav.hidden = here !== 'lobby';
    PAGES.forEach(function (p, index) {
      var a = el('a', '', p[1]);
      var section = ['live','rank','training'].includes(p[0]);
      a.href = section ? (here === 'lobby' ? '#' : '/#') + p[0] : '/' + p[0] + '/';
      a.hidden = section;
      a.title = p[2];
      a.appendChild(el('span', 'sm-live-dot bw-dot ok'));
      a.setAttribute('aria-keyshortcuts', String(index + 1));
      if (game) a.addEventListener('click', function (e) { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); open('/' + p[0] + '/', p[0]); });
      links[p[0]] = a; if (p[0] !== 'system') nav.appendChild(a);
    });
    document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || !/^[1-4]$/.test(e.key)) return;
      if (e.target.isContentEditable || e.target.closest('input, textarea, select, [role="textbox"]') || document.querySelector('dialog[open]')) return;
      var dest = links[PAGES[Number(e.key) - 1][0]];
      if (!dest.isConnected) return;
      e.preventDefault();
      dest.click();
    });

    var roomsB = el('button', 'sm-rooms bw-btn', $t`Meine Spiele`); roomsB.type = 'button'; roomsB.title = $t`meine Spiele: die Räume, in denen ich einen Platz habe`; roomsB.setAttribute('aria-expanded', 'false');
    var badge = el('span', 'sm-badge bw-badge warn'); badge.hidden = true; roomsB.appendChild(badge);
    var mine = el('div', 'sm-mine bw-panel'); mine.hidden = true;
    function closeRooms() { mine.hidden = true; roomsB.setAttribute('aria-expanded', 'false'); }
    roomsB.onclick = function () { mine.hidden = !mine.hidden; roomsB.setAttribute('aria-expanded', String(!mine.hidden)); if (!mine.hidden) poll(); };
    document.addEventListener('click', function (e) { if (!mine.contains(e.target) && !roomsB.contains(e.target)) closeRooms(); });

    slots.account = el('span', 'sm-slot'); slots.account.id = 'site-account';
    var own = here === 'lobby' || here === 'profil' || here === 'profile';      // the title page and the own profile bring the corner themselves
    if (here === 'lobby') {
      var notify = el('span'); notify.id = 'turn-notify';
      mine.appendChild(notify);
    }
    // every other page: the same row as the title page (lobby/corner.js: friends, sound, language, one's own name), not a header of its own
    if (!own) {
      if (!document.querySelector('link[href^="/lobby/corner.css"]')) { var css = el('link'); css.rel = 'stylesheet'; css.href = '/lobby/corner.css?v=1'; document.head.appendChild(css); }
      var row = el('div', 'sm-corner'); panel.appendChild(row);
      import('/lobby/corner.js?v=2').then(function (m) { m.corner(row); }).catch(function () { panel.appendChild(slots.account); });
    } else panel.appendChild(slots.account);
    myRooms(roomsB, badge, mine, notify);
    function role(state) {
      if (state.user && state.user.admin) {
        if (!links.system.isConnected) nav.appendChild(links.system);
      } else links.system.remove();
    }
    window.addEventListener('bollwerk-account', function (e) { role(e.detail); });
    if (window.bollwerkAccount) role(window.bollwerkAccount.me());
    if (game) roomBanner();
    mount.append(panel, nav, mine);
    mark(here);

    // the lights: Live while somebody plays
    function pulse() {
      if (document.hidden) return;
      fetch('/api/pulse').then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d) return;
          links.live.dataset.live = d.live ? '1' : '0';
          navState(d);
          extend(d.header);
        }).catch(function () {});
    }
    pulse(); setInterval(pulse, 30000);
  }
  // === my rooms ===
  var KINDS = { live: $t`Live-Partie`, turn: $t`Feldpost` }, STATES = { waiting: $t`wartet auf den Beginn`, running: $t`läuft`, paused: $t`pausiert`, finished: $t`beendet` };
  var poll = function () {};
  function stored() {
    try {
      var all = JSON.parse(localStorage.getItem('bollwerk.seats') || '{}') || {};
      return Object.keys(all).map(function (id) { return { id: id, t: all[id].t || 0 }; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 30);
    } catch (e) { return []; }
  }
  function pref(v) { try { if (v !== undefined) localStorage.setItem('bollwerk.notify', v ? '1' : ''); return localStorage.getItem('bollwerk.notify') === '1'; } catch (e) { return false; } }
  function myRooms(button, badge, box, notify) {
    var title0 = document.title, icon = null, before = null;
    function signal(n) {
      badge.hidden = !n; badge.textContent = n;
      document.title = (n ? '(' + n + ') ' : '') + title0;
      if (n && !icon) {
        icon = document.createElement('link'); icon.rel = 'icon';
        icon.href = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="#ffd978"/><circle cx="8" cy="8" r="3" fill="#0e0b07"/></svg>');
        document.head.appendChild(icon);
      } else if (!n && icon) { icon.remove(); icon = null; }
    }
    function drawList(list) {
      box.textContent = '';
      box.appendChild(el('div', 'sm-mine-head', $t`Meine Spiele`));
      if (!list.length) box.appendChild(el('div', 'sm-mine-note', $t`Du hast noch keine Partie begonnen.`));
      list.forEach(function (m) {
        var r = m.room, a = el('a', 'sm-mine-row' + (m.wants ? ' due' : ''));
        a.href = '/' + m.id; a.target = '_top';
        var t = r.turn ? r.seats[r.turn.seat] : null;
        a.appendChild(el('b', '', m.id + ' · #' + r.num));
        a.appendChild(el('span', '', (KINDS[r.kind] || r.kind) + ' · ' + STATES[r.state]));
        a.appendChild(el('span', m.wants ? 'sm-due' : '', r.state === 'finished' ? '' : m.my_turn ? (r.turn.since ? $t`Du bist am Zug, seit ${L.lasts(r.turn.since)}` : $t`Du bist am Zug`)
          : t ? $t`Am Zug: ${L.name(t.name)}` + (t.kind === 'human' && !t.present ? ' (' + $t`nicht da` + (t.last_seen ? ', ' + $t`zuletzt ${L.ago(t.last_seen)}` : '') + ')' : '') : ''));
        box.appendChild(a);
      });
    }
    function draw(list) {
      if (!notify) drawList(list);
      var can = typeof Notification !== 'undefined', n = el('button', 'sm-mine-notify bw-btn');
      n.type = 'button';
      n.textContent = !can ? $t`Dieser Browser kann nicht benachrichtigen` : pref() && Notification.permission === 'granted' ? $t`Benachrichtigungen: an (ausschalten)` : $t`Benachrichtigen, wenn ich am Zug bin`;
      n.disabled = !can;
      n.onclick = function (e) {
        e.stopPropagation();
        if (pref() && Notification.permission === 'granted') { pref(false); draw(list); return; }
        Notification.requestPermission().then(function (p) { pref(p === 'granted'); draw(list); });
      };
      if (here === 'lobby') {
        if (can) notify.replaceChildren(n);
        return;
      }
      box.appendChild(n);
      box.appendChild(el('div', 'sm-mine-note', $t`Benachrichtigungen kommen, solange Kaiserfall in einem Tab geöffnet ist.`));
      var make = el('a', 'sm-mine-new bw-btn', $t`Neues Spiel starten …`); make.href = LOBBY + '?new=1'; make.target = '_top'; box.appendChild(make);
    }
    poll = function () {
      var have = stored();
      if (!have.length && !window.bollwerkAccount) { signal(0); draw([]); return; }
      fetch('/api/rooms/mine', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: JSON.stringify({ account: true, rooms: have.map(function (h) { return { id: h.id }; }) }) })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
          if (!d) return;
          var list = [], due = {};
          d.rooms.forEach(function (m, i) {
            if (m.gone) return;
            // his turn, and he is not in that room right now (in this or another tab)
            m.wants = m.my_turn && !m.room.seats[m.seat].present && m.room.seats.filter(function (s) { return s.kind === 'human'; }).length > 1;      // the computer does not mind waiting
            if (m.wants) due[m.id] = 1;
            list.push(m);
          });
          signal(Object.keys(due).length); draw(list);
          if (before && pref() && typeof Notification !== 'undefined' && Notification.permission === 'granted')
            list.forEach(function (m) { if (m.wants && !before[m.id]) { try { new Notification($t`Kaiserfall: Du bist am Zug`, { body: $t`Raum ${m.id} · #${String(m.room.num)}`, tag: 'bollwerk-' + m.id }); } catch (e) { /* not allowed here */ } } });
          before = due;
        }).catch(function () {});
    };
    poll(); setInterval(function () { if (!document.hidden || pref()) poll(); }, 45000);
  }

  // === the game page's banner ===
  function roomBanner() {
    var bar = null, asked = /[?&]room=([A-Za-z0-9]{6})/.exec(location.search) || /^\/([a-z]+-[a-z]+-\d{3})$/.exec(location.pathname), t0 = Date.now();
    setInterval(function () {
      var c = window.bollwerkRoom, st = c && c.status ? c.status() : null, text = st ? st.text : '';
      if (!c && asked && Date.now() - t0 > 6000) text = $t`Raum ${asked[1].toUpperCase()} lässt sich im Spiel selbst noch nicht öffnen: Hier läuft ein eigenes Spiel. Zuschauen geht über Live.`;
      if (!text) { if (bar) bar.hidden = true; return; }
      if (!bar) { bar = el('div', 'bw-tip'); bar.id = 'site-room-banner'; bar.setAttribute('role', 'status'); document.body.appendChild(bar); }
      var host = mount.closest('header') || mount;
      bar.style.top = Math.round(host.getBoundingClientRect().bottom + 8) + 'px';
      if (bar.textContent !== text) bar.textContent = text;
      bar.hidden = false;
    }, 2000);
  }

  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
