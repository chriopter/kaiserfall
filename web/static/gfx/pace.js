// Keeps a 3D scene at 60 pictures a second: measures the display frames and moves the scene up and down a ladder of
// quality levels (0 = the best). The game (view.js) and the title scene (lobby/table.js) each own a ladder.
//
//   sample(now, cost) every display frame ──▶ a window of frames ──▶ too slow: one level down (far too slow: two)
//                                                                └─▶ steady for a while: one level up, on trial
//   A trial that fails goes back down, and the next one waits four times as long: the picture does not flicker
//   between two levels. One that holds is followed by the next soon: after a load the quality is back within the minute.
//   A level that has held (held) is remembered, so the next visit starts where this one ended; one that was only tried is not.
//
//   Not everything that is slow is the picture's fault (another program, a battery saver, a display of 30 a second), and
//   then a poorer picture helps nobody. Two ways to know:
//     cost      what a picture takes, the processor's and the graphics card's part (gfx/gpu.js, where the browser tells it): when
//               that is small, late frames change nothing
//     without   the ladder is tried once; when it brought nothing, the level returns and the rate is accepted until the frames
//               come faster again, or much slower
//
// No DOM and no three.js here: tests/pace_check.mjs drives it with simulated machines.
export const FRAME = 1000 / 60;
const WARM = 1500, SETTLE = 450, TRIAL = 4000, WAIT = 8000, NEXT = 3500, WAIT_MAX = 300000, CHEAP = 0.6 * FRAME, ACCEPT = 60000;

export class Pace {
  /** levels: their number; floor: the last one that still draws every frame; level: where to start;
   *  onLevel(level): applies it; mayRise(): false while a change would be seen (a fight) */
  constructor({ levels, floor = levels - 1, level = 0, onLevel, mayRise = () => true }) {
    Object.assign(this, { levels, floor, onLevel, mayRise });
    this.level = Math.max(0, Math.min(levels - 1, level));
    this.target = FRAME; this.fps = 0; this.ms = 0;
    this.last = 0; this.quiet = 0; this.n = []; this.sum = 0; this.bad = 0; this.cost = 0; this.hurry = false; this.atFloor = Infinity;
    this.wait = WAIT; this.goodSince = 0; this.trialAt = -Infinity; this.from = null; this.accepted = 0; this.patience = ACCEPT;
  }
  /** after a pause (hidden tab, dialog, rebuilt board): what was measured before says nothing */
  pause(now, ms = SETTLE) { this.last = 0; this.n.length = 0; this.sum = 0; this.bad = 0; this.cost = 0; this.goodSince = 0; this.quiet = Math.max(this.quiet, now + ms); }
  /** this level has gone well for a while */
  held(now) { return this.goodSince > 0 && now - this.goodSince > 5000; }
  /** how long it has to go well before the next rise: not long while there is plainly room */
  get need() { return this.hurry ? Math.min(NEXT, this.wait) : this.wait; }
  /** at rest the pictures come slower on purpose: they say nothing, what was known stays */
  skip() { this.last = 0; this.n.length = 0; this.sum = 0; }
  /** about to rise, or just risen: the scene has to show now what it can do, at its full rate */
  testing(now) { return this.level > 0 && (now - this.trialAt < TRIAL || this.goodSince > 0 && now - this.goodSince > this.need - 1600); }
  /** cost: ms of work the last picture took, 0: not known */
  sample(now, cost = 0) {
    const raw = this.last ? now - this.last : 0;
    this.last = now;
    if (!this.quiet) this.quiet = now + WARM;
    if (raw > 1000) return this.pause(now);
    if (raw <= 0 || now < this.quiet) return;
    this.n.push(raw); this.sum += raw; this.cost = Math.max(this.cost, cost);
    if (this.n.length < 5 || this.sum < 750) return;
    const s = this.n.slice().sort((a, b) => a - b), mid = s[s.length >> 1], count = s.length, spread = s[Math.floor(count * 0.9)] - s[Math.floor(count * 0.1)], cheap = this.cost > 0 && this.cost < CHEAP;
    const late = s.filter(x => x > this.target * 1.5).length / count;
    this.ms = this.sum / count; this.fps = 1000 / this.ms;
    this.n.length = 0; this.sum = 0; this.cost = 0;
    if (this.target > FRAME) {
      if (mid < FRAME * 1.05) { this.target = FRAME; this.accepted = 0; this.patience = ACCEPT; this.bad = 0; }      // the limit is gone
      else if (now > this.accepted) this.target = FRAME;         // the peace is over: perhaps it is the picture by now
      else this.target = Math.min(this.target, mid * 1.25);
    }
    // single hitches (a computer's turn, a map being built) are not the picture's fault
    const slow = !cheap && (mid > this.target * 1.12 || late > 0.12);
    if (slow && !(now < this.accepted && mid < this.target * 2)) {
      const far = mid > this.target * 2.4;
      this.goodSince = 0; this.bad += far ? 2 : 1;
      if (this.bad >= 2 || now - this.trialAt < TRIAL) this._down(now, mid, spread, far);
      return;
    }
    this.bad = 0; this.from = null; this.hurry = cheap;
    this.goodSince ||= now;
    if (this.level > 0 && now - this.goodSince >= this.need && this.mayRise()) {
      this.wait = this.trialAt > 0 ? NEXT : this.wait;   // the last rise held: the next one soon
      this.trialAt = now;
      this._set(this.level - 1, now);
    }
  }
  _down(now, mid, spread, far) {
    if (now - this.trialAt < TRIAL) this.wait = Math.min(WAIT_MAX, Math.max(WAIT, this.wait) * 4);
    this.trialAt = -Infinity;
    this.from ??= { level: this.level, mid };
    const low = this.from.level >= this.floor;           // it began down there (a remembered level): then the end of the ladder is the proof
    if (this.level >= (low ? this.levels - 1 : this.floor) && mid > this.from.mid * 0.85) {
      // the whole way down brought nothing: back up, and peace: for good with a display of 30 a second, else for a while, each time longer
      this.target = mid; this.accepted = spread < 4 && mid < FRAME * 2.2 ? Infinity : now + this.patience; this.patience = Math.min(WAIT_MAX, this.patience * 2);
      const back = low ? 0 : this.from.level; this.from = null;
      return this._set(back, now);
    }
    if (this.level === this.floor) this.atFloor = mid;
    if (this.level === this.levels - 1 && this.level > this.floor && mid > this.atFloor * 0.75) {
      // fewer pictures than the display's did not make the page quicker: then rather all of them
      this.target = this.atFloor; this.accepted = now + this.patience; this.patience = Math.min(WAIT_MAX, this.patience * 2);
      return this._set(this.floor, now);
    }
    if (this.level < this.levels - 1) this._set(Math.min(this.levels - 1, this.level < this.floor ? Math.min(this.floor, this.level + (far ? 2 : 1)) : this.level + 1), now);
    else this.bad = 0;
  }
  _set(level, now) { this.level = level; this.pause(now); this.onLevel(level); }
}

/** the remembered level of a scene, or null */
export function storedLevel(key) {
  try { const v = localStorage.getItem(key); return v === null || !Number.isInteger(Number(v)) ? null : Number(v); } catch { return null; }
}
export function storeLevel(key, level) { try { localStorage.setItem(key, String(level)); } catch { /* not remembered */ } }

/** the tiny readout: counts the pictures really drawn; at rest, where they are few on purpose, the word `quiet` instead; -> {drawn(now), rest(), el} */
export function fpsMeter(parent, quiet = '') {
  const el = document.createElement('output');
  el.className = 'fps'; el.setAttribute('aria-hidden', 'true');
  parent.append(el);
  let n = 0, t0 = 0, prev = 0;
  return { el, rest() { t0 = 0; if (el.textContent !== quiet) el.textContent = quiet; }, drawn(now) {
    if (!t0 || now - prev > 1000) { t0 = prev = now; n = 0; return; }
    prev = now; n++;
    if (now - t0 >= 1000) { el.textContent = Math.round(n * 1000 / (now - t0)) + ' fps'; t0 = now; n = 0; }
  } };
}
