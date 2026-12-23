import { $t, $name } from '/lang/t.js';
import { icon, $, el, clear, api, GAME, STATUS, sidesOf, freeSeats } from '/site/site.js?v=15';
import { alone, load, openGames, surrender } from '/site/mygames.js?v=22';
import { roomTitle } from './parties.js?v=20';
import { crest, livery } from '/site/crest.js?v=2';
import { renderStories, SCENE, years } from './stories.js?v=50';
import { LIST } from '/maps/list.js';
import { aim, photo } from '/maps/photo.js?v=8';
import { WILD, kindred } from '/maps/index.js?v=10';
import { screens, frame } from './screen.js?v=13';
import { tabbed } from './tabs.js?v=6';
import { openNewRoom } from '/site/newroom.js?v=22';
import { renderRank } from '/rank/rank.js?v=19';
import { corner } from './corner.js?v=2';

const page = clear($('page'));
const resume = el('button', null, $t`Fortsetzen`); resume.type = 'button'; resume.disabled = true;      // the list of one's open games, also when it is a single one
const joins = el('button', null, $t`Online spielen`); joins.type = 'button';      // the others' games, and a table of one's own
const quick = el('button', null, $t`Schnelles Spiel`); quick.type = 'button';
const learn = el('a', 'btn', $t`Tutorial`); learn.title = $t`Die Regeln Schritt für Schritt spielen`; learn.href = GAME + '?map=tutorial'; learn.target = '_top';
const how = el('button', null, $t`Anleitung§Menü`); how.type = 'button'; how.className = 'first';
/** one's own castle in the picture: its flag bears the arms */
function castle() { const user = window.bollwerkAccount?.me().user; scene?.house?.(user ? { ...livery(user.id), letter: (Array.from(user.name)[0] || '').toUpperCase() } : null); }
const commands = el('nav', 'commands', null, [resume, quick, joins]);
for (const [b, sign] of [[resume,'resume'],[quick,'quick'],[joins,'online']]) b.dataset.sign = sign;      // the sign before the word (lobby.css): the words are written anew now and then
commands.setAttribute('aria-label', $t`Hauptmenü`);
const logo = el('img', 'logo'); logo.src = '/assets/kaiserfall-b.svg?v=2'; logo.alt = $t`Kaiserfall`; logo.width = 7611; logo.height = 1667; logo.fetchPriority = 'high';      // the name, drawn as if cut in stone: the K's leg and the F's arm run out into blades
const hero = el('section', 'hero', null, [
  el('h1', null, null, [logo]),
  commands
]);
const table = el('canvas', 'campaign');
table.setAttribute('aria-hidden', 'true');
hero.prepend(table);
// Reuse the actual navigation so account changes, shortcuts and admin gating
// still have a single source of truth. Embedded lobbies have no site menu.
const menu = $('site-menu');
// under the line, in small: how to learn it, then the account and the friends
const ladder = el('button', null, $t`Ranks`), trains = el('button', null, $t`CPU Coach`); ladder.type = trains.type = 'button';      // who plays best, and what the computer players think: pages of their own
const lessons = el('div', 'lessons', null, [how, ladder, trains]);      // the tutorial begins inside the first (regeln.html)
const signs = new Map([[learn, '<circle cx="12" cy="12" r="9"/><path d="M10 8.5V15.500L15.500 12Z"/>'], [how, '<path d="M12 6.500C10 5 7 4.500 4 5V18.500C7 18 10 18.500 12 20C14 18.500 17 18 20 18.500V5C17 4.500 14 5 12 6.500ZM12 6.500V20"/>'],
  [ladder, '<path d="M7 4h10v5a5 5 0 0 1-10 0ZM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 14v4M8 20h8"/>'], [trains, '<circle cx="12" cy="12" r="9"/><path d="M15.500 8.500 13.500 13.500 8.500 15.500 10.500 10.500Z"/>']]);
for (const [b, d] of signs) b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`);
if (menu) { menu.prepend(lessons); hero.append(menu); } else hero.append(lessons);
const choices = '.commands > *, .lessons > *, .sm-links a';
hero.addEventListener('keydown', e => {
  if (!e.target.matches(choices) || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
  const items = [...hero.querySelectorAll(choices)].filter(item => !item.hidden && !item.disabled);
  const step = ['ArrowUp','ArrowLeft'].includes(e.key) ? -1 : 1;
  e.preventDefault();
  items[(items.indexOf(e.target) + step + items.length) % items.length].focus();
});
// the System page (the admin's) and the project's own place stand at the foot of the page
const system = el('a','to-system'); system.href = '/system/'; system.title = $t`System`; system.setAttribute('aria-label',$t`System`); system.hidden = true;
system.textContent = $t`System`;
// the project's own place
const code = el('a','to-github'); code.href = 'https://github.com/chriopter/kaiserfall'; code.target = '_blank'; code.rel = 'noopener'; code.title = 'GitHub'; code.setAttribute('aria-label','GitHub');
code.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.200a9.800 9.800 0 0 0-3.100 19.100c.5.1.7-.2.7-.5v-1.700c-2.700.6-3.300-1.300-3.300-1.300-.4-1.100-1.100-1.400-1.100-1.400-.9-.6.1-.6.1-.6 1 .1 1.500 1 1.500 1 .9 1.500 2.300 1.100 2.900.8.1-.6.3-1.100.6-1.300-2.200-.2-4.500-1.100-4.500-4.800 0-1.100.4-1.900 1-2.600-.1-.3-.4-1.300.1-2.600 0 0 .8-.3 2.700 1a9.400 9.400 0 0 1 4.900 0c1.900-1.300 2.700-1 2.700-1 .5 1.300.2 2.300.1 2.600.6.7 1 1.500 1 2.600 0 3.700-2.300 4.600-4.500 4.800.4.300.7.9.7 1.800v2.700c0 .3.2.6.7.5A9.800 9.800 0 0 0 12 2.200Z"/></svg>GitHub';
const rights = () => { system.hidden = !window.bollwerkAccount?.me()?.user?.admin; };
window.addEventListener('bollwerk-account',() => { rights(); castle(); });
let scene, leaving = false;
const selection = new Map([[joins,2],[learn,2],[quick,1],[resume,4]]);
function piece(item) {
  return selection.get(item) ?? ({ '/live/': 1, '/rank/': 0, '/training/': 2, '/system/': 4 }[item.pathname] ?? 0);
}
function preview(e) {
  const item = e.target.closest(choices);
  if (!leaving && item && !(e.relatedTarget instanceof Node && item.contains(e.relatedTarget))) scene?.focus(piece(item));
}
hero.addEventListener('pointerover',preview);
hero.addEventListener('focusin',preview);
hero.addEventListener('pointerout',e => {
  if (!leaving && e.target.closest(choices) && !e.relatedTarget?.closest?.(choices)) scene?.focus(null);
});
hero.addEventListener('click',e => {
  if (e.defaultPrevented || e.button) return;
  const item = e.target.closest(choices);
  if (!item) return;
  if ((e.ctrlKey || e.metaKey || e.altKey || e.shiftKey)) return;
  if (leaving) { e.preventDefault(); return; }
  scene?.focus(piece(item),true);
  if (!item.href || item.hash) return;
  if (!scene || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  e.preventDefault();
  leaving = true;
  const destination = item.href;
  hero.classList.add('entering');
  setTimeout(() => location.assign(destination), 240);
});
window.addEventListener('pageshow', () => { leaving = false; hero.classList.remove('entering'); });
// a friend sits at a table and has room there: it stands above the menu (site/friends.js knows them)
const company = el('div','company'); company.setAttribute('role','region'); company.setAttribute('aria-label',$t`Tische deiner Freunde`); company.hidden = true; commands.before(company);
let waiting = '';
function friendsTables() {
  const F = window.bollwerkFriends, list = (F?.tables() || []).slice(0,2), now = JSON.stringify(list); if (now === waiting) return; waiting = now;
  company.hidden = !list.length;
  company.replaceChildren(...list.map(t => {
    const b = el('button','friend-table'), img = el('img'), names = t.friends.map(f => f.name).join(', '), about = el('small',null,t.title + ' · ' + $t`${t.seats} von ${t.max}`); b.type = 'button'; img.alt = ''; about.setAttribute('role','status');
    b.append(img,crest(t.friends[0].id,t.friends[0].name),el('span',null,null,[el('b',null,$t`Am Tisch: ${names}`),about]),el('i',null,$t`Beitreten`));
    b.onclick = () => { b.disabled = true; F.join(t).catch(e => { b.disabled = false; about.textContent = e.status ? $t(e.message) : $t`Gerade keine Verbindung.`; F.refresh(); }); };
    return b;
  }));
  list.forEach((t,i) => aim(company.children[i].firstChild,kindred(t.map)));
}
window.addEventListener('bollwerk-friends',friendsTables); friendsTables();
hero.id = 'menu';
function section(id) {
  const box = el('section', 'catalog');
  box.id = id;
  return box;
}
const games = section('games');       // games: the menu's next page (screen.js)
const house = section('house');                 // everything that is one's own, and what the game keeps count of: tabs.js
// whose site this is: only where the server has been told (server.py IMPRINT); /imprint leads there
const imprint = el('a','to-imprint',$t`Impressum`); imprint.href = '/imprint'; imprint.target = '_blank'; imprint.rel = 'noopener'; imprint.hidden = true;
fetch('/api/pulse').then(r => r.json()).then(d => { imprint.hidden = !d.imprint; }).catch(() => {});
const foot = el('footer','page-foot',null,[code,imprint,system]);
page.append(hero,games,house,foot);
rights();
const q = new URLSearchParams(location.search);
const pane = (id,title,opener) => ({ id, title, label: title, opener, panel: el('div','catalog boards'), tools: el('div') });
// playing together: one list: first the row for a game of one's own, then the others' games
const join = pane('online',$t`Online spielen`,joins), mine = pane('continue',$t`Fortsetzen`,resume), rank = pane('rank',$t`Ranks`,ladder), coach = pane('training',$t`CPU Coach`,trains); rank.panel.id = 'rank'; coach.panel.id = 'training';
/** a game at once, against the computer: the dice choose the war, or one does; one press and it begins */
const cpu = { ...pane('cpu',$t`Schnelles Spiel`,quick), show() {} }; cpu.panel.classList.add('wars-now');
{
  const all = LIST.filter(m => SCENE[m.id] && m.id !== WILD), go = id => GAME + '?map=' + id;
  const pips = [[7,7],[17,7],[12,12],[7,17],[17,17]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="1.7"/>`).join('');
  const dice = el('a','war-now dice'); dice.href = go(all[0].id); dice.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="4.500"/>${pips}</svg>`;
  dice.append(el('span',null,null,[el('b',null,$t`Zufall`),el('small',null,$t`Der Würfel wählt`)]));
  // a world drawn by chance is the server's to draw: there the game begins at a table of its own
  const world = el('button','war-now world',null,[el('span',null,null,[el('b',null,$t`Zufallswelt`),el('small',null,$t`Jedes Mal eine neue Karte`)])]); world.type = 'button'; world.onclick = () => openNewRoom({ map: WILD, public: false, go: true });
  world.prepend(el('i','planet')); world.querySelector('.planet').style.backgroundImage = `url(${photo(WILD,true)})`;
  dice.onclick = () => { dice.href = go(all[Math.floor(Math.random() * all.length)].id); };
  // the same table as for a game with people, only closed to strangers
  const custom = el('button','war-now own',null,[el('span',null,null,[el('b',null,$t`Eigene Partie`),el('small',null,$t`Karte, Regeln und Gegner selbst wählen`)])]); custom.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h9m6 0h3M3 17h3m6 0h9"/><circle cx="15" cy="7" r="2.600"/><circle cx="9" cy="17" r="2.600"/></svg>'); custom.type = 'button'; custom.onclick = () => openNewRoom({ public: false, kind: 'live' });
  // fields alike: in the first the dice and a game of one's own, in the second the world drawn by chance, a planet; then the maps as they look in the game; pointed at, the war's painting
  cpu.panel.append(el('div','war-ways',null,[dice,custom]),world,...all.map(m => {
    const scene = SCENE[m.id], a = el('a','war-now'), board = el('img'), war = el('img','war'); a.href = go(m.id); aim(board,m.id,{ bottom: .27 });
    for (const img of [board,war]) { img.alt = ''; img.decoding = 'async'; img.loading = 'lazy'; }
    war.style.objectPosition = scene.focus; a.onpointerenter = a.onfocus = () => { war.src ||= `/story/${m.id}/img/${scene.picture}.webp`; };
    a.append(board,war,el('span',null,null,[el('b',null,scene.title || $t(m.title)),el('small',null,scene.years || years($t(m.dates)))])); return a;
  }));
}
const servers = el('section','servers');
join.panel.append(servers);
join.show = serverList(servers);
/** a poster tells its war: the film plays over this page, under it the button that opens the table */
async function tellOf(id) {
  const play = () => openNewRoom({ map: id, film: true });
  try { const { openFilm, hasFilm } = await import('/story/film.js'); if (!hasFilm(id)) return play(); openFilm(id,{ offer: [$t`Dieses Szenario spielen`,play] }); } catch { play(); }
}
const wars = { ...pane('stories',$t`Szenarien`), show() {} }; wars.panel.classList.add('wars');
const mark = renderStories(wars.panel,id => tellOf(id),id => openNewRoom({ map: id }),wars.tools);
// the wars one has not played yet wear a ribbon (the games this browser and the account know); who has played none at all sees none
const unplayed = () => load().then(list => mark(new Set(list.filter(m => m.room.started).map(m => kindred(m.room.map))))).catch(() => {});
unplayed(); window.addEventListener('bollwerk-account',unplayed);
const refreshMine = myGames();
rank.show = on => { if (on) return renderRank(rank.panel, new URLSearchParams(location.search).get('map') || '', 0, rank.tools); };
/** the rules lie over the page as a window, as they do in the game */
how.onclick = () => rulesBox();
/** the tutorial plays in a window over the page. It ends by closing the window (tutorial.js, leave()); what it leads on to takes the whole page */
learn.onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey || innerWidth < 900 || innerHeight < 560) return; e.preventDefault(); lesson(); };      // a phone gives it the whole screen
function lesson() {
  const box = el('dialog','account-box lesson-box'), shut = el('button','shut','×'), play = el('iframe'), root = document.documentElement.classList;
  shut.type = 'button'; shut.setAttribute('aria-label',$t`Schließen`); shut.onclick = () => box.close();
  play.title = $t`Tutorial`; play.src = learn.href; play.allow = 'autoplay; fullscreen';
  box.setAttribute('aria-label',$t`Tutorial`); box.append(el('header',null,null,[el('h2',null,$t`Tutorial`),shut]),play);
  const rest = on => { root.toggle('tutored',on); document.dispatchEvent(new Event('visibilitychange')); };
  box.oncancel = e => e.preventDefault(); box.onclose = () => { box.remove(); rest(false); how.focus({ preventScroll: true }); };
  document.body.append(box); box.showModal(); rest(true); play.focus();
}
// the rules page asks for the tutorial: its window gives way
window.bollwerkLesson = () => { document.querySelector('.rules-box')?.close(); if (innerWidth < 900 || innerHeight < 560) location.assign(learn.href); else lesson(); };
function rulesBox() {
  const box = el('dialog','account-box rules-box'), shut = el('button','shut','×'), inner = frame('/rules?v=20',$t`Anleitung`);
  shut.type = 'button'; shut.setAttribute('aria-label',$t`Schließen`); shut.onclick = () => box.close();
  box.setAttribute('aria-label',$t`Anleitung`); box.append(el('header',null,null,[el('h2',null,$t`Anleitung`),shut]),el('div','rules-in',null,[inner.panel]));
  const escape = e => { if (e.key === 'Escape') { e.stopPropagation(); box.close(); } }; document.addEventListener('keydown',escape,true);      // also from inside the page shown (screen.js frame())
  box.onclick = e => { if (e.target === box) box.close(); }; box.onclose = () => { document.removeEventListener('keydown',escape,true); box.remove(); if (location.hash === '#rules') history.replaceState(null,'',location.pathname + location.search); how.focus({ preventScroll: true }); };
  document.body.append(box); box.showModal(); inner.show(true);
}
// the trainer and its replay only for who opens them
let trainer = null;
coach.show = on => { if (on) trainer ||= import('/training/training.js?v=27').catch(() => { trainer = null; const a = el('a', null, $t`CPU Coach öffnen`); a.href = '/training/'; coach.panel.replaceChildren(a); }); };
const next = screens(games,[cpu,join,{ ...rank, show: on => rank.show(on) },{ ...coach, show: on => coach.show(on) },{ id: mine.id, title: mine.title, opener: resume, panel: mine.panel, show: on => mine.show(on) }]), tabs = tabbed(house,$t`Szenarien`,[wars]);
// friends, sound, language, one's own name; whether to be told when it is one's turn stands under the profile
const { profile } = corner(hero,{ profile: [mine.tools] });

// Addresses: #rules and #profile are windows; #cpu, #online, #rank, #training and #continue are views of the menu, #friends the list in the corner, #stories the wars below; the recordings have their own page. The German ones of before lead there (OLD).
function addressed(hash) { return [wars].find(v => '#' + v.id === hash); }
const OLD = { '#regeln': '#rules', '#live': '#online', '#mine': '#profile', '#profil': '#profile', '#weiter': '#continue', '#freunde': '#friends' };
function visit(hash) {
  if (OLD[hash]) { hash = OLD[hash]; history.replaceState(null,'',hash); }
  if (hash === '#history') { location.replace('/replay/'); return true; }
  const v = addressed(hash);
  if (v) { const ok = tabs.select(v.id); house.scrollIntoView(); return ok; }
  if (hash === '#friends') { scrollTo(0,0); window.bollwerkFriends?.open(); return true; }
  if (hash === '#rules') { if (!document.querySelector('.rules-box')) rulesBox(); return true; }
  if (hash === '#profile') { profile(); return true; }
  return [cpu,join,rank,coach].some(x => '#' + x.id === hash && next.open(x.id)) || (hash === '#continue' && next.open('continue'));
}
window.addEventListener('hashchange',() => visit(location.hash));
document.addEventListener('click',e => {                 // a second click on the same address changes no hash
  const a = e.target.closest?.('a[href^="#"]');
  if (a && a.hash === location.hash && visit(a.hash)) e.preventDefault();
});
const anchor = location.hash;
tabs.select('stories');
Promise.all([refreshMine(),window.bollwerkAccount?.ready]).then(() => {
  castle();
  if (location.hash === anchor) visit(anchor);
});
if (new URLSearchParams(location.search).get('new')) openNewRoom();
if (window.top === window && !navigator.connection?.saveData) {
  import('/lobby/table.js?v=14').then(async m => { scene = await m.mount(table); if (!scene) throw 0; castle(); }).catch(() => table.remove());
}

// --- the open tables
/** who waits for company right now: public, not full; live its creator must be there, by field post he may come back later */
async function waitingTables(kind) {
  const { rooms } = await api(`/api/rooms?state=waiting&kind=${kind}&limit=50`);
  return rooms.filter(r => r.config?.lobby && r.config.public && freeSeats(r) > 0 && (kind === 'turn' || r.seats[0]?.present));
}
async function countTables() { try { const n = (await Promise.all(['live','turn'].map(waitingTables))).flat().length; joins.replaceChildren($t`Online spielen`, ...(n ? [el('small', null, $t`${n} offen`)] : [])); } catch { /* the next time */ } }
countTables(); setInterval(() => { if (!document.hidden) countTables(); }, 4000);
/** what people play right now, to look on: live somebody is there, by field post two people write to each other; never the computers' training, a private table or a game alone against the computer */
async function runningGames(kind) {
  const { rooms } = await api(`/api/rooms?state=${kind === 'turn' ? 'played' : 'running'}&kind=${kind}&limit=50`);
  return rooms.filter(r => r.state !== 'finished' && (r.config?.public || r.config?.public === undefined && r.seats.filter(x => x.kind === 'human').length > 1) && r.seats.filter(s => s.kind === 'human' && (kind === 'turn' || s.present)).length > (kind === 'turn' ? 1 : 0));
}
const PARTS = [['live',$t`Live`,$t`Zug um Zug in einer Sitzung: Alle bleiben online`],['turn',$t`Feldpost`,$t`Zug um Zug, wann jeder Zeit hat: Eine Partie kann Wochen dauern`]];
const partHead = ([, title, line]) => el('h3','server-part',null,[title,el('small',null,line)]);
/** a figure for every seat: the people bright, the free seats and the computer's pale */
function crowd(n, all, open) { const c = el('span','crowd',null,Array.from({ length: all },(_,i) => el('span',i < n ? 'in' : null,null,[icon('person')]))); c.title = open ? $t`${n} von ${all} Plätzen besetzt` : $t`${n} {0|Mensch|Menschen} am Tisch`; c.setAttribute('role','img'); c.setAttribute('aria-label',c.title); return c; }
/** a game as its map: above how it stands and who sits there, below the war, the game's name and `words`, and what a press does */
function gameTile(r, { look, how, words, act }) {
  const map = kindred(r.map), scene = SCENE[map] || SCENE.welt, n = r.seats.filter(s => s.kind === 'human').length, open = !!r.config?.lobby, a = el('a','war-now open-game ' + look), img = el('img');
  a.href = '/' + r.id; img.alt = ''; aim(img,map,{ top: .14, bottom: .32 });
  a.append(img,el('span','how',null,[el('i'),how,el('em',null,sidesOf(r) || ''),crowd(n,open ? n + freeSeats(r) : r.seats.filter(s => s.kind !== 'neutral').length,open)]),
    el('span','what',null,[el('b',null,scene.title || $t(LIST.find(m => m.id === map)?.title || '')),el('small',null,[roomTitle(r.id),...words].join(' · '))]),el('span','do',act));
  return a;
}
/** -> show(on): the others' games as their maps, in two parts: live, and field post (moves over days, as in chess by letter); in each the games
 *  with a free seat first, at the end a field to open one's own. Kept fresh while it is open */
function serverList(host) {
  let key = null, again = 0;
  const game = (r, open) => gameTile(r,{ look: open ? 'open' : 'on', how: open ? $t`Wartet` : $t`Läuft`, words: r.seats.filter(s => s.kind === 'human').map(s => $name(s.name)), act: open ? $t`Beitreten` : $t`Zuschauen` });
  const own = kind => { const b = el('button','war-now open-own',null,[el('i',null,'+'),el('b',null,$t`Partie erstellen`)]); b.type = 'button'; b.onclick = () => openNewRoom({ public: true, kind }); return b; };
  const fill = async () => {
    let parts; try { parts = await Promise.all(PARTS.map(([k]) => Promise.all([waitingTables(k),runningGames(k)]))); } catch { return; }
    const now = JSON.stringify(parts.map(p => p.map(l => l.map(r => [r.id,r.map,r.seats.map(s => s.name)])))); if (now === key) return; key = now;
    host.replaceChildren(...PARTS.flatMap((part,i) => [partHead(part),
      el('div','open-games',null,[...parts[i][0].map(r => game(r,true)),...parts[i][1].map(r => game(r,false)),own(part[0])])]));
  };
  return on => { clearInterval(again); if (on) { fill(); again = setInterval(fill,3000); } };
}

// --- my games
function letter(n) { const l = el('span','letter',n > 1 ? String(n) : null); l.title = $t`Feldpost: Du bist am Zug`; l.setAttribute('role','img'); l.setAttribute('aria-label',l.title); l.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12.500H3z"/><path d="M3.500 6.500l8.500 7 8.500-7"/></svg>'); return l; }
/** -> refresh(). The games one can go on with, laid out as the others' are: live, and field post; one's own turn first.
 *  Below them, small and without any hurry, those against the computer alone. Asked for at the
 *  start (is there anything?), while the page is open, and when the site's own watch for "your turn" (menu.js: the number in the page's title) reports a change. */
function myGames() {
  const host = el('section','servers'), notify = $('turn-notify');
  let request = 0, key = null, again = 0, whole = false;      // whole: all games against the computer, not only the last three
  if (notify) mine.tools.append(notify);
  mine.panel.append(host);
  const game = ({ id, seat, my_turn, room: r }) => {
    const calm = alone(r); if (calm) my_turn = false;
    const turn = r.turn && r.seats[r.turn.seat], people = r.seats.filter(s => s.kind === 'human' && s.seat !== seat).map(s => $name(s.name));
    const how = my_turn ? $t`Dein Zug` : calm ? $t`Zug ${r.turns ?? 0}` : turn && r.state === 'running' ? $t`Am Zug: ${$name(turn.name)}` : STATUS[r.state];
    const tile = gameTile(r,{ look: 'open' + (my_turn ? ' due' : '') + (my_turn && r.kind === 'turn' ? ' mail' : ''), how, words: [!calm && r.started && $t`Zug ${r.turns ?? 0}`,...people].filter(Boolean), act: $t`Fortsetzen` });
    return el('div','own-game',null,[tile,surrender(id,refresh,r.config?.lobby ? (seat === 0 ? $t`Auflösen` : $t`Verlassen`) : undefined,true)]);
  };
  async function refresh() {
    const current = ++request;
    let list;
    try { list = await openGames(); } catch { return; }            // what is shown stays
    if (current !== request) return;
    const due = list.filter(m => m.my_turn && !alone(m.room)).length, letters = list.filter(m => m.my_turn && m.room.kind === 'turn').length;
    resume.disabled = !list.length;      // nothing open: it stands there, pale
    resume.replaceChildren($t`Fortsetzen`,...(list.length ? [el('small',null,due ? $t`${due} × du am Zug` : $t`${list.length} offen`)] : []),...(letters ? [letter(letters)] : []));      // by field post it is one's turn: a red letter lies there
    const now = whole + JSON.stringify(list.map(({ id, my_turn, room: r }) => [id,my_turn,r.state,r.turns,r.turn?.seat,r.seats.map(s => s.name)]));
    if (now === key || key && host.querySelector('.give-up.sure')) return; key = now;      // the question "give up?" is not taken from under the finger
    const parts = PARTS.map(part => [part,list.filter(m => !alone(m.room) && (m.room.kind === 'turn') === (part[0] === 'turn'))]).filter(([, l]) => l.length);
    const quiet = list.filter(m => alone(m.room)).sort((a,b) => b.room.updated - a.room.updated), few = whole ? quiet : quiet.slice(0,3), more = el('button','war-now open-own',null,[el('b',null,$t`Alle ${quiet.length} zeigen`)]); more.type = 'button'; more.onclick = () => { whole = true; host.querySelector('.give-up.sure')?.blur(); key = null; refresh(); };
    const below = quiet.length ? [partHead(['cpu',$t`Gegen Computer`,$t`Hier wartet niemand auf dich`]),el('div','open-games small',null,[...few.map(game),few.length < quiet.length ? more : ''])] : [];
    host.replaceChildren(...(list.length ? parts.flatMap(([part,l]) => [partHead(part),el('div','open-games',null,l.map(game))]).concat(below) : [el('p',null,$t`Noch keine.`)]));
  }
  mine.show = on => { clearInterval(again); if (on) { again = setInterval(() => { if (!document.hidden) refresh(); },10000); return refresh(); } };
  window.addEventListener('bollwerk-account',refresh);
  const title = document.querySelector('title');
  if (title) new MutationObserver(refresh).observe(title,{ childList: true });
  return refresh;
}
