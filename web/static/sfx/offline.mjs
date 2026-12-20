// Web Audio without a browser, for the renders in Node (render.mjs): the part of the interface the sound module
// uses, computing real samples. Written from the Web Audio specification's formulas; it is a measuring tool, not the
// player: a browser's own compressor and oscillator tables differ a little (render.mjs says so in its report).
//
//   new OfflineCtx(length, sampleRate) ─ create* ─ connect ─ schedule ─▶ render() -> {l, r} Float32Array
//   blocks of 128 frames, pulled from the destination; a node in a cycle hands out its previous block (as a browser
//   delays a cycle by one block); a node whose inputs are all silent and that has no tail of its own is skipped
//
//   nodes: gain, oscillator (sine, band-limited saw/square/triangle, periodic wave), buffer source (loop, rate),
//          biquad (lowpass, highpass, bandpass, peaking, low/high shelf, notch), wave shaper, delay, convolver
//          (partitioned FFT), dynamics compressor (soft knee, the spec's make-up gain, no look-ahead), stereo panner
//   params: setValueAtTime, linear and exponential ramps, setTargetAtTime, cancelScheduledValues, audio-rate inputs
//
// === fft === params === nodes === context ===
const N = 128;

// === fft ===
import { fft } from './core.js?v=28';
export { fft };

// === params ===
class Param {
  constructor(ctx, v, min = -Infinity, max = Infinity) { this.ctx = ctx; this._v = v; this.ev = []; this.inputs = []; this.min = min; this.max = max; this.seq = 0; this.ready = false; this.buf = new Float32Array(N); }
  get value() { return this._v; } set value(v) { this._v = v; }
  add(k, v, t, tc) { this.ev.push({ k, v, t: Math.max(0, t), tc, n: this.seq++ }); this.ready = false; return this; }
  setValueAtTime(v, t) { return this.add('set', v, t); }
  linearRampToValueAtTime(v, t) { return this.add('lin', v, t); }
  exponentialRampToValueAtTime(v, t) { return this.add('exp', v, t); }
  setTargetAtTime(v, t, tc) { return this.add('tgt', v, t, tc); }
  cancelScheduledValues(t) { this.ev = this.ev.filter(e => e.t < t); this.ready = false; return this; }
  prepare() { this.ev.sort((a, b) => a.t - b.t || a.n - b.n); this.i = -1; this.cur = this._v; this.aT = 0; this.aV = this._v; this.ready = true; }
  clamped(v) { return v < this.min ? this.min : v > this.max ? this.max : v; }
  /** the value at the block's start (for what is only read once a block) */
  k(frame) { const b = this.block(frame); return b ? b[0] : this.c; }
  /** the block's values -> null when constant (this.c holds it), else this.buf */
  block(frame) {
    const sr = this.ctx.sampleRate;
    if (!this.ready) this.prepare();
    const ev = this.ev, mods = this.inputs.length;
    if (!ev.length && !mods) { this.c = this._v; return null; }
    if (!mods && this.i === ev.length - 1) { const e = ev[this.i]; if (e.k !== 'tgt' || frame / sr - this.aT > 25 * e.tc) { this.c = this.clamped(e.v); return null; } }      // all is over
    if (!mods && this.i < 0 && ev[0].k !== 'lin' && ev[0].k !== 'exp' && ev[0].t > (frame + N) / sr) { this.c = this.clamped(this._v); return null; }       // nothing has begun
    const buf = this.buf;
    let constant = !mods, first = 0;
    for (let s = 0; s < N; s++) {
      const t = (frame + s) / sr;
      while (this.i + 1 < ev.length && ev[this.i + 1].t <= t) {
        const was = this.i >= 0 ? ev[this.i] : null, e = ev[++this.i];
        if (was && was.k === 'tgt') this.cur = was.v + (this.aV - was.v) * Math.exp(-(e.t - this.aT) / was.tc);
        if (e.k === 'tgt') { this.aV = this.cur; this.aT = e.t; } else { this.cur = e.v; this.aV = e.v; this.aT = e.t; }
      }
      const e = this.i >= 0 ? ev[this.i] : null, nx = this.i + 1 < ev.length ? ev[this.i + 1] : null;
      let v;
      if (nx && (nx.k === 'lin' || nx.k === 'exp')) {
        const k = (t - this.aT) / Math.max(1e-9, nx.t - this.aT);
        v = nx.k === 'exp' && this.aV > 0 && nx.v > 0 ? this.aV * Math.pow(nx.v / this.aV, k) : this.aV + (nx.v - this.aV) * k;
        this.cur = v;
      } else if (e && e.k === 'tgt') { v = e.v + (this.aV - e.v) * Math.exp(-(t - this.aT) / e.tc); this.cur = v; }
      else v = this.cur;
      buf[s] = v;
      if (s === 0) first = v; else if (v !== first) constant = false;
    }
    if (mods) {
      for (const src of this.inputs) {
        const o = src.pull(frame);
        if (o.silent) continue;
        constant = false;
        if (o.ch === 1) for (let s = 0; s < N; s++) buf[s] += o.l[s]; else for (let s = 0; s < N; s++) buf[s] += (o.l[s] + o.r[s]) * 0.5;
      }
    }
    if (this.min !== -Infinity || this.max !== Infinity) for (let s = 0; s < N; s++) buf[s] = buf[s] < this.min ? this.min : buf[s] > this.max ? this.max : buf[s];
    if (constant) { this.c = buf[0]; return null; }
    return buf;
  }
}

// === nodes ===
const SILENT = { l: new Float32Array(N), r: new Float32Array(N), ch: 1, silent: true };
class Node {
  constructor(ctx) { this.ctx = ctx; this.inputs = []; this.frame = -1; this.busy = false; this.out = SILENT; ctx.count++; }
  connect(dest) { (dest instanceof Param ? dest.inputs : dest.inputs).push(this); return dest; }
  disconnect() { for (const n of this.ctx.all) { const i = n.inputs.indexOf(this); if (i >= 0) n.inputs.splice(i, 1); } }
  buffers() { if (!this.l) { this.l = new Float32Array(N); this.r = new Float32Array(N); this.res = { l: this.l, r: this.r, ch: 1, silent: false }; } return this.res; }
  pull(frame) {
    if (this.frame === frame || this.busy) return this.out;
    this.busy = true;
    this.out = this.process(frame);
    this.frame = frame; this.busy = false;
    return this.out;
  }
  /** the inputs summed into this node's buffers -> {l, r, ch, silent} */
  sum(frame) {
    let res = null;
    for (const src of this.inputs) {
      const o = src.pull(frame);
      if (o.silent) continue;
      if (!res) { res = this.buffers(); res.ch = o.ch; res.silent = false; this.l.set(o.l); if (o.ch === 2) this.r.set(o.r); continue; }
      if (res.ch === 1 && o.ch === 2) { this.r.set(this.l); res.ch = 2; }
      const l = this.l, r = this.r;
      for (let s = 0; s < N; s++) l[s] += o.l[s];
      if (res.ch === 2) { const or = o.ch === 2 ? o.r : o.l; for (let s = 0; s < N; s++) r[s] += or[s]; }
    }
    return res || SILENT;
  }
}

class Gain extends Node {
  constructor(ctx) { super(ctx); this.gain = new Param(ctx, 1); }
  process(frame) {
    const o = this.sum(frame);
    if (o.silent) return SILENT;
    const g = this.gain.block(frame);
    const l = o.l, r = o.r;
    if (g === null) { const c = this.gain.c; if (c === 0) return SILENT; if (c !== 1) { for (let s = 0; s < N; s++) l[s] *= c; if (o.ch === 2) for (let s = 0; s < N; s++) r[s] *= c; } }
    else { for (let s = 0; s < N; s++) l[s] *= g[s]; if (o.ch === 2) for (let s = 0; s < N; s++) r[s] *= g[s]; }
    return o;
  }
}

class Source extends Node {
  constructor(ctx) { super(ctx); this.t0 = Infinity; this.t1 = Infinity; }
  start(t = 0, off = 0) { this.t0 = Math.max(0, t); this.off = off; }
  stop(t = 0) { this.t1 = t; }
  active(frame) { const sr = this.ctx.sampleRate; return (frame + N) / sr > this.t0 && frame / sr < this.t1; }
}

const TABLE = 4096;
class PeriodicWave { constructor(real, imag) { this.real = real; this.imag = imag; } }
function waveTable(wave, maxH) {
  const t = new Float32Array(TABLE + 1), n = Math.min(wave.real.length - 1, maxH);
  for (let h = 1; h <= n; h++) {
    const a = wave.real[h], b = wave.imag[h];
    if (!a && !b) continue;
    for (let i = 0; i < TABLE; i++) { const p = 2 * Math.PI * h * i / TABLE; t[i] += a * Math.cos(p) + b * Math.sin(p); }
  }
  let m = 0; for (let i = 0; i < TABLE; i++) m = Math.max(m, Math.abs(t[i]));
  if (m > 0) for (let i = 0; i < TABLE; i++) t[i] /= m;
  t[TABLE] = t[0];
  return t;
}
const blep = (p, dp) => p < dp ? (p /= dp, p + p - p * p - 1) : p > 1 - dp ? (p = (p - 1) / dp, p * p + p + p + 1) : 0;
class Osc extends Source {
  constructor(ctx) { super(ctx); this.type = 'sine'; this.frequency = new Param(ctx, 440); this.detune = new Param(ctx, 0); this.phase = 0; this.tri = 0; this.wave = null; }
  setPeriodicWave(w) { this.wave = w; this.type = 'custom'; this.table = null; }
  process(frame) {
    if (!this.active(frame)) return SILENT;
    const sr = this.ctx.sampleRate, o = this.buffers(), l = o.l, f = this.frequency.block(frame);
    const det = Math.pow(2, this.detune.k(frame) / 1200);
    o.ch = 1;
    if (this.type === 'custom' && !this.table) this.table = waveTable(this.wave, Math.max(1, Math.floor(sr / 2 / Math.max(20, (f ? f[0] : this.frequency.c) * det * 1.3))));
    let ph = this.phase;
    for (let s = 0; s < N; s++) {
      const t = (frame + s) / sr, fr = Math.abs((f ? f[s] : this.frequency.c) * det), dp = Math.min(0.49, fr / sr);
      let v = 0;
      if (t >= this.t0 && t < this.t1) {
        switch (this.type) {
          case 'sine': v = Math.sin(2 * Math.PI * ph); break;
          case 'sawtooth': { const q = (ph + 0.5) % 1; v = 2 * q - 1 - blep(q, dp); break; }
          case 'square': v = (ph < 0.5 ? 1 : -1) + blep(ph, dp) - blep((ph + 0.5) % 1, dp); break;
          case 'triangle': v = ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4; break;
          default: { const x = ph * TABLE, i = x | 0; v = this.table[i] + (this.table[i + 1] - this.table[i]) * (x - i); }
        }
        ph += dp; if (ph >= 1) ph -= 1;
      }
      l[s] = v;
    }
    this.phase = ph;
    return o;
  }
}

class AudioBuffer {
  constructor(ch, len, sr) { this.numberOfChannels = ch; this.length = len; this.sampleRate = sr; this.duration = len / sr; this.data = Array.from({ length: ch }, () => new Float32Array(len)); }
  getChannelData(c) { return this.data[c]; }
}
class BufferSource extends Source {
  constructor(ctx) { super(ctx); this.buffer = null; this.loop = false; this.loopStart = 0; this.loopEnd = 0; this.playbackRate = new Param(ctx, 1); this.pos = -1; }
  process(frame) {
    if (!this.active(frame) || !this.buffer || this.done) return SILENT;
    const sr = this.ctx.sampleRate, b = this.buffer, o = this.buffers(), n = b.length, d0 = b.data[0], d1 = b.numberOfChannels > 1 ? b.data[1] : null;
    const rate = this.playbackRate.block(frame);
    o.ch = d1 ? 2 : 1;
    if (this.pos < 0) this.pos = (this.off || 0) * b.sampleRate;
    const step = b.sampleRate / sr, le = this.loop && this.loopEnd > 0 ? Math.min(n, this.loopEnd * b.sampleRate) : n, ls = this.loop && this.loopEnd > 0 ? this.loopStart * b.sampleRate : 0;
    let pos = this.pos;
    for (let s = 0; s < N; s++) {
      const t = (frame + s) / sr;
      let vl = 0, vr = 0;
      if (t >= this.t0 && t < this.t1 && !this.done) {
        if (pos >= le) { if (this.loop) pos = ls + (pos - ls) % (le - ls); else if (pos >= n) this.done = true; }
        if (!this.done) {
          const i = pos | 0, j = i + 1 < le ? i + 1 : this.loop ? Math.round(ls) : i, k = pos - i;
          vl = d0[i] + (d0[j] - d0[i]) * k; if (d1) vr = d1[i] + (d1[j] - d1[i]) * k;
          pos += step * (rate ? rate[s] : this.playbackRate.c);
        }
      }
      o.l[s] = vl; if (d1) o.r[s] = vr;
    }
    this.pos = pos;
    return o;
  }
}

class Biquad extends Node {
  constructor(ctx) { super(ctx); this.type = 'lowpass'; this.frequency = new Param(ctx, 350, 1, ctx.sampleRate / 2 - 1); this.Q = new Param(ctx, 1); this.gain = new Param(ctx, 0); this.detune = new Param(ctx, 0); this.z = [0, 0, 0, 0]; this.idle = 0; }
  coef(f, q, g) {
    const sr = this.ctx.sampleRate, w = 2 * Math.PI * Math.min(sr * 0.499, Math.max(1, f)) / sr, cs = Math.cos(w), sn = Math.sin(w), A = Math.pow(10, g / 40);
    let b0, b1, b2, a0, a1, a2, al;
    switch (this.type) {
      case 'lowpass': al = sn / (2 * Math.pow(10, q / 20)); b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; break;
      case 'highpass': al = sn / (2 * Math.pow(10, q / 20)); b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; break;
      case 'bandpass': al = sn / (2 * Math.max(1e-4, q)); b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; break;
      case 'notch': al = sn / (2 * Math.max(1e-4, q)); b0 = 1; b1 = -2 * cs; b2 = 1; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; break;
      case 'peaking': al = sn / (2 * Math.max(1e-4, q)); b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; break;
      case 'lowshelf': { const k = 2 * Math.sqrt(A) * sn / Math.SQRT2; b0 = A * ((A + 1) - (A - 1) * cs + k); b1 = 2 * A * ((A - 1) - (A + 1) * cs); b2 = A * ((A + 1) - (A - 1) * cs - k); a0 = (A + 1) + (A - 1) * cs + k; a1 = -2 * ((A - 1) + (A + 1) * cs); a2 = (A + 1) + (A - 1) * cs - k; break; }
      case 'highshelf': { const k = 2 * Math.sqrt(A) * sn / Math.SQRT2; b0 = A * ((A + 1) + (A - 1) * cs + k); b1 = -2 * A * ((A - 1) + (A + 1) * cs); b2 = A * ((A + 1) + (A - 1) * cs - k); a0 = (A + 1) - (A - 1) * cs + k; a1 = 2 * ((A - 1) - (A + 1) * cs); a2 = (A + 1) - (A - 1) * cs - k; break; }
      default: throw new Error('biquad type ' + this.type);
    }
    this.c = [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }
  process(frame) {
    const f = this.frequency.block(frame), q = this.Q.k(frame), g = this.gain.k(frame);
    const inp = this.sum(frame);
    if (inp.silent) { if (++this.idle > 40) { this.z[0] = this.z[1] = this.z[2] = this.z[3] = 0; return SILENT; } this.buffers(); this.l.fill(0); this.r.fill(0); this.res.silent = false; }
    else this.idle = 0;
    const o = this.res, l = o.l, r = o.r, z = this.z;
    if (inp.silent) o.ch = this.lastCh || 1; else this.lastCh = o.ch;
    // the coefficients follow the frequency four times a block
    for (let part = 0; part < 4; part++) {
      const s0 = part * 32;
      this.coef(f ? f[s0] : this.frequency.c, q, g);
      const [b0, b1, b2, a1, a2] = this.c;
      for (let s = s0; s < s0 + 32; s++) {
        const x = l[s], y = b0 * x + z[0]; z[0] = b1 * x - a1 * y + z[1]; z[1] = b2 * x - a2 * y; l[s] = y;
        if (o.ch === 2) { const x2 = r[s], y2 = b0 * x2 + z[2]; z[2] = b1 * x2 - a1 * y2 + z[3]; z[3] = b2 * x2 - a2 * y2; r[s] = y2; }
      }
    }
    return o;
  }
}

class Shaper extends Node {
  constructor(ctx) { super(ctx); this.curve = null; this.oversample = 'none'; }
  process(frame) {
    const o = this.sum(frame);
    if (o.silent || !this.curve) return o;
    const c = this.curve, n = c.length - 1;
    for (const d of o.ch === 2 ? [o.l, o.r] : [o.l]) for (let s = 0; s < N; s++) {
      const x = (Math.max(-1, Math.min(1, d[s])) + 1) / 2 * n, i = Math.min(n - 1, x | 0);
      d[s] = c[i] + (c[i + 1] - c[i]) * (x - i);
    }
    return o;
  }
}

class Delay extends Node {
  constructor(ctx, max = 1) { super(ctx); this.delayTime = new Param(ctx, 0, 0, max); this.size = Math.ceil(max * ctx.sampleRate) + N * 2; this.bl = new Float32Array(this.size); this.br = new Float32Array(this.size); this.w = 0; this.quiet = 1e9; }
  pull(frame) {
    // a delay breaks cycles: it reads what it has before it asks its inputs
    if (this.frame === frame) return this.out;
    if (this.busy) return this.pending || SILENT;
    this.busy = true;
    const sr = this.ctx.sampleRate, dt = this.delayTime.block(frame), o = this.buffers(), size = this.size, inCycle = this.cyclic;
    o.ch = 2; o.silent = false;
    const read = () => {
      for (let s = 0; s < N; s++) {
        const d = Math.max(inCycle ? N : 0, (dt ? dt[s] : this.delayTime.c) * sr), p = this.w + s - d, i = Math.floor(p), k = p - i, a = ((i % size) + size) % size, b = (a + 1) % size;
        o.l[s] = this.bl[a] + (this.bl[b] - this.bl[a]) * k; o.r[s] = this.br[a] + (this.br[b] - this.br[a]) * k;
      }
    };
    if (inCycle) { read(); this.pending = o; }
    const inp = this.sumIn(frame);
    for (let s = 0; s < N; s++) { const a = (this.w + s) % size; this.bl[a] = inp.silent ? 0 : inp.l[s]; this.br[a] = inp.silent ? 0 : inp.ch === 2 ? inp.r[s] : inp.l[s]; }
    if (!inCycle) read();
    this.w = (this.w + N) % size;
    this.quiet = inp.silent ? this.quiet + N : 0;
    this.out = this.quiet > this.size + N ? SILENT : o;
    o.ch = this.wide ? 2 : 1;
    this.frame = frame; this.busy = false; this.pending = null;
    return this.out;
  }
  sumIn(frame) {
    if (!this.il) { this.il = new Float32Array(N); this.ir = new Float32Array(N); }
    let any = false, ch = 1;
    this.il.fill(0); this.ir.fill(0);
    for (const src of this.inputs) {
      const o = src.pull(frame);
      if (o.silent) continue;
      any = true;
      for (let s = 0; s < N; s++) { this.il[s] += o.l[s]; this.ir[s] += o.ch === 2 ? o.r[s] : o.l[s]; }
      if (o.ch === 2) this.wide = true;                        // mono stays mono, as in a browser
      ch = 2;
    }
    return any ? { l: this.il, r: this.ir, ch, silent: false } : SILENT;
  }
}

/** a convolution in pieces of M samples: step(block) -> the two channels' next M samples */
class Pieces {
  constructor(irs, M) {
    const F = 2 * M, n = this.n = Math.ceil(irs[0].length / M);
    Object.assign(this, { M, F, head: 0, prev: new Float64Array(M), xr: new Float64Array(n * F), xi: new Float64Array(n * F), out: [new Float64Array(M), new Float64Array(M)] });
    this.H = irs.map(d => {
      const hr = new Float64Array(n * F), hi = new Float64Array(n * F);
      for (let p = 0; p < n; p++) { const re = hr.subarray(p * F, (p + 1) * F); re.set(d.subarray(p * M, (p + 1) * M)); fft(re, hi.subarray(p * F, (p + 1) * F)); }
      return { hr, hi };
    });
  }
  step(x) {
    const { M, F, n, xr, xi } = this, re = new Float64Array(F), im = new Float64Array(F);
    re.set(this.prev); re.set(x, M); this.prev.set(x);
    fft(re, im);
    this.head = (this.head + n - 1) % n; xr.set(re, this.head * F); xi.set(im, this.head * F);
    this.H.forEach(({ hr, hi }, c) => {
      re.fill(0); im.fill(0);
      for (let p = 0; p < n; p++) {
        const xo = ((this.head + p) % n) * F, ho = p * F;
        for (let k = 0; k < F; k++) { const a = xr[xo + k], b = xi[xo + k], g = hr[ho + k], d = hi[ho + k]; re[k] += a * g - b * d; im[k] += a * d + b * g; }
      }
      fft(re, im, true);
      this.out[c].set(re.subarray(M));
    });
    return this.out;
  }
}
// the first FAR samples of the response in blocks of 128, at once; the rest in blocks of FAR, which have that long to be ready
const FAR = 4096;
class Convolver extends Node {
  constructor(ctx) { super(ctx); this._b = null; this.normalize = true; this.quiet = 1e9; }
  set buffer(b) {
    this._b = b;
    if (!b) return;
    const chs = Math.min(2, b.numberOfChannels);
    let pw = 0;
    for (let c = 0; c < b.numberOfChannels; c++) for (const v of b.data[c]) pw += v * v;
    pw = Math.sqrt(pw / (b.numberOfChannels * b.length));
    const scale = this.normalize ? 0.00125 * 44100 / b.sampleRate / Math.max(pw, 0.000125) * (b.numberOfChannels === 4 ? 0.5 : 1) : 1, irs = [0, 1].map(c => Float64Array.from(b.data[Math.min(c, chs - 1)], v => v * scale));
    this.near = new Pieces(irs.map(d => d.subarray(0, FAR)), N); this.far = b.length > FAR ? new Pieces(irs.map(d => d.subarray(FAR)), FAR) : null;
    this.x = new Float64Array(N); this.fill = new Float64Array(FAR); this.at = 0; this.late = [0, 1].map(() => new Float64Array(FAR));
  }
  get buffer() { return this._b; }
  process(frame) {
    const inp = this.sum(frame);
    this.quiet = inp.silent ? this.quiet + N : 0;
    if (!this.near || this.quiet > this._b.length + 2 * FAR) return SILENT;
    // the input, mono
    for (let i = 0; i < N; i++) this.x[i] = inp.silent ? 0 : inp.ch === 2 ? (inp.l[i] + inp.r[i]) * 0.5 : inp.l[i];
    const o = this.buffers(), near = this.near.step(this.x);
    for (let c = 0; c < 2; c++) { const out = c ? o.r : o.l; for (let i = 0; i < N; i++) out[i] = near[c][i] + this.late[c][this.at + i]; }
    this.fill.set(this.x, this.at); this.at += N;
    if (this.at === FAR) { this.at = 0; if (this.far) this.far.step(this.fill).forEach((d, c) => this.late[c].set(d)); }
    o.ch = 2; o.silent = false;
    return o;
  }
}

class Compressor extends Node {
  constructor(ctx) { super(ctx); this.threshold = new Param(ctx, -24); this.knee = new Param(ctx, 30); this.ratio = new Param(ctx, 12); this.attack = new Param(ctx, 0.003); this.release = new Param(ctx, 0.25); this.g = 0; this.reduction = 0; }
  curve(x, T, K, R) { return x < T - K / 2 ? x : x > T + K / 2 || K <= 0 ? T + (x - T) / R : x + (1 / R - 1) * (x - T + K / 2) ** 2 / (2 * K); }
  process(frame) {
    const o = this.sum(frame);
    if (o.silent) return o;
    const sr = this.ctx.sampleRate, T = this.threshold.value, K = this.knee.value, R = this.ratio.value;
    const at = Math.exp(-1 / (sr * Math.max(1e-4, this.attack.value))), rl = Math.exp(-1 / (sr * Math.max(1e-3, this.release.value)));
    const makeup = Math.pow(10, -this.curve(0, T, K, R) / 20 * 0.6);
    for (let s = 0; s < N; s++) {
      const lv = Math.max(Math.abs(o.l[s]), o.ch === 2 ? Math.abs(o.r[s]) : 0), db = lv > 1e-6 ? 20 * Math.log10(lv) : -120, want = this.curve(db, T, K, R) - db;
      this.g = want < this.g ? at * this.g + (1 - at) * want : rl * this.g + (1 - rl) * want;
      const k = Math.pow(10, this.g / 20) * makeup;
      o.l[s] *= k; if (o.ch === 2) o.r[s] *= k;
    }
    this.reduction = this.g;
    return o;
  }
}

class Panner extends Node {
  constructor(ctx) { super(ctx); this.pan = new Param(ctx, 0, -1, 1); }
  process(frame) {
    const p = this.pan.block(frame), o = this.sum(frame);
    if (o.silent) return o;
    const l = o.l, r = o.r, mono = o.ch === 1;
    for (let s = 0; s < N; s++) {
      const pan = p ? p[s] : this.pan.c;
      if (mono) { const x = (pan + 1) * Math.PI / 4, v = l[s]; l[s] = v * Math.cos(x); r[s] = v * Math.sin(x); }
      else if (pan <= 0) { const x = (pan + 1) * Math.PI / 2, a = l[s], b = r[s]; l[s] = a + b * Math.cos(x); r[s] = b * Math.sin(x); }
      else { const x = pan * Math.PI / 2, a = l[s], b = r[s]; l[s] = a * Math.cos(x); r[s] = b + a * Math.sin(x); }
    }
    o.ch = 2;
    return o;
  }
}
class Pass extends Node { process(frame) { return this.sum(frame); } }

// === context ===
export class OfflineCtx {
  constructor(length, sampleRate = 44100) {
    this.length = length; this.sampleRate = sampleRate; this.currentTime = 0; this.state = 'running'; this.count = 0; this.all = [];
    this.destination = this.reg(new Pass(this));
  }
  reg(n) { this.all.push(n); return n; }
  createGain() { return this.reg(new Gain(this)); }
  createOscillator() { return this.reg(new Osc(this)); }
  createBufferSource() { return this.reg(new BufferSource(this)); }
  createBiquadFilter() { return this.reg(new Biquad(this)); }
  createWaveShaper() { return this.reg(new Shaper(this)); }
  createDelay(max = 1) { return this.reg(new Delay(this, max)); }
  createConvolver() { return this.reg(new Convolver(this)); }
  createDynamicsCompressor() { return this.reg(new Compressor(this)); }
  createStereoPanner() { return this.reg(new Panner(this)); }
  createBuffer(ch, len, sr) { return new AudioBuffer(ch, len, sr); }
  createPeriodicWave(real, imag) { return new PeriodicWave(Float32Array.from(real), Float32Array.from(imag)); }
  /** delays that sit in a cycle answer first and ask later */
  markCycles() {
    for (const d of this.all) {
      if (!(d instanceof Delay)) continue;
      const seen = new Set(), stack = [...d.inputs];
      d.cyclic = false;
      while (stack.length) { const n = stack.pop(); if (n === d) { d.cyclic = true; break; } if (seen.has(n)) continue; seen.add(n); for (const i of n.inputs) stack.push(i); for (const k of Object.keys(n)) if (n[k] instanceof Param) for (const i of n[k].inputs) stack.push(i); }
    }
  }
  render() {
    const l = new Float32Array(this.length), r = new Float32Array(this.length);
    this.markCycles();
    for (let frame = 0; frame < this.length; frame += N) {
      this.currentTime = frame / this.sampleRate;
      const o = this.destination.pull(frame), n = Math.min(N, this.length - frame);
      if (o.silent) continue;
      for (let s = 0; s < n; s++) { l[frame + s] = o.l[s]; r[frame + s] = o.ch === 2 ? o.r[s] : o.l[s]; }
    }
    this.currentTime = 0;
    return { l, r };
  }
}
