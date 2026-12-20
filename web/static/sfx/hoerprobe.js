// The listening page (German, for the owner): every sound of the game on a button, grouped as the game uses them, and
// for the three most frequent ones (dice, volley, placing troops) three takes to choose from; the decisive moments (an attack
// up to the conquest) in the new way and the older one.
//
//   a button ─▶ the same Engine and Director as the game (started by the first click) ─▶ the sound
//   "nehmen" on a take ─▶ localStorage 'bollwerk.sfx.takes' {blow | dice | volley | place: 'A' | 'B' | 'C'} ─▶ the game's engine
//   plays that take from then on (sfx.js reads it at its start and on the storage event)
//
// === engine === page ===
import { Engine, DEFAULT_TAKES } from './engine.js?v=28';
import { Director } from './director.js?v=28';
import { Music } from './music.js?v=28';
import { WORKS } from './works.js?v=28';
import { Beds as Ambience } from './beds.js?v=28';
import { ambienceMix } from './core.js?v=28';
import { DEMOS, demo, playDemo, makeHost, VOL } from './scenes.js?v=28';

const $ = (id) => document.getElementById(id);
const KEY = 'bollwerk.sfx.takes';

// === engine ===
let ctx = null, eng = null, dir = null, music = null, amb = null;
const host = makeHost(() => ({ pan: 0.5, zoom: 0.3, off: false, bump: (o) => music && music.bump(o) }));
function stored() { try { const t = JSON.parse(localStorage.getItem(KEY) || '{}'); return t && typeof t === 'object' ? t : {}; } catch { return {}; } }
const chosen = () => ({ ...DEFAULT_TAKES, ...stored() });
function boot() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    eng = new Engine(ctx, { seed: (Math.random() * 1e9) | 0 }); eng.prepare();
    for (const k of Object.keys(VOL)) eng.volume(k, VOL[k]);
    dir = new Director(eng, host, { seed: (Math.random() * 1e9) | 0 });
    music = new Music(eng, { seed: (Math.random() * 1e9) | 0 }); amb = new Ambience(eng);
    eng.takes = chosen();
    setInterval(() => { eng.sweep(); music.tick(); if (amb.on) { const m = ambienceMix(ambNow); amb.set(m); amb.tick(0.25, m); } }, 250);
    $('state').textContent = 'Ton läuft.';
    window.HOERPROBE = { state: () => ({ ctx: ctx.state, started: eng.stats.started, errors: eng.stats.errors, err: eng.lastError || '', takes: eng.takes }) };
    return true;
  } catch (e) { $('state').textContent = 'Kein Ton verfügbar: ' + (e && e.message || e); return false; }
}
let ambNow = { sea: 0.8, zoomOut: 0.2, night: 0 };
const play = (name, o = {}) => { if (boot()) { eng.last = {}; eng.play(name, { size: 0.5, ...o }); } };
const act = (acts, gained = 0) => { if (!boot()) return; dir.fxAll = false; host.give(gained); dir.handle(acts); };

// === page ===
function button(parent, label, fn, cls = '') { const b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = fn; $(parent).append(b); return b; }
const wait = (sec, fn) => setTimeout(() => { try { fn(); } catch { /* a sound less */ } }, sec * 1000);
/** three clicks on one land: hit, setback, conquest; in the chosen way */
function assault(take, old = false) {
  if (!boot()) return;
  dir.cancel(); eng.hush(); eng.last = {}; dir.blow = { t: -99, at: '', step: 0 }; dir.wonAt = -99; eng.takes = { ...chosen(), blow: take };
  const was = host.ancient; host.ancient = () => old;
  [[0, { lossA: 0, lossD: 2 }], [0.8, { lossA: 2, lossD: 0 }], [1.6, { lossA: 0, lossD: 1, conquered: true }]].forEach(([at, b]) => wait(at, () => {
    if (take === 'A') { dir.strike({ x: 1, z: 0, force: 6 }); dir.outcome(b); } else { play(old ? 'impact' : 'explosion', { size: 0.5 }); wait(0.1, () => play('die')); if (b.conquered) wait(1.2, () => play('flag', { size: 0.8 })); }
  }));
  wait(3.2, () => { host.ancient = was; eng.takes = chosen(); });
}
const TAKES = {
  blow: { play: (take) => assault(take), list: [['A', 'Kanonenschlag', 'Ein echter Kanonenschuss mit dem Klick, vor dem Pulver der Rammbock am Tor; Verluste dumpf und fern; die Eroberung sofort, mit hellen Trompeten.'],
    ['B', 'Wie bisher', 'Explosion und Würfel, gewonnen und verloren gleich; die Hörner erst, wenn im Bild die Fahne steigt.']] },
  dice: { play: (take) => play('dice', { result: 'win', take }), list: [['A', 'Knochen auf Holz', 'Kurzes Schütteln, zwei Würfel fallen und hüpfen aus, bei Gewinn ein leiser Münzklang.'],
    ['B', 'Lederbecher auf Filz', 'Dasselbe dumpfer und tiefer, ohne Münzklang.'], ['C', 'Nur der Wurf', 'Kein Schütteln: nur die zwei fallenden Würfel.']] },
  volley: { play: (take) => play('volley', { take }), list: [['A', 'Im Gelände', 'Die Salve mit einem späten, dumpfen Nachschlag aus der Ferne.'],
    ['B', 'Trocken', 'Das erste Glied fast zugleich, dann Mann für Mann, ohne Nachschlag.'], ['C', 'Schwer', 'Weniger, dafür tiefere und größere Rohre.']] },
  place: { play: (take) => play('place', { take, size: 0.6 }), list: [['A', 'Stiefel', 'Zwei, drei Stiefeltritte, eine Schnalle, eine kleine Trommel.'],
    ['B', 'Trommel', 'Nur die Trommel: zwei, drei kurze Schläge.'], ['C', 'Kiste', 'Eine schwere Kiste wird abgesetzt, Stoff rutscht nach.']] },
};
function drawTakes() {
  const now = chosen();
  for (const [name, T] of Object.entries(TAKES)) {
    const box = $('t-' + name);
    box.textContent = '';
    for (const [take, title, about] of T.list) {
      const d = document.createElement('div'), is = now[name] === take, std = DEFAULT_TAKES[name] === take;
      d.className = 'take' + (is ? ' chosen' : '');
      d.innerHTML = `<b>Variante ${take}: ${title}${std ? ' (Standard)' : ''}</b><span>${about}</span>`;
      const b = document.createElement('button'), l = document.createElement('label'), r = document.createElement('input');
      b.textContent = 'anhören'; b.className = 'primary'; b.onclick = () => T.play(take);
      r.type = 'radio'; r.name = 'take-' + name; r.checked = is;
      r.onchange = () => { const t = stored(); t[name] = take; try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* not remembered then */ } if (eng) eng.takes = chosen(); drawTakes(); };
      l.append(r, ' nehmen'); d.append(b, l); box.append(d);
    }
  }
}
drawTakes();
const round = (o = {}) => ({ t: 'attack', p: 0, foe: 1, from: 0, to: 1, a: [6, 4, 2], d: [5, 3], lossA: 0, lossD: 2, conquered: false, moved: 0, ...o });
for (const name of DEMOS) button('demos', name === 'Gefecht' ? 'Ein Gefecht' : name === 'Blitz' ? 'Ein Blitz' : 'Atomschlag', () => { if (!boot()) return; dir.cancel(); eng.hush(); playDemo(dir, host, name, (sec, fn) => setTimeout(() => { try { fn(undefined); } catch { /* a sound less */ } }, sec * 1000)); }, 'primary').title = demo(name).about;
button('g-blow', 'dasselbe vor dem Pulver', () => assault('A', true));
for (const [label, name, o] of [['Schlag, kleine Armee', 'strike', { size: 0.2 }], ['Schlag, große Armee', 'strike', { size: 1 }], ['der sechste auf dasselbe Land, zwei Geschütze', 'strike', { step: 5 }], ['getroffen', 'hit'], ['eigene Verluste', 'setback'], ['Eroberung', 'taken'], ['Eroberung, schnelle Folge', 'taken', { brief: true }], ['Eroberung, alte Kriege', 'taken', { old: true }],
  ['ganzer Kontinent', 'realm'], ['Partie gewonnen', 'triumph'], ['Partie gewonnen, alte Kriege', 'triumph', { old: true }]]) button('g-blow', label, () => play(name, o));
button('g-dice', 'Wurf gewonnen', () => play('dice', { result: 'win' }));
button('g-dice', 'Wurf verloren', () => play('dice', { result: 'loss' }));
button('g-dice', 'Wurf unentschieden', () => play('dice', { result: 'mixed' }));
button('g-dice', 'ein einzelner Würfel', () => play('die'));
button('g-dice', 'Würfelfolge eines Blitzes', () => act(Array.from({ length: 8 }, (_, i) => round({ lossA: 1, lossD: 1, conquered: i === 7 }))));
for (const [label, name, o] of [['einzelner Schuss', 'shot'], ['Geschütz', 'cannon'], ['Panzer', 'tankshot'], ['Granate im Flug', 'shell'], ['Einschlag', 'impact'], ['Explosion klein', 'explosion', { size: 0.1 }],
  ['Explosion', 'explosion'], ['Explosion groß', 'explosion', { size: 1 }], ['Gefecht in der Ferne', 'distant']]) button('g-attack', label, () => play(name, o));
for (const [label, name] of [['Pfeile', 'arrows'], ['Speere', 'javelin'], ['Handgemenge', 'melee'], ['Katapult', 'catapult'], ['Stein schlägt ein', 'stone'], ['Reiter', 'hooves'], ['Elefant', 'elephant'], ['Rammstoß', 'ram'],
  ['Mörser', 'mortar'], ['Breitseite', 'broadside'], ['Schiffsgeschütze', 'naval'], ['Torpedo', 'torpedo'], ['Feuerstoß aus der Luft', 'strafe'], ['Ruder', 'oars'], ['Landungsboot', 'engine'], ['Landung', 'landing'], ['Einschiffen', 'embark'], ['Schlag ins Wasser', 'splash'], ['ein Schiff sinkt', 'sink'], ['U-Boot taucht auf', 'surface'], ['Jäger', 'propeller']]) button('g-old', label, () => play(name));
button('g-attack', 'Getümmel im Hintergrund', () => play('rumble', { dur: 3.2 }));
button('g-old', 'Getümmel mit Klingen', () => play('rumble', { dur: 3.2, old: true }));
for (const [label, name] of [['Flucht', 'rout'], ['Einmarsch', 'march'], ['Fahne', 'flag'], ['Kontinent genommen (bisher)', 'continent'], ['ein Reich fällt', 'collapse']]) button('g-conquest', label, () => play(name));
button('g-place', 'wenige Truppen', () => play('place', { size: 0.2 }));
button('g-place', 'viele Truppen', () => play('place', { size: 0.9 }));
button('g-place', 'Fallschirm', () => play('parachute'));
button('g-cards', 'Karte erhalten', () => play('card'));
button('g-cards', 'Karten getauscht', () => play('trade'));
for (const [label, name] of [['du bist am Zug', 'turn'], ['nächste Phase', 'phase'], ['neues Spiel', 'newgame'], ['Sieg (bisher)', 'victory'], ['Niederlage', 'defeat']]) button('g-turn', label, () => play(name));
button('g-ui', 'Knopf', () => play('click'));
for (const [label, name] of [['Bomber', 'bomber'], ['Bomben fallen', 'bombs'], ['Start der Rakete', 'nuke_launch'], ['der Blitz', 'nuke_flash'], ['der Schlag', 'nuke_blast']]) button('g-big', label, () => play(name));
button('g-amb', 'Umgebung an / aus', () => { if (!boot()) return; if (amb.on) amb.stop(); else { amb.start(); amb.set(ambienceMix(ambNow), ctx.currentTime, 0.1); } });
button('g-amb', 'über der See', () => { ambNow = { sea: 1, zoomOut: 0.1, night: 0 }; });
button('g-amb', 'weit herausgezoomt (Wind)', () => { ambNow = { sea: 0.2, zoomOut: 1, night: 0 }; });
button('g-amb', 'Nacht über Land', () => { ambNow = { sea: 0, zoomOut: 0.1, night: 1 }; });
button('g-amb', 'Möwe', () => play('gull'));
button('g-amb', 'ferner Donner', () => play('thunder'));
// every map's piece, and the parts of the one that plays
for (const [id, label] of [['welt', 'Schlacht um die Kontinente und Der Erste Weltkrieg'], ['mittelmeer', 'Hannibals Krieg'], ['mesopotamien', 'Untergang Assyriens'], ['nordamerika', 'Krieg um den Kontinent'], ['menu', 'Titelmenü']])
  button('g-music', label, () => { if (!boot()) return; if (music.on && music.map === id) { music.stop(); drawParts(); return; } music.setMap(id); music.bar = 0; music.start(); drawParts(); }, 'primary').title = WORKS[id].title;
function drawParts() {
  $('g-parts').textContent = '';
  if (!music.on) return;
  for (const M of music.score.movements) button('g-parts', `${M.name} (${Math.floor(M.start / 60)}:${String(Math.round(M.start % 60)).padStart(2, '0')})`, () => { music.stop(); music.bar = music.score.sections[M.first].from; music.start(); });
}
button('g-amb', 'Musik: Gefecht (Spannung steigt)', () => { if (boot()) music.bump({ attacked: true, intensity: 1 }); });
