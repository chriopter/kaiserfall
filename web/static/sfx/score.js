// The composer: turns the written pieces (works.js) into notes. Pure functions of the piece and a seed, no audio.
//
//   works.js: themes (a line and its chords, in degrees of a mode) and movements (a list of sections: which theme, how
//   it is treated, who plays what, in which key and how loud)
//     ─▶ new Score(id, seed): sections [{from, bars, tempo, …}], seconds (about half an hour)
//     ─▶ score.bar(i) ─▶ {notes: [{at (quarters), dur, midi, vel, ins, pan, g, o (s early or late), lg, from}], seconds, sec, …}
//        bar() past the end goes on: the next time round has other variations (the seed counts the rounds)
//
//   a section:  the line (treated: frag seq inv aug orn gr mute) ─▶ chords (written, or found for this line: h=1…)
//     ─▶ pad (voice leading: least movement, no parallel fifths with the bass, no second against the tune)
//     ─▶ bass, plucked figures, a second voice in thirds and sixths, a counter voice against the tune, drums
//     ─▶ the same for the tension: low strings, brass, drums and the tune's doubling (groups 'tens' and 'perc')
//   groups: 'base' always sounds, 'calm' recedes in a fight, 'tens' and 'perc' come in with it (core.js musicMix)
//
// === notation === modes === line === chords === voices === score ===
import { rng, clamp } from './core.js?v=28';
import { WORKS } from './works.js?v=28';

// === notation ===
// a note: [#b] degree 1-7 (r: a rest, _: the last note goes on) octaves , ' then w h q e s t (whole … sixteenth, triplet)
// and dots. "1q. 5,e 2'h". A chord: [#b] degree [M m: third, o: open fifth, s: fourth] [/bass degree] [:quarters]
const DUR = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25, t: 1 / 3 };
export function parseLine(text) {
  const notes = [], bars = [];
  let t = 0;
  for (const bar of text.split('|')) {
    const t0 = t;
    for (const tok of bar.trim().split(/\s+/)) {
      const m = /^([#b]?)([1-7r_])([,']*)([whqest])(\.{0,2})$/.exec(tok);
      if (!m) throw new Error('not a note: ' + tok);
      const dur = DUR[m[4]] * (m[5] === '..' ? 1.75 : m[5] ? 1.5 : 1);
      if (m[2] === '_') notes[notes.length - 1].dur += dur;
      else if (m[2] !== 'r') notes.push({ at: t, dur, deg: Number(m[2]) - 1 + 7 * [...m[3]].reduce((a, c) => a + (c === ',' ? -1 : 1), 0), acc: m[1] === '#' ? 1 : m[1] === 'b' ? -1 : 0 });
      t += dur;
    }
    bars.push(t - t0);
  }
  return { notes, bars };
}
export function parseChords(text, len) {
  const out = [];
  text.split('|').forEach((bar, b) => {
    const toks = bar.trim().split(/\s+/);
    let t = b * len;
    for (const tok of toks) {
      const m = /^([#b]?)([1-7])([Mmos]?)(?:\/([1-7]))?(?::([\d.]+))?$/.exec(tok);
      if (!m) throw new Error('not a chord: ' + tok);
      const dur = m[5] ? Number(m[5]) : len / toks.length;
      out.push({ at: t, dur, r: Number(m[2]) - 1, acc: m[1] === '#' ? 1 : m[1] === 'b' ? -1 : 0, q: m[3], bass: m[4] ? Number(m[4]) - 1 : null });
      t += dur;
    }
    if (Math.abs(t - (b + 1) * len) > 1e-6) throw new Error('the chords of bar ' + (b + 1) + ' do not fill it: ' + text);
  });
  return out;
}

// === modes ===
export const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10], hijaz: [0, 1, 4, 5, 7, 8, 10], bayati: [0, 1.5, 3, 5, 7, 8, 10],
};
// the chords a mode may be harmonised with when the chords are looked for
const PALETTE = { major: '1 2 3 4 5 6', dorian: '1 2 3 4 5 7', aeolian: '1 3 4 5 6 7', mixolydian: '1 2 4 5 6 7', lydian: '1 2 3 5 6', phrygian: '1 2 3 4 6 7', hijaz: '1 2 4 7', bayati: '1o 4o 7' };
const scaleAt = (mode, d) => MODES[mode][((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const isWhole = (v) => Math.abs(v - Math.round(v)) < 1e-6;
/** a chord's tones in semitones above the key note */
export function tonesOf(mode, c) {
  const root = Math.round(scaleAt(mode, c.r)) + c.acc, natural = scaleAt(mode, c.r + 2) + c.acc;
  const third = c.q === 'o' ? null : c.q === 'M' ? root + 4 : c.q === 'm' ? root + 3 : c.q === 's' ? root + 5 : isWhole(natural) ? natural : null;
  return { root, third, fifth: root + 7, bass: c.bass === null ? root : Math.round(scaleAt(mode, c.bass)) };
}
const pc = (m) => ((Math.round(m) % 12) + 12) % 12;

// === line ===
const OPS = {
  /** only the heads of the phrases: the rest is left to the others */
  frag: (N, T) => N.filter(n => Math.floor(n.at / T.len / T.phrase * 2) % 2 === 0),
  mute: () => [],
  /** the head of the theme wandering through the mode, then the theme's own ending */
  seq: (N, T, r) => {
    const m = T.phrase / 2 * T.len, parts = T.bars / (T.phrase / 2) - 1, way = r.pick([[0, 1, 2, 3, 1, 2, 0], [0, -1, -2, -1, 0, 1, 2], [0, 2, 1, 3, 2, 1, 0], [0, -2, 1, -1, 2, 0, 1]]), head = N.filter(n => n.at < m - 1e-6), out = [];
    for (let i = 0; i < parts; i++) for (const n of head) out.push({ ...n, at: n.at + i * m, dur: Math.min(n.dur, m - n.at), deg: n.deg + way[i], acc: way[i] ? 0 : n.acc });
    return [...out, ...N.filter(n => n.at >= parts * m - 1e-6)];
  },
  /** upside down about the third: the key note and the fifth change places */
  inv: (N) => { const o = N.map(n => ({ ...n, deg: 4 - n.deg, acc: 0 })), l = o[o.length - 1]; l.deg = 7 * Math.round(l.deg / 7); return o; },
  /** the first half in double values */
  aug: (N, T) => { const half = T.bars * T.len / 2, o = N.filter(n => n.at < half - 1e-6).map(n => ({ ...n, at: n.at * 2, dur: Math.min(n.dur, half - n.at) * 2 })), l = o[o.length - 1]; if (o.length) { l.deg = 7 * Math.round(l.deg / 7); l.acc = 0; } return o; },
  /** long notes walk on to the next one */
  orn: (N, T, r) => {
    const out = [];
    N.forEach((n, i) => {
      const nx = N[i + 1], gap = nx ? nx.deg - n.deg : 0, tied = nx && Math.abs(nx.at - n.at - n.dur) < 1e-6;
      if (!tied || n.dur < 1 || n.dur > 2.01 || !r.chance(0.6)) { out.push(n); return; }
      const step = Math.abs(gap) === 2 ? n.deg + gap / 2 : Math.abs(gap) > 2 ? n.deg + Math.sign(gap) * (Math.abs(gap) - 1) : gap === 0 ? n.deg + (r.chance(0.6) ? 1 : -1) : n.deg + (r.chance(0.7) ? -Math.sign(gap) : 2 * Math.sign(gap));
      if (n.dur >= 2 && r.chance(0.5)) { out.push({ ...n, dur: n.dur - 1 }, { ...n, at: n.at + n.dur - 1, dur: 0.5, deg: n.deg + 1, acc: 0, pass: true }, { ...n, at: n.at + n.dur - 0.5, dur: 0.5, deg: step === n.deg + 1 ? n.deg : step, acc: 0, pass: true }); return; }
      out.push({ ...n, dur: n.dur - 0.5 }, { ...n, at: n.at + n.dur - 0.5, dur: 0.5, deg: step, acc: 0, pass: true });
    });
    return out;
  },
  /** small notes before the weighty ones */
  gr: (N, T, r) => N.flatMap(n => n.dur >= 1 && n.at > 0 && r.chance(0.38) ? [{ ...n, at: n.at - 0.13, dur: 0.14, deg: n.deg + (r.chance(0.75) ? 1 : -1), acc: 0, grace: true }, n] : [n]),
};
const lineOf = (T, ops, r) => ops.reduce((N, op) => { if (!OPS[op]) throw new Error('no treatment ' + op); return OPS[op](N, T, r).sort((a, b) => a.at - b.at); }, T.notes.map(n => ({ ...n })));

// === chords ===
const MOVE = [-0.35, 0.1, 0, 0.45, 0.15, 0.25, 0.15];          // the root goes up by that many steps: how good that is
/** chords for a line: the best way through the mode's chords (what fits the tune, how the roots move, a little chance) */
export function harmonise(line, slots, mode, r, avoid = true) {
  const cand = PALETTE[mode].split(' ').map(s => parseChords(s, 1)[0]), tones = cand.map(c => { const t = tonesOf(mode, c); return [t.root, t.third, t.fifth].filter(x => x !== null).map(pc); });
  const fit = slots.map(s => cand.map((c, i) => {
    let sum = 0, w = 0.001;
    const chance = r() * 0.5 - (avoid && c.r === s.r ? 0.5 : 0);
    for (const n of line) {
      if (n.grace) continue;
      const o = Math.min(n.at + n.dur, s.at + s.dur) - Math.max(n.at, s.at);
      if (o <= 0.01) continue;
      const p = scaleAt(mode, n.deg) + n.acc, k = o * (Math.abs(n.at - s.at) < 0.01 ? 1.6 : 1), ok = isWhole(p) && tones[i].includes(pc(p));
      w += k; sum += k * (ok ? 1 : o >= 1 ? -1.5 : -0.5);
    }
    return chance + 1.8 * sum / Math.max(1, w);
  }));
  const back = [];
  let best = cand.map((c, i) => (c.r === slots[0].r ? 4 : 0) + fit[0][i]);
  for (let s = 1; s < slots.length; s++) {
    const from = [], now = cand.map((c, i) => {
      let b = -1e9, k = 0;
      cand.forEach((p, j) => { const v = best[j] + MOVE[(c.r - p.r + 7) % 7]; if (v > b) { b = v; k = j; } });
      from[i] = k;
      return b + fit[s][i] + (s === slots.length - 1 && c.r === slots[s].r ? 4 : 0);
    });
    back.push(from); best = now;
  }
  let i = best.indexOf(Math.max(...best));
  const way = [i];
  for (let s = back.length - 1; s >= 0; s--) { i = back[s][i]; way.unshift(i); }
  return slots.map((s, k) => ({ ...cand[way[k]], at: s.at, dur: s.dur }));
}

// === voices ===
// where an instrument likes to sing: [lowest, highest, middle]
const SING = {
  strings: [55, 86, 71], cello: [40, 70, 56], fiddle: [57, 87, 72], horn: [45, 71, 60], brass: [34, 62, 48], oboe: [60, 83, 72], aulos: [53, 80, 67], flute: [62, 91, 76], fife: [69, 92, 81],
  ney: [57, 83, 69], voices: [52, 77, 66], harp: [45, 86, 66], lyra: [45, 81, 64], oud: [40, 70, 55], cittern: [45, 80, 64], dulcimer: [52, 86, 69], pizz: [38, 72, 55],
};
const PADS = { strings: 62, voices: 63, horn: 57, cello: 54, brass: 50, ney: 66, aulos: 62, oboe: 66 };
const near = (p, lo, hi) => { while (p < lo) p += 12; while (p > hi) p -= 12; return p; };
/** a line in an instrument's best octave */
function place(line, ins, base, mode, oct) {
  if (!line.length) return [];
  const [lo, hi, mid] = SING[ins], raw = line.map(n => base + scaleAt(mode, n.deg) + n.acc), mean = raw.reduce((a, b) => a + b, 0) / raw.length, top = Math.max(...raw), low = Math.min(...raw);
  let best = 0, cost = 1e9;
  for (let k = -4; k <= 5; k++) { const c = Math.abs(mean + 12 * k - mid) + 3 * Math.max(0, top + 12 * k - hi) + 3 * Math.max(0, lo - low - 12 * k); if (c < cost) { cost = c; best = k; } }
  return raw.map(p => p + 12 * (best + oct));
}
/** three voices for each chord, moving as little as they can */
function voicing(chords, centre, base, mode, tune, bassLine) {
  const out = [];
  let prev = null;
  chords.forEach((c, ci) => {
    const t = tonesOf(mode, c), want = [t.root, t.third, t.fifth].filter(x => x !== null).map(x => pc(base + x)), pool = [];
    for (let m = centre - 10; m <= centre + 10; m++) if (want.includes(pc(m))) pool.push(m);
    const sung = tune.filter(n => !n.grace && n.dur >= 0.9 && n.at < c.at + c.dur - 0.01 && n.at + n.dur > c.at + 0.01).map(n => n.midi);
    let best = null, cost = 1e9;
    for (let a = 0; a < pool.length; a++) for (let b = a + 1; b < pool.length; b++) for (let d = b + 1; d < pool.length; d++) {
      const v = [pool[a], pool[b], pool[d]], have = new Set(v.map(pc));
      let s = Math.abs((v[0] + v[1] + v[2]) / 3 - centre) * 0.5;
      for (const p of want) if (!have.has(p)) s += 4;
      for (const g of [v[1] - v[0], v[2] - v[1]]) s += g < 3 ? 8 : g > 10 ? 3 : 0;
      for (const m of sung) for (const x of v) { const i = pc(m - x); if (i === 1 || i === 11) s += 6; if (Math.abs(m - x) < 0.1) s += 0.7; }
      if (prev) {
        v.forEach((x, i) => { s += Math.abs(x - prev[i]) * 0.9; });
        const all = [[bassLine[ci - 1], bassLine[ci]], ...v.map((x, i) => [prev[i], x])];
        for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const d0 = pc(all[j][0] - all[i][0]), d1 = pc(all[j][1] - all[i][1]), mi = all[i][1] - all[i][0], mj = all[j][1] - all[j][0]; if (d0 === d1 && (d0 === 7 || d0 === 0) && mi * mj > 0) s += 5; }
      }
      if (s < cost) { cost = s; best = v; }
    }
    out.push(best || prev); prev = best || prev;
  });
  return out;
}
const chordAt = (chords, t) => { for (let i = chords.length - 1; i >= 0; i--) if (chords[i].at <= t + 1e-6) return i; return 0; };
/** a voice under the tune in thirds and sixths, on the chord where the tune rests */
function under(tune, chords, base, mode, ins) {
  const [lo, hi] = SING[ins], out = [];
  let last = null;
  for (const n of tune) {
    if (n.grace || n.dur < 0.45) continue;
    const t = tonesOf(mode, chords[chordAt(chords, n.at)]), set = [t.root, t.third, t.fifth].filter(x => x !== null).map(x => pc(base + x)), scale = MODES[mode].filter(isWhole).map(x => pc(base + x));
    let best = null, cost = 1e9;
    for (let d = 3; d <= 16; d++) {
      const m = Math.round(n.midi) - d, i = d % 12;
      if (m < lo || m > hi || !scale.includes(pc(m))) continue;
      const s = (i === 3 || i === 4 || i === 8 || i === 9 ? 0 : i === 5 || i === 7 ? 2.5 : i === 0 ? 3 : 9) + (set.includes(pc(m)) ? 0 : n.dur >= 1 ? 3.5 : 1) + (last === null ? Math.abs(d - 6) * 0.2 : Math.abs(m - last) * 0.4);
      if (s < cost) { cost = s; best = m; }
    }
    if (best === null) continue;
    last = best; out.push({ at: n.at, dur: n.dur, midi: best });
  }
  return out;
}
/** a voice of its own: on the chord, against the tune's direction, moving while the tune holds */
function against(tune, chords, base, mode, ins, r, bars, len, groups) {
  const [lo, hi, mid] = SING[ins], out = [], times = [];
  for (let b = 0; b < bars; b++) { let g = 0; for (const x of groups) { times.push(b * len + g); if (x >= 2) times.push(b * len + g + x / 2); g += x; } }
  const busy = (t) => tune.some(n => !n.grace && Math.abs(n.at - t) < 0.2), sung = (t) => { let m = null; for (const n of tune) if (!n.grace && n.at <= t + 0.01 && n.at + n.dur > t + 0.01) m = n; return m; };
  let last = null, dir = 0;
  times.forEach((t, i) => {
    const strong = Math.abs(t % len) < 0.01, ci = chordAt(chords, t), change = Math.abs(chords[ci].at - t) < 0.01;
    if (!(change || strong) && (busy(t) || r.chance(0.35))) return;
    if (Math.floor(t / len) % 4 === 3 && !strong) return;                // it breathes with the phrase
    const c = tonesOf(mode, chords[ci]), set = [c.root, c.third, c.fifth].filter(x => x !== null).map(x => pc(base + x)), up = sung(t), was = sung(t - 0.6), move = up && was ? Math.sign(up.midi - was.midi) : 0;
    let best = null, cost = 1e9;
    for (let m = lo; m <= hi; m++) {
      if (!set.includes(pc(m))) continue;
      const k = up ? pc(up.midi - m) : 3;
      const s = (last === null ? Math.abs(m - mid) * 0.5 : Math.abs(m - last) * 0.6 + (m === last ? 2.2 : 0) + (Math.abs(m - last) > 7 ? 4 : 0)) + Math.abs(m - mid) * 0.12
        + (k === 0 ? 2.5 : k === 7 ? 1.2 : k === 1 || k === 11 || k === 2 || k === 10 ? 5 : 0) + (move && last !== null && Math.sign(m - last) === move ? 1.2 : 0) + (up && Math.abs(up.midi - m) < 2.5 ? 6 : 0) + (dir && last !== null && Math.sign(m - last) !== dir ? 0.4 : 0) + r() * 0.8;
      if (s < cost) { cost = s; best = m; }
    }
    if (best === null) return;
    if (last !== null && best !== last) dir = Math.sign(best - last);
    last = best; out.push({ at: t, midi: best });
  });
  out.forEach((n, i) => { n.dur = Math.min(len * 1.5, (i + 1 < out.length ? out[i + 1].at : bars * len) - n.at); });
  // a third between two long notes is walked
  return out.flatMap((n, i) => {
    const x = out[i + 1], d = x ? x.midi - n.midi : 0;
    if (!x || n.dur < 1.4 || (Math.abs(d) !== 3 && Math.abs(d) !== 4) || !r.chance(0.6)) return [n];
    const mids = []; for (let m = Math.min(n.midi, x.midi) + 1; m < Math.max(n.midi, x.midi); m++) if (MODES[mode].some(s => pc(base + s) === pc(m) && isWhole(s))) mids.push(m);
    return mids.length ? [{ ...n, dur: n.dur - 0.5 }, { at: n.at + n.dur - 0.5, dur: 0.5, midi: mids[0] }] : [n];
  });
}
/** plucked figures over the chords */
function figure(shape, chords, base, mode, ins, r, bars, len, groups) {
  const [lo, hi, mid] = SING[ins], out = [], starts = [];
  let g = 0; for (const x of groups) { starts.push(g); g += x; }
  const skip = shape === 'spar' ? 0.75 : shape === 'up' ? 0.12 : 0.2, turn = r.int(0, 3);
  for (let b = 0; b < bars; b++) {
    const last = b === bars - 1, bar = b * len, step = 0.5;
    if (shape === 'spar' && b % 4 === 3 && r.chance(0.5)) continue;
    for (let i = 0, beat = 0; beat < len - 0.01; i++, beat += step) {
      const start = starts.some(s => Math.abs(s - beat) < 0.01), c = tonesOf(mode, chords[chordAt(chords, bar + beat)]);
      if (last && beat >= starts[Math.min(1, starts.length - 1)] + 0.01) break;          // the ending is left to ring
      const ladder = []; for (let m = Math.max(lo, mid - 13); m <= Math.min(hi, mid + 13); m++) if ([c.root, c.third, c.fifth].some(x => x !== null && pc(base + x) === pc(m))) ladder.push(m);
      const low = Math.max(0, ladder.findIndex(m => pc(m) === pc(base + c.root))), at = bar + beat;
      if (shape === 'strum') {
        if (!start || (beat > 0 && r.chance(0.35))) continue;
        const up = beat > 0 && r.chance(0.4), n = beat === 0 ? 4 : 3;
        for (let k = 0; k < n; k++) out.push({ at, dur: groups[starts.indexOf(beat)] ?? 1, midi: ladder[Math.min(ladder.length - 1, low + (up ? n - 1 - k : k))], v: beat === 0 ? 0.8 - 0.06 * k : 0.55, o: k * 0.021 });
        continue;
      }
      if (shape === 'puls') {                                                            // a drone string answered by the chord
        if (!start && r.chance(0.45)) continue;
        out.push({ at, dur: 0.9, midi: start && beat === 0 ? near(base + c.root, mid - 14, mid - 2) : start ? ladder[Math.min(ladder.length - 1, low + 1 + (b + i) % 2)] : near(base + (mode === 'bayati' || c.third === null ? c.fifth : c.root), mid - 9, mid + 3), v: beat === 0 ? 0.85 : start ? 0.62 : 0.4 });
        continue;
      }
      if (!start && r.chance(skip)) continue;
      if (shape === 'spar' && beat === 0 && b % 2 && r.chance(0.4)) continue;
      const k = shape === 'roll' ? i % 5 === 4 ? 2 : i % 5 : shape === 'alb' ? [0, 2, 1, 3, 1, 2][(i + (b % 2 ? turn : 0)) % 6] : shape === 'spar' ? (i * 2 + b + turn) % 5 : (i + (b % 2 ? 2 : 0)) % 8 < 4 ? (i + (b % 2 ? 2 : 0)) % 4 : 4 - (i + (b % 2 ? 2 : 0)) % 4;
      out.push({ at, dur: shape === 'spar' ? 3 : 1.6, midi: ladder[Math.min(ladder.length - 1, low + k)], v: (beat === 0 ? 0.82 : start ? 0.68 : 0.5) + 0.08 * r() });
      if (last && beat === 0) out.push({ at, dur: 3, midi: ladder[Math.min(ladder.length - 1, low + 2)], v: 0.5, o: 0.03 });
    }
  }
  return out;
}
/** the bass: its notes under the chords, then how it plays them */
function ground(chords, base, mode, lo, hi) {
  let last = (lo + hi) / 2 - 2;
  return chords.map(c => { const p = pc(base + tonesOf(mode, c).bass); let best = null; for (let m = lo; m <= hi; m++) if (pc(m) === p && (best === null || Math.abs(m - last) < Math.abs(best - last))) best = m; last = best; return best; });
}
function bassPart(shape, chords, roots, base, mode, r, bars, len, groups) {
  const out = [], starts = [];
  let g = 0; for (const x of groups) { starts.push([g, x]); g += x; }
  // a drone breathes: two bars at a time, and in the second half of a section the fifth or all of it is sometimes left out
  if (shape === 'drone') {
    for (let b = 0; b < bars; b += 2) {
      const d = Math.min(2, bars - b) * len, off = b && b + 2 < bars ? r() : 1;
      if (off > 0.22) out.push({ at: b * len, dur: d * (r.chance(0.3) ? 0.8 : 1), midi: near(base, 33, 44), v: 0.66 });
      if (off > 0.45) out.push({ at: b * len + (b ? 0 : len / 2), dur: d - (b ? 0 : len / 2), midi: near(base + 7, 40, 51), v: 0.42 });
    }
    return out;
  }
  chords.forEach((c, i) => {
    const m = roots[i], nx = roots[i + 1];
    if (shape === 'hold') { const p = out[out.length - 1]; if (p && p.midi === m && p.dur + c.dur <= 2 * len + 0.01) p.dur += c.dur; else out.push({ at: c.at, dur: c.dur, midi: m, v: 0.8 }); return; }
    const inside = starts.map(([s, x]) => [Math.floor(c.at / len + 1e-6) * len + s, x]).filter(([s]) => s >= c.at - 0.01 && s < c.at + c.dur - 0.01);
    if (!inside.length) inside.push([c.at, c.dur]);
    inside.forEach(([s, x], k) => {
      if (shape === 'puls') { out.push({ at: s, dur: x * 0.9, midi: k && k === inside.length - 1 && r.chance(0.4) ? m + 7 : m, v: k ? 0.58 : 0.82 }); return; }
      if (shape === 'two') { if (k === 0) out.push({ at: s, dur: inside.length > 1 ? x : c.dur, midi: m, v: 0.82 }); else if (k === inside.length - 1) out.push({ at: s, dur: x, midi: m + (m > 43 ? -5 : 7), v: 0.6 }); return; }
      // walk: the root, then a step towards the next one
      if (k === 0) out.push({ at: s, dur: inside.length > 1 ? x : c.dur, midi: m, v: 0.82 });
      else if (k === inside.length - 1) {
        let to = m + 7;
        if (nx !== undefined && nx !== m) { const way = nx > m ? -1 : 1; for (let d = 1; d <= 2; d++) if (MODES[mode].some(q => isWhole(q) && pc(base + q) === pc(nx + way * d))) { to = nx + way * d; break; } }
        out.push({ at: s, dur: x, midi: to, v: 0.6 });
      }
    });
  });
  return out;
}
// a drum pattern's letters: [sample, strength, pan]; M m: the kettledrum on the chord's root
const HIT = { D: ['dum', 1, -0.12], d: ['dum', 0.5, -0.12], T: ['tak', 0.85, 0.22], t: ['tak', 0.42, 0.22], k: ['ka', 0.4, 0.3], B: ['big', 1, 0], b: ['big', 0.5, 0], S: ['field', 0.85, 0.15], s: ['field', 0.36, 0.15], f: ['ruff', 0.6, 0.15], r: ['roll', 0.6, 0.15],
  j: ['jing', 0.45, 0.4], M: ['timp', 1, -0.2], m: ['timp', 0.5, -0.2], c: ['swell', 0.5, 0.1], g: ['gong', 0.7, -0.1] };
export const DRUM_LETTERS = HIT;
function drums(text, chords, base, mode, r, bars, len, fills) {
  const rows = text.split('/').map(s => s.trim()), out = [];
  for (let b = 0; b < bars; b++) {
    const fill = rows.length > 1 && (b === bars - 1 || (b % 4 === 3 && r.chance(fills))), row = fill ? rows[rows.length - 1] : rows[rows.length > 2 ? (b % 2 ? r.int(0, rows.length - 2) : 0) : 0], step = len / row.length;
    [...row].forEach((ch, i) => {
      if (ch === '.' || ch === ' ') return;
      const h = HIT[ch]; if (!h) throw new Error('no drum ' + ch);
      if (h[1] < 0.5 && r.chance(0.16)) return;
      const n = { at: b * len + i * step, dur: 1, ins: h[0], pan: h[2], v: h[1] * (0.88 + 0.16 * r()), midi: 0 };
      if (h[0] === 'timp') n.midi = near(base + tonesOf(mode, chords[chordAt(chords, n.at)]).root, 38, 49);
      out.push(n);
    });
  }
  return out;
}

// === score ===
const EMPTY = { L: '-', 2: '-', C: '-', P: '-', A: '-', B: '-', D: '-', v: '0.55', k: '0', m: 'dorian', h: '0', o: '0', bars: '0', gap: '0', rit: '0', t: '1' };
function spec(text, from) {
  const toks = text.trim().split(/\s+/), s = { ...from };
  for (const tok of toks) { const i = tok.indexOf('='); if (i < 0) { const [a, b] = tok.split(':'); s.theme = a; s.ops = b ? b.split('+') : []; } else { const k = tok.slice(0, i); if (!(k in EMPTY)) throw new Error('what is ' + tok); s[k] = tok.slice(i + 1); } }
  return s;
}
const themes = new Map();
export function themeOf(id, name) {
  const key = id + '/' + name;
  if (!themes.has(key)) {
    const T = WORKS[id].themes[name];
    if (!T) throw new Error('no theme ' + key);
    const len = T.m.reduce((a, b) => a + b, 0), L = parseLine(T.line), chords = parseChords(T.chords, len), bars = L.bars.length;
    L.bars.forEach((x, i) => { if (Math.abs(x - len) > 1e-6) throw new Error(`${key}: bar ${i + 1} has ${x} quarters, not ${len}`); });
    if (chords[chords.length - 1].at + chords[chords.length - 1].dur !== bars * len) throw new Error(key + ': the chords end elsewhere');
    themes.set(key, { name, groups: T.m, len, bars, phrase: bars / 2, notes: L.notes, chords });
  }
  return themes.get(key);
}

export class Score {
  constructor(id, seed = 1) {
    if (!WORKS[id]) id = 'welt';
    this.id = id; this.work = WORKS[id]; this.seed = seed >>> 0; this.sections = []; this.cache = new Map();
    let from = 0, at = 0;
    this.movements = this.work.movements.map((M, mi) => {
      const base = spec(M.base, EMPTY), first = this.sections.length;
      M.sections.forEach((text, si) => {
        const s = spec(text, base), T = themeOf(id, s.theme), play = Number(s.bars) || T.bars, bars = play + Number(s.gap), tempo = M.tempo * Number(s.t), end = si === M.sections.length - 1;
        const sec = { ...s, i: this.sections.length, mi, movement: M.name, T, play, bars, from, start: at, tempo, end, key: this.work.tonic + Number(s.k), v: Number(s.v) };
        if (!MODES[sec.m]) throw new Error('no mode ' + sec.m);
        // the pulse breathes: a little slower at the phrases' ends, a ritardando at the movement's
        sec.beat = Array.from({ length: bars }, (_, b) => 60 / tempo * (b % T.phrase === T.phrase - 1 ? 1.025 : 1) * ((end || s.rit === '1') && b >= play - 2 ? b === play - 2 ? 1.07 : 1.17 : 1));
        sec.seconds = sec.beat.reduce((a, b) => a + b * T.len, 0);
        this.sections.push(sec); from += bars; at += sec.seconds;
      });
      return { name: M.name, first, sections: M.sections.length, bars: from - this.sections[first].from, start: this.sections[first].start, seconds: at - this.sections[first].start };
    });
    this.bars = from; this.seconds = at;
  }

  /** every instrument, drum and space of the piece */
  instruments() {
    const set = new Set([this.work.hall, 'timp']), add = (v) => { if (v && v !== '-') for (const n of v.split(':')[0].split('>')) set.add(n); };
    for (const s of this.sections) for (const k of ['L', '2', 'C', 'P', 'A', 'B']) add(s[k]);
    const X = this.work.tension; for (const n of [X.ost, X.hit, X.double]) add(n);
    for (const row of [...Object.values(this.work.drums), ...Object.values(X.drums)]) for (const ch of row) if (HIT[ch]) set.add(HIT[ch][0]);
    return [...set];
  }
  sectionAt(bar) { const b = ((bar % this.bars) + this.bars) % this.bars; let i = this.sections.length - 1; while (this.sections[i].from > b) i--; return this.sections[i]; }

  bar(i) {
    const round = Math.floor(i / this.bars), s = this.sectionAt(i), k = i - round * this.bars - s.from, key = round + '/' + s.i;
    if (!this.cache.has(key)) { if (this.cache.size > 3) this.cache.delete(this.cache.keys().next().value); this.cache.set(key, this.compose(s, round)); }
    return { notes: this.cache.get(key)[k], beat: s.beat[k], len: s.T.len, seconds: s.beat[k] * s.T.len, sec: s, k, round };
  }

  compose(s, round = 0) {
    const r = rng(Math.imul(this.seed + 1, 7919) + Math.imul(round + 1, 104729) + s.i * 1299709 + 17), T = s.T, { len, groups } = T, bars = s.play, end = bars * len, base = s.key, mode = s.m, notes = [];
    for (let i = 0; i < 4; i++) r();
    const add = (g, ins, pan, n, vel, extra) => { if (n.at < end - 0.01 && vel > 0.02) notes.push({ at: Math.max(0, n.at), dur: n.dur, midi: n.midi, vel: clamp(vel, 0, 1), ins, pan, g, o: n.o || 0, ...extra }); };
    // the line and its chords
    const line = lineOf(T, s.ops, r).filter(n => n.at < end - 0.01), bent = s.ops.some(o => o === 'seq' || o === 'inv' || o === 'aug'), slots = T.chords.filter(c => c.at < end - 0.01);
    const chords = bent || s.h !== '0' ? harmonise(s.ops.includes('mute') ? T.notes : line, slots, mode, r, s.h !== '0') : slots;
    const starts = []; { let g = 0; for (const x of groups) { starts.push(g); g += x; } }
    const weight = (t) => { const b = t % len; return b < 0.01 || len - b < 0.01 ? 0.07 : starts.some(x => Math.abs(x - b) < 0.01) ? 0.035 : 0; };
    // the tune, perhaps passed on in the middle
    const [one, two] = s.L.split('>'), half = T.phrase * len, tune = [];
    if (one !== '-') for (const [ins, part, pan] of two ? [[one, line.filter(n => n.at < half - 0.2), -0.16], [two, line.filter(n => n.at >= half - 0.2), 0.24]] : [[one, line, -0.12]]) {
      const pitch = place(part, ins, base, mode, Number(s.o)), top = Math.max(...pitch), low = Math.min(...pitch);
      part.forEach((n, i) => {
        const p = part[i - 1], x = part[i + 1], joined = p && Math.abs(p.at + p.dur - n.at) < 0.02, arch = Math.sin(Math.PI * clamp(((n.at / len) % T.phrase + 0.4) / T.phrase, 0, 1));
        const m = { ...n, midi: pitch[i] }, vel = s.v * (0.8 + 0.1 * arch + weight(n.at) + 0.1 * (pitch[i] - low) / Math.max(4, top - low) + 0.05 * r() - (n.pass ? 0.12 : 0) - (n.grace ? 0.2 : 0) - (!x ? 0.08 : 0));
        tune.push(m);
        const breath = !x || x.at - n.at - n.dur > 0.01 || (Math.floor(x.at / len / (T.phrase / 2)) !== Math.floor(n.at / len / (T.phrase / 2))) ? 0.9 : 1.02;
        add('calm', ins, pan, { ...m, dur: n.dur * breath, o: r.range(-0.012, 0.014) }, vel, { lg: !!joined, from: joined ? pitch[i - 1] : null, lead: true });
        if (n.dur >= 0.45 && !n.grace) { const X = this.work.tension.double, [lo, hi] = SING[X]; add('tens', X, 0.2, { ...m, midi: near(pitch[i], lo, Math.min(hi, lo + 23)), dur: n.dur * 0.94 }, 0.62 + weight(n.at) * 1.5, { lg: false, lead: true }); }
      });
    }
    // what stands under it
    const roots = ground(chords, base, mode, 33, 47), wide = roots.map(m => m), pads = s.P !== '-' ? s.P.split('>')[0] : null;
    const v3 = voicing(chords, pads ? PADS[pads] : 58, base, mode, tune, wide);
    if (pads) for (let v = 0; v < 3; v++) {
      let n = null;
      const put = () => { if (n) add('base', pads, [-0.5, 0.04, 0.52][v], { ...n, dur: n.dur + 0.18, o: v * 0.02 }, s.v * 0.78 * (1 + 0.1 * r()), { pad: true }); };
      chords.forEach((c, i) => { const m = v3[i][v]; if (!n && i && v3[i - 1][v] === m && c.at % (2 * len) > 0.01) return; if (n && n.midi === m && n.dur + c.dur <= Math.max(8, 2 * len) + 0.01) n.dur += c.dur; else { put(); n = n && n.midi === m && v && i < chords.length - 1 && r.chance(0.3) ? null : { at: c.at, dur: c.dur, midi: m }; } });   // a tone that does not move may rest
      put();
    }
    if (s['2'] !== '-' && tune.length) for (const n of under(tune, chords, base, mode, s['2'])) add('calm', s['2'], 0.3, { ...n, dur: n.dur * 0.98, o: r.range(0, 0.02) }, s.v * (0.6 + weight(n.at)), { lg: true, from: null });
    if (s.C !== '-') for (const n of against(tune, chords, base, mode, s.C, r, bars, len, groups)) add('calm', s.C, -0.34, { ...n, o: r.range(-0.01, 0.015) }, s.v * (0.62 + weight(n.at)), { lg: true, from: null });
    if (s.A !== '-') { const [ins, shape] = s.A.split(':'); for (const n of figure(shape, chords, base, mode, ins, r, bars, len, groups)) add('calm', ins, 0.34, { ...n, o: (n.o || 0) + r.range(-0.006, 0.01) }, s.v * 0.9 * n.v); }
    if (s.B !== '-') { const [ins, shape] = s.B.split(':'); for (const n of bassPart(shape, chords, roots, base, mode, r, bars, len, groups)) add('base', ins, -0.06, n, s.v * n.v, { pad: shape === 'hold' || shape === 'drone' }); }
    if (s.D !== '-') for (const n of drums(this.work.drums[s.D], chords, base, mode, r, bars, len, 0.3)) add('base', n.ins, n.pan, n, s.v * n.v * 0.9);
    // the tension: an ostinato, brass on the changes, the war's drums
    const X = this.work.tension, beatKey = groups.join('+'), pulse = r.pick(X.rhythm[beatKey]).split(''), grid = len / pulse.length;
    for (let b = 0; b < bars; b++) pulse.forEach((ch, i) => {
      if (ch === '.') return;
      const at = b * len + i * grid, ci = chordAt(chords, at), low = roots[ci] < 40 ? roots[ci] + 12 : roots[ci];
      add('tens', X.ost, 0.12, { at, dur: grid * 0.85, midi: ch === '5' ? low + 7 : ch === '8' ? low + 12 : low }, (Math.abs(at % len) < 0.01 ? 0.9 : weight(at) ? 0.74 : 0.56) + 0.05 * r());
    });
    chords.forEach((c, i) => { if (c.dur < 1 || (Math.floor(c.at / len) % 2 && c.at % len > 0.01)) return; const t = tonesOf(mode, c), m = near(base + t.root, 38, 49); [m, m + 7, ...(t.third === null ? [] : [near(base + t.third, m + 8, m + 19)])].forEach((x, v) => add('tens', X.hit, [-0.3, 0.05, 0.34][v], { at: c.at, dur: Math.max(1, c.dur * 0.85), midi: x, o: v * 0.008 }, (c.at % (2 * len) < 0.01 ? 0.72 : 0.52), { hit: true })); });
    for (const n of drums(X.drums[beatKey], chords, base, mode, r, bars, len, 0.8)) add('perc', n.ins, n.pan, n, n.v * 0.95);
    // into bars
    const out = Array.from({ length: s.bars }, () => []);
    for (const n of notes) { const b = Math.min(bars - 1, Math.floor(n.at / len + 1e-6)); out[b].push({ ...n, at: Math.max(0, n.at - b * len), abs: n.at }); }
    for (const b of out) b.sort((a, c) => a.at - c.at);
    out.chords = chords; out.tune = tune; out.pads = v3; out.roots = roots;
    return out;
  }
}
/** the key and mode a section stands in, for the stings and the flag's call: semitones from D, and its third */
export const tonal = ({ key, m }) => ({ shift: ((key - 50 + 600 + 5) % 12) - 5, minor: !(m === 'major' || m === 'mixolydian' || m === 'lydian' || m === 'hijaz') });
export { WORKS };
