// The sound's logic without any audio: what is decided before a node is built. Pure functions, so Node can test them
// (tests: sfx/check.mjs).
//
//   actions of one tick ─ groupActions() ─▶ battles (an attack's rounds as one fight) + the other actions, in order
//   a battle ─ planBattle() ─▶ cues [{at, name, where, size, gain, kind}]   (a blitz: waves over its length)
//   a cue ─ spatial() ─▶ pan, gain, cutoff, reverb send        pickVoice() / rateGate(): who may sound at all
//   envelope: env() ─▶ a schedule of ramps [{t, v, k}]          envAt(): its value at a time (the test's reading)
//   music: the tension: bump / decay ─▶ musicMix() the layers' levels      (the pieces: works.js, score.js)
//   ambience: ambienceMix({sea, zoomOut, night}) ─▶ the beds' levels
//
// === numbers === envelopes === voices === space === battles === music === ambience ===

// === numbers ===
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** a seeded random source: r() 0..1, r.range(a, b), r.int(a, b) inclusive, r.pick(list), r.chance(p) */
export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  const r = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(r.range(a, b + 1));
  r.pick = (list) => list[Math.floor(r() * list.length)];
  r.chance = (p) => r() < p;
  return r;
}

/** in place, radix 2: re, im of length n (a power of two); inverse: scaled by 1/n */
export function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = 2 * Math.PI / len * (inverse ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

// === envelopes ===
const FLOOR = 0.0001;                          // an exponential ramp cannot reach 0

/** an envelope as a schedule: start value v0 at t0, then stages [dt, value, curve?] one after the other.
 *  curve 'lin' | 'exp' (the default: 'exp' between two values above the floor, else 'lin'). A stage to 0 by 'exp'
 *  goes to the floor and is then set to 0. -> [{t, v, k: 'set' | 'lin' | 'exp'}], times rising */
export function env(t0, v0, stages) {
  const out = [{ t: t0, v: v0, k: 'set' }];
  let t = t0, prev = v0;
  for (const [dt, v, curve] of stages) {
    t += Math.max(0.0005, dt);
    let k = curve || (v > FLOOR && prev > FLOOR ? 'exp' : 'lin');
    if (k === 'exp' && prev <= 0) k = 'lin';
    if (k === 'exp' && v <= FLOOR) {
      out.push({ t, v: FLOOR, k: 'exp' });
      out.push({ t: t + 0.002, v: 0, k: 'lin' });
      t += 0.002; prev = 0;
      continue;
    }
    out.push({ t, v, k });
    prev = v;
  }
  return out;
}

/** the schedule's value at time t (as the audio engine plays it) */
export function envAt(sched, t) {
  if (t <= sched[0].t) return sched[0].v;
  for (let i = 1; i < sched.length; i++) {
    const a = sched[i - 1], b = sched[i];
    if (t > b.t) continue;
    const k = (t - a.t) / (b.t - a.t || 1);
    if (b.k === 'exp' && a.v > 0 && b.v > 0) return a.v * Math.pow(b.v / a.v, k);
    if (b.k === 'set') return a.v;
    return a.v + (b.v - a.v) * k;
  }
  return sched[sched.length - 1].v;
}
export const envEnd = (sched) => sched[sched.length - 1].t;

// === voices ===
/** which strip plays a new sound at `when`: voices [{end, prio, level, start}] (end <= when: free).
 *  -> {i, steal} or null (the new sound is dropped: all strips busy with more important or equal-and-louder sounds).
 *  The victim: the lowest priority, among those the quietest, among those the oldest. */
export function pickVoice(voices, when, prio, level = 1) {
  let free = -1, victim = -1;
  for (let i = 0; i < voices.length; i++) {
    const v = voices[i];
    if (v.end <= when) { if (free < 0 || v.end < voices[free].end) free = i; continue; }
    if (victim < 0) { victim = i; continue; }
    const w = voices[victim];
    if (v.prio < w.prio || (v.prio === w.prio && (v.level < w.level - 1e-6 || (Math.abs(v.level - w.level) <= 1e-6 && v.start < w.start)))) victim = i;
  }
  if (free >= 0) return { i: free, steal: false };
  if (victim < 0) return null;
  const w = voices[victim];
  if (w.prio > prio) return null;
  if (w.prio === prio && w.level > level * 1.5) return null;
  return { i: victim, steal: true };
}

/** a sound of this name may start now? (not more often than every `gap` seconds); last: {name: time} */
export function rateGate(last, name, now, gap) {
  if (gap > 0 && last[name] !== undefined && now - last[name] < gap && now >= last[name]) return false;
  last[name] = now;
  return true;
}

// === space ===
/** where a sound sits: its place on the screen (sx, sy in px, w, h the window), zoomOut 0 (close) .. 1 (the whole map).
 *  off: the view says it is outside the picture. -> {pan -1..1, gain, cutoff Hz, send (reverb), delay s, far: off the
 *  screen}; no place (sx null): the middle, near */
export function spatial({ sx = null, sy = null, w = 1, h = 1, zoomOut = 0.5, off = false } = {}) {
  if (sx === null || !Number.isFinite(sx) || !Number.isFinite(sy)) return { pan: 0, gain: 0.85, cutoff: 14000, send: 0.3, delay: 0, far: false };
  const nx = sx / w * 2 - 1, ny = sy / h * 2 - 1;
  const out = Math.max(Math.abs(nx), Math.abs(ny)) - 1;          // > 0: off the screen, in half screens
  const far = off || out > 0.15;
  const away = Math.max(off ? 0.5 : 0, clamp(out, 0, 2) / 2);    // 0..1
  const z = clamp(zoomOut, 0, 1);
  const gain = lerp(1, 0.5, z) * lerp(1, 0.3, away);
  const cutoff = lerp(16000, 3600, z) * lerp(1, 0.22, away);
  // what is far comes later (the flash first, then the bang), duller, and with more of the room
  return { pan: clamp(nx * 0.8, -1, 1), gain, cutoff: clamp(cutoff, 500, 18000), send: clamp(lerp(0.25, 0.6, z) + away * 0.35, 0, 0.95),
    delay: clamp(0.02 + 0.1 * z + 0.3 * away, 0, 0.42) * (z > 0.15 || away > 0 ? 1 : 0), far };
}

// === battles ===
/** the actions of one tick, in order -> items: {type: 'battle', p, from, to, foe, rounds, lossA, lossD, conquered,
 *  moved, a, d (the last roll)} for the rounds of one attack in a row, {type: 'action', d} for every other action */
export function groupActions(list) {
  const out = [];
  let cur = null;
  for (const d of list) {
    if (!d || typeof d !== 'object') continue;
    if (d.t === 'attack') {
      if (cur && cur.p === d.p && cur.from === d.from && cur.to === d.to && !cur.conquered) {
        cur.rounds++; cur.lossA += d.lossA || 0; cur.lossD += d.lossD || 0; cur.conquered = !!d.conquered;
        cur.moved = d.moved || 0; cur.a = d.a || []; cur.d = d.d || [];
      } else {
        cur = { type: 'battle', p: d.p, from: d.from, to: d.to, foe: d.foe, rounds: Math.max(1, d.rounds | 0), lossA: d.lossA || 0, lossD: d.lossD || 0,
          conquered: !!d.conquered, moved: d.moved || 0, a: d.a || [], d: d.d || [] };
        out.push(cur);
      }
    } else { cur = null; out.push({ type: 'action', d }); }
  }
  return out;
}

/** how hard a battle is, 0..1: from its rounds and its losses */
export const battleIntensity = (b) => clamp(0.18 + (b.lossA + b.lossD) / 14 + b.rounds / 40, 0.2, 1);
/** how long a battle sounds (seconds, before its ending): one roll is short, a blitz lasts */
export const battleLength = (b) => b.rounds <= 1 ? 0.3 : clamp(0.55 + 0.2 * b.rounds, 0.9, 3.4);

/** the cues of a battle. b: a battle of groupActions(); opts: {mine: the human attacks or defends, thin: one of many
 *  battles of a computer turn (short and sparse)}.
 *  -> [{at (s), name, where: 'from' | 'to', size 0..1, gain, kind (the bollwerk:fx type that replaces it, or null)}] by time */
export function planBattle(b, r, { mine = true, thin = false } = {}) {
  const cues = [], I = battleIntensity(b), L = battleLength(b) * (thin ? 0.45 : 1);
  const add = (at, name, where, size = 0.5, gain = 1, kind = name) => cues.push({ at: Math.max(0, at), name, where, size: clamp(size, 0, 1), gain, kind });
  const g = mine ? 1 : 0.7;
  if (b.rounds <= 1) {
    const na = Math.max(1, b.a.length), nd = Math.max(1, b.d.length);
    add(0, na > 1 ? 'volley' : 'shot', 'from', na / 3, g);
    if (na >= 3 && r.chance(0.6)) add(0.07 + r() * 0.05, r.chance(0.5) ? 'cannon' : 'tankshot', 'from', 0.4, g * 0.9);
    add(0.11 + r() * 0.07, nd > 1 ? 'volley' : 'shot', 'to', nd / 3, g * 0.85);
    if (b.lossD) add(0.2 + r() * 0.05, 'impact', 'to', 0.3 + b.lossD * 0.2, g);
    if (b.lossA) add(0.26 + r() * 0.06, 'impact', 'from', 0.25 + b.lossA * 0.2, g * 0.9);
  } else {
    // the fight's bed under everything, then the waves: volley, answer, guns, shells and their bursts
    add(0, 'rumble', 'to', I, g * (0.5 + 0.5 * I), null);
    cues[cues.length - 1].dur = L + 0.6;
    const waves = thin ? Math.min(3, b.rounds) : clamp(Math.round(2 + b.rounds * 0.45 + I * 2), 3, 8);      // room between them
    for (let i = 0; i < waves; i++) {
      const t = L * Math.pow(i / waves, 0.9) + r() * 0.07, build = 0.55 + 0.45 * (i / Math.max(1, waves - 1));
      add(t, 'volley', 'from', I * build + 0.15, g * (0.75 + 0.25 * build));
      if (!thin || i === 0) add(t + 0.17 + r() * 0.08, i % 3 === 2 ? 'shot' : 'volley', 'to', I * 0.7, g * 0.75);
      if (i % 2 === 1 || I > 0.75) {
        const gun = (i + (b.from | 0)) % 3 === 0 ? 'tankshot' : 'cannon';
        add(t + 0.03 + r() * 0.08, gun, 'from', 0.35 + I * 0.5, g * 0.95);
        if (!thin) add(t + 0.12, 'shell', 'to', 0.5, g * 0.8, 'cannon');
        add(t + 0.36 + r() * 0.08, 'explosion', 'to', 0.2 + I * 0.5 * build, g * 0.9);
      } else if (!thin && r.chance(0.5 + I * 0.3)) add(t + 0.2 + r() * 0.1, 'impact', r.chance(0.3) ? 'from' : 'to', 0.3 + I * 0.4, g * 0.8);
    }
  }
  const end = b.rounds <= 1 ? 0.34 : L;
  if (b.conquered) {
    add(end, 'explosion', 'to', b.rounds <= 1 ? 0.45 : 0.6 + I * 0.4, g);
    add(end + 0.16, 'rout', 'to', 0.4 + I * 0.5, g * 0.8);
    if (!thin) add(end + 0.34, 'march', 'to', clamp((b.moved || 1) / 8, 0.2, 1), g * 0.7);
    add(end + (thin ? 0.4 : 0.72), 'flag', 'to', mine ? 0.8 : 0.45, g);
  } else if (b.rounds > 1 && b.lossA >= 3) {
    add(end + 0.05, 'rout', 'from', 0.3 + I * 0.3, g * 0.6);        // the attack broke
  }
  cues.sort((x, y) => x.at - y.at);
  return cues;
}

// === music ===
/** the tension after dt seconds without a fight (half of it is gone after ~9 s) */
export const tensionDecay = (tension, dt) => clamp(tension * Math.pow(0.5, dt / 9), 0, 1);
/** the tension after a battle: the human's own battles and attacks on him count, the others' a little */
export const tensionBump = (tension, { mine = false, attacked = false, intensity = 0.5 } = {}) =>
  clamp(tension + (attacked ? 0.34 : mine ? 0.24 : 0.04) * (0.6 + 0.8 * intensity), 0, 1);
/** the layers' levels for a tension: {calm, tens, perc, bright (the pad's filter, 0..1)} */
export const musicMix = (tension) => {
  const t = clamp(tension, 0, 1);
  return { calm: lerp(1, 0.55, smooth(0.5, 1, t)), tens: smooth(0.12, 0.75, t), perc: lerp(0.0, 1, smooth(0.08, 0.6, t)), bright: t };
};

// === ambience ===
/** the beds' levels: sea 0..1 (how much water is under the camera), zoomOut 0..1, night 0..1 */
export function ambienceMix({ sea = 0.4, zoomOut = 0.5, night = 0 } = {}) {
  const s = clamp(sea, 0, 1), z = clamp(zoomOut, 0, 1), n = clamp(night, 0, 1);
  return {
    sea: (0.16 + 0.84 * s) * lerp(1, 0.45, z) * lerp(1, 0.8, n),
    foam: s * lerp(1, 0.15, z) * lerp(1, 0.6, n),
    seaTone: lerp(900, 520, z) * lerp(1, 0.8, n),
    wind: lerp(0.12, 1, z * z * 0.6 + z * 0.4) * lerp(1, 0.85, n),
    windTone: lerp(420, 620, z) * lerp(1, 0.78, n),
    whistle: smooth(0.55, 1, z) * 0.5,
    insects: n * (1 - s) * lerp(1, 0.2, z),
    gulls: (1 - n) * s * lerp(1, 0.4, z),
  };
}
