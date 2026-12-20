// squad.js -- Gegner: the six computer players, each with a face, a sentence and a record
//
//   GET /api/rank ─▶ kinds[] 'net:<net>': finished games against people · bots[] 'net@<net>': the rating among computers
//   /rank/#zero (or /rank/?tab=squad#zero) leads straight to a profile
import { $t, num } from '/lang/t.js';
import { $, el, clear, api, href } from '/site/site.js?v=15';
import { BOTS, bot, face, level } from '/site/bots.js?v=6';

const page = $('page'), big = n => num(Math.round(n));
/** a sentence with its number set apart, wherever the language puts it (the number's place: a line break) */
const marked = (text, value) => { const [a, b] = text.split('\n'); return [a, el('b', null, value), b]; };
function profile(b, rank) {
  const people = rank && rank.kinds.find(k => k.who === 'net:' + b.net), arena = rank && rank.bots.find(r => r.label === 'net@' + b.net), games = people ? people.games : 0;
  const brain = el('a', 'foe-brain', $t`So denkt ${b.name}`); brain.href = href('/training/?bot=' + b.id);
  const fact = (name, value, more) => el('div', null, null, [el('dt', null, name), el('dd', null, null, value ? marked(more, value) : [more])]);
  const n = el('article', 'foe', null, [face(b), el('div', 'foe-who', null, [el('h2', null, b.name), el('p', 'foe-title', null, [b.title, level(b)]), el('p', 'foe-about', b.about), brain]),
    rank ? el('dl', null, null, [fact($t`Gegen Menschen`, games ? big(people.wins) : '', games ? $t($t`{0} von {1} gewonnen`, '\n', big(games)) : $t`noch keine Partie`), fact($t`Unter Computern`, arena ? big(arena.elo) : '', arena ? $t($t`{0} Punkte`, '\n') : $t`noch keine Wertung`)]) : null]);
  n.id = b.id;
  return n;
}
/** the profile the address names: in the middle of the screen and lit */
function visit() {
  const b = bot(location.hash.slice(1)), n = b && $(b.id);
  for (const x of page.querySelectorAll('.foe')) x.classList.toggle('here', x === n);
  if (n) n.scrollIntoView({ block: 'center' });
}
const rank = await api('/api/rank').catch(() => null);
clear(page).append(el('div', 'head', null, [el('div', null, null, [el('h1', null, $t`Gegner`)])]), el('div', 'foes', null, BOTS.map(b => profile(b, rank))));
addEventListener('hashchange', visit);
visit();
