// The sounds: every one is built from oscillators, noise, filters and envelopes at the moment it plays. No samples.
// A recipe: fn(kit, t, o) builds its nodes into kit.out from time t and returns the time it ends. o.size 0..1 is how
// big the thing is; kit.r varies pitch, timing and tails, so no two are the same.
//
//   building blocks: burst (filtered noise with an envelope), tone (an oscillator with a pitch fall and an envelope),
//                    brass (two detuned saws through a filter that opens), drum, cymbal
//   battle:    shot volley cannon tankshot shell impact explosion rumble distant rout march vehicle flag collapse
//              parachute place
//   interface: click select error dice card trade turn phase continent victory defeat newgame
//   ambience:  gull thunder
//
// RECIPES[name] = {fn, bus ('sfx' | 'ui' | 'amb'), prio (who is cut first: the lowest), gap (seconds between two of
// the same), send (how much of the room), gain, about (what it is made of)}
//
// === blocks === battle === interface === ambience === table ===
import { mtof, clamp } from './core.js?v=28';

// === blocks ===
/** filtered noise with an attack and a decay; f1: the filter moves there within `sweep` s */
function burst(k, t, { kind = 'white', type = 'bandpass', f = 2000, q = 1, f1 = 0, sweep = 0.1, a = 0.001, peak = 1, d = 0.1, out = null } = {}) {
  const end = t + a + d + 0.01, n = k.noise(kind, t, end), flt = k.filter(type, f, q), g = k.gain(0);
  if (f1) k.env(flt.frequency, t, f, [[sweep, f1]]);
  k.env(g.gain, t, 0, [[a, peak, 'lin'], [d, 0, 'exp']]);
  k.chain(n, flt, g, out || k.out);
  return end;
}

/** an oscillator with a pitch fall (or rise) and an attack-decay envelope */
function tone(k, t, { type = 'sine', f = 200, f1 = 0, sweep = 0.1, a = 0.002, peak = 1, d = 0.2, out = null } = {}) {
  const end = t + a + d + 0.01, o = k.osc(type, f, t, end), g = k.gain(0);
  if (f1) k.env(o.frequency, t, f, [[sweep, f1]]);
  k.env(g.gain, t, 0, [[a, peak, 'lin'], [d, 0, 'exp']]);
  k.chain(o, g, out || k.out);
  return end;
}

/** a brass note: two detuned saws, a lowpass that opens with the attack and closes again */
function brass(k, t, midi, dur, peak = 0.15, bright = 2200, out = null) {
  const f = mtof(midi), end = t + dur + 0.14;
  const a = k.osc('sawtooth', f * 1.003, t, end), b = k.osc('sawtooth', f * 0.997, t, end), lp = k.filter('lowpass', 400, 1.2), g = k.gain(0);
  k.env(lp.frequency, t, 350, [[0.04, bright], [Math.max(0.03, dur - 0.04), bright * 0.6], [0.12, 300]]);
  k.env(g.gain, t, 0, [[0.025, peak, 'lin'], [Math.max(0.02, dur - 0.025), peak * 0.75], [0.11, 0, 'exp']]);
  a.connect(lp); b.connect(lp); k.chain(lp, g, out || k.out);
  return end;
}

/** a kettledrum: a falling sine and a soft thump of noise */
function drum(k, t, f = 73, peak = 0.6, d = 0.45, out = null) {
  tone(k, t, { f: f * 1.25, f1: f, sweep: 0.06, peak, d, out });
  return burst(k, t, { kind: 'pink', type: 'lowpass', f: 420, peak: peak * 0.5, d: 0.07, out }) + d;
}

/** a rope drum's tap */
function tap(k, t, peak = 0.2, out = null) {
  tone(k, t, { type: 'triangle', f: 185, f1: 150, sweep: 0.05, peak: peak * 0.8, d: 0.08, out });
  return burst(k, t, { f: 1900, q: 1.1, peak: peak * 0.7, d: 0.07, out });
}

function cymbal(k, t, peak = 0.08, a = 0.3, d = 0.6, out = null) {
  return burst(k, t, { type: 'highpass', f: 5200, q: 0.5, a, peak, d, out });
}

const pitched = (k, lo = 0.87, hi = 1.16) => k.r.range(lo, hi);

// === battle ===
function oneShot(k, t, g = 1, tail = true) {
  const p = pitched(k);
  burst(k, t, { type: 'highpass', f: 1900 * p, q: 0.6, a: 0.0005, peak: 0.85 * g, d: 0.032 });                    // the crack
  let end = burst(k, t, { f: 1150 * p, q: 0.9, peak: 0.55 * g, d: k.r.range(0.08, 0.15) });                        // the report
  tone(k, t, { type: 'triangle', f: 195 * p, f1: 62, sweep: 0.05, peak: 0.5 * g, d: 0.07 });                       // the thump
  if (tail) end = burst(k, t, { kind: 'pink', f: 720 * p, q: 0.7, a: 0.012, peak: 0.13 * g, d: k.r.range(0.24, 0.5) });
  return end;
}
function shot(k, t, o) { return oneShot(k, t, 0.75 + 0.25 * (o.size || 0.5)); }

function volley(k, t, o) {
  const n = Math.round(3 + (o.size || 0.5) * 6);
  let at = t, end = t;
  for (let i = 0; i < n; i++) {
    end = Math.max(end, oneShot(k, at, k.r.range(0.5, 1) * (i === 0 ? 1 : 0.85), false));
    at += i < 2 ? k.r.range(0.012, 0.045) : k.r.range(0.025, 0.11);      // ragged: a first clap, then stragglers
  }
  return Math.max(end, burst(k, t, { kind: 'pink', f: 640, q: 0.6, a: 0.03, peak: 0.16, d: at - t + k.r.range(0.3, 0.55) }));
}

function cannon(k, t, o) {
  const s = o.size === undefined ? 0.5 : o.size, p = pitched(k, 0.9, 1.1), dr = k.drive();
  dr.connect(k.out);
  burst(k, t, { type: 'lowpass', f: 5200, f1: 380, sweep: 0.18, q: 0.8, peak: 0.95, d: 0.22 });                    // the report
  tone(k, t, { f: 108 * p, f1: 36, sweep: 0.28, peak: 0.9, d: 0.45 + 0.25 * s, out: dr });                         // the thump
  tone(k, t, { type: 'triangle', f: 185 * p, f1: 55, sweep: 0.12, peak: 0.45, d: 0.2 });
  return burst(k, t, { kind: 'brown', type: 'lowpass', f: 430, a: 0.03, peak: 0.4, d: 1.0 + 0.6 * s });            // the tail
}

function tankshot(k, t, o) {
  const s = o.size === undefined ? 0.5 : o.size, p = pitched(k, 0.92, 1.1), dr = k.drive();
  dr.connect(k.out);
  burst(k, t, { f: 2400 * p, q: 0.8, peak: 0.95, d: 0.09 });
  burst(k, t, { type: 'highpass', f: 3200, peak: 0.6, d: 0.03 });
  tone(k, t, { f: 90 * p, f1: 30, sweep: 0.22, peak: 0.9, d: 0.34 + 0.2 * s, out: dr });
  // the breech rings: two squares a little off a fifth, through a narrow band
  const ring = k.filter('bandpass', 900 * p, 3.5);
  ring.connect(k.out);
  tone(k, t + 0.012, { type: 'square', f: 311 * p, peak: 0.11, d: 0.17, out: ring });
  tone(k, t + 0.012, { type: 'square', f: 466 * p * 1.01, peak: 0.08, d: 0.14, out: ring });
  return burst(k, t, { kind: 'brown', type: 'lowpass', f: 620, a: 0.02, peak: 0.3, d: 0.65 + 0.3 * s });
}

function shell(k, t) {
  const dur = k.r.range(0.34, 0.5), p = pitched(k);
  const n = k.noise('white', t, t + dur + 0.05), bp = k.filter('bandpass', 2700 * p, 14), g = k.gain(0);
  k.env(bp.frequency, t, 2700 * p, [[dur, 1050 * p]]);
  k.env(g.gain, t, 0, [[dur * 0.65, 0.5, 'lin'], [dur * 0.35, 0, 'exp']]);
  k.chain(n, bp, g, k.out);
  return tone(k, t, { f: 1900 * p, f1: 800 * p, sweep: dur, a: dur * 0.6, peak: 0.05, d: dur * 0.4 });
}

/** small pieces coming down: n grains of narrow noise (and a few low clods) between t0 and t1 */
function debris(k, t0, t1, n, g = 1) {
  let end = t0;
  for (let i = 0; i < n; i++) {
    const at = k.r.range(t0, t1), fade = 1 - 0.7 * (at - t0) / Math.max(0.01, t1 - t0);
    end = Math.max(end, k.r.chance(0.3)
      ? burst(k, at, { kind: 'pink', type: 'lowpass', f: k.r.range(300, 600), peak: 0.22 * g * fade, d: k.r.range(0.03, 0.07) })
      : burst(k, at, { f: k.r.range(1000, 5200), q: k.r.range(2, 6), peak: k.r.range(0.05, 0.17) * g * fade, d: k.r.range(0.012, 0.06) }));
  }
  return end;
}

function impact(k, t, o) {
  const s = o.size === undefined ? 0.4 : o.size, p = pitched(k);
  tone(k, t, { f: 150 * p, f1: 48, sweep: 0.09, peak: 0.75, d: 0.14 + s * 0.1 });
  burst(k, t, { kind: 'pink', type: 'lowpass', f: 1300 * p, f1: 300, sweep: 0.12, peak: 0.7, d: 0.16 + s * 0.12 });
  return debris(k, t + 0.04, t + 0.3 + s * 0.2, Math.round(3 + s * 6), 0.9);
}

function explosion(k, t, o) {
  const s = o.size === undefined ? 0.5 : o.size, p = pitched(k, 0.9, 1.12), dr = k.drive();
  dr.connect(k.out);
  burst(k, t, { type: 'highpass', f: 900, a: 0.0005, peak: 0.8, d: 0.05 });                                        // the crack
  burst(k, t, { type: 'lowpass', f: 3800 * p, f1: 240, sweep: 0.3 + 0.3 * s, q: 0.9, peak: 0.9, d: 0.35 + 0.5 * s, out: dr });   // the blast
  tone(k, t, { f: (95 - 45 * s) * p, f1: 26, sweep: 0.35 + 0.25 * s, peak: 0.95, d: 0.5 + 1.1 * s, out: dr });     // the boom
  const end = burst(k, t, { kind: 'brown', type: 'lowpass', f: 900, f1: 90, sweep: 0.8 + 1.2 * s, a: 0.02, peak: 0.55, d: 0.7 + 1.5 * s });   // the rumble
  return Math.max(end, debris(k, t + 0.14, t + 0.4 + 1.0 * s, Math.round(5 + 14 * s), 0.8 + 0.4 * s));
}

/** the bed under a long fight: low noise that swells and sinks, a slow throb */
function rumble(k, t, o) {
  const s = o.size === undefined ? 0.5 : o.size, dur = clamp(o.dur || 1.5, 0.6, 5), end = t + dur + 0.05;
  const n = k.noise('brown', t, end), lp = k.filter('lowpass', 170 + 130 * s, 0.7), g = k.gain(0);
  const stages = [[0.12, 0.5, 'lin']];
  let left = dur - 0.12 - 0.5;
  while (left > 0.2) { const d = Math.min(left, k.r.range(0.18, 0.34)); stages.push([d, k.r.range(0.3, 0.75), 'lin']); left -= d; }
  stages.push([0.5 + Math.max(0, left), 0, 'lin']);
  k.env(g.gain, t, 0, stages);
  k.chain(n, lp, g, k.out);
  const o2 = k.osc('sine', 43, t, end), g2 = k.gain(0);
  k.env(g2.gain, t, 0, [[0.2, 0.25 * s, 'lin'], [Math.max(0.05, dur - 0.6), 0.2 * s, 'lin'], [0.4, 0, 'lin']]);
  k.env(o2.frequency, t, 43, [[dur, 36]]);
  k.chain(o2, g2, k.out);
  return end;
}

/** a battle far away: soft low booms and muffled pops, no crack */
function distant(k, t, o) {
  const s = o.size === undefined ? 0.5 : o.size, n = Math.round(2 + s * 4);
  let at = t, end = t;
  for (let i = 0; i < n; i++) {
    const p = pitched(k, 0.8, 1.2);
    tone(k, at, { f: 72 * p, f1: 36, sweep: 0.3, a: 0.012, peak: k.r.range(0.3, 0.55), d: 0.5 });
    end = Math.max(end, burst(k, at, { kind: 'brown', type: 'lowpass', f: 300, a: 0.015, peak: 0.4, d: 0.6 }));
    at += k.r.range(0.14, 0.5);
  }
  for (let i = 0; i < 3 + n; i++) burst(k, k.r.range(t, at), { kind: 'pink', f: 480, q: 1, a: 0.004, peak: k.r.range(0.06, 0.16), d: 0.08 });
  return end;
}

/** a line breaking: a few far cries (saws through two vowel bands, falling), loose metal, feet running off */
function rout(k, t, o) {
  const s = o.size === undefined ? 0.5 : o.size, far = k.filter('lowpass', 1900, 0.5);
  far.connect(k.out);
  let end = t;
  for (let i = 0, n = 2 + Math.round(s * 3); i < n; i++) {
    const at = t + k.r.range(0, 0.5), dur = k.r.range(0.26, 0.5), f = k.r.range(225, 335), e = at + dur + 0.05;
    const src = k.osc('sawtooth', f, at, e), f1 = k.filter('bandpass', k.r.range(600, 820), 5), f2 = k.filter('bandpass', k.r.range(1050, 1350), 6), g = k.gain(0);
    k.env(src.frequency, at, f, [[dur * 0.3, f * 1.06], [dur * 0.7, f * k.r.range(0.62, 0.8)]]);
    k.env(g.gain, at, 0, [[0.05, k.r.range(0.2, 0.34), 'lin'], [dur - 0.05, 0, 'exp']]);
    src.connect(f1); src.connect(f2); f1.connect(g); f2.connect(g); g.connect(far);
    end = Math.max(end, e);
  }
  for (let i = 0, n = Math.round(5 + s * 8); i < n; i++) {
    const at = t + k.r.range(0, 0.7), f = k.r.range(1800, 4200), bp = k.filter('bandpass', f, 9);
    bp.connect(k.out);
    tone(k, at, { type: 'square', f, peak: k.r.range(0.05, 0.11), d: k.r.range(0.02, 0.05), out: bp });
    if (k.r.chance(0.5)) burst(k, at + 0.004, { type: 'highpass', f: 4200, peak: 0.07, d: 0.01 });
  }
  let at = t + 0.15, gap = 0.115;
  for (let i = 0; i < 9; i++) {
    end = Math.max(end, burst(k, at, { kind: 'pink', type: 'lowpass', f: 270, peak: 0.3 * (1 - i / 11), d: 0.05 }));
    at += gap * k.r.range(0.85, 1.15); gap = Math.max(0.07, gap * 0.94);
  }
  return end;
}

/** a column marching in: many boots a little apart on every step, a rope drum, coming and passing */
function march(k, t, o) {
  const s = o.size === undefined ? 0.5 : o.size, steps = 5 + Math.round(s * 4), step = 0.26;
  let end = t;
  for (let i = 0; i < steps; i++) {
    const at = t + i * step, v = Math.sin(Math.PI * (i + 0.8) / (steps + 0.6));
    for (let j = 0; j < 3; j++) end = Math.max(end, burst(k, at + k.r.range(0, 0.03), { kind: 'pink', type: 'lowpass', f: k.r.range(300, 480), peak: 0.34 * v, d: 0.06 }));
    burst(k, at + 0.01, { f: 2500, q: 1.5, peak: 0.045 * v, d: 0.03 });
    if (i % 2 === 0) tap(k, at, 0.22 * v);
    else if (i % 4 === 3) { tap(k, at, 0.1 * v); tap(k, at + step / 2, 0.14 * v); }
  }
  return end;
}

/** an engine pulling in: two low reeds chopped by the pistons, track plates */
function vehicle(k, t, o) {
  const s = o.size === undefined ? 0.5 : o.size, dur = 1.3 + 0.6 * s, end = t + dur + 0.05, p = pitched(k, 0.92, 1.08);
  const a = k.osc('sawtooth', 41 * p, t, end), b = k.osc('square', 61.5 * p, t, end), lp = k.filter('lowpass', 270, 1), chop = k.gain(0.6), g = k.gain(0);
  const lfo = k.osc('sawtooth', 11.5 * p, t, end), depth = k.gain(0.4);
  lfo.connect(depth); depth.connect(chop.gain);
  k.env(a.frequency, t, 37 * p, [[0.4, 43 * p], [dur - 0.4, 40 * p]]);
  k.env(g.gain, t, 0, [[0.25, 0.5, 'lin'], [dur - 0.65, 0.45, 'lin'], [0.4, 0, 'lin']]);
  a.connect(lp); b.connect(lp); k.chain(lp, chop, g, k.out);
  for (let at = t + 0.1; at < t + dur - 0.3; at += 0.1 * k.r.range(0.9, 1.1)) burst(k, at, { f: k.r.range(1900, 2600), q: 4, peak: 0.05, d: 0.02 });
  return end;
}

/** the flag goes up: a short call of four notes over a drum roll, the last one held */
function flag(k, t, o) {
  const s = o.size === undefined ? 0.6 : o.size, g = 0.6 + 0.4 * s;
  brass(k, t, 62, 0.11, 0.13 * g); brass(k, t + 0.13, 69, 0.11, 0.13 * g); brass(k, t + 0.26, 67, 0.07, 0.11 * g);
  let end = brass(k, t + 0.35, 74, 0.5, 0.16 * g, 2600);
  brass(k, t + 0.35, 62, 0.5, 0.08 * g, 1500);
  for (let i = 0; i < 6; i++) tap(k, t + 0.35 * Math.pow(i / 6, 0.75), 0.07 + 0.02 * i);
  drum(k, t + 0.35, 78, 0.45 * g, 0.35);
  if (s > 0.6) end = Math.max(end, cymbal(k, t + 0.2, 0.06, 0.16, 0.55));
  return end;
}

/** a realm falls: a long drop into the deep, blocks tumbling slower and slower, low brass sinking a semitone */
function collapse(k, t) {
  const dr = k.drive();
  dr.connect(k.out);
  tone(k, t, { f: 70, f1: 24, sweep: 1.6, a: 0.01, peak: 0.8, d: 2.0, out: dr });
  let end = burst(k, t, { kind: 'brown', type: 'lowpass', f: 720, f1: 100, sweep: 1.8, a: 0.03, peak: 0.5, d: 2.3 });
  burst(k, t, { type: 'lowpass', f: 2600, f1: 300, sweep: 0.3, peak: 0.6, d: 0.35, out: dr });
  let at = t + 0.15, gap = 0.09;
  for (let i = 0; i < 9; i++) {
    const f = k.r.range(60, 112);
    tone(k, at, { f, f1: f * 0.5, sweep: 0.12, peak: 0.7 - 0.055 * i, d: 0.18, out: dr });
    burst(k, at, { kind: 'brown', type: 'lowpass', f: 520, peak: 0.4 - 0.03 * i, d: 0.12 });
    at += gap; gap *= 1.17;
  }
  for (const m of [38, 41, 45]) {
    const f = mtof(m), e = t + 2.0, a = k.osc('sawtooth', f, t, e), b = k.osc('sawtooth', f * 1.004, t, e), lp = k.filter('lowpass', 420, 0.8), g = k.gain(0);
    for (const x of [a, b]) { k.env(x.frequency, t, x.frequency.value, [[0.5, x.frequency.value], [1.3, x.frequency.value * 0.944]]); x.connect(lp); }
    k.env(g.gain, t, 0, [[0.25, 0.1, 'lin'], [1.0, 0.08, 'lin'], [0.7, 0, 'lin']]);
    k.chain(lp, g, k.out);
  }
  return Math.max(end, debris(k, t + 0.3, t + 1.9, 12, 0.9));
}

/** silk in the air: a fluttering band of noise, a soft falling whoosh */
function parachute(k, t) {
  const end = t + 0.65, n = k.noise('pink', t, end), bp = k.filter('bandpass', 620, 0.8), fl = k.gain(0.7), g = k.gain(0);
  const lfo = k.osc('sine', k.r.range(11, 15), t, end), depth = k.gain(0.3);
  lfo.connect(depth); depth.connect(fl.gain);
  k.env(g.gain, t, 0, [[0.15, 0.5, 'lin'], [0.45, 0, 'exp']]);
  k.chain(n, bp, fl, g, k.out);
  burst(k, t, { f: 1800, f1: 700, sweep: 0.5, q: 2, a: 0.1, peak: 0.12, d: 0.45 });
  return end;
}

/** troops arrive: boots, a buckle, a drum */
function place(k, t, o) {
  const s = o.size === undefined ? 0.3 : o.size;
  tone(k, t, { f: 122, f1: 76, sweep: 0.08, peak: 0.45, d: 0.12 });
  burst(k, t, { kind: 'pink', type: 'lowpass', f: 390, peak: 0.5, d: 0.07 });
  burst(k, t + 0.05, { f: k.r.range(2900, 3600), q: 5, peak: 0.12, d: 0.02 });
  let end = burst(k, t + 0.11, { kind: 'pink', type: 'lowpass', f: 350, peak: 0.42, d: 0.07 });
  if (s > 0.5) { burst(k, t + 0.22, { kind: 'pink', type: 'lowpass', f: 330, peak: 0.36, d: 0.07 }); end = tap(k, t + 0.22, 0.16); }
  return end;
}

// === interface ===
function click(k, t) {
  tone(k, t, { f: 1500, f1: 900, sweep: 0.02, a: 0.001, peak: 0.2, d: 0.03 });
  burst(k, t, { f: 2600, q: 2, peak: 0.16, d: 0.012 });
  return tone(k, t, { type: 'triangle', f: 420, f1: 300, sweep: 0.03, a: 0.001, peak: 0.22, d: 0.04 });
}
function select(k, t) {
  tone(k, t, { type: 'triangle', f: 660, peak: 0.2, d: 0.09 });
  return tone(k, t + 0.055, { f: 990, peak: 0.15, d: 0.13 });
}
function error(k, t) {
  const lp = k.filter('lowpass', 520, 1);
  lp.connect(k.out);
  tone(k, t, { type: 'square', f: 123, a: 0.006, peak: 0.26, d: 0.08, out: lp });
  return tone(k, t + 0.11, { type: 'square', f: 110, a: 0.006, peak: 0.26, d: 0.11, out: lp });
}
/** dice: a rattle of bone on wood that slows down, then the outcome: o.result 'win' (two bright knocks, a third
 *  up), 'loss' (a dull low one, falling), else a plain knock; o.rounds lengthens the rattle (a blitz) */
function dice(k, t, o) {
  const n = 5 + Math.min(6, (o.rounds || 1) - 1);
  let at = t, gap = 0.028;
  for (let i = 0; i < n; i++) {
    burst(k, at, { f: k.r.range(1300, 2600), q: 6, peak: k.r.range(0.14, 0.3), d: 0.018 });
    tone(k, at, { f: k.r.range(380, 620), a: 0.001, peak: 0.12, d: 0.02 });
    at += gap * k.r.range(0.8, 1.25); gap *= 1.2;
  }
  at += 0.05;
  if (o.result === 'win') {
    burst(k, at, { f: 2100, q: 5, peak: 0.3, d: 0.02 }); burst(k, at + 0.09, { f: 2500, q: 5, peak: 0.3, d: 0.02 });
    tone(k, at, { type: 'triangle', f: 784, peak: 0.13, d: 0.2 });
    return tone(k, at + 0.09, { type: 'triangle', f: 988, peak: 0.14, d: 0.26 });
  }
  if (o.result === 'loss') {
    burst(k, at, { kind: 'pink', type: 'lowpass', f: 300, peak: 0.45, d: 0.09 });
    return tone(k, at, { f: 196, f1: 147, sweep: 0.2, peak: 0.24, d: 0.28 });
  }
  burst(k, at, { f: 1700, q: 5, peak: 0.26, d: 0.02 });
  return tone(k, at, { type: 'triangle', f: 392, peak: 0.1, d: 0.15 });
}
function flick(k, t, g = 1) {
  burst(k, t, { f: 2500, f1: 6500, sweep: 0.09, q: 1.2, a: 0.02, peak: 0.16 * g, d: 0.09 });
  return burst(k, t + 0.1, { type: 'highpass', f: 5000, peak: 0.11 * g, d: 0.012 });
}
function card(k, t) { return flick(k, t); }
function trade(k, t) {
  flick(k, t, 0.8); flick(k, t + 0.07, 0.8); flick(k, t + 0.14, 0.8);
  drum(k, t + 0.24, 82, 0.4, 0.2);
  let end = t;
  [2093, 2637, 3136, 3520, 4186].forEach((f, i) => { end = tone(k, t + 0.24 + i * 0.045, { f: f * k.r.range(0.99, 1.01), a: 0.001, peak: 0.07, d: 0.26 }); });
  return end;
}
/** your turn: a horn calls a fifth up, a drum under it */
function turn(k, t) {
  drum(k, t, 73, 0.5, 0.45);
  brass(k, t, 62, 0.2, 0.12, 1400);
  return brass(k, t + 0.22, 69, 0.5, 0.14, 1500);
}
function phase(k, t) {
  tone(k, t, { f: 880, a: 0.001, peak: 0.15, d: 0.04 }); burst(k, t, { f: 1800, q: 4, peak: 0.1, d: 0.015 });
  burst(k, t + 0.07, { f: 1500, q: 4, peak: 0.08, d: 0.015 });
  return tone(k, t + 0.07, { f: 660, a: 0.001, peak: 0.13, d: 0.05 });
}
/** a continent taken: six notes of brass over a roll, an open fifth below the last one */
function continent(k, t) {
  [[62, 0, 0.14], [65, 0.16, 0.14], [69, 0.32, 0.14], [74, 0.48, 0.27], [72, 0.78, 0.12]].forEach(([m, at, d]) => brass(k, t + at, m, d, 0.13, 2300));
  const end = brass(k, t + 0.92, 74, 0.85, 0.15, 2700);
  for (const m of [50, 57, 62]) brass(k, t + 0.92, m, 0.85, 0.07, 1300);
  for (let i = 0; i < 7; i++) drum(k, t + 0.92 * Math.pow(i / 7, 0.8), 73, 0.12 + 0.04 * i, 0.12);
  drum(k, t + 0.92, 73, 0.6, 0.6);
  cymbal(k, t + 0.6, 0.07, 0.32, 0.9);
  return end;
}
/** victory: a rising phrase that ends bright (the major third at last), chords and drums on its corners */
function victory(k, t) {
  [[62, 0, 0.27], [66, 0.3, 0.13], [69, 0.45, 0.42], [74, 0.9, 0.27], [73, 1.2, 0.13], [74, 1.35, 0.27], [78, 1.65, 0.17]].forEach(([m, at, d]) => brass(k, t + at, m, d, 0.12, 2400));
  const end = brass(k, t + 1.85, 81, 1.4, 0.13, 2900);
  [[0, [38, 45, 50], 0.8], [0.9, [43, 50, 55], 0.85], [1.85, [38, 45, 50, 54], 1.4]].forEach(([at, ms, d]) => ms.forEach(m => brass(k, t + at, m, d, 0.06, 1200)));
  for (const at of [0, 0.9, 1.65, 1.75, 1.85]) drum(k, t + at, 73, at === 1.85 ? 0.65 : 0.4, 0.5);
  cymbal(k, t + 1.55, 0.08, 0.3, 1.3);
  return end;
}
/** defeat: a slow descent in the low brass, dark, three muffled drums */
function defeat(k, t) {
  [[62, 0, 0.55], [60, 0.6, 0.27], [58, 0.9, 0.55], [57, 1.5, 0.45], [53, 2.0, 0.45]].forEach(([m, at, d]) => brass(k, t + at, m, d, 0.12, 900));
  const end = brass(k, t + 2.5, 50, 1.6, 0.13, 800);
  [[0, [38, 45, 53], 0.85], [0.9, [34, 46, 53], 1.0], [2.0, [33, 45, 49], 0.45], [2.5, [38, 45, 50], 1.6]].forEach(([at, ms, d]) => ms.forEach(m => brass(k, t + at, m, d, 0.07, 600)));
  for (const at of [0, 1.5, 2.5]) drum(k, t + at, 55, 0.6, 0.7);
  return end;
}
/** a new game: a roll that grows into one beat, horns on an open fifth */
function newgame(k, t) {
  for (let i = 0; i < 10; i++) drum(k, t + 0.7 * Math.pow(i / 10, 0.85), 73, 0.08 + 0.035 * i, 0.1);
  drum(k, t + 0.7, 73, 0.6, 0.6);
  brass(k, t + 0.7, 50, 0.8, 0.11, 1300);
  return brass(k, t + 0.7, 57, 0.8, 0.1, 1300);
}

// === ambience ===
/** a gull far off: two or three calls, each a quick rise and a longer fall, with an echo off the water */
function gull(k, t) {
  const echo = k.delay(0.19), eg = k.gain(0.3), bp = k.filter('bandpass', 2400, 1.6);
  bp.connect(k.out); bp.connect(echo); k.chain(echo, eg, k.out);
  let end = t;
  const p = pitched(k, 0.85, 1.15);
  for (let i = 0, n = k.r.int(2, 3); i < n; i++) {
    const at = t + i * k.r.range(0.28, 0.4), d = k.r.range(0.16, 0.26), e = at + d + 0.08;
    const a = k.osc('triangle', 1500 * p, at, e), b = k.osc('sine', 3000 * p, at, e), g = k.gain(0), gb = k.gain(0.3);
    for (const [x, m] of [[a, 1], [b, 2]]) k.env(x.frequency, at, 1500 * p * m, [[0.05, 2500 * p * m], [d, 1650 * p * m]]);
    k.env(g.gain, at, 0, [[0.02, 0.2, 'lin'], [d, 0, 'exp']]);
    a.connect(g); k.chain(b, gb, g); g.connect(bp);
    end = Math.max(end, e + 0.4);
  }
  return end;
}
/** thunder far away: low noise rolling in three waves */
function thunder(k, t) {
  const end = t + 3.6, n = k.noise('brown', t, end), lp = k.filter('lowpass', 190, 0.6), g = k.gain(0);
  k.env(lp.frequency, t, 220, [[3.4, 80]]);
  k.env(g.gain, t, 0, [[0.08, 0.6, 'lin'], [0.3, 0.22, 'lin'], [0.25, 0.5, 'lin'], [0.5, 0.18, 'lin'], [0.4, 0.3, 'lin'], [1.9, 0, 'lin']]);
  k.chain(n, lp, g, k.out);
  burst(k, t, { kind: 'pink', type: 'lowpass', f: 600, a: 0.01, peak: 0.12, d: 0.25 });
  return end;
}

// === table ===
export const RECIPES = {
  shot: { fn: shot, prio: 4, gap: 0.03, send: 1, gain: 0.8, about: 'a crack of high noise, a band of noise as the report, a falling triangle thump, a pink tail' },
  volley: { fn: volley, prio: 5, gap: 0.05, send: 1, gain: 0.75, about: '3 to 9 such shots, a clap first and stragglers after, each at its own pitch and strength, one shared tail' },
  cannon: { fn: cannon, prio: 6, gap: 0.05, send: 1.1, gain: 0.95, about: 'noise through a lowpass that shuts (the report), a driven sine falling 108 to 36 Hz (the thump), a brown tail' },
  tankshot: { fn: tankshot, prio: 6, gap: 0.05, send: 0.9, gain: 0.9, about: 'a harder, higher report, a driven sine 90 to 30 Hz, two squares ringing in a narrow band (the breech), a short tail' },
  shell: { fn: shell, prio: 2, gap: 0.08, send: 0.6, gain: 0.5, about: 'a narrow band of noise and a faint sine, both falling: the shell in flight' },
  impact: { fn: impact, prio: 4, gap: 0.04, send: 0.8, gain: 0.8, about: 'a low thud, a puff of dull noise, a few grains of debris' },
  explosion: { fn: explosion, prio: 7, gap: 0.06, send: 1.2, gain: 1, about: 'crack, a driven blast of noise closing down, a boom falling to 26 Hz, a rumble, debris raining; all longer and lower with size' },
  rumble: { fn: rumble, prio: 6, gap: 0.3, send: 0.6, gain: 0.8, about: 'the bed under a blitz: low brown noise swelling and sinking, a slow throb at 43 Hz' },
  distant: { fn: distant, prio: 3, gap: 0.25, send: 1.6, gain: 0.7, about: 'a battle out of sight: soft low booms and muffled pops, no crack, much room' },
  rout: { fn: rout, prio: 4, gap: 0.3, send: 1.7, gain: 0.7, about: 'two to five far cries (saws through two vowel bands, falling), loose metal ticks, feet running off' },
  march: { fn: march, prio: 3, gap: 0.3, send: 0.7, gain: 0.8, about: 'steps of many boots a little apart, a rope drum, swelling and passing' },
  vehicle: { fn: vehicle, prio: 3, gap: 0.4, send: 0.5, gain: 0.7, about: 'two low reeds chopped at piston speed, ticking track plates' },
  flag: { fn: flag, prio: 8, gap: 0.35, send: 1.2, gain: 0.85, about: 'four notes of brass (detuned saws, a filter that opens), a drum roll under them, a cymbal when big' },
  collapse: { fn: collapse, prio: 9, gap: 1, send: 1.3, gain: 1, about: 'a sine dropping 70 to 24 Hz, blocks tumbling slower and slower, low brass sinking a semitone, debris' },
  parachute: { fn: parachute, prio: 2, gap: 0.1, send: 0.4, gain: 0.6, about: 'fluttering band noise (silk), a soft falling whoosh' },
  place: { fn: place, prio: 4, gap: 0.07, send: 0.5, gain: 0.75, about: 'two or three boot stomps, a buckle click, a small drum' },
  click: { bus: 'ui', fn: click, prio: 3, gap: 0.03, gain: 0.8, about: 'a tick of noise and a falling sine over a short low knock: a stone button' },
  select: { bus: 'ui', fn: select, prio: 3, gap: 0.04, gain: 0.7, about: 'two soft notes a fifth apart' },
  error: { bus: 'ui', fn: error, prio: 5, gap: 0.2, gain: 0.8, about: 'two low muffled buzzes' },
  dice: { bus: 'ui', fn: dice, prio: 6, gap: 0.12, gain: 0.9, about: 'a slowing rattle of narrow noise knocks; then two bright knocks and a third up (won), a dull falling one (lost), or a plain knock' },
  card: { bus: 'ui', fn: card, prio: 5, gap: 0.1, gain: 0.9, about: 'a rising swish of noise and a flick' },
  trade: { bus: 'ui', fn: trade, prio: 7, gap: 0.3, gain: 0.9, about: 'three card flicks, a drum, five high sines in a row (coins)' },
  turn: { bus: 'ui', fn: turn, prio: 8, gap: 0.5, gain: 0.9, about: 'a horn calling a fifth up over a kettledrum' },
  phase: { bus: 'ui', fn: phase, prio: 4, gap: 0.1, gain: 0.8, about: 'two woodblock ticks, the second lower' },
  continent: { bus: 'ui', fn: continent, prio: 9, gap: 1, gain: 0.9, about: 'six notes of brass over a growing roll, an open fifth under the last, a cymbal' },
  victory: { bus: 'ui', fn: victory, prio: 10, gap: 2, gain: 1, about: 'a rising brass phrase ending on the major third, chords and drums on its corners, a cymbal' },
  defeat: { bus: 'ui', fn: defeat, prio: 10, gap: 2, gain: 1, about: 'a slow descent in dark low brass, three muffled drums' },
  newgame: { bus: 'ui', fn: newgame, prio: 8, gap: 1, gain: 0.8, about: 'a drum roll growing into one beat, horns on an open fifth' },
  gull: { bus: 'amb', fn: gull, prio: 2, gap: 4, gain: 0.5, about: 'two or three calls: a triangle and its octave, a quick rise and a longer fall, an echo' },
  thunder: { bus: 'amb', fn: thunder, prio: 3, gap: 20, gain: 0.8, about: 'low brown noise rolling in three waves' },
};
export const SOUNDS = Object.keys(RECIPES);
