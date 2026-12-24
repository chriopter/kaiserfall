// The film of a story, over whatever page is open: the lobby, a running game, a recording, or a page of its own.
//
//   <id>/film.json       what is told: scenes {title, place, date, sentences}, the names on the map, the captions
//   <id>/direction.json  what is seen at which sentence (stage.js)
//   pictures.json        every picture: who made it, when, where it is from, its licence (also the credits' text)
//
//   openFilm(id, {auto, small, seats, turn, closed}) ─▶ <dialog class="cinema">: title ─▶ scene 1 … n ─▶ who stands where (silent, until it is closed) │ credits
//     small: in the corner of the running game or where the table's map hangs; a button makes it big
//     wide:  big over the running game: no box, the game's board itself turns into the film (=== the board becomes the film ===)
//     the still:  a film that opens by itself begins with the map as it looks in the game, for STILL seconds, so one sees what it is about
//     the clock:  a sentence runs by its words' weights; the voice corrects it (its word marks) and ends it; without a
//                 voice the same clock runs at reading speed, so text, map and speech can never part
//     the bar:    the whole film to scale (timeline.js), the scenes as its parts. seek(t) goes to a second: what happened
//                 since the scene before is played over unseen, so all is as if the film had run until then
//     the voice:  the recorded narrator (tape.js), else the device's (voice.js). Blocked until the first touch: the
//                 text runs, the touch only adds the sound
//     the keys:   Space plays and pauses, ← → change the scene, M the sound, Esc closes. They are caught before the
//                 page sees them, so nothing in the game behind moves
//     together:   several people see it at the same moment: since() is the second of the film everybody is at (site/clock.js). The rests
//                 between the sentences are as long as it takes to begin the next one with the others; who is far off goes over to them.
//                 Whoever moves the film himself sees it by himself from then on
//     the music:  'bollwerk:narration' start … end lowers the page's music and puts it back
//
// === words === loading === the film: open and close === the board becomes the film === clock === the time bar === the last picture === voice === picture === controls === credits ===
import { $t, lang } from '../lang/t.js';
import { told } from '../lang/story.js';
import { isWorld, kindred, loadMap, mapInfo } from '../maps/index.js?v=10';
import { aim } from '../maps/photo.js?v=9';
import { STORIES } from './index.js?v=14';
import { Stage } from './stage.js?v=18';
import { Tape } from './tape.js?v=2';
import { Voice, touched, wake } from './voice.js?v=3';
import { joined } from './words.js?v=1';
import { timeline, locate, clock, REST, TURN } from './timeline.js?v=1';
import { normalise } from './logic.js?v=14';
import { onto } from './anywhere.js?v=1';

// === words ===
const SAY = {
  skip: $t`Überspringen`, close: $t`Schließen`, big: $t`Groß ansehen`, play: $t`Abspielen`, pause: $t`Pause§anhalten`, back: $t`Szene zurück`, on: $t`Szene vor`, again: $t`Noch einmal`,
  mute: $t`Ton aus`, sound: $t`Ton an`, silent: $t`Keine passende Stimme auf diesem Gerät: Der Film läuft mit Text`, tap: $t`Ton an`,
  noVoice: $t`Keine Stimme auf diesem Gerät`,
  credits: $t`Bildnachweis`, subtitles: $t`Untertitel`, textOff: $t`Untertitel aus`, textOn: $t`Untertitel an`, film: $t`Film`, scene: $t`Szene`, time: $t`Zeitleiste`, sources: $t`Quellen der Texte`, lage: $t`Die Lage zu Beginn`, powers: $t`Die Mächte`, who: $t`Wer spielt`, you: $t`Du`, map: $t`Zur Karte`, game: $t`Zurück zum Spiel`,
  maps: $t`Karten: Küsten, Relief und Flüsse nach Natural Earth, gemeinfrei. Grenzen von 1914: eigene, vereinfachte Zeichnung.`,
  voice: $t`Stimme: Sprachausgabe dieses Geräts`, taped: $t`Sprecher: künstliche Stimme`, free: $t`gemeinfrei`, own: $t`eigenes Bild aus der Spielgrafik`, source: $t`Quelle`,
};
const ICON = { powers: 'M6 3h12v9c0 4-2.600 6.800-6 9-3.400-2.200-6-5-6-9zm2 2v7c0 2.800 1.600 4.900 4 6.600V5z', text: 'M3 5h18v14H3zm2 2v10h14V7zm1.500 3h5v1.800h-5zm6.500 0h4.500v1.800H13zm-6.500 3.200h3v1.800h-3zm4.500 0h6.500V15H11z', noText: 'M3 5h18v14H3zm2 2v10h14V7zM7.600 8.400 12 11l4.400-2.600.9 1.500L13.800 12l3.500 2.100-.9 1.500L12 13l-4.400 2.600-.9-1.500L10.200 12 6.700 9.900z', game: 'M10.500 5 3.500 12l7 7 1.400-1.400L7.300 13H20.500v-2H7.300l4.600-4.600z', big: 'M4 4h7v2H7.400l4.300 4.300-1.400 1.400L6 7.400V11H4zM20 20h-7v-2h3.600l-4.300-4.300 1.400-1.400 4.300 4.300V13h2z', play: 'M7 4v16l13-8z', pause: 'M6 4h4v16H6zM14 4h4v16h-4z', back: 'M5 4h3v16H5zM20 4v16L9 12z', on: 'M16 4h3v16h-3zM4 4v16l11-8z', close: 'M5 6.400 6.400 5 12 10.600 17.600 5 19 6.400 13.400 12 19 17.600 17.600 19 12 13.400 6.400 19 5 17.600 10.600 12z',
  sound: 'M3 9v6h4l5 5V4L7 9zM15 8.500a4.500 4.500 0 0 1 0 7v-7zM15 3.500a9 9 0 0 1 0 17v-2.200a7 7 0 0 0 0-12.600z', mute: 'M3 9v6h4l5 5V4L7 9zM14.600 9.400 16 8l2.500 2.600L21 8l1.400 1.400L19.900 12l2.500 2.600L21 16l-2.500-2.600L16 16l-1.400-1.400 2.500-2.600z' };
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const icon = (name) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[name]); s.append(p); return s; };
const sign = (b, name, label) => { if (b.dataset.sign !== name) { b.dataset.sign = name; b.replaceChildren(icon(name)); } b.title = label; b.setAttribute('aria-label', label); };
const KEY = 'bollwerk.film', STILL = 5;
const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u, soft = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

/** between two lenses: the distance grows evenly to the eye, and the point looked at goes with it, so that the flight has one aim;
 *  a long way rises in its middle */
function between(a, b, u) {
  const e = u * u * u * (u * (u * 6 - 15) + 10), dist = Math.exp(mix(Math.log(a.dist), Math.log(b.dist), e)), k = Math.abs(Math.log(b.dist / a.dist)) < 0.05 ? e : (dist - a.dist) / (b.dist - a.dist);
  const far = Math.hypot(b.x - a.x, b.z - a.z) / Math.max(a.dist, b.dist), round = Math.atan2(Math.sin(b.turn - a.turn), Math.cos(b.turn - a.turn));
  return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, e), z: mix(a.z, b.z, k), dist: dist * Math.exp(Math.sin(Math.PI * e) * clamp(far - 0.3, 0, 1) * 0.35), tilt: mix(a.tilt, b.tilt, e), turn: a.turn + round * e, fov: mix(a.fov, b.fov, e), shift: mix(a.shift, b.shift, e) };
}

// === loading ===
const HERE = new URL('./', import.meta.url).href, shelf = new Map();
/** which film a map has: its own; all the worlds drawn by chance (maps/index.js) have one between them */
const tale = kindred, VERSION = (id) => STORIES[tale(id)];
export const hasFilm = (id) => !!VERSION(id);
/** everything written about one film; kept, so a second look starts at once */
export function loadFilm(id) {
  if (!hasFilm(id)) return Promise.reject(new Error('no film of ' + id));
  const read = async (path) => { const r = await fetch(`${HERE}${path}?v=${VERSION(id)}`); if (!r.ok) throw new Error(path + ': ' + r.status); return r.json(); };
  if (!shelf.has(id)) {
    const all = Promise.all([read(tale(id) + '/film.json'), read(tale(id) + '/direction.json'), read('pictures.json'), loadMap(id), read(tale(id) + '/story.json').then(r => normalise(r)?.briefing, () => null)]).then(async ([text, direction, files, map, brief]) => {
      const own = Object.fromEntries(Object.entries(files).filter(([, f]) => f.file.startsWith(tale(id) + '/')));
      const loud = new Set(Object.keys(text.names).filter(k => text.names[k] === text.names[k].toUpperCase()));      // the great names: capitals in German, Japanese has none
      const said = await told(tale(id), { text, own, brief });
      return [{ ...said.text, loud }, isWorld(id) ? onto(direction, map) : direction, said.own, map, said.brief];
    });
    all.catch(() => shelf.delete(id));
    shelf.set(id, all);
  }
  return shelf.get(id);
}
function styles() {
  if (document.querySelector('link[data-cinema]')) return Promise.resolve();
  const l = el('link'); l.rel = 'stylesheet'; l.href = HERE + 'film.css?v=23'; l.dataset.cinema = '';
  return new Promise((done) => { l.onload = l.onerror = () => done(); document.head.append(l); });
}

// === the film: open and close ===
let showing = null;
/** the second where the film of this map was left; 0: from the start */
// the page changes while the film runs (the table's to the game's): there it goes on by itself, for two minutes after
const GOES = 'bollwerk.film.goes';
const goesOn = id => { try { const g = JSON.parse(sessionStorage.getItem(GOES) || 'null'); sessionStorage.removeItem(GOES); return g?.id === id && Date.now() - g.t < 120000; } catch { return false; } };
const leftAt = id => { try { return JSON.parse(localStorage.getItem('bollwerk.film') || '{}')[id] || 0; } catch { return 0; } };
export const filmOpen = () => !!showing;
/** for the tests: how far, in s, the picture and the voice are from where everybody is */
export const filmOff = () => { const f = showing, t = f?.since?.(); return t == null ? null : { phase: f.phase, t, picture: f.phase === 'scene' ? f.time() - t : null, voice: f.speaking && f.tape.src ? f.tape.at() + f.plan.scenes[f.i].lines[f.s].at - t : null }; };
/** the film covers the page (the small one in the corner does not) */
export const filmCovers = () => !!showing && (showing.wide ? showing.drives : !showing.small);
/** @param auto    it opened by itself
 *  @param small   in the corner over the running game, which stays playable; a button makes it big
 *  @param seats   () ─▶ for the last picture: {you: whose side the visitor leads} or, with dealt lands, {players: [{short, color, you}]}
 *  @param turn    () ─▶ what waits for the visitor behind the film ('' : nothing)
 *  @param board   () ─▶ the running game's board (view.js, filmWay): big, the film takes its place instead of a box over it
 *  @param closed  called once when the film is gone
 *  @param asked   somebody pressed for it, though it is `auto`: no still before it
 *  @param offer   [word, act]: a button under the picture (the title page: play this war) */
export function openFilm(id, { auto = false, small = false, seats = null, turn = null, board = null, closed = null, offer = null, asked = false, since = null } = {}) {
  if (showing) { if (showing.parked) showing.park(false); else if (!auto && !showing.el.classList.contains('docked')) showing.grow(); return showing; }
  wake();
  showing = new Film(id, { auto, small, seats, turn, board, closed, offer, asked, since });
  showing.start();
  return showing;
}

export class Film {
  constructor(id, o) {
    Object.assign(this, o); this.id = id;
    this.t = 0; this.i = -1; this.s = 0; this.pos = 0; this.gap = 0; this.playing = false; this.phase = 'load';
    this.soundOn = kept().sound !== false; this.textOn = kept().text !== false; this.rate = 1; this.speaking = false; this.blocked = false; this.broken = 0;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.lang = lang; this.u = 0; this.ready = new Promise(r => { this.built = r; });
    this.voice = new Voice(this.lang); this.tape = new Tape(HERE, this.lang);
    this.build();
  }
  build() {
    const d = this.el = el('dialog', 'cinema'); d.setAttribute('aria-label', SAY.film + ': ' + $t(mapInfo(this.id)?.title || '')); d.dataset.phase = 'load';
    this.screen = el('div', 'cinema-screen'); this.pics = el('div', 'cinema-pics'); this.shade = el('div', 'cinema-shade'); this.grain = el('div', 'cinema-grain');
    this.screen.append(this.pics, this.shade, this.grain); new ResizeObserver(() => { this.size = null; }).observe(this.screen);
    this.still = el('img', 'cinema-still'); this.still.alt = '';
    this.card = el('div', 'cinema-card'); this.head = el('header', 'cinema-head'); this.credit = el('p', 'cinema-credit');
    this.sub = el('div', 'cinema-sub'); this.sub.setAttribute('role', 'region'); this.sub.setAttribute('aria-label', SAY.subtitles); this.sub.tabIndex = -1;
    this.roll = el('div', 'cinema-roll'); this.sub.append(this.roll);
    this.aloud = el('p', 'cinema-aloud'); this.aloud.setAttribute('aria-live', 'polite');     // for a screen reader while no voice speaks
    const button = (cls, name, label, act) => { const b = el('button', cls); b.type = 'button'; if (name) sign(b, name, label); else b.textContent = label; b.onclick = act; return b; };
    this.out = button('cinema-out', 'close', this.auto ? SAY.skip : SAY.close, () => this.leaveBig());
    this.big = button('cinema-big', 'big', SAY.big, () => this.grow());
    this.name = el('p', 'cinema-name'); this.back = button('cinema-back', 'game', SAY.game, () => this.leaveBig()); this.back.append(el('span', '', SAY.game));
    this.waits = button('cinema-turn', '', '', () => this.wide ? this.leaveBig() : this.close()); this.waits.hidden = true; this.waits.setAttribute('role', 'status');
    this.tap = button('cinema-tap', 'sound', SAY.tap, () => this.unlock()); this.tap.append(SAY.tap); this.tap.hidden = true;
    this.mute = el('p', 'cinema-mute', SAY.noVoice); this.mute.hidden = true;
    this.bar = el('div', 'cinema-bar');
    this.prevB = button('', 'back', SAY.back, () => this.jump(-1)); this.playB = button('cinema-play', 'play', SAY.play, () => this.toggle()); this.nextB = button('', 'on', SAY.on, () => this.jump(1));
    this.ticks = el('div', 'cinema-ticks'); this.tip = el('div', 'cinema-tip'); this.tip.hidden = true; this.lastB = button('cinema-last', '', '', () => this.situation()); this.lastB.append(icon('powers'), el('span', '', SAY.powers)); this.lastB.title = SAY.lage; this.lastB.setAttribute('aria-label', SAY.lage); this.lastB.hidden = true;
    this.home = button('cinema-home', '', SAY.map, () => this.wide ? this.leaveBig() : this.close()); this.home.hidden = true; this.soundB = button('', 'sound', SAY.mute, () => this.sound(!this.soundOn)); this.textB = button('cinema-text', 'text', SAY.textOff, () => this.captions(!this.textOn));
    this.credB = button('cinema-credits-b', '', SAY.credits, () => this.credits());
    this.bar.append(this.prevB, this.playB, this.nextB, this.ticks, this.lastB, this.soundB, this.textB, this.credB, this.home, this.tip);
    this.end = el('section', 'cinema-end'); this.end.hidden = true; this.lage = el('section', 'cinema-lage'); this.lage.hidden = true;
    d.append(this.screen, this.still, this.card, this.head, this.credit, this.sub, this.aloud, this.tap, this.mute, this.end, this.lage, this.bar, this.name, this.waits, this.big, this.out, this.back);
    d.classList.toggle('small', this.small);
    if (this.offer) { const [word, act] = this.offer; d.classList.add('offers'); d.append(button('cinema-offer', '', word, () => act())); }
    // the page behind must not hear a thing (the board's camera follows the pointer, dialogs close on clicks)
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'mousemove', 'contextmenu', 'dblclick'])
      d.addEventListener(type, (e) => { if (type === 'pointermove' || type === 'pointerdown' || type === 'touchstart') this.stir(); e.stopPropagation(); }, { passive: true });
    d.addEventListener('click', (e) => { e.stopPropagation(); this.click(e); if (this.small && !this.ticks.contains(e.target)) document.activeElement?.blur?.(); });      // small: the keys stay the game's
    d.addEventListener('cancel', (e) => { e.preventDefault(); this.leaveBig(); });
    this.handle();
    this.keys = (e) => this.key(e);
    this.heard = () => { if (this.small) this.unlock(); };            // the first touch of the game brings the sound too
    this.parks = () => this.park(true); addEventListener('bollwerk:film-park', this.parks); addEventListener('pagehide', this.keeps = () => { this.keep(); if (this.phase === 'scene' && !this.over) try { sessionStorage.setItem(GOES, JSON.stringify({ id: this.id, t: Date.now() })); } catch { /* then from the start */ } });
    this.size = () => { this.corner(); this.frameStill(); if (this.stage) { this.stage.resize(); this.place(true); } };
  }
  /** the board in the picture is the real one: drag to turn and tilt it, the wheel or two fingers for nearer and farther
   *  (stage.js, grasp(): it glides back by itself) */
  handle() {
    const s = this.screen, down = new Map(); let gone = 0, wide = 0;
    const apart = () => { const [a, b] = [...down.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    s.addEventListener('pointerdown', (e) => { if (e.button || !this.stage) return; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); gone = down.size > 1 ? 99 : 0; if (down.size === 2) wide = apart(); this.stage.held = true; });
    s.addEventListener('pointermove', (e) => {
      const at = down.get(e.pointerId); if (!at || !this.stage) return;
      const dx = e.clientX - at.x, dy = e.clientY - at.y; at.x = e.clientX; at.y = e.clientY; gone += Math.abs(dx) + Math.abs(dy); if (gone < 6) return;
      if (!s.hasPointerCapture(e.pointerId)) s.setPointerCapture(e.pointerId);
      if (down.size === 2) { const now = apart(); this.stage.grasp(0, 0, Math.log(wide / Math.max(1, now))); wide = now; }
      else { const full = Math.max(260, s.clientWidth); this.stage.grasp(-dx / full * 3.2, -dy / full * 2.4); s.classList.add('held'); }
    });
    const up = (e) => { if (!down.delete(e.pointerId)) return; if (gone >= 6) this.swiped = Date.now(); if (!down.size) { s.classList.remove('held'); if (this.stage) this.stage.held = false; } };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) s.addEventListener(type, up);
    s.addEventListener('wheel', (e) => { if (!this.stage || (this.small && document.documentElement.scrollHeight > innerHeight + 2)) return; e.preventDefault(); this.stage.grasp(0, 0, clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120) * 0.0016); }, { passive: false });
  }
  /** the photograph that fits the film's place, while it is to be seen */
  frameStill() { if (this.phase !== 'load' && this.phase !== 'title') return Promise.resolve(); return aim(this.still, this.id, { bottom: .06 }); }
  async start() {
    this.before = document.activeElement;
    if (!this.small) this.seize(); else { addEventListener('pointerdown', this.heard, true); addEventListener('keydown', this.heard, true); this.corner(); }
    this.watchful(); addEventListener('resize', this.size);
    this.duck(true); this.ducking = setInterval(() => { if (this.phase !== 'last' && !this.parked) this.duck(true); }, 30000);      // the sound module lets go by itself after 90 s
    this.watch = setInterval(() => this.look(), 600);
    try {
      await styles(); if (this.gone) return;
      document.body.append(this.el); if (this.small) { this.el.show?.(); document.activeElement?.blur?.(); } else { this.el.showModal(); this.el.focus?.(); } this.frameStill(); this.look();
      const [text, direction, pictures, map, brief] = await loadFilm(this.id); if (this.gone) return;
      this.text = text; this.direction = direction; this.files = pictures; this.brief = brief;
      this.card.append(el('h2', '', text.title), el('p', '', text.subtitle)); this.name.textContent = text.title; this.el.setAttribute('aria-label', SAY.film + ': ' + text.title);
      this.el.dataset.phase = 'title'; this.phase = 'title';
      const taped = this.tape.find(tale(this.id)), found = this.voice.find();
      await document.fonts?.load?.('20px Marcellus').catch(() => {}); await this.frameStill();      // its seconds count from when it is seen
      const stage = await Stage.open(this.screen, { id: this.id, map, direction, text, files: pictures, base: HERE, version: VERSION(this.id), calm: this.calm, small: this.small, booth: this.booth = this.shares() });
      if (this.gone) { stage.close(); return; }
      this.stage = stage; if (!this.small && !this.wide) stage.grow(); this.device = await found; this.hasVoice = await taped || this.device; if (this.gone) return;
      this.plan = timeline(text.scenes, this.lang, this.lang === 'de' ? direction.say : {}, this.tape.book); this.scale();
      if (this.tape.book) { if (touched()) this.tape.wake(); this.tape.load(0).catch(() => {}); }
      this.blocked = this.hasVoice && !touched();
      this.stage.scene(0, 0, true); this.stage.line(0, 0); this.built();
      this.playing = true; this.gap = this.auto && !this.asked ? STILL : .05; const all = this.since?.(); if (all != null) this.gap = clamp(-all, 0.05, 30); this.last = 0; this.paint(); const at = all == null && (!this.auto || goesOn(this.id)) && leftAt(this.id); if (at > 3 && at < this.plan.total - 5) this.later = at;      // the still comes first, unless somebody asked for the film: then it begins
      if (this.parked) { this.parked = false; this.park(true); }
      this.raf = requestAnimationFrame((n) => this.frame(n));
      navigator.wakeLock?.request('screen').then(l => { if (this.gone) l.release(); else this.lock = l; }).catch(() => {});
    } catch (e) { console.warn('film:', e); this.close(); }
  }
  /** the running game's graphics context, if it plays the same map: the film draws with it (view.js, booth) */
  shares() { const b = this.board?.(); return b?.mapId === this.id && b.booth || null; }
  close() {
    if (this.gone) return; this.gone = true; if (this.booth) { this.booth.next = null; setTimeout(() => this.booth.leave()); } this.built(); if (this.wide) this.clear();
    cancelAnimationFrame(this.raf); clearTimeout(this.nap); clearInterval(this.watch); clearInterval(this.ducking); clearInterval(this.unseen); this.clock?.terminate(); clearTimeout(this.idle);
    removeEventListener('bollwerk:film-park', this.parks); removeEventListener('pagehide', this.keeps); this.keep(this.phase === 'scene' && !this.over); this.tell(false);
    this.hush(); this.duck(false); this.lock?.release?.().catch?.(() => {});
    removeEventListener('keydown', this.keys, true); removeEventListener('pointerdown', this.heard, true); removeEventListener('keydown', this.heard, true); removeEventListener('resize', this.size);
    this.tape.close();
    if (this.el.open) this.el.close(); this.el.remove(); this.stage?.close();
    if (showing === this) showing = null;
    try { this.before?.focus?.({ preventScroll: true }); } catch { /* it is gone */ }
    this.closed?.();
  }
  /** the big film takes the page: its keys, and those held on the board end here */
  seize() { dispatchEvent(new Event('blur')); addEventListener('keydown', this.keys, true); }
  /** from the corner into the box in the middle */
  grow() {
    if (!this.small || this.gone || !this.el.isConnected) return; const b = this.board?.(); if (b && b.mapId === this.id) return this.unfold();
    this.small = false; this.el.classList.remove('small', 'docked'); Object.assign(this.el.style, { inset: '', left: '', top: '', width: '', height: '' }); this.at = null; this.tell(true);
    removeEventListener('pointerdown', this.heard, true); removeEventListener('keydown', this.heard, true);
    this.seize(); this.unlock(); this.el.close(); this.el.showModal(); this.el.focus?.(); this.stage?.grow(); if (this.plan) this.ending(); this.size(); this.look(); this.paint();
  }
  /** the game's pane for it: where the small map is, on a screen with the four panes (hud.css); elsewhere it floats in the corner */
  pane() { const m = document.getElementById('mini'); return m && document.getElementById('mini-tabs') && matchMedia('(min-width: 961px) and (min-height: 551px)').matches ? document.getElementById('minimap') : null; }
  /** the film's place there: the pane is a flat strip, the film stands on its lower edge and is higher than it, the tabs ride on top (hud.css, --rise) */
  nook() {
    const box = this.pane()?.getBoundingClientRect(); if (!box) { this.rise = 0; return null; }
    // a large window has room between the small map and the chat: the film grows into it, its words with it
    const chat = document.getElementById('feed')?.getBoundingClientRect(), room = innerWidth < 1200 ? box.width : Math.min(innerWidth * 0.26, innerHeight * 0.42 * 16 / 9, 620, (chat?.width ? chat.left : innerWidth) - box.left - 24), wide = Math.max(box.width, room);
    const high = Math.max(box.height, innerWidth < 1200 ? 0 : wide > box.width ? wide * 9 / 16 : Math.min(box.width * 0.62, innerHeight * 0.36)); this.rise = Math.round(high - box.height);
    return { left: box.left, top: box.bottom - high, width: wide, height: high };
  }
  corner() {
    if (!this.small) return; const s = this.el.style, was = this.at, r = this.nook();
    s.setProperty('--foot', (document.getElementById('hud')?.offsetHeight || 0) + 'px');
    this.at = r ? [r.left, r.top, r.width, r.height].map(Math.round).join() : '';
    if (this.at === (was || '')) return;
    this.el.classList.toggle('docked', !!r); const grown = r ? Math.min(1.5, Math.max(1, r.width / 330)) : 0; for (const [k, v] of [['--fs', 15], ['--lh', 20]]) grown > 1 ? s.setProperty(k, Math.round(v * grown) + 'px') : s.removeProperty(k); Object.assign(s, r ? { inset: 'auto', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' } : { inset: '', left: '', top: '', width: '', height: '' });
    if (!this.parked) this.tell(!!r); if (this.stage) { this.stage.resize(); this.place(true); }
  }
  /** the game's tabs learn which of the two is seen */
  tell(on) { document.documentElement.style.setProperty('--rise', (on && (this.small || this.wide) ? this.rise || 0 : 0) + 'px'); dispatchEvent(new CustomEvent('bollwerk:film', { detail: { on } })); }
  /** the map is wanted: the film stands still, unseen, and goes on from there */
  park(on) {
    if (this.gone || !this.small || on === !!this.parked) return;
    this.parked = on; this.el.style.display = on ? 'none' : '';
    if (on) { this.went = this.playing; if (this.playing && this.stage) { this.playing = false; this.hush(); this.speaking = false; } this.duck(false); this.keep(); }
    else { this.at = ''; this.corner(); this.last = performance.now(); if (this.stage) { cancelAnimationFrame(this.raf); clearTimeout(this.nap); this.raf = requestAnimationFrame((n) => this.frame(n)); } if (this.went && this.stage) { this.playing = true; this.resound(); } if (this.phase !== 'last') this.duck(true); }
    if (this.stage) this.paint(); this.tell(!on);
  }
  /** where it stopped outlives the page */
  keep(on = this.phase === 'scene') { if (!this.plan) return; try { const all = JSON.parse(localStorage.getItem('bollwerk.film') || '{}'); if (on) all[this.id] = Math.round(this.time()); else delete all[this.id]; localStorage.setItem('bollwerk.film', JSON.stringify(all)); } catch { /* then from the start */ } }
  /** out of the big box: back into the game's pane where there is one */
  leaveBig() {
    if (this.wide) { if (this.phase === 'end' && !this.over) this.seek(this.peek, true); return this.fly(0); }
    if (this.small || !this.pane()) return this.close();
    this.small = true; this.el.classList.add('small'); removeEventListener('keydown', this.keys, true); addEventListener('pointerdown', this.heard, true); addEventListener('keydown', this.heard, true);
    this.el.close(); this.el.show?.(); document.activeElement?.blur?.(); this.at = ''; this.corner(); if (this.plan) this.ending(); this.look(); this.paint(); if (['last', 'end'].includes(this.phase)) this.backToMap();
  }
  duck(on) { dispatchEvent(new CustomEvent('bollwerk:narration', { detail: { state: on ? 'start' : 'end' } })); }
  /** something of the game lies over the small film: then nothing is drawn */
  hidden() { const r = this.el.getBoundingClientRect?.(); return !!r && [0.2, 0.5, 0.8].every(k => { const on = document.elementFromPoint?.(r.left + r.width * k, r.top + r.height * 0.4); return on && !this.el.contains(on); }); }
  /** does the game behind wait for the visitor? */
  look() { if (this.parked) return; this.gather(); this.aged(); this.corner(); this.behind = this.small && this.hidden(); if (this.wide && !this.turn?.(true)) this.passed = true; const w = this.turn && !this.small ? this.turn(this.wide && this.passed) : ''; if (this.waits.textContent !== w) this.waits.textContent = w; this.waits.hidden = !w; }

  // === the board becomes the film ===
  // The bars of the game glide away; one camera flies from the game's view into the film's, and both boards are drawn through it, so
  // that every coast lies on itself while the one dissolves into the other. Back the same way. u: 0 the game … 1 the film
  unfold() {
    const r = this.el.getBoundingClientRect(); if (!this.parked) this.ghost(r, this.el.classList.contains('docked')); if (this.parked) this.park(false);
    this.small = false; this.wide = true; this.passed = false; this.u = 0; this.el.classList.remove('small', 'docked'); this.el.classList.add('wide'); Object.assign(this.el.style, { inset: '', left: '', top: '', width: '', height: '' }); this.at = null; this.tell(true); this.blend();
    removeEventListener('pointerdown', this.heard, true); removeEventListener('keydown', this.heard, true); clearTimeout(this.calming);
    this.seize(); this.unlock(); this.el.close(); void this.el.offsetWidth; this.el.showModal(); this.el.focus?.(); document.body.classList.add('film-way'); void this.el.offsetWidth;      // closed for a moment: its words begin unseen
    if (this.plan) this.ending(); this.look(); this.paint(); this.fly(1);
  }
  /** what the film shows, left for a moment in the game's pane (or the corner) while the film itself is under way */
  ghost(r, docked) {
    this.shade_?.remove(); const hud = docked && document.getElementById('hud'), plate = this.el.classList.contains('plate') && this.shown?.at(-1)?.img, from = this.phase === 'load' || this.phase === 'title' ? this.still : plate || this.stage?.shot(); if (!r || !from) return;
    const c = this.shade_ = el('canvas', 'cinema-ghost'), o = hud ? hud.getBoundingClientRect() : { left: 0, top: 0 }, w = from.naturalWidth || from.width, h = from.naturalHeight || from.height, k = Math.max(r.width / w, r.height / h); if (!w) return;
    c.width = r.width; c.height = r.height; c.getContext('2d').drawImage(from, (r.width - w * k) / 2, (r.height - h * k) / 2, w * k, h * k);
    Object.assign(c.style, { position: hud ? 'absolute' : 'fixed', left: r.left - o.left - (hud?.clientLeft || 0) + 'px', top: r.top - o.top - (hud?.clientTop || 0) + 'px', width: r.width + 'px', height: r.height + 'px' }); (hud || document.body).append(c);
  }
  /** on the way to the film (1) or to the game (0); asked again on the way, it turns round where it is */
  async fly(aim) {
    if (this.gone) return; if (!aim && this.aim) this.ghost(this.nook(), true);
    this.aim = aim; this.el.classList.toggle('on', !!aim && (!this.stage || !!this.drives)); document.body.classList.toggle('filming', !!aim); if (this.flying) return; this.flying = true;
    if (!this.drives) {                                            // the game goes on drawing its board until the film can join in
      await this.ready; if (this.gone) return;
      if (this.aim) { this.stage.grow(); this.stage.resize(); this.place(true); await this.stage.warm(); if (this.gone) return; }
    }
    this.drives = true; this.board().rest(); if (this.aim) this.el.classList.add('on'); const long = this.calm ? 350 : 1400; let last = 0, n = 0, spent = 0;
    const step = (now) => {
      if (this.gone) return; const gone = n++ < 3 ? 16 : now - last; last = now; spent += gone;        // the first pictures may take their time
      this.u = clamp(this.u + (this.aim ? 1 : -1) * (spent > 2 * long ? long : Math.min(gone, 80)) / long, 0, 1); this.blend(Math.min(gone, 100) / 1000);
      if (this.u === this.aim) this.land(); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  /** one picture of the way */
  blend(dt = null) {
    const { u, stage, calm } = this, far = stage?.on === 'world', seen = calm ? u : soft(far ? 0.3 : 0.14, far ? 0.64 : 0.74, u), style = this.el.style; style.setProperty('--seen', seen.toFixed(3)); style.setProperty('--late', (calm ? u : soft(0.6, 1, u)).toFixed(3)); if (dt === null) return;
    const g = this.board(), here = g.lens(), there = calm ? null : stage.view(this.t), lens = there ? between(here, there, u) : here;
    if (there) stage.through(this.t, lens); else stage.draw(this.t, true);
    if (seen < 1) g.draw(lens, dt, calm ? 1 : 1 - soft(0, 0.35, u));      // last: the film's picture goes through its canvas
  }
  land() {
    this.flying = false; if (this.aim) { this.shade_?.remove(); return; }
    const over = this.phase === 'last' || this.over, pane = this.pane(); this.clear(); if (over || !pane) return this.close();
    this.leaveBig(); if (this.stage) this.stage.draw(this.t, true);      // it comes up over its own last picture
  }
  /** the game has its page again */
  clear() {
    const body = document.body; this.wide = this.drives = this.flying = false; this.aim = 0; this.el.classList.remove('wide', 'on'); body.classList.remove('filming');
    this.calming = setTimeout(() => { body.classList.remove('film-way'); this.shade_?.remove(); }, 900);
  }

  // === clock ===
  /** scene `i` begins, now; `cut`: there at once, else the view flies on from the scene before */
  enter(i, cut) {
    this.i = i; this.s = 0; this.phase = 'scene'; this.el.dataset.phase = 'scene'; this.lines = this.plan.scenes[i].lines.map(l => Object.assign(l.words, { len: l.len }));
    if (cut) this.held = null; else { this.held?.(); this.stage.run(this.t); } this.stage.scene(i, this.t, cut); this.plates(null);
  }
  /** its title and its text */
  show() {
    const z = this.text.scenes[this.i]; this.head.replaceChildren(el('b', '', z.title), el('span', '', z.place), el('time', '', z.date));
    this.aged(); this.head.classList.remove('in'); void this.head.offsetWidth; this.head.classList.add('in');
    this.paras = this.lines.map((ws) => { const p = el('p'); ws.forEach((w, n) => { const x = el('span', '', w.text); if (n && this.lang !== 'ja') p.append(' '); p.append(x); w.el = x; }); return p; });
    this.roll.replaceChildren(...this.paras); this.lit = [-1, -1]; this.offset = null;
  }
  /** the film's name stands for its first seconds, then the picture is free */
  aged() {
    if (this.plan) this.name.classList.toggle('past', this.phase === 'scene' && this.t > 7);
  }
  /** to scene `i` */
  go(i, play = true) { this.since = null; if (this.stage) this.seek(this.plan.scenes[clamp(i, 0, this.plan.scenes.length - 1)].at, play); }
  /** to second `t` of the film: everything stands as if it had run until then. Played over, unseen, is what happened since the
   *  scene before began: the view comes from there, its last painting may still be fading */
  seek(t, play = this.playing || this.phase !== 'scene') {
    if (!this.stage) return; const to = locate(this.plan, t), P = this.plan.scenes, first = Math.max(0, to.i - 1); t = clamp(t, 0, this.plan.total - 0.01);
    this.hush(); this.speaking = this.over = false; this.end.hidden = true; this.leave(); for (const p of this.shown || []) p.img.remove(); this.shown = [];
    for (let i = first; i <= to.i; i++) {
      this.t = P[i].at; this.enter(i, i === first);
      P[i].lines.forEach((l, s) => { if (l.at <= t) { this.t = l.at; this.stage.run(this.t); this.s = s; this.stage.line(s, this.t); this.plates(s); } });
    }
    this.t = t; this.stage.run(t); this.s = to.s; this.pos = to.pos; this.gap = to.gap; this.show(); this.mark = this.word(); this.playing = play; this.place(true);
    if (!this.audible()) this.aloud.textContent = this.text.scenes[this.i].sentences[this.s];
    this.move(); this.progress(); this.stage.draw(t, true); this.paint(); if (this.playing && this.gap <= 0 && this.audible()) this.speak(this.mark);
  }
  begin(s) {
    this.s = s; this.gap = 0; this.pos = 0; this.mark = 0;
    // what the sentence sets going on the board waits, like the pictures, while the game's board zooms
    const t = this.t, act = () => { this.held = null; this.stage.run(t); this.stage.line(s, t); }; if (this.small && !this.flying && this.booth?.busy) this.held = act; else { this.held = null; act(); }
    this.plates(s); this.place();
    if (!this.audible()) { this.aloud.textContent = this.text.scenes[this.i].sentences[s]; }
    if (this.playing && this.audible()) this.speak(0);
  }
  frame(now) {
    if (this.gone || this.parked) return; const still = this.small && !this.flying, again = () => { this.raf = requestAnimationFrame((n) => this.frame(n)); };
    // beside the board's pictures, not between them; the timer only if the board has none for a while
    if (still && this.booth) { const b = this.booth, go = (n) => { clearTimeout(this.nap); if (b.next === go) b.next = null; this.frame(n); }; b.next = go; this.nap = setTimeout(() => go(performance.now()), 150); }
    else if (still) this.nap = setTimeout(again, 30); else again();                        // small beside the game: some twenty-four pictures a second, and no loop between them
    if (!still && !this.flying) this.stage.beat(now);
    const gone = now - (this.last || now); if (this.last && gone < 21) return; this.last = now;      // 40 pictures a second are plenty
    this.tick(Math.min(0.1, gone / 1000));
    this.move(); this.progress(); if (!this.flying && !(still && this.booth?.busy)) { this.held?.(); this.stage.draw(this.t); }
  }
  /** the film's time goes on, to the hundredth: what is left of a step belongs to the next sentence */
  tick(dt) {
    for (let left = dt, n = 0; left > 1e-6 && this.playing && n < 99; n++) {
      if (this.flying && this.gap > 0 && this.gap <= left) return;      // the next sentence, and its view, waits until the flight is over
      if (this.gap > 0) { const k = Math.min(left, this.gap); this.t += k; left -= k; this.gap -= k; if (this.gap <= 1e-6) { this.gap = 0; this.onward(); } continue; }
      if (this.phase !== 'scene') { this.t += left; return; }
      const ws = this.lines[this.s], rate = this.speaking ? this.rate : 1;
      if (!this.speaking && this.pos + left >= ws.len) { const k = Math.max(0, ws.len - this.pos); this.t += k; left -= k; this.spoken(); continue; }
      // the voice leads: the text waits for it two words ahead at most
      const limit = !this.speaking ? ws.len : this.tape.book || this.voice.marks ? Math.min(ws.len, ws[Math.min(ws.length - 1, this.mark + 2)].sec + 0.01) : ws.len - 0.04 * ws.len;
      this.pos = Math.max(this.pos, Math.min(limit, this.pos + left * rate)); this.t += left; left = 0; this.place();
    }
  }
  /** where the film is, in seconds of its plan */
  time() { if (this.phase !== 'scene') return this.phase === 'title' || this.phase === 'load' ? 0 : this.plan.total; const l = this.plan.scenes[this.i].lines[this.s]; return l.at + (this.gap > 0 ? l.len + (this.s < this.lines.length - 1 ? REST : TURN) - this.gap : Math.min(this.pos, l.len)); }
  /** the sentence is over */
  spoken() { this.speaking = false; this.pos = this.lines[this.s].len; this.place(); this.gap = this.s < this.lines.length - 1 ? REST : TURN; this.meet(); }
  /** the rest, as long as the others still have it; a sentence that has begun without him is joined where it is (begin) */
  meet() { const t = this.since?.(); if (t == null) return; const l = this.plan.scenes[this.i].lines[this.s], left = l.at + l.len + this.gap - t; if (Math.abs(left - this.gap) < 1) this.gap = Math.max(0.01, left); }
  /** with the others again: after the game's pane had the map, a zoom, a page that slept */
  gather() {
    const t = this.since?.(); if (t == null || !this.stage || !this.playing || this.flying || this.over) return;
    if (this.phase === 'title') { if (t > 0) this.gap = Math.min(this.gap, 0.02); return; }
    if (this.phase === 'scene' && Math.abs(t - this.time()) > (this.tape.book || !this.audible() ? 0.35 : 4)) { if (t >= this.plan.total - 0.5) { this.since = null; return; } this.seek(t, true); }
  }
  onward() {
    if (this.phase === 'title') { const t = this.since?.(); if (t > 1) this.later = Math.min(t, this.plan.total - 0.5); }
    if (this.phase === 'title' && this.later) { const at = this.later; this.later = 0; this.seek(at, true); return; }
    if (this.phase === 'title' || (this.phase === 'scene' && this.s === this.lines.length - 1 && this.i < this.text.scenes.length - 1)) { this.enter(this.phase === 'title' ? 0 : this.i + 1, false); this.show(); this.begin(0); this.paint(); return; }
    if (this.phase !== 'scene') return;
    if (this.s < this.lines.length - 1) this.begin(this.s + 1); else this.finish();
  }
  /** after the last scene: who stands where when the game begins; a film without it ends with its credits */
  /** told to its end in the game's pane: a moment for the last picture, then the small map is there again; however it was begun, and after the big box too */
  backToMap() { clearTimeout(this.homeward); this.homeward = setTimeout(() => { if (!this.gone && this.small && this.pane() && ['last', 'end'].includes(this.phase)) this.close(); }, 5000); }
  finish() { if (this.lastB.hidden) { this.credits(true); return this.backToMap(); } this.situation(); if (this.wide) setTimeout(() => { if (this.wide && this.phase === 'last') this.leaveBig(); }, 14000); }
  jump(by) { if (!this.stage) return; if (this.phase === 'last') return by < 0 ? this.go(this.text.scenes.length - 1) : this.small ? null : this.credits(true); if (this.phase === 'end') return by < 0 && this.go(this.text.scenes.length - 1); const i = (this.phase === 'scene' ? this.i : -1) + by; if (i >= this.text.scenes.length) this.finish(); else this.go(Math.max(0, i), this.playing || this.phase === 'title'); }
  toggle() {
    if (!this.stage) return; this.since = null;
    if (this.phase === 'last') return this.go(0);
    if (this.phase === 'end') return this.go(this.over ? 0 : Math.max(0, this.i));       // looked at in between: back to the scene
    if (this.playing) { this.playing = false; this.hush(); this.speaking = false; }
    else { this.playing = true; this.resound(); }
    this.paint();
  }
  /** the story is told on whatever happens to the window: covered, without the focus, in a tab behind. The browser then stops
   *  the pictures, at times without a word, and slows the page's timers; a worker's timer it leaves alone. Whenever no picture
   *  has come for a while, this clock goes on in its place */
  watchful() {
    const late = () => {
      if (this.gone || this.parked || !this.stage || !this.last) return;
      const now = performance.now(), gone = now - this.last; if (gone < 250) return;
      this.last = now; for (let left = Math.min(gone / 1000, 120); left > 0; left -= 0.5) this.tick(Math.min(left, 0.5));
      if (!document.hidden) { this.move(); this.progress(); if (!this.flying && !(this.small && this.booth?.busy)) { this.held?.(); this.stage.draw(this.t); } }
    };
    try { this.clock = new Worker('/story/clock.js?v=1'); this.clock.onmessage = late; this.clock.onerror = () => { this.clock = null; this.unseen ??= setInterval(late, 200); }; } catch { this.unseen = setInterval(late, 200); }
  }

  // === the time bar ===
  /** the scenes as parts of one bar, each as long as it lasts */
  scale() {
    const P = this.plan, b = this.ticks; this.ending();
    b.replaceChildren(...P.scenes.map((z) => { const part = el('span', 'cinema-part'); part.style.flexGrow = (z.end - z.at).toFixed(2); part.append(el('i')); return part; }));
    for (const [k, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-label': SAY.time, 'aria-valuemin': 0, 'aria-valuemax': Math.round(P.total), 'aria-orientation': 'horizontal' })) b.setAttribute(k, v);
    /** the second under the pointer, and its scene */
    const under = (e) => { let i = 0, f = 0; [...b.children].forEach((part, n) => { const r = part.getBoundingClientRect(); if (n === 0 || e.clientX >= r.left - 2) { i = n; f = clamp((e.clientX - r.left) / (r.width || 1), 0, 1); } }); const z = P.scenes[i]; return { t: Math.min(z.at + f * (z.end - z.at), z.end - 0.02), i }; };
    const tip = (e) => { const { t, i } = under(e), r = this.bar.getBoundingClientRect(); this.tip.replaceChildren(el('b', '', clock(t)), this.text.scenes[i].title); this.tip.hidden = false; const w = this.tip.offsetWidth; this.tip.style.left = clamp(e.clientX - r.left - w / 2, 0, Math.max(0, r.width - w)) + 'px'; return t; };
    let held = null, want = null;
    const pull = () => { want = null; if (held && !this.gone) this.seek(held.t, false); };
    b.onpointerdown = (e) => { if (e.button) return; this.unlock(); this.since = null; held = { t: tip(e), play: this.playing || this.phase !== 'scene' }; b.setPointerCapture?.(e.pointerId); this.hush(); pull(); };
    b.onpointermove = (e) => { const t = tip(e); if (held && Math.abs(t - held.t) > 0.05) { held.t = t; want ??= requestAnimationFrame(pull); } };
    b.onpointerup = (e) => { if (!held) return; const { play } = held, t = tip(e); held = null; cancelAnimationFrame(want); want = null; this.seek(t, play); if (e.pointerType === 'touch') this.tip.hidden = true; };
    b.onpointercancel = () => { if (held) this.seek(held.t, held.play); held = null; this.tip.hidden = true; };
    b.onpointerleave = () => { if (!held) this.tip.hidden = true; };
    b.onkeydown = (e) => { if (this.slide(e)) e.stopPropagation(); };
  }
  /** is there a last picture? at the table (small, no game yet) the film simply goes and the map hangs there again */
  ending() { this.lastB.hidden = !(this.brief || this.seats?.().players) || (this.small && !this.seats); }
  /** the bar's own keys, while it has the focus; true: it was one */
  slide(e) {
    const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key], z = this.plan.scenes, t = this.time(); let to = null;
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (step) to = t + step; else if (e.key === 'Home') to = 0; else if (e.key === 'End') to = z.at(-1).at; else if (e.key === 'PageUp' || e.key === 'PageDown') to = z[clamp((this.phase === 'scene' ? this.i : z.length - 1) + (e.key === 'PageUp' ? 1 : -1), 0, z.length - 1)].at;
    if (to === null) return false; e.preventDefault(); this.since = null; this.seek(clamp(to, 0, this.plan.total - 0.5)); return true;
  }
  /** how far the film has come, in each scene's own part */
  progress() {
    if (!this.plan || this.phase === 'title') return; const t = this.time(), b = this.ticks;
    this.plan.scenes.forEach((z, i) => { const p = (100 * clamp((t - z.at) / (z.end - z.at), 0, 1)).toFixed(2), part = b.children[i]; if (part.dataset.p !== p) { part.dataset.p = p; part.firstChild.style.setProperty('--p', p + '%'); } });
    const now = Math.floor(t); if (this.told !== now) { this.told = now; b.setAttribute('aria-valuenow', now); b.setAttribute('aria-valuetext', `${clock(t)}, ${SAY.scene} ${this.i + 1}: ${this.text.scenes[Math.max(0, this.i)].title}`); }
  }

  // === the last picture ===
  /** the powers on the map, one's own marked, and how things stood. Nobody speaks; it stays until the visitor goes */
  situation() {
    if (!this.stage) return;
    const { players = null, you = -1 } = this.seats?.() || {}, b = this.brief || { sides: [], situation: [] }, sides = players || b.sides.map((s, i) => ({ ...s, you: i === you }));
    this.hush(); this.speaking = false; this.gap = 0; this.playing = true; this.over = true; if (this.i < 0) this.enter(0, true); this.plates(null); this.i = this.plan.scenes.length - 1; this.phase = 'last'; this.backToMap(); this.el.dataset.phase = 'last'; this.aloud.textContent = ''; this.end.hidden = true;
    const list = el('ul'); for (const s of sides) { const li = el('li', s.you ? 'you' : ''), dot = el('i'); dot.style.background = s.color; li.append(dot, el('b', '', s.short)); if (s.you && s.short !== SAY.you) li.append(el('em', '', SAY.you)); if (s.line) li.append(el('span', '', s.line)); list.append(li); }
    this.lage.replaceChildren(el('h3', '', players ? SAY.who : SAY.lage), ...(players ? [] : b.situation.map(x => el('p', '', x))), list); this.lage.hidden = this.home.hidden = false;
    this.duck(false); this.stage.last(players ? null : sides, this.t); this.stage.resize(); this.paint();
  }
  /** away from it */
  leave() { if (this.lage.hidden) return; this.lage.hidden = this.home.hidden = true; this.el.dataset.phase = 'scene'; this.duck(true); this.stage.resize(); }

  // === voice ===
  audible() { return this.soundOn && this.hasVoice && !this.blocked && this.broken < 2; }
  /** the word where the clause of the current one begins: the device's voice starts over there, never in the middle */
  clause() { const ws = this.lines[this.s]; let k = this.word(); while (k > 0 && !/[,;:–、。]$/.test(ws[k - 1].text)) k--; return k; }
  word() { const ws = this.lines[this.s]; let k = 0; while (k < ws.length - 1 && ws[k + 1].sec <= this.pos + 1e-6) k++; return k; }
  hush() { this.voice.hush(); this.tape.hush(); }
  speak(from) {
    const ws = this.lines[this.s].slice(from), total = this.lines[this.s].len - ws[0].sec, { text, starts } = joined(ws, this.lang), tape = !!this.tape.book;
    const into = tape ? Math.max(this.pos, ws[0].sec) : 0; if (!tape) this.pos = ws[0].sec; this.mark = from; this.speaking = true; const at = this.t;
    const heard = (k) => { this.mark = from + k; this.pos = Math.max(this.pos, ws[k].sec); };
    const end = () => { const took = this.t - at; if (took > 1 && !tape) this.rate = clamp(0.5 * this.rate + 0.5 * total / took, 0.45, 2); if (this.playing) this.spoken(); };
    const fail = (why) => {                                                          // the clock simply runs on
      this.speaking = false;
      if (why === 'blocked') this.blocked = true;
      else if (tape) { this.tape.book = null; this.hasVoice = this.device; this.resound(); }      // no recording after all: the device's voice
      else this.broken++;
      this.paint();
    };
    if (tape) this.tape.say(this.i, this.s, from, { word: (k) => heard(k - from), end, fail }, into, this.since && ((late) => { const t = this.since?.(); return t == null ? null : t + late - this.plan.scenes[this.i].lines[this.s].at; }));
    else this.voice.say(text, { word: (c) => { let k = 0; while (k < ws.length - 1 && starts[k + 1] <= c) k++; heard(k); }, end, fail }, total / this.rate);
  }
  sound(on) {
    this.soundOn = on; try { localStorage.setItem(KEY, JSON.stringify({ ...kept(), sound: on })); } catch { /* for this time only */ }
    if (on) { this.wake(); this.blocked = false; this.broken = 0; }
    if (!on) { this.hush(); this.speaking = false; } else this.resound();
    this.paint();
  }
  /** the subtitles: without a voice they stay, or the film would say nothing */
  captions(on) { this.textOn = on; try { localStorage.setItem(KEY, JSON.stringify({ ...kept(), text: on })); } catch { /* for this time only */ } this.paint(); }
  resound() { if (this.playing && this.phase === 'scene' && this.gap <= 0 && this.audible()) this.speak(this.tape.book ? this.word() : this.clause()); }
  wake() { if (this.tape.book) this.tape.wake(); else wake(); }
  /** the first touch lets the browser speak: that is all it does */
  unlock() {
    if (!this.blocked || !this.soundOn) return false;
    this.wake(); this.blocked = false; this.resound(); this.paint(); return true;
  }

  // === picture ===
  /** the subtitles: the sentence being said, leafed through in whole lines; said words are bright */
  place(hard = false) {
    if (!this.lines) return;
    const ws = this.lines[this.s], k = this.gap > 0 || this.pos >= ws.len ? ws.length - 1 : this.word();
    if (!hard && this.lit[0] === this.s && this.lit[1] === k) return;
    this.lines.forEach((l, s) => { if (s > this.lit[0] - 1 && s <= Math.max(this.s, this.lit[0])) l.forEach((w, n) => { w.el.className = s < this.s || (s === this.s && n < k) ? 'said' : s === this.s && n === k ? 'said now' : ''; }); });
    this.paras.forEach((p, s) => p.classList.toggle('on', s === this.s));
    this.lit = [this.s, k];
    const high = parseFloat(globalThis.getComputedStyle?.(this.sub).lineHeight) || 26, rows = Math.max(1, Math.round(this.sub.clientHeight / high)), row = Math.floor((ws[k].el.offsetTop + high * 0.3) / high), want = Math.floor(row / rows) * rows * high;
    if (want !== this.offset) { this.offset = want; this.roll.style.transform = `translateY(${-want}px)`; }
  }
  /** the pictures of sentence `s`: each lies over the map, drifts, and goes; `late` (0..1): it comes only when so much of the sentence is said, the map has the word before */
  plates(s) {
    const t = this.t, list = this.direction.scenes[this.i].pictures || [];
    if (s === null) { for (const p of this.shown || []) p.until = Math.min(p.until, t); this.credit.classList.remove('in'); return; }
    this.shown ||= [];
    for (const p of this.shown) if (p.scene === this.i && p.ends !== null && s >= p.ends) p.until = Math.min(p.until, t);
    for (const [at, name, ends, from, to, late = 0] of list) if (at === s) {
      const wait = late * this.lines[at].len;
      const f = this.files[name], img = el('img'); img.alt = this.text.pictures[name]; img.decoding = 'async'; img.src = `${HERE}${f.file}?v=${VERSION(this.id)}`;
      const p = { img, name, scene: this.i, ends, from, to, t: t + wait, late, until: Infinity, w: f.w, h: f.h, span: (ends === null ? this.lines.slice(at) : this.lines.slice(at, ends)).reduce((n, l) => n + l.len + 0.6, 3) - wait };
      img.onerror = () => { p.until = -1; };
      this.pics.append(img); this.shown.push(p);
      const said = this.text.pictures[name], [, title = said] = /^[^:]{4,60}: (.+)$/.exec(said) || [], art = this.files[name] || {}, by = [String(art.by || '').replace(/ ?[(（].*$/, ''), art.date].filter(Boolean).join(', ');
      this.credit.replaceChildren(el('b', '', title), ...(by ? [el('span', '', by)] : [])); this.credit.classList.toggle('in', !late);
    }
    if (!this.shown.some(p => p.until === Infinity)) this.credit.classList.remove('in');
    const next = list.find(p => p[0] === s + 1); if (next) new Image().src = `${HERE}${this.files[next[1]].file}?v=${VERSION(this.id)}`;
  }
  move() {
    const [W, H] = this.size ||= [this.screen.clientWidth, this.screen.clientHeight]; let cover = 0;      // (asked for only when it has changed: the question makes the whole page be laid out)
    for (const p of this.shown || []) {
      const a = p.img.complete ? Math.min(clamp((this.t - p.t) / 1.6, 0, 1), 1 - clamp((this.t - p.until) / 1.4, 0, 1)) : 0;
      if (p.late && this.t >= p.t) { p.late = 0; if (p.until === Infinity) this.credit.classList.add('in'); }
      if (this.t - p.until > 1.5) { p.img.remove(); p.dead = true; continue; }
      let u = this.calm ? 0.5 : clamp((this.t - p.t) / p.span, 0, 1); u = u * u * (3 - 2 * u) * 0.6 + u * 0.4;
      const z = Math.max(W / p.w, H / p.h) * (this.calm ? 1 : p.from[2] + (p.to[2] - p.from[2]) * u), w = p.w * z, h = p.h * z;
      const x = clamp(W / 2 - (p.from[0] + (p.to[0] - p.from[0]) * u) * w, W - w, 0), y = clamp(H * 0.42 - (p.from[1] + (p.to[1] - p.from[1]) * u) * h, H * 0.82 - h, 0);
      p.img.style.cssText = `width:${p.w}px;height:${p.h}px;opacity:${(a * a * (3 - 2 * a)).toFixed(3)};transform:translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${z.toFixed(5)})`;
      cover = Math.max(cover, a);
    }
    if (this.shown) this.shown = this.shown.filter(p => !p.dead);
    this.el.classList.toggle('plate', cover > 0.5); this.stage.covered = cover >= 1 || this.behind;
  }

  // === controls ===
  paint() {
    this.el.classList.toggle('paused', !this.playing);
    sign(this.playB, this.playing && this.phase !== 'end' && this.phase !== 'last' ? 'pause' : 'play', (this.phase === 'end' && this.over) || this.phase === 'last' ? SAY.again : this.playing ? SAY.pause : SAY.play);
    const mute = !this.soundOn || this.hasVoice === false || this.broken > 1;
    sign(this.soundB, mute ? 'mute' : 'sound', this.hasVoice === false || this.broken > 1 ? SAY.silent : mute ? SAY.sound : SAY.mute); this.soundB.disabled = this.hasVoice === false;
    const read = this.textOn || !this.audible(); this.el.classList.toggle('unwritten', !read); sign(this.textB, read ? 'text' : 'noText', read ? SAY.textOff : SAY.textOn); this.textB.disabled = !this.audible();
    this.mute.hidden = !(this.soundOn && (this.hasVoice === false || this.broken > 1) && this.phase !== 'end');
    this.tap.hidden = !(this.blocked && this.soundOn && this.phase !== 'end');
    this.lastB.classList.toggle('now', this.phase === 'last'); this.progress();
    this.stir();
  }
  /** the controls show while somebody moves, and step back while the film runs */
  stir() { this.el.classList.add('stir'); clearTimeout(this.idle); this.idle = setTimeout(() => this.el.classList.remove('stir'), 2600); }
  click(e) {
    if (e.composedPath().some(n => n.matches?.('button,a,.cinema-end,.cinema-lage,.cinema-ticks'))) return;      // the path, not the target: a button that changed its sign has thrown the pressed one away
    const r = this.el.getBoundingClientRect();                     // beside the box: away with it
    if (e.target === this.el && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) return this.leaveBig();
    if (this.unlock() || Date.now() - (this.swiped || 0) < 500 || !this.stage || this.phase === 'end' || this.phase === 'last') return;
    if (e.pointerType === 'touch' && !this.el.classList.contains('was')) { this.el.classList.add('was'); setTimeout(() => this.el.classList.remove('was'), 2600); return; }   // a first tap shows the controls
    this.toggle();
  }
  key(e) {
    e.stopImmediatePropagation();                                  // nothing of it reaches the page
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const button = e.target?.closest?.('button,a'), k = e.key;
    if (k === 'Escape') { e.preventDefault(); this.leaveBig(); return; }
    if (e.target === this.ticks && this.slide(e)) return;
    this.stir();
    const did = (f) => { e.preventDefault(); if (!e.repeat) f(); };
    const free = this.blocked && this.soundOn && k !== 'Tab';
    if ((k === ' ' || k === 'Enter') && button) return;
    if (k === ' ' || k === 'k') did(() => { if (!this.unlock()) this.toggle(); });
    else if (k === 'ArrowRight') did(() => { if (free) this.unlock(); this.jump(1); });
    else if (k === 'ArrowLeft') did(() => { if (free) this.unlock(); this.jump(-1); });
    else if (k === 'c' || k === 'C') did(() => this.captions(!this.textOn));
    else if (k === 'm' || k === 'M') did(() => this.sound(this.blocked ? true : !this.soundOn));
    else if (k !== 'Tab' && k !== 'Shift' && free) this.unlock();
  }

  // === credits ===
  credits(last = false) {
    if (!this.stage) return;
    if (this.small && last) return this.close();                   // the game goes on, nobody has to clear it away
    if (this.wide && last) { this.hush(); this.speaking = this.playing = false; this.over = true; return this.leaveBig(); }
    this.peek = this.time();
    this.hush(); this.speaking = false; this.playing = false; this.over = last; this.leave(); this.phase = 'end'; this.el.dataset.phase = 'end'; this.plates(null); this.aloud.textContent = '';
    const list = el('ul'), used = [...new Set([this.direction.cover, ...this.direction.scenes.flatMap(z => (z.pictures || []).map(p => p[1]))])];
    for (const name of used) {
      const f = this.files[name], li = el('li'), a = el('a', '', SAY.source + ': ' + f.where);
      if (f.licence === 'own') { li.append(el('b', '', f.title), el('span', '', `${f.by}, ${f.date} · ${SAY.own}`)); list.append(li); continue; }       // out of the game itself: nobody else's page to point to
      a.href = f.page; a.target = '_blank'; a.rel = 'noopener noreferrer';
      li.append(el('b', '', f.title), el('span', '', `${f.by}, ${f.date} · ${f.licence === 'PD' ? SAY.free : f.licence}`), a); list.append(li);
    }
    const src = el('a', '', SAY.sources); src.href = HERE + this.id + '/quellen.md'; src.target = '_blank'; src.rel = 'noopener';
    this.end.replaceChildren(el('h2', '', this.text.title), el('h3', '', SAY.credits), list, el('p', '', SAY.maps), el('p', '', this.tape.book ? `${SAY.taped} ${this.tape.book.voice} (${this.tape.book.by})` : this.voice.voice ? SAY.voice : ''), src);
    this.end.hidden = false; this.end.scrollTop = 0; this.paint();
  }
}
