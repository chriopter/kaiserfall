// Only load the selected view and its polling timers.
import { $t } from '/lang/t.js';
import { el, withQuery } from '/site/site.js?v=15';
import { bot } from '/site/bots.js?v=6';
const q = new URLSearchParams(location.search);
const rank = location.pathname.startsWith('/rank');
const options = rank ? [['', $t`Rangliste`], ['squad', $t`Gegner`]] : [['', $t`Jetzt`], ['history', $t`Vergangene Spiele`]];
// /rank/#zero: a computer player's profile
const tab = q.get('tab') === options[1][0] || (rank && bot(location.hash.slice(1))) ? options[1][0] : '';
if (window.top === window && !(rank && tab)) {
  q.delete('tab');
  location.replace('/' + (q.size ? '?' + q : '') + '#' + (rank ? 'rank' : tab || 'live'));
} else {
const nav = el('nav', 'section-tabs');
nav.setAttribute('aria-label', rank ? $t`Rank` : $t`Live`);
for (const [key, title] of options) {
  const a = el('a', null, title);
  a.href = withQuery(rank ? '/rank/' : '/live/', { tab: key, map: q.get('map'), kind: q.get('kind') });
  if (key === tab) a.setAttribute('aria-current', 'page');
  nav.appendChild(a);
}
document.querySelector('#page').before(nav);
if (rank) {
  if (tab) import('/squad/squad.js?v=15');
  else import('/rank/rank.js?v=19').then(m => m.renderRank(document.querySelector('#page'), q.get('map') || ''));
} else if (tab) import('/replay/replay.js?v=17');
else import('/live/live.js?v=33').then(m => m.renderLive(document.querySelector('#page')));
}
