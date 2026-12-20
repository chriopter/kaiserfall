// flow.js -- the map of the services: what runs where, who feeds whom, each with its figure of this moment
//
//   Außen ─▶ Website ─▶ Datenbank          built once, then only its figures change, so that the dots run on evenly;
//   Computergegner ─┘ └▶ Schiedsrichter    a dot runs where something really happens, faster where more does
import { el } from '/site/site.js?v=15';
import { svg, num, big, bytes, percent, light, curve, span } from '/system/parts.js?v=6';

const STATE = { ok: 'ok', warn: 'warn', down: 'bad', idle: 'off' };
const per = (n, unit) => n === null || n === undefined ? '–' : num(n, n < 10 ? 1 : 0) + unit;

/** what the map says: the boxes [id, name, rows [name, figure, state, hint], curves [column, name, figure]] and the links' figures */
function read(d) {
  const of = name => d.services.find(s => s.name.startsWith(name)) || { state: 'idle', detail: '' };
  const row = (name, figure, service, state) => [name, figure, state || (service ? STATE[service.state] || 'off' : ''), service?.detail || ''];
  const { container: c, rates: r, budget: b, flush: f, rooms: m, bots: a, arena, backup } = d, ref = d.referee || {}, last = name => d.history?.[name]?.at(-1);
  const people = m.by_kind.filter(k => k.kind !== 'bots' && k.state === 'running').reduce((n, k) => n + k.n, 0);
  const limit = /^\d+ \d+$/.test(c.cpu_max || '') ? c.cpu_max.split(' ')[0] / c.cpu_max.split(' ')[1] : 1, cpu = r.container_cpu === null ? null : r.container_cpu / limit;
  const judge = of('Schiedsrichter'), ram = Number(c.memory_bytes) || null, most = Number(c.memory_max) || null, accounts = d.tiles.find(t => t.k === 'Konten');
  const old = backup?.t ? d.now - backup.t : null;
  return {
    boxes: [
      ['out', 'Außen', [row('Tunnel', of('Tunnel').state === 'ok' ? 'verbunden' : 'still', of('Tunnel')), row('Spieler da', num(f.present_seats)), row('Zuschauer', num(m.watchers)), row('Anrufe', num(m.calls.now))],
        [['requests', 'Anfragen', per(r.requests_per_s, ' /s')]]],
      ['web', 'Website', [row('Webserver', bytes(ram) + (most ? ' / ' + bytes(most) : ''), of('Webserver'), ram && most && ram / most > .95 ? 'warn' : ''), row('Anmeldung', accounts ? accounts.v + (accounts.v === '1' ? ' Konto' : ' Konten') : '', of('Anmeldung')),
        row('Aufzeichnung', num(people + arena.rooms_running) + ' Partien', of('Aufzeichnung'))], [['web', 'Prozessor', percent(cpu)]]],
      ['db', 'Datenbank', [row('SQLite', bytes(b.used_bytes) + ' / ' + bytes(b.max_bytes), of('Datenbank')), row('Geschrieben', bytes(f.hour_bytes) + ' /h'), row('Im Puffer', num(f.pending_rows + f.bots_pending_entries + f.mass_pending)),
        row('Journal', bytes(f.wal_bytes)), row('Sicherung', old === null ? 'keine Meldung' : 'vor ' + span(old), null, old === null ? 'off' : old > 129600 ? 'warn' : 'ok')],
        [['rows', 'Zeilen', per(last('rows'), ' /min')], ['db', 'Größe', bytes(b.used_bytes)]]],
      ['bots', 'Computergegner', [row('Arena', a ? (a.stale ? 'keine Meldung' : big(a.today) + ' heute') : 'aus', of('Arena')), row('Turnier', big((d.cup || {}).games ?? Number((of('Turnier').detail.match(/\d+/) || [])[0])) + ' Partien', of('Turnier')),
        row('Schaupartien', num(arena.rooms_running) + ' live', null, arena.rooms_running ? 'ok' : 'warn')], [['sims', 'Simulation', per(a?.stale ? null : a?.rate, ' Spiele/s')]]],
      ['judge', 'Schiedsrichter', [row('Regelprüfung', judge.state === 'ok' ? (ref.on ? num(ref.ms, 1) + ' ms' : 'läuft') : judge.state === 'down' ? 'antwortet nicht' : 'aus', judge), row('Geprüfte Züge', big(ref.commands)),
        row('Vordenker', ref.thinking ? num(ref.thinking) + ' · ' + num(ref.thinking_ms) + ' ms' : num(ref.thinking)), row('Ungeprüfte Partien', num(ref.unchecked_rooms), null, ref.unchecked_rooms ? 'warn' : '')],
        [['commands', 'Züge', per(last('commands'), ' /min')]]],
    ],
    links: { 'out-web': [per(r.requests_per_s, ' /s'), r.requests_per_s], 'bots-web': [num(arena.rooms_running) + ' live', arena.rooms_running], 'web-judge': [per(last('commands'), ' /min'), (last('commands') || 0) / 6],
      'web-db': [per(last('rows'), ' /min'), (last('rows') || 0) / 100] },
  };
}

/** -> update(d) */
export function makeMap(host) {
  const boxes = {}, links = {}, lines = svg('svg', { class: 'lines', 'aria-hidden': 'true' });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function build(all) {
    host.replaceChildren(lines);
    for (const [id, name, rows, curves] of all) {
      const head = el('h3', null, null, [light('off'), name]), list = rows.map(r => el('div', 'node', null, [light('off'), el('b', null, r[0]), el('span')])), charts = curves.map(() => el('div', 'mini'));
      const box = el('section', 'box', null, [head, ...list, ...charts]); box.dataset.box = id;
      boxes[id] = { box, head, list, charts }; host.append(box);
    }
    for (const key of ['out-web', 'bots-web', 'web-judge', 'web-db']) { const tag = el('span', 'flow'); host.append(tag); links[key] = { tag, dots: [] }; }
    new ResizeObserver(route).observe(host);
  }
  /** where the lines go: side by side on a wide page, one below the other on a phone (a line then passes behind the box between) */
  function route() {
    const R = host.getBoundingClientRect(); if (!R.width) return;
    const at = id => { const r = boxes[id].box.getBoundingClientRect(); return { l: r.left - R.left, r: r.right - R.left, t: r.top - R.top, b: r.bottom - R.top, w: r.width, h: r.height }; };
    const { out, web, db, bots, judge } = Object.fromEntries(Object.keys(boxes).map(id => [id, at(id)])), wide = web.l > out.r;
    const across = (a, b, y) => [`M${a.r} ${y}H${b.l - 2}`, (a.r + b.l) / 2, y], down = (a, b, part, y) => [`M${a.l + a.w * part} ${a.b}V${b.t - 2}`, a.l + a.w * part, y ?? (a.b + b.t) / 2];
    const middle = (out.r + web.l) / 2, low = web.t + web.h * .82, from = bots.t + Math.min(60, bots.h / 2);
    const paths = wide
      ? { 'out-web': across(out, web, out.t + Math.min(out.h, web.h) * .36), 'web-db': across(web, db, web.t + web.h * .5), 'web-judge': down(web, judge, .5), 'bots-web': [`M${bots.r} ${from}H${middle}V${low}H${web.l - 2}`, middle, (from + low) / 2] }
      : { 'out-web': down(out, web, .3, (out.b + bots.t) / 2), 'bots-web': down(bots, web, .7), 'web-judge': down(web, judge, .3), 'web-db': down(web, db, .7, (judge.b + db.t) / 2) };
    lines.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
    lines.replaceChildren(svg('defs'));
    const tip = svg('marker', { id: 'tip', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 8, markerHeight: 8, orient: 'auto', markerUnits: 'userSpaceOnUse' }); tip.append(svg('path', { d: 'M1 1L7 4L1 7' })); lines.firstChild.append(tip);
    for (const [key, [d, x, y]] of Object.entries(paths)) {
      const link = links[key]; link.path = d;
      lines.append(svg('path', { d, class: 'way', 'marker-end': 'url(#tip)' }));
      link.tag.style.left = x + 'px'; link.tag.style.top = y + 'px'; link.pace = null; run(link);
    }
  }
  function run(link) {
    const pace = !link.busy || calm.matches ? 0 : link.busy > 20 ? 1.6 : link.busy > 2 ? 2.6 : 4.5;
    if (pace === link.pace) return;
    link.pace = pace; link.dots.forEach(n => n.remove()); link.dots = [];
    for (let i = 0; pace && i < 3; i++) {
      const dot = svg('circle', { r: 2.6 }); dot.append(svg('animateMotion', { path: link.path, dur: pace + 's', begin: -i * pace / 3 + 's', repeatCount: 'indefinite' }));
      lines.append(dot); link.dots.push(dot);
    }
  }
  return d => {
    const now = read(d);
    if (!boxes.out) build(now.boxes);
    for (const [id, , rows, curves] of now.boxes) {
      const b = boxes[id], states = rows.map(r => r[2]), worst = ['bad', 'warn', 'ok'].find(s => states.includes(s)) || 'off';
      b.box.dataset.state = b.head.firstChild.dataset.state = worst;
      rows.forEach(([name, figure, state, hint], i) => { const n = b.list[i]; n.firstChild.dataset.state = state || 'none'; n.dataset.state = state || 'none'; n.children[1].textContent = name; n.lastChild.textContent = figure; n.title = hint; });
      curves.forEach(([column, name, figure], i) => b.charts[i].replaceChildren(el('span', null, name), el('b', null, figure), curve(d.history, column, { floor: column !== 'db', say: column === 'db' ? bytes : column === 'web' ? percent : undefined })));
    }
    for (const [key, [text, busy]] of Object.entries(now.links)) { const link = links[key]; link.tag.textContent = text; link.busy = busy; }
    route();
  };
}
