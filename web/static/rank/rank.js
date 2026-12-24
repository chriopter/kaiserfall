// rank.js -- the leaderboard from the recorded sessions, people first
//
//   GET /api/rank[?map=] ─▶ Menschen: wins, games, win rate · Computer: the same from their games against people (how they
//                           do among themselves: the training)
//   The first three on a podium, then rows, then "Mehr". The visitor's own place is always among them.
import { $t, $name } from '/lang/t.js';
import { el, icon, clear, api, href, pct, mapFilter, playerName, nameOf } from '/site/site.js?v=15';
import { BOTS, bot, face } from '/site/bots.js?v=7';
import { crest } from '/site/crest.js?v=2';

/** the six, as they did in games with people; what an earlier net of theirs played counts for them */
const against = kinds => BOTS.map(b => {
  const own = kinds.filter(k => k.who.startsWith('net:') && bot(k.who.slice(4).replace(/-\d+$/, ''))?.id === b.id || bot(k.who.slice(4))?.id === b.id);
  return { b, games: own.reduce((n, k) => n + k.games, 0), wins: own.reduce((n, k) => n + k.wins, 0) };
}).sort((x, y) => y.wins / (y.games || 1) - x.wins / (x.games || 1) || y.games - x.games);
/** a computer player's name with his face, a link to his profile */
function computer({ b }) {
  const a = el('a', 'profile bot-name', null, [el('span', null, b.name)]);
  a.href = href('/rank/?tab=squad#' + b.id); a.title = b.title;
  return a;
}

/** the first three on a podium, the others in rows; people(r) / computer(r) -> {sign, name} */
function board(title, rows, who, own = () => false, limit = 8) {
  const box = el('section', 'board');
  if (!rows.length) { box.append(el('p', 'muted', $t`Noch hat niemand eine Partie zu Ende gespielt.`)); return box; }
  const share = r => (r.games ? r.wins / r.games : 0), tally = r => (r.games ? $t`${r.wins} {0|Sieg|Siege} · ${r.games} {1|Partie|Partien}` : $t`noch keine Partie`);
  const top = Math.min(3, rows.length);
  const podium = el('ol', 'podium'), list = el('ol', 'places'), more = el('button', 'rank-more', $t`Mehr`);
  rows.slice(0, top).forEach((r, i) => {
    const { sign, name } = who(r), li = el('li', 'p' + (i + 1) + (own(r) ? ' own' : ''), null, [el('div', 'bust', null, [sign]), el('b', null, null, [name]),
      el('div', 'step', null, [el('i', null, i + 1), el('strong', null, pct(r.wins, r.games)), el('span', null, tally(r))])]);
    li.value = i + 1; podium.append(li);
  });
  function fill() {
    clear(list);
    rows.forEach((r, i) => {
      if (i < top || (i >= limit && !own(r))) return;
      const { sign, name } = who(r), bar = el('span', 'bar', null, [el('i')]); bar.firstChild.style.width = 100 * share(r) + '%'; bar.setAttribute('aria-hidden', 'true');
      const li = el('li', own(r) ? 'own' : null, null, [el('i', null, i + 1), sign, el('b', null, null, [name]), bar, el('strong', null, pct(r.wins, r.games)), el('span', null, tally(r))]);
      li.value = i + 1; list.append(li);
    });
    more.hidden = rows.length <= limit;
  }
  more.type = 'button'; more.setAttribute('aria-label', $t`Mehr Plätze: ${title}`); more.onclick = () => { limit += 10; fill(); };
  fill(); if (top) box.append(podium); box.append(list, more);
  return box;
}
/** tools: where the two lists' tabs go when the ranking itself is one of the main page's tabs */
export async function renderRank(page, map = '', selected = 0, tools = null) {
  let d;
  try { d = await api('/api/rank' + (map ? '?map=' + encodeURIComponent(map) : '')); }
  catch (e) { clear(page).appendChild(el('div', 'empty', $t`Nicht geladen: ${e.message}`)); return; }
  clear(page);
  const tabs = el('div', 'rank-tabs'), wrap = el('div', 'rankings'), me = playerName() || 'Gast';
  if (tools) { clear(tools).append(tabs); page.append(wrap); }
  else page.append(el('div', 'head', null, [el('div', null, null, [el('h1', null, $t`Rangliste`)]), tabs, mapFilter(d.maps, map, m => renderRank(page, m, selected))]), wrap);
  // A name with a profile is an account (a link); a guest with the same name stays plain text.
  const person = r => {
    if (r.profile) return nameOf({ name: r.who, profile: r.profile });
    const n = el('span', 'guest', $name(r.who)); n.title = $t`Gast, ohne Konto`;
    return n;
  };
  wrap.append(
    board($t`Menschen`, d.humans.filter(r => r.games), r => ({ sign: crest(r.profile || r.who, r.who), name: person(r) }), r => (r.profile ? r.profile === window.bollwerkAccount?.me?.().user?.id : r.who === me)),
    board($t`Computer`, against(d.kinds), r => ({ sign: face(r.b), name: computer(r) })));
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', $t`Rangliste`);
  function select(index) {
    selected = index;
    [...tabs.children].forEach((tab, i) => {
      tab.tabIndex = i === index ? 0 : -1;
      tab.setAttribute('aria-selected', String(i === index));
      wrap.children[i].hidden = i !== index;
    });
  }
  [[$t`Menschen`, 'person'], [$t`Computer`, 'cpu']].forEach(([label, symbol], i) => {
    const tab = el('button', null, null, [icon(symbol), label]), panel = wrap.children[i];
    tab.type = 'button';
    tab.id = 'rank-tab-' + i;
    panel.id = 'rank-panel-' + i;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    tab.onclick = () => select(i);
    tab.onkeydown = e => {
      const next = { ArrowRight: 1 - i, ArrowLeft: 1 - i, Home: 0, End: 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      tabs.children[next].focus();
      select(next);
    };
    tabs.append(tab);
  });
  select(Math.min(selected, 1));
}
