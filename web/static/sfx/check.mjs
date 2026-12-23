// The sound's check without a browser (Node): the logic as pure functions, and every recipe, the director, the music
// and the ambience built on a strict stand-in for Web Audio (it knows the real interface's names and rules, computes
// no sound: an unknown method, a ramp to zero, a time that is not a number, a source started twice all fail).
//
//   logic   envelopes, voice picking, the rate gate, places on the screen, battles (grouping, plans), the pieces
//           (about 30 minutes a map, no 8 and no 4 bars twice, form, range, chords, voice leading, the seed), tension, ambience, the
//           state diff
//   graphs  every sound at three sizes, 500 sounds at once (the voice limit holds), a blitz and a computer turn
//           through the director, 16 bars of music, the ambience; the nodes each sound costs
//   page    sfx.js in a page of stubs: silent before a gesture, the boot, actions, fx, the storm, narration, M,
//           a hidden tab, a context the system suspended, the view's camera and projection, audio missing or throwing,
//           stored settings
//
// Run: docker run --rm --cpus=1 --cpu-shares=128 --memory=512m --cgroup-parent=socom-heavy.slice --network none
//        -v /home/bollwerk/game:/app:ro -w /app node:22-alpine node web/static/sfx/check.mjs
import * as C from './core.js?v=28';
import { Engine } from './engine.js?v=28';
import { RECIPES } from './synth.js?v=28';
import { Director } from './director.js?v=28';
import { Music } from './music.js?v=28';
import { Tracks, FILES } from './tracks.js?v=28';
import { Ambience as Loops } from './ambience.js?v=28';
import { LIST } from './music/list.js?v=28';
import { OfflineCtx } from './offline.mjs';
import { Beds as Ambience } from './beds.js?v=28';
import { Score, WORKS, parseLine, parseChords } from './score.js?v=28';
import { KIT, SPACES, DRUMS, rangeOf, jobs, bake } from './bake.js?v=28';
import { makeCtx } from './mockaudio.mjs';
const form = [];

let checks = 0;
const check = (ok, what) => { if (!ok) throw new Error('FAILED: ' + what); checks++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

// === logic ===
{ // envelopes
  const s = C.env(1, 0, [[0.01, 1, 'lin'], [0.2, 0, 'exp']]);
  check(s[0].t === 1 && s[0].v === 0 && s[0].k === 'set', 'env starts with a set');
  check(s.every((e, i) => i === 0 || e.t > s[i - 1].t), 'env times rise');
  check(s.every(e => e.k !== 'exp' || e.v > 0), 'no exponential ramp to zero');
  check(s[s.length - 1].v === 0 && near(C.envEnd(s), 1.212), 'env ends at zero after its stages');
  check(near(C.envAt(s, 1.005), 0.5) && near(C.envAt(s, 1.01), 1) && C.envAt(s, 1.11) < 0.02 && C.envAt(s, 1.11) > 0.005 && C.envAt(s, 5) === 0, 'env values');
  check(C.env(0, 0, [[0.1, 0.5]])[1].k === 'lin' && C.env(0, 0.2, [[0.1, 0.5]])[1].k === 'exp', 'the curve default');
  check(C.env(0, 1, [[0, 0.5]])[1].t > 0, 'a zero-length stage still moves on');
  let ok = true;
  for (let t = 1; t < 1.22; t += 0.001) { const v = C.envAt(s, t); if (!(v >= 0 && v <= 1)) ok = false; }
  check(ok, 'env stays within 0..1');
}
{ // voices
  const v = (end, prio, level, start = 0) => ({ end, prio, level, start });
  check(C.pickVoice([v(5, 5, 1), v(0.5, 5, 1)], 1, 1).i === 1 && !C.pickVoice([v(5, 5, 1), v(0.5, 5, 1)], 1, 1).steal, 'a free strip first');
  check(C.pickVoice([v(5, 5, 1), v(5, 3, 1), v(5, 4, 1)], 1, 5).i === 1, 'the lowest priority is cut');
  check(C.pickVoice([v(5, 5, 1), v(5, 5, 0.2), v(5, 5, 0.6)], 1, 5, 1).i === 1, 'then the quietest');
  check(C.pickVoice([v(5, 5, 1, 0.5), v(5, 5, 1, 0.1), v(5, 5, 1, 0.3)], 1, 5, 1).i === 1, 'then the oldest');
  check(C.pickVoice([v(5, 7, 1), v(5, 8, 1)], 1, 5) === null, 'a less important sound is dropped');
  check(C.pickVoice([v(5, 5, 1)], 1, 5, 0.2) === null, 'an equal but much quieter one too');
  check(C.pickVoice([], 1, 5) === null, 'no strips, no voice');
  const pool = Array.from({ length: 18 }, () => v(-1, 0, 0)), r = C.rng(4);
  let live = 0, t = 0, max = 0;
  for (let i = 0; i < 2000; i++) {
    t += r() * 0.02;
    const p = C.pickVoice(pool, t, r.int(1, 9), r());
    if (p) pool[p.i] = v(t + r.range(0.1, 2), r.int(1, 9), r(), t);
    live = pool.filter(x => x.end > t).length; max = Math.max(max, live);
  }
  check(max <= 18, 'never more voices than strips');
  const last = {};
  check(C.rateGate(last, 'a', 1, 0.1) && !C.rateGate(last, 'a', 1.05, 0.1) && C.rateGate(last, 'a', 1.11, 0.1) && C.rateGate(last, 'b', 1.11, 0.1), 'the rate gate');
}
{ // space
  const L = C.spatial({ sx: 100, sy: 300, w: 1000, h: 600, zoomOut: 0.2 }), R = C.spatial({ sx: 900, sy: 300, w: 1000, h: 600, zoomOut: 0.2 });
  check(L.pan < -0.5 && R.pan > 0.5 && near(L.gain, R.gain), 'left sounds left, right sounds right');
  const near1 = C.spatial({ sx: 500, sy: 300, w: 1000, h: 600, zoomOut: 0 }), far1 = C.spatial({ sx: 500, sy: 300, w: 1000, h: 600, zoomOut: 1 });
  check(near1.gain > far1.gain && near1.cutoff > far1.cutoff && near1.send < far1.send, 'zoomed out: quieter, duller, more room');
  const off = C.spatial({ sx: 2200, sy: 300, w: 1000, h: 600, zoomOut: 0.2 });
  check(off.far && off.gain < R.gain * 0.5 && off.cutoff < R.cutoff * 0.5 && off.pan === 1, 'off the screen: far');
  check(C.spatial({}).pan === 0 && !C.spatial({ sx: NaN, sy: 1 }).far, 'no place: the middle');
}
{ // battles
  const round = (o = {}) => ({ t: 'attack', p: 0, from: 1, to: 2, a: [6, 5, 4], d: [3, 2], lossA: 1, lossD: 1, conquered: false, moved: 0, foe: 3, ...o });
  const g = C.groupActions([{ t: 'place', p: 0, terr: 1, n: 3 }, round(), round(), round({ conquered: true, moved: 3 }), round({ from: 2, to: 5 }), { t: 'turn', p: 1 }, round({ from: 2, to: 5 })]);
  check(g.length === 5 && g[1].type === 'battle' && g[1].rounds === 3 && g[1].lossA === 3 && g[1].conquered && g[1].moved === 3, 'a blitz is one battle');
  check(g[2].rounds === 1 && g[4].rounds === 1 && g[3].d.t === 'turn', 'other actions split battles');
  check(C.groupActions([round({ conquered: true }), round()]).length === 2, 'a conquest ends the battle');
  const one = C.planBattle(g[2], C.rng(1)), blitz = C.planBattle(g[1], C.rng(1));
  check(one.every((c, i) => i === 0 || c.at >= one[i - 1].at) && blitz.every((c, i) => i === 0 || c.at >= blitz[i - 1].at), 'cues by time');
  check(one.length >= 3 && one.length <= 6 && one[one.length - 1].at < 0.5, 'one roll: a few cues, short');
  const names = blitz.map(c => c.name);
  check(names[0] === 'rumble' && names.includes('volley') && names.includes('explosion') && names.includes('rout') && names[names.length - 1] === 'flag', 'a won blitz: bed, waves, rout, flag');
  const big = { ...g[1], rounds: 14, lossA: 10, lossD: 12 }, small = { ...g[1], rounds: 2, lossA: 0, lossD: 2 };
  const pb = C.planBattle(big, C.rng(2)), ps = C.planBattle(small, C.rng(2));
  check(C.battleLength(big) > C.battleLength(small) * 2 && C.battleIntensity(big) > C.battleIntensity(small) && pb.length > ps.length * 1.5 && pb.length <= 60, 'a longer, bloodier blitz lasts and layers more');
  check(pb[pb.length - 1].at > 2.5 && pb.filter(c => c.at < 1).length < pb.length * 0.6, 'its cues are spread over its length');
  const thin = C.planBattle(big, C.rng(2), { mine: false, thin: true });
  check(thin.length < pb.length / 2 && thin[thin.length - 1].at < pb[pb.length - 1].at * 0.6 && thin.every(c => c.gain <= 1), "a computer turn's battle is short and sparse");
  const lost = C.planBattle({ ...big, conquered: false }, C.rng(2));
  check(!lost.some(c => c.name === 'flag') && lost.some(c => c.name === 'rout' && c.where === 'from'), 'a broken attack: no flag, the attackers run');
  check(pb.every(c => c.size >= 0 && c.size <= 1 && c.gain > 0 && c.gain <= 1 && (c.where === 'from' || c.where === 'to') && RECIPES[c.name]), 'cues are well formed');
}
{ // the pieces: form, length, no repetition, the craft of the writing
  // What counts as the same: instrument, place in the bar, pitch and length of every note. Strength and the small
  // unevenness of the players are left out on purpose: they would make everything unique without meaning it.
  const key = (n) => `${n.ins}|${n.g}|${Math.round(n.at * 24)}|${Math.round(n.midi * 4)}|${Math.round(n.dur * 12)}`;
  const calm = (n) => n.g === 'base' || n.g === 'calm';
  const titles = new Set(), keys = new Set();
  for (const id of Object.keys(WORKS)) {
    const S = new Score(id, 5), W = WORKS[id], bars = Array.from({ length: S.bars }, (_, i) => S.bar(i)), min = S.seconds / 60, main = id !== 'menu';
    titles.add(W.title); if (main) keys.add(W.tonic % 12);
    check(main ? min >= 28 && min <= 34 : min >= 4 && min <= 8, `${id}: ${min.toFixed(1)} minutes before it comes round`);
    check(near(S.seconds, S.sections.reduce((a, x) => a + x.seconds, 0), 1e-3) && S.sections.every((x, i) => i === 0 || x.from === S.sections[i - 1].from + S.sections[i - 1].bars), `${id}: the form is closed, section after section`);
    if (main) check(S.movements.length === 6 && S.movements.every(m => m.seconds > 200 && m.seconds < 400 && m.name) && new Set(W.movements.map(m => m.tempo)).size >= 5 && Object.keys(W.themes).length >= 5
      && new Set(S.sections.map(x => x.m)).size >= 3 && new Set(S.sections.map(x => x.key)).size >= 4, `${id}: six movements of 3 to 7 minutes, at least five themes, three modes, four keys`);
    const sound = bars.map(b => b.notes.filter(calm).map(key).sort().join(' '));
    for (const w of [8, 4]) {
      const seen = new Map(); let again = -1;
      for (let i = 0; i + w <= sound.length; i++) { const k = sound.slice(i, i + w).join('/'); if (seen.has(k)) { again = i; break; } seen.set(k, i); }
      check(again < 0, `${id}: no ${w} bars (all voices, without strength and timing) come twice in ${S.bars} bars` + (again < 0 ? '' : ': bar ' + again));
    }
    const twice = sound.length - new Set(sound).size - (sound.filter(x => !x).length > 1 ? sound.filter(x => !x).length - 1 : 0);
    check(twice <= S.bars * 0.02, `${id}: even single bars hardly return (${twice} of ${S.bars})`);
    check(S.bar(S.bars + 9).round === 1 && S.bar(S.bars + 9).sec === S.bar(9).sec && Array.from({ length: 16 }, (_, i) => S.bar(S.bars + 8 + i).notes.map(key).join(' ')).join() !== Array.from({ length: 16 }, (_, i) => S.bar(8 + i).notes.map(key).join(' ')).join(), `${id}: the second time round is varied`);
    const same = new Score(id, 5), other = new Score(id, 6), text = (X) => Array.from({ length: 24 }, (_, i) => JSON.stringify(X.bar(i + 16).notes)).join();
    check(text(same) === text(S) && text(other) !== text(S), `${id}: the same seed, the same notes; another seed, others`);
    // the notes themselves
    let ok = true, lo = 200, hi = 0, most = 0, quiet = 0, lead = 0, fights = 0;
    for (const b of bars) {
      for (const n of b.notes) {
        if (!(n.at >= 0 && n.at < b.len + 1e-6 && n.dur > 0 && n.vel > 0 && n.vel <= 1 && Math.abs(n.pan) <= 1 && Math.abs(n.o) < 0.1)) ok = false;
        const R = rangeOf(n.ins); if (R) { lo = Math.min(lo, n.midi); hi = Math.max(hi, n.midi); if (n.midi < R[0] - 4 || n.midi > R[1] + 6) ok = false; } else if (!DRUMS.includes(n.ins)) ok = false;
      }
      const c = b.notes.filter(calm); most = Math.max(most, b.notes.length / b.seconds); if (!c.length) quiet++; if (c.some(n => n.lead)) lead++; if (b.notes.length > c.length) fights++;
    }
    check(ok && lo >= 26 && hi <= 98, `${id}: every note has a player who can reach it (${lo}..${hi})`);
    check(most < 24, `${id}: at most ${most.toFixed(1)} notes a second, the fight's layers included`);
    check(quiet >= (main ? 5 : 1) && lead / S.bars > 0.4 && lead / S.bars < 0.92, `${id}: silences (${quiet} bars), the tune rests in ${Math.round(100 - 100 * lead / S.bars)} % of the bars`);
    check(fights > S.bars * 0.9 - quiet, `${id}: a fight finds its layer in every section`);
    // the tune stands on its chords; held voices do not rub against it; the bass and the upper voices keep apart
    let strong = 0, fit = 0, held = 0, rub = 0, moves = 0, jumps = 0, para = 0;
    for (const s of S.sections) {
      const out = S.compose(s, 0), pcOf = (m) => ((Math.round(m) % 12) + 12) % 12;
      out.tune.forEach((n) => {
        if (n.grace || n.dur < 0.9) return;
        const i = out.chords.findLastIndex(c => c.at <= n.at + 1e-6), set = new Set([...out.pads[i], out.roots[i]].map(pcOf));
        if (n.at % s.T.len < 0.01) { strong++; if (set.has(pcOf(n.midi))) fit++; }
        for (const b of out) for (const p of b) if (p.pad && p.g === 'base' && Math.min(n.at + n.dur, p.abs + p.dur - 0.2) - Math.max(n.at, p.abs) >= 0.9) { held++; const d = pcOf(n.midi - p.midi); if (d === 1 || d === 11) rub++; }
      });
      for (let i = 1; i < out.pads.length; i++) for (let v = 0; v < 3; v++) {
        moves++; const d = Math.abs(out.pads[i][v] - out.pads[i - 1][v]); if (d > 7) jumps++;
        const b0 = pcOf(out.pads[i - 1][v] - out.roots[i - 1]), b1 = pcOf(out.pads[i][v] - out.roots[i]); if (b0 === b1 && (b0 === 7 || b0 === 0) && (out.pads[i][v] - out.pads[i - 1][v]) * (out.roots[i] - out.roots[i - 1]) > 0) para++;
      }
    }
    check(fit / strong > 0.88, `${id}: ${Math.round(100 * fit / strong)} % of the tune's long first notes belong to their chord`);
    check(rub / held < 0.06, `${id}: ${(100 * rub / held).toFixed(1)} % of the held voices lie a semitone from the tune`);
    check(jumps / moves < 0.03 && para / moves < 0.05, `${id}: the pad moves calmly (${(100 * jumps / moves).toFixed(1)} % leaps over a fifth), ${(100 * para / moves).toFixed(1)} % parallel fifths or octaves with the bass`);
    form.push(`${id} «${W.title}»: ${min.toFixed(1)} min, ${S.bars} bars, ${S.sections.length} sections: ` + S.movements.map(m => `${m.name} ${Math.floor(Math.round(m.seconds) / 60)}:${String(Math.round(m.seconds) % 60).padStart(2, '0')}`).join(', '));
  }
  check(titles.size === 5 && keys.size === 4, 'every map has its own piece and its own key note');
  check(new Score('atlantis', 1).id === 'welt', 'a map without a piece gets the world\'s');
  let threw = 0; for (const f of [() => parseLine('1q 9q'), () => parseChords('1 | 4:1', 4)]) { try { f(); } catch { threw++; } }
  check(threw === 2, 'a slip of the pen in works.js is an error');
}
{ // tension
  check(near(C.tensionDecay(0.8, 9), 0.4) && C.tensionDecay(0.8, 60) < 0.01, 'the tension halves in 9 s');
  check(C.tensionBump(0, { attacked: true, intensity: 1 }) > C.tensionBump(0, { mine: true, intensity: 1 }) && C.tensionBump(0, { mine: true, intensity: 1 }) > C.tensionBump(0, {}) && C.tensionBump(0.95, { attacked: true }) === 1, 'the tension rises with battles');
  let mono = true;
  for (let t = 0; t < 1; t += 0.05) { const a = C.musicMix(t), b = C.musicMix(t + 0.05); if (b.tens < a.tens || b.perc < a.perc || b.calm > a.calm) mono = false; }
  check(mono && C.musicMix(0).tens === 0 && C.musicMix(0).perc === 0 && C.musicMix(1).tens === 1, 'the layers follow the tension');
}
{ // ambience
  const a = C.ambienceMix({ sea: 1, zoomOut: 0, night: 0 }), b = C.ambienceMix({ sea: 0, zoomOut: 0, night: 0 }), c = C.ambienceMix({ sea: 0.5, zoomOut: 1, night: 0 }), n = C.ambienceMix({ sea: 0, zoomOut: 0, night: 1 });
  check(a.sea > b.sea * 3 && a.foam > 0.9 && b.foam === 0, 'more sea over water');
  check(c.wind > a.wind * 3 && c.whistle > 0 && a.whistle === 0, 'wind when zoomed out');
  check(n.insects > 0.9 && b.insects === 0 && a.gulls > 0.9 && n.gulls === 0 && n.sea < b.sea, 'the night: no gulls, insects over land, quieter');
}
const logic = checks;

// === graphs ===
globalThis.setTimeout = ((orig) => (fn, ms) => orig(fn, 0))(globalThis.setTimeout);     // stop() tidies up after a moment

const cost = {};
{ // every sound, three sizes, twenty times each (the random source takes other paths)
  const ctx = makeCtx(), eng = new Engine(ctx, { seed: 3, sync: true });
  const base = ctx.nodes;
  check(base < 180, `the engine's fixed graph: ${base} nodes`);
  const buf = eng.noise.pink.getChannelData(0);
  let p = 0, e = 0;
  for (const v of buf) { p = Math.max(p, Math.abs(v)); e += v * v; }
  check(p < 1 && Math.sqrt(e / buf.length) > 0.05, 'the pink noise is level');
  for (const kind of ['white', 'brown']) { let q = 0; for (const v of eng.noise[kind].getChannelData(0)) q = Math.max(q, Math.abs(v)); check(q <= 1.0001 && q > 0.3, kind + ' noise within range: ' + q.toFixed(2)); }
  const ir = eng.reverb.buffer.getChannelData(0);
  check(Math.abs(ir[ir.length - 1]) < 0.002 && ir.length === Math.floor(44100 * 2.6), 'the land\'s answer dies away');
  { // the computed samples: within range, no step at the start, none at the loop's seam, silent at the end
    const names = new Set([...KIT.flat(), ...SPACES]); for (const id of Object.keys(WORKS)) for (const n of new Score(id).instruments()) names.add(n);
    let mb = 0;
    for (const job of jobs([...names])) {
      const b = bake(job, 44100);
      for (const d of b.data) {
        let top = 0, step = 0; mb += d.byteLength / 1e6;
        for (let i = 0; i < d.length; i++) { const v = d[i]; if (!Number.isFinite(v)) throw new Error('FAILED: ' + job + ' is not a number at ' + i); const a = Math.abs(v); if (a > top) top = a; if (i) { const q = Math.abs(v - d[i - 1]); if (q > step) step = q; } }
        check(top > 0.02 && top < 3, `${job}: peak ${top.toFixed(2)}`);
        if (b.loop) { const i0 = Math.round(b.loop[0] * b.sr), i1 = Math.min(d.length, Math.round(b.loop[1] * b.sr)), seam = Math.abs(d[i1 - 1] + (d[i1 - 1] - d[i1 - 2]) - d[i0]); check(seam <= step * 1.05 + 0.01, `${job}: the loop closes (${seam.toFixed(3)} against steps of ${step.toFixed(3)})`); }
        else check(Math.abs(d[d.length - 1]) < 0.01 && Math.abs(d[0]) < 0.35, `${job}: begins and ends in silence`);
      }
      if (b.loop && b.root) check(Math.abs(b.root - Math.round(b.root)) < 0.06, `${job}: in tune (${b.root.toFixed(3)})`);
    }
    check(mb < 220, `all samples of all maps: ${mb.toFixed(0)} MB (one map holds a fraction)`);
  }
  for (const [name, R] of Object.entries(RECIPES)) {
    let longest = 0, nodes = 0;
    for (let i = 0; i < 20; i++) {
      for (const size of [0, 0.5, 1]) {
        ctx.currentTime += 10; eng.last = {};
        const n0 = ctx.nodes, end = eng.play(name, { size, rounds: 1 + i, result: ['win', 'loss', 'mixed'][i % 3], dur: 0.5 + i * 0.3 });
        check(end > ctx.currentTime && end - ctx.currentTime < 12.5, `${name} ends in time (${(end - ctx.currentTime).toFixed(2)} s)` + (eng.lastError || ''));
        longest = Math.max(longest, end - ctx.currentTime); nodes = Math.max(nodes, ctx.nodes - n0);
      }
    }
    check(nodes <= 420, `${name}: ${nodes} nodes`);
    check(typeof R.about === 'string' && R.about.length > 10, name + ' says what it is');
    cost[name] = { nodes, s: Math.round(longest * 100) / 100 };
  }
  check(eng.stats.errors === 0, 'no recipe threw: ' + (eng.lastError || ''));
}
{ // the voice limit under a burst, the gate, the sweep
  const ctx = makeCtx(), eng = new Engine(ctx, { seed: 5, sync: true });
  ctx.currentTime = 1;
  for (let i = 0; i < 500; i++) { eng.last = {}; eng.play(['explosion', 'volley', 'shot', 'cannon', 'rout', 'click', 'dice', 'gull'][i % 8], { size: 1, gain: 0.3 + (i % 7) / 10 }); }
  ctx.currentTime = 1.01;
  check(eng.active() <= 27 && eng.active() >= 20, `500 sounds at once: ${eng.active()} voices`);
  check(eng.stats.stolen + eng.stats.dropped >= 470 && eng.stats.started === 500 - eng.stats.dropped, `the rest is cut or dropped (${eng.stats.stolen} cut, ${eng.stats.dropped} dropped)`);
  const before = eng.stats.started;
  for (let i = 0; i < 10; i++) eng.play('explosion', { size: 1 });
  check(eng.stats.gated >= 9 && eng.stats.started - before <= 1, 'the same sound ten times in one instant plays once');
  check(eng.play('nothing') === 0 && eng.play('shot', { gain: 0 }) === 0, 'an unknown or silent sound is not started');
  ctx.currentTime = 30; eng.sweep();
  check(eng.active() === 0 && eng.dying.length === 0 && Object.values(eng.pools).every(p => p.every(s => s.head === null)), 'after the end everything is disconnected');
  eng.hush();
  const lazy = new Engine(ctx, { seed: 5 });
  check(lazy.play('volley') === 0 && lazy.stats.errors === 0 && lazy.play('click') > 0, 'before the samples are made a volley is silent, a click is not');
  await lazy.prepare();
  check(lazy.play('volley') > 0 && lazy.reverb.buffer && !lazy.lastError, 'then it sounds, also where a browser has no worker');
}
{ // the director: a blitz, a computer turn, fx, offline (scheduled in audio time)
  const ctx = makeCtx(), eng = new Engine(ctx, { seed: 6, sync: true });
  const bumps = [];
  const host = { reduced: false, human: () => 0, fxLevel: () => 2, bump: (o) => bumps.push(o), gained: () => 1,
    locate: (tid) => C.spatial({ sx: 100 + tid * 50, sy: 300, w: 1000, h: 600, zoomOut: 0.3 }), locateXZ: () => C.spatial({ sx: 5000, sy: 300, w: 1000, h: 600, zoomOut: 0.3 }) };
  const dir = new Director(eng, host, { seed: 2, offline: true });
  const round = (p, from, to, foe, last) => ({ t: 'attack', p, from, to, a: [6, 4, 2], d: [5, 3], lossA: 1, lossD: 1, conquered: !!last, moved: last ? 3 : 0, foe });
  dir.handle(Array.from({ length: 10 }, (_, i) => round(0, 1, 2, 3, i === 9)));
  const mine = eng.stats.started;
  check(mine >= 18 && bumps.length === 1 && bumps[0].mine && !bumps[0].attacked, `a blitz of ten rounds: ${mine} sounds started, ${eng.stats.dropped} dropped, ${eng.stats.gated} gated`);
  const ai = [];
  for (let k = 0; k < 9; k++) for (let i = 0; i < 3; i++) ai.push(round(2, 4, 5 + k, 3, i === 2));
  dir.t0 = 20; ctx.currentTime = 20;
  dir.handle([{ t: 'turn', p: 2 }, { t: 'place', p: 2, terr: 4, n: 3 }, ...ai, round(2, 4, 1, 0, true), { t: 'fortify', p: 2, from: 4, to: 5, n: 2 }, { t: 'eliminated', p: 0, by: 2 }, { t: 'over', winner: 2 }]);
  check(bumps.length === 11 && bumps[10].attacked, "a computer's turn: ten battles, one on the human");
  check(eng.stats.started - mine < 90, `…thinned: ${eng.stats.started - mine} sounds for ten battles`);
  dir.t0 = 60; ctx.currentTime = 60;
  dir.handle([{ t: 'newgame' }, { t: 'turn', p: 0 }, { t: 'phase', p: 0, phase: 'attack' }, { t: 'card', p: 0 }, { t: 'trade', p: 0 }, { t: 'place', p: 0, terr: 1, n: 5 }, null, { t: 'unknown' }]);
  const s0 = eng.stats.started;
  ctx.currentTime = 80;
  for (const t of ['shot', 'volley', 'cannon', 'tankshot', 'impact', 'explosion', 'march', 'flag', 'rout', 'parachute', 'place', 'nonsense']) dir.fx({ t, x: 1, z: 2, size: 0.5 });
  dir.fx(null); dir.fx({ t: 'shot' });
  check(eng.stats.started - s0 >= 8, 'the picture\'s moments sound (far ones as the distant battle)');
  check(eng.stats.errors === 0, 'the director made no sound throw: ' + (eng.lastError || ''));
  // live mode: a kind the picture plays is left to the picture
  const live = new Director(eng, host, { seed: 2 });
  check(live.fxLive('volley') && !live.fxLive(null) && !dir.fxLive('volley'), 'with the effects on the picture makes the battle sounds');
  ctx.currentTime = 100;
  live.battle({ type: 'battle', p: 0, from: 1, to: 2, foe: 3, rounds: 8, lossA: 4, lossD: 6, conquered: true, moved: 2, a: [6], d: [1] });
  check(live.timers.size === 0, 'then a battle adds nothing the picture plays');
  live.cancel();
  check(live.timers.size === 0, 'cancel drops everything pending');
  { // a fight on the screen: the view's cues at 2.4 times their pace, as it sends them
    const run = (mine, ms, skipAt = 1e9) => {
      const names = [], play = eng.play.bind(eng), t0 = ctx.currentTime += 20;
      eng.play = (n, o, w) => { const e = play(n, o, w); if (e) names.push([n, ctx.currentTime - t0]); return e; };
      live.battleEvent({ state: 'start', ms, mine, force: 12, conquered: true });
      let skipped = false;
      for (let t = 0; t < ms / 1000 + 1.5; t += 0.02) {
        ctx.currentTime = t0 + t; eng.sweep(); const i = Math.round(t / 0.02);
        if (t >= skipAt && !skipped) { skipped = true; live.battleEvent({ state: 'skip', conquered: true }); }
        if (t < ms / 1000) { if (i === 0) live.fx({ t: 'march', x: 1, z: 1, size: 0.4 }); if (i % 8 === 4) live.fx({ t: 'volley', x: 1, z: 1, size: 0.6 }); if (i % 22 === 12) { live.fx({ t: 'cannon', x: 1, z: 1, size: 0.8 }); live.fx({ t: 'explosion', x: 1, z: 1, size: 0.5 }); live.fx({ t: 'impact', x: 1, z: 1, size: 0.7 }); } if (i % 15 === 9) live.fx({ t: 'impact', x: 1, z: 1, size: 0.3 }); }
        if (Math.abs(t - ms / 1000) < 0.011) live.fx({ t: 'flag', x: 1, z: 1, size: 0.8 });
      }
      eng.play = play; live.cancel();
      return names;
    };
    host.locateXZ = () => C.spatial({ sx: 500, sy: 300, w: 1000, h: 600, zoomOut: 0.2 });
    const own = run(true, 3200), count = (l, n) => l.filter(x => x[0] === n).length, at = (l, n) => l.filter(x => x[0] === n).map(x => x[1]);
    const gaps = at(own, 'volley').slice(1).map((t, i) => t - at(own, 'volley')[i]);
    check(own[0][0] === 'march' && count(own, 'rumble') === 1 && count(own, 'march') === 1 && count(own, 'flag') === 1 && own[own.length - 1][0] === 'flag', 'one\'s own fight: the run-up, the fire over its bed, the flag at the end');
    check(count(own, 'volley') >= 5 && count(own, 'volley') <= 9 && Math.min(...gaps) >= 0.35 && count(own, 'cannon') >= 3 && own.length < 34, `…its volleys have room (${count(own, 'volley')} of 20 cues, ${Math.min(...gaps).toFixed(2)} s apart), ${own.length} sounds in all`);
    { // what exactly it was (the cue's v): blades for the older wars, over their own fray
      const got = [], play = eng.play.bind(eng); eng.play = (n, o, w) => { got.push([n, o.old]); return play(n, o, w); };
      ctx.currentTime += 10; live.battleEvent({ state: 'start', ms: 3000, mine: true, force: 20 });
      for (const [t, v] of [['march', 'hooves'], ['volley', 'arrows'], ['impact', 'melee'], ['cannon', 'catapult'], ['rout', 'elephant'], ['impact', 'splash'], ['march', 'charge'], ['volley', 'musket']]) { ctx.currentTime += 0.3; live.fx({ t, v, x: 1, z: 1, size: 0.6 }); }
      eng.play = play; live.battleEvent({ state: 'end' });
      check(got.map(x => x[0]).join(' ') === 'hooves rumble arrows melee catapult elephant splash march volley' && got[1][1] === true, 'the view names the weapon, the weapon sounds: ' + got.map(x => x[0]).join(' '));
    }
    { // six computers' fights at once: the ear gets a battle, not a wall
      const t0 = ctx.currentTime += 10; live.battleEvent({ state: 'start', ms: 1100, mine: false, force: 20 });
      const times = [], play = eng.play.bind(eng); eng.play = (n, o, w) => { const e = play(n, o, w); if (e) times.push(ctx.currentTime); return e; };
      for (let i = 0; i < 110; i++) { ctx.currentTime = t0 + i * 0.01; for (const [t, v, every] of [['volley', 'arrows', 9], ['volley', 'javelin', 11], ['impact', 'melee', 7], ['impact', 'stone', 13], ['cannon', 'catapult', 17], ['impact', undefined, 8], ['march', 'hooves', 23], ['impact', 'splash', 12], ['cannon', 'naval', 14], ['rout', undefined, 31]]) if (i % every === 3) live.fx({ t, v, x: 1, z: 1, size: 0.6 }); }
      eng.play = play; live.battleEvent({ state: 'end' });
      const worst = Math.max(...times.map(t => times.filter(q => q >= t && q < t + 0.499).length));
      check(times.length >= 8 && worst <= 8, `six fights at once: ${times.length} sounds in 1.1 s, at most ${worst} in half a second`);
    }
    const his = run(false, 1100);
    check(his.length <= 12 && count(his, 'volley') <= 3 && count(his, 'flag') === 1, `a computer's fight: ${his.length} sounds`);
    const cut = run(true, 3200, 1), late = cut.filter(x => x[1] > 1.02);
    check(late.length === 0 && cut.filter(x => x[0] === 'flag').length === 1, 'skipped: one short stroke of the flag, nothing the picture still sends');
    check(!eng.pools.sfx.some(s => s.head && s.end > ctx.currentTime && s.name === 'rumble') && live.fight === null, '…and the bed has died away');
    live.told = false; ctx.currentTime += 10; live.fx({ t: 'march', x: 1, z: 1, size: 0.4 });
    check(live.fight && live.fight.mine && live.fight.sec === 3.2, 'a view that sends no fight events: the first march begins it');
    ctx.currentTime += 0.5; live.settle(); check(live.fight === null && live.deafUntil > ctx.currentTime, '…and the game\'s going on early is a skip');
    live.fx({ t: 'dice', x: 1, z: 1, size: 0.5 }); const d0 = eng.stats.started; live.dice({ rounds: 1, lossA: 0, lossD: 2, conquered: false, a: [6], d: [1] });
    check(eng.stats.started === d0, 'a throw that was seen and heard is not thrown again');
    check(eng.stats.errors === 0, 'no sound of the fight threw: ' + (eng.lastError || ''));
  }
}
{ // music and ambience
  const ctx = makeCtx(), eng = new Engine(ctx, { seed: 7, sync: true }), n0 = ctx.nodes;
  const m = new Music(eng, { seed: 3, map: 'welt', sync: true });
  m.start(0);
  const built = ctx.nodes - n0;
  check(built < 30, `the music's stage: ${built} nodes, the seats come with the players`);
  const secs = m.schedule(64, () => 0) - 0.05, calm = ctx.nodes - n0 - built;
  check(calm / secs < 16, `64 calm bars: ${(calm / secs).toFixed(1)} nodes a second`);
  const n1 = ctx.nodes, hot = m.schedule(16, () => 1, 400, 24) - 400;
  check((ctx.nodes - n1) / hot > calm / secs * 1.3 && (ctx.nodes - n1) / hot < 48, `in a fight: ${((ctx.nodes - n1) / hot).toFixed(1)} nodes a second`);
  m.stop(); m.sync = false;
  const live = new Music(eng, { seed: 3, map: 'mittelmeer', sync: true });
  ctx.currentTime = 1; live.start(); live.sync = false; live.tick(); live.bump({ mine: true, intensity: 1 });
  let top = 0; for (let i = 0; i < 4 * 240; i++) { ctx.currentTime += 0.25; if (i % 40 === 0) live.bump({ attacked: true, intensity: 1 }); live.tick(); for (const x of [...live.deck.live]) if (x.t1 < ctx.currentTime) x.onended(); top = Math.max(top, live.deck.live.size); }
  check(live.tension > 0 && live.bar > 60 && live.next > ctx.currentTime && live.notes > 800, `four minutes live: ${live.bar} bars, ${live.notes} notes, at most ${top} at once, ${live.skipped} left out`);
  check(top <= 64 && live.skipped < live.notes * 0.02, `the limit of notes at once holds and is hardly ever reached (${top}, ${live.skipped} of ${live.notes} left out)`);
  ctx.currentTime += 300; live.tick();
  check(live.next > ctx.currentTime && live.next < ctx.currentTime + 9, 'after a sleep the music goes on from now');
  live.sync = true;
  const at = live.place, old = live.deck;
  check(live.setMap('nordamerika') && live.map === 'nordamerika' && live.deck !== old && live.deck.begun && live.bar === 0 && !live.setMap('nordamerika'), 'another map: the old piece fades, the new one begins, without a reload');
  live.tick(); check(live.now.title === WORKS.nordamerika.title && live.notes > 0, '…and plays');
  live.setMap('mittelmeer', at); check(live.bar > 0 && live.bar <= at.bar && live.score.sectionAt(live.bar).from === live.bar && live.seed === at.seed, 'back again: it goes on at the section where it was');
  live.place = { map: 'welt', bar: 7 }; live.place = { map: 'mittelmeer', bar: NaN }; live.place = null; check(live.map === 'mittelmeer', 'a strange place is ignored');
  live.stop(); check(!live.on, 'the live music stops');
  m.start(); m.stop(); m.sync = true;
  m.stop(); m.stop(); check(!m.on, 'the music stops');
  m.start(); check(m.on && m.deck.begun, '…and starts again');
  const a0 = ctx.nodes, a = new Ambience(eng);
  a.start(0); a.set(C.ambienceMix({ sea: 1, zoomOut: 0.2, night: 0.3 }));
  check(ctx.nodes - a0 < 70, `the ambience's graph: ${ctx.nodes - a0} nodes`);
  const s0 = eng.stats.started, r = C.rng(8);
  for (let i = 0; i < 40000; i++) { ctx.currentTime += 0.25; a.tick(0.25, C.ambienceMix({ sea: 1, zoomOut: 0.2, night: i % 2 }), r); }
  const details = eng.stats.started - s0;
  check(details >= 40 && details <= 400, `sparse details: ${details} in ${Math.round(40000 * 0.25 / 60)} minutes`);
  a.stop(); check(!a.on, 'the ambience stops');
}
{ // what does not sound is not connected; nothing at all: the context sleeps
  const ctx = makeCtx(), eng = new Engine(ctx, { seed: 9, sync: true }), run = (s) => { for (const t1 = ctx.currentTime + s; ctx.currentTime < t1;) { ctx.currentTime += 0.25; eng.sweep(); eng.rest(true); } };
  let slept = 0; ctx.suspend = () => { slept++; ctx.state = 'suspended'; return Promise.resolve(); }; ctx.resume = () => { ctx.state = 'running'; return Promise.resolve(); };
  check(eng.quiet && eng.trim.outs === 0 && eng.reverbOut.outs === 0 && eng.roomOut.outs === 0, 'a fresh engine: limiter, land and room hang in the air');
  eng.play('cannon', { size: 0.5 });
  check(!eng.quiet && eng.trim.outs === 1 && eng.reverbOut.outs === 1 && eng.reverb.outs === 1 && eng.roomOut.outs === 0, 'a shot: limiter and land are connected, the room is not');
  run(2); check(!eng.quiet && !slept, '…while it and its echo last'); run(12);
  check(eng.quiet && eng.trim.outs === 0 && eng.reverbOut.outs === 0 && eng.pools.sfx.every(s => !s.wired), '…and let go afterwards');
  check(slept === 1 && eng.resting, 'after three seconds of nothing the context sleeps');
  const woken = eng.play('click') > 0; await null; await null;
  check(woken && ctx.state === 'running' && !eng.resting && eng.roomOut.outs === 1, 'the next sound wakes it');
}
{ // what has sounded once is ready from then on, its echo too
  const ctx = new OfflineCtx(48000, 48000), eng = new Engine(ctx, { seed: 9, sync: true });
  eng.Offline = class extends OfflineCtx { constructor(ch, len, sr) { super(len, sr); this.constructor.most = Math.max(this.constructor.most, ++this.constructor.now); } static now = 0; static most = 0; async startRendering() { await null; const { l, r } = this.render(), b = this.createBuffer(2, l.length, this.sampleRate); b.getChannelData(0).set(l); b.getChannelData(1).set(r); this.constructor.now--; return b; } };
  const play = async (name, o) => { const n = eng.stats.nodes; eng.last = {}; eng.play(name, o, 0.1); const made = eng.stats.nodes - n; for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 0)); return made; };
  for (const [name, o] of [['volley', { size: 0.6 }], ['shell', {}], ['flag', { size: 0.5 }], ['die', { size: 0.4 }], ['rumble', { size: 0.5, dur: 2.2 }]]) {
    const first = await play(name, o), again = await play(name, o), shelf = Object.entries(eng.frozen).find(([k]) => k.startsWith(name))?.[1] || [];
    check(again <= 4 && shelf.length >= 1 && shelf.every(x => [x.dry, x.wet].every(b => b.getChannelData(0).some(v => Math.abs(v) > 1e-4))) && !eng.lastError, `${name}: ${first} nodes the first time, ${again} from then on, with its echo` + (eng.lastError || ''));
  }
  for (const name of ['shot', 'impact', 'cannon', 'explosion']) eng.play(name, { size: 0.5 }, 0.2); await eng.queue; check(eng.Offline.most === 1 && eng.frozen['cannon{"size":0.5}'].length === 3, 'one rendering at a time, whatever comes at once');
  const n = Object.keys(eng.frozen).length; await play('volley', { size: 0.62 }); check(Object.keys(eng.frozen).length === n, 'nearly the same size is the same'); await play('volley', { size: 0.1 }); check(Object.keys(eng.frozen).length === n + 1, 'another size is made on its own');
  eng.tonal = { shift: 3, minor: false }; await play('flag', { size: 0.5 }); check(Object.keys(eng.frozen).length === n + 2, 'the flag\'s call in another key, too');
}
{ // the player's own decisions: the blow with the click, how it went, the conquest at once and not again when the flag goes up
  const ctx = makeCtx(), eng = new Engine(ctx, { seed: 6, sync: true }), got = [], play = eng.play.bind(eng), space = C.spatial({ sx: 500, sy: 300, w: 1000, h: 600, zoomOut: 1 });
  let gained = 0; const host = { reduced: false, human: () => 0, fxLevel: () => 2, bump() {}, gained: () => { const g = gained; gained = 0; return g; }, locate: () => space, locateXZ: () => space, ancient: () => false }, dir = new Director(eng, host, { seed: 2 });
  eng.play = (n, o, w) => { const e = play(n, o, w); if (e) got.push({ n, o, t: ctx.currentTime }); return e; }; dir.later = (s, k, fn) => { const t = ctx.currentTime; ctx.currentTime += s; fn(undefined); ctx.currentTime = t; };
  const names = () => got.splice(0).map(x => x.n + (x.o.step ? x.o.step : '') + (x.o.brief ? '-' : '')).join(' '), roll = (o) => dir.handle([{ t: 'attack', p: 0, from: 1, to: 2, foe: 3, a: [6], d: [1], lossA: 0, lossD: 1, conquered: false, moved: 0, ...o }]), click = (x = 1) => dir.battleEvent({ state: 'strike', x, z: 1, force: 8 });
  ctx.currentTime = 10; click(); check(got.length === 1 && got[0].t === 10 && got[0].o.space.delay === 0, 'the click: the blow at once, without the way from afar'); names();
  dir.battleEvent({ state: 'start', ms: 3200, mine: true, force: 8 }); dir.lastDie = ctx.currentTime; ctx.currentTime += 0.1; roll({}); check(names() === 'hit', 'a throw that struck');
  ctx.currentTime += 1; click(); dir.lastDie = ctx.currentTime; roll({ lossA: 2, lossD: 0 }); check(names() === 'strike1 setback', 'the next one higher; our own losses sound otherwise');
  ctx.currentTime += 1; click(); dir.lastDie = ctx.currentTime; roll({ conquered: true, moved: 2 }); check(names() === 'strike2 taken', 'the land is taken: the call comes with the result');
  ctx.currentTime += 2; dir.fx({ t: 'flag', x: 1, z: 1, size: 0.8 }); dir.battleEvent({ state: 'skip', conquered: true }); check(names() === '', '…and not again with the flag or the skipped show');
  ctx.currentTime += 1; click(5); dir.lastDie = ctx.currentTime; roll({ to: 5, conquered: true }); check(names() === 'strike taken-', 'another land at once: from the beginning, and brief');
  ctx.currentTime += 9; click(6); dir.lastDie = ctx.currentTime; gained = 1; roll({ to: 6, conquered: true }); check(names() === 'strike realm', 'the land that completes a continent: its call alone');
  ctx.currentTime += 9; click(7); dir.lastDie = ctx.currentTime; dir.handle([{ t: 'attack', p: 0, from: 1, to: 7, foe: 3, a: [6], d: [1], lossA: 0, lossD: 1, conquered: true, moved: 1 }, { t: 'over', winner: 0 }]); check(names() === 'strike taken- triumph', 'the last land: brief, then the fanfare');
  eng.takes = { ...eng.takes, blow: 'B' }; ctx.currentTime += 9; click(8); dir.lastDie = ctx.currentTime; roll({ to: 8, conquered: true }); dir.fx({ t: 'flag', x: 1, z: 1, size: 0.8 }); check(names() === 'flag', 'the older way is still there');
  const fresh = new Engine(makeCtx(), { seed: 6, sync: true }); fresh.play('strike', { size: 0.5 }); check(fresh.stats.nodes <= 6 && fresh.reverb.outs === 0 && eng.stats.errors + fresh.stats.errors === 0, `a blow is ${fresh.stats.nodes} nodes and no echo: ` + (eng.lastError || ''));
}
{ // the pieces as files: section after section on the beat, the fight beside it, another map, the net, an old browser
  const asked = [], settle = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setTimeout(r, 0)); }, ctx = makeCtx(), eng = new Engine(ctx, { seed: 7, sync: true }), starts = [];
  globalThis.fetch = async (u) => { asked.push(String(u).replace(/.*music\//, '').replace(/\?.*/, '')); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; };
  const make = ctx.createBufferSource; ctx.createBufferSource = () => { const s = make(), start = s.start; s.start = (t, o) => { starts.push([t, o]); start.call(s, t, o); }; return s; };
  const m = new Tracks(eng, { map: 'welt' }), S = m.score.sections, run = async (s) => { for (const t1 = ctx.currentTime + s; ctx.currentTime < t1;) { ctx.currentTime += 0.5; m.tick(); await settle(); } };
  ctx.fileSeconds = 46; m.start(); await settle();
  check(asked.join() === FILES.part('welt', LIST.welt[0]) && starts.length === 1 && m.deck.begun, 'the first section alone is fetched, and begins');
  const t0 = m.deck.parts[0].t0;
  await run(S[0].seconds - 12); check(asked.length === 1, 'the next one is not fetched before its time');
  await run(12.5);
  check(asked[1] === FILES.part('welt', LIST.welt[1]) && Math.abs(starts[1][0] - starts[0][0] - S[0].seconds) < 1e-6 && m.bar === S[1].from, 'it begins exactly where the first ends, and the place moves on');
  check(!m.busy && asked.length === 2, 'in peace no fight is fetched, and the tick may be slow');
  m.bump({ attacked: true, intensity: 1 }); m.bump({ attacked: true, intensity: 1 }); m.tick(); await settle();
  const hot = starts[starts.length - 1], p = m.deck.parts.find(x => x.fight && x.sec.i === 1);
  check(p && asked.includes(FILES.part('welt', LIST.welt[1], true)) && Math.abs((hot[0] - hot[1]) - (p.t0 - 0.05)) < 1e-6 && m.deck.x > 0.5 && m.busy, 'the tension rises: the fight joins in step with the calm');
  await run(60); check(m.deck.x === 0 && m.deck.parts.every(x => !x.fight) && !m.busy, '…and is let go when it has gone');
  const at = m.place, n = asked.length;
  check(m.setMap('nordamerika') && !m.setMap('nordamerika') && m.bar === 0, 'another map, another piece'); await settle();
  check(asked.length === n + 1 && asked[n].startsWith('nordamerika/') && m.now.title === WORKS.nordamerika.title, '…without a reload');
  m.setMap('welt', at); check(m.bar === at.bar && at.bar > 0, 'back again: it goes on at the section where it was');
  m.place = { map: 'mittelmeer', bar: 7 }; m.place = { map: 'welt', bar: NaN }; m.place = null; check(m.bar === at.bar, 'a strange place is ignored');
  await settle(); m.place = { map: 'welt', bar: 511 }; m.stop(); m.start(); await settle(); await run(S[55].seconds + 1); check(m.bar === 0, 'after the last section the first');
  m.stop(); m.stop(); check(!m.on && !m.deck, 'the music stops');
  ctx.fileSeconds = 0; m.start(); for (let i = 0; i < 40 && !m.live; i++) await settle();
  check(m.live && m.live.on, 'a browser that cannot read the files: the orchestra plays live'); m.tick(); m.stop(); check(!m.live, '…and stops');
  { // two people at one table, their audio clocks begun at other times and heard later: the same bar at the same moment
    ctx.fileSeconds = 46; let slept = 0; const gap = 0.12, lay = (t) => 100 + slept + t;      // seconds into the piece now
    const t1 = ctx.currentTime, d = new Tracks(eng, { map: 'welt', when: () => ({ t: lay(ctx.currentTime - t1), at: ctx.currentTime - gap }) }), true_ = (p) => p.t0 + gap - t1, from = starts.length;
    d.start(); await settle(); const p = d.deck.parts[0], off = (q) => Math.abs(lay(true_(q)) - q.sec.start);
    check(p.sec.i === S.findLast(s => s.start <= lay(gap)).i && off(p) < 1e-6 && starts[from][1] > 0, 'it begins in the middle of the section the others hear: ' + [off(p), p.sec.i]);
    for (let i = 0; i < 400 && d.deck.parts.at(-1).sec === p.sec; i++) { ctx.currentTime += 0.5; d.tick(); await settle(); }
    const q = d.deck.parts.at(-1); check(q.sec.i === p.sec.i + 1 && off(q) < 1e-6, 'and the next one is set by the common clock as well');
    for (const how of ['the audio stood still', 'the page did']) { if (how[4] === 'a') slept = 200; else ctx.currentTime += 200; ctx.currentTime += 3; d.tick(); await settle(); const r = d.deck.parts.at(-1); check(off(r) < 1e-6 && r.t0 < ctx.currentTime + 0.2 && r.end > ctx.currentTime, how + ': with them again'); }
    d.stop();
  }
  // the ambience
  ctx.fileSeconds = 32.2; const a = new Loops(eng), n0 = asked.length; a.start(); a.set(C.ambienceMix({ sea: 1, zoomOut: 0.2 })); await settle();
  check(asked.slice(n0).sort().join() === ['sea', 'wind'].map(k => FILES.bed(k, LIST.beds[k])).sort().join() && a.beds.sea.src.loop && !a.beds.insects.gain, 'by day, from near: the sea and the wind, no more');
  const ev = ctx.events; a.set(C.ambienceMix({ sea: 1, zoomOut: 0.2 })); check(ctx.events === ev, 'a camera that stands still changes nothing');
  a.set(C.ambienceMix({ sea: 0, zoomOut: 0.2, night: 1 })); await settle(); check(a.beds.insects.src && !a.beds.whistle.src, 'at night over land: the insects');
  a.set(C.ambienceMix({ sea: 1 })); ctx.currentTime += 6; a.set(C.ambienceMix({ sea: 1 })); check(!a.beds.insects.src && a.beds.sea.src, '…which stop by day');
  a.stop(); check(!a.on, 'the ambience stops'); check(eng.stats.errors === 0, 'no errors');
  ctx.fileSeconds = 40;
}
const graphs = checks - logic;

// === page ===
// sfx.js itself, in a page made of stubs: nothing before a gesture, the boot, actions, fx, mute, narration, hidden tab,
// and the same with audio that is missing or throws
async function page({ audio = 'ok', stored = null } = {}) {
  const L = {}, els = {}, store = { 'bollwerk.sfx': stored };
  const el = (id) => els[id] || (els[id] = { id, hidden: true, style: {}, dataset: {}, value: '50', checked: false, disabled: false, innerHTML: '', textContent: '', title: '', tagName: 'DIV',
    classList: { toggle() {} }, setAttribute() {}, addEventListener(t, f) { (this.on ||= {})[t] = f; }, getBoundingClientRect: () => ({ bottom: 40, right: 900 }), matches: () => false,
    contains: () => false, appendChild() {}, closest: () => null });
  const ctxs = [], toasts = [], asked = [], shared = { x: 0, y: 0, off: false };
  class AC {
    constructor() {
      if (audio === 'throws') throw new Error('audio broken');
      Object.assign(this, makeCtx(), { onstatechange: null });
      this.state = 'suspended'; ctxs.push(this);
    }
    resume() { this.state = 'running'; if (this.onstatechange) this.onstatechange(); return Promise.resolve(); }
    suspend() { this.state = 'suspended'; if (this.onstatechange) this.onstatechange(); return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
  }
  const terr = Array.from({ length: 12 }, (_, i) => ({ id: i, x: i * 5, z: (i % 3) * 4, adj: [(i + 1) % 12, (i + 11) % 12], owner: i < 6 ? 0 : 1 + (i % 2), armies: 3, cont: i < 4 ? 0 : 1 }));
  const state = { terr, players: [{ human: true, alive: true }, { alive: true }, { alive: true }], cur: 0, phase: 'attack', winner: null, error: null };
  const doc = { hidden: false, readyState: 'complete', head: el('head'), activeElement: null, getElementById: (id) => (id.startsWith('snd') ? el(id) : null), createElement: () => el('new' + Math.random()), querySelector: () => null,
    addEventListener(t, f) { (L['doc:' + t] ||= []).push(f); } };
  Object.assign(globalThis, { window: globalThis, document: doc, location: { search: '' }, innerWidth: 1200, innerHeight: 800,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, matchMedia: () => ({ matches: false }),
    addEventListener: (t, f) => { (L[t] ||= []).push(f); }, requestAnimationFrame: () => 0, queueMicrotask: (f) => Promise.resolve().then(f),
    bollwerk: { state, fx: { level: 2 }, camera: { tx: 20, tz: 4, zoom: 0.6 }, dayPhase: { phase: 0.3, night: false }, toast: (o) => toasts.push(o),
      projectPoint: (x, z) => { asked.push([x, z]); shared.x = x / 60; shared.y = 0.5; shared.off = x > 1e6; return shared; } } });
  if (audio === 'none') { delete globalThis.AudioContext; delete globalThis.webkitAudioContext; } else globalThis.AudioContext = AC;
  await import('./sfx.js?v=29&page=' + audio + (stored ? stored.length : ''));
  const fire = (t, e = {}) => { for (const f of L[t] || []) f({ target: el('board'), clientX: 5, clientY: 5, code: '', ...e }); };
  const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0)); };
  const api = globalThis.bollwerkSfx, tick = api.tick;
  return { L, els, el, ctxs, state, store, fire, settle, api, tick, doc, toasts, asked };
}
{
  const p = await page();
  check(p.api && p.ctxs.length === 0 && p.api.status().state === 'blocked' && p.els.snd.dataset.state === 'blocked' && p.els.snd.hidden === false, 'before a gesture: no audio context, the button says so');
  const round = (i, last) => ({ t: 'attack', p: 0, from: 1, to: 7, a: [6, 4, 2], d: [5, 3], lossA: 1, lossD: 1, conquered: !!last, moved: last ? 2 : 0, foe: 2 });
  p.fire('bollwerk:action', { detail: round(0) }); await p.settle(); p.tick();
  check(p.ctxs.length === 0 && p.api.status().actions === 1, 'an action before the first gesture makes no sound and no context');
  p.fire('pointerdown'); await p.settle(); p.tick();
  let s = p.api.status();
  check(p.ctxs.length === 1 && s.state === 'running' && s.button === 'on' && s.musicOn && s.ambOn && s.takes.volley === 'B' && s.takes.dice === 'A' && s.takes.place === 'A' && globalThis.bollwerk.sfx === p.api.info, 'the first gesture starts it: running, ambience and music on, the owner\'s takes (dry volley), bollwerk.sfx set');
  for (let i = 0; i < 8; i++) p.fire('bollwerk:action', { detail: round(i, i === 7) });
  await p.settle(); p.tick(); s = p.api.status();
  check(s.started >= 1 && s.tension > 0.15 && s.errors === 0 && s.source === 'action', `a blitz sounds and raises the tension (${s.started} sounds, tension ${s.tension})` + s.why);
  p.fire('bollwerk:fx', { detail: { t: 'explosion', x: 10, z: 4, size: 0.8 } }); p.fire('bollwerk:fx', { detail: { t: 'volley', x: 1e9, z: 4 } }); p.fire('bollwerk:fx', { detail: null });
  check(p.api.status().fx === 3 && p.api.status().errors === 0 && p.asked.some(a => a[0] === 10 && a[1] === 4), 'the picture\'s moments are taken and placed by the view\'s projection');
  p.tick();
  check(p.api.status().zoomOut === 0.4 && p.api.status().night === 0, 'the camera and the day come from the view');
  p.els['snd-music-on'].checked = false; p.els['snd-music-on'].on.change(); p.tick();
  check(!p.api.status().musicOn && !p.api.status().music, 'the music stops when it is switched off');
  const self = p.api.selftest();
  check(self.ok && self.started >= 3 && self.started < 40 && p.api.status().errors === 0, `the storm: ${self.started} started, ${self.stolen} cut, ${self.dropped} dropped, ${self.gated} gated` + p.api.status().why);
  p.fire('bollwerk:narration', { detail: { state: 'start' } });
  check(p.api.status().ducked && p.els.snd.dataset.state === 'ducked', 'the narration ducks, the button shows it');
  p.fire('bollwerk:narration', { detail: { state: 'end' } });
  check(!p.api.status().ducked && p.els.snd.dataset.state === 'on', '…and lets go');
  p.fire('keydown', { code: 'KeyM', target: { tagName: 'BODY' } }); await p.settle(); await new Promise(r => setTimeout(r, 5)); await p.settle();
  check(p.api.status().muted && p.els.snd.dataset.state === 'muted' && p.ctxs[0].state === 'suspended' && JSON.parse(p.store['bollwerk.sfx']).mute === true, 'M mutes: suspended, remembered');
  const before = p.api.status().started;
  p.fire('bollwerk:action', { detail: round(0) }); await p.settle();
  check(p.api.status().started === before, 'muted: nothing is started');
  p.fire('keydown', { code: 'KeyM', target: { tagName: 'BODY' } }); await p.settle();
  check(!p.api.status().muted && p.ctxs[0].state === 'running', 'M again: running');
  p.fire('keydown', { code: 'KeyM', target: { tagName: 'INPUT', type: 'text' } });
  check(!p.api.status().muted, 'M in a text field is a letter');
  p.doc.hidden = true; p.fire('doc:visibilitychange'); await p.settle(); await new Promise(r => setTimeout(r, 5)); await p.settle();
  check(p.ctxs[0].state === 'suspended', 'a hidden tab: suspended');
  p.doc.hidden = false; p.fire('doc:visibilitychange'); await p.settle();
  check(p.ctxs[0].state === 'running', 'visible again: running');
  p.ctxs[0].suspend(); p.tick();
  check(p.els.snd.dataset.state === 'suspended', 'suspended by the system: the button says so');
  p.fire('pointerdown'); await p.settle();
  check(p.ctxs[0].state === 'running' && p.els.snd.dataset.state === 'on', 'the next gesture wakes it');
  { // two signs: the music, and all other sounds
    const press = async id => { p.els[id].on.click(); await p.settle(); p.tick(); return [p.els['snd-tune'].dataset.state, p.els.snd.dataset.state, p.api.status().musicOn, p.api.status().ambOn].join(); };
    p.els['snd-music-on'].checked = true; p.els['snd-music-on'].on.change(); p.tick();
    check(await press('snd-tune') === 'muted,on,false,true', 'the note: only the music goes'); check(await press('snd-tune') === 'on,on,true,true', '…and comes back');
    check(await press('snd') === 'on,muted,true,false' && !p.api.status().muted, 'the loudspeaker: only the sounds go, the music plays on'); check(await press('snd') === 'on,on,true,true', '…and come back');
    p.api.mute(true); await p.settle(); check(await press('snd-tune') === 'on,muted,true,false', 'out of the silence of both comes only what was pressed'); await press('snd');
    await press('snd'); await press('snd-tune'); p.fire('keydown', { code: 'KeyM', target: { tagName: 'BODY' } }); await p.settle(); p.tick(); check(p.els.snd.dataset.state === 'on' && p.els['snd-tune'].dataset.state === 'on', 'both off, then M: both on');
  }
  p.els.sndpanel.hidden = false; p.tick();
  check(p.els['snd-music-now'].textContent.length > 2 && p.els['snd-amb-now'].textContent.length > 2 && p.els['snd-state'].textContent.length > 5 && /Stimmen/.test(p.els['snd-load'].textContent), 'the panel says what plays');
  check(p.api.status().errors === 0, 'no errors on the page: ' + p.api.status().why);
}
for (const audio of ['none', 'throws']) {
  const p = await page({ audio });
  p.fire('pointerdown'); p.fire('keydown', { code: 'KeyW', target: { tagName: 'BODY' } }); await p.settle(); p.tick();
  p.fire('bollwerk:action', { detail: { t: 'attack', p: 0, from: 1, to: 7, a: [6], d: [1], lossA: 0, lossD: 1, conquered: true, foe: 2 } });
  p.fire('bollwerk:fx', { detail: { t: 'explosion', x: 1, z: 1 } }); p.fire('click', { target: p.el('snd') }); p.fire('pointerup'); p.fire('bollwerk:narration', { detail: { state: 'start' } });
  p.fire('doc:visibilitychange'); await p.settle(); p.tick();
  const s = p.api.status();
  check(s.state === 'unavailable' && p.els.snd.dataset.state === 'off' && /Kein Ton/.test(p.els.snd.title) && s.errors === 0 && p.api.play('shot') === 0 && p.toasts.some(t => /Kein Ton/.test(t.text)), `audio ${audio}: the page goes on, the button and a notice say "Kein Ton"`);
}
{ // a stored mute: no context until it is switched on
  const p = await page({ audio: 'ok', stored: JSON.stringify({ v: 4, mute: true, master: 0.4, music: 0.1, musicOn: false, junk: 5, sfx: 'loud' }) });
  p.fire('pointerdown'); await p.settle(); p.tick();
  let s = p.api.status();
  check(p.ctxs.length === 0 && s.muted && s.volumes.master === 0.4 && s.volumes.sfx === 0.7 && p.els.snd.dataset.state === 'muted', 'a stored mute and stored levels are kept, junk is ignored');
  p.api.mute(false); await p.settle(); p.tick(); s = p.api.status();
  check(p.ctxs.length === 1 && s.state === 'running' && !s.musicOn && s.ambOn, 'unmuted: it starts, the music stays off as stored');
}
{ // settings of the first pass: only the mute is kept, the levels are the new ones
  const p = await page({ audio: 'ok3', stored: JSON.stringify({ v: 2, mute: false, master: 1, sfx: 1, music: 1, musicOn: true }) });
  p.fire('pointerdown'); await p.settle(); p.tick();
  const s = p.api.status();
  check(s.volumes.master === 0.65 && s.volumes.ui === 0.45 && s.music, 'levels stored by the first pass are replaced by the new defaults');
}
{ // settings stored before the music became the default (v 3): the levels stay, the music switch takes the new default
  const p = await page({ audio: 'ok4', stored: JSON.stringify({ v: 3, mute: false, master: 0.4, musicOn: false }) });
  p.fire('pointerdown'); await p.settle(); p.tick();
  const s = p.api.status();
  check(s.volumes.master === 0.4 && s.music && s.musicOn, 'settings of v 3 keep their levels and get the music on');
}
const pages = checks - logic - graphs;
for (const f of form) console.log(f);
console.log(`sfx check: ${checks} checks ok (${logic} logic, ${graphs} graphs, ${pages} page)`);
console.log('nodes per sound: ' + Object.entries(cost).map(([k, v]) => `${k} ${v.nodes} (${v.s} s)`).join(', '));
process.exit(0);
