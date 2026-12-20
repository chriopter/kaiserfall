// The ambience as the game plays it: loops of the sea, the wind, the night (rendered from beds.js by tools/music.sh), each
// with one gain, turned with the camera; a bed nobody hears does not run. And a few sparse details.
//
//   sea ─┐   their tone (duller from high up, at night) is the speed they turn at: noise played slower is the same noise, lower
//   wind ┼─▶ out ─▶ bus 'amb'      whistle: only from high up      insects: at night, over land
//   details: a gull (by day, over the sea), far thunder (rare, rather at dusk and night): engine.play()
//
//   set(mix): the levels from core.js ambienceMix(), what has changed      tick(dt, mix): the details' dice
//   a browser that cannot read the files: beds.js runs live, as it did
//
// === ambience === details ===
import { clamp } from './core.js?v=28';
import { open, bedFile } from './tracks.js?v=28';

// === ambience ===
const EDGE = 0.1;                                  // beds.js: what a file holds more than its loop, on either side
const speed = { sea: (m) => m.seaTone / 700, wind: (m) => m.windTone / 520, whistle: () => 1, insects: () => 1 };
const level = { sea: (m) => m.sea, wind: (m) => m.wind, whistle: (m) => m.wind * m.whistle, insects: (m) => m.insects };
export class Ambience {
  constructor(eng) { this.eng = eng; this.ctx = eng.ctx; this.on = false; this.beds = {}; this.live = null; this.details = new Details(eng); }
  start() {
    if (this.on) return;
    const t = this.ctx.currentTime + 0.05;
    this.on = true; this.beds = {}; this.out = this.ctx.createGain(); this.out.connect(this.eng.bus.amb.in);
    this.out.gain.setValueAtTime(0, t); this.out.gain.linearRampToValueAtTime(1, t + 2);
  }
  stop() {
    if (!this.on) return;
    this.on = false;
    if (this.live) { this.live.stop(); this.live = null; }
    const t = this.ctx.currentTime, out = this.out;
    out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.2);
    for (const b of Object.values(this.beds)) b.src?.stop(t + 1.2);
    setTimeout(() => out.disconnect(), 1500);
  }
  set(mix, t = this.ctx.currentTime, tc = 0.8) {
    if (!this.on) return;
    if (this.live) return this.live.set(mix, t, tc);
    for (const k of Object.keys(level)) {
      const v = level[k](mix) < 0.004 ? 0 : level[k](mix), s = speed[k](mix), b = this.beds[k] ||= { v: 0, s: 0, src: null, gain: null, quiet: 0 };
      if (Math.abs(v - b.v) > 0.004 || (!v && b.v)) { b.v = v; b.quiet = t + 6 * tc; b.gain?.gain.setTargetAtTime(v, t, tc); }
      if (Math.abs(s - b.s) > 0.004) { b.s = s; b.src?.playbackRate.setTargetAtTime(s, t, tc); }
      if (v && !b.gain) this.run(k, b);
      else if (!v && b.src && t > b.quiet) { b.src.stop(t); b.gain.disconnect(); b.src = b.gain = null; }
    }
  }
  async run(k, b) {
    const out = this.out, g = b.gain = this.ctx.createGain(); g.gain.value = 0;
    try {
      const buf = await (this.ctx.bwBeds ||= {}, this.ctx.bwBeds[k] ||= open(this.ctx, bedFile(k)));
      if (!this.on || this.out !== out || b.gain !== g) return;
      const s = b.src = this.ctx.createBufferSource(), t = this.ctx.currentTime;
      s.buffer = buf; s.loop = true; s.loopStart = EDGE; s.loopEnd = buf.duration - EDGE; s.playbackRate.value = b.s;
      g.gain.setTargetAtTime(b.v, t, 0.5); s.connect(g); g.connect(out); s.start(t, EDGE + Math.random() * (buf.duration - 2 * EDGE));
    } catch (e) {
      delete this.ctx.bwBeds[k];
      if (e.never && this.on && this.out === out && !this.live) { const { Beds } = await import('./beds.js?v=28'); if (this.on && !this.live) { this.live = new Beds(this.eng); this.live.start(); } }
      else setTimeout(() => { if (b.gain === g) b.gain = null; }, 5000);       // the net: asked again
    }
  }
  tick(dt, mix, r = Math.random) { if (!this.on) return; if (this.live) this.live.tick(dt, mix, r); else this.details.tick(dt, mix, r); }
}

// === details ===
export class Details {
  constructor(eng) { this.eng = eng; this.quiet = 12; }
  /** a gull or thunder when the dice say so */
  tick(dt, mix, r) {
    this.quiet -= dt;
    if (this.quiet > 0) return;
    // about one gull in 40 s over open sea by day; thunder about once in six minutes, twice as likely at night
    if (r() < dt * mix.gulls / 40) { this.eng.play('gull', { gain: 0.5 + 0.5 * r(), space: { pan: r() * 1.6 - 0.8, gain: 1, cutoff: 9000, send: 0 } }); this.quiet = 14; }
    else if (r() < dt * (0.5 + 0.5 * clamp(mix.insects * 4, 0, 1)) / 360) { this.eng.play('thunder', { gain: 0.5 + 0.4 * r(), space: { pan: r() * 1.2 - 0.6, gain: 1, cutoff: 6000, send: 0 } }); this.quiet = 60; }
  }
}
