// The HUD's controls: keyboard commands, modes, notices and chat.
// No game rules here: view.js asks "which mode counts for this click?" and is told when a key wants something done.
//
//   attack:  a click is one throw; Shift held: until it is won; Ctrl held: the land is worn down and not taken; both: until it is won, and
//            everybody moves on
//   amounts: placing, moving in, marching: Shift all, Ctrl five; 1 to 9 everywhere a share (all, half … a ninth), held, or tapped and then on until it is tapped
//            again. Cmd counts as Ctrl
//   toasts:  toast({icon, text, color, terr, ttl, kind}) ── a stack under the top bar at the right
//
// === keys ===  === pointer ===  === amounts ===  === toasts ===  === chat ===  === panels ===
import { $t, lang, locale } from '../lang/t.js';

// === keys ===
// What a key does, beside the sound module's M and the map's W A S D. Everything else has its button only.
// the key of the main button, held: after a second it goes on by itself, step by step, through the others' fights too, until it is let go
let going = 0, fast = false;
const halt = () => { clearTimeout(going); going = 0; fast = false; }, goOn = wait => { clearTimeout(going); going = setTimeout(() => { if (document.hidden) return halt(); fast = true; onKey('next'); goOn(40); }, wait); };
/** it is held and goes on by itself: the view shows results only, no fight and no pause */
export const racing = () => fast;
addEventListener('keyup', e => { if (KEYS[e.key] === 'next') halt(); }, true); addEventListener('blur', halt);
const KEYS = { ' ': 'next', Enter: 'next', Escape: 'deselect', h: 'hint', v: 'view', b: 'bonuses' };
/** how many troops a click means while a key is held: a share (1: all, 2: half … 9: a ninth) or exactly five */
const HOLD = { Control: { exact: 5 }, Shift: { share: 1 } };
for (let n = 1; n <= 9; n++) HOLD[n] = { share: n };
const holdOf = e => /^(Digit|Numpad)[1-9]$/.test(e.code) ? e.code.slice(-1) : e.key === 'Meta' ? 'Control' : HOLD[e.key] ? e.key : null;

const held = new Set();                    // the keys of HOLD that are down, the newest last
// a number only tapped stays on, until it is tapped again, Escape, or the next phase: a trackpad does not move while a key is held (macOS takes it for typing)
let stuck = '', downAt = 0, spent = false;
export function letGo() { if (stuck) { stuck = ''; first = {}; redraw(); showHand(); } }
addEventListener('pointerdown', () => { spent = true; }, { capture: true, passive: true });
let onKey = () => {}, redraw = () => {};
const elsewhere = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable || e.target?.closest?.('dialog');
addEventListener('keydown', e => {
  if (elsewhere(e)) return;
  const hold = holdOf(e);
  if (hold) { if (!held.has(hold)) { held.add(hold); first = {}; if (/\d/.test(hold)) { spent = stuck === hold; stuck = ''; downAt = performance.now(); } redraw(); } return; }
  if (e.key === 'Escape' && stuck) return letGo();
  const id = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (!id || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (id === 'next') { if (/^(BUTTON|A)$/.test(e.target?.tagName || '')) return; e.preventDefault(); }
  onKey(id);
  if (id === 'next') { halt(); goOn(1000); }
});
addEventListener('keyup', e => { const hold = holdOf(e); if (!hold || !held.delete(hold)) return; if (/\d/.test(hold) && !spent && performance.now() - downAt < 400) stuck = hold; redraw(); });
addEventListener('blur', () => { if (held.size) { held.clear(); redraw(); } });

// === pointer ===
// Whoever types is taken for a writer: the system hides the pointer until the mouse moves, and with every repeat of a held key again (macOS). No page can forbid
// that, so from a key's press until it is let go and the mouse moves, the pointer is drawn here; beside it the share a held number means
const PART = ['', '', '½', '⅓', '¼', '⅕', '⅙', '⅐', '⅛', '⅑'], typed = new Set(), at = [0, 0]; let hand = null, seen = false;
function drawHand(on) {
  if (on && !hand) {
    const css = document.createElement('style'); css.textContent = '.typed,.typed *{cursor:none!important}#hand-drawn{position:fixed;left:-2px;top:-2px;z-index:2147483647;pointer-events:none;width:32px;height:32px;background:url(./assets/cursor.png?v=12)}#hand-drawn b{position:absolute;left:22px;top:-18px;padding:1px 7px 2px;font:600 17px/1.2 var(--sans,sans-serif);color:#ffe2a8;background:#0b1621e6;border:1px solid #b09560;border-radius:5px;white-space:nowrap}#hand-drawn b:empty{display:none}';
    document.head.append(css); hand = document.createElement('div'); hand.id = 'hand-drawn'; hand.append(document.createElement('b')); document.body.append(hand);
  }
  if (!hand) return; document.documentElement.classList.toggle('typed', on); hand.hidden = !on; if (!on) return;
  const n = [...held].filter(k => /\d/.test(k)).pop() || stuck; hand.firstChild.textContent = !n ? '' : n === '1' ? $t`Alle` : PART[n]; hand.style.transform = `translate(${at[0]}px,${at[1]}px)`;
}
/** as it should be now */
function showHand() { drawHand(seen && (typed.size > 0 || !!stuck) && !document.pointerLockElement); }
const drawn = () => document.documentElement.classList.contains('typed'), MODIFIER = /^(Shift|Control|Alt|Meta|CapsLock|Fn)/;
addEventListener('pointermove', e => { seen = e.pointerType === 'mouse'; at[0] = e.clientX; at[1] = e.clientY; if (drawn() || stuck) showHand(); }, { capture: true, passive: true });
addEventListener('keydown', e => { if (!seen || MODIFIER.test(e.key) || e.metaKey || e.ctrlKey || elsewhere(e) || document.pointerLockElement || document.body.classList.contains('afoot')) return; typed.add(e.code); drawHand(true); });
addEventListener('keyup', e => { typed.delete(e.code); if (e.key === 'Meta') typed.clear(); if (drawn()) drawHand(true); });
addEventListener('blur', () => { typed.clear(); drawHand(false); }); document.addEventListener('pointerleave', () => { seen = false; drawHand(false); }); document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) drawHand(false); });

// === amounts ===
// a held key means its share of what was there when it went down: 99 troops, 3 held, every click sets 33. Pressed again it counts anew.
// what: the store one draws from; another one counts for itself, and so does one that has grown
let first = {};
/** how many of `count` troops a click means now: what the held key says, else `base` */
export function amount(count, base, what = null) {
  const digit = [...held].filter(k => /\d/.test(k)).pop(), h = HOLD[digit || (held.has('Shift') ? 'Shift' : held.has('Control') ? 'Control' : stuck)];
  if (!h) return Math.min(count, base);
  if (what !== null && (first.key !== h || first.what !== what || first.count < count)) first = { key: h, what, count };
  return Math.min(count, h.exact || Math.max(1, Math.floor((what === null ? count : first.count) / h.share)));
}
/** an attack: is it to wear the land down (Ctrl)? is everybody to move on when it is won (Ctrl and Shift)? */
export const wears = () => held.has('Control') && !held.has('Shift'), onward = () => held.has('Control') && held.has('Shift');
export function initHud({ onChange }) {
  // view.js replaces the last five entries together. Start at the latest,
  // keeping earlier entries scrollable even in a short command bar.
  const log = document.getElementById('log');
  const latest = () => { if (log) log.scrollTop = log.scrollHeight; };
  if (log) new MutationObserver(latest).observe(log, { childList: true });
  const overview = document.getElementById('overview'), chat = document.getElementById('talk');
  // a phone keeps the chat folded up: its sign opens it, and wears a dot while something unread waits
  if (chat) chat.onclick = () => { const open = chat.getAttribute('aria-expanded') !== 'true'; chat.setAttribute('aria-expanded', String(open)); chat.classList.remove('unread'); if (open) latest(); };
  if (overview) overview.onclick = () => {
    const open = overview.getAttribute('aria-expanded') !== 'true';
    overview.setAttribute('aria-expanded', String(open));
    if (open) latest();
  };
  redraw = onChange;
}

// === toasts ===
let box = null, toastsOn = true, hovering = false, goTo = null;
const live = [];
export function initToasts({ on = true, onGo = null } = {}) {
  box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite');
  (document.getElementById('reports') || document.body).append(box);
  toastsOn = on; goTo = onGo;
  box.addEventListener('pointerenter', e => { hovering = e.pointerType === 'mouse'; });
  box.addEventListener('pointerleave', () => { hovering = false; });
  setInterval(() => {                       // the clock of the stack: it waits while the mouse is on it, but not for ever: it may only happen to lie there
    for (let i = live.length - 1; i >= 0; i--) { const t = live[i]; if (hovering && t.waits > 0) { t.waits -= 250; continue; } t.left -= 250; if (t.left <= 0) leave(t); }
    stack();
  }, 250);
}
export function setToasts(v) { toastsOn = v; if (!v) { for (const t of live) t.el.remove(); live.length = 0; stack(); } }
/** a notice goes, quickly */
function leave(t) { const i = live.indexOf(t); if (i < 0) return; live.splice(i, 1); t.el.classList.remove('in'); setTimeout(() => t.el.remove(), 200); }
function stack() {
  // the last four; what is older has been read
  live.forEach((t, i) => t.el.classList.toggle('old', i < live.length - 4));
}
/** a notice: {icon (one character), text, color (a player's colour, for the sign), terr (a territory id: a click
 *  jumps there), ttl (ms, default 5000), kind (a word; what still stands there is not shown twice)} */
export function toast({ icon = '•', text = '', color = '', terr = null, ttl = 5000, kind = '' } = {}) {
  if (!box || !toastsOn || !text || kind === 'sound' || kind === 'perf') return;
  const now = Date.now();
  const same = live.find(t => t.text === text && t.el.dataset.terr === String(terr)); if (same) { same.left = Math.max(same.left, ttl); return; }      // it still stands there: not a second time
  const el = document.createElement('div'); el.className = 'toast'; el.dataset.kind = kind; el.dataset.terr = terr;
  if (color) el.style.setProperty('--c', color);
  let ic;                                              // an icon of the set by its name, or a single character
  if (/^[a-z0-9-]{2,}$/.test(icon)) { ic = document.createElement('img'); ic.src = `./assets/icons/${icon}.svg`; ic.alt = ''; ic.width = ic.height = 18; }
  else { ic = document.createElement('span'); ic.textContent = icon; }
  ic.className = 'ti';
  const tx = document.createElement('span'); tx.textContent = text;
  el.append(ic, tx);
  if (terr !== null && terr !== undefined && goTo) { el.classList.add('go'); el.title = $t`zur Stelle springen`; el.onclick = () => goTo(terr); }
  else el.onclick = () => leave(live.find(t => t.el === el));      // read: a click takes it away
  box.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  live.push({ el, left: ttl, waits: 5000, kind, text, at: now });
  if (live.length > 12) { live[0].el.remove(); live.shift(); }
  stack();
}

// === the feed ===
/** what happens and what is said, in one list in the order it comes. api: {send(text), onMessage(cb), history: [{seat,
 *  name, text, t}]} (the game layer's chat); who: () => ({me: the local seat, color(seat), others: is there anybody to talk to?, answer(): the computer players may}). Every message is untrusted
 *  text: it is set with textContent, never as HTML, and links stay plain. Typing here never triggers a game key. */
export function initFeed(box, api, who) {
  const talk = !!api && typeof api.send === 'function', input = document.createElement('input');
  input.type = 'text'; input.maxLength = 240; input.placeholder = $t`Nachricht schreiben …`; input.autocomplete = 'off';
  input.setAttribute('aria-label', $t`Nachricht an die Mitspieler`);
  // what is said stays here; what happens shows for some seconds among the notices at the right above (refresh)
  const line = document.createElement('div'); line.id = 'feedline'; line.append(input); box.after(line);
  const gap = lang === 'ja' ? '' : ' ';              // what stands between a name and what its bearer did
  let told = null, last = 0;                       // the game's own log, and how many of its lines stand here
  const add = (cls, name, color, text, t) => {
    const down = box.scrollHeight - box.scrollTop - box.clientHeight < 30, d = document.createElement('div'), x = document.createElement('span');
    d.className = cls;
    if (name) { const b = document.createElement('b'); b.textContent = name; b.style.color = color || ''; d.append(b, ' '); }
    x.textContent = text; d.append(x);
    if (t) {                                             // when it was said: the clock today, the day as well before
      const at = new Date(t * 1000), when = document.createElement('time'), clock = at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
      when.textContent = at.toDateString() === new Date().toDateString() ? clock : at.toLocaleDateString(locale, { day: 'numeric', month: 'numeric' }) + ' ' + clock;
      when.dateTime = at.toISOString(); when.title = at.toLocaleString(locale); d.prepend(when);
    }
    box.append(d);
    while (box.children.length > 300) box.firstChild.remove();
    if (down) box.scrollTop = box.scrollHeight;       // whoever reads further up is left there
  };
  const say = m => add('said', String(m.name ?? '?'), who().color(m.seat), String(m.text ?? ''), m.t);
  if (talk) {
    api.onMessage(m => {
      say(m); if (m.seat === who().me) return;
      if (!box.offsetParent) document.getElementById('talk')?.classList.add('unread');
      if (m.bot) return;
      if (!box.offsetParent) toast({ icon: '✉', text: `${String(m.name ?? '?')}: ${String(m.text ?? '').slice(0, 80)}`, color: who().color(m.seat), kind: 'chat' });
    });
    input.addEventListener('keydown', e => {
      e.stopPropagation();                               // no game key while typing
      if (e.key === 'Enter') { const v = input.value.trim(); if (v) { api.send(v); input.value = ''; who().answer?.(); } }
      else if (e.key === 'Escape') input.blur();
    });
    input.addEventListener('keyup', e => e.stopPropagation());
  }
  return {
    /** what happened since the last time */
    refresh({ log, players }) {
      line.hidden = !(talk && who().others); const sign = document.getElementById('talk'); if (sign) sign.hidden = line.hidden;
      const first = log !== told; if (first) { told = log; last = 0; }
      // the game keeps its newest 200 lines: when they are full, the last one known here tells where the new ones begin
      const from = log.length < 200 ? last : Math.max(0, log.lastIndexOf(this.line) + 1), fresh = first && log.length > 3 ? [] : log.slice(from);      // what was before one came is past
      for (const [k, line] of fresh.entries()) {
        const both = line.endsWith('\u2063'), l = both ? line.slice(0, -1) : line;      // the mark: news about a person: it stands in the chat too
        const p = players.filter(x => l.startsWith(x.name + gap)).sort((a, b) => b.name.length - a.name.length)[0];
        if (both) add('said both', p?.name, p?.color, p ? l.slice(p.name.length + gap.length) : l);
        if (k >= fresh.length - 3) toast({ text: l, color: p?.color, kind: 'event', ttl: 4500 });
      }
      last = log.length; this.line = log.at(-1);
    },
    reset() { box.textContent = ''; told = null; for (const m of api?.history || []) say(m); } };
}

// === panels ===
/** the keys at a glance: two rows of caps, each over its word */
export function initKeys(handler) {
  onKey = handler;
  const panel = document.createElement('section'); panel.id = 'keys-panel'; panel.setAttribute('aria-label', $t`Tasten`);
  const row = (title, keys) => `<h3>${title}</h3><dl>${keys.map(([what, ...caps]) => `<div><dt>${caps.map(k => `<kbd class="key">${k}</kbd>`).join('')}</dt><dd>${what}</dd></div>`).join('')}</dl>`;
  panel.innerHTML = `<h2>${$t`Tasten`}</h2>`
    + row($t`Angreifen: halten und klicken`, [[$t`Bis zum Sieg`, '⇧'], [$t`Niederringen`, $t`Strg`], [$t`Sieg, alle weiter`, $t`Strg`, '⇧']])
    + row($t`Setzen und Verlegen: halten und klicken`, [[$t`Alle`, '⇧'], [$t`5 Truppen`, $t`Strg`], [$t`Alle, ½, ⅓ … ⅑`, '1', '2', '3', '…', '9']])
    + row($t`Drücken`, [[$t`Weiter`, $t`Leertaste`], [$t`Abwählen`, $t`Esc`], [$t`Tipp`, 'H'], [$t`Ansicht`, 'V'], [$t`Ton`, 'M'], [$t`Bewegen`, 'W', 'A', 'S', 'D']]);
  return { el: panel };
}
