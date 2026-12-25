// The bonuses over the map (gfx/bonus.js): every group is told, no disc and no name lies on another, and it is found at once.   node tests/bonus_check.mjs
import { arrange } from '../web/static/gfx/bonus.js';
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, fail = [];
let slowest = 0;
for (const [width, height, full, cell] of [[1440, 800, 54, 9], [1920, 1080, 54, 11], [390, 760, 38, 4]]) for (let round = 0; round < 12; round++) {
  const n = 12 + Math.floor(rnd() * 14), seeds = Array.from({ length: n }, () => [width * (.2 + rnd() * .6), height * (.2 + rnd() * .55)]), at = seeds.map(() => []);
  for (let x = width * .15; x < width * .85; x += cell) for (let y = height * .15; y < height * .8; y += cell) {
    const d = seeds.map(([a, b]) => Math.hypot(a - x, b - y)), near = d.indexOf(Math.min(...d)), next = Math.min(...d.filter((_, i) => i !== near));
    at[near].push({ x, y, d: (next - d[near]) / 2, far: d[near] });
  }
  const groups = at.map(at => { const w = full * (1.2 + rnd() * 2); return { at, size: [w, full * .7], name: [w, full * .4] }; }), t = performance.now();
  const spots = arrange(groups, { width, height, top: 50, foot: height - 60, full }); slowest = Math.max(slowest, performance.now() - t);
  const boxes = spots.flatMap((s, i) => { if (!s) { if (groups[i].at.length) fail.push(`${width}/${round}: group ${i} is not told`); return []; }
    const x = s.home.x + s.x, y = s.home.y + s.y, [w, h] = s.bare ? groups[i].name : groups[i].size;
    return [{ i, x, y, w: 2 * s.r, h: 2 * s.r, disc: true, last: s.r === 10 }, ...(s.words ? [{ i, x: x + s.words[0], y: y + s.words[1], w: w * s.words[2], h: h * s.words[2] }] : [])]; });
  for (const a of boxes) for (const b of boxes) if (a.i < b.i && !a.last && !b.last && (a.disc && b.disc ? Math.hypot(a.x - b.x, a.y - b.y) < (a.w + b.w) / 2 : Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2)) fail.push(`${width}/${round}: ${a.i} lies on ${b.i}`);
}
if (slowest > 400) fail.push(`${Math.round(slowest)} ms`);
console.log(fail.length ? fail.slice(0, 12).join('\n') : `bonuses: ok, at most ${Math.round(slowest)} ms`); process.exit(fail.length ? 1 : 0);
