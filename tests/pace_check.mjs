// The frame governor (web/static/gfx/pace.js) against simulated machines.
//   docker run --rm --network none -v "$PWD":/w:ro -w /w node:22-alpine node --experimental-default-type=module tests/pace_check.mjs
import assert from 'node:assert/strict';
const { Pace } = await import(process.argv[2] || '../web/static/gfx/pace.js');

/** cost(level, t): ms a picture takes; other(t): ms that something else takes; told: the pace is told the picture's cost; hz: the
 *  display; -> the pace after `secs`, with every level change; low: how long it stood below the level it began with (s) */
function run({ cost, other = () => 0, told = false, hz = 60, secs = 60, level = 0, cap = 0, mayRise }) {
  const changes = [], iv = 1000 / hz;
  let t = 1000, low = 0;
  const pace = new Pace({ levels: 12, floor: 9, level, mayRise, onLevel: l => changes.push([Math.round(t), l]) });
  const recent = [], end = t + secs * 1000;
  while (t < end) {
    const own = cost(pace.level, t);
    pace.sample(t, told ? own : 0);
    const need = Math.max(own + other(t), cap && t < (cap.until ?? Infinity) ? cap.ms : 0);
    const step = Math.max(1, Math.ceil(need / iv - 0.001)) * iv;
    t += step; if (pace.level > level) low += step / 1000; if (t > end - 30000) recent.push(step);
  }
  return { pace, changes, low, fps: 1000 / (recent.reduce((a, b) => a + b, 0) / recent.length) };
}
let r = run({ cost: () => 6 });
assert.equal(r.changes.length, 0, 'a fast machine keeps the best picture');
r = run({ cost: l => 34 - l * 4 });
assert(r.fps > 56 && r.pace.level >= 5, `a weak machine reaches 60: ${r.fps} at ${r.pace.level}`);
r = run({ cost: l => 34 - l * 4, secs: 600 });
assert(r.changes.length < 18, `no flicker between levels: ${r.changes.length} changes in ten minutes`);
r = run({ cost: () => 6, level: 6, secs: 120 });
assert.equal(r.pace.level, 0, 'a remembered low level rises again');
r = run({ cost: (l, t) => t < 30000 ? 30 - l * 3 : 5, secs: 300 });
assert.equal(r.pace.level, 0, 'after a load the quality returns');
r = run({ cost: () => 6, level: 6, secs: 60, mayRise: () => false });
assert.equal(r.changes.length, 0, 'no rise while it would be seen');
r = run({ cost: () => 5, cap: { ms: 33.3 }, secs: 90 });
assert(r.pace.level === 0 && r.pace.target > 30, 'a 30 Hz limit does not cost quality');
r = run({ cost: () => 5, cap: { ms: 33.3, until: 60000 }, secs: 120 });
assert(r.pace.target < 17 && r.pace.level === 0, 'the limit ends: 60 again');
r = run({ cost: l => 30 - l * 3, hz: 144, secs: 60 });
assert(r.fps > 57, `144 Hz: ${r.fps}`);
r = run({ cost: (l, t) => Math.floor(t / 16.67) % 60 === 0 ? 120 : 6 });
assert.equal(r.changes.length, 0, 'one hitch a second is not the picture');
r = run({ cost: l => 400 - l * 25, secs: 30 });
assert.equal(r.pace.level, 11, 'a software renderer ends at the last level');
// something else slows the page down (another program, a loaded computer): the picture is not made poorer for nothing
let dice = 7; const chance = () => (dice = dice * 16807 % 2147483647) / 2147483647;
const loaded = until => t => t < until ? 20 + 25 * chance() : 0;
r = run({ cost: () => 5, other: loaded(Infinity), told: true, secs: 300 });
assert.equal(r.changes.length, 0, 'the picture is cheap: what is late is not its fault');
r = run({ cost: () => 5, other: loaded(Infinity), secs: 600 });
assert(r.pace.level === 0 && r.low < 60, `not known whose fault: tried, and given up: ${r.low.toFixed(0)} s low, level ${r.pace.level}`);
assert(r.changes.length < 40, `and not again and again: ${r.changes.length} changes in ten minutes`);
r = run({ cost: () => 5, other: loaded(60000), secs: 120 });
assert(r.pace.level === 0 && r.pace.target < 17 && r.fps > 58, 'the load ends: the best picture at 60');
// the graphics were the reason, and it goes away: back within the minute
r = run({ cost: (l, t) => t < 30000 ? 34 - l * 3 : 5, told: true, secs: 90 });
assert.equal(r.pace.level, 0, `after a load the quality is back within a minute: level ${r.pace.level}`);
r = run({ cost: l => 34 - l * 4, told: true, secs: 600 });
assert(r.fps > 56 && r.changes.length < 18, `a weak card still gets its level: ${r.fps} at ${r.pace.level}, ${r.changes.length} changes`);
// a tab the browser slows down (twice a second, once a second)
for (const ms of [500, 1001]) { r = run({ cost: () => 5, cap: { ms, until: 60000 }, secs: 120 }); assert.equal(r.pace.level, 0, `a slowed tab of ${ms} ms: level ${r.pace.level}`); }
// the bottom is remembered from a bad day, and now the display gives only 30 a second: the best picture all the same
r = run({ cost: () => 5, cap: { ms: 33.3 }, level: 9, secs: 60 });
assert.equal(r.pace.level, 0, `a remembered low level on a 30 Hz display: level ${r.pace.level}`);
// what was only tried is not remembered
{ let held = false; const p = new Pace({ levels: 12, floor: 9, onLevel() {} }); for (let t = 1000; t < 60000; t += 40) { p.sample(t); held ||= p.level > 0 && p.held(t); } assert(!held, 'a level on the way down counts as held'); }
// a film beside the board takes its share at 120 Hz: no step that only draws fewer pictures, and they come all the same
r = run({ cost: l => 8 - Math.min(l, 9) * 0.6, other: () => 22, hz: 120, secs: 180 });
assert(r.pace.level <= 9, `fewer pictures without a gain: level ${r.pace.level}`);
// before it rises the scene shows its full rate
{ const p = new Pace({ levels: 12, floor: 9, level: 4, onLevel() {} }); let asked = 0, rose = 0; p.onLevel = () => { rose ||= asked; }; for (let t = 1000; t < 12000; t += 1000 / 60) { if (p.testing(t)) asked++; p.sample(t); } assert(rose > 60, 'a rise is tried without a warning'); }
console.log('pace check ok');
