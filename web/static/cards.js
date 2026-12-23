// The hand beside the main button: a stack with its number. Under the pointer or a press its cards lie side by side in a tray above it, those of
// the best set a little higher; the tray's foot is the button that trades them.
import { $t } from './lang/t.js';
const box = document.getElementById('cards');
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const kind = [$t`Schwert`, $t`Schild`, $t`Turm`, $t`Joker`];
const symbols = [
  'M12 1l3 5-1 10h4v2h-5v3h1v2h-4v-2h1v-3H6v-2h4L9 6z',
  'M12 2l9 3v6q0 7-9 12Q3 18 3 11V5zM11 5L6 7v4q0 5 5 8z',
  'M4 3h4v4h2V3h4v4h2V3h4v7l-2 2 1 7h2v3h-8v-5h-2v5H3v-3h2V10H4z',
  'M12 1l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z'
].map(d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`);
box.innerHTML = `<header><button class="fan"></button></header>
  <div class="spread" aria-hidden="true"></div>
  <div class="card-status" role="status"></div>`;
const fan = box.querySelector('.fan');
let seen, rev, busy = false, build;
fetch(new URL('./core/status.json', import.meta.url), {cache:'no-store'})
  .then(r => r.ok ? r.json() : null).then(j => { build = j; }).catch(() => {});

/** the kinds that are still missing for a set: three alike or one of each, a wild card stands for any; [] when there is one */
export function missing(kinds) {
  const n = [0, 1, 2].map(k => kinds.filter(x => x === k).length), wild = kinds.filter(x => x === 3).length;
  const alike = [0, 1, 2].map(k => Array(Math.max(0, 3 - n[k])).fill(k)), each = [0, 1, 2].filter(k => !n[k]);
  return [each, ...alike].map(m => m.slice(Math.min(wild, m.length))).sort((a, b) => a.length - b.length)[0];
}
/** under the pointer the hand spreads: the cards, large, and an empty place for each one a set still needs */
function drawSpread(s, can) {
  const lack = can ? [] : missing(s.hand.map(c => c.kind)), set = can ? window.bollwerk.G.bestSet(s) || [] : [];
  const all = [...s.hand.map((c, i) => `<i class="${set.includes(i) ? 'fits' : ''}">${symbols[c.kind]}<span>${esc(c.name)}</span></i>`), ...lack.map(k => `<i class="empty">${symbols[k]}</i>`)];
  box.querySelector('.spread').innerHTML = `<div style="--count:${all.length}">${all.join('')}</div>${can ? `<button type="button" class="primary trade" aria-label="${$t`Besten Satz tauschen: +${s.setValue} Truppen`}">${$t`Tauschen`} <b>+${s.setValue}</b></button>` : `<p>${lack.length === 1 ? $t`Noch eine Karte` : $t`Noch ${lack.length} Karten`} <b>+${s.setValue}</b></p>`}`;
  [...box.querySelectorAll('.spread i')].forEach((n, i, l) => { const at = i - (l.length - 1) / 2; n.style.setProperty('--at', at); n.style.setProperty('--off', Math.abs(at)); n.style.setProperty('--n', i); });
}

// open it stays until one presses beside it (or Escape)
let shown = '';
addEventListener('pointerdown', e => { if (!box.contains(e.target) && !e.target.closest?.('.res:nth-child(4)')) box.classList.remove('show'); }, { capture: true, passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape') box.classList.remove('show'); }, { capture: true, passive: true });
async function swap(set) {
  const b = window.bollwerk;
  if (busy || b.battlePending || !set) return;
  busy = true;
  try {
    if (await b.G.trade(b.state, set)) b.refresh?.();
  } finally { busy = false; rev = undefined; render(); }
}
fan.onclick = () => { if (window.bollwerk.state.hand.length) box.classList.toggle('show'); fan.blur(); };
box.querySelector('.spread').onclick = e => { const b = window.bollwerk; if (e.target.closest('.trade')) swap(b.state.mayTrade && b.G.bestSet(b.state)); };

function roomNotice(s) {
  const existing = document.getElementById('cards-notice');
  if (!s.notice) { existing?.remove(); return; }
  if (existing) return;
  const overlay = document.createElement('div');
  overlay.id = 'cards-notice';
  overlay.innerHTML = `<div class="stone"><h2>${esc($t`Raum ${s.notice.room}`)}</h2><p>${esc(s.notice.text)}</p>
    <button data-go="/">${$t`Neues Spiel`}</button>${s.notice.replay ? `<button data-go="${esc(s.notice.replay)}">${$t`Aufzeichnung ansehen`}</button>` : ''}</div>`;
  overlay.onclick = e => { if (e.target.dataset.go) location.href = e.target.dataset.go; };
  document.body.append(overlay);
}

function render() {
  const b = window.bollwerk, s = b?.state;
  if (!s?.players || !b.G || busy) return;
  if (b.battlePending) return;
  if (build && b.core && !b.core.sha) Object.assign(b.core, {wasm:build.wasm, sha:build.sha256, built:build.built});
  const r = s.room;
  const err = s.error && Date.now() - s.error.at < 4000 ? s.error.text : '';
  const status = err || r?.error || (r && !r.local && !r.online && !r.connecting ? $t`Verbindung unterbrochen` :
    s.waitingFor && !s.waitingFor.present ? $t`Wartet auf ${s.waitingFor.name}` : '');
  const note = box.querySelector('.card-status');
  if (note.textContent !== status) note.textContent = status;
  if (seen === s && rev === s.rev) return;
  seen = s; rev = s.rev;
  roomNotice(s);
  box.hidden = s.config?.cards === 5;      // a table without cards (site/bonus.js NO_CARDS)
  box.dataset.open = '0';
  const can = s.mayTrade && !!b.G.bestSet(s);
  fan.disabled = !s.hand.length;
  const words = $t`${s.hand.length} {0|Karte|Karten}` + (s.mustTrade ? ' · ' + $t`Tausch erforderlich` : can ? ' · ' + $t`Tausch möglich` : '');
  fan.setAttribute('aria-label',words);
  // closed it is a stack with its number; what the cards show is seen when they spread
  fan.innerHTML = `<i class="${s.hand.length ? 'stack' : 'blank'}" style="--deep:${Math.min(4, Math.max(0, s.hand.length - 1))}">${s.hand.length}</i>`;
  drawSpread(s, can);
  box.classList.toggle('can', can);
  // his turn begins with a set in hand, or somebody's cards have become his: the cards spread by themselves, and stay so
  const when = `${s.seed}:${s.turnNo}:${s.players.filter(p => p.alive).length}`;
  if (!can) box.classList.remove('show');
  else if (shown !== when) { shown = when; box.classList.add('show'); }
  if (can) fan.innerHTML += `<em>+${s.setValue}</em>`;
}
setInterval(render,150);
