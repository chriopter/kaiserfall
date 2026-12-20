// account.js -- the account in the header: log in, register, the way to the own profile, log out
// (a classic script, no imports; the header loads it on every page: /api/pulse `header`, menu.js; account.css)
//
//   the name      in the header's slot (window.bollwerkMenu.slot('account')) and, on the game page (no header there), in the
//                 pane "Meine Spiele" that "minimieren" opens over the running game: "Anmelden" ─▶ the window;
//                 logged in: the name, a link to the own profile. Everything else about the account is there
//   "Abmelden"    while logged in, beside "Musik" and "Effekte" on the title page; exitButton() makes one for the profile
//   the window    a <dialog> over the page: on the game page the game keeps running behind it
//        register   POST /api/account/register/options ─▶ navigator.credentials.create() ─▶ …/register/verify
//                   ─▶ "Wie heißt du?" with the free name the server gave ─▶ …/name
//        log in     POST …/login/options ─▶ navigator.credentials.get() (no name typed: the browser offers the
//                   passkeys of this site; in the name field also as passkey autofill) ─▶ …/login/verify
//   this browser's games   become the account's by themselves, see "this browser's games" below
//   every POST carries X-Bollwerk: 1 (the server's CSRF check); the session is an HttpOnly cookie, never seen here
//
//   window.bollwerkAccount: { me(), ready (a promise), open(), register(name), login(), logout(everywhere), remove(name),
//                             addPasskey(), fresh(), claim(), call(path, body), onChange(fn), exitButton(), supported() }
(function () {
  'use strict';
  if (window.bollwerkAccount) return;
  var L = window.bollwerkLang, $t = L.t;
  var SEATS = 'bollwerk.seats', CODES = 'bollwerk.rooms', OWNERS = 'bollwerk.owners';
  var state = { available: true, note: '', user: null, fresh: false, loaded: false, claimed: 0 }, listeners = [];
  var embedded = /[?&]embed=1(&|$)/.test(location.search) && window.parent !== window;

  function el(tag, cls, text, kids) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== null && text !== undefined) n.textContent = String(text);
    (kids || []).forEach(function (k) { if (k) n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return n;
  }
  function store(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* no storage */ }
    return null;
  }

  // === the server ===
  function call(path, body) {
    var opt = { credentials: 'same-origin', headers: {} };
    if (body !== undefined) { opt.method = 'POST'; opt.headers = { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }; opt.body = JSON.stringify(body); }
    return fetch('/api/account/' + path, opt).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (d) {
        if (!r.ok) { var e = new Error((d && $t(d.error)) || $t`Fehler ${r.status}`); e.status = r.status; throw e; }
        return d;
      });
    });
  }
  function changed() {
    // inside a frame of the title page: what changed here, the page around it must know
    if (embedded && state.loaded) { try { var over = window.parent.bollwerkAccount, was = over && over.me().user, is = state.user; if (over && (was && was.name) !== (is && is.name)) over.refresh(); } catch (e) { /* not ours */ } }
    window.dispatchEvent(new CustomEvent('bollwerk-account', {detail: state}));
    if (state.loaded && !(state.user && state.user.admin) && /^\/(system|warroom)\//.test(location.pathname)) {
      location.replace('/');
    }
    listeners.forEach(function (fn) { try { fn(state); } catch (e) { console.error(e); } }); }
  /** the account's language is the one that counts: this browser takes it over and shows the page anew. An account that
   *  never chose one keeps what this browser speaks. Once a visit at most, and only where the browser keeps the cookie. */
  function follow(user) {
    if (!user || !user.lang || user.lang === L.lang || embedded) return false;
    try { if (sessionStorage.getItem('bollwerk.lang') === user.lang) return false; sessionStorage.setItem('bollwerk.lang', user.lang); } catch (e) { return false; }
    if (!L.remember(user.lang)) return false;
    location.reload();
    return true;
  }
  /** without an account one is Gast#1234, the same number as long as this browser keeps it; the server allows no other name */
  function guest() {
    try { if (!/^Gast#\d{4}$/.test(localStorage.getItem('bollwerk.name') || '')) localStorage.setItem('bollwerk.name', 'Gast#' + (1000 + Math.floor(Math.random() * 9000))); } catch (e) { /* the server gives one */ }
  }
  function refresh() {
    return call('me').then(function (d) {
      state.available = d.available; state.note = $t(d.note || ''); state.user = d.user; state.fresh = d.fresh; state.loaded = true;
      if (d.user) { try { localStorage.setItem('bollwerk.name', d.user.name); } catch (e) { /* not kept */ } }
      else if (d.available) guest();
      follow(d.user);
    }).catch(function () { state.loaded = true; }).then(function () { changed(); adopt(); return state; });
  }

  // === WebAuthn: JSON <-> the browser's buffers ===
  function dec(s) {
    var b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), out = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out.buffer;
  }
  function enc(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function creation(pk) {
    var o = Object.assign({}, pk);
    o.challenge = dec(pk.challenge);
    o.user = Object.assign({}, pk.user, { id: dec(pk.user.id) });
    o.excludeCredentials = (pk.excludeCredentials || []).map(function (c) { return Object.assign({}, c, { id: dec(c.id) }); });
    return o;
  }
  function request(pk) {
    var o = Object.assign({}, pk);
    o.challenge = dec(pk.challenge);
    o.allowCredentials = (pk.allowCredentials || []).map(function (c) { return Object.assign({}, c, { id: dec(c.id) }); });
    return o;
  }
  function created(c) {
    var r = c.response;
    return { id: c.id, rawId: enc(c.rawId), type: c.type, authenticatorAttachment: c.authenticatorAttachment || undefined,
      response: { clientDataJSON: enc(r.clientDataJSON), attestationObject: enc(r.attestationObject), transports: r.getTransports ? r.getTransports() : [] } };
  }
  function asserted(c) {
    var r = c.response;
    return { id: c.id, rawId: enc(c.rawId), type: c.type, authenticatorAttachment: c.authenticatorAttachment || undefined,
      response: { clientDataJSON: enc(r.clientDataJSON), authenticatorData: enc(r.authenticatorData), signature: enc(r.signature), userHandle: r.userHandle ? enc(r.userHandle) : undefined } };
  }
  function supported() { return !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create); }
  /** what a failed browser dialog means, in words */
  function explain(e) {
    if (e && e.status) return e.message;
    var n = e && e.name;
    if (n === 'NotAllowedError') return $t`Abgebrochen, oder dieses Gerät hat keinen passenden Passkey für Kaiserfall.`;
    if (n === 'InvalidStateError') return $t`Dieser Passkey ist für dieses Konto schon eingetragen.`;
    if (n === 'SecurityError') return $t`Der Browser lässt Passkeys auf dieser Adresse nicht zu.`;
    if (n === 'AbortError') return '';
    return e && e.message ? $t`Das hat nicht geklappt: ${e.message}` : $t`Das hat nicht geklappt.`;
  }

  // === this browser's games ===
  // A room this browser holds a seat in (room.js: bollwerk.seats, the seat cookie opens it; older entries: a join code in
  // bollwerk.rooms) becomes the logged-in account's when the seat is nobody's. Nothing is shown and nothing is asked.
  //
  //   look    POST /api/rooms/mine: who owns these seats? (reads only)
  //   take    the same with {claim: true}, only for the rooms where the seat is free and the account has no other seat
  //           (with two seats in one room the server would lead the account to the first one)
  //
  // bollwerk.owners remembers the answer, so a room is asked about once: {room: <profile id>: that account's;
  // '~<profile id>': kept for that account, which logged out before the seat was its; '-<time>': the seat does not open}.
  // A seat of another account is never touched: not here, and the server refuses it too (accounts.py link_seat).
  var adopting = null, adoptAfter = 0;
  /** [{id, t, code}] newest first; code null: the room's seat cookie opens it */
  function heldRooms() {
    var old = store(CODES) || {}, all = Object.assign({}, old, store(SEATS) || {});
    return Object.keys(all).filter(function (id) { return all[id] && typeof all[id] === 'object'; })
      .map(function (id) { return { id: id, t: all[id].t || 0, code: old[id] && typeof old[id].code === 'string' && old[id].code ? old[id].code : null }; })
      .sort(function (a, b) { return b.t - a.t; });
  }
  /** the notes about the rooms still held, with `fn(room, note)` giving the new ones (undefined: as it was) */
  function note(fn) {
    var was = store(OWNERS) || {}, now = {};
    heldRooms().forEach(function (r) { var v = fn(r, was[r.id]); if (v === undefined) v = was[r.id]; if (v) now[r.id] = v; });
    store(OWNERS, now);
  }
  function mine(rooms, take) {
    var body = { rooms: rooms.map(function (r) { return { id: r.id, code: r.code }; }) };
    if (take) body.claim = true;
    return fetch('/api/rooms/mine', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('rooms/mine ' + r.status); return r.json(); })
      .then(function (d) { var by = {}; (d.rooms || []).forEach(function (m) { by[m.id] = m; }); return by; });
  }
  /** -> how many rooms became the account's now */
  function claim() {
    if (!state.user) return Promise.resolve(0);
    if (adopting) return adopting;
    var me = state.user.id, owners = store(OWNERS) || {}, n = 0;
    var ask = heldRooms().filter(function (r) { var o = owners[r.id]; return !o || o === '~' + me || (o[0] === '-' && o !== '-' + r.t); }).slice(0, 30);
    if (!ask.length) return Promise.resolve(0);
    function owner(m) { return ((m.room.seats || []).find(function (s) { return s.seat === m.seat; }) || {}).profile; }
    adopting = mine(ask, false).then(function (by) {
      var free = {};
      note(function (r) {
        var m = by[r.id];
        if (!m) return undefined;
        if (m.gone || !m.room) return '-' + r.t;
        if (owner(m)) return owner(m);
        if (m.room.seats.some(function (s) { return s.profile === me; })) return me;
        free[r.id] = true;
        return undefined;
      });
      var take = ask.filter(function (r) { return free[r.id]; });
      if (!take.length || !state.user || state.user.id !== me) return 0;
      return mine(take, true).then(function (got) {
        note(function (r) {
          var m = free[r.id] && got[r.id], who = m && m.room && owner(m);
          if (who === me) n++;
          return who || undefined;
        });
        return n;
      });
    });
    var done = function () { adopting = null; };
    adopting.then(done, done);
    return adopting;
  }
  /** claim(), quietly; after a failure not again for five minutes */
  function adopt() {
    if (!state.user || Date.now() < adoptAfter) return;
    claim().then(function (n) { if (n) { state.claimed += n; changed(); } }).catch(function () { adoptAfter = Date.now() + 300000; });
  }

  // === the ceremonies ===
  var asking = Promise.resolve();                      // one options request at a time: each one replaces this browser's challenge
  function options(path, body) {
    var p = asking.then(function () { return call(path, body); });
    asking = p.catch(function () {});
    return p;
  }
  function signedIn(d) {
    state.user = d.user; state.fresh = true;
    try { localStorage.setItem('bollwerk.name', d.user.name); localStorage.setItem('bollwerk.passkey', '1'); } catch (e) { /* not kept */ }
    if (follow(d.user)) return d;
    changed();
    adoptAfter = 0; adopt();                           // a failure there does not undo the login
    return d;
  }
  function register() {
    return options('register/options', {})
      .then(function (o) { return navigator.credentials.create({ publicKey: creation(o.publicKey) }); })
      .then(function (c) { return call('register/verify', { credential: created(c) }); })
      .then(signedIn);
  }
  /** the passkey this device knows, at once and without a window of ours, where the browser can (immediate mediation); rejects
   *  when there is none */
  function atOnce() {
    var can = window.PublicKeyCredential && PublicKeyCredential.getClientCapabilities;
    if (!can) return Promise.reject(new Error('cannot'));
    return PublicKeyCredential.getClientCapabilities().then(function (c) { if (!c || c.immediateGet !== true) throw new Error('cannot'); return login({ immediate: true }); });
  }
  /** opt.immediate: see atOnce() */
  function login(opt) {
    opt = opt || {};
    return options('login/options', {})
      .then(function (o) {
        var q = { publicKey: request(o.publicKey) };
        if (opt.immediate) q.mediation = 'immediate';
        return navigator.credentials.get(q);
      })
      .then(function (c) { return call('login/verify', { credential: asserted(c) }); })
      .then(signedIn);
  }
  /** the passkey shown in the last ten minutes? If not: the browser asks for it (the same account must answer) */
  function fresh() {
    var who = state.user && state.user.id;
    return refresh().then(function () {
      if (!state.user) throw new Error($t`Du bist nicht mehr angemeldet.`);
      if (state.fresh) return true;
      return login().then(function () {
        if (!state.user || state.user.id !== who) throw new Error($t`Das war der Passkey eines anderen Kontos: Du bist jetzt dort angemeldet.`);
        return true;
      });
    });
  }
  function addPasskey() {
    return fresh().then(function () { return options('passkeys/options', {}); })
      .then(function (o) { return navigator.credentials.create({ publicKey: creation(o.publicKey) }); })
      .then(function (c) { return call('passkeys/verify', { credential: created(c) }); });
  }
  /** another name; the passkey on this device learns it too, where the browser can tell it */
  function rename(name) {
    return call('name', { name: name }).then(function (d) {
      state.user = d.user; try { localStorage.setItem('bollwerk.name', d.user.name); } catch (e) { /* not kept */ }
      try { if (window.PublicKeyCredential && PublicKeyCredential.signalCurrentUserDetails) PublicKeyCredential.signalCurrentUserDetails(d.passkey).catch(function () {}); } catch (e) { /* the old name stays there */ }
      changed(); return d.user;
    });
  }
  function gone() { state.user = null; state.fresh = false; changed(); }
  function logout(everywhere) {
    var me = state.user && state.user.id;
    return call(everywhere ? 'logout-all' : 'logout', {}).then(function () {
      // what was played until now is this account's: whoever logs in here next does not get it
      if (me) note(function (r, was) { return was && was[0] !== '-' ? was : '~' + me; });
      gone();
    });
  }
  /** delete the account; its seats stay without an owner: no other account of this browser picks them up */
  function remove(name) {
    var me = state.user && state.user.id;
    return call('delete', { name: name }).then(function () {
      if (me) note(function (r, was) { return was && was !== '~' + me && was[0] !== '-' ? was : me; });
      gone();
    });
  }

  // === the window ===
  var dialog = null, seat = null;                       // seat: a place on the page that shows the same instead of a window (the title page's tab)
  function close() {
    if (!dialog) return;
    if (dialog === seat) { dialog.textContent = ''; dialog = null; seated(); return; }
    dialog.close(); dialog.remove(); dialog = null;
    if (document.activeElement === document.body) refocus();        // the button that opened it is the name now
  }
  /** under: the button it hangs from, then it is no window but a small pane below that button */
  function open(under) {
    if (embedded) { try { if (window.parent.bollwerkAccount) return window.parent.bollwerkAccount.open(); } catch (e) { /* not ours */ } }
    if (state.user) { location.href = PROFILE; return; }
    if (under && dialog && dialog.under === under) return close();      // pressed again
    show(draw, under);
  }
  /** `host` keeps the two ways in, and the question for the name after "Konto anlegen", as long as nobody is logged in */
  function settle(host) { seat = host; seated(); }
  function seated() {
    if (!seat || (dialog && dialog !== seat) || (dialog === seat && seat.querySelector('.acct-name'))) return;
    if (state.user || !state.loaded) { if (dialog === seat) dialog = null; seat.textContent = ''; return; }
    if (dialog === seat && seat.firstChild) return;
    dialog = seat; draw();
  }
  addEventListener('pointerdown', function (e) { if (dialog && dialog.under && !dialog.contains(e.target) && !dialog.under.contains(e.target)) close(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && dialog && dialog.under) { e.stopPropagation(); var b = dialog.under; close(); b.focus(); } }, true);
  function show(fill, under) {
    if (dialog === seat) dialog = null;
    close();
    dialog = el('dialog', 'acct-dialog bw-panel bw-dialog');
    dialog.setAttribute('aria-label', $t`Konto`);
    dialog.addEventListener('close', function () { if (dialog) { dialog.remove(); dialog = null; } });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
    document.body.appendChild(dialog);
    fill();
    if (under && dialog.show) {
      var r = under.getBoundingClientRect(), wide = document.documentElement.clientWidth;
      dialog.under = under; dialog.classList.add('acct-drop'); dialog.style.top = Math.round(r.bottom + scrollY + 8) + 'px'; dialog.style.right = Math.max(12, Math.round(wide - r.right)) + 'px'; dialog.show();
      if (r.right < dialog.offsetWidth + 12) { dialog.style.right = 'auto'; dialog.style.left = Math.max(12, Math.round(r.left)) + 'px'; }      // at the left edge it hangs to the right
      if (r.bottom + 8 + dialog.offsetHeight > innerHeight && r.top > dialog.offsetHeight + 20) dialog.style.top = Math.round(r.top + scrollY - dialog.offsetHeight - 8) + 'px';      // no room below: above it
    } else if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
    var name = dialog.querySelector('.acct-name input'); if (name) { name.focus(); name.select(); }
  }
  function head(title) {
    if (dialog === seat) return el('div', 'acct-head', null, [el('h2', null, title)]);
    var x = el('button', 'acct-x bw-btn', '×'); x.type = 'button'; x.title = $t`schließen`; x.setAttribute('aria-label', $t`schließen`); x.onclick = close;
    return el('div', 'acct-head', null, [el('h2', null, title), x]);
  }
  function draw() {
    if (!dialog) return;
    dialog.textContent = '';
    var msg = el('p', 'acct-msg'); msg.setAttribute('role', 'status');
    function busy(on, text) { dialog.querySelectorAll('button.acct-go').forEach(function (b) { b.disabled = on; }); msg.className = 'acct-msg'; msg.textContent = text || ''; }
    function fail(e) { busy(false); msg.className = 'acct-msg bad'; msg.textContent = explain(e); }

    if (!state.available) {
      dialog.appendChild(head($t`Konto`));
      dialog.appendChild(el('p', null, state.note || $t`Anmeldung kommt bald.`));
      dialog.appendChild(el('p', 'acct-note bw-quiet', $t`Spielen geht auch ohne Konto.`));
      return;
    }
    if (!supported()) {
      dialog.appendChild(head($t`Konto`));
      dialog.appendChild(el('p', null, $t`Dieser Browser kann keine Passkeys.`));
      dialog.appendChild(el('p', 'acct-note bw-quiet', $t`Spielen geht auch ohne Konto.`));
      return;
    }
    // who has been here before logs in, who has not begins; the other way stands below, quieter. No site may ask whether there is a passkey
    var before = false; try { before = localStorage.getItem('bollwerk.passkey') === '1'; } catch (e) { /* none */ }
    function way(text, main, wait, go, then) {
      var b = el('button', 'bw-btn acct-go' + (main ? ' primary' : ''), text); b.type = 'button';
      b.onclick = function () { busy(true, wait); go().then(then).catch(fail); };
      return b;
    }
    var enter = way(before ? $t`Mit Passkey anmelden` : $t`Ich habe schon einen Passkey`, before, $t`Passkey bestätigen …`, function () { return login(); }, close);
    var make = way($t`Konto anlegen`, !before, $t`Passkey erstellen …`, register, function () { if (dialog) naming(); else show(naming); });
    dialog.appendChild(head(before ? $t`Anmelden` : $t`Willkommen`));
    dialog.appendChild(el('p', 'acct-why', $t`Nur ein Passkey: Fingerabdruck, Gesicht oder PIN. Kein Passwort, keine E-Mail.`));
    dialog.appendChild(el('div', 'acct-ways', null, before ? [enter, make] : [make, enter]));
    dialog.appendChild(msg);
  }

  /** right after "Konto anlegen", in the same window: the account has a free name already, here it gets the one its owner
   *  wants; closed, the proposed one stays */
  function naming() {
    var given = state.user.name, form = el('form', 'acct-form acct-name'), input = el('input', 'bw-input'), go = el('button', 'bw-btn primary acct-go', $t`Fertig`), msg = el('p', 'acct-msg');
    dialog.textContent = '';
    input.value = given; input.maxLength = 20; input.autocomplete = 'off'; input.spellcheck = false; input.enterKeyHint = 'done'; input.setAttribute('aria-label', $t`Dein Name`);
    go.type = 'submit'; msg.id = 'acct-name-msg'; msg.setAttribute('role', 'alert'); input.setAttribute('aria-describedby', msg.id);
    input.oninput = function () { msg.className = 'acct-msg'; msg.textContent = ''; input.removeAttribute('aria-invalid'); };
    form.onsubmit = function (e) {
      e.preventDefault();
      var name = input.value.trim();
      if (name === given) { close(); return; }
      var mine = dialog; go.disabled = true; input.oninput();
      rename(name).then(function () { if (dialog === mine) close(); }).catch(function (err) {
        go.disabled = false; msg.className = 'acct-msg bad'; msg.textContent = explain(err); input.setAttribute('aria-invalid', 'true'); input.focus();
      });
    };
    form.append(input, msg, go);
    dialog.append(head($t`Wie heißt du?`), form);
    input.focus(); input.select();
  }

  // === the name in the header's slot and in the pane "Meine Spiele", "Abmelden" at the top right ===
  var PROFILE = '/profile/', mounts = [];                // [{host, node}]
  function toast(text, bad) {
    var box = document.querySelector('.bw-toasts') || document.body.appendChild(el('div', 'bw-toasts'));
    var n = el('div', 'bw-toast acct-toast' + (bad ? ' bad' : ''), text); n.setAttribute('role', 'status');
    box.appendChild(n);
    setTimeout(function () { n.remove(); }, bad ? 7000 : 3000);
  }
  function refocus() { var m = mounts.filter(function (x) { return document.body.contains(x.node); })[0]; if (m) m.node.focus({ preventScroll: true }); }
  function paintOne(m) {
    var kind = state.user ? 'a' : 'button';
    if (!m.node || m.node.localName !== kind) {
      var n = el(kind, 'bw-btn acct-button');
      if (state.user) { n.href = PROFILE; n.target = '_top'; n.title = $t`Mein Profil`; }
      else { n.type = 'button'; n.onclick = function () { atOnce().catch(function () { open(n); }); }; }
      if (m.node) m.node.replaceWith(n); else m.host.appendChild(n);
      m.node = n;
    }
    m.node.innerHTML = '<svg class="acct-sign" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21C4 16 7.5 14 12 14S20 16 20 21"/></svg>';
    m.node.appendChild(document.createTextNode(state.user ? state.user.name : $t`Anmelden`));
    if (state.user) m.node.setAttribute('aria-label', $t`${state.user.name}, mein Profil`);
    else m.node.title = state.available ? '' : state.note || $t`Anmeldung kommt bald`;
  }
  /** "Abmelden" with its door, in the look of "Musik" and "Effekte" */
  function exitButton() {
    var b = el('button', 'acct-exit'); b.type = 'button';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4H5V20H13M10 12H21M17 8L21 12L17 16"/></svg>';
    b.appendChild(document.createTextNode($t`Abmelden`)); b.title = $t`Abmelden`; b.setAttribute('aria-label', $t`Abmelden`);
    b.onclick = function () {
      b.disabled = true;
      logout(false).then(function () { toast($t`Abgemeldet`); refocus(); }).catch(function (e) { b.disabled = false; toast(explain(e), true); });
    };
    return b;
  }
  /** the title page's corner (lobby/audio.js builds it; a browser without sound has none: then it is made here) */
  function paintExit() {
    var hero = document.querySelector('.hero'), box = document.querySelector('.menu-audio');
    if (!hero || embedded) return;
    var b = hero.querySelector('.acct-exit');
    if (!state.user) { if (b) b.remove(); return; }
    if (b) return;
    if (!box) {
      if (window.AudioContext || window.webkitAudioContext) return;       // not there yet
      box = hero.appendChild(el('div', 'menu-audio'));
    }
    box.appendChild(exitButton());
  }
  function paint() { mounts = mounts.filter(function (m) { return document.body.contains(m.host); }); mounts.forEach(paintOne); paintExit(); }
  /** the account's name (or "Anmelden") into `host`; once per host */
  function mountInto(host) {
    if (!host || mounts.some(function (m) { return m.host === host; })) return;
    var m = { host: host, node: null };
    mounts.push(m); paintOne(m);
  }
  function mount() {
    if (embedded) return;
    var m = window.bollwerkMenu;
    mountInto((m && m.slot && m.slot('account')) || document.getElementById('site-account'));
    paintExit();
  }
  // the game page has no header: its pane "Meine Spiele" appears (and is rebuilt) later; so does the title page's corner

  if (!document.querySelector('link[href^="/site/account.css"]')) {
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/site/account.css'; document.head.appendChild(css);
  }
  listeners.push(paint); listeners.push(seated);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
  var ready = refresh();
  mount();
  document.addEventListener('DOMContentLoaded', mount);
  [300, 1500, 4000].forEach(function (ms) { setTimeout(mount, ms); });
  // a page inside the game's overlay follows the game page's account window
  if (embedded) { try { if (window.parent.bollwerkAccount) window.parent.bollwerkAccount.onChange(function () { refresh(); }); } catch (e) { /* not ours */ } }
  window.addEventListener('pageshow', function (e) { if (e.persisted) refresh(); });

  window.bollwerkAccount = {
    me: function () { return state; }, ready: ready, refresh: refresh, open: open, close: close, register: register, login: login, logout: logout,
    remove: remove, addPasskey: addPasskey, fresh: fresh, rename: rename, claim: claim, call: call, explain: explain, supported: supported, heldRooms: heldRooms,
    onChange: function (fn) { listeners.push(fn); }, mount: mountInto, settle: settle, exitButton: exitButton
  };
})();
