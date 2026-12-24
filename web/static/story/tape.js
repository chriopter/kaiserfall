// tape.js -- the recorded narrator: one recording per scene, made once by tools/narrate.mjs, with every word's time.
//
//   <id>/voice/<lang>.json   {voice, by, scenes: [{key, times: [per sentence: [per word: its second …, the end]]}]}
//   <id>/voice/<lang>-<scene from 1>.mp3?v=<key>
//
//   new Tape(base, lang).find(id) ─▶ is there one?      .say(scene, sentence, word, {word(n), end(), fail(why)}) │ .hush()
//   why: 'blocked' (the browser waits for a touch) │ 'broken' (then film.js turns to the device's own voice)
import { heard } from '../site/clock.js?v=1';
export class Tape {
  constructor(base, lang) { this.base = base; this.lang = lang; this.book = null; this.n = 0; this.kept = new Map(); this.ctx = null; this.src = null; }
  async find(id) {
    this.id = id;
    try { const r = await fetch(`${this.base}${id}/voice/${this.lang}.json`, { cache: 'no-cache' }); if (r.ok) this.book = await r.json(); if (this.book?.partial) this.book = null; } catch { /* none */ }
    return !!this.book;
  }
  /** a scene's sound; fetched once */
  load(i) {
    if (!this.kept.has(i)) {
      const url = `${this.base}${this.id}/voice/${this.lang}-${i + 1}.mp3?v=${this.book.scenes[i].key}`;
      // a connection that falters once does not cost the narrator: three tries
      const get = (left) => fetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).catch(e => { if (!left) throw e; return new Promise(go => setTimeout(go, 700)).then(() => get(left - 1)); });
      const got = get(2).then(b => this.sound().decodeAudioData(b));
      got.catch(() => this.kept.delete(i)); this.kept.set(i, got);
    }
    return this.kept.get(i);
  }
  sound() { this.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); return this.ctx; }
  /** inside a touch: from now on the page may be heard */
  wake() { if (this.book) this.sound().resume().catch(() => {}); }
  hush() { this.n++; clearInterval(this.timer); if (this.src) { try { this.src.stop(); } catch { /* it has not begun */ } this.src = null; } }
  close() { this.hush(); this.ctx?.close().catch(() => {}); this.ctx = null; this.kept.clear(); }
  /** `into`: seconds into the sentence, at or after the word's own time. `common(late)`: with others, how far into it everybody is `late` seconds from now */
  async say(scene, sentence, from, { word, end, fail }, into = 0, common = null) {
    this.hush(); const n = this.n;
    try {
      const ctx = this.sound(), buffer = await this.load(scene); if (n !== this.n) return;
      if (ctx.state !== 'running') { await Promise.race([ctx.resume(), new Promise(done => setTimeout(done, 400))]); if (n !== this.n) return; if (ctx.state !== 'running') return fail('blocked'); }
      if (scene + 1 < this.book.scenes.length) this.load(scene + 1).catch(() => {});
      const all = this.book.scenes[scene].times, times = all[sentence], next = all[sentence + 1]?.[0] ?? buffer.duration;
      // what is begun now leaves the loudspeaker a little later: there it is to be where the others are
      const at = common?.(ctx.currentTime - heard(ctx)) ?? null, near = at !== null && at > -0.5 && at < times.at(-1) - times[0], ahead = near && at < 0 ? -at : 0;
      const start = near ? Math.max(0, times[0] + Math.max(at, 0)) : Math.max(0, times[from] - 0.05, into > times[from] - times[0] + 0.02 ? times[0] + into : 0), stop = Math.min(buffer.duration, Math.max(times.at(-1) + 0.05, Math.min(next - 0.05, times.at(-1) + 0.35)));
      const src = this.src = ctx.createBufferSource(); src.buffer = buffer; src.connect(ctx.destination); src.start(ahead ? ctx.currentTime + ahead : 0, start, stop - start);
      const t0 = ctx.currentTime + ahead - start; this.at = () => heard(ctx) - t0 - times[0]; let k = from; word(k);
      this.timer = setInterval(() => {
        const now = ctx.currentTime - t0, was = k;
        while (k + 2 < times.length && times[k + 1] <= now) k++;
        if (k !== was) word(k);
        if (now >= stop && n === this.n) { this.hush(); end(); }
      }, 50);
    } catch (e) { console.warn('narrator:', e.message); if (n === this.n) fail('broken'); }
  }
}
