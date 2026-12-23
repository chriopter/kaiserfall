// The music as the game plays it: the piece of the map, section by section, from files that music.js has played in
// advance (tools/music.sh, LIST in music/list.js). Playing them costs next to nothing; computing them live took a fifth of a core.
//
//   a section ─▶ <hash>.webm ───▶ calm ──┐                      the next one is fetched AHEAD of its time and begins on the
//            └─▶ <hash>-f.webm ─▶ fight ─┴─▶ out ─▶ bus 'music'   beat, while the last one's echo still sounds: no seam
//   the fight (what the tension adds: low strings, brass, drums) is fetched when the tension rises, joins in step with the calm
//   and is let go when the tension has gone
//
//   new Tracks(engine, {map})   setMap(id, place)   start() / stop()   tick()   bump(): as Music has them (music.js)
//   when: () => {t: seconds into the piece that are to be heard now, at: the audio clock's second that is heard now} (site/clock.js): several
//   people at one table hear the same bar; every section is set anew by it, and whoever is far off (a tab that slept) begins again there. null: he plays alone
//   place: {map, bar}: the section it stands in, so that a reload goes on        busy: the tick is wanted often
//   a piece that is not rendered on this server, a browser that cannot read the files (Safari before 15.4): Music plays live, as it did
//
// === files === tracks ===
import { musicMix, tensionDecay, tensionBump } from './core.js?v=28';
import { Score, WORKS, tonal } from './score.js?v=28';
import { LIST } from './music/list.js?v=28';

// === files ===
export const LEAD = 0.05, LEVEL = 0.5;                  // a file begins that long before its first beat, and is that loud (room for the peaks)
export const FILES = { part: (id, hash, fight) => `${id}/${hash}${fight ? '-f' : ''}.webm`, bed: (name, hash) => `beds/${name}-${hash}.webm` };
/** a file as a buffer; not there or unreadable: the error says `never` (a net that is down is another matter: it is asked again) */
export async function open(ctx, file) {
  const r = await fetch(new URL(`./music/${file}?v=28`, import.meta.url));
  if (!r.ok) throw Object.assign(new Error(file + ': ' + r.status), { never: r.status === 404 });
  const data = await r.arrayBuffer();
  try { return await ctx.decodeAudioData(data); } catch (e) { throw Object.assign(new Error('unreadable: ' + file), { never: true }); }
}
export const bedFile = (name) => FILES.bed(name, LIST.beds[name]);

// === tracks ===
const AHEAD = 9, AGAIN = 5000, BACK = 0.3, OFF = 0.08;      // how far the calm steps back in a fight
export class Tracks {
  constructor(eng, { map = 'welt', when = null } = {}) {
    this.when = when;
    this.eng = eng; this.ctx = eng.ctx; this.on = false; this.tension = 0; this.bar = 0; this.lastTick = 0; this.deck = null; this.live = null;
    this.score = new Score(map, 1);
  }
  get map() { return this.score.id; }
  /** what plays, for people */
  get now() { const s = this.score.sectionAt(this.bar); return { title: this.score.work.title, movement: s.movement, part: s.i + 1, parts: this.score.sections.length }; }
  get place() { return { map: this.map, bar: this.bar }; }
  set place(p) { if (p && p.map === this.map && Number.isFinite(p.bar) && p.bar >= 0) this.bar = this.score.sectionAt(Math.floor(p.bar)).from; }
  get busy() { return this.on && (!!this.live || this.tension > 0.01 || !!this.deck && this.deck.x > 0); }

  setMap(id, place) {
    if (!WORKS[id]) id = 'welt';
    if (id === this.map) return false;
    this.fade(1.1); this.score = new Score(id, 1); this.bar = 0; this.place = place;
    if (this.on) this.raise();
    return true;
  }
  /** for the tests: how far, in s, what is heard is from what the others hear */
  get off() { const now = this.ctx.currentTime, c = this.common(), p = c && this.deck?.parts.find(p => p.t0 <= now && p.end > now); return p && p.sec === c.sec ? p.t0 - c.t0 : null; }
  start() { if (this.on) return; this.on = true; this.lastTick = this.ctx.currentTime; this.bar = this.score.sectionAt(this.bar).from; this.raise(); }
  stop() { if (!this.on) return; this.on = false; this.fade(); }
  bump(o) { this.tension = tensionBump(this.tension, o); }

  /** with others: the section that is to be heard at the audio clock's second `at`, and that clock's second of its first beat */
  common(at = this.ctx.currentTime) {
    const w = this.when?.(); if (!w) return null;
    const S = this.score.sections, t = w.t + at - w.at, all = this.score.seconds, k = ((t % all) + all) % all, sec = S.findLast(s => s.start <= k) || S[0];
    return { sec, t0: at - (k - sec.start) };
  }
  raise() {
    const g = (v, to) => { const n = this.ctx.createGain(); n.gain.value = v; n.connect(to); return n; }, out = g(0, this.eng.bus.music.in);
    const D = this.deck = { out, calm: g(1, out), fight: g(0, out), x: 0, parts: [], begun: false, at: 0 };
    this.ask(D, (this.common()?.sec || this.score.sectionAt(this.bar)).i);
  }
  /** fetch section i and let it begin when the last one ends (the first: at once) */
  ask(D, i) {
    D.asked = true;
    const sec = this.score.sections[i % this.score.sections.length];
    this.open(D, sec, false).then(buf => {
      const now = this.ctx.currentTime + 0.1, c = this.common(D.begun ? Math.max(now, D.at + 0.5) : now), with_ = c && c.sec === sec && (!D.begun || Math.abs(c.t0 - D.at) < 0.5);
      if (c && !with_ && !D.begun) return this.ask(D, c.sec.i);      // it took so long that the next one sounds by now
      const t0 = with_ ? c.t0 : Math.max(D.at, now), p = { sec, t0, end: t0 + sec.seconds, over: t0 - LEAD + buf.duration, nodes: [], hot: 0 };
      if (!D.begun) { D.begun = true; const s = Math.max(t0, now); D.out.gain.setValueAtTime(0, s); D.out.gain.linearRampToValueAtTime(1 / LEVEL, s + 1.2); }
      this.run(p, buf, D.calm); D.parts.push(p); D.at = p.end; D.asked = false;
      this.mix(D);
    }).catch(() => { /* open() has seen to it */ });
  }
  /** the buffer, or a promise that never matters again: the deck is gone, or Music plays instead */
  async open(D, sec, fight) {
    for (;;) {
      try { const b = await open(this.ctx, FILES.part(this.map, LIST[this.map][sec.i], fight)); if (this.deck !== D) throw new Error('gone'); return b; }
      catch (e) {
        if (this.deck !== D) throw e;
        this.error = e.message;
        if (e.never) { if (!fight) setTimeout(() => { if (this.deck === D) { this.deck = null; this.byHand(sec); } }, Math.max(0, D.at - this.ctx.currentTime) * 1000); throw e; }
        await new Promise(r => setTimeout(r, AGAIN));
        if (this.deck !== D) throw e;
      }
    }
  }
  run(p, buf, to) {
    const s = this.ctx.createBufferSource(), at = p.t0 - LEAD, now = this.ctx.currentTime + 0.03;
    s.buffer = buf; s.connect(to); s.start(Math.max(at, now), Math.max(0, now - at)); p.nodes.push(s);
    s.onended = () => { try { s.disconnect(); } catch { /* gone */ } };
    return s;
  }
  /** the fight for what sounds now and next, and how much of it is heard */
  mix(D) {
    const now = this.ctx.currentTime, want = this.map === 'menu' ? 0 : musicMix(this.tension).tens;      // the title page has no fight
    for (const p of D.parts) if (want > 0 && !p.hot && p.over > now + 1) {
      p.hot = 1;
      this.open(D, p.sec, true).then(b => { if (p.hot === 1 && p.over > this.ctx.currentTime + 0.1) { p.fight = this.run(p, b, D.fight); p.hot = 2; this.mix(D); } else p.hot = 0; }).catch(() => {});       // none: the calm alone
    }
    const x = D.parts.every(p => p.hot === 2 || p.end < now) ? want : 0;
    if (x !== D.x && (Math.abs(x - D.x) > 0.01 || x === 0 || x === 1)) { D.x = x; D.calm.gain.setTargetAtTime(1 - BACK * x, now, 0.5); D.fight.gain.setTargetAtTime(x, now, 0.5); D.cold = now + 4; }
    if (!x && !want && now > D.cold) for (const p of D.parts) if (p.hot) { if (p.fight) { p.fight.stop(Math.max(now, p.t0)); p.fight = null; } p.hot = 0; }
  }
  fade(tc = 0.4) {
    const D = this.deck, t = this.ctx.currentTime;
    this.deck = null;
    if (this.live) { this.live.stop(); this.live = null; }
    if (!D) return;
    D.out.gain.cancelScheduledValues(t); D.out.gain.setTargetAtTime(0, t, tc);
    for (const p of D.parts) for (const n of p.nodes) { try { n.stop(t + tc * 6); } catch { /* it is over */ } }
    setTimeout(() => D.out.disconnect(), tc * 6500);
  }
  async byHand(sec) {
    const { Music } = await import('./music.js?v=28');
    if (!this.on || this.live) return;
    this.live = new Music(this.eng, { seed: 1, map: this.map }); this.live.place = { map: this.map, bar: sec.from }; this.live.start();
  }

  /** the clock: now and then is enough, often while there is tension (busy) */
  tick() {
    if (!this.on) return;
    const now = this.ctx.currentTime, D = this.deck;
    this.tension = tensionDecay(this.tension, Math.max(0, now - this.lastTick)); this.lastTick = now;
    if (this.live) { this.live.tension = this.tension; this.live.tick(); this.bar = this.live.bar; return; }
    if (!D || !D.begun) return;
    D.parts = D.parts.filter(p => p.over > now);
    for (const p of D.parts) if (p.t0 <= now && p.end > now && this.told !== p) { this.told = p; this.bar = p.sec.from; this.eng.tonal = tonal(p.sec); }
    const c = this.common(), here = c && D.parts.find(p => p.t0 <= now && p.end > now);
    if (c && now - (this.checked || 0) > 2) {                      // the tab slept, the game became one with others: over to where they are
      this.checked = now;
      if (here ? here.sec !== c.sec ? Math.min(now - here.t0, here.end - now) > 0.5 : Math.abs(here.t0 - c.t0) > OFF : !D.asked && D.at < now) { this.fade(0.25); return this.raise(); }
    }
    const last = D.parts[D.parts.length - 1];
    if (!D.asked && D.at - now < AHEAD) this.ask(D, last ? last.sec.i + 1 : this.score.sectionAt(this.bar).i + 1);
    this.mix(D);
  }
}
