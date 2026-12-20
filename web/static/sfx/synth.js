// The sounds: every one is built from oscillators, noise, filters and envelopes at the moment it plays. No sound files.
// A recipe: fn(kit, t, o) builds its nodes into kit.out from time t and returns the time it ends. o.size 0..1 is how
// big the thing is; kit.r varies pitch, timing, tone and tails, so no two are the same.
//
// The battle, the dice, the cards and the orchestra of the calls are computed once as samples (bake.js: pressure waves,
// bodies, grains of earth, boots, cloth, bowed and blown tones) and put together here, in other takes, places, pitches and
// times each time. The rest is layered on the spot: a transient, a body, a low thump, a tail. Interface sounds are small
// knocks of resonating bands (wood, stone, metal), not tones. The calls sound in the key of the music that plays (k.key).
//
//   blocks:    burst, tone, thump, click, ping (a resonating knock), echo, debris, horn, choir, drum, tap, cymbal
//   the older wars and the water (the cue's `v`): arrows javelin melee catapult stone ram hooves elephant mortar broadside
//              naval torpedo strafe splash oars engine landing embark surface propeller sink
//   the decisive moments: strike hit setback taken realm triumph (director.js; the older ones: flag continent victory)
//   battle:    shot volley cannon tankshot shell impact explosion rumble distant rout march flag collapse
//              parachute place bomber bombs nuke_launch nuke_flash nuke_blast
//   interface: click die dice card trade turn phase continent victory defeat newgame
//   ambience:  gull thunder
//
// RECIPES[name] = {fn, bus ('sfx' | 'ui' | 'amb'), prio (who is cut first: the lowest), gap (seconds between two of
// the same), send (how much of the room), gain, of (the sample without which it is silent), about (what it is made of)}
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

/** an oscillator with a pitch move and an attack-decay envelope */
function tone(k, t, { type = 'sine', f = 200, f1 = 0, sweep = 0.1, a = 0.002, peak = 1, d = 0.2, out = null } = {}) {
  const end = t + a + d + 0.01, o = k.osc(type, f, t, end), g = k.gain(0);
  if (f1) k.env(o.frequency, t, f, [[sweep, f1]]);
  k.env(g.gain, t, 0, [[a, peak, 'lin'], [d, 0, 'exp']]);
  k.chain(o, g, out || k.out);
  return end;
}

/** the weight of a bang: a sine that starts `punch` times higher and drops to f within `snap` s, then sinks to f1 */
function thump(k, t, { f = 60, punch = 3, snap = 0.03, f1 = 0, d = 0.4, peak = 1, out = null } = {}) {
  const end = t + d + 0.02, o = k.osc('sine', f * punch, t, end), g = k.gain(0);
  k.env(o.frequency, t, f * punch, [[snap, f], [Math.max(0.02, d - snap), f1 || f * 0.7]]);
  k.env(g.gain, t, 0, [[0.0015, peak, 'lin'], [d, 0, 'exp']]);
  k.chain(o, g, out || k.out);
  return end;
}

/** the transient: a few milliseconds of bright noise */
function click(k, t, peak = 0.5, f = 2600, d = 0.004, out = null) { return burst(k, t, { type: 'highpass', f, q: 0, a: 0.0003, peak, d, out }); }

/** a knock on something that rings: a 2 ms noise tap into a narrow band; q sets how long it rings (wood 8, stone 14, metal 40) */
function ping(k, t, { f = 1000, q = 10, peak = 0.3, kind = 'white', out = null } = {}) {
  const ring = Math.min(0.5, q / (Math.PI * f) * 7), end = t + 0.004 + ring, n = k.noise(kind, t, t + 0.006), g = k.gain(0), bp = k.filter('bandpass', f, q);
  k.env(g.gain, t, 0, [[0.0004, peak * Math.sqrt(q) * 30, 'lin'], [0.003, 0, 'lin']]);
  k.chain(n, g, bp, out || k.out);
  // the oscillator sources stop themselves; the band keeps ringing into the strip until the voice ends
  return end;
}

/** the echo off the land: what goes into the returned node comes again `time` s later, duller and quieter (and once more) */
function echo(k, time, gain = 0.25, tone_ = 1200) {
  const inp = k.gain(1), d = k.delay(time), lp = k.filter('lowpass', tone_, 0), g = k.gain(gain), d2 = k.delay(Math.min(0.95, time * 1.9)), g2 = k.gain(gain * 0.45);
  k.chain(inp, d, lp, g, k.out); k.chain(lp, d2, g2, k.out);
  return inp;
}

/** small pieces coming down: n knocks and clods between t0 and t1 */
function debris(k, t0, t1, n, g = 1) {
  let end = t0;
  for (let i = 0; i < n; i++) {
    const at = k.r.range(t0, t1), fade = 1 - 0.7 * (at - t0) / Math.max(0.01, t1 - t0);
    end = Math.max(end, k.r.chance(0.4)
      ? burst(k, at, { kind: 'pink', type: 'lowpass', f: k.r.range(350, 800), peak: 0.3 * g * fade, d: k.r.range(0.03, 0.08) })
      : ping(k, at, { f: k.r.range(500, 2800), q: k.r.range(3, 7), peak: k.r.range(0.03, 0.09) * g * fade, kind: 'pink' }));
  }
  return end;
}

/** a call's note: two horns a hair apart, written in D, sounding in the key of the music */
function horn(k, t, midi, dur, peak = 0.15, bright = 1600) {
  const m = k.key(midi), short = dur < 0.25;
  return k.note('horn', t, m, dur, peak * 4.2, { a: short ? 0.018 : 0.04, r: short ? 0.16 : 0.3, lp: bright * 2.4, grow: dur > 0.8 ? 0.75 : 1 });
}
/** a chord of the strings under a call */
function choir(k, t, notes, dur, peak = 0.12, a = 0.18) { let end = t; notes.forEach((m, i) => { end = k.note('strings', t, k.key(m), dur, peak * 4, { a, r: 0.7, pan: (i / Math.max(1, notes.length - 1) - 0.5) * 0.9 }); }); return end; }

/** a kettledrum, tuned to the key */
function drum(k, t, f = 73, peak = 0.6, d = 0.6) {
  const m = near(k.key(Math.round(69 + 12 * Math.log2(f / 440))), 34, 46);
  return k.sample('timp', t, { rate: Math.pow(2, (m - 40) / 12), gain: peak * 1.1, sec: d * 2.2, rel: 0.35 });
}

/** a rope drum's tap: the snares (a band of bright noise) over two low modes of the skin */
function tap(k, t, peak = 0.2, out = null) {
  tone(k, t, { f: 196, f1: 180, sweep: 0.04, a: 0.001, peak: peak * 0.7, d: 0.07, out });
  tone(k, t, { f: 331, a: 0.001, peak: peak * 0.35, d: 0.045, out });
  return burst(k, t, { f: 3200, q: 0.6, a: 0.0008, peak: peak * 0.8, d: k.r.range(0.05, 0.08), out });
}

/** a suspended cymbal, its crest `a` seconds after t */
function cymbal(k, t, peak = 0.06, a = 0.3) { const from = Math.max(0, 2 - a); return k.sample('swell', t, { gain: peak * 3.2, from, a: Math.min(0.25, a * 0.6) }); }

const pitched = (k, lo = 0.87, hi = 1.16) => k.r.range(lo, hi);
const sized = (o, def = 0.5) => (o.size === undefined ? def : clamp(o.size, 0, 1));

// === battle ===
// The shots, blasts, boots and the cloth are computed once (bake.js) in several takes; a recipe picks takes, places them
// side by side, staggers them and colours them. Nothing here is noise through a filter but the shell in its flight.
/** one musket; o.rifle: a rifle of a later war, shorter and harder */
function shot(k, t, o) {
  const s = sized(o);
  return k.sample('musket', t, { rate: pitched(k, 0.9, 1.1) * (o.rifle ? 1.3 : 1), gain: 0.75 + 0.25 * s, pan: k.r.range(-0.12, 0.12) });
}

/** a volley: the first rank almost together, then the line as each man is ready; near ones bright, those further along
 *  the line duller, softer and to the side. o.rifle: no ranks, every man for himself */
function volley(k, t, o) {
  // takes (the listening page): B is the default, dry; A with more of the land's answer; C fewer and heavier barrels
  const take = o.take || 'B', s = sized(o), n = take === 'C' ? Math.round(3 + s * 3) : Math.round(4 + s * 6), clap = o.rifle ? 1 : Math.ceil(n * k.r.range(0.35, 0.6)), side = k.r.chance(0.5) ? 1 : -1, pace = k.r.range(0.8, 1.25);
  let at = t, end = t;
  for (let i = 0; i < n; i++) {
    if (i) at += pace * (i < clap ? k.r.range(0.006, 0.026) : k.r.range(0.022, 0.075));
    const far = i === 0 ? 0 : k.r(), g = (i === 0 ? 0.95 : k.r.range(0.4, 0.85) * (1 - 0.45 * far)) * (take === 'C' ? 1.15 : 1);
    end = Math.max(end, k.sample('musket', at, { rate: pitched(k, 0.86, 1.14) * (take === 'C' ? 0.8 : 1) * (o.rifle ? 1.28 : 1), gain: g, pan: side * (i / n * 1.1 - 0.5) + k.r.range(-0.12, 0.12), lp: far > 0.35 ? 5200 - 3600 * far : 0, sec: i && i < n - 1 ? 0.3 : 0 }));
  }
  if (take === 'A') end = Math.max(end, k.sample('musket', t + 0.31, { rate: 0.72, gain: 0.22, lp: 900, pan: -side * 0.5 }));
  return end;
}

/** a field gun: the take at its own size, the carriage jumping back on the gravel */
function cannon(k, t, o) {
  const s = sized(o), end = k.sample('gun', t, { rate: pitched(k, 0.93, 1.09) * (1.12 - 0.2 * s), gain: 0.8 + 0.2 * s });
  k.sample('charge', t + 0.16, { gain: 0.1, sec: 0.22, from: 0.2, lp: 2600 });
  return end;
}
function tankshot(k, t, o) { const s = sized(o); return k.sample('tank', t, { rate: pitched(k, 0.93, 1.1) * (1.08 - 0.14 * s), gain: 0.8 + 0.2 * s }); }

function shell(k, t) {
  const dur = k.r.range(0.3, 0.45), p = pitched(k), out = k.filter('lowpass', 3400, 0);
  out.connect(k.out);
  for (const [f, q, g] of [[2100, 7, 1.7], [900, 2, 0.8]]) {
    const n = k.noise('pink', t, t + dur + 0.05), bp = k.filter('bandpass', f * p, q), v = k.gain(0);
    k.env(bp.frequency, t, f * p, [[dur, f * p * 0.42]]);
    k.env(v.gain, t, 0, [[dur * 0.75, g, 'lin'], [dur * 0.25, 0, 'exp']]);
    k.chain(n, bp, v, out);
  }
  return t + dur + 0.05;
}

/** a ball strikes the earth; a small one is only a thud and some soil */
function impact(k, t, o) {
  const s = sized(o, 0.4);
  return k.sample('earth', t, { rate: pitched(k, 0.92, 1.1) * (1.28 - 0.4 * s), gain: 0.45 + 0.55 * s, lp: s < 0.4 ? 2400 : 0, sec: s < 0.4 ? 0.42 : 0 });
}

/** a shell bursts: the small take, the large one, or both a moment apart */
function explosion(k, t, o) {
  const s = sized(o), p = pitched(k, 0.92, 1.1);
  let end = t;
  if (s < 0.62) end = k.sample('shellS', t, { rate: p * (1.12 - 0.35 * s), gain: 0.5 + 0.6 * s });
  if (s > 0.42) end = Math.max(end, k.sample('shellL', t, { rate: p * (1.14 - 0.2 * s), gain: s < 0.62 ? 0.35 : 0.35 + 0.65 * s }));
  if (s > 0.85) k.sample('earth', t + k.r.range(0.16, 0.24), { rate: 0.8, gain: 0.35, pan: k.r.range(-0.6, 0.6) });
  return end;
}

/** the fray behind a fight that lasts: far muskets and guns, feet, metal; it swells and goes with the fight */
function rumble(k, t, o) {
  const s = sized(o), dur = clamp(o.dur || 1.5, 0.6, 8), g = k.gain(0), lp = k.filter('lowpass', 1500 + 2200 * s, 0);
  k.env(g.gain, t, 0, [[Math.min(0.5, dur * 0.3), 0.8, 'lin'], [Math.max(0.05, dur * 0.7 - 0.5), 1, 'lin'], [Math.max(0.3, dur * 0.3), 0, 'lin']]);
  k.chain(lp, g, k.out);
  k.sample(o.old ? 'frayOld' : 'fray', t, { loop: true, sec: dur + 0.05, rate: pitched(k, 0.9, 1.08), from: k.r.range(0, 4), a: 0.02, gain: 0.9, out: lp });
  return t + dur + 0.1;
}

/** a battle beyond the horizon: what the air leaves of guns and muskets */
function distant(k, t, o) {
  const s = sized(o), n = Math.round(1 + s * 3), far = k.filter('lowpass', o.old ? 900 : 620, 0);      // o.old: a war without powder
  far.connect(k.out);
  let at = t, end = t;
  for (let i = 0; i < n; i++) { end = Math.max(end, k.sample(o.old ? 'shield' : 'gun', at, { rate: pitched(k, 0.7, 0.95), gain: k.r.range(0.5, 1), pan: k.r.range(-0.4, 0.4), out: far })); at += k.r.range(0.16, 0.5); }
  return Math.max(end, k.sample(o.old ? 'frayOld' : 'fray', t, { loop: true, sec: at - t + 0.5, a: 0.12, rel: 0.5, gain: 0.8, from: k.r.range(0, 4), lp: 1100 }));
}

/** a line breaks: they run, something is thrown away, the sound goes off to the side */
function rout(k, t, o) {
  const s = sized(o), side = k.r.chance(0.5) ? 0.45 : -0.45, lp = k.filter('lowpass', 5200, 0);
  k.env(lp.frequency, t, 5200, [[1.3, 900]]);
  lp.connect(k.out);
  const end = k.sample('flight', t, { rate: pitched(k, 0.94, 1.08), gain: 0.7 + 0.3 * s, pan: side * 0.4, out: lp });
  k.sample('earth', t + k.r.range(0.2, 0.4), { rate: 1.5, gain: 0.12, pan: side, lp: 2600 });
  for (let i = 0, at = t + k.r.range(0.1, 0.3); i < 2; i++) { ping(k, at, { f: k.r.range(1700, 2400), q: 26, peak: 0.02 }); ping(k, at, { f: k.r.range(3000, 4200), q: 34, peak: 0.012 }); at += k.r.range(0.06, 0.3); }
  return end;
}

/** a column: size below 0.5 or run: they run up to the line; else they march in, a drum with them */
function march(k, t, o) {
  const s = sized(o), run = o.run === undefined ? s < 0.5 : o.run, lp = k.filter('lowpass', 2200, 0), g = k.gain(0.55);
  k.env(lp.frequency, t, 1500, [[run ? 0.55 : 1.1, 7500]]);
  k.env(g.gain, t, 0.35, [[run ? 0.5 : 1, 1, 'lin']]);
  k.chain(lp, g, k.out);
  return k.sample(run ? 'charge' : 'steps', t, { rate: pitched(k, 0.95, 1.06), gain: 0.75 + 0.25 * s, sec: o.sec || 0, rel: 0.3, out: lp });
}

/** the flag goes up: the cloth opens in the wind, a drum, the horns' rising call in the key of the music.
 *  o.short: only the stroke, the cloth and one open fifth (the fight was skipped) */
function flag(k, t, o) {
  const s = sized(o, 0.6), g = 0.7 + 0.3 * s, h = (m, at, d, v, x) => k.note('horn', t + at, k.key(m), d, v * g, { a: 0.025, r: 0.22, ...x });
  k.sample('cloth', t, { gain: 0.5, rate: pitched(k, 0.93, 1.07) });
  k.sample('timp', t + 0.02, { rate: Math.pow(2, (near(k.key(50), 38, 49) - 40) / 12), gain: 0.28 * g });
  if (o.short) { h(50, 0.04, 0.4, 0.5); return Math.max(t + 1.4, h(57, 0.04, 0.45, 0.6)); }
  h(57, 0.1, 0.13, 0.75); h(62, 0.26, 0.2, 0.85);
  h(50, 0.5, 0.75, 0.5, { pan: -0.3, grow: 0.8 }); h(57, 0.5, 0.75, 0.5, { pan: 0.3, grow: 0.8 });
  k.sample('timp', t + 0.5, { rate: Math.pow(2, (near(k.key(50), 38, 49) - 40) / 12), gain: 0.4 * g });
  if (s > 0.6) k.sample('ruff', t + 0.38, { gain: 0.16 });
  return Math.max(t + 1.7, h(k.r.chance(0.5) ? 69 : 65, 0.5, 0.8, 0.95, { r: 0.4, grow: 0.8 }));
}
const near = (p, lo, hi) => { while (p < lo) p += 12; while (p > hi) p -= 12; return p; };

// --- the decisive moments: short and near (real guns and a ram: shots.js; the brass and the rest: punch.js) ---
const step = (o, n = 6) => clamp(o.step || 0, 0, n);
/** the click: a gun goes off (o.old: the ram strikes the gate), at once, and rolls away. A strong army, or the third blow on the
 *  same land (o.step), has a second gun behind the first */
function strike(k, t, o) {
  const s = sized(o), u = step(o), body = o.old ? 'steel' : 'blow';
  const end = k.sample(body, t, { rate: pitched(k, 0.95, 1.05) * (1.08 - 0.14 * s), gain: 0.82 + 0.18 * s });
  if (s > 0.55 || u > 1) k.sample(body, t + k.r.range(0.07, 0.11), { rate: pitched(k, 0.86, 0.94), gain: 0.3 + 0.05 * u, pan: k.r.range(-0.5, 0.5), lp: 2600, sec: 0.9, rel: 0.5 });
  return end;
}
/** a throw that cost him something: the ball comes in: a second, shorter bang and earth */
function hit(k, t, o) {
  k.sample('earth', t + 0.02, { rate: pitched(k, 0.9, 1.05), gain: 0.3, lp: 3200 });
  return k.sample(o.old ? 'steel' : 'blow', t, { rate: pitched(k, 1.04, 1.12), gain: 0.62, sec: 0.32, rel: 0.35 });
}
/** a throw that cost us more: their gun, dull and deep behind the hill */
function setback(k, t, o) { return k.sample(o.old ? 'steel' : 'blow', t, { rate: pitched(k, 0.7, 0.76), gain: 1, lp: 420, sec: 0.5, rel: 0.4 }); }

/** the piece's key, where a trumpet likes to play */
const brassKey = (k) => { const s = k.eng.tonal.shift; return s > 3 ? s - 12 : s; };
function blare(k, t, midi, dur, gain, { pan = 0, r = 0.09, lp = 0 } = {}) {
  const list = k.eng.bank.trumpet; if (!list) return t;
  let i = 0; list.forEach((z, j) => { if (Math.abs(z.root - midi) < Math.abs(list[i].root - midi)) i = j; });
  return k.sample('trumpet', t, { i, rate: Math.pow(2, (midi - list[i].root) / 12), gain, pan, sec: dur, rel: r, lp });
}
const skin = (k, t, g, rate = 1) => k.sample('field', t, { rate: rate * pitched(k, 0.96, 1.05), gain: g, pan: k.r.range(-0.2, 0.2) });
const kettle = (k, t, g, sec) => k.sample('timp', t, { rate: Math.pow(2, (near(50 + k.eng.tonal.shift, 38, 49) - 40) / 12), gain: g, sec, rel: 0.12 });
// the motifs of a conquest, in D, upwards, the last one held: [midi, when]; another one each time
const MOTIFS = [[[62, 0.06], [69, 0.15], [74, 0.26]], [[65, 0.06], [69, 0.15], [74, 0.26]], [[69, 0.06], [69, 0.14], [74, 0.25]], [[69, 0.07], [74, 0.2]]];
/** a land is taken: the blow, a flam of the drum, two or three notes of bright brass upwards; over within 0.9 s. o.brief: one
 *  follows the other: the blow and the last two notes, half a second. o.old: steel and a darker trumpet, the low drum instead of the snare */
function taken(k, t, o) {
  const s = brassKey(k), minor = k.eng.tonal.minor, n = k.eng.lastTake.motif = ((k.eng.lastTake.motif ?? Math.floor(k.r() * MOTIFS.length)) + 1) % MOTIFS.length, lp = o.old ? 3600 : 0;
  const M = o.brief ? [[n % 2 ? 69 : 67, 0.05], [74, 0.13]] : MOTIFS[n], hold = o.brief ? 0.16 : 0.3, key = (m) => m + s + (!minor && m === 65 ? 1 : 0), end = M[M.length - 1][1];
  const gun = strike(k, t, { size: o.brief ? 0.5 : 0.9, old: o.old });
  kettle(k, t + 0.002, o.brief ? 0.12 : 0.2, 0.16);
  M.forEach(([m, at], i) => { const last = i === M.length - 1; blare(k, t + at, key(m), last ? hold : 0.065, last ? 0.5 : 0.36, { pan: -0.12, r: last ? 0.14 : 0.04, lp }); });
  blare(k, t + end + 0.004, key(o.brief ? 69 : 65), hold, 0.28, { pan: 0.28, r: 0.14, lp });
  if (!o.old) { if (!o.brief) { skin(k, t + end - 0.06, 0.14); skin(k, t + end - 0.028, 0.2); k.sample('plate', t + end, { gain: 0.13, rate: pitched(k, 0.96, 1.05), sec: 0.16 }); } skin(k, t + end, 0.36); }
  else { k.sample('steel', t + end, { gain: 0.3, rate: 1.25 * pitched(k), sec: 0.12 }); kettle(k, t + end, 0.2, 0.18); }
  return Math.max(gun, t + end + hold + 0.3);
}
/** a whole continent: a roll into it, five notes, the last one a chord over the kettledrum */
function realm(k, t, o) {
  const s = brassKey(k), minor = k.eng.tonal.minor, lp = o.old ? 3800 : 0, key = (m) => m + s + (!minor && m === 65 ? 1 : 0);
  strike(k, t, { size: 1, old: o.old }); kettle(k, t, 0.22, 0.2);
  for (let i = 0; i < 6; i++) (o.old ? (at, g) => kettle(k, at, g * 0.7, 0.08) : (at, g) => skin(k, at, g))(t + 0.42 + i * 0.052, 0.1 + 0.035 * i);
  [[62, 0.1, 0.08], [69, 0.24, 0.08], [69, 0.38, 0.08], [72, 0.52, 0.16]].forEach(([m, at, d]) => { blare(k, t + at, key(m), d, 0.4, { pan: -0.15, r: 0.05, lp }); blare(k, t + at + 0.004, key({ 62: 57, 69: 65, 72: 67 }[m]), d, 0.2, { pan: 0.3, r: 0.05, lp }); });
  const at = t + 0.78;
  for (const [m, g, pan] of [[74, 0.5, -0.12], [69, 0.32, 0.3], [65, 0.28, -0.38], [62, 0.26, 0.1]]) blare(k, at + 0.003 * Math.abs(pan) * 10, key(m), 0.72, g, { pan, r: 0.3, lp });
  kettle(k, at, 0.36, 0.4); skin(k, at, o.old ? 0 : 0.42); k.sample(o.old ? 'steel' : 'plate', at, { gain: o.old ? 0.3 : 0.28, rate: o.old ? 1.2 : 0.95 });
  return k.sample('snap', at, { gain: 0.35 }) + 1.4;
}
/** the war is won: a fanfare for trumpets over the low brass; it ends in the major whatever the piece was in */
function triumph(k, t, o) {
  const s = brassKey(k), lp = o.old ? 4200 : 0, T = (at, m, d, g = 0.42, x = {}) => blare(k, t + at, m + s, d, g, { pan: -0.15, r: 0.07, lp, ...x });
  const first = [[0, 69, 0.09], [0.15, 69, 0.09], [0.3, 69, 0.09], [0.45, 74, 0.34], [0.9, 73, 0.15], [1.08, 74, 0.15], [1.26, 76, 0.15], [1.44, 78, 0.4], [1.95, 74, 0.14], [2.13, 79, 0.14]], second = [66, 66, 66, 69, 69, 69, 73, 74, 69, 74];
  first.forEach(([at, m, d], i) => { T(at, m, d); T(at + 0.005, second[i], d, 0.27, { pan: 0.3 }); });
  const E = 2.31;
  for (const [m, g, pan] of [[81, 0.42, -0.1], [78, 0.34, 0.32], [74, 0.34, -0.4], [69, 0.26, 0.12], [66, 0.22, -0.2]]) T(E + 0.004 * Math.abs(pan) * 10, m, 1.15, g, { pan, r: 0.4 });
  for (const [at, ms, d] of [[0.45, [50, 57, 62], 0.42], [0.9, [45, 52, 61], 0.5], [1.44, [50, 57, 62], 0.45], [1.95, [43, 55, 59], 0.3], [E, [38, 50, 57, 62], 1.2]]) ms.forEach((m, i) => k.note('brass', t + at, m + s, d, 0.26, { a: 0.015, r: 0.2, pan: (i - 1) * 0.35 }));
  strike(k, t, { size: 0.9, old: o.old });
  for (const [at, g] of [[0.45, 0.3], [1.44, 0.3], [1.95, 0.2], [2.13, 0.2], [E, 0.42]]) { kettle(k, t + at, g, at === E ? 0.9 : 0.3); if (!o.old) skin(k, t + at, g * 0.8); }
  if (!o.old) for (let i = 0; i < 9; i++) skin(k, t + 1.86 + i * 0.05, 0.06 + 0.02 * i);
  for (const at of [0.45, 1.44, E]) { k.sample(o.old ? 'steel' : 'plate', t + at, { gain: at === E ? 0.34 : 0.16, rate: o.old ? 1.15 : 0.92 }); k.sample('snap', t + at, { gain: 0.3 }); }
  return t + E + 1.65;
}

// --- the older wars, and the water: what the view says in the cue's `v` ---
/** many bows: the strings one after the other, the air full of shafts, the first of them striking */
function arrows(k, t, o) {
  const s = sized(o), n = Math.round(4 + 6 * s), side = k.r.chance(0.5) ? 1 : -1; let at = t, end = t;
  for (let i = 0; i < n; i++) { end = Math.max(end, k.sample('bow', at, { rate: pitched(k, 0.85, 1.18), gain: i ? k.r.range(0.35, 0.85) : 0.9, pan: side * (i / n - 0.5) + k.r.range(-0.15, 0.15) })); at += k.r.range(0.008, 0.05); }
  for (let i = 0; i < Math.round(2 + 4 * s); i++) { const h = t + k.r.range(0.34, 0.62); end = Math.max(end, k.r.chance(0.4) ? k.sample('shield', h, { rate: k.r.range(1.3, 1.8), gain: k.r.range(0.12, 0.3), pan: k.r.range(-0.6, 0.6) }) : k.sample('earth', h, { rate: k.r.range(1.8, 2.5), gain: k.r.range(0.12, 0.28), sec: 0.16, pan: k.r.range(-0.6, 0.6) })); }
  return end;
}
function javelin(k, t, o) {
  const n = Math.round(1 + 4 * sized(o)); let end = t;
  for (let i = 0, at = t; i < n; i++) { k.sample('hurl', at, { rate: pitched(k, 0.9, 1.25), gain: k.r.range(0.4, 0.8), pan: k.r.range(-0.4, 0.4) }); end = Math.max(end, k.sample(k.r.chance(0.6) ? 'shield' : 'earth', at + k.r.range(0.26, 0.36), { rate: pitched(k, 0.95, 1.3), gain: k.r.range(0.4, 0.8), sec: 0.35, pan: k.r.range(-0.4, 0.4) })); at += k.r.range(0.03, 0.11); }
  return end;
}
/** hand to hand: iron and shields in no measure */
function melee(k, t, o) {
  const s = sized(o, 0.4), n = Math.round(3 + 4 * s); let at = t, end = t;
  for (let i = 0; i < n; i++) { const iron = k.r.chance(0.55); end = Math.max(end, k.sample(iron ? 'clash' : 'shield', at, { rate: pitched(k, 0.85, 1.2), gain: (iron ? 0.34 : 0.8) * k.r.range(0.5, 1), pan: k.r.range(-0.5, 0.5) })); at += k.r.range(0.04, 0.16); }
  k.sample('charge', t, { gain: 0.2, sec: 0.5, from: k.r.range(0, 0.4) });
  return end;
}
function catapult(k, t, o) { const s = sized(o), p = pitched(k); k.sample('hurl', t + 0.07, { rate: 0.6 * p, gain: 0.7 }); return k.sample('timber', t, { rate: p * (1.1 - 0.2 * s), gain: 0.7 + 0.3 * s }); }
/** a stone comes down: wood or wall breaks under it */
function stone(k, t, o) { const s = sized(o), p = pitched(k); k.sample('timber', t + 0.015, { rate: 1.35 * p, gain: 0.35 + 0.3 * s, pan: 0.2 }); return k.sample('earth', t, { rate: 0.68 * p, gain: 0.6 + 0.4 * s }); }
/** a ram's beak goes into a ship's side */
function ram(k, t) { const p = pitched(k); k.sample('timber', t, { rate: 0.72 * p, gain: 1, pan: -0.15 }); k.sample('timber', t + 0.09, { rate: 1.2 * p, gain: 0.6, pan: 0.3 }); k.sample('earth', t, { rate: 0.6, gain: 0.5 }); return k.sample('water', t + 0.12, { rate: 0.75, gain: 0.5 }); }
function hooves(k, t, o) { const s = sized(o), lp = k.filter('lowpass', 1400, 0); k.env(lp.frequency, t, 1400, [[0.8, 7000]]); lp.connect(k.out); return k.sample('hooves', t, { rate: pitched(k, 0.94, 1.06), gain: 0.7 + 0.3 * s, a: 0.2, out: lp }); }
function elephant(k, t) { for (let i = 0; i < 4; i++) k.sample('earth', t + 0.1 + i * 0.26, { rate: 0.52, gain: 0.5, lp: 900, pan: i % 2 ? 0.15 : -0.15 }); return k.sample('trunk', t + 0.05, { rate: pitched(k, 0.88, 1.02), gain: 0.5, lp: 2600 }); }
function mortar(k, t, o) { const p = pitched(k); k.sample('timber', t, { rate: 1.5, gain: 0.2 }); return k.sample('gun', t, { rate: 1.28 * p, gain: 0.7 + 0.3 * sized(o), lp: 1500 }); }
/** a ship's side fires from bow to stern */
function broadside(k, t) { let at = t, end = t; for (let i = 0; i < 6; i++) { end = Math.max(end, k.sample('gun', at, { rate: pitched(k, 0.92, 1.12), gain: i ? k.r.range(0.45, 0.75) : 0.85, pan: -0.6 + 0.24 * i, sec: i < 5 ? 0.8 : 0, rel: 0.5 })); at += k.r.range(0.05, 0.12); } return end; }
function naval(k, t) { const p = pitched(k, 0.95, 1.05); k.sample('gun', t + 0.035, { rate: 0.86 * p, gain: 0.6, pan: 0.3 }); return k.sample('gun', t, { rate: 0.8 * p, gain: 0.9, pan: -0.2 }); }
function torpedo(k, t) { k.sample('gun', t, { rate: 1.5, gain: 0.3, lp: 500, sec: 0.4 }); return k.sample('water', t + 0.05, { rate: 0.8, gain: 0.8, lp: 2600 }); }
/** a fighter's guns: one long burst, quick and even */
function strafe(k, t, o) { const n = Math.round(6 + 5 * sized(o)); let end = t; for (let i = 0; i < n; i++) end = k.sample('musket', t + i * 0.068 + k.r.range(0, 0.005), { rate: 1.3 * pitched(k, 0.97, 1.03), gain: 0.55 * k.r.range(0.8, 1), sec: i < n - 1 ? 0.16 : 0, pan: -0.4 + 0.8 * i / n }); return end; }
function splash(k, t, o) { const s = sized(o, 0.4); return k.sample('water', t, { rate: pitched(k) * (1.2 - 0.45 * s), gain: 0.6 + 0.4 * s }); }
function rowing(k, t) { return k.sample('oars', t, { rate: pitched(k, 0.95, 1.06), gain: 0.9 }); }
function engine(k, t) { const lp = k.filter('lowpass', 900, 0), g = k.gain(0); k.env(g.gain, t, 0, [[0.3, 1, 'lin'], [1.1, 0.8, 'lin'], [0.9, 0, 'lin']]); k.chain(lp, g, k.out); k.sample('motor', t, { loop: true, sec: 2.3, rate: pitched(k, 0.95, 1.1), gain: 0.8, out: lp }); k.sample('water', t + 0.2, { rate: 0.7, gain: 0.25, lp: 1500 }); return t + 2.4; }
/** a keel on the shingle, the men over the bows */
function landing(k, t) { k.sample('water', t + 0.05, { rate: 0.9, gain: 0.4 }); k.sample('timber', t, { rate: 1.1, gain: 0.35 }); return k.sample('charge', t + 0.08, { gain: 0.8, sec: 0.9, rel: 0.3 }); }
function embark(k, t) { k.sample('water', t + 0.25, { rate: 1.25, gain: 0.25 }); k.sample('timber', t + 0.12, { rate: 1.6, gain: 0.2 }); return k.sample('charge', t, { gain: 0.7, sec: 0.8, rel: 0.3 }); }
/** a ship goes down: her ribs break, the water closes over her (a bang, if there was one, has its own sound) */
function sink(k, t) {
  for (const [d, r, g, p] of [[0, 0.62, 0.8, -0.2], [0.17, 0.9, 0.4, 0.3], [0.42, 0.55, 0.5, 0]]) k.sample('timber', t + d, { rate: r * pitched(k, 0.94, 1.06), gain: g, pan: p });
  k.sample('water', t + 0.12, { rate: 0.62, gain: 0.8 }); k.sample('water', t + 0.5, { rate: 0.85, gain: 0.4, pan: 0.35 });
  return k.sample('water', t + 0.8, { rate: 0.48, gain: 0.5, lp: 1300 });
}
/** a submarine comes up: air blown through the tanks, the sea running off her back */
function surface(k, t) {
  const end = burst(k, t, { kind: 'pink', f: 2600, f1: 1100, sweep: 1, q: 0.6, a: 0.18, peak: 0.5, d: 1 });
  k.sample('water', t + 0.08, { rate: 0.55, gain: 0.7, a: 0.1, lp: 2400 }); k.sample('water', t + 0.45, { rate: 0.9, gain: 0.35, pan: 0.3 });
  return end;
}
/** a fighter going over: the propeller's and the engine's notes beat, rise to the ear and drop behind it */
function propeller(k, t) {
  const dur = 1.5, end = t + dur + 0.05, p = pitched(k, 0.92, 1.1), lp = k.filter('lowpass', 700, 0.5), dr = k.drive(), g = k.gain(0), chop = k.gain(0.75);
  for (const [f, v] of [[92, 0.34], [138.5, 0.3], [185, 0.2], [279, 0.12]]) { const o = k.osc('sawtooth', f * p, t, end), x = k.gain(v); k.env(o.frequency, t, f * p * 1.12, [[dur * 0.42, f * p * 1.09], [dur * 0.2, f * p * 0.9], [dur * 0.38, f * p * 0.86]]); k.chain(o, x, dr); }
  const w = k.osc('sine', 46 * p, t, end), wd = k.gain(0.25); k.chain(w, wd); wd.connect(chop.gain);
  k.chain(k.noise('pink', t, end), k.filter('bandpass', 900, 0.7), k.gain(0.5), lp);
  k.env(lp.frequency, t, 600, [[dur * 0.45, 3600], [dur * 0.55, 420]]);
  k.env(g.gain, t, 0, [[dur * 0.45, 0.5, 'exp'], [dur * 0.55, 0, 'exp']]);
  k.chain(dr, chop, lp, g, k.out);
  return end;
}

/** a realm falls: the ground gives way, stones tumble slower and slower, low brass sinks a semitone, rubble */
function collapse(k, t) {
  let end = k.sample('shellL', t, { rate: 0.66, gain: 0.8, a: 0.02 }), at = t + 0.2, gap = 0.1;
  for (let i = 0; i < 8; i++) { end = Math.max(end, k.sample('earth', at, { rate: k.r.range(0.55, 0.85), gain: 0.6 - 0.05 * i, pan: k.r.range(-0.5, 0.5) })); at += gap; gap *= 1.2; }
  for (const [m, p] of [[38, -0.3], [45, 0.3], [50, 0]]) { const x = k.key(m); k.note('brass', t + 0.15, x, 1, 0.5, { a: 0.2, r: 0.3, pan: p }); end = Math.max(end, k.note('brass', t + 1.15, x - 1, 1, 0.42, { a: 0.12, r: 0.7, pan: p })); }
  return end;
}

/** silk in the air: a fluttering band of noise, a soft falling whoosh */
function parachute(k, t) {
  const end = t + 0.65, n = k.noise('pink', t, end), bp = k.filter('bandpass', 700, 0.8), fl = k.gain(0.7), g = k.gain(0);
  const lfo = k.osc('sine', k.r.range(11, 15), t, end), depth = k.gain(0.3);
  lfo.connect(depth); depth.connect(fl.gain);
  k.env(g.gain, t, 0, [[0.15, 1.6, 'lin'], [0.45, 0, 'exp']]);
  k.chain(n, bp, fl, g, k.out);
  burst(k, t, { kind: 'pink', f: 1800, f1: 700, sweep: 0.5, q: 2, a: 0.1, peak: 0.5, d: 0.45 });
  return end;
}

/** troops arrive: boots on the ground, a buckle, a small drum */
function place(k, t, o) {
  const s = sized(o, 0.3), take = o.take || 'A';
  // takes: A boots, a buckle, a drum; B only the rope drum (two taps, three when many arrive); C one heavy crate set down, cloth
  if (take === 'B') { tap(k, t, 0.5); const e = tap(k, t + 0.12, 0.36); return (s > 0.5 ? tap(k, t + 0.24, 0.45) : e) + 0.05; }
  if (take === 'C') {
    thump(k, t, { f: 78, punch: 2, snap: 0.02, d: 0.16, peak: 0.36 });
    burst(k, t, { kind: 'pink', type: 'lowpass', f: 420, q: 0, peak: 1, d: 0.08 }); ping(k, t, { f: 520, q: 6, peak: 0.03, kind: 'pink' });
    return burst(k, t + 0.05, { kind: 'pink', f: 900, f1: 500, sweep: 0.2, q: 0.8, a: 0.04, peak: 0.3, d: 0.22 }) + 0.05;
  }
  const end = k.sample('charge', t, { rate: pitched(k, 0.94, 1.08), gain: 0.7 + 0.3 * s, from: 0.045, sec: 0.3 + 0.32 * s, rel: 0.14 });
  k.sample('field', t + 0.01, { gain: 0.16 + 0.1 * s, rate: 0.72, lp: 1400 });
  if (s > 0.5) k.sample('field', t + 0.2, { gain: 0.18, rate: 0.72, lp: 1700 });
  return end;
}

/** bombers overhead: two propeller notes beating against each other, passing from one side, sinking in pitch */
function bomber(k, t, o) {
  const s = sized(o), dur = 3 + 1.5 * s, end = t + dur + 0.1, p = pitched(k, 0.92, 1.08), lp = k.filter('lowpass', 520, 1), g = k.gain(0);
  for (const f of [96, 99.5, 147]) { const x = k.osc('sawtooth', f * p, t, end); k.env(x.frequency, t, f * p * 1.07, [[dur, f * p * 0.9]]); k.chain(x, lp); }
  k.chain(k.noise('pink', t, end), k.filter('bandpass', 300, 0.7), k.gain(1.2), lp);
  k.env(g.gain, t, 0, [[dur * 0.45, 0.2, 'lin'], [dur * 0.55, 0, 'lin']]);
  k.chain(lp, g, k.out);
  return end;
}

/** bombs coming down: three whistles falling, one after the other */
function bombs(k, t, o) {
  const n = 2 + Math.round(sized(o) * 3);
  let end = t;
  for (let i = 0; i < n; i++) {
    const at = t + i * k.r.range(0.14, 0.24), dur = k.r.range(0.6, 0.85), p = pitched(k), x = k.osc('sine', 1700 * p, at, at + dur + 0.05), g = k.gain(0);
    k.env(x.frequency, at, 1700 * p, [[dur, 620 * p]]);
    k.env(g.gain, at, 0, [[dur * 0.8, 0.07, 'lin'], [dur * 0.2, 0, 'lin']]);
    k.chain(x, g, k.out);
    const nz = k.noise('pink', at, at + dur + 0.05), bp = k.filter('bandpass', 1900 * p, 6), ng = k.gain(0);
    k.env(bp.frequency, at, 1900 * p, [[dur, 700 * p]]);
    k.env(ng.gain, at, 0, [[dur * 0.8, 1.2, 'lin'], [dur * 0.2, 0, 'lin']]);
    k.chain(nz, bp, ng, k.out);
    end = Math.max(end, at + dur + 0.05);
  }
  return end;
}

/** the launch, far away: a roar that rises and thins out as the rocket climbs */
function nukeLaunch(k, t) {
  const dur = 2.8, end = t + dur + 0.1, n = k.noise('brown', t, end), bp = k.filter('bandpass', 140, 0.6), g = k.gain(0);
  k.env(bp.frequency, t, 140, [[dur, 700]]);
  k.env(g.gain, t, 0, [[0.25, 2.2, 'lin'], [dur * 0.5, 1.4, 'lin'], [dur * 0.5 - 0.25, 0, 'lin']]);
  k.chain(n, bp, g, k.out);
  const n2 = k.noise('pink', t, end), hp = k.filter('bandpass', 2200, 0.7), g2 = k.gain(0);
  k.env(g2.gain, t, 0, [[0.1, 0.5, 'lin'], [dur * 0.6, 0.12, 'lin'], [dur * 0.4 - 0.1, 0, 'lin']]);
  k.chain(n2, hp, g2, k.out);
  thump(k, t, { f: 60, punch: 2, snap: 0.05, d: 0.6, peak: 0.5 });
  return end;
}

/** the flash: no bang yet, only the air being drawn in (a soft band of noise that rises and is cut off) */
function nukeFlash(k, t) {
  const n = k.noise('pink', t, t + 1.0), bp = k.filter('bandpass', 400, 1.2), g = k.gain(0);
  k.env(bp.frequency, t, 400, [[0.9, 3200]]);
  k.env(g.gain, t, 0, [[0.85, 0.9, 'lin'], [0.05, 0, 'lin']]);
  k.chain(n, bp, g, k.out);
  return t + 1.0;
}

/** the blast: one hard crack, a very low boom that sinks for seconds, the body of the fire, then a rumble that rolls
 *  in waves for ten seconds; the limiter holds its peak */
function nukeBlast(k, t) {
  const dr = k.drive(), slap = echo(k, 0.42, 0.35, 500);
  dr.connect(k.out);
  click(k, t, 0.9, 1800, 0.008);
  k.sample('shellL', t, { rate: 0.6, gain: 0.9 }); k.sample('gun', t, { rate: 0.55, gain: 0.5 });
  burst(k, t, { kind: 'pink', f: 1500, f1: 400, sweep: 0.15, q: 0.6, peak: 1.6, d: 0.2, out: dr });
  for (const dest of [dr, slap]) burst(k, t, { kind: 'pink', type: 'lowpass', f: 2400, f1: 150, sweep: 1.2, q: 1, peak: 1.6, d: 1.8, out: dest });
  burst(k, t, { kind: 'pink', f: 300, q: 1, peak: 2, d: 0.9, out: dr });
  thump(k, t, { f: 50, punch: 3.5, snap: 0.07, f1: 26, d: 3.2, peak: 0.6, out: dr });
  tone(k, t, { f: 34, f1: 27, sweep: 4, a: 0.05, peak: 0.22, d: 4.5 });
  // the rolling tail: dull noise whose level comes and goes, sinking
  const end = t + 11, n = k.noise('brown', t, end), lp = k.filter('lowpass', 600, 0), g = k.gain(0), n2 = k.noise('pink', t, end), bp = k.filter('bandpass', 320, 0.6), g2 = k.gain(1.3);
  k.env(lp.frequency, t, 1100, [[9, 140]]);
  const stages = [[0.08, 1, 'lin']];
  let left = 10.4, v = 1;
  while (left > 0.5) { const d = k.r.range(0.45, 0.9); v *= k.r.range(0.72, 0.9); stages.push([d * 0.45, v * k.r.range(0.45, 0.65), 'lin'], [d * 0.55, v, 'lin']); left -= d; }
  stages.push([Math.max(0.3, left), 0, 'lin']);
  k.env(g.gain, t, 0, stages);
  k.chain(n, lp, g, k.out); k.chain(n2, bp, g2, g);
  debris(k, t + 0.6, t + 4, 22, 1.2);
  return end;
}

// === interface ===
// small things on a table: wood, stone, bone, paper, a coin. Short, soft, each a little different every time.
function uiClick(k, t) {
  const p = pitched(k, 0.95, 1.05);
  // A boxwood token set down: the rim, two modes of the little disc, the board, and the other edge a moment later.
  ping(k, t, { f: 1280 * p, q: 6, peak: 0.026 });
  tone(k, t, { f: 811 * p, a: 0.0007, peak: 0.075, d: 0.034 });
  tone(k, t + 0.002, { f: 372 * p, a: 0.001, peak: 0.11, d: 0.06 });
  ping(k, t + 0.021 * p, { f: 1610 * p, q: 7, peak: 0.011 });
  return burst(k, t + 0.003, { kind: 'pink', type: 'bandpass', f: 420, q: 0.8, peak: 0.3, d: 0.05 });
}
/** one die thrown on the board: it lands, hops and lies, all within 0.16 s; dry, because the next one follows at once */
function die(k, t, o) {
  const soft = o.take === 'B';
  return k.sample('dieT', t, { rate: pitched(k, 0.9, 1.13) * (soft ? 0.72 : 1), gain: (0.72 + 0.28 * sized(o)) * k.r.range(0.85, 1), pan: k.r.range(-0.28, 0.28), lp: soft ? 1800 : 0 });
}
/** a throw that is not seen: a short shake in the hand, then two dice fall; won: a coin's small ring, lost: a dull knock.
 *  o.rattle 0: only how it ended */
function dice(k, t, o) {
  // takes: A bone on wood; B a leather cup on felt (duller, lower); C no shake at all, only the fall
  const take = o.take || 'A', soft = take === 'B', one = (at, g, rate = 1) => k.sample('dieT', at, { rate: rate * pitched(k, 0.92, 1.1) * (soft ? 0.72 : 1), gain: g, pan: k.r.range(-0.25, 0.25), lp: soft ? 1800 : 0 });
  let at = t, end = t;
  if (o.rattle !== 0 && take !== 'C') { for (let i = 0; i < 4; i++) { k.sample('dieT', at, { rate: k.r.range(1.15, 1.4) * (soft ? 0.75 : 1), gain: k.r.range(0.16, 0.3), sec: 0.03, rel: 0.02, pan: k.r.range(-0.15, 0.15) }); at += k.r.range(0.035, 0.055); } at += 0.04; }
  if (o.rattle !== 0) { one(at, 0.8); end = one(at + k.r.range(0.05, 0.08), 0.95); at += 0.1; }
  if (o.result === 'win' && !soft) { ping(k, at + 0.05, { f: 3150 * pitched(k, 0.97, 1.03), q: 45, peak: 0.009 }); return Math.max(end, ping(k, at + 0.05, { f: 4720, q: 50, peak: 0.005 })) + 0.05; }
  if (o.result === 'loss') { tone(k, at, { f: 172, f1: 130, sweep: 0.05, peak: 0.17, d: 0.1 }); return Math.max(end, burst(k, at, { kind: 'pink', type: 'lowpass', f: 420, q: 0, peak: 0.5, d: 0.05 })) + 0.03; }
  return Math.max(end, o.rattle === 0 ? one(at, 0.7) : end) + 0.02;
}
/** a card: the fibres brushing past, the edge on the table */
function flick(k, t, g = 1) { return k.sample('paper', t, { rate: pitched(k, 0.92, 1.1), gain: g }); }
function card(k, t) { return flick(k, t) + 0.03; }
/** coins: each a pair of high modes that ring for a moment */
function coin(k, t, v = 1) {
  const p = pitched(k, 0.85, 1.2);
  ping(k, t, { f: 3300 * p, q: 55, peak: 0.009 * v }); ping(k, t, { f: 5100 * p, q: 60, peak: 0.006 * v });
  ping(k, t, { f: 1500 * p, q: 8, peak: 0.016 * v });
  return tone(k, t, { f: 2210 * p, a: 0.001, peak: 0.038 * v, d: 0.14 });
}
function trade(k, t) {
  flick(k, t, 0.8); flick(k, t + 0.08, 0.8); flick(k, t + 0.16, 0.8);
  drum(k, t + 0.27, 87, 0.3, 0.3);
  let end = t;
  for (let i = 0, at = t + 0.27; i < 5; i++) { end = coin(k, at, 1 - 0.1 * i); at += k.r.range(0.035, 0.08); }
  return end + 0.1;
}
/** The rising fourth of the watch call, answered by a struck string. */
function turn(k, t) {
  drum(k, t, 73, 0.22, 0.44);
  horn(k, t, 50, 0.68, 0.065, 770);
  horn(k, t, 57, 0.18, 0.105, 1050);
  tone(k, t + 0.245, { f: mtof(k.key(74)), peak: 0.061, d: 0.48 });
  return horn(k, t + 0.24, 62, 0.5, 0.12, 1250);
}
function phase(k, t) {
  const p = pitched(k, 0.995, 1.005);
  ping(k, t, { f: 940, q: 7, peak: 0.017 });
  tone(k, t, { f: mtof(k.key(62)) * p, peak: 0.067, d: 0.19 });
  tone(k, t, { f: mtof(k.key(81)) * p, peak: 0.022, d: 0.077 });
  return tone(k, t + 0.023, { f: mtof(k.key(69)) * p, peak: 0.037, d: 0.22 });
}
/** a continent taken: six notes of brass over a roll, an open fifth below the last one */
function continent(k, t) {
  [[57, 0, 0.18], [62, 0.2, 0.1], [65, 0.32, 0.14], [69, 0.48, 0.27], [72, 0.78, 0.12]].forEach(([m, at, d]) => horn(k, t + at, m, d, 0.2, 1700));
  const end = horn(k, t + 0.92, 74, 0.9, 0.22, 2100);
  choir(k, t + 0.92, [50, 57, 62, 69], 1.1, 0.1, 0.06);
  for (let i = 0; i < 7; i++) drum(k, t + 0.92 * Math.pow(i / 7, 0.8), 73, 0.08 + 0.03 * i, 0.15);
  drum(k, t + 0.92, 73, 0.45, 0.7);
  cymbal(k, t + 0.35, 0.05, 0.57);
  return end;
}
/** victory: the rising phrase of the horns, the strings' chords moving under it to a bright close, drums on its corners */
function victory(k, t) {
  [[57, 0, 0.27], [62, 0.3, 0.13], [69, 0.45, 0.42], [67, 0.9, 0.27], [71, 1.2, 0.13], [69, 1.35, 0.27], [73, 1.65, 0.17]].forEach(([m, at, d]) => horn(k, t + at, m, d, 0.19, 1900));
  let end = horn(k, t + 1.85, 74, 1.9, 0.2, 2100); horn(k, t + 1.85, 66, 1.9, 0.13, 1600);
  [[0, [50, 57, 62], 0.9], [0.9, [55, 59, 67], 0.9], [1.85, [50, 57, 62, 66], 2.1]].forEach(([at, ms, d]) => { end = Math.max(end, choir(k, t + at, ms, d, 0.1, 0.12)); });
  for (const [m, at, d] of [[38, 0, 0.8], [43, 0.9, 0.85], [38, 1.85, 2]]) k.note('brass', t + at, k.key(m), d, 0.34, { a: 0.05, r: 0.4, grow: 0.7 });
  for (const at of [0, 0.9, 1.65, 1.75, 1.85]) drum(k, t + at, 73, at === 1.85 ? 0.6 : 0.36, 0.6);
  cymbal(k, t + 0.9, 0.07, 0.95);
  return end;
}
/** defeat: the watch call sinks into the low brass over slow strings, three muffled drums, the last chord left open */
function defeat(k, t) {
  [[57, 0, 0.55], [62, 0.6, 0.27], [58, 0.9, 0.55], [53, 1.5, 0.45], [52, 2.0, 0.45]].forEach(([m, at, d]) => horn(k, t + at, m, d, 0.17, 800));
  let end = horn(k, t + 2.5, 50, 1.9, 0.2, 700);
  [[0, [50, 57, 65], 0.85], [0.9, [46, 58, 62], 1.05], [2.0, [45, 52, 61], 0.45], [2.5, [45, 50, 57], 2.2]].forEach(([at, ms, d]) => { end = Math.max(end, choir(k, t + at, ms, d, 0.1, 0.2)); });
  k.note('brass', t + 2.5, k.key(38), 1.9, 0.3, { a: 0.2, r: 0.7, grow: 0.6 });
  for (const at of [0, 1.5, 2.5]) drum(k, t + at, 58, 0.5, 0.9);
  return end;
}
/** a new game: a roll that grows into one beat, horns on an open fifth */
function newgame(k, t) {
  for (let i = 0; i < 10; i++) drum(k, t + 0.7 * Math.pow(i / 10, 0.85), 73, 0.06 + 0.025 * i, 0.12);
  drum(k, t + 0.7, 73, 0.45, 0.7);
  horn(k, t + 0.22, 57, 0.41, 0.11, 950);
  horn(k, t + 0.7, 62, 0.85, 0.16, 1100);
  return horn(k, t + 0.7, 57, 0.85, 0.15, 1100);
}

// === ambience ===
/** a gull far off: two or three calls, each a quick rise and a longer fall, breathy, with an echo off the water */
function gull(k, t) {
  const delayed = k.delay(0.19), eg = k.gain(0.3), bp = k.filter('bandpass', 2200, 1.4);
  bp.connect(k.out); bp.connect(delayed); k.chain(delayed, eg, k.out);
  let end = t;
  const p = pitched(k, 0.85, 1.15);
  for (let i = 0, n = k.r.int(2, 3); i < n; i++) {
    const at = t + i * k.r.range(0.28, 0.4), d = k.r.range(0.16, 0.26), e = at + d + 0.08;
    const a = k.osc('strings', 1400 * p, at, e), g = k.gain(0);
    k.env(a.frequency, at, 1400 * p, [[0.05, 2300 * p], [d, 1550 * p]]);
    k.env(g.gain, at, 0, [[0.03, 0.4, 'lin'], [d, 0, 'exp']]);
    k.chain(a, g, bp);
    burst(k, at, { kind: 'pink', f: 2400 * p, q: 3, a: 0.03, peak: 0.25, d, out: bp });
    end = Math.max(end, e + 0.4);
  }
  return end;
}
/** thunder far away: low noise rolling in three waves */
function thunder(k, t) {
  const end = t + 3.6, n = k.noise('brown', t, end), lp = k.filter('lowpass', 420, 0), g = k.gain(0);
  k.env(lp.frequency, t, 500, [[3.4, 130]]);
  k.env(g.gain, t, 0, [[0.08, 1.3, 'lin'], [0.3, 0.5, 'lin'], [0.25, 1.1, 'lin'], [0.5, 0.4, 'lin'], [0.4, 0.65, 'lin'], [1.9, 0, 'lin']]);
  k.chain(n, lp, g, k.out);
  burst(k, t, { kind: 'pink', type: 'lowpass', f: 900, q: 0, a: 0.01, peak: 0.4, d: 0.25 });
  return end;
}

// === table ===
// gain: set from the offline renders so that each sound lands on its loudness (render.mjs, TARGETS in scenes.js)
export const RECIPES = {
  shot: { fn: shot, of: 'musket', prio: 4, gap: 0.03, send: 1, gain: 0.62, about: 'eine Muskete: Druckwelle von einer Millisekunde, der Pulverschlag, die Brust bei 130 Hz, der Boden als Spiegel, die Antwort der Landschaft' },
  volley: { fn: volley, of: 'musket', prio: 5, gap: 0.05, send: 1, gain: 0.57, about: '4 bis 10 Musketen: das erste Glied fast zugleich, dann Mann für Mann; die nahen hell, die entfernten dumpfer und seitlich; jede in anderer Aufnahme und Tonlage' },
  cannon: { fn: cannon, of: 'gun', prio: 6, gap: 0.05, send: 1.1, gain: 0.67, about: 'Druckwelle, ein Körper, der sich von 2 kHz auf 90 Hz schließt, ein Stoß bei 45 Hz, drei späte Echos, langes Rollen; die Lafette springt zurück' },
  tankshot: { fn: tankshot, of: 'tank', prio: 6, gap: 0.05, send: 0.9, gain: 0.64, about: 'kürzer und härter als das Geschütz, der Verschluss klingt nach' },
  shell: { fn: shell, prio: 2, gap: 0.08, send: 0.6, gain: 0.50, about: 'ein schmales Rauschband, das fällt: die Granate im Flug' },
  impact: { fn: impact, of: 'earth', prio: 4, gap: 0.04, send: 0.8, gain: 0.69, about: 'ein Schlag in die Erde, dann fallen Steine und Krumen' },
  explosion: { fn: explosion, of: 'shellS', prio: 7, gap: 0.06, send: 1.2, gain: 0.67, about: 'Druckwelle, Feuerball in zwei Stößen, der Boden bei 35 Hz, links und rechts verschieden: Grollen, Echo, herabregnende Erde; klein, groß oder beides' },
  rumble: { fn: rumble, of: 'fray', prio: 6, gap: 0.3, send: 0.6, gain: 0.99, about: 'das Getümmel hinter dem Gefecht: ferne Musketen und Geschütze, Füße, Metall; es kommt und geht mit dem Kampf' },
  distant: { fn: distant, of: 'gun', prio: 3, gap: 0.25, send: 1.6, gain: 0.19, about: 'ein Gefecht hinter dem Horizont: was die Luft von Geschützen und Musketen übrig lässt' },
  rout: { fn: rout, of: 'flight', prio: 4, gap: 0.3, send: 1.7, gain: 0.33, about: 'sie laufen: Stiefel auf Kies, die sich entfernen, Riemen, ein weggeworfenes Eisen' },
  march: { fn: march, of: 'steps', prio: 3, gap: 0.3, send: 0.7, gain: 0.48, about: 'zwölf Mann im Schritt (Ferse, Sohle, Kies, Riemen, Schnallen) mit leiser Trommel, oder zehn im Laufschritt; kommt näher' },
  flag: { fn: flag, of: 'cloth', prio: 8, gap: 0.35, send: 1.2, gain: 0.54, about: 'das Tuch schlägt im Wind, eine Pauke, der steigende Ruf der Hörner in der Tonart der Musik' },
  collapse: { fn: collapse, of: 'shellL', prio: 9, gap: 1, send: 1.3, gain: 0.52, about: 'der Boden gibt nach, Steinblöcke stürzen immer langsamer, tiefes Blech sinkt einen Halbton' },
  strike: { fn: strike, of: 'blow', prio: 9, gap: 0.05, dry: true, gain: 0.7, about: 'der Klick: ein Kanonenschuss, eine echte Aufnahme, der ausrollt; vor dem Pulver der Rammbock am Tor; eine starke Armee und jeder dritte Schlag auf dasselbe Land hat ein zweites Geschütz' },
  hit: { fn: hit, of: 'blow', prio: 8, gap: 0.05, dry: true, gain: 0.35, about: 'der Wurf hat getroffen: der kurze Einschlag und Erde' },
  setback: { fn: setback, of: 'thud', prio: 8, gap: 0.05, dry: true, gain: 0.46, about: 'eigene Verluste: das Geschütz der anderen, dumpf hinter dem Hügel' },
  taken: { bus: 'ui', fn: taken, of: 'trumpet', prio: 9, gap: 0.15, send: 0.5, gain: 0.64, about: 'ein Land ist genommen: der Schlag, ein Vorschlag der Trommel, zwei oder drei helle Trompetentöne aufwärts in der Tonart des Stücks; folgt eins aufs andere, nur die letzten zwei' },
  realm: { bus: 'ui', fn: realm, of: 'trumpet', prio: 10, gap: 1, send: 0.7, gain: 0.66, about: 'ein ganzer Kontinent: ein Wirbel hinein, fünf Töne, der letzte als Akkord über der Pauke' },
  triumph: { bus: 'ui', fn: triumph, of: 'trumpet', prio: 10, gap: 2, send: 0.8, gain: 0.62, about: 'die Partie ist gewonnen: eine Fanfare für Trompeten über tiefem Blech, vier Sekunden, am Ende Dur' },
  arrows: { fn: arrows, of: 'bow', prio: 5, gap: 0.05, send: 0.8, gain: 0.44, about: 'Bogensehnen schlagen an, die Luft voll Schäfte, die ersten treffen Schilde und Erde' },
  javelin: { fn: javelin, of: 'hurl', prio: 5, gap: 0.05, send: 0.8, gain: 0.42, about: 'geworfene Speere: Luft, dann Holz oder Erde' },
  melee: { fn: melee, of: 'clash', prio: 5, gap: 0.08, send: 0.8, gain: 0.78, about: 'Eisen auf Eisen, Schläge auf Schilde, Füße' },
  catapult: { fn: catapult, of: 'timber', prio: 6, gap: 0.1, send: 1, gain: 0.45, about: 'der Wurfarm schlägt an den Balken, Seile ächzen, der Stein ist in der Luft' },
  stone: { fn: stone, of: 'timber', prio: 6, gap: 0.08, send: 1, gain: 0.51, about: 'ein Stein schlägt ein, Holz bricht' },
  ram: { fn: ram, of: 'timber', prio: 7, gap: 0.3, send: 1, gain: 0.60, about: 'ein Rammsporn fährt in eine Bordwand' },
  hooves: { fn: hooves, of: 'hooves', prio: 4, gap: 0.4, send: 0.7, gain: 0.63, about: 'sechs Pferde im Galopp, Geschirr' },
  elephant: { fn: elephant, of: 'trunk', prio: 6, gap: 1, send: 1.3, gain: 0.26, about: 'schwere Tritte, ein heiserer Ruf aus der Ferne' },
  mortar: { fn: mortar, of: 'gun', prio: 6, gap: 0.1, send: 1.1, gain: 0.7, about: 'ein hohler, steiler Abschuss' },
  broadside: { fn: broadside, of: 'gun', prio: 8, gap: 0.4, send: 1.2, gain: 0.75, about: 'sechs Geschütze vom Bug zum Heck' },
  naval: { fn: naval, of: 'gun', prio: 7, gap: 0.2, send: 1.2, gain: 0.73, about: 'zwei schwere Schiffsgeschütze kurz nacheinander' },
  torpedo: { fn: torpedo, of: 'water', prio: 5, gap: 0.3, send: 0.7, gain: 0.34, about: 'ein dumpfer Ausstoß unter Wasser' },
  strafe: { fn: strafe, of: 'musket', prio: 5, gap: 0.3, send: 0.8, gain: 0.62, about: 'ein langer Feuerstoß aus der Luft' },
  splash: { fn: splash, of: 'water', prio: 4, gap: 0.08, send: 0.6, gain: 0.36, about: 'ein Schlag ins Wasser, Tropfen fallen zurück' },
  oars: { fn: rowing, of: 'oars', prio: 3, gap: 0.8, send: 0.6, gain: 0.34, about: 'zwei Ruderschläge: Holz an den Dollen, Blätter im Wasser' },
  engine: { fn: engine, of: 'motor', prio: 3, gap: 1, send: 0.6, gain: 0.4, about: 'der Diesel eines Landungsboots' },
  landing: { fn: landing, of: 'water', prio: 5, gap: 0.3, send: 0.7, gain: 0.39, about: 'der Kiel auf dem Kies, Männer springen an Land' },
  embark: { fn: embark, of: 'charge', prio: 4, gap: 0.5, send: 0.6, gain: 0.40, about: 'Männer laufen über die Planken ins Boot' },
  surface: { fn: surface, of: 'water', prio: 5, gap: 0.5, send: 0.6, gain: 0.37, about: 'ein U-Boot taucht auf: Luft in den Tanks, Wasser läuft ab' },
  propeller: { fn: propeller, prio: 5, gap: 0.4, send: 0.7, gain: 0.38, about: 'ein Jäger fliegt über die Linie: Propeller und Motor schweben gegeneinander, steigen und fallen ab' },
  sink: { fn: sink, of: 'water', prio: 8, gap: 0.5, send: 1.2, gain: 0.43, about: 'die Spanten brechen, Wasser schließt sich' },
  parachute: { fn: parachute, prio: 2, gap: 0.1, send: 0.4, gain: 0.47, about: 'flatternde Seide, ein weiches fallendes Rauschen' },
  place: { fn: place, of: 'charge', prio: 4, gap: 0.07, send: 0.5, gain: 0.29, about: 'zwei oder drei Schritte eines Trupps mit Gepäck, eine gedämpfte Trommel' },
  bomber: { fn: bomber, prio: 5, gap: 1, send: 0.8, gain: 0.25, about: 'Propeller: drei tiefe Stimmen, die gegeneinander schweben, kommen und sinken' },
  bombs: { fn: bombs, prio: 5, gap: 0.3, send: 0.7, gain: 0.50, about: 'zwei bis fünf fallende Pfeiftöne nacheinander' },
  nuke_launch: { fn: nukeLaunch, prio: 9, gap: 2, send: 1.5, gain: 0.19, about: 'ein fernes Röhren, das steigt und dünner wird' },
  nuke_flash: { fn: nukeFlash, prio: 9, gap: 2, send: 0.5, gain: 0.6, about: 'kein Knall: nur Luft, die eingesogen wird, dann Stille' },
  nuke_blast: { fn: nukeBlast, prio: 10, gap: 4, send: 1.6, gain: 1.87, about: 'ein harter Schlag, ein sehr tiefer Stoß, der sekundenlang sinkt, dann ein Grollen, das zehn Sekunden in Wellen ausrollt' },
  click: { bus: 'ui', fn: uiClick, prio: 3, gap: 0.03, send: 0.5, gain: 2.13, about: 'ein kurzes Klopfen auf Holz' },
  die: { bus: 'ui', fn: die, of: 'dieT', prio: 5, gap: 0.04, send: 0.6, gain: 1.02, about: 'ein Knochenwürfel fällt auf Holz, hüpft zwei-, dreimal und liegt (0,16 s)' },
  dice: { bus: 'ui', fn: dice, of: 'dieT', prio: 6, gap: 0.12, send: 0.6, gain: 0.81, about: 'kurzes Schütteln, zwei Würfel fallen; gewonnen: ein leiser Münzklang, verloren: ein dumpfer Schlag' },
  card: { bus: 'ui', fn: card, of: 'paper', prio: 5, gap: 0.1, send: 0.5, gain: 0.36, about: 'Fasern streifen vorbei, die Kante schnappt auf den Tisch' },
  trade: { bus: 'ui', fn: trade, of: 'paper', prio: 7, gap: 0.3, send: 0.7, gain: 0.45, about: 'drei Karten, eine Trommel, fünf Münzen' },
  turn: { bus: 'ui', fn: turn, of: 'horn', prio: 8, gap: 0.5, send: 1, gain: 0.86, about: 'eine aufsteigende Hornquarte, eine gezupfte Saite und eine weiche Pauke' },
  phase: { bus: 'ui', fn: phase, prio: 4, gap: 0.1, send: 0.5, gain: 1.86, about: 'Holz und zwei kurz nachklingende Saiten' },
  continent: { bus: 'ui', fn: continent, of: 'horn', prio: 9, gap: 1, send: 1, gain: 0.56, about: 'sechs Töne Horn über einem wachsenden Wirbel, eine offene Quinte unter dem letzten' },
  victory: { bus: 'ui', fn: victory, of: 'horn', prio: 10, gap: 2, send: 1, gain: 0.55, about: 'eine steigende Hornphrase über wandernden Streicherakkorden, die hell endet, Blech, Pauken und ein Beckenwirbel' },
  defeat: { bus: 'ui', fn: defeat, of: 'horn', prio: 10, gap: 2, send: 1, gain: 0.63, about: 'der Wachruf sinkt ins tiefe Blech, langsame Streicher, drei gedämpfte Pauken, ein leerer Schlussklang' },
  newgame: { bus: 'ui', fn: newgame, of: 'horn', prio: 8, gap: 1, send: 1, gain: 0.63, about: 'ein Wirbel, der in einen Schlag wächst, Hörner auf einer offenen Quinte' },
  gull: { bus: 'amb', fn: gull, prio: 2, gap: 4, gain: 0.33, about: 'zwei oder drei ferne Rufe, jeder ein schneller Anstieg und ein längerer Fall, mit Echo' },
  thunder: { bus: 'amb', fn: thunder, prio: 3, gap: 20, gain: 0.35, about: 'tiefes Rauschen, das in drei Wellen rollt' },
};
export const SOUNDS = Object.keys(RECIPES);
