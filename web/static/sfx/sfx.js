// The game's sound: the page's side of it. The effects are synthesised in the browser (synth.js), music and ambience come
// rendered (tracks.js, ambience.js); this file starts the
// audio on the first gesture, listens to the game, follows the camera and owns the control in the top bar.
//
//   first pointer / key ─▶ boot(): AudioContext ─ Engine ─ Director ─ Tracks ─ Ambience     (nothing sounds before)
//   'bollwerk:fx' (the picture's moments) ─▶ director.fx(): the battle as it is seen, placed by bollwerk.projectPoint
//   'bollwerk:action' (the game) ─ collected for the tick ─▶ director.handle(): dice, tension, cards, the turn, the end
//   'bollwerk:battle' {state: 'strike' (the click) | 'start' | 'skip' | 'end', ms, mine, force, conquered} (the view's fights) ─▶ director.battleEvent()
//   'bollwerk:narration' ─▶ music and ambience ducked
//   bollwerk.state.mapId ─▶ music.setMap(): every map its own piece; where it stood is remembered ('bollwerk.sfx.score')
//   clicks on buttons ─▶ click
//   tick, once a second, four times while something sounds or moves: sweep ─ music.tick ─ bollwerk.camera (zoom, where it
//     looks) and dayPhase ─▶ ambience ─ bollwerk.sfx; without music, ambience and effects the context sleeps (engine.rest())
//   the control: #snd (state at a glance) and #sndpanel (switches, five sliders, meter, what plays, the audition page)
//   tab hidden or muted: the level goes to 0 and the context is suspended (no cost); visible: resumed
//
// Audio missing, blocked or throwing: the game goes on as before; the button and a notice say so. Settings:
// localStorage 'bollwerk.sfx'. Key: M mutes. window.bollwerk.sfx (and window.bollwerkSfx): the state for the System
// page and tests.
//
// === settings === state === camera === boot === events === control === tick ===
import { waves, wheel } from './level.js?v=1';
import { $t } from '../lang/t.js';
import { Engine, DEFAULT_TAKES, brew } from './engine.js?v=28';
import { idly } from '../gfx/warm.js';
import { Director } from './director.js?v=28';
import { Tracks } from './tracks.js?v=28';
import { heard, since } from '../site/clock.js?v=1';
import { Ambience } from './ambience.js?v=28';
import { spatial, ambienceMix, clamp, musicMix } from './core.js?v=28';

const $ = (id) => document.getElementById(id);
const DEBUG = /[?&]sfxdebug=1/.test(location.search);
const note = (...a) => { if (DEBUG) console.log('[sfx]', ...a); };

// === settings ===
const KEY = 'bollwerk.sfx';
const reduced = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
// the levels of the second pass (2026-10-02): the ambience is the floor, effects sit over it, the interface is quiet;
// the music is on, quietly (the owner, D-13). Settings stored before that (v 3) keep everything but the music switch.
const DEFAULTS = { v: 4, mute: false, master: reduced ? 0.5 : 0.65, sfx: 0.7, ui: 0.45, amb: 0.5, music: 0.3, sound: 1, musicOn: true, ambOn: true, soundOn: true };
const BUSES = ['master', 'sfx', 'ui', 'amb', 'music', 'sound'];      // sound: everything but the music, a share of the three buses' own levels
const set = { ...DEFAULTS };
try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (s && typeof s === 'object') for (const k of s.v === DEFAULTS.v ? Object.keys(DEFAULTS) : s.v === 3 ? Object.keys(DEFAULTS).filter(k => k !== 'musicOn') : ['mute']) if (typeof s[k] === typeof DEFAULTS[k] && k !== 'v') set[k] = typeof s[k] === 'number' ? clamp(s[k], 0, 1) : s[k];
} catch { /* no storage: the defaults */ }
set.sfx = DEFAULTS.sfx; set.ui = DEFAULTS.ui;                 // no sliders of their own any more: "Gesamt" moves them
function save() { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* not remembered then */ } }

// === state ===
let ctx = null, eng = null, dir = null, music = null, amb = null, dead = false, deadWhy = '';
let narrating = false, narrTimer = 0, hideTimer = 0, seen = 0, mainMs = 0, mainWin = 0, mix = ambienceMix();
/** what the System page and the tests read; kept current by the tick */
const info = { state: 'blocked', muted: set.mute, voices: 0, cpu: null, main: 0, tension: 0, layer: 'calm', ducked: false, music: set.musicOn, ambience: set.ambOn,
  started: 0, dropped: 0, stolen: 0, errors: 0, actions: 0, fx: 0, source: 'none', volumes: {}, sea: 0, zoomOut: 0, night: 0, why: '', piece: '', movement: '', part: '' };
const B = () => window.bollwerk || null;
const audible = () => !!ctx && (ctx.state === 'running' || !!eng?.resting) && !set.mute && !document.hidden;
/** run a piece of sound work: it may never throw into the game, and its time is counted */
function work(fn) {
  const t = performance.now();
  try { return fn(); } catch (e) { info.errors++; info.why = String(e && e.message || e); note('error', info.why); }
  finally { const d = performance.now() - t; mainMs += d; mainWin += d; }
}

// === camera ===
// The view tells: bollwerk.camera {tx, tz (the ground it looks at), zoom 0 (the whole map) .. 1 (close)},
// bollwerk.dayPhase {phase 0..1}, bollwerk.projectPoint(x, z) -> {x, y (0..1 of the window), off} (one shared object:
// what is kept is copied at once). From that: every sound's place, how much sea is under the camera, the night.
const view = { zoomOut: 0.6, sea: 0.4, night: 0, at: -1e9 };
const smooth01 = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
function camera() {
  const now = performance.now(), b = B();
  if (now - view.at < 240 || !b || !b.state) return view;
  view.at = now;
  const c = b.camera, terr = b.state.terr;
  if (c && Number.isFinite(c.zoom)) {
    view.zoomOut = clamp(1 - c.zoom, 0, 1);
    // the sea: how far the point the camera looks at is from the nearest territory's middle (world units)
    let best = Infinity;
    for (let i = 0; i < terr.length; i++) { const d = (terr[i].x - c.tx) ** 2 + (terr[i].z - c.tz) ** 2; if (d < best) best = d; }
    view.sea = 0.25 + 0.75 * smooth01((Math.sqrt(best) - 4) / 7);
  }
  const d = b.dayPhase;
  view.night = d && Number.isFinite(d.phase) ? clamp(1 - Math.abs(d.phase - 0.89) / 0.1, 0, 1) : 0;
  return view;
}
/** a point of the world on the screen -> a sound's place */
function placeXZ(x, z) {
  const b = B();
  let sx = null, sy = null, off = false;
  try {
    if (b && typeof b.projectPoint === 'function' && Number.isFinite(x) && Number.isFinite(z)) { const p = b.projectPoint(x, z); sx = p.x; sy = p.y; off = !!p.off; }
  } catch { sx = sy = null; }
  return spatial({ sx, sy, w: 1, h: 1, zoomOut: camera().zoomOut, off });
}
const host = {
  report: () => report(),
  fall: () => fall(),
  reduced,
  locate(tid) { const b = B(), t = b && b.state ? b.state.terr[tid] : null; return t ? placeXZ(t.x, t.z) : spatial({}); },
  locateXZ: placeXZ,
  human() { const b = B(); return b && b.state ? b.state.players.findIndex(p => p.human) : -1; },
  fxLevel() { const b = B(); return b && b.fx && typeof b.fx.level === 'number' ? b.fx.level : 2; },
  ancient() { const m = B()?.state?.mapId; return ['mittelmeer', 'mesopotamien', 'streitende', 'alexander', 'hammurabi', 'kadesch', 'reichskrise', 'maurya', 'heraclius', 'kreuzzug', 'odyssee', 'bauernkrieg', 'polo', 'ibnbattuta', 'xuanzang', 'peloponnes', 'mongolen', 'burg', 'unterwelt', 'drachenwinter'].includes(m); },
  modern() { const m = B()?.state?.mapId; return !m || ['welt', 'weltkrieg', 'europa1939', 'vietnam', 'weltraum', 'sternenzitadelle', 'emukrieg'].includes(m); },
  /** who fights at the human's side has won: so has he */
  won(p) { const s = B()?.state, me = host.human(); return !!s && me >= 0 && s.players[me].side !== undefined && s.players[me].team === s.players[p]?.team; },
  myTurn() { const b = B(); return !b || !b.state || b.state.cur === undefined || b.state.cur === host.human(); },
  armies(tid) { const b = B(), t = b && b.state ? b.state.terr[tid] : null; return t ? t.armies | 0 : 0; },
  bump(o) { if (music) { music.bump(o); soon(); } else pendingTension = Math.min(1, pendingTension + 0.1); },
  gained() { const n = gainedNow; gainedNow = 0; return n; },
};
// === the piece ===
// where each map's music stood, so that a reload goes on instead of beginning again (forgotten after twelve hours)
const PLACE = KEY + '.score';
let placeKept = '';
function places() { try { const p = JSON.parse(localStorage.getItem(PLACE) || '{}'); return p && typeof p === 'object' ? p : {}; } catch { return {}; } }
const placeOf = (map) => { const p = places()[map]; return p && Date.now() - p.at < 12 * 3600e3 ? { map, bar: p.bar } : null; };
function keepPlace() { const now = music && music.map + music.bar; if (!music || !music.on || now === placeKept) return; placeKept = now; const p = places(); p[music.map] = { bar: music.bar, at: Date.now() }; try { localStorage.setItem(PLACE, JSON.stringify(p)); } catch { /* it begins again then */ } }
/** the map the game plays; null: none yet */
const mapId = () => { const b = B(), id = b && b.state && b.state.mapId; return typeof id === 'string' && id ? id : null; };
let pendingTension = 0, holders = null, holderState = null, gainedNow = 0;
/** who holds which continent; counts the ones the human has just taken */
function continents() {
  const b = B();
  if (!b || !b.state) return;
  const s = b.state, h = [];
  for (const t of s.terr) { if (h[t.cont] === undefined) h[t.cont] = t.owner; else if (h[t.cont] !== t.owner) h[t.cont] = -1; }
  const me = host.human();
  if (holders && holderState === s && me >= 0) h.forEach((o, c) => { if (o === me && holders[c] !== me) gainedNow++; });
  holders = h; holderState = s;
}

// === boot ===
/** the takes chosen on the listening page (sfx/hoerprobe.html): {dice, volley, place: 'A' | 'B' | 'C'} */
function takes() {
  try { const t = JSON.parse(localStorage.getItem(KEY + '.takes') || '{}'); return { ...DEFAULT_TAKES, ...(t && typeof t === 'object' ? t : {}) }; } catch { return { ...DEFAULT_TAKES }; }
}
addEventListener('storage', (e) => { if (e.key === KEY + '.takes' && eng) eng.takes = takes(); });
/** a notice at the top right (the HUD's), each text once */
const told = new Set();
function tell(text, ttl = 6000) {
  const b = B();
  if (told.has(text) || !b || typeof b.toast !== 'function') return;
  told.add(text);
  try { b.toast({ icon: '♪', text, kind: 'sound', ttl }); } catch { /* the button says it too */ }
}
const SILENT = new URLSearchParams(location.search).get('sim') === '1';      // the board as a picture (view.js, SIM)
let raw = null;
if (!SILENT) idly((function* () { for (const made of brew((Math.random() * 1e9) | 0)) { yield; raw = made.room && made; } })());
/** the first touch opens the context and no more, the touch itself is not to wait; the rest comes in two steps right after it */
function boot() {
  if (SILENT) return;
  if (ctx || dead) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { dead = true; deadWhy = $t`Dieser Browser hat kein Web Audio`; tell($t`Kein Ton verfügbar: ${deadWhy}`); return render(); }
  try {
    ctx = new AC({ latencyHint: 0.025 });          // a third of the calls of 'interactive', and nobody hears the 15 ms
    ctx.onstatechange = () => { note('state', ctx.state); work(() => { if (ctx.state === 'running') { volumes(); layers(); } }); render(); };
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    setTimeout(() => work(tune), 0);
  } catch (e) { mourn(e); }
  render();
}
function tune() {
  try {
    eng = new Engine(ctx, { seed: (Math.random() * 1e9) | 0, raw }); raw = null; eng.onwake = soon;
    eng.takes = takes();
    setTimeout(() => work(play), 0);
  } catch (e) { mourn(e); }
}
function play() {
  try {
    dir = new Director(eng, host, { seed: (Math.random() * 1e9) | 0 });
    const map = mapId() || 'welt';
    music = new Tracks(eng, { map, when: () => { const t = since(window.bollwerk?.state); return t === null ? null : { t, at: heard(ctx) }; } });
    music.place = placeOf(music.map);
    eng.prepare();
    amb = new Ambience(eng);
    music.tension = pendingTension;
    volumes(0.01);
    try {
      if (ctx.renderCapacity) { ctx.renderCapacity.addEventListener('update', (e) => { info.cpu = Math.round(e.averageLoad * 1000) / 1000; }); ctx.renderCapacity.start({ updateInterval: 1 }); }
    } catch { /* no load figure in this browser */ }
    layers();
    note('boot', ctx.sampleRate, ctx.state);
  } catch (e) { mourn(e); }
  render();
}
function mourn(e) {
  dead = true; deadWhy = String(e && e.message || e); info.why = deadWhy; tell($t`Kein Ton verfügbar`);
  try { if (ctx) ctx.close(); } catch { /* nothing to close */ }
  ctx = eng = dir = music = amb = null;
}

/** the levels from the settings (mute and a hidden tab: master 0) */
function volumes(tc = 0.05) {
  if (!eng) return;
  const off = set.mute || document.hidden;
  eng.volume('master', off ? 0 : set.master, off ? 0.04 : tc);
  eng.volume('music', set.music, tc); for (const b of ['sfx', 'ui', 'amb']) eng.volume(b, set.soundOn ? set[b] * set.sound : 0, set.soundOn ? tc : 0.04);
  eng.duck('music', narrating ? 0.25 : 1, narrating ? 0.15 : 0.6);
  eng.duck('amb', narrating ? 0.35 : 1, narrating ? 0.15 : 0.6);
  eng.duck('sfx', narrating ? 0.6 : 1, 0.2);
}
/** music and ambience run when switched on and audible; else they are taken down (no cost) */
function layers() {
  if (!eng) return;
  const can = audible(), around = set.soundOn && set.ambOn && set.amb * set.sound > 0.005;
  if (can && eng.resting && (set.musicOn && set.music > 0.005 || around)) eng.wake();
  if (music) { if (can && set.musicOn && set.music > 0.005) music.start(); else if (music.on && (!set.musicOn || set.music <= 0.005)) music.stop(); }
  if (amb) { if (can && around) { amb.start(); amb.set(mix, ctx.currentTime, 0.1); } else if (amb.on && !around) amb.stop(); }
}
/** suspend when nobody can hear it, resume when someone can */
function power() {
  if (!ctx) return;
  clearTimeout(hideTimer);
  volumes();
  if (set.mute || document.hidden) {
    if (dir) dir.cancel();
    hideTimer = setTimeout(() => { if (ctx && (set.mute || document.hidden) && ctx.state === 'running') ctx.suspend().catch(() => {}); }, 350);
  } else if (ctx.state !== 'running' && !eng?.resting) ctx.resume().then(() => { volumes(); layers(); render(); }).catch(() => {});
  else layers();
  render();
}
/** M and the switch in the settings: all of it; when it comes back, something is to be heard */
function mute(on = !set.mute && (set.musicOn || set.soundOn)) { set.mute = !!on; if (!on && !set.musicOn && !set.soundOn) set.musicOn = set.soundOn = true; settle(); }
/** the two signs in the bar: the music (musicOn) or everything else that sounds (soundOn). Out of the silence of both comes only the one that was pressed */
function turn(part) { const on = !set.mute && set[part]; if (set.mute) set.mute = set.musicOn = set.soundOn = false; set[part] = !on; const b = LEVEL[part]; if (!on && set[b] < 0.1) set[b] = DEFAULTS[b]; settle(); }
/** the same two signs, turned by the wheel (level.js): down to nothing is off, up from nothing is on */
const LEVEL = { musicOn: 'music', soundOn: 'sound' }, level = part => (!set.mute && set[part] ? set[LEVEL[part]] : 0);
function loud(part, v) {
  if (v > 0 && set.mute) set.mute = set.musicOn = set.soundOn = false;
  if (v > 0) set[LEVEL[part]] = v; else if (level(part)) set[LEVEL[part]] = 0;
  set[part] = !set.mute && v > 0 || set.mute && set[part]; settle();
}
function settle() { save(); if (!ctx && !set.mute) work(boot); power(); render(); }

// the first gesture starts the audio; later ones wake a context the system put to sleep
function gesture() {
  if (dead) return;
  if (!ctx) { if (!set.mute) work(boot); return; }
  if (ctx.state !== 'running' && !eng?.resting && !set.mute && !document.hidden) ctx.resume().then(() => { layers(); render(); }).catch(() => {});
}
for (const type of ['pointerdown', 'keydown', 'touchend']) addEventListener(type, gesture, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => work(power));

// === events ===
let queue = [], waiting = false;
function flush() {
  waiting = false;
  const list = queue; queue = [];
  work(() => {
    continents();
    if (audible() && dir) dir.handle(list); else { gainedNow = 0; for (const d of list) if (d && d.t === 'attack') host.bump({}); }
  });
}
function action(d) {
  queue.push(d);
  if (!waiting) { waiting = true; queueMicrotask(flush); }
}
addEventListener('bollwerk:action', (e) => {
  seen++; info.source = info.fx ? 'fx + action' : 'action';
  const pending = B()?.battlePending, game = B()?.state;
  if (pending && e.detail?.t !== 'newgame') pending.then(() => {
    if (dir) work(() => dir.settle());
    if (game === B()?.state) action(e.detail);
  });
  else action(e.detail);
});
addEventListener('bollwerk:fx', (e) => { info.fx++; if (audible() && dir) work(() => dir.fx(e.detail)); });
// the player is to move and does nothing: the sound of his turn once more
addEventListener('bollwerk:nudge', () => { if (audible() && dir) work(() => { dir.ui('turn'); report(); }); });
// his turn: a soldier reports ("Yes, sir!"), recorded (sfx/voice), another one each time; a moment after the sign's own sound
const recorded = (name, count, loud, wait) => {
  const files = Array.from({ length: count }, (_, i) => new URL(`./voice/${name}-${i + 1}.mp3`, import.meta.url)), loaded = [];
  let n = -1;
  return async () => {
    const i = n = (n + 1 + Math.floor(Math.random() * (count - 1))) % count;
    try {
      const buffer = await (loaded[i] ||= fetch(files[i]).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)));
      if (!audible()) return;
      const voice = ctx.createBufferSource(), level = ctx.createGain(); voice.buffer = buffer; level.gain.value = loud;
      voice.connect(level); level.connect(eng.bus.ui.in); eng.open('fx', ctx.currentTime + wait + buffer.duration + 0.3); voice.start(ctx.currentTime + wait); info.reports = (info.reports || 0) + 1;
    } catch { loaded[i] = null; /* the sign's sound alone */ }
  };
};
const report = recorded('turn', 4, 1.5, 0.3), fall = recorded('fall', 3, 0.6, 0);      // and a player who is beaten goes down with a cry
addEventListener('bollwerk:battle', (e) => { if (audible() && dir) work(() => dir.battleEvent(e.detail)); });
addEventListener('bollwerk:narration', (e) => {
  const on = !!e.detail && e.detail.state === 'start';
  narrating = on; info.ducked = on;
  clearTimeout(narrTimer);
  if (on) narrTimer = setTimeout(() => { narrating = false; info.ducked = false; work(volumes); render(); }, 90000);   // an end that never came
  work(volumes); render();
});

// clicks on the interface
addEventListener('click', (e) => {
  const t = e.target && e.target.closest ? e.target.closest('button, a[href], select, summary, [role=button], input[type=checkbox]') : null;
  if (t && audible() && eng) work(() => eng.play('click'));
}, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyM' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox')) return;
  mute();
});

// === control ===
const ICON = {
  on: '<path d="M2 6h3l4-3v10l-4-3H2z"/>',
  muted: '<path d="M2 6h3l4-3v10l-4-3H2z"/><path d="M11 6l4 4M15 6l-4 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  blocked: '<path d="M2 6h3l4-3v10l-4-3H2z"/><circle cx="13" cy="8" r="1.4"/>',
  off: '<path d="M2 6h3l4-3v10l-4-3H2z" opacity=".45"/><path d="M11 8h4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
};
const NOTE = '<path d="M6 11.700V3.600l7-1.500v8.100" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round"/><ellipse cx="4.300" cy="11.900" rx="2.100" ry="1.700"/><ellipse cx="11.300" cy="10.400" rx="2.100" ry="1.700"/>', STRUCK = '<path d="M2 2l12 12" fill="none" stroke="currentColor" stroke-width="1.400" stroke-linecap="round"/>';
const ARCS = ['M11 5.8a3.300 3.300 0 0 1 0 4.400', 'M12.900 4a6 6 0 0 1 0 8', 'M14.800 2.200a8.700 8.700 0 0 1 0 11.600'];
const STATE_TEXT = {
  on: [$t`Geräusche`, $t`Geräusche aus`], muted: [$t`Geräusche`, $t`Geräusche an`],
  blocked: [$t`Ton: klicken`, $t`Der Ton startet mit dem ersten Klick oder Tastendruck`], suspended: [$t`Ton pausiert`, $t`Der Browser hat den Ton angehalten: ein Klick weckt ihn`],
  off: [$t`Kein Ton`, $t`Kein Ton verfügbar`], ducked: [$t`Erzähler`, $t`Der Erzähler spricht: Musik und Umgebung sind leiser`],
};
function uiState() {
  if (dead) return 'off';
  if (set.mute || !set.soundOn) return 'muted';
  if (!ctx) return 'blocked';
  if (ctx.state !== 'running' && !eng?.resting) return document.hidden ? 'on' : 'suspended';
  return narrating ? 'ducked' : 'on';
}
let lastUi = '';
function render() {
  const s = uiState(), btn = $('snd'), panel = $('sndpanel');
  info.state = dead ? 'unavailable' : !ctx ? 'blocked' : eng?.resting ? 'resting' : ctx.state; info.muted = set.mute; info.why = dead ? deadWhy : info.why;
  info.music = set.musicOn; info.sound = set.soundOn; info.ambience = set.ambOn; info.ducked = narrating;
  BUSES.forEach(b => { info.volumes[b] = set[b]; });
  if (!btn) return;
  if (s + set.sound !== lastUi) {
    lastUi = s + set.sound;
    const [label, title] = STATE_TEXT[s];
    btn.innerHTML = `<svg viewBox="0 0 20 16" width="20" height="16" fill="currentColor" aria-hidden="true">${ICON[s === 'suspended' ? 'blocked' : s === 'ducked' ? 'on' : s]}${s === 'on' || s === 'ducked' ? waves(set.sound, ARCS) : ''}</svg><span>${label}</span>`;
    btn.title = title + (dead && deadWhy ? ' (' + deadWhy + ')' : '');
    btn.dataset.state = s;
    btn.setAttribute('aria-pressed', String(s === 'on' || s === 'ducked'));
  }
  const tune = $('snd-tune'), plays = !dead && !set.mute && set.musicOn;
  if (tune && tune.dataset.at !== plays + ' ' + set.music) {
    tune.dataset.at = plays + ' ' + set.music;
    tune.dataset.state = plays ? 'on' : 'muted'; tune.title = plays ? $t`Musik aus` : $t`Musik an`; tune.setAttribute('aria-label', $t`Musik`); tune.setAttribute('aria-pressed', String(plays));
    tune.innerHTML = `<svg viewBox="1 0 21 16" width="21" height="16" fill="currentColor" aria-hidden="true">${NOTE}${plays ? `<g transform="translate(4)">${waves(set.music, ARCS)}</g>` : STRUCK}</svg>`;
  }
  if (!panel || panel.hidden) return;
  const txt = (id, v) => { const el = $(id); if (el && el.textContent !== v) el.textContent = v; };
  txt('snd-state', STATE_TEXT[s][1] + (dead && deadWhy ? ' (' + deadWhy + ')' : ''));
  const chk = (id, v, off) => { const el = $(id); if (el) { el.checked = v; el.disabled = !!off; } };
  chk('snd-on', !set.mute, dead); chk('snd-music-on', set.musicOn, dead); chk('snd-sound-on', set.soundOn, dead); chk('snd-amb-on', set.ambOn, dead);
  for (const b of BUSES) { const el = $('snd-' + b); if (el) { if (document.activeElement !== el) el.value = String(Math.round(set[b] * 100)); el.disabled = dead; } }
  const playing = audible();
  txt('snd-music-now', !set.musicOn ? $t`aus` : !playing || !music || !music.on ? $t`wartet` : narrating ? $t`leiser (Erzähler)` : info.layer === 'tension' ? $t`Spannung` : info.layer === 'rising' ? $t`zieht an` : $t`ruhig`);
  txt('snd-piece', info.piece ? `${info.piece}: ${info.movement}` : '');
  txt('snd-amb-now', !set.ambOn ? $t`aus` : !playing || !amb || !amb.on ? $t`wartet` : [mix.sea > mix.wind ? $t`See` : $t`Wind`, view.night > 0.5 && $t`Nacht`, narrating && $t`leiser`].filter(Boolean).join(', '));
  txt('snd-load', !ctx ? '' : info.cpu === null ? $t`${info.voices} Stimmen · Rechenzeit ${info.main.toFixed(1)} ms/s` : $t`${info.voices} Stimmen · Audio-Last ${Math.round(info.cpu * 100)} %`);
}

let meterOn = false, meterBuf = null, meterPeak = 0;
function meter() {
  const panel = $('sndpanel'), bar = $('snd-meter');
  if (!panel || panel.hidden || !bar) { meterOn = false; eng?.untap(); return; }
  let p = 0;
  if (eng && ctx.state === 'running') {
    try {
      const taps = eng.tap();
      meterBuf = meterBuf || new Float32Array(taps.l.fftSize);
      for (const a of [taps.l, taps.r]) { a.getFloatTimeDomainData(meterBuf); for (let i = 0; i < meterBuf.length; i += 4) { const v = Math.abs(meterBuf[i]); if (v > p) p = v; } }
    } catch { /* no meter in this browser */ }
  }
  meterPeak = Math.max(p, meterPeak * 0.9);
  const db = meterPeak > 0.0005 ? 20 * Math.log10(meterPeak) : -60;
  bar.value = clamp((db + 60) / 60, 0, 1);
  bar.title = meterPeak > 0.0005 ? db.toFixed(0) + ' dB' : 'still';
  requestAnimationFrame(meter);
}

function wire() {
  const btn = $('snd'), panel = $('sndpanel');
  if (!btn) return;
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = new URL('./sfx.css?v=28', import.meta.url).href;
  document.head.appendChild(css);
  btn.hidden = false;
  const tune = $('snd-tune'); if (tune) { tune.hidden = false; tune.addEventListener('click', () => turn('musicOn')); wheel(tune, () => level('musicOn'), v => loud('musicOn', v)); }
  wheel(btn, () => level('soundOn'), v => loud('soundOn', v));
  let touch = false, closeTimer = 0;
  const open = (on) => {
    if (!panel || panel.dataset?.inline) return;
    clearTimeout(closeTimer);
    if (panel.hidden !== on) return;
    panel.hidden = !on; btn.setAttribute('aria-expanded', String(on));
    if (on) {
      const r = btn.getBoundingClientRect();
      panel.style.left = Math.max(6, Math.min(innerWidth - 256, Math.round(r.left))) + 'px';
      panel.style.top = Math.round(r.bottom + 6) + 'px';
      render();
      if (!meterOn) { meterOn = true; requestAnimationFrame(meter); }
    }
  };
  const closeSoon = () => { clearTimeout(closeTimer); closeTimer = setTimeout(() => { if (!panel.matches(':hover') && !btn.matches(':hover') && !panel.contains(document.activeElement)) open(false); }, 500); };
  btn.addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch' || e.pointerType === 'pen'; });
  // a mouse: the panel opens under the pointer and a click mutes; a finger: the first tap opens, the next one mutes
  btn.addEventListener('click', () => { if (panel && panel.hidden && touch) return open(true); if (panel && panel.hidden) open(true); turn('soundOn'); });
  btn.addEventListener('mouseenter', () => { if (!touch) open(true); });
  btn.addEventListener('mouseleave', closeSoon);
  btn.addEventListener('focus', () => { if (!touch) open(true); });
  if (panel) {
    panel.addEventListener('mouseleave', closeSoon);
    panel.addEventListener('focusout', closeSoon);
    addEventListener('pointerdown', (e) => { if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) open(false); }, true);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });
    let preview = 0;
    for (const b of BUSES) {
      const el = $('snd-' + b);
      if (!el) continue;
      el.addEventListener('input', () => {
        set[b] = clamp(Number(el.value) / 100, 0, 1);
        work(() => { volumes(0.03); layers(); });
        const now = performance.now();
        if (audible() && eng && now - preview > 280 && (b === 'sound' || b === 'master')) { preview = now; work(() => eng.play('impact', { size: 0.3 })); }
        render();
      });
      el.addEventListener('change', save);
    }
    const sw = (id, fn) => { const el = $(id); if (el) el.addEventListener('change', () => { fn(el.checked); save(); work(() => { volumes(); layers(); }); render(); }); };
    sw('snd-on', (v) => mute(!v));
    sw('snd-music-on', (v) => { set.musicOn = v; });
    sw('snd-sound-on', (v) => { set.soundOn = v; });
    sw('snd-amb-on', (v) => { set.ambOn = v; });
  }
  render();
}

// === tick ===
let lastTick = performance.now(), timer = 0, wait = 0, seenAt = '';
/** how long until the next tick: often while something is going on, else now and then */
function pace() {
  const panel = $('sndpanel'), c = B()?.camera, at = c ? `${c.tx} ${c.tz} ${c.zoom}` : '', moved = at !== seenAt; seenAt = at;
  return audible() && eng && !eng.resting && (moved || !eng.quiet || music?.busy || amb?.live) || panel && !panel.dataset?.inline && !panel.hidden ? 250 : 1000;
}
function loop() { tick(); timer = setTimeout(loop, wait = pace()); }
/** something has begun: the next tick comes at the quick pace */
function soon() { if (wait > 250) { clearTimeout(timer); timer = setTimeout(loop, wait = 250); } }
function tick() {
  const now = performance.now(), dt = Math.min(2, (now - lastTick) / 1000);
  lastTick = now;
  work(() => {
    if (eng && ctx.state === 'running') {
      eng.sweep(); layers();
      const v = camera();
      mix = ambienceMix({ sea: v.sea, zoomOut: v.zoomOut, night: v.night });
      if (music) {
        const map = mapId();
        if (map && map !== music.map) { keepPlace(); music.setMap(map, placeOf(map)); }
        music.tick(); keepPlace();
        const m = music.now; info.piece = m.title; info.movement = m.movement; info.part = `${m.part}/${m.parts}`;
      }
      if (amb && amb.on) { amb.set(mix); amb.tick(dt, mix); }
      eng.rest(!(music && music.on) && !(amb && amb.on));
      info.voices = eng.active(); info.tension = music ? Math.round(music.tension * 100) / 100 : 0;
      const m = musicMix(info.tension);
      info.layer = m.tens > 0.6 ? 'tension' : m.tens > 0.08 ? 'rising' : 'calm';
      Object.assign(info, { started: eng.stats.started, dropped: eng.stats.dropped, stolen: eng.stats.stolen, errors: info.errors + eng.stats.errors, sea: Math.round(v.sea * 100) / 100,
        zoomOut: Math.round(v.zoomOut * 100) / 100, night: Math.round(v.night * 100) / 100 });
      eng.stats.errors = 0;
      if (eng.lastError) { info.why = eng.lastError; eng.lastError = ''; }
    } else info.voices = 0;
  });
  info.actions = seen;
  info.main = Math.round(mainWin / Math.max(dt, 0.05) * 100) / 100;       // ms of sound work per second on the main thread
  mainWin = 0;
  const b = B();
  if (b && b.sfx !== info) { try { b.sfx = info; } catch { /* a frozen object: bollwerkSfx remains */ } }
  render();
}

/** for the tests and the System page */
const api = {
  info, tick, status: () => ({ ...info, takes: eng ? { ...eng.takes } : null, volumes: { ...info.volumes }, mainMsTotal: Math.round(mainMs * 10) / 10, nodes: eng ? eng.stats.nodes : 0, gated: eng ? eng.stats.gated : 0,
    timers: dir ? dir.timers.size : 0, off: music ? music.off : null, musicOn: !!music && music.on, ambOn: !!amb && amb.on, button: uiState() }),
  mute, play: (name, o) => (audible() && eng ? eng.play(name, o) : 0),
  set(k, v) { if (BUSES.includes(k)) { set[k] = clamp(Number(v) || 0, 0, 1); save(); work(() => { volumes(); layers(); }); render(); } },
  /** a storm of events through the same handlers the game's events take (not dispatched: nobody else sees them) */
  selftest() {
    const b = B();
    if (!dir || !b || !b.state) return { ok: false, audible: audible() };
    const s = b.state, me = host.human(), t0 = performance.now(), before = { ...eng.stats };
    const pair = (own) => { for (const t of s.terr) if ((t.owner === me) === own) for (const o of t.adj || []) if (s.terr[o].owner !== t.owner) return [t.id, o]; return [0, 1]; };
    const [f, to] = pair(true), [f2, to2] = pair(false);
    const round = (p, from, tt, foe, last) => ({ t: 'attack', p, from, to: tt, a: [6, 4, 2], d: [5, 3], lossA: 1, lossD: 1, conquered: !!last, moved: last ? 3 : 0, foe });
    work(() => {
      dir.handle(Array.from({ length: 9 }, (_, i) => round(me, f, to, s.terr[to].owner, i === 8)));
      const ai = [];
      for (let k = 0; k < 7; k++) for (let i = 0; i < 4; i++) ai.push(round(s.terr[f2].owner, f2, (to2 + k) % s.terr.length, 99, i === 3));
      dir.handle([{ t: 'place', p: s.terr[f2].owner, terr: f2, n: 3 }, ...ai, { t: 'fortify', p: s.terr[f2].owner, from: f2, to: to2, n: 2 }, { t: 'turn', p: me }]);
      for (const k of ['shot', 'volley', 'cannon', 'tankshot', 'impact', 'explosion', 'march', 'flag', 'rout', 'parachute', 'place'])
        for (let i = 0; i < 6; i++) dir.fx({ t: k, x: s.terr[(i * 7) % s.terr.length].x, z: s.terr[(i * 7) % s.terr.length].z, size: i / 5 });
    });
    return { ok: true, ms: Math.round((performance.now() - t0) * 100) / 100, started: eng.stats.started - before.started, dropped: eng.stats.dropped - before.dropped,
      stolen: eng.stats.stolen - before.stolen, gated: eng.stats.gated - before.gated, timers: dir.timers.size, voices: eng.active() };
  },
};
try {
  window.bollwerkSfx = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  loop();
} catch (e) { note('no sound control', e); }
