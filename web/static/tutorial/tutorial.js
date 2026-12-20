// The tutorial: a real game on a little map (map.js), led step by step. view.js loads this module for ?map=tutorial
// only; the board, the figures, the dice and the rules are the game's own, nothing here knows a rule.
//
//   view.js ── newGame(GAME) ─▶ the opening is played by the core from a fixed seed: four lands against three, two
//        │                      cards in hand. From there every order below gives the same dice in every browser.
//        ├─ allows(tid) ─▶ may this land be clicked now? Everything else does nothing but nudge the box
//        └─ begin() ─▶ the box, the mark on the land or button that is meant; ten times a second: step done? the next
//
//   No room, no log: the game lives in this page alone (GAME.room); only how far it came is told (tell). tests/tutorial_check.mjs plays STEPS to
//   the end; should a core ever roll differently, the last step (free) lets the player finish on his own.
import { $t } from '../lang/t.js';
import { dieSVG } from '../gfx/hud.js?v=22';

export const GAME = { seed: 618251, mode: 'scenario', start: 'late', late: { alive: 2, armies: 999, stack: 0, minTurns: 4, turns: 4, seat: 'strong' },
  opponents: ['builtin'], growth: 0, cards: 1, relief: 1, spoils: 1, name: 'Du', room: false, fresh: true };

// === the steps ===
// at: the land that is meant · from: the own land to choose first · press: the HUD part that is meant (a selector) ·
// all: first the last figure in #ranks, then `at` · dice: show the first roll · show: a pause with "Weiter" (bonus)
const FIRST = GAME.late.turns + 1;                // the number of the player's first turn; the computer's is the next
const chosen = t => board().selected === t;            // the sentence under a step follows what is chosen already
const mine = (s, t) => s.terr[t].owner === s.me;
/** a step's sentence where there is a keyboard, else the one for a finger */
const keyed = (key, touch) => (typeof matchMedia === 'undefined' || !matchMedia('(pointer: coarse)').matches ? key : touch);
export const STEPS = [
  { id: 'place', icon: 'place', at: 1, press: '#turn-phase', text: n => $t`Setz drei Truppen auf ${n(1)}`, also: n => $t`Oben links stehen Zug und Phase: Klick dreimal auf ${n(1)}`, done: s => s.phase === 'attack' },
  { id: 'attack', icon: 'soldier', from: 1, at: 2, text: n => $t`Greif ${n(2)} an`, also: n => chosen(1) ? $t`Von ${n(1)} aus: Klick auf das benachbarte ${n(2)}` : $t`Klick zuerst auf dein Land ${n(1)}`, done: (s, seen) => !!seen.roll },
  { id: 'attack', icon: 'chance', from: 1, at: 2, dice: true, text: () => $t`Höher gewinnt, Gleichstand hält`, also: n => chosen(1) ? keyed($t`Jeder Klick ist ein Wurf. Mit gehaltener Umschalttaste greifst du an, bis ${n(2)} fällt`, $t`Die Würfel zählen paarweise: Greif ${n(2)} an, bis es fällt`) : $t`Klick zuerst auf dein Land ${n(1)}`, done: s => mine(s, 2) },
  { id: 'follow', icon: 'movein', at: 2, press: keyed(undefined, '#ranks'), text: () => $t`Truppen nachrücken`, also: n => keyed($t`Klick auf ${n(2)}, bis alle da sind. Mit gehaltener Umschalttaste alle auf einmal`, $t`Unten wählst du, wie viele: Klick auf „Alle“`), done: s => s.terr[1].armies === 1 },
  { id: 'next', icon: 'endphase', press: '#next', text: () => $t`Beende den Angriff`, also: () => $t`Der Knopf unten rechts beendet die Phase`, done: s => s.phase === 'fortify' },
  { id: 'march', icon: 'fortify', from: 0, at: 2, text: () => $t`Hol die Reserve an die Front`, also: n => chosen(0) ? $t`Zieh alle Truppen weiter nach ${n(2)}` : $t`Klick zuerst auf dein Land ${n(0)}`, done: s => s.terr[0].armies === 1 },
  { id: 'next', icon: 'turn', press: '#next', text: () => $t`Beende den Zug`, also: () => $t`Für deine Eroberung gibt es am Zugende eine Karte`, done: s => s.turnNo > FIRST },
  { id: 'wait', icon: 'cpu', text: () => $t`Der Gegner ist am Zug`, also: () => $t`Klicken beschleunigt: Es überspringt die Animation`, done: s => s.turnNo > FIRST + 1 },
  { id: 'bonus', icon: 'bonus', show: 'bonus', text: () => $t`Ganzer Kontinent: mehr Truppen`, also: () => $t`Wer alle Länder eines Kontinents hält, bekommt jede Runde Verstärkung` },
  { id: 'trade', icon: 'card', press: '#cards .trade', text: () => $t`Drei passende Karten: tausch sie`, also: () => $t`Unten rechts liegen deine Karten: Ein Satz bringt Truppen`, done: s => s.trades > 0 },
  { id: 'place', icon: 'troops', at: 2, all: true, text: n => $t`Setz alle auf ${n(2)}`, also: n => seen.all ? $t`Ein Klick auf ${n(2)} setzt alle zugleich` : $t`Wähle unten die letzte Figur, dann klick auf ${n(2)}`, done: s => s.phase === 'attack' },
  { id: 'attack', icon: 'soldier', from: 2, at: 3, press: '#mini', text: n => $t`Vorstoß nach ${n(3)}`, also: n => chosen(2) ? $t`Die Minikarte unten links zeigt alle Länder und bewegt die Ansicht` : $t`Klick zuerst auf dein Land ${n(2)}`, done: s => mine(s, 3) },
  { id: 'follow', icon: 'movein', at: 3, press: keyed(undefined, '#ranks'), text: n => $t`Rück nach ${n(3)} nach`, also: n => keyed($t`Klick auf ${n(3)}, bis alle da sind. Mit gehaltener Umschalttaste alle auf einmal`, $t`Unten wählst du, wie viele: Klick auf „Alle“`), done: s => s.terr[2].armies === 1 },
  { id: 'attack', icon: 'rank', from: 3, at: 4, text: n => $t`Nimm ${n(4)}, sein letztes Land`, also: n => chosen(3) ? keyed($t`Halte Strg und Umschalt: Angriff bis zum Sieg, und alle ziehen weiter`, $t`Ohne Land ist der Gegner besiegt: Greif ${n(4)} an`) : $t`Klick zuerst auf dein Land ${n(3)}`, done: s => s.winner !== null },
];
const FREE = { id: 'free', icon: 'rank', text: () => $t`Erobere den Rest`, also: () => $t`Klick auf dein Land, dann auf ein feindliches daneben`, done: s => s.winner !== null || !s.players[s.me].alive };

/** can the step still be done as it is written? */
const possible = (s, p) => p === FREE || s.winner !== null || !(p.id === 'attack' && !mine(s, p.at) && (!mine(s, p.from) || s.terr[p.from].armies < 2)) && !(p.id === 'trade' && !s.mayTrade && !s.trades);

// === where we are ===
let i = 0, free = false, over = false, read = false, pressed = 0;
const seen = { roll: null, all: false };
const board = () => window.bollwerk, game = () => board().state;
const step = () => free ? FREE : STEPS[i];
const want = p => p.all && !seen.all ? '#ranks' : p.press;
/** on to the first step that is not done yet; no step is left: the end */
function advance() {
  const s = game();
  while (!over) {
    const p = step();
    if (p.show ? read : p.done(s, seen)) { read = false; seen.all = false; if (free || ++i >= STEPS.length) over = true; }
    else if (!possible(s, p)) free = true;
    else break;
  }
}
/** the land that is meant now: first the one to choose, then the one to go to */
const meant = p => p.from !== undefined && board().selected !== p.from ? p.from : p.at;
export function allows(tid) {
  advance();
  if (over) return false;
  if (free || (tid !== null && tid === meant(step()))) return true;
  nudge();
  return false;
}

// === the box, the mark ===
let box, mark, shown = null, lit = null, ended = false;
const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; if (tag === 'button') n.type = 'button'; return n; };
function nudge() { box?.classList.remove('nudge'); void box?.offsetWidth; box?.classList.add('nudge'); }

/** the first roll, pair by pair: the winner of each pair bright, under it who loses a figure */
function dice({ a, d }) {
  const row = make('div', 'tutor-dice');
  for (let k = 0; k < Math.min(a.length, d.length); k++) {
    const won = a[k] > d[k], pair = make('span', won ? 'won' : 'held');
    pair.innerHTML = dieSVG(a[k], 'att') + `<b>${won ? '>' : a[k] === d[k] ? '=' : '<'}</b>` + dieSVG(d[k], 'def');
    row.append(pair);
  }
  return row;
}
const nameOf = t => game().terr[t].name;
/** the System page lists the tutorials people began: how far this one came. It is told, nothing waits for it */
const ID = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
function tell(state) {
  let name = ''; try { name = localStorage.getItem('bollwerk.name') || ''; } catch { /* then the server draws a number */ }
  fetch('/api/account/lesson', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: JSON.stringify({ id: ID, name, step: Math.min(i + 1, STEPS.length), steps: STEPS.length, state }) }).catch(() => {});
}
function draw() {
  const p = step(), hint = box.querySelector('.tutor-also');
  if (shown === p) { const now = p.also?.(nameOf); if (hint && hint.textContent !== now) hint.textContent = now; return; }
  shown = p; document.body.dataset.tutor = p.id; tell('running');
  const line = make('p'), icon = make('img'), count = make('span', 'tutor-step', free ? '' : `${i + 1} / ${STEPS.length}`), skip = make('button', 'tutor-skip', $t`Überspringen`), foot = make('footer');
  icon.src = `./assets/icons/${p.icon}.svg`; icon.alt = '';
  line.append(icon, make('b', '', p.text(nameOf)));
  skip.onclick = () => finish(false);
  foot.append(count, skip);
  box.replaceChildren(line);
  if (p.also) box.append(make('small', 'tutor-also', p.also(nameOf)));
  if (p.dice && seen.roll) box.append(dice(seen.roll));
  if (p.show) {
    const go = make('button', 'primary', $t`Weiter`);
    go.onclick = () => { read = true; tick(); };
    foot.append(go);
  }
  box.append(foot);
  box.querySelector('.primary')?.focus({ preventScroll: true, focusVisible: false });
  box.classList.remove('nudge');
}
/** every frame: the mark stays on its land, however the map is moved */
function follow() {
  if (ended) return;
  requestAnimationFrame(follow);
  const p = step(), b = board(), quiet = over || b.battlePending || free, sel = !quiet && want(p);
  const tid = quiet ? undefined : p.show === 'bonus' ? 0 : meant(p), button = sel ? document.querySelector(sel) : null;
  if (lit !== button) { lit?.classList.remove('tutor-lit'); button?.classList.add('tutor-lit'); lit = button; }
  mark.hidden = tid === undefined || (p.all && !seen.all) || (p.id === 'follow' && !!p.press);
  if (mark.hidden) return;
  const on = p.show === 'bonus' ? [0, 1, 2].map(t => b.project(t)) : [b.project(tid)], mid = k => on.reduce((n, q) => n + q[k], 0) / on.length;      // the bonus stands in the middle of its continent
  mark.className = p.show || ''; mark.textContent = p.show === 'bonus' ? '+' + b.G.CONTINENTS[0].bonus : '';
  mark.style.transform = `translate(${mid('x')}px,${mid('y')}px)`;
}
function tick() {
  if (ended) return;
  if (board().battlePending) {                       // the fight is still on the screen: its result is not told before
    if (!over && !free && STEPS[i + 1]?.id === 'wait' && STEPS[i].done(game(), seen)) { i++; draw(); }
    return;
  }
  advance();
  if (over) { ended = true; setTimeout(() => finish(true), 900); } else draw();
}
/** back to the title page: out of its window (lobby.js, lesson()), or there */
function leave() { const box = window.frameElement?.closest('dialog'); if (box) box.close(); else location.href = '/'; }
function finish(done) {
  tell(done ? 'done' : 'skipped');
  ended = over = true;
  box.remove(); mark.remove(); lit?.classList.remove('tutor-lit');
  const end = make('div'), card = make('div', 'stone'), row = make('p'), play = make('a', 'primary', $t`Spielen`), home = make('a', '', $t`Hauptmenü`);
  end.id = 'tutor-end'; end.setAttribute('role', 'dialog'); end.setAttribute('aria-label', $t`Tutorial`);
  play.href = './play'; play.target = '_top'; home.href = '/'; home.onclick = e => { e.preventDefault(); leave(); };
  row.append(play, home);
  // how one plays with others: at one table, or by field post
  const ways = make('dl');
  for (const [art, name, text] of [['<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', $t`Live`, $t`Alle sitzen gleichzeitig am Tisch.`], ['<rect x="3.500" y="6" width="17" height="12.500" rx="1.500"/><path d="M4 7l8 6.500L20 7"/>', $t`Feldpost`, $t`Jeder zieht, wann er Zeit hat. Ein roter Brief sagt dir, wann du dran bist.`]]) {
    const way = make('div'), dt = make('dt', '', name); dt.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${art}</svg>`); way.append(dt, make('dd', '', text)); ways.append(way);
  }
  card.append(make('h2', '', done ? $t`Geschafft` : $t`Bereit?`), make('small', '', $t`Mit anderen spielst du auf zwei Arten:`), ways, row);
  end.append(card); document.body.append(end);
  play.focus({ preventScroll: true });
}

/** the page stands: from here on the player is led */
export function begin() {
  const css = make('link'); css.rel = 'stylesheet'; css.href = new URL('./tutorial.css?v=5', import.meta.url).href;
  css.onload = () => dispatchEvent(new Event('resize'));            // refit the minimap once the unused HUD panes are hidden
  document.head.append(css);
  document.body.classList.add('tutor');
  box = make('aside'); box.id = 'tutor'; box.setAttribute('role', 'status');
  mark = make('div'); mark.id = 'tutor-mark'; mark.setAttribute('aria-hidden', 'true');
  document.body.append(mark, box);
  board().G.onAction(d => { if (d.t === 'attack' && d.p === game().me && !seen.roll) seen.roll = d; });
  // the buttons: only the one that is meant; the cross leads to the menu (there is no room to come back to)
  addEventListener('click', e => {
    const hit = q => e.target.closest?.(q), stop = () => { e.stopImmediatePropagation(); e.preventDefault(); };
    if (hit('#minimise')) { stop(); leave(); }
    else if (hit('#next') && !free) {                  // the second of two quick clicks would already be the next order
      advance();
      if (Date.now() - pressed < 600) stop(); else if (!over && want(step()) !== '#next') { stop(); nudge(); } else pressed = Date.now();
    }
    else if (hit('#ranks i')) { seen.all = !hit('#ranks i').nextElementSibling; draw(); }
  }, true);
  // a key that lets go of a land or sends only a part of the troops would leave the path
  addEventListener('keydown', e => { if (!ended && !free && !document.querySelector('dialog[open]') && /^(Escape|[1-9hH])$/.test(e.key)) e.stopImmediatePropagation(); }, true);
  setInterval(tick, 100); tick(); follow();
}
