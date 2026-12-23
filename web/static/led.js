// led.js -- a game the server leads (server.py "led rooms"): its part in the page. The dice, the cards of the others, the
// computer players are the server's; this file sends wishes and shows what came of them.
//
//   the server's log ── a step {n, k, q, ev: what happened, core: the state as this seat may see it, hand, f} ──▶ entries()
//        │ a step of mine: the wish it answers is done            │ anybody else's: waits for the view's next step (next())
//        ▼                                                        ▼
//   act(wish) ──▶ what has no chance in it (placing, trading, moving on, marching, the next phase) is done at once by the page's own
//        │        core on the state it knows, and sent; the server's step confirms it, or puts it right
//        └──────▶ an attack waits for the server's dice. Wishes made meanwhile go out together with the next request
//
//   The server away for a moment: the same request again until it answers (the batch number makes it count once), the page waits.
//   An answer that is no and stays no (a 4xx that is not about the rules): the player is told, the third time the page stops.
//   The same player at two windows: the other one's steps come as mine, and while a wish of this one is on its way they only wait to be
//   shown; the server does both, one after the other. What cannot be done any more is said (22), nothing is lost without a word.
//   A wish refused, or the game gone on without it (he was away, his deputy played): back to the server's state.
import { now, since } from './site/clock.js?v=1';
const wait = ms => new Promise(r => setTimeout(r, ms)), SOON = 150;
const SEATS = 8, HEAD = SEATS + 4 + 8;                 // core/wasm bw_save, core/src/play.rs save
const MODE = m => (m && typeof m === 'object' && m.commit !== undefined ? [1, Math.max(0, Math.trunc(m.commit))] : m === 'all' ? [2, 0] : m === 'weardown' ? [3, 0] : [0, 0]);
const MOVE = m => (typeof m === 'number' ? Math.max(0, Math.trunc(m)) : m === 'half' ? -2 : m === 'min' ? -3 : -1);
const STOPS = ['once', 'conquered', 'cannot', 'commit', 'keep', 'weardown'];

/** the state as bytes, the seat's own cards in their places (the step has every hand blank) */
export function withHand(text, seat, hand) {
  const b = Uint8Array.from(atob(text), c => c.charCodeAt(0)), n = b[HEAD], players = b[HEAD + 1];
  let at = HEAD + 8 + 16 + 8 + n + 4 * n + n + 4 * n;
  for (let p = 0; p < players; p++) {
    const len = b[at + 3];
    if (p === seat && hand && hand.length === len) b.set(hand, at + 4);
    at += 4 + len;
  }
  return b;
}

export class Led {
  /** api: {call(msg) the engine, absorb(s, reply), refuse(s, code, reason), live(s), sitsOut(s), rung(ms), stop(s, reason)} */
  constructor(s, T, api, first) {
    Object.assign(this, { s, T, api, n: first.n, seen: first, steps: [], ahead: [], missed: [], at: first.n, sending: false, chain: Promise.resolve() });
    since(s);                                                    // the clock is read before it is needed
  }
  /** one after the other: whatever asks the engine and then changes the picture */
  one(fn) { const p = this.chain.then(fn, fn); this.chain = p.catch(() => {}); return p; }
  /** (at: the newest step the picture has had; it never goes back behind it) */
  load(step, keep = true) { this.at = step.n; return this.api.call({ op: 'load', blob: withHand(step.core, this.s.me, step.hand), view: this.s.me, keep }); }

  // === from the server ===
  entries(list) {
    const { s } = this;
    for (const e of list) {
      const d = e.data;
      if (e.kind !== 'cmd' || typeof d?.core !== 'string' || d.n <= this.n) continue;
      this.n = d.n; this.seen = d;
      const mine = this.ahead[0], q = mine?.batch ?? mine?.fixed;
      if (q !== undefined && d.q === q && e.seat === s.me) { d.t = e.t; this.ahead.shift(); if (mine.done) mine.done(d); else if (!this.ahead.length) this.settle(d); continue; }
      d.t = e.t; d.own = e.seat === s.me && !['deputy', 'overdue', 'bot'].includes(d.k);      // my other window
      if (this.ahead.length && this.mineStill(d)) { this.missed.push(d); continue; }
      if (this.ahead.length) this.drop(d.own ? 22 : 0);
      this.steps.push(d);
    }
    // my own turn, played from another page of mine or by my deputy: nobody asks for the next step
    if (this.steps.length && s.myTurn && !this.api.sitsOut(s)) this.next();
  }
  /** done at my other window, and it is my turn still */
  mineStill(d) { if (!d.own || d.k === 'turn') return false; const b = atob(d.core.slice(0, 32)); return b.charCodeAt(22) === this.s.me && b.charCodeAt(23) === 255; }
  /** what happened at the other window while my own wish was on its way: told with the next state */
  untold() { return this.missed.splice(0).flatMap(d => d.ev.map(e => this.mine(e, d))); }
  /** everything I did is confirmed: the server's state takes the place of mine (the card drawn at the turn's end comes with it) */
  settle(step) {
    return this.one(async () => {
      if (!this.api.live(this.s) || this.ahead.length || step.n < this.at || this.seen !== step && !this.steps.length) return;
      const reply = await this.load(step);
      if (!this.api.live(this.s)) return;
      this.api.absorb(this.s, { ...reply, ev: [...this.untold(), ...step.ev.filter(d => d.t === 'card').map(d => this.mine(d, step))] });
    });
  }
  mine(d, step) { return d.t === 'card' && d.p === this.s.me && step.hand?.length ? { ...d, card: step.hand[step.hand.length - 1] } : d; }
  /** what I did does not count: back to the server's state */
  drop(code, reason) {
    const lost = this.ahead.splice(0);
    for (const w of lost) w.done?.(null);
    if (!lost.length) return;
    this.one(async () => {
      if (!this.api.live(this.s)) return;
      if (!this.steps.length) { const reply = await this.load(this.seen); if (!this.api.live(this.s)) return; this.api.absorb(this.s, { ...reply, ev: this.untold() }); }
      if (code) this.api.refuse(this.s, code, reason); else this.s.rev++;
    });
  }
  /** the steps of the others, up to the end of a turn; nothing there: a moment of waiting -> were there any? */
  async next(ms = 2000) {
    const { s, api } = this, rev = s.rev;                        // whatever else changes (rev) is the view's to draw
    for (const t = Date.now(); !this.steps.length && Date.now() - t < ms && api.live(s) && (this.ahead.length || s.rev === rev && (!s.myTurn || api.sitsOut(s)));) await api.rung(100);
    return this.one(() => this.tell());
  }
  /** the waiting steps into the picture, inside the chain */
  async tell() {
    if (this.steps.length) await this.beat(this.steps[0]);
    if (!this.api.live(this.s)) return false;
    const take = [];
    while (this.steps.length) { const d = this.steps.shift(); take.push(d); if (d.ev.some(e => e.t === 'turn' || e.t === 'over')) break; }
    if (!take.length) return false;
    const last = take[take.length - 1], reply = await this.load(last);
    if (!this.api.live(this.s)) return false;
    this.api.absorb(this.s, { ...reply, ev: take.flatMap(d => d.ev.map(e => this.mine(e, d))) });
    return true;
  }

  /** several people: what happened is shown and heard at the same moment by all, SOON after the server did it (site/clock.js) */
  beat(step) { const g = this.s, left = since(g) === null || !step.t ? 0 : step.t + SOON - now(); return left > 2 && left < 2 * SOON ? wait(left) : null; }

  // === to the server ===
  /** one wish of the local player (as engine.js op 'do' takes it) -> its result, null when refused */
  async act(it) {
    const { s, api } = this;
    // the server is further on than the picture (his time was up, his deputy has played): the click was meant for a moment that is gone
    const gone = () => this.steps.length > 0 || !api.live(s);
    // unless that was himself at his other window, and it is his turn still: then the click comes after it
    const catchUp = async () => { while (this.steps.length && this.steps.every(d => this.mineStill(d))) await this.tell(); if (this.steps.some(d => d.own)) api.refuse(s, 22, 'the game has gone on at another window'); };
    if (it.k === 'attack') {
      const step = await this.one(async () => { await catchUp(); return ({ answer: gone() ? null : new Promise(done => this.send([it.from, it.to, ...MODE(it.mode), Math.max(0, Math.trunc(it.keep || 0)), MOVE(it.move)], 'attack', done)) }); });
      const d = await step.answer; if (d) await this.beat(d);
      return d && this.one(async () => {
        if (!api.live(s)) return null;
        // my other window's next step may have come along and been told already: then only the dice are told
        const loaded = d.n >= this.at ? await this.load(d) : {};
        if (!api.live(s)) return null;
        api.absorb(s, { ...loaded, ev: [...this.untold(), ...d.ev] });
        const f = this.fought(it, d); this.taken = f.conquered ? [it.from, it.to] : null; return f;
      });
    }
    return this.one(async () => { for (;;) {
      await catchUp();
      if (gone()) return null;
      const phase = s.corePhase + 1;
      const set = it.k === 'trade' ? (it.set || s.set || []).map(i => s.hand[i]?.card) : null, hand = s.hand, cards = s.players[s.me].cards;
      const reply = await api.call({ op: 'do', list: [it] }), r = reply.results[0];
      if (r.r < 0) { api.refuse(s, r.code, r.reason); return null; }
      if (gone()) {                                    // it came while the page's core was at work: what this did is undone, next() tells the other
        if (api.live(s)) api.absorb(s, { ...(await this.load(this.seen)), ev: [] });
        if (api.live(s) && this.steps.length && this.steps.every(d => this.mineStill(d))) continue;      // my other window: once more, after it
        return null;
      }
      const had = this.taken && s.terr[this.taken[1]].armies;
      const end = it.k === 'turn';                     // the card he draws is the server's to tell
      api.absorb(s, end ? { ...reply, ev: reply.ev.filter(d => d.t !== 'card') } : reply);
      if (end) { s.hand = hand; s.players[s.me].cards = cards; }
      this.send(it.k === 'place' ? [it.t, it.all ? -1 : r.r] : it.k === 'trade' ? set : it.k === 'phase' || it.k === 'turn' ? [phase] : it.k === 'adjust' && this.taken ? [it.a[0], ...this.taken.map(t => t + 1), it.a[0] - (s.terr[this.taken[1]].armies - had) + 1] : it.a || [], it.k);
      return r;
    } });
  }
  /** what a fight came to, as engine.js tells it */
  fought(it, d) {
    const rolls = d.ev.filter(e => e.t === 'attack'), e = rolls[rolls.length - 1] || { a: [], d: [], lossA: 0, lossD: 0, conquered: false, moved: 0 }, out = d.ev.find(x => x.t === 'eliminated')?.p ?? null;
    const last = { ...e, min: !e.conquered ? 0 : this.s.config.spoils ? 1 : e.a.length, max: e.conquered ? this.s.terr[it.from].armies + e.moved - 1 : 0, eliminated: out };
    return { r: rolls.length, rolls: d.f?.[0] ?? rolls.length, lossA: d.f?.[1] ?? 0, lossD: d.f?.[2] ?? 0, conquered: e.conquered, last, eliminated: out, stop: STOPS[d.f?.[3]] || 'once' };
  }
  send(a, k, done) { this.ahead.push({ it: { k, a }, done }); this.flush(); }
  /** the page goes (it may come back from the browser's memory): what is on its way once more under the same number, which is done once only,
   *  and what waits behind it */
  last() {
    const out = [], item = l => l.map(w => w.it), gone = this.sending ? this.ahead.filter(w => w.batch) : [];
    let after = undefined;
    if (gone.length) { out.push({ batch: gone[0].batch, n: this.n, list: item(gone) }); after = gone[0].batch; }
    for (let from = this.ahead.filter(w => !gone.includes(w)); from.length; ) {
      const f = from[0].fixed, cut = from.findIndex(w => w.fixed !== f), chunk = from.slice(0, cut < 0 ? 50 : Math.min(50, cut));
      from = from.slice(chunk.length);
      const batch = f || this.s.room.T.newBatch(); for (const w of chunk) w.fixed = batch;
      out.push({ batch, n: this.n, list: item(chunk), ...(after !== undefined ? { after } : {}) });
      after = batch;
    }
    return out;
  }
  async flush() {
    if (this.sending) return;
    this.sending = true;
    const { s, T, api } = this, r = s.room;
    try {
      while (this.ahead.length && api.live(s)) {
        const fixed = this.ahead[0].fixed, other = this.ahead.findIndex(w => w.fixed !== fixed);
        const list = this.ahead.slice(0, other < 0 ? 50 : Math.min(50, other)), batch = fixed || T.newBatch(), n = this.n, since = Date.now();
        for (const w of list) w.batch = batch;
        let got = null;
        for (let back = 250; api.live(s) && this.ahead.some(w => w.batch === batch); back = Math.min(3000, back * 1.6)) {
          try { got = await T.act({ batch, n, list: list.map(w => w.it) }); } catch { got = null; }
          if (got && (got.status === 200 || got.d.entries)) break;
          if (got && got.status < 500 && got.status !== 429 && got.status !== 408) break;
          got = null;
          if (Date.now() - since > 8000 && r.online) { r.online = false; s.rev++; }
          await wait(back);
        }
        if (!r.online) { r.online = true; s.rev++; }
        if (!this.ahead.some(w => w.batch === batch)) continue;
        if (!got) return;
        if (got.status !== 200 && !got.d.entries) {            // not about the rules: the server does not take this request, now or later
          this.denied = { n, times: this.denied?.n === n ? this.denied.times + 1 : 1 };
          if (this.denied.times >= 3) { this.ahead.splice(0).forEach(w => w.done?.(null)); api.stop(s, got.d.error || got.status); return; }
          this.drop(21, got.d.error); continue;
        }
        // what is left of the batch did not happen; what was wished after it stands on it
        if (this.ahead.some(w => w.batch === batch)) this.drop(got.d.own ? 22 : got.d.error === 'refused' && ![2, 20].includes(got.d.code) ? got.d.code : 0, got.d.reason);      // not his turn any more, his time is up: no error, the picture follows
      }
    } finally { this.sending = false; if (!api.live(s)) for (const w of this.ahead.splice(0)) w.done?.(null); }
  }
}
