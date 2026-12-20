// playercard.js -- a small card over a player's line in the game's list: who is that?
//
//   playerCard(list, of)    list: the element with the lines (.player, data-seat), of(seat) ─▶ {bot, person, me, power, color, away, dead} or null: no card
//     a computer player ─▶ portrait, title, strength, how he plays (bots.js)
//     a person          ─▶ the arms and the record of the account (GET /api/account/profile?name=, asked once a page); a guest has neither
//   the mouse on the line shows it, a finger's tap too, the next one anywhere takes it away. The lines are made anew all the time: the card hangs on the list
import { $t, num, date, locale } from '../lang/t.js';
import { bot, face, level, LEVELS } from './bots.js?v=6';
import { crest } from './crest.js?v=2';

const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter(k => k !== null && k !== undefined && k !== '')); return n; };
const records = new Map();
/** the account of that name, or null: a guest, or not to be had */
const record = name => { if (!records.has(name)) records.set(name, /[#]/.test(name) ? Promise.resolve(null) : fetch('/api/account/profile?name=' + encodeURIComponent(name), { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).catch(() => null)); return records.get(name); };
const fact = (value, label) => el('span', '', el('b', '', value), label);

export function playerCard(list, of) {
  const card = el('div'); card.id = 'player-card'; card.hidden = true; card.setAttribute('role', 'tooltip'); document.body.append(card); let shown = null, timer = 0, turn = 0;
  const hide = () => { clearTimeout(timer); timer = 0; shown = null; turn++; card.hidden = true; };
  /** beside the list at its left, level with the line, so that it covers neither names nor buttons; where there is no room (a phone) above the line */
  const place = row => { const r = row.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight, side = (list.closest('#side') || list).getBoundingClientRect().left - w - 10, beside = side > 8, up = r.top - h - 8; card.style.left = (beside ? side : Math.max(8, Math.min(r.left, innerWidth - w - 8))) + 'px'; card.style.top = Math.max(8, Math.min(innerHeight - h - 10, beside ? r.top + r.height / 2 - h / 2 : up > 8 ? up : r.bottom + 8)) + 'px'; };
  const fill = (picture, name, under, ...rest) => card.replaceChildren(picture, el('div', '', el('strong', '', name), under ? el('em', '', under) : null, ...rest));
  const show = async (row, seat) => {
    const p = of(seat); if (!p) return hide(); shown = seat; const mine = ++turn; card.style.setProperty('--c', p.color);
    const b = p.bot && bot(p.bot);
    if (b) { const s = level(b); s.append(el('small', '', LEVELS[b.level])); fill(face(b), b.name, b.title + ' · ' + b.trait, s, el('p', '', b.about)); }
    else { const name = p.person || (p.me ? $t`Du` : $t`Gast`), state = p.away ? $t`weg` : p.me ? $t`Du` : ''; fill(crest('', name), name, state); const a = p.person ? await record(p.person) : null; if (mine !== turn) return;
      if (a) fill(crest(a.id, a.name), a.name, $t`dabei seit ${date(a.since, { month: 'long', year: 'numeric' })}`, el('p', 'facts', fact(num(a.wins), $t`Siege`), fact(num(a.games), $t`Partien`), a.games ? fact(Math.round(a.wins / a.games * 100) + ' %', $t`Siegquote`) : null));
      else fill(crest('', name), name, $t`Gast`); }
    card.hidden = false; place(row);
  };
  const at = e => { const row = e.target.closest?.('.player'); return row && list.contains(row) ? row : null; };
  list.addEventListener('pointerover', e => { const row = at(e); if (e.pointerType !== 'mouse' || !row) return; const seat = +row.dataset.seat; if (seat === shown) return; clearTimeout(timer); timer = setTimeout(() => show(row.isConnected ? row : list.querySelector(`[data-seat="${seat}"]`) || row, seat), shown === null ? 140 : 0); });
  list.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
  list.addEventListener('click', e => { const row = at(e); if (row && matchMedia('(hover: none)').matches) { const seat = +row.dataset.seat, was = shown; hide(); if (was !== seat) show(row, seat); } });
  addEventListener('pointerdown', e => { if (shown !== null && !at(e)) hide(); }, { capture: true, passive: true });
  return { hide };
}
