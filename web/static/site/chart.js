// chart.js -- one line chart, drawn as SVG by hand: a time series per line on one y axis
//
//   lineChart(host, {series: [{name, color, points: [[x, y], …]}], x: {label, fmt}, y: {min, max, fmt}, ref?: {y, label}})
//     ─ quiet grid and axes ─ 2 px lines ─ a legend (two or more series) and the names at the line ends
//     ─ pointer: a crosshair and one tooltip with every series' value at that x
//
// Text is always in the ink colours; a line's colour identifies it together with its name (legend, end label, tooltip).
const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, text) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text !== undefined) n.textContent = text;
  return n;
}
function ticks(lo, hi, n) {
  const raw = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || raw;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}

export function lineChart(host, o) {
  host.textContent = ''; host.classList.add('chart');
  const W = 720, H = 260, L = 44, R = 64, T = 10, B = 34;
  const all = o.series.flatMap(s => s.points);
  if (!all.length) { host.textContent = 'keine Daten'; return; }
  const x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])) || 1;
  const y0 = o.y.min, y1 = o.y.max;
  const X = v => L + (v - x0) / (x1 - x0 || 1) * (W - L - R), Y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);

  if (o.series.length > 1) {
    const lg = document.createElement('div'); lg.className = 'legend';
    for (const s of o.series) { const e = document.createElement('span'), i = document.createElement('i'); i.style.background = s.color; e.appendChild(i); e.appendChild(document.createTextNode(s.name)); lg.appendChild(e); }
    host.appendChild(lg);
  }
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.title || 'Diagramm' });
  for (const v of ticks(y0, y1, 5)) {
    root.appendChild(svg('line', { class: 'grid-line', x1: L, x2: W - R, y1: Y(v), y2: Y(v) }));
    root.appendChild(svg('text', { class: 'axis', x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, o.y.fmt(v)));
  }
  for (const v of ticks(x0, x1, 6)) root.appendChild(svg('text', { class: 'axis', x: X(v), y: H - B + 16, 'text-anchor': 'middle' }, o.x.fmt(v)));
  root.appendChild(svg('text', { class: 'axis', x: (L + W - R) / 2, y: H - 2, 'text-anchor': 'middle' }, o.x.label));
  if (o.ref) {
    root.appendChild(svg('line', { class: 'ref', x1: L, x2: W - R, y1: Y(o.ref.y), y2: Y(o.ref.y) }));
    root.appendChild(svg('text', { class: 'axis', x: W - R + 6, y: Y(o.ref.y) + 4 }, o.ref.label));
  }
  const ends = [];
  for (const s of o.series) {
    root.appendChild(svg('path', { d: s.points.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(''), fill: 'none', stroke: s.color,
      'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    const last = s.points[s.points.length - 1];
    ends.push({ s, y: Y(last[1]) });
  }
  // the names at the line ends, pushed apart when they would collide
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
  for (const e of ends) {
    root.appendChild(svg('circle', { cx: W - R + 6, cy: e.y, r: 3, fill: e.s.color }));
    root.appendChild(svg('text', { class: 'axis', x: W - R + 13, y: e.y + 4 }, e.s.short || e.s.name));
  }
  const cross = svg('line', { class: 'cross', y1: T, y2: H - B, visibility: 'hidden' });
  const dots = o.series.map(s => svg('circle', { r: 4, fill: s.color, stroke: '#2a2722', 'stroke-width': 2, visibility: 'hidden' }));
  root.appendChild(cross); dots.forEach(d => root.appendChild(d));
  host.appendChild(root);
  const tip = document.createElement('div'); tip.className = 'tip bw-tip'; tip.hidden = true; host.appendChild(tip);

  const xs = o.series[0].points.map(p => p[0]);
  function at(clientX) {
    const r = root.getBoundingClientRect(), vx = (clientX - r.left) / r.width * W, v = x0 + (vx - L) / (W - L - R) * (x1 - x0);
    let lo = 0, hi = xs.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] < v) lo = m; else hi = m; }
    const i = Math.abs(xs[lo] - v) < Math.abs(xs[hi] - v) ? lo : hi;
    cross.setAttribute('x1', X(xs[i])); cross.setAttribute('x2', X(xs[i])); cross.setAttribute('visibility', 'visible');
    tip.textContent = '';
    const head = document.createElement('div'); head.textContent = o.x.tip ? o.x.tip(xs[i]) : o.x.fmt(xs[i]) + ' ' + o.x.label; tip.appendChild(head);
    o.series.forEach((s, j) => {
      const p = s.points[Math.min(i, s.points.length - 1)];
      dots[j].setAttribute('cx', X(p[0])); dots[j].setAttribute('cy', Y(p[1])); dots[j].setAttribute('visibility', 'visible');
      const row = document.createElement('div'), sw = document.createElement('i'), b = document.createElement('b');
      sw.style.cssText = 'display:inline-block;width:10px;height:2px;vertical-align:middle;margin-right:6px;background:' + s.color;
      b.textContent = o.y.fmt(p[1]);
      row.appendChild(sw); row.appendChild(document.createTextNode(s.name + ' ')); row.appendChild(b); tip.appendChild(row);
    });
    tip.hidden = false;
    const hr = host.getBoundingClientRect(), px = X(xs[i]) / W * r.width + (r.left - hr.left);
    tip.style.left = Math.max(0, Math.min(hr.width - tip.offsetWidth, px + 12 + tip.offsetWidth > hr.width ? px - 12 - tip.offsetWidth : px + 12)) + 'px';
    tip.style.top = (r.top - hr.top + 8) + 'px';
  }
  function off() { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); dots.forEach(d => d.setAttribute('visibility', 'hidden')); }
  root.addEventListener('pointermove', e => at(e.clientX));
  root.addEventListener('pointerdown', e => at(e.clientX));
  root.addEventListener('pointerleave', off);
}
