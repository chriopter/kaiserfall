// The ambience: two beds that run all the time and follow the camera, and a few sparse details.
//
//   sea:   pink noise (left and right apart) ─ lowpass ─ the swell (two slow LFOs on the level and the filter) ─┐
//          the same noise ─ a high band ─ the foam, rising with the swell                                       ├─▶ bus 'amb'
//   wind:  pink noise ─ a band that wanders ─ gusts (set every few seconds) ─ a slow pan; a thin whistle above   │
//   night: a high sine, chopped fast and gated slowly (insects), over land only                                 ─┘
//   details: a gull (by day, over the sea), far thunder (rare, rather at dusk and night): engine.play()
//
//   set(mix): the levels from core.js ambienceMix()        tick(dt, mix): gusts and the details' dice
//
// === ambience ===
import { clamp } from './core.js?v=23';

export class Ambience {
  constructor(eng) { this.eng = eng; this.ctx = eng.ctx; this.on = false; this.sources = []; this.gustAt = 0; this.quiet = 12; }

  build() {
    const ctx = this.ctx, S = this.sources = [];
    const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; S.push(o); return o; };
    const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const pan = (p) => { if (!ctx.createStereoPanner) return g(1); const n = ctx.createStereoPanner(); n.pan.value = p; return n; };
    const noise = (kind) => { const s = ctx.createBufferSource(); s.buffer = this.eng.noise[kind]; s.loop = true; S.push(s); return s; };
    this.out = g(0); this.out.connect(this.eng.bus.amb.in);
    // sea
    this.sea = g(0); this.foam = g(0); this.seaLp = [];
    const l1 = osc('sine', 0.093), l2 = osc('sine', 0.151);
    for (const p of [-0.55, 0.55]) {
      const n = noise('pink'), lp = filt('lowpass', 800, 0.5), swell = g(0.55), pn = pan(p);
      const d1 = g(0.22), d2 = g(0.13), c1 = g(220);
      l1.connect(d1); d1.connect(swell.gain); l2.connect(d2); d2.connect(swell.gain); l1.connect(c1); c1.connect(lp.frequency);
      n.connect(lp); lp.connect(swell); swell.connect(pn); pn.connect(this.sea);
      const bp = filt('bandpass', 3000, 0.7), fg = g(0.05), f1 = g(0.05);
      l1.connect(f1); f1.connect(fg.gain);
      n.connect(bp); bp.connect(fg); fg.connect(pn);
      this.seaLp.push(lp);
    }
    const seaCut = filt('highpass', 75, 0); this.sea.connect(seaCut); seaCut.connect(this.out);
    // wind
    this.wind = g(0); this.gust = g(0.7); this.windBp = filt('bandpass', 500, 1.6);
    const wn = noise('pink'), wp = pan(0), wl = osc('sine', 0.043), wd = g(0.5), wl2 = osc('sine', 0.061), wf = g(120);
    wl.connect(wd); wd.connect(wp.pan || g(0).gain); wl2.connect(wf); wf.connect(this.windBp.frequency);
    wn.connect(this.windBp); this.windBp.connect(this.gust); this.gust.connect(wp); wp.connect(this.wind);
    this.whistle = g(0);
    const wb = filt('bandpass', 1350, 9); this.whistleBp = wb;
    wn.connect(wb); wb.connect(this.whistle); this.whistle.connect(this.gust);
    this.wind.connect(this.out);
    // night
    this.insects = g(0);
    const tone = osc('sine', 4300), chop = g(0.5), cl = osc('square', 23), cd = g(0.5), slow = g(0.5), sl = osc('sine', 0.7), sd = g(0.5), hp = pan(-0.3);
    cl.connect(cd); cd.connect(chop.gain); sl.connect(sd); sd.connect(slow.gain);
    tone.connect(chop); chop.connect(slow); slow.connect(hp); hp.connect(this.insects); this.insects.connect(this.out);
  }

  start(at) {
    if (this.on) return;
    this.build();
    const t = at === undefined ? this.ctx.currentTime + 0.05 : at;
    this.sources.forEach((s, i) => 'buffer' in s ? s.start(t, (i * 0.83) % 3) : s.start(t));
    this.out.gain.setValueAtTime(0, t); this.out.gain.linearRampToValueAtTime(1, t + 2);
    this.on = true;
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    const t = this.ctx.currentTime, out = this.out;
    out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.2);
    for (const s of this.sources) { try { s.stop(t + 1.2); } catch { /* not started */ } }
    setTimeout(() => { try { out.disconnect(); } catch { /* gone */ } }, 1500);
    this.sources = [];
  }

  /** the levels: mix from ambienceMix(); t: audio time, tc: how slowly */
  set(mix, t = this.ctx.currentTime, tc = 0.8) {
    if (!this.on) return;
    this.sea.gain.setTargetAtTime(mix.sea * 0.36, t, tc);
    for (const lp of this.seaLp) lp.frequency.setTargetAtTime(mix.seaTone, t, tc);
    this.wind.gain.setTargetAtTime(mix.wind * 0.8, t, tc);
    this.windBp.frequency.setTargetAtTime(mix.windTone, t, tc);
    this.whistle.gain.setTargetAtTime(mix.whistle * 0.12, t, tc);
    this.insects.gain.setTargetAtTime(mix.insects * 0.02, t, tc);
  }

  /** every tick (dt seconds): a new gust now and then; a gull or thunder when the dice say so */
  tick(dt, mix, r = Math.random) {
    if (!this.on) return;
    const now = this.ctx.currentTime;
    if (now >= this.gustAt) {
      this.gust.gain.setTargetAtTime(0.45 + 0.55 * r(), now, 1.1);
      this.whistleBp.frequency.setTargetAtTime(1100 + 600 * r(), now, 1.5);
      this.gustAt = now + 2 + 3 * r();
    }
    this.quiet -= dt;
    if (this.quiet > 0) return;
    // about one gull in 40 s over open sea by day; thunder about once in six minutes, twice as likely at night
    if (r() < dt * mix.gulls / 40) { this.eng.play('gull', { gain: 0.5 + 0.5 * r(), space: { pan: r() * 1.6 - 0.8, gain: 1, cutoff: 9000, send: 0 } }); this.quiet = 14; }
    else if (r() < dt * (0.5 + 0.5 * clamp(mix.insects * 4, 0, 1)) / 360) { this.eng.play('thunder', { gain: 0.5 + 0.4 * r(), space: { pan: r() * 1.2 - 0.6, gain: 1, cutoff: 6000, send: 0 } }); this.quiet = 60; }
  }
}
