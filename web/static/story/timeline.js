// timeline.js -- when everything in a film is said, to the second: the plan behind the time bar, and what a jump needs.
//
//   <id>/film.json + words.js + voice/<lang>.json (the recording's word times; without one the reading speed)
//      ─▶ timeline() ─▶ {scenes: [{at, end, lines: [{at, len, words}]}], total}      seconds from the first scene on
//      ─▶ locate(plan, t) ─▶ {i, s, pos, gap}      scene, sentence, seconds into it; gap: seconds left of the rest after it
//   A sentence's words carry `sec`, their place in it: the subtitles, the voice and the map all go by these.
import { words } from './words.js?v=1';

/** reading speed in the units of words.js; the rest after a sentence and after a scene, seconds */
export const TEMPO = 13.5, REST = 0.45, TURN = 2;

export function timeline(scenes, lang, say, book = null) {
  let t = 0;
  const plan = scenes.map((z, i) => {
    const all = book?.scenes[i]?.times, at = t;
    const lines = z.sentences.map((sentence, s) => {
      const ws = words(sentence, lang, say), told = all?.[s]?.length === ws.length + 1 ? all[s] : null, last = told?.at(-1), next = all?.[s + 1]?.[0] ?? Infinity;
      ws.forEach((w, k) => { w.sec = told ? told[k] - told[0] : w.at / TEMPO; });
      const len = told ? Math.max(last + 0.05, Math.min(next - 0.05, last + 0.35)) - told[0] : ws.total / TEMPO;      // the tape's own cut (tape.js)
      const line = { at: t, len, words: ws }; t += len + (s < z.sentences.length - 1 ? REST : TURN); return line;
    });
    return { at, end: t, lines };
  });
  return { scenes: plan, total: t };
}

export function locate(plan, t) {
  t = Math.max(0, Math.min(plan.total - 0.01, t));
  const i = plan.scenes.findLastIndex(z => z.at <= t), lines = plan.scenes[i].lines, s = lines.findLastIndex(l => l.at <= t), l = lines[s], pos = t - l.at;
  return { i, s, pos: Math.min(pos, l.len), gap: pos < l.len ? 0 : (s < lines.length - 1 ? REST : TURN) - (pos - l.len) };
}

/** 83 ─▶ "1:23" */
export const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
