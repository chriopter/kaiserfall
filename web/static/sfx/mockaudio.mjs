// A strict stand-in for Web Audio, for the checks in Node (check.mjs). It computes no sound; it knows the real
// interface's names and rules: an unknown property or method, a ramp to zero or from zero, a time that is not a
// number, a source started or stopped twice, a connection to nothing: all throw.
//
//   makeCtx() -> a context: sampleRate, currentTime (set it by hand), nodes / events / connections (counters)
//
// === stand-in ===
const TYPES = { osc: ['sine', 'square', 'sawtooth', 'triangle'], biquad: ['lowpass', 'highpass', 'bandpass', 'lowshelf', 'highshelf', 'peaking', 'notch', 'allpass'] };
const strict = (o, what) => new Proxy(o, {
  get(t, k) { if (typeof k === 'symbol' || k in t || k === 'then' || k === 'toJSON') return t[k]; throw new Error(`${what} has no '${String(k)}'`); },
  set(t, k, v) { if (!(k in t)) throw new Error(`${what} has no '${String(k)}' to set`); t[k] = v; return true; },
});
export class Param {
  constructor(ctx, v) { this.ctx = ctx; this._v = v; this.events = 0; this.lastT = -1; this.lastV = v; }
  get value() { return this._v; } set value(v) { if (!Number.isFinite(v)) throw new Error('param value ' + v); this._v = v; this.lastV = v; }
  ev(v, t, what) {
    if (!Number.isFinite(v) || !Number.isFinite(t) || t < 0) throw new Error(`${what}(${v}, ${t})`);
    this.events++; this.ctx.events++; this.lastT = Math.max(this.lastT, t); return this;
  }
  setValueAtTime(v, t) { this.lastV = v; return this.ev(v, t, 'setValueAtTime'); }
  linearRampToValueAtTime(v, t) { this.lastV = v; return this.ev(v, t, 'linearRamp'); }
  exponentialRampToValueAtTime(v, t) {
    if (!(v > 0)) throw new Error('exponential ramp to ' + v);
    if (!(this.lastV > 0)) throw new Error('exponential ramp from ' + this.lastV);
    this.lastV = v; return this.ev(v, t, 'exponentialRamp');
  }
  setTargetAtTime(v, t, tc) { if (!(tc > 0)) throw new Error('time constant ' + tc); this.lastV = v || 1e-9; return this.ev(v, t, 'setTargetAtTime'); }
  cancelScheduledValues(t) { return this.ev(0, t, 'cancel'); }
}
export function makeCtx() {
  const ctx = { sampleRate: 44100, currentTime: 0, nodes: 0, live: 0, events: 0, connections: 0, state: 'running' };
  const node = (what, extra = {}, params = {}) => {
    ctx.nodes++;
    const n = { what, outs: 0, ...extra };
    for (const [k, v] of Object.entries(params)) n[k] = strict(new Param(ctx, v), what + '.' + k);
    n.connect = (dest, out, inp) => {
      if (!dest || !(dest instanceof Param || dest.what)) throw new Error(what + ' connects to nothing');
      n.outs++; ctx.connections++; return dest;
    };
    n.disconnect = () => { n.outs = 0; };
    return strict(n, what);
  };
  const source = (what, extra, params) => {
    let started = false, stopped = false;
    const n = node(what, { ...extra, start(t = 0, off = 0) { if (started) throw new Error(what + ' started twice'); if (!Number.isFinite(t) || !Number.isFinite(off) || off < 0) throw new Error(what + '.start(' + t + ', ' + off + ')'); started = true; this.t0 = t; },
      stop(t = 0) { if (!started) throw new Error(what + ' stopped before it started'); if (stopped) throw new Error(what + ' stopped twice'); if (!(t >= this.t0)) throw new Error(what + ' stops before it starts'); stopped = true; this.t1 = t; }, t0: 0, t1: 0 }, params);
    return n;
  };
  Object.assign(ctx, {
    destination: node('destination'),
    createGain: () => node('gain', {}, { gain: 1 }),
    createOscillator: () => { let type = 'sine'; return source('osc', { setPeriodicWave(w) { if (!w || !w.wave) throw new Error('setPeriodicWave without a wave'); type = 'custom'; }, get type() { return type; }, set type(v) { if (!TYPES.osc.includes(v)) throw new Error('osc type ' + v); type = v; } }, { frequency: 440, detune: 0 }); },
    createBufferSource: () => source('bufferSource', { buffer: null, loop: false, loopStart: 0, loopEnd: 0, onended: null }, { playbackRate: 1 }),
    createBiquadFilter: () => { let type = 'lowpass'; return node('biquad', { get type() { return type; }, set type(v) { if (!TYPES.biquad.includes(v)) throw new Error('biquad type ' + v); type = v; } }, { frequency: 350, Q: 1, gain: 0, detune: 0 }); },
    createWaveShaper: () => node('shaper', { curve: null, oversample: 'none' }),
    createDelay: (max = 1) => node('delay', { max }, { delayTime: 0 }),
    createConvolver: () => node('convolver', { buffer: null, normalize: true }),
    createDynamicsCompressor: () => node('compressor', { reduction: 0 }, { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }),
    createStereoPanner: () => node('panner', {}, { pan: 0 }),
    createPeriodicWave: (re, im) => { if (!(re.length === im.length && re.length >= 2)) throw new Error('periodic wave'); return strict({ wave: true, n: re.length }, 'periodicWave'); },
    createAnalyser: () => node('analyser', { fftSize: 2048, getFloatTimeDomainData() {} }),
    createChannelSplitter: () => node('splitter'),
    createBuffer: (ch, len, sr) => {
      if (!(ch >= 1 && len >= 1 && sr >= 8000)) throw new Error('createBuffer ' + [ch, len, sr]);
      const data = Array.from({ length: ch }, () => new Float32Array(len));
      return strict({ length: len, duration: len / sr, sampleRate: sr, numberOfChannels: ch, getChannelData: (c) => data[c] }, 'buffer');
    },
  });
  // a file: as long as the test says (ctx.fileSeconds), or unreadable (0)
  ctx.fileSeconds = 40;
  ctx.decodeAudioData = async () => { if (!ctx.fileSeconds) throw new Error('cannot read this'); return strict({ duration: ctx.fileSeconds, length: ctx.fileSeconds * ctx.sampleRate, sampleRate: ctx.sampleRate, numberOfChannels: 2 }, 'buffer'); };
  return ctx;
}
