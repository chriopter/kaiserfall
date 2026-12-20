// parts.js -- what the operator's page is built from: figures, a curve, a bar, a card
import { el } from '/site/site.js?v=15';

const NS = 'http://www.w3.org/2000/svg';
export const svg = (name, attributes = {}) => { const n = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attributes)) n.setAttribute(k, v); return n; };

// === figures ===
const known = n => n !== null && n !== undefined && Number.isFinite(Number(n));
export const num = (n, digits = 0) => known(n) ? Number(n).toLocaleString('de-DE', { maximumFractionDigits: digits }) : '–';
/** 6.391.230.100 -> 6,39 Mrd. */
export const big = n => !known(n) ? '–' : n >= 1e9 ? num(n / 1e9, 2) + ' Mrd.' : n >= 1e6 ? num(n / 1e6, 1) + ' Mio.' : num(n);
/** [figure, unit] */
export const size = n => !known(n) ? ['–', ''] : n >= 2 ** 30 ? [num(n / 2 ** 30, 1), 'GB'] : n >= 2 ** 20 ? [num(n / 2 ** 20, n < 10 * 2 ** 20 ? 1 : 0), 'MB'] : [num(n / 1024), 'KB'];
export const bytes = n => size(n).join(' ').trim();
export const percent = x => known(x) ? num(x * 100) + ' %' : '–';
export const clock = (unix, seconds) => new Date(unix * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}) });
export const span = s => s < 90 ? Math.round(s) + ' s' : s < 5400 ? Math.round(s / 60) + ' min' : s < 172800 ? Math.round(s / 3600) + ' h' : Math.round(s / 86400) + ' Tage';
/** how full something is -> its state */
export const level = x => !known(x) ? 'off' : x >= .97 ? 'bad' : x >= .9 ? 'warn' : 'ok';

// === pieces ===
/** the light of a state: ok | warn | bad | off */
export const light = state => { const n = el('i', 'st'); n.dataset.state = state; return n; };
export function bar(ratio, state = level(ratio)) {
  const n = el('span', 'fill', null, [el('i')]); n.dataset.state = state;
  n.firstChild.style.width = Math.min(100, 100 * (ratio || 0)) + '%'; return n;
}
/** a column of d.history as a curve over time: {t: [unix], [name]: [value]}. floor: the axis begins at zero (else at the
 *  lowest value). A hole in the times stays a hole. The pointer reads a value off it */
export function curve(history, name, { say = v => num(v, 1), floor = true } = {}) {
  const times = history?.t || [], values = history?.[name] || [], W = 300, H = 46;
  const at = times.map((t, i) => [t, values[i]]).filter(p => known(p[1])), host = el('span', 'curve');
  const picture = svg('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  host.append(picture);
  if (at.length < 2) { picture.append(svg('path', { d: `M0 ${H - 1}H${W}`, class: 'none' })); host.title = 'Der Verlauf beginnt gerade'; return host; }
  const t0 = at[0][0], t1 = at.at(-1)[0], all = at.map(p => p[1]), high = Math.max(...all), low = floor ? 0 : Math.min(...all);
  const room = Math.max(high - low, floor ? 1e-9 : Math.abs(high) * .02, 1e-9);
  const x = t => W * (t - t0) / Math.max(1, t1 - t0), y = v => H - 2 - (H - 6) * (v - low) / room;
  const steps = at.slice(1).map((p, i) => p[0] - at[i][0]).sort((a, b) => a - b), hole = Math.max(240, 3 * steps[steps.length >> 1]);
  const runs = [[at[0]]];
  for (let i = 1; i < at.length; i++) { if (at[i][0] - at[i - 1][0] > hole) runs.push([]); runs.at(-1).push(at[i]); }
  for (const run of runs) {
    const line = run.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('');
    picture.append(svg('path', { d: `${line}L${x(run.at(-1)[0]).toFixed(1)} ${H}L${x(run[0][0]).toFixed(1)} ${H}Z`, class: 'area' }), svg('path', { d: line, class: 'line' }));
  }
  const tip = el('b', 'tip'); tip.hidden = true; host.append(tip);
  host.onpointermove = e => {
    const r = host.getBoundingClientRect(), t = t0 + (t1 - t0) * (e.clientX - r.left) / r.width, p = at.reduce((a, b) => Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a);
    tip.hidden = false; tip.textContent = clock(p[0]) + '  ' + say(p[1]); tip.style.left = Math.min(r.width - 60, Math.max(60, x(p[0]) * r.width / W)) + 'px';
  };
  host.onpointerleave = () => { tip.hidden = true; };
  return host;
}
/** a card: a light and its name, one figure, then whatever it shows */
export function card(name, { state, value, unit, note, cls = '' } = {}, ...more) {
  const n = el('article', 'card-box ' + cls, null, [el('h3', null, null, [state ? light(state) : null, name])]);
  if (value !== undefined) n.append(el('p', 'figure', null, [el('strong', null, value), unit ? ' ' + unit : '']));
  if (note) n.append(el('p', 'note', note));
  n.append(...more.filter(Boolean));
  if (state) n.dataset.state = state;
  return n;
}
