// The sound engine: one graph on an AudioContext (or an OfflineAudioContext, or offline.mjs in Node: the tests and
// the renders run the same code).
//
//   a sound (synth.js recipe) ─▶ head ─▶ strip [level ─ lowpass (distance) ─ delay (distance) ─ pan] ─┬─▶ bus 'sfx'
//                                        (pooled: 18 sfx, 6 ui, 3 amb)                                └─▶ land ─▶ 'sfx'
//   ui sounds ─▶ strip ─┬─▶ bus 'ui'            ambience (ambience.js) ─▶ bus 'amb'      music (music.js) ─▶ bus 'music'
//                       └─▶ room ─▶ 'ui'
//   every bus: duck ─ dip ─ volume;  sfx, ui ─▶ sum ─▶ highpass 28 Hz ─▶ limiter ─▶ trim ─┬─▶ soft clip (ceiling 0.9) ─▶ master volume ─▶ out
//                                    amb, music (far below the threshold) ────────────────┘
//
//   What does not sound costs nothing: a strip, the land, the room and the limiter are connected while something rings in
//   them (open()) and let go when it is over (sweep()). rest(): nothing at all has sounded for a while: the context sleeps;
//   the next sound wakes it.
//
//   The limiter is the compressor set hard (threshold -8 dB, ratio 20): below the threshold the chain is level-true
//   (its built-in make-up gain is taken back by the trim), above it peaks are held; the clip is the last guard.
//   land: the open country of the battles (bake.js): late answers of a wood, a slope, a ridge; room: 0.7 s, darkening.
//   duck: the narrator and the stings lower a bus; dip: a fight on the screen does.
//
//   prepare(): the shots, blasts, boots, the orchestra for the stings and the land are computed once, in a worker
//   (bank.js); until then those sounds are silent. With sync: true (Node) it is done in the constructor.
//
//   play(name, {gain, size, space}, when): rate gate ─ pickVoice (a free strip, or the least important one is cut,
//   or the new sound is dropped) ─ the recipe builds its nodes ─ sweep() disconnects what has ended.
//   freeze(): what has sounded once is rendered beside the page, three versions of it, dry and the land's (or the room's) answer to it:
//   from then on a volley is two sources instead of forty nodes and a convolver.
//   Pooled and shared: the strips, the noise buffers, the impulse responses, the shaper curves, the wave tables
//   (horn, strings). A sound allocates only its own sources, gains and filters.
//
// === shared data === engine === kit ===
import { env, envEnd, pickVoice, rateGate, rng, clamp } from './core.js?v=28';
import { RECIPES } from './synth.js?v=28';
import { KIT } from './cut.js?v=28';
import { load, loadNow, echo } from './bank.js?v=28';
import { shots } from './shots.js?v=28';

// === shared data ===
/** noise, mono, seeded: white (RMS 0.35), pink (-3 dB/octave, RMS 0.21), brown (-6 dB/octave, RMS 0.2), peaks below 0.9 */
function noiseData(kind, n, r) {
  const d = new Float32Array(n);
  if (kind === 'white') { for (let i = 0; i < n; i++) d[i] = (r() * 2 - 1) * 0.6; return d; }
  if (kind === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856; b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.12; b6 = w * 0.115926;
    }
    return d;
  }
  let v = 0;
  for (let i = 0; i < n; i++) { v = (v + 0.02 * (r() * 2 - 1)) / 1.02; d[i] = v * 3.5; }
  return d;
}

/** a space's impulse response, computed: a direct-free start, a handful of early reflections (left and right apart),
 *  then a dense tail that darkens while it decays */
export function impulse(ctx, r, seconds, early, dark) {
  return impulseBuffer(ctx, impulseData(ctx.sampleRate, r, seconds, early, dark));
}
function impulseBuffer(ctx, data) {
  const buf = ctx.createBuffer(2, data[0].length, ctx.sampleRate);
  data.forEach((d, c) => buf.getChannelData(c).set(d));
  return buf;
}
function impulseData(sr, r, seconds = 1.9, early = 1, dark = 0.35) {
  const n = Math.floor(sr * seconds);
  return [0, 1].map(c => {
    const d = new Float32Array(n);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, a = Math.exp(-6.9 * t / seconds) * Math.min(1, t / 0.03), k = 0.1 + 0.62 * Math.exp(-t / dark);
      lp += k * ((r() * 2 - 1) - lp);
      d[i] = lp * a;
    }
    let ms = 7 + 5 * r() + c * 3;
    for (let j = 0; j < 9; j++) { d[Math.floor(sr * ms / 1000)] += early * (j % 2 ? -1 : 1) * 0.75 * Math.exp(-ms / 45); ms += 6 + 14 * r(); }
    return d;
  });
}

const NOISES = [['white', 2], ['pink', 4], ['brown', 3]], RATE = 48000, ROOM = [0.7, 1.2, 0.2];
/** the raw material that needs no AudioContext, one piece a step (sfx.js takes them while the page idles): so the first click does not wait for it */
export function* brew(seed) {
  const made = { noise: {}, room: null }, nr = rng(seed * 31 + 1);
  for (const [kind, sec] of NOISES) { made.noise[kind] = noiseData(kind, RATE * sec, nr); yield made; }
  made.room = impulseData(RATE, rng(seed * 19 + 5), ...ROOM); yield made;
}

/** a wave table from the strengths of its harmonics */
function wave(ctx, amps) {
  const re = new Float32Array(amps.length + 1), im = new Float32Array(amps.length + 1);
  amps.forEach((a, i) => { im[i + 1] = a; });
  return ctx.createPeriodicWave(re, im);
}
// a horn: strong low harmonics, a hump around the fourth to sixth (the bell), little above the twelfth
const HORN = [1, 0.81, 0.56, 0.36, 0.47, 0.26, 0.17, 0.11, 0.075, 0.05, 0.035, 0.025, 0.017, 0.012, 0.008, 0.005];
// A hollow wooden pipe and the body resonances of the bowed strings.
const PIPE = [1, 0.18, 0.31, 0.045, 0.09, 0.027, 0.036, 0.013];
const STRINGS = Array.from({ length: 24 }, (_, i) => [1, 0.82, 1.28, 0.87, 0.63, 1.13, 1.25, 0.95][i % 8] / Math.pow(i + 1, 1.08));

function curve(fn, n = 2049) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = fn(i / (n - 1) * 2 - 1);
  return c;
}
// the ceiling: straight to 0.6, then bending to 0.9 at full scale (the shaper clamps what is louder)
const CLIP = (x) => { const a = Math.abs(x); return a < 0.6 ? x : Math.sign(x) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); };
const DRIVE = (x) => Math.tanh(2.6 * x) / Math.tanh(2.6);
export const CEILING = 0.9;

// === engine ===
/** the owner's choice (2026-10-02, D-9 to D-11): dice of bone on wood, the dry volley, boots for placing troops */
export const DEFAULT_TAKES = { dice: 'A', volley: 'B', place: 'A', blow: 'A' };      // blow: A the decisive moments of December 2026, B as before (director.js)
const NEUTRAL = { pan: 0, gain: 1, cutoff: 18000, send: 0.25, delay: 0 };
const ECHOES = 6, SHELF = 60;                     // answers of the land at once; how many sounds are kept ready
const POOLS = { sfx: 18, ui: 6, amb: 3 };

/** all but in the middle (looked at here and there): it is a mono sound, and panned as such */
function middle(b) { const l = b.getChannelData(0), r = b.getChannelData(1); let all = 0, side = 0; for (let i = 0; i < l.length; i += 61) { all += l[i] * l[i] + r[i] * r[i]; side += (l[i] - r[i]) ** 2; } return side < all * 0.005; }

export class Engine {
  constructor(ctx, { seed = 7, sync = false, raw = null } = {}) {
    this.ctx = ctx;
    this.takes = { ...DEFAULT_TAKES };    // which take of a sound plays; a player's choice on the listening page replaces it
    this.recipes = RECIPES;               // the audition page swaps in the first pass (synth_v1.js) for its comparison
    this.r = rng(seed);
    this.stats = { started: 0, dropped: 0, stolen: 0, gated: 0, nodes: 0, errors: 0 };
    this.last = {};
    this.dying = [];
    this.bank = {}; this.lastTake = {}; this.frozen = {}; this.Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    this.tonal = { shift: 0, minor: true };      // the key the stings are played in (the music sets it): semitones from D, and its third
    const sr = ctx.sampleRate, nr = rng(seed * 31 + 1);
    this.noise = {};
    for (const [kind, sec] of NOISES) {
      const d = raw?.noise[kind] || noiseData(kind, Math.floor(sr * sec), nr), b = ctx.createBuffer(1, d.length, sr);      // noise is noise at every rate
      b.getChannelData(0).set(d);
      this.noise[kind] = b;
    }
    this.driveCurve = curve(DRIVE);
    this.waves = ctx.createPeriodicWave ? { horn: wave(ctx, HORN), strings: wave(ctx, STRINGS), pipe: wave(ctx, PIPE) } : {};
    // the master chain
    const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.sum = g(1);
    this.rumbleCut = ctx.createBiquadFilter(); this.rumbleCut.type = 'highpass'; this.rumbleCut.frequency.value = 28; this.rumbleCut.Q.value = 0;
    this.comp = ctx.createDynamicsCompressor();
    const cp = this.comp;
    cp.threshold.value = -8; cp.knee.value = 0; cp.ratio.value = 20; cp.attack.value = 0.002; cp.release.value = 0.16;
    this.trim = g(Math.pow(10, -7.6 * 0.6 / 20));   // the compressor's built-in make-up gain ((1 / its gain at full scale) ^ 0.6) taken back
    this.clip = ctx.createWaveShaper(); this.clip.curve = curve(CLIP);
    this.master = g(1);
    this.sum.connect(this.rumbleCut); this.rumbleCut.connect(this.comp); this.comp.connect(this.trim); this.clip.connect(this.master); this.master.connect(ctx.destination);
    // what is connected only while it sounds: its last edge, and until when
    this.gates = {}; this.resting = false; this.quietAt = 0; this.onwake = null;
    const gate = (name, from, to) => { this.gates[name] = { from, to, until: -1 }; };
    gate('fx', this.trim, this.clip);
    // the buses
    this.bus = {};
    for (const name of ['sfx', 'ui', 'amb', 'music']) {
      const b = { in: g(1), duck: g(1), dip: g(1), vol: g(1) };
      b.in.connect(b.duck); b.duck.connect(b.dip); b.dip.connect(b.vol); b.vol.connect(name === 'sfx' || name === 'ui' ? this.sum : this.clip);
      this.bus[name] = b;
    }
    // the land and the room
    this.reverb = ctx.createConvolver();
    this.reverbIn = g(1); this.reverbOut = g(1.5);
    this.reverbIn.connect(this.reverb); gate('land', this.reverbOut, this.bus.sfx.in); gate('landHall', this.reverb, this.reverbOut);
    this.echoes = [];
    this.room = ctx.createConvolver(); this.room.buffer = impulseBuffer(ctx, raw?.room && sr === RATE ? raw.room : impulseData(sr, rng(seed * 19 + 5), ...ROOM));
    this.roomIn = g(1); this.roomOut = g(1.3);
    this.roomIn.connect(this.room); gate('roomHall', this.room, this.roomOut); gate('room', this.roomOut, this.bus.ui.in);
    // the strips
    this.pools = {};
    for (const [name, n] of Object.entries(POOLS)) {
      this.pools[name] = Array.from({ length: n }, () => {
        const s = { in: g(1), lp: ctx.createBiquadFilter(), pan: ctx.createStereoPanner ? ctx.createStereoPanner() : g(1), send: g(0),
          head: null, start: 0, end: -1, prio: 0, level: 0, name: '', wired: 0 };
        s.lp.type = 'lowpass'; s.lp.frequency.value = 18000; s.lp.Q.value = 0.5;
        s.in.connect(s.lp); s.lp.connect(s.pan); s.pan.connect(s.send);
        s.wire = () => { s.pan.connect(this.bus[name].in); if (name === 'sfx' && s.live) s.send.connect(this.reverbIn); if (name === 'ui' && s.live) s.send.connect(this.roomIn); };
        s.unwire = () => { s.pan.disconnect(this.bus[name].in); if (name !== 'amb') s.send.disconnect(); };
        return s;
      });
    }
    if (sync) this.take(loadNow(ctx, this.names()));
  }

  /** what the engine itself plays back */
  names() { return KIT.flat(); }
  take(bank) { Object.assign(this.bank, bank); if (bank.land) this.reverb.buffer = bank.land[0].buf; }
  /** compute the samples beside the page (once); -> a promise */
  prepare() {
    if (this.preparing) return this.preparing;
    const real = shots(this.ctx), guns = () => real.then(b => { this.take(b); for (const k of Object.keys(this.frozen)) if (/^(taken|realm|triumph)/.test(k)) delete this.frozen[k]; });      // the recordings, over what was computed in their place
    return (this.preparing = KIT.reduce((p, part, i) => p.then(() => load(this.ctx, part)).then(b => { this.take(b); if (!i) guns(); }), Promise.resolve()).then(() => real).catch(e => { this.lastError = String(e && e.message || e); }));
  }

  get now() { return this.ctx.currentTime; }

  /** something rings in there until then: 'fx' (all that is limited), 'land', 'room' */
  open(name, until) {
    const g = this.gates[name];
    if (g.until < 0) g.from.connect(g.to);
    g.until = Math.max(g.until, until);
    this.wake();
  }
  /** a strip sounds until then, with its echo behind it */
  wire(s, pool, until, live = true) {
    if (s.wired && live && !s.live) { s.unwire(); s.wired = 0; }
    if (!s.wired) { s.live = live; s.wire(); }
    s.wired = Math.max(s.wired, until);
    if (pool === 'amb') return this.wake();
    const ui = pool === 'ui', echo = live ? (ui ? this.room : this.reverb).buffer?.duration || 0 : 0;
    if (live) { this.open(ui ? 'roomHall' : 'landHall', s.wired + echo); this.open(ui ? 'room' : 'land', s.wired + echo); }
    this.open('fx', s.wired + echo + 0.5);
  }
  /** nothing one-shot is sounding or about to */
  get quiet() { return !this.dying.length && Object.values(this.gates).every(g => g.until < 0) && this.pools.amb.every(s => !s.wired); }
  /** asked now and then. still: no music, no ambience either. After three seconds of that the context sleeps */
  rest(still) {
    if (this.resting || this.ctx.state !== 'running') return;
    if (!still || !this.quiet) { this.quietAt = 0; return; }
    const now = this.ctx.currentTime; this.quietAt ||= now;
    if (now - this.quietAt > 3) { this.resting = true; this.ctx.suspend().catch(() => {}); }
  }
  wake() { this.quietAt = 0; if (this.resting) this.ctx.resume().then(() => { this.resting = false; }, () => {});      // until then what is played waits: its clock stands still
    this.onwake?.(); }

  /** start a sound. o: {gain, size 0..1, space: spatial(), …the recipe's own}; when: audio time (default: now).
   *  -> the time it ends, or 0 when it was not started (unknown, gated, dropped) */
  play(name, o = {}, when) {
    const R = this.recipes[name] || RECIPES[name];
    if (!R || (R.of && !this.bank[R.of])) return 0;               // not known, or not computed yet
    if (o.take === undefined && this.takes[name]) o = { ...o, take: this.takes[name] };
    const now = this.ctx.currentTime, sp = o.space || NEUTRAL, t = Math.max(when === undefined ? now : when, now) + 0.004 + clamp(sp.delay || 0, 0, 0.45);      // from afar it comes later
    const level = (o.gain === undefined ? 1 : o.gain) * sp.gain;
    if (!(level > 0.015)) return 0;
    if (!rateGate(this.last, name, t, R.gap || 0)) { this.stats.gated++; return 0; }
    const pool = this.pools[R.bus || 'sfx'], pick = pickVoice(pool, t, R.prio === undefined ? 5 : R.prio, level);
    if (!pick) { this.stats.dropped++; return 0; }
    const s = pool[pick.i];
    if (pick.steal) this.stats.stolen++;
    this.release(s, t);
    const head = this.ctx.createGain();
    try {
      s.in.gain.setValueAtTime(level * (R.gain === undefined ? 1 : R.gain), t);
      s.lp.frequency.setValueAtTime(clamp(sp.cutoff, 200, 20000), t);
      if (s.pan.pan) s.pan.pan.setValueAtTime(clamp(sp.pan, -1, 1), t);
      head.connect(s.in);
      const { gain: _, space: __, size = 0.5, dur, ...how } = o, bus = R.bus || 'sfx', T = this.tonal, send = clamp((R.send === undefined ? 1 : R.send) * sp.send, 0, 1);
      const same = { ...how, size: Math.round(size * 4) / 4, ...(dur ? { dur: Math.max(1, Math.round(dur)) } : {}) }, key = bus !== 'amb' && !R.dry && this.Offline && name + JSON.stringify(same) + (bus === 'ui' || name === 'flag' ? T.shift + '' + T.minor : '');
      const shelf = this.frozen[key], ready = !!shelf?.length, end = ready ? this.thaw(shelf, head, t, bus, send * level * (R.gain === undefined ? 1 : R.gain), sp) : R.fn(new Kit(this, head), t, o) || t;
      s.send.gain.setValueAtTime(ready || R.dry ? 0 : send, t);
      if (key && !shelf) this.freeze(key, R, same, end - t, bus === 'ui' ? this.room : this.reverb);
      s.head = head; s.start = t; s.end = end + 0.03; s.prio = R.prio === undefined ? 5 : R.prio; s.level = level; s.name = name;
      this.wire(s, bus, s.end, !ready && !R.dry);
      this.stats.started++;
      return s.end;
    } catch (e) {
      this.stats.errors++; this.lastError = String(e && e.message || e);
      try { head.disconnect(); } catch { /* never connected */ }
      return 0;
    }
  }

  /** three versions of a sound, rendered by the browser beside the page, and what the space answers to it (the worker). One rendering
   *  at a time, every sound once; until the first is there it is put together each time. The page only passes samples on */
  freeze(key, R, o, sec, space) {
    if (!space.buffer || sec > 9 || Object.keys(this.frozen).length >= SHELF) return;
    const shelf = this.frozen[key] = [], sr = this.ctx.sampleRate, render = (seconds, build) => { const ctx = new this.Offline(2, Math.ceil(seconds * sr), sr); build(ctx); return ctx.startRendering(); };
    this.queue = (this.queue || Promise.resolve()).then(async () => {
      for (let i = 0; i < (sec > 5 ? 1 : 3); i++) {
        let dry = await render(sec, (ctx) => R.fn(new Kit(Object.assign(Object.create(this), { ctx, stats: { nodes: 0 } }), ctx.destination), 0, o));
        if (middle(dry)) { const one = this.ctx.createBuffer(1, dry.length, sr); one.getChannelData(0).set(dry.getChannelData(0)); dry = one; }
        const wet = shelf[0]?.wet || await echo(this.ctx, dry, space === this.room ? 'room' : 'land', space.buffer, space === this.room ? 1 : 4);      // not a convolver: setting one up holds the page for a tenth of a second
        shelf.push({ dry, wet });
      }
    }).catch(e => { this.lastError = String(e && e.message || e); });
  }
  /** a ready version, another one than last time, and the land's answer to it: few at once, the loud ones */
  thaw(shelf, head, t, bus, gain, sp) {
    const i = shelf.last = ((shelf.last ?? -1) + 1 + Math.floor(this.r() * (shelf.length - 1))) % shelf.length, { dry, wet } = shelf[i], rate = bus === 'ui' ? 1 : 0.96 + 0.08 * this.r(), now = this.ctx.currentTime;
    const play = (buf, g, to) => { const s = this.ctx.createBufferSource(); this.stats.nodes += 2; s.buffer = buf; s.playbackRate.value = rate; if (to) { const v = this.ctx.createGain(); v.gain.value = g; s.connect(v); v.connect(to); } else s.connect(head); s.start(t); return t + buf.duration / rate; };
    if (dry.numberOfChannels === 1) gain *= Math.SQRT1_2;                       // what a panner takes from a mono sound before it goes out into the land
    this.echoes = this.echoes.filter(e => e.end > now);
    if (gain > 0.015 && (this.echoes.length < ECHOES || gain > 2 * Math.min(...this.echoes.map(e => e.gain)))) {
      let to = bus === 'ui' ? this.roomOut : this.reverbOut;
      const out = to;
      if (sp.cutoff < 5000) { to = this.ctx.createBiquadFilter(); to.type = 'lowpass'; to.frequency.value = sp.cutoff; to.Q.value = 0; to.connect(out); }
      const end = play(wet, gain, to);
      this.echoes.push({ gain, end }); this.open(bus === 'ui' ? 'room' : 'land', end); this.open('fx', end + 0.5);
    }
    return play(dry);
  }

  /** cut what a strip plays, at t (a 15 ms fade) */
  release(s, t) {
    if (!s.head) return;
    if (s.end > t) {
      try { s.head.gain.cancelScheduledValues(t); s.head.gain.setTargetAtTime(0, t, 0.004); } catch { /* the node is gone */ }
      this.dying.push({ head: s.head, at: t + 0.06 });
    } else this.dying.push({ head: s.head, at: s.end });        // it has ended by t, but t may lie ahead (sweep() takes it)
    s.head = null; s.end = -1;
  }

  /** disconnect what has ended (a live context calls it a few times a second) */
  sweep() {
    const now = this.ctx.currentTime;
    for (const pool of Object.values(this.pools)) for (const s of pool) if (s.head && s.end < now) { try { s.head.disconnect(); } catch { /* gone */ } s.head = null; }
    for (const pool of Object.values(this.pools)) for (const s of pool) if (s.wired && s.wired < now && !s.head) { s.unwire(); s.wired = 0; }
    for (const g of Object.values(this.gates)) if (g.until >= 0 && g.until < now) { g.from.disconnect(g.to); g.until = -1; }
    if (this.dying.length) this.dying = this.dying.filter(d => { if (d.at >= now) return true; try { d.head.disconnect(); } catch { /* gone */ } return false; });
  }

  /** let the sounds of these names die away within `sec` (a fight was skipped) */
  fade(names, sec = 0.3) {
    const now = this.ctx.currentTime;
    for (const s of this.pools.sfx) if (s.head && s.end > now && names.has(s.name)) {
      try { s.head.gain.cancelScheduledValues(now); s.head.gain.setTargetAtTime(0, now, sec / 3.5); } catch { /* the node is gone */ }
      this.dying.push({ head: s.head, at: now + sec * 1.6 }); s.head = null; s.end = now + sec;
    }
  }

  /** the land stops answering for a moment (what was still rolling is let go), then it is open again */
  still(sec = 0.9) { const g = this.reverbOut.gain, now = this.ctx.currentTime; g.cancelScheduledValues(now); g.setTargetAtTime(0.2, now, 0.09); g.setTargetAtTime(1.5, now + sec, 0.25); }

  /** how many strips sound now */
  active() {
    const now = this.ctx.currentTime;
    let n = 0;
    for (const pool of Object.values(this.pools)) for (const s of pool) if (s.end > now && s.start <= now) n++;
    return n;
  }

  /** stop every one-shot sound (a new game, the tab hidden) */
  hush() {
    const now = this.ctx.currentTime;
    for (const pool of Object.values(this.pools)) for (const s of pool) this.release(s, now);
  }

  volume(bus, v, tc = 0.03) { const p = (bus === 'master' ? this.master : this.bus[bus].vol).gain; p.setTargetAtTime(clamp(v, 0, 1.5), this.ctx.currentTime, tc); }
  dip(bus, v, tc = 0.2, at = this.ctx.currentTime) { this.bus[bus].dip.gain.setTargetAtTime(clamp(v, 0, 1), at, tc); }
  duck(bus, v, tc = 0.15) { this.bus[bus].duck.gain.setTargetAtTime(clamp(v, 0, 1), this.ctx.currentTime, tc); }

  /** analysers on the output (the test page's meters): {l, r, comp} */
  tap() {
    if (this.taps) return this.taps;
    const sp = this.ctx.createChannelSplitter(2), l = this.ctx.createAnalyser(), r = this.ctx.createAnalyser();
    l.fftSize = r.fftSize = 2048;
    this.master.connect(sp); sp.connect(l, 0); sp.connect(r, 1);
    return (this.taps = { l, r, comp: this.comp, sp });
  }
  untap() { if (this.taps) { this.master.disconnect(this.taps.sp); this.taps = null; } }
}

// === kit ===
// What a recipe builds with. Every source is started and stopped by its times; everything ends in `out`.
export class Kit {
  constructor(eng, out) { this.eng = eng; this.ctx = eng.ctx; this.out = out; this.r = eng.r; }
  count(n) { this.eng.stats.nodes++; return n; }
  /** type: 'sine' | 'square' | 'sawtooth' | 'triangle', or one of the engine's wave tables ('horn', 'strings') */
  osc(type, f, t0, t1) {
    const o = this.count(this.ctx.createOscillator()), w = this.eng.waves[type];
    if (w) o.setPeriodicWave(w); else o.type = w === undefined && (type === 'horn' || type === 'strings') ? 'sawtooth' : type;
    o.frequency.value = f; o.start(t0); o.stop(t1);
    return o;
  }
  noise(kind, t0, t1, rate = 1) {
    const s = this.count(this.ctx.createBufferSource()), b = this.eng.noise[kind];
    s.buffer = b; s.loop = true; s.playbackRate.value = rate;
    s.start(t0, this.r() * (b.duration - 0.1)); s.stop(t1);
    return s;
  }
  gain(v = 1) { const g = this.count(this.ctx.createGain()); g.gain.value = v; return g; }
  filter(type, f, q = 0.7) { const b = this.count(this.ctx.createBiquadFilter()); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  drive() { const w = this.count(this.ctx.createWaveShaper()); w.curve = this.eng.driveCurve; return w; }
  delay(s) { const d = this.count(this.ctx.createDelay(1)); d.delayTime.value = s; return d; }
  has(name) { return !!this.eng.bank[name]; }
  /** a computed sound, at once or from `from` s in; never the same take twice in a row. sec: cut after that long, a: fade in,
   *  lp: a lowpass, loop: round and round -> the time it ends */
  sample(name, t, { gain = 1, rate = 1, pan = 0, i = -1, from = 0, sec = 0, a = 0, rel = 0.08, lp = 0, loop = false, out = null } = {}) {
    const list = this.eng.bank[name];
    if (!list || !(gain > 0.001)) return t;
    if (i < 0) { i = Math.floor(this.r() * list.length); if (list.length > 1 && i === this.eng.lastTake[name]) i = (i + 1) % list.length; }
    this.eng.lastTake[name] = i;
    const b = list[i % list.length].buf, s = this.count(this.ctx.createBufferSource()), g = this.gain(0), whole = (b.duration - from) / rate, len = loop ? sec : sec ? Math.min(sec, whole) : whole, end = t + len + (sec ? rel * 2 : 0);
    s.buffer = b; s.playbackRate.value = rate; s.loop = loop;
    if (a) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + a); } else g.gain.setValueAtTime(gain, t);
    if (sec) g.gain.setTargetAtTime(0, t + len, rel / 2);
    const row = [s, g];
    if (lp) row.push(this.filter('lowpass', lp, 0));
    if (pan && this.ctx.createStereoPanner) { const p = this.count(this.ctx.createStereoPanner()); p.pan.value = clamp(pan, -1, 1); row.push(p); }
    this.chain(...row, out || this.out);
    s.start(t, from); s.stop(end);
    return end;
  }
  /** a note of one of the orchestra's instruments */
  note(ins, t, midi, dur, gain, { a = 0.03, r = 0.25, lp = 0, pan = 0, grow = 1, out = null } = {}) {
    const list = this.eng.bank[ins];
    if (!list) return t;
    let z = list[0]; for (const x of list) if (Math.abs(x.root - midi) < Math.abs(z.root - midi)) z = x;
    const s = this.count(this.ctx.createBufferSource()), g = this.gain(0), end = t + dur + r * 2;
    s.buffer = z.buf; s.playbackRate.value = Math.pow(2, (midi - z.root) / 12); s.loop = true; s.loopStart = z.loop[0]; s.loopEnd = z.loop[1];
    this.env(g.gain, t, 0, [[a, gain, 'lin'], [Math.max(0.02, dur - a), gain * grow * 0.85, 'lin'], [r, 0, 'exp']]);
    const row = [s, g];
    if (lp) row.push(this.filter('lowpass', lp, 0));
    if (pan && this.ctx.createStereoPanner) { const p = this.count(this.ctx.createStereoPanner()); p.pan.value = pan; row.push(p); }
    this.chain(...row, out || this.out);
    s.start(t, 0.09); s.stop(end);
    return end;
  }
  /** a pitch written in D minor, in the key and mode of the music that plays */
  key(midi) { const T = this.eng.tonal; return midi + T.shift + (!T.minor && midi % 12 === 5 ? 1 : 0); }
  /** an envelope on a param -> the time it ends */
  env(param, t0, v0, stages) { const s = env(t0, v0, stages); applyEnv(param, s); return envEnd(s); }
  /** connect nodes in a row; the last one's output goes on */
  chain(...nodes) { for (let i = 1; i < nodes.length; i++) nodes[i - 1].connect(nodes[i]); return nodes[nodes.length - 1]; }
}

export function applyEnv(param, sched) {
  for (const e of sched) {
    if (e.k === 'set') param.setValueAtTime(e.v, e.t);
    else if (e.k === 'exp') param.exponentialRampToValueAtTime(Math.max(e.v, 0.0001), e.t);
    else param.linearRampToValueAtTime(e.v, e.t);
  }
}
