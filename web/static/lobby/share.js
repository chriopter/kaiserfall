// share.js -- who holds how much: a pawn in a player's colour, and one bar divided by territories.
import { el } from '/site/site.js?v=15';

const NS = 'http://www.w3.org/2000/svg';
const safe = color => (/^#[0-9a-f]{6}$/i.test(color) ? color : '#8d8778');
/** a playing piece like those of the title scene, drawn small */
export function pawn(color) {
  const s = document.createElementNS(NS,'svg');
  s.setAttribute('viewBox','0 0 20 26');
  s.setAttribute('class','pawn');
  s.setAttribute('aria-hidden','true');
  s.style.color = safe(color);
  for (const [d, fill] of [
    ['M2 21Q2 18 10 18T18 21V23Q18 25.500 10 25.500T2 23Z','currentColor'],
    ['M2.300 20.800Q10 24 17.700 20.800','none'],
    ['M5 19.500Q8.200 15.500 7.800 11H12.200Q11.800 15.500 15 19.500Q10 21.500 5 19.500Z','currentColor'],
    ['M6.800 11.200Q10 12.600 13.200 11.200','none'],
    ['M10 .8A4.900 4.900 0 1 1 10 10.600A4.900 4.900 0 1 1 10 .8Z','currentColor']
  ]) {
    const p = document.createElementNS(NS,'path');
    p.setAttribute('d',d); p.setAttribute('fill',fill);
    if (fill === 'none') { p.setAttribute('stroke','#e6bd74'); p.setAttribute('stroke-width','1.300'); }
    s.append(p);
  }
  const shine = document.createElementNS(NS,'ellipse');
  for (const [k,v] of Object.entries({cx:8.2,cy:4,rx:1.7,ry:1.2,fill:'#fff',opacity:.5})) shine.setAttribute(k,v);
  s.append(shine);
  return s;
}
/** territories per seat */
export const holdings = (owners, seats) => seats.map((_,i) => owners.reduce((n,o) => n + (o === i),0));
/** the bar: parts = [{color, n}]; balance() moves its borders */
export function shareBar(parts) {
  const bar = el('div','share');
  bar.setAttribute('aria-hidden','true');
  for (const {color,n} of parts) {
    const i = el('i');
    i.style.flexGrow = n;
    i.style.backgroundColor = safe(color);
    i.hidden = !n;
    bar.append(i);
  }
  return bar;
}
export function balance(bar,held) {
  [...bar.children].forEach((i,k) => { i.style.flexGrow = held[k]; i.hidden = !held[k]; });
}
