// coach_drives.mjs -- what draws each of the six to an attack, worked out once for the CPU Coach's profile (web/static/training/training.js)
//
//   tools/coach_samples.json (170 attacks weighed in real games, the inputs as brain.js SEES names them) + content/bots/<id>/<net>.net
//     ─▶ each net's score for each of them ─▶ how far it goes with each drive, the others being equal (least squares), in the
//        answers' own spread ─▶ training/drives.json {<bot>: {net, drives: [[id, pull]], rule: {miss, quit, shy, wreck, wall, rush, reap}}}
//   A drive is only weighed where the net hears it (juno-6 hears neither the hunt nor the gates). The six share one scale.
//
//   node tools/coach_drives.mjs           writes drives.json      node tools/coach_drives.mjs --check   says whether it is current
//   (no Node on the host: docker run --rm --network none -v "$PWD":/app -w /app node:22-alpine node tools/coach_drives.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { BOTS } from '../web/static/site/bots.js';
import { parseNet, score } from '../web/static/training/brain-net.js';

const site = new URL('../web/static/', import.meta.url), FILE = new URL('training/drives.json', site), BOTS_DIR = new URL('../content/bots/', import.meta.url);
/** [id, the last input it needs, its value]: the attack net's inputs (mind.rs). prey: the one attacked can be driven out, worth his cards
 *  as the hunt counts it; gates: the continent of the land attacked has few gates and few lands before them */
const DRIVES = [['force', 3, x => x[3]], ['continent', 6, x => Math.max(x[6], x[4] * x[5])], ['danger', 15, x => (x[14] + x[15]) / 2],
  ['taken', 18, x => x[18]], ['prey', 96, x => x[95] * (.25 + x[96])], ['gates', 109, x => -(x[108] + x[109])]];
/** for each column of `rows` how far y goes with it, per standard deviation of both */
function weigh(rows, y) {
  const n = rows.length, even = v => { const m = v.reduce((s, a) => s + a, 0) / n, d = Math.sqrt(v.reduce((s, a) => s + (a - m) ** 2, 0) / n) || 1; return v.map(a => (a - m) / d); };
  const cols = rows[0].map((_, k) => even(rows.map(r => r[k]))), goal = even(y), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0) / n;
  const m = cols.map((a, i) => [...cols.map((b, j) => dot(a, b) + (i === j ? .05 : 0)), dot(a, goal)]);
  m.forEach((row, i) => { const d = row[i]; row.forEach((_, k) => { row[k] /= d; }); m.forEach((other, j) => { if (j !== i) { const f = other[i]; other.forEach((_, k) => { other[k] -= f * row[k]; }); } }); });
  return m.map(row => row.at(-1));
}
export function drives() {
  const samples = JSON.parse(readFileSync(new URL('coach_samples.json', import.meta.url), 'utf8')), out = {};
  for (const b of BOTS) {
    const net = parseNet(readFileSync(new URL(`${b.id}/${b.net}.net`, BOTS_DIR), 'utf8')), size = net.attack.size[0], heard = DRIVES.filter(d => d[1] < size);
    const pulls = weigh(samples.map(x => heard.map(d => d[2](x))), samples.map(x => score(net.attack, x.slice(0, size))));
    const { miss, quit, shy, wreck, wall, rush, reap } = net;
    out[b.id] = { net: b.net, drives: heard.map((d, i) => [d[0], Math.round(pulls[i] * 1000) / 1000]), rule: { miss, quit, shy, wreck, wall, rush, reap } };
  }
  return out;
}
if (import.meta.url === new URL(process.argv[1], 'file://').href) {
  const now = JSON.stringify(drives()).replace(/\},"/g, '},\n"') + '\n';
  let was = ''; try { was = readFileSync(FILE, 'utf8'); } catch { /* none yet */ }
  if (process.argv.includes('--check')) { console.log(now === was ? 'drives.json: current' : 'drives.json: out of date, run tools/coach_drives.mjs'); process.exit(now === was ? 0 : 1); }
  if (now !== was) writeFileSync(FILE, now);
  console.log(now);
}
