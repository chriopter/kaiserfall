// The audition page: every sound on a button, the battle sequences, music and ambience by hand, meters; and the same
// sounds rendered without loudspeakers (OfflineAudioContext) for the numbers.
//
//   buttons ─▶ a live Engine (started by the first click) ─▶ meters (peak and RMS per side, the limiter's reduction, voices)
//   window.SFXTEST: list() the renders' names · render(name) -> {sr, ch: [base64 float32 left, right], ms, info}
//                   live() the live engine's checks (voice limit, ceiling, suspend and resume)
//
// === live === offline === page ===
import { Engine, CEILING } from './engine.js?v=28';
import { Director } from './director.js?v=28';
import { Music } from './music.js?v=28';
import { Beds as Ambience } from './beds.js?v=28';
import { RECIPES } from './synth.js?v=28';
import { spatial, ambienceMix, musicMix, clamp } from './core.js?v=28';
import { RECIPES as RECIPES_V1 } from './synth_v1.js?v=10';
import { SEQ, DEMOS, demo, playDemo, makeHost, buildRenders, setup as setupScene, VOL, SR } from './scenes.js?v=28';

const $ = (id) => document.getElementById(id);

// === live ===
let ctx = null, eng = null, dir = null, music = null, amb = null, hold = 0, narr = false;
const knobs = () => ({ pan: Number($('pan').value) / 100, zoom: Number($('zoom').value) / 100, off: $('off').checked, bump: (o) => music && music.bump(o) });
const host = makeHost(knobs);
function ambMix() { return ambienceMix({ sea: Number($('a-sea').value) / 100, zoomOut: Number($('a-zoom').value) / 100, night: Number($('a-night').value) / 100 }); }
function volumes() { if (eng) for (const k of Object.keys(VOL)) eng.volume(k, Number($('v-' + k).value) / 100); }
function boot() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    eng = new Engine(ctx, { seed: (Math.random() * 1e9) | 0 }); eng.prepare();
    dir = new Director(eng, host, { seed: (Math.random() * 1e9) | 0 });
    music = new Music(eng, { seed: (Math.random() * 1e9) | 0 }); amb = new Ambience(eng);
    volumes(); eng.tap();
    try { if (ctx.renderCapacity) { ctx.renderCapacity.addEventListener('update', (e) => { load = e.averageLoad; }); ctx.renderCapacity.start({ updateInterval: 1 }); } } catch { /* no figure */ }
    setInterval(() => {
      eng.sweep();
      if (music.on) { if (hold > 0) music.tension = Math.max(music.tension, hold); music.tick(); }
      if (amb.on) { const m = ambMix(); amb.set(m); amb.tick(0.25, m); }
      const m = musicMix(music.tension);
      $('mus-now').textContent = music.on ? `Spannung ${music.tension.toFixed(2)} · ${m.tens > 0.6 ? 'Spannungsschicht' : m.tens > 0.08 ? 'zieht an' : 'ruhige Schicht'} · Takt ${music.bar}` : 'Musik aus';
      $('state').textContent = `Ton: ${ctx.state} · ${ctx.sampleRate} Hz · gestartet ${eng.stats.started}, verdrängt ${eng.stats.stolen}, verworfen ${eng.stats.dropped}, gebremst ${eng.stats.gated}` + (load === null ? '' : ` · Audio-Last ${(load * 100).toFixed(0)} %`);
    }, 250);
    requestAnimationFrame(meters);
    return true;
  } catch (e) { $('state').textContent = 'Kein Ton: ' + (e && e.message || e); return false; }
}
let load = null;
const space = () => host.locateXZ();
const playOne = (name, o = {}, old = false) => {
  if (!boot()) return;
  eng.recipes = old ? RECIPES_V1 : RECIPES; eng.last = {};
  eng.play(name, { size: Number($('size').value) / 100, ...(RECIPES[name].bus ? {} : { space: space() }), ...o });
  eng.recipes = RECIPES;
};
function playSeq(name) { if (!boot()) return; const s = SEQ[name]; dir.fxAll = false; host.give(s.gained || 0); dir.handle(s.acts()); }
/** a one-click demo: the timeline the picture would send, through the director; old: with the first pass's recipes */
let oldTimer = 0;
function playDemoLive(name, old = false) {
  if (!boot()) return;
  dir.cancel(); eng.hush(); clearTimeout(oldTimer);
  eng.recipes = old ? RECIPES_V1 : RECIPES;
  const last = playDemo(dir, host, name, (sec, fn) => setTimeout(() => { try { fn(undefined); } catch { /* a sound less */ } }, sec * 1000));
  if (old) oldTimer = setTimeout(() => { eng.recipes = RECIPES; }, (last + 2.5) * 1000);
  if (music.on) music.bump({ mine: true, intensity: 1 });
}

const peak = { l: 0, r: 0 }, buf = new Float32Array(2048);
function meters() {
  const t = eng.taps;
  for (const side of ['l', 'r']) {
    t[side].getFloatTimeDomainData(buf);
    let p = 0, e = 0;
    for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); if (v > p) p = v; e += v * v; }
    const rms = Math.sqrt(e / buf.length), db = (v) => v > 1e-5 ? 20 * Math.log10(v) : -100, w = (v) => clamp((db(v) + 60) / 60, 0, 1) * 100 + '%';
    peak[side] = Math.max(p, peak[side] * 0.985);
    $('m-' + side).style.width = w(rms); $('p-' + side).style.left = w(peak[side]);
    $('o-' + side).textContent = `${db(peak[side]).toFixed(0)} dB Spitze`;
  }
  const red = t.comp.reduction; $('m-c').style.width = clamp(-red / 24, 0, 1) * 100 + '%'; $('o-c').textContent = red.toFixed(1) + ' dB';
  const v = eng.active(); $('m-v').style.width = v / 26 * 100 + '%'; $('o-v').textContent = v + ' / 26';
  requestAnimationFrame(meters);
}

// === offline ===
const KIT = { Engine, Director, Music, Ambience, RECIPES }, RENDERS = buildRenders(KIT);
const setup = (octx, name) => setupScene(octx, name, KIT, RENDERS);
async function render(name) {
  const probe = setup(new OfflineAudioContext(2, 128, SR), name);
  const dur = clamp(probe.end + 0.35, 0.3, 40);
  const octx = new OfflineAudioContext(2, Math.ceil(dur * SR), SR), { e } = setup(octx, name);
  const t = performance.now(), buf = await octx.startRendering(), ms = performance.now() - t;
  return { buf, ms, info: { ...e.stats, ended: Math.round(probe.end * 1000) / 1000, err: e.lastError || '' } };
}
function b64(f32) {
  const u = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
const wait = (ms) => new Promise(r => setTimeout(r, ms));

window.SFXTEST = {
  ready: true,
  list: () => Object.keys(RENDERS),
  async render(name) { const r = await render(name); return { sr: SR, ch: [b64(r.buf.getChannelData(0)), b64(r.buf.getChannelData(1))], ms: r.ms, info: r.info }; },
  /** the live engine: the voice limit under a burst, the ceiling under the worst load, suspend and resume */
  async live() {
    const out = { boot: boot() };
    if (!out.boot) return out;
    await wait(300);
    out.state = ctx.state; out.sampleRate = ctx.sampleRate; out.baseLatency = ctx.baseLatency;
    const s0 = { ...eng.stats }, t0 = performance.now();
    for (let i = 0; i < 80; i++) eng.play(['explosion', 'volley', 'cannon', 'shot', 'impact'][i % 5], { size: 1, space: spatial({ sx: (i % 10) / 10, sy: 0.5, w: 1, h: 1, zoomOut: 0.2 }) });
    out.burstMs = Math.round((performance.now() - t0) * 100) / 100;
    out.burst = { started: eng.stats.started - s0.started, stolen: eng.stats.stolen - s0.stolen, dropped: eng.stats.dropped - s0.dropped, gated: eng.stats.gated - s0.gated, voices: eng.active(), nodes: eng.stats.nodes - s0.nodes };
    let p = 0, n = 0;
    const b = new Float32Array(2048), until = performance.now() + 2500;
    music.start(); music.tension = 1; amb.start(); amb.set(ambMix());
    playDemo(dir, host, 'Blitz', (sec, fn) => setTimeout(() => fn(undefined), sec * 400));
    while (performance.now() < until) {
      for (const a of [eng.taps.l, eng.taps.r]) { a.getFloatTimeDomainData(b); for (let i = 0; i < b.length; i++) { const v = Math.abs(b[i]); if (v > p) p = v; } }
      n++; await wait(20);
    }
    out.livePeak = Math.round(p * 1000) / 1000; out.ceiling = CEILING * VOL.master; out.reads = n; out.reduction = Math.round(eng.comp.reduction * 10) / 10;
    out.voicesMid = eng.active(); out.load = load;
    await ctx.suspend(); out.suspended = ctx.state;
    const c0 = ctx.currentTime; await wait(300); out.clockStopped = ctx.currentTime === c0;
    await ctx.resume(); await wait(300); out.resumed = ctx.state; out.clockRuns = ctx.currentTime > c0;
    music.tick(); out.musicGoesOn = music.next > ctx.currentTime;
    await wait(1600); out.load2 = load;
    music.stop(); amb.stop(); eng.hush();
    out.errors = eng.stats.errors; out.err = eng.lastError || '';
    return out;
  },
};

// === page ===
function card(parent, label, about, fn) {
  const d = document.createElement('div'), b = document.createElement('button'), s = document.createElement('span');
  d.className = 'snd'; b.textContent = label; s.textContent = about; b.onclick = fn;
  d.append(b, s); parent.append(d);
}
for (const k of Object.keys(VOL)) $('v-' + k).value = String(Math.round(VOL[k] * 100));
for (const name of DEMOS) {
  const b = document.createElement('button');
  b.className = 'primary big'; b.textContent = name; b.title = demo(name).about; b.onclick = () => playDemoLive(name);
  $('demos').append(b);
  if (name !== 'Atomschlag') { const o = document.createElement('button'); o.className = 'big'; o.textContent = name + ' (alt)'; o.title = 'dieselbe Folge mit den Klängen des ersten Wurfs'; o.onclick = () => playDemoLive(name, true); $('demos').append(o); }
}
for (const [name, o] of [['shot', {}], ['volley', {}], ['cannon', {}], ['explosion', {}], ['dice', { result: 'win' }], ['click', {}], ['flag', {}], ['turn', {}], ['victory', {}]]) {
  const d = document.createElement('div'), a = document.createElement('button'), b = document.createElement('button'), s = document.createElement('span');
  d.className = 'cmp'; s.textContent = name; a.textContent = 'alt'; b.textContent = 'neu'; b.className = 'primary';
  a.onclick = () => playOne(name, o, true); b.onclick = () => playOne(name, o);
  d.append(s, a, b); $('g-cmp').append(d);
}
for (const [name, R] of Object.entries(RECIPES)) card($(R.bus === 'ui' ? 'g-ui' : R.bus === 'amb' ? 'g-amb' : 'g-sfx'), name, R.about, () => playOne(name));
card($('g-ui'), 'dice (gewonnen)', 'der Wurf mit gutem Ausgang', () => playOne('dice', { result: 'win' }));
card($('g-ui'), 'dice (verloren)', 'der Wurf mit schlechtem Ausgang, langes Rasseln (Blitz)', () => playOne('dice', { result: 'loss', rounds: 6 }));
for (const [name, s] of Object.entries(SEQ)) card($('g-seq'), name, s.about, () => playSeq(name));
card($('g-seq'), 'Bilder: bollwerk:fx', 'die Augenblicke der Grafik der Reihe nach: Salve, Geschütz, Einschlag, Explosion, Flucht, Marsch, Fahne', () => {
  if (!boot()) return;
  ['volley', 'cannon', 'impact', 'explosion', 'rout', 'march', 'flag'].forEach((t, i) => setTimeout(() => dir.fx({ t, x: 0, z: 0, size: Number($('size').value) / 100 }), i * 420));
});
$('go').onclick = () => { boot(); };
for (const k of Object.keys(VOL)) $('v-' + k).oninput = volumes;
$('amb-on').onclick = () => { if (!boot()) return; if (amb.on) amb.stop(); else { amb.start(); amb.set(ambMix(), ctx.currentTime, 0.1); } };
$('mus-on').onclick = () => { if (!boot()) return; if (music.on) music.stop(); else music.start(); };
$('mus-bump').onclick = () => { if (boot()) music.bump({ mine: true, intensity: 0.8 }); };
$('m-hold').oninput = () => { hold = Number($('m-hold').value) / 100; };
$('narr').onclick = () => { if (!boot()) return; narr = !narr; eng.duck('music', narr ? 0.25 : 1); eng.duck('amb', narr ? 0.35 : 1); eng.duck('sfx', narr ? 0.6 : 1); $('narr').classList.toggle('primary', narr); };
$('measure').onclick = async () => {
  const tb = $('mtable');
  tb.innerHTML = '<tr><th>Klang</th><th>Länge s</th><th>Spitze</th><th>RMS</th><th>Knoten</th><th>Rechenzeit ms</th></tr>';
  for (const name of Object.keys(RENDERS)) {
    $('mnote').textContent = name + ' …';
    try {
      const r = await render(name), a = r.buf.getChannelData(0), b = r.buf.getChannelData(1);
      let p = 0, e = 0;
      for (let i = 0; i < a.length; i++) { p = Math.max(p, Math.abs(a[i]), Math.abs(b[i])); e += a[i] * a[i] + b[i] * b[i]; }
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${name}</td><td>${r.buf.duration.toFixed(2)}</td><td>${p.toFixed(3)}</td><td>${Math.sqrt(e / a.length / 2).toFixed(4)}</td><td>${r.info.nodes}</td><td>${r.ms.toFixed(0)}</td>`;
      tb.append(tr);
    } catch (err) { const tr = document.createElement('tr'); tr.innerHTML = `<td>${name}</td><td colspan="5">Fehler: ${err && err.message || err}</td>`; tb.append(tr); }
  }
  $('mnote').textContent = 'fertig';
};
