// crest.js -- a player's coat of arms, always the same for the same account, and the few line signs of the profile
const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, kids) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v);
  n.append(...(kids || []));
  return n;
}
const SHIELD = 'M8 6H112V70C112 104 88 127 60 140C32 127 8 104 8 70Z';
// enamel: light and deep tone of one colour; the division: what lies in the deep tone's place
const TINCTURES = [['#a63a36', '#4a1518'], ['#356a9c', '#12283f'], ['#3b7d57', '#12301f'], ['#a5742a', '#46290c'], ['#75489b', '#2c1841'], ['#2f7f86', '#0d2f35'], ['#7a3550', '#30101f'], ['#4b5a68', '#18222c']];
const FIELDS = ['M60 0H120V150H60Z', 'M0 0L120 150H0Z', 'M0 0H60V72H0ZM60 72H120V150H60Z', 'M60 62L120 112V150H0V112Z', 'M0 0H120V46H0Z', 'M40 0H80V150H40Z', 'M120 0L0 150H120Z'];
let made = 0;
/** the colours and the division of an account's arms, for whoever paints them elsewhere (the flag on the title page's castle) */
export function livery(id) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  h = (h ^ h >>> 15) >>> 0;
  const [light, deep] = id ? TINCTURES[h % TINCTURES.length] : ['#3c4b57', '#16202a'];
  return { light, deep, field: FIELDS[(h >>> 8) % FIELDS.length], shield: SHIELD };
}
/** id: the account (empty: a blank iron shield) */
export function crest(id, name) {
  const { light, deep, field } = livery(id), n = ++made;
  const stops = list => list.map(([o, c, a]) => svg('stop', { offset: o, 'stop-color': c, 'stop-opacity': a ?? 1 }));
  const letter = svg('text', { x: 60, y: 92, 'text-anchor': 'middle', class: 'letter' });
  letter.textContent = (Array.from(name || '')[0] || '').toLocaleUpperCase('de');
  const face = `url(#pf-c${n})`;
  return svg('svg', { viewBox: '0 0 120 148', class: 'pf-crest', 'aria-hidden': 'true' }, [
    svg('defs', {}, [
      svg('clipPath', { id: 'pf-c' + n }, [svg('path', { d: SHIELD })]),
      svg('linearGradient', { id: 'pf-m' + n, x1: 0, y1: 0, x2: 1, y2: 1 }, stops([[0, '#fff0c2'], [.28, '#b98445'], [.52, '#f7d592'], [.78, '#80532a'], [1, '#e0ae66']])),
      svg('radialGradient', { id: 'pf-l' + n, cx: .3, cy: .15, r: 1 }, stops([[0, '#fff', .34], [.45, '#fff', 0], [1, '#000', .5]]))]),
    svg('g', { 'clip-path': face }, [
      svg('rect', { width: 120, height: 148, fill: light }), ...(id ? [svg('path', { d: field, fill: deep }), svg('path', { d: field, fill: 'none', stroke: '#e9bf7d', 'stroke-width': 1.2, 'stroke-opacity': .6 })] : []),
      svg('rect', { width: 120, height: 148, fill: `url(#pf-l${n})` })]),
    svg('path', { d: SHIELD, fill: 'none', stroke: '#1a0f07', 'stroke-width': 11 }),
    svg('path', { d: SHIELD, fill: 'none', stroke: `url(#pf-m${n})`, 'stroke-width': 7 }),
    svg('path', { d: SHIELD, fill: 'none', stroke: '#3a2412', 'stroke-width': 1, transform: 'translate(5.4 6.2) scale(.91)' }),
    letter]);
}

const SIGNS = {
  key: 'M14.5 9.5A5 5 0 1 1 9.5 4.5A5 5 0 0 1 14.5 9.5M13 13L21 21M17 17L19.5 14.5M9.5 9.5H9.6',
  laptop: 'M5 5H19V16H5ZM2 19.5H22', phone: 'M7 2.5H17V21.5H7ZM11 18.5H13',
  plus: 'M12 4V20M4 12H20', close: 'M6 6L18 18M18 6L6 18', door: 'M13 4H5V20H13M10 12H21M17 8L21 12L17 16',
  bin: 'M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7M10 11V16M14 11V16'
};
export function sign(name) { return svg('svg', { viewBox: '0 0 24 24', class: 'pf-line', 'aria-hidden': 'true' }, [svg('path', { d: SIGNS[name] })]); }
