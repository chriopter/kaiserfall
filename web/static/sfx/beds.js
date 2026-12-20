// The ambience as it is made: the beds' sources and filters. The game plays them from files (ambience.js; tools/music.sh
// renders them with loopOf()); the listening pages, and a browser that cannot read the files, let this run live.
//
//   sea:   pink noise (left and right apart) ─ lowpass ─ the swell (two slow LFOs on the level and the filter) ─┐
//          the same noise ─ a high band ─ the foam, rising with the swell                                       ├─▶ bus 'amb'
//   wind:  pink noise ─ a band that wanders ─ gusts (set every few seconds) ─ a slow pan; a thin whistle above   │
//   night: a high sine, chopped fast and gated slowly (insects), over land only                                 ─┘
//
//   set(mix): the levels from core.js ambienceMix()        tick(dt, mix): gusts, and the details (ambience.js)
//
// === live === loops ===
import { rng } from './core.js?v=28';
import { brew } from './engine.js?v=28';
import { Details } from './ambience.js?v=28';

// === live ===
export class Beds {
  constructor(eng) { this.eng = eng; this.ctx = eng.ctx; this.on = false; this.sources = []; this.gustAt = 0; this.details = new Details(eng); }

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
    this.blow(r); this.details.tick(dt, mix, r);
  }
  blow(r, now = this.ctx.currentTime) {
    if (now >= this.gustAt) {
      this.gust.gain.setTargetAtTime(0.45 + 0.55 * r(), now, 1.1);
      this.whistleBp.frequency.setTargetAtTime(1100 + 600 * r(), now, 1.5);
      this.gustAt = now + 2 + 3 * r();
    }
  }
}

// === loops ===
/** the beds as files: the mix that sounds alone in each, at the tone the player turns from (ambience.js), how long it goes round */
const NONE = { sea: 0, wind: 0, whistle: 0, insects: 0, seaTone: 700, windTone: 520 };
export const BEDS = {
  sea: { mix: { ...NONE, sea: 1 }, sec: 32 },
  wind: { mix: { ...NONE, wind: 1 }, sec: 32 },
  whistle: { mix: { ...NONE, wind: 1, whistle: 1 }, sec: 32, alone: 'whistle' },
  insects: { mix: { ...NONE, insects: 1 }, sec: 10, exact: true },        // ten seconds hold whole turns of all its tones
};
export const EDGE = 0.1;                 // what a file holds more than its loop, before and after it
/** a bed as a loop, rendered (offline.mjs) -> [left, right]: EDGE of its end, the loop, EDGE of its beginning */
export function loopOf({ mix, sec, alone, exact }, sr, OfflineCtx) {
  const pre = 4, over = exact ? 0 : 3, ctx = new OfflineCtx((pre + sec + over) * sr, sr), r = rng(11), noise = {};
  for (const made of brew(11)) Object.assign(noise, made.noise);
  for (const k of Object.keys(noise)) { const b = ctx.createBuffer(1, noise[k].length, sr); b.getChannelData(0).set(noise[k]); noise[k] = b; }
  const bed = new Beds({ ctx, noise, bus: { amb: { in: ctx.destination } } });
  bed.start(0); bed.out.gain.cancelScheduledValues(0); bed.out.gain.value = 1; bed.set(mix, 0, 0.01);
  if (alone) bed.windBp.disconnect();
  for (let t = 0; t < pre + sec + over; t += 0.25) bed.blow(r, t);
  const { l, r: right } = ctx.render(), n = sec * sr, x = over * sr, e = Math.round(EDGE * sr);
  return [0, 1].map(c => {
    const d = (c ? right : l).subarray(pre * sr), loop = d.slice(0, n), out = new Float32Array(n + 2 * e);
    for (let i = 0; i < x; i++) { const k = Math.PI / 2 * i / x; loop[i] = d[i] * Math.sin(k) + d[n + i] * Math.cos(k); }       // the end runs over into the beginning
    out.set(loop.subarray(n - e)); out.set(loop, e); out.set(loop.subarray(0, e), e + n);
    return out;
  });
}
