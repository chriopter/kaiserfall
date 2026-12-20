// The orchestra: plays the piece of the map that is being played (works.js, score.js) with computed instruments (bake.js).
//
//   a note ─▶ sample (pitched, looped while it lasts) ─ its own gain ─▶ a seat [instrument and place: level ─ pan] ─┬─▶ group, dry ─┐
//                                                                                                              └─ send ─▶ group, wet ─▶ hall ─┤
//   groups: base, calm, tens, perc (core.js musicMix: the tension moves between them)                             warmth (lowpass) ◀──────────┘
//                                                                                                                  └─▶ bus 'music'
//   new Music(engine, {seed, map})     setMap(id): another map, another piece: the old one fades while the new one is made
//   start() / stop()    tick(): the tension decays, the next second of notes is scheduled      bump(): a battle raises the tension
//   place / place = …   {map, seed, bar}: where it stands, so that a reload goes on and does not begin again
//   schedule(bars, tension, t0, from): the offline render's way in (with sync: true)
//
//   budget: 2 or 3 nodes a note, four or five notes a second in calm, twice that in a fight, never more than 64 notes at once
//
// === seats === music ===
import { musicMix, tensionDecay, tensionBump, clamp, rng } from './core.js?v=28';
import { Score, WORKS, tonal } from './score.js?v=28';
import { SUSTAINED, PLUCKED } from './bake.js?v=28';
import { load, loadNow, keep } from './bank.js?v=28';

// === seats ===
// level, send (how much of the hall), a / r: seconds to come and to go, slide: the tune's small glides between joined notes
const SEAT = {
  strings: { level: 0.20, send: 0.5, a: 0.16, r: 0.55 }, voices: { level: 0.19, send: 0.75, a: 0.4, r: 0.9 }, cello: { level: 0.34, send: 0.42, a: 0.07, r: 0.34, slide: 0.35 },
  fiddle: { level: 0.51, send: 0.45, a: 0.045, r: 0.2, slide: 0.35 }, horn: { level: 0.36, send: 0.62, a: 0.05, r: 0.3 }, brass: { level: 0.31, send: 0.5, a: 0.05, r: 0.28 },
  oboe: { level: 0.46, send: 0.5, a: 0.03, r: 0.16, slide: 0.15 }, aulos: { level: 0.38, send: 0.5, a: 0.025, r: 0.14, slide: 0.3 }, flute: { level: 0.44, send: 0.58, a: 0.04, r: 0.2, slide: 0.15 },
  fife: { level: 0.25, send: 0.6, a: 0.015, r: 0.12 }, ney: { level: 0.48, send: 0.65, a: 0.06, r: 0.26, slide: 0.5 },
  harp: { level: 0.59, send: 0.5 }, lyra: { level: 0.84, send: 0.4 }, oud: { level: 0.62, send: 0.34 }, cittern: { level: 0.65, send: 0.36 }, dulcimer: { level: 0.45, send: 0.48 }, pizz: { level: 0.46, send: 0.42 },
  timp: { level: 0.3, send: 0.5 }, dum: { level: 0.34, send: 0.36 }, tak: { level: 0.38, send: 0.42 }, ka: { level: 0.48, send: 0.42 }, big: { level: 0.31, send: 0.45 }, field: { level: 0.54, send: 0.5 }, ruff: { level: 0.54, send: 0.5 }, roll: { level: 0.36, send: 0.5 },
  jing: { level: 0.06, send: 0.5 }, swell: { level: 0.1, send: 0.6 }, gong: { level: 0.22, send: 0.6 },
};
const LOW = { strings: 44, horn: 38, cello: 36 };
const HELD = new Set(SUSTAINED), STRUCK = new Set(PLUCKED), MOST = 64, AHEAD = 1.1;

// === music ===
export class Music {
  constructor(eng, { seed = 1, map = 'welt', sync = false } = {}) {
    this.eng = eng; this.ctx = eng.ctx; this.seed = seed >>> 0; this.sync = sync; this.r = rng(this.seed + 99);
    this.on = false; this.tension = 0; this.next = 0; this.lastTick = 0; this.bar = 0; this.deck = null; this.notes = 0; this.skipped = 0;
    this.score = new Score(map, this.seed);
  }
  get map() { return this.score.id; }
  /** what plays, for people */
  get now() { const s = this.score.sectionAt(this.bar); return { title: this.score.work.title, movement: s.movement, part: s.i + 1, parts: this.score.sections.length }; }
  get place() { return { map: this.map, seed: this.seed, bar: this.bar }; }
  set place(p) { if (!p || p.map !== this.map || !Number.isFinite(p.bar) || p.bar < 0) return; if (Number.isFinite(p.seed)) { this.seed = p.seed >>> 0; this.score = new Score(this.map, this.seed); } const b = Math.floor(p.bar); this.bar = Math.floor(b / this.score.bars) * this.score.bars + this.score.sectionAt(b).from; }

  /** the map changed: the old piece fades, the new one begins as soon as its instruments are made */
  setMap(id, place) {
    if (!WORKS[id]) id = 'welt';
    if (id === this.map) return false;
    this.score = new Score(id, this.seed); this.bar = 0;
    if (place) this.place = place;
    if (this.on) { this.fade(1.1); this.raise(); }
    return true;
  }

  /** a stage: the seats, the groups, the hall */
  raise(at) {
    const ctx = this.ctx, g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; }, D = this.deck = { seats: new Map(), bank: {}, live: new Set(), nodes: [], ready: false, begun: false };
    D.out = g(0); D.warm = ctx.createBiquadFilter(); D.warm.type = 'lowpass'; D.warm.frequency.value = 7200; D.warm.Q.value = -3;
    D.mix = g(1.5 * (this.score.work.gain || 1)); D.hall = ctx.createConvolver(); D.back = g(1.15);
    D.dry = {}; D.wet = {};
    for (const k of ['base', 'calm', 'tens', 'perc']) { const v = k === 'base' || k === 'calm' ? 1 : 0; D.dry[k] = g(v); D.wet[k] = g(v); D.dry[k].connect(D.mix); D.wet[k].connect(D.hall); }
    D.hall.connect(D.back); D.back.connect(D.mix); D.mix.connect(D.warm); D.warm.connect(D.out); D.out.connect(this.eng.bus.music.in);
    D.nodes = [D.out, D.back, D.mix, D.warm, D.hall, ...Object.values(D.dry), ...Object.values(D.wet)];
    const all = this.score.instruments(), hall = this.score.work.hall, first = this.score.sectionAt(this.bar), soon = new Set([hall, 'timp']);
    for (const k of ['L', '2', 'C', 'P', 'A', 'B']) if (first[k] !== '-') for (const n of first[k].split(':')[0].split('>')) soon.add(n);
    const take = (bank) => { Object.assign(D.bank, bank); D.ready = true;
      if (!bank[hall] || D.hall.buffer) return; const set = () => { D.hall.buffer = bank[hall][0].buf; };      // the browser works a while on it: when nothing else is to do
      if (this.sync || !globalThis.requestIdleCallback) set(); else requestIdleCallback(set, { timeout: 3000 });
    };
    if (this.sync) { take(loadNow(ctx, all)); this.begin(at); return; }
    const early = [...soon].filter(n => all.includes(n));
    load(ctx, early).then(b => { if (this.deck !== D) return; take(b); this.begin(); return load(ctx, all).then(x => { if (this.deck !== D) return; take(x); keep([...all, ...this.eng.names()]); }); })
      .catch(e => { this.error = String(e && e.message || e); });
  }
  begin(at) {
    const D = this.deck, t = at === undefined ? this.ctx.currentTime + 0.1 : at;
    if (!D || !this.on || D.begun) return;
    D.begun = true;
    D.out.gain.setValueAtTime(0, t); D.out.gain.linearRampToValueAtTime(1, t + 1.2);
    this.next = t + 0.05; this.lastTick = this.ctx.currentTime; this.q = null;
    this.applyMix(t, 0.01);
  }

  start(at) {
    if (this.on) return;
    this.on = true;
    this.bar = Math.floor(this.bar / this.score.bars) * this.score.bars + this.score.sectionAt(this.bar).from;       // a section is not begun in its middle
    this.raise(at);
  }
  /** fade out and take the stage down */
  fade(tc = 0.4) {
    const D = this.deck, t = this.ctx.currentTime;
    this.deck = null;
    if (!D) return;
    D.out.gain.cancelScheduledValues(t); D.out.gain.setTargetAtTime(0, t, tc);
    for (const s of D.live) { try { s.stop(t + tc * 6); } catch { /* it has not begun or is over */ } }
    setTimeout(() => { for (const n of D.nodes) { try { n.disconnect(); } catch { /* gone */ } } }, tc * 6500);
  }
  stop() { if (!this.on) return; this.on = false; this.fade(); }

  bump(o) { this.tension = tensionBump(this.tension, o); }
  applyMix(t, tc = 0.5) {
    const m = musicMix(this.tension), D = this.deck;
    if (!D) return;
    for (const [k, v] of [['calm', m.calm], ['tens', m.tens], ['perc', m.perc]]) { const c = k === 'perc' ? tc * 0.6 : tc; D.dry[k].gain.setTargetAtTime(v, t, c); D.wet[k].gain.setTargetAtTime(v, t, c); }
    D.warm.frequency.setTargetAtTime(7200 + 3800 * m.bright, t, tc);
  }

  /** the live clock: call a few times a second */
  tick() {
    if (!this.on || !this.deck || !this.deck.begun) return;
    const now = this.ctx.currentTime, dt = Math.max(0, now - this.lastTick);
    this.lastTick = now;
    this.tension = tensionDecay(this.tension, dt);
    this.applyMix(now);
    for (let guard = 0; guard < 400; guard++) {
      if (!this.q) {                                             // the next bar
        if (this.next < now - 0.6) this.next = now + 0.1;         // the context slept: go on from here
        if (this.next > now + AHEAD) break;
        const b = this.score.bar(this.bar);
        this.q = { b, i: 0, t: this.next }; this.next += b.seconds;
        if (b.k === 0) this.eng.tonal = tonal(b.sec);
      }
      const { b, t } = this.q, n = b.notes[this.q.i];
      if (!n) { this.q = null; this.bar++; continue; }
      const at = t + n.at * b.beat + n.o;
      if (t + n.at * b.beat > now + AHEAD) break;
      this.q.i++;
      if (at > now - 0.06) this.play(n, Math.max(at, now + 0.002), b.beat);
    }
  }
  /** offline: `bars` bars from bar `from`, beginning at t0; tension(bar) -> 0..1 */
  schedule(bars, tension = () => 0, t0 = 0.05, from = 0) {
    let t = t0;
    for (let i = 0; i < bars; i++) {
      const b = this.score.bar(from + i);
      this.tension = clamp(tension(i), 0, 1);
      this.applyMix(Math.max(0, t - 0.3), 0.4);
      for (const n of b.notes) this.play(n, Math.max(0, t + n.at * b.beat + n.o), b.beat);
      t += b.seconds;
    }
    return t;
  }

  seat(n) {
    const D = this.deck, key = n.ins + n.g + Math.round(n.pan * 10);
    let s = D.seats.get(key);
    if (s) return s;
    const ctx = this.ctx, S = SEAT[n.ins], level = ctx.createGain(), send = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    level.gain.value = S.level; send.gain.value = S.send; if (pan.pan) pan.pan.value = n.pan;
    level.connect(pan); pan.connect(D.dry[n.g]); level.connect(send); send.connect(D.wet[n.g]);
    D.nodes.push(level, send, pan); D.seats.set(key, s = level);
    return s;
  }
  play(n, t, beat) {
    const D = this.deck, fight = n.g === 'tens' || n.g === 'perc';
    if (fight && !(this.tension > 0.04)) return;
    const zones = D.bank[n.ins];
    if (!zones || (D.live.size >= MOST && !this.sync)) { this.skipped++; return; }
    const ctx = this.ctx, S = SEAT[n.ins], s = ctx.createBufferSource(), g = ctx.createGain(), dur = n.dur * beat;
    let z = zones[0], end, last = g;
    if (HELD.has(n.ins)) {
      for (const x of zones) if (Math.abs(x.root - n.midi) < Math.abs(z.root - n.midi)) z = x;
      const rate = Math.pow(2, (n.midi - z.root) / 12), short = dur < 0.7, a = Math.min(n.pad ? S.a * 2.6 : n.lg ? S.a * 0.7 : S.a, dur * 0.45), r = n.pad ? S.r * 1.5 : short ? S.r * 0.6 : S.r, v = n.vel * (LOW[n.ins] && n.midi < LOW[n.ins] ? 1.15 : 1);
      s.buffer = z.buf; s.loop = true; s.loopStart = z.loop[0]; s.loopEnd = z.loop[1];
      if (S.slide && n.lg && n.from !== null && n.from !== undefined && Math.abs(n.from - n.midi) < 5.5) { s.playbackRate.setValueAtTime(rate * Math.pow(2, (n.from - n.midi) * S.slide / 12), t); s.playbackRate.setTargetAtTime(rate, t, 0.028); } else s.playbackRate.value = rate;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * (n.hit ? 1 : 0.9), t + a);
      // a long note has a shape: it grows and gives way
      if (dur > 1.1) { g.gain.linearRampToValueAtTime(v * (n.hit ? 0.7 : 1.06), t + Math.max(a + 0.05, dur * (n.hit ? 0.3 : 0.5))); g.gain.linearRampToValueAtTime(v * (n.hit ? 0.55 : 0.8), t + dur); }
      else g.gain.linearRampToValueAtTime(v * 0.82, t + Math.max(a + 0.02, dur));
      g.gain.setTargetAtTime(0, t + Math.max(a + 0.03, dur), r / 3);
      end = t + dur + r * 2 + 0.05;
      s.start(t, n.lg || short ? 0.07 : 0);
    } else if (STRUCK.has(n.ins)) {
      for (const x of zones) if (Math.abs(x.root - n.midi) < Math.abs(z.root - n.midi)) z = x;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400 + 9000 * n.vel * n.vel + 1800 * n.vel; f.Q.value = -2;       // softer is duller
      s.buffer = z.buf; s.playbackRate.value = Math.pow(2, (n.midi - z.root) / 12);
      g.gain.setValueAtTime(n.vel, t); g.gain.setTargetAtTime(0, t + Math.max(0.25, dur), n.lead ? 0.16 : 0.22);
      g.connect(f); last = f;
      end = t + Math.min(z.buf.duration / s.playbackRate.value, Math.max(0.25, dur) + 1.1);
      s.start(t);
    } else {
      z = zones[Math.floor(this.r() * zones.length)];
      s.buffer = z.buf; s.playbackRate.value = n.midi ? Math.pow(2, (n.midi - 40) / 12) : 0.985 + 0.03 * this.r();
      g.gain.value = n.vel * n.vel * 0.7 + n.vel * 0.3;
      end = t + z.buf.duration / s.playbackRate.value;
      s.start(t);
    }
    s.connect(g); last.connect(this.seat(n)); s.stop(end);
    this.notes++; D.live.add(s);
    s.onended = () => { D.live.delete(s); try { last.disconnect(); } catch { /* gone */ } };
  }
}
