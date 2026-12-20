// tape.js -- the controls of a recording on the game's own board (game-core.js openTape): play and pause, a turn back
// or on, the pace, the timeline. They stand where the player's orders stand in a game.
//
//   showTape(tape, host, jumped) ─▶ {draw()}     jumped(): the board was set to another moment, or play was pressed
import { $t } from '../lang/t.js';
const SIGNS = { play: 'M7 4v16l13-8z', pause: 'M6 4h4v16H6zM14 4h4v16h-4z', back: 'M18 4v16L8 12zM5 4h3v16H5z', on: 'M6 4v16l10-8zM16 4h3v16h-3z' };
const sign = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SIGNS[k]}"/></svg>`;
export const PACES = [1, 4, 16];

export function showTape(tape, host, jumped) {
  document.getElementById('tape')?.remove();
  const box = document.createElement('div'), line = document.createElement('input'), where = document.createElement('b');
  box.id = 'tape';
  const button = (label, act) => { const b = document.createElement('button'); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.onclick = act; return b; };
  const toggle = () => {
    if (!tape.playing && tape.at >= tape.turns) tape.seek(0);
    tape.playing = !tape.playing; draw(); if (tape.playing) jumped();
  };
  const go = n => { tape.seek(Math.max(0, Math.min(tape.turns, n))); draw(); jumped(); };
  const back = button($t`Ein Zug zurück (←)`, () => go(tape.at - 1)), play = button('', toggle), on = button($t`Ein Zug vor (→)`, () => go(tape.at + 1));
  const pace = button($t`Tempo`, () => { tape.pace = PACES[(PACES.indexOf(tape.pace) + 1) % PACES.length]; draw(); });
  back.innerHTML = sign('back'); on.innerHTML = sign('on'); play.className = 'primary'; pace.className = 'pace';
  line.type = 'range'; line.min = 0; line.step = 1; line.max = tape.turns; line.setAttribute('aria-label', $t`Zeitleiste`);
  line.oninput = () => go(+line.value);
  const row = document.createElement('div');
  row.append(back, play, on, pace, where);
  box.append(row, line);
  host.append(box);
  function draw() {
    play.innerHTML = sign(tape.playing ? 'pause' : 'play');
    play.title = tape.playing ? $t`Anhalten (Leertaste)` : $t`Abspielen (Leertaste)`; play.setAttribute('aria-label', play.title);
    pace.textContent = tape.pace + '×';
    line.value = tape.at; line.style.setProperty('--at', 100 * tape.at / Math.max(1, tape.turns) + '%');
    where.textContent = $t`Zug ${Math.max(1, tape.at)} / ${tape.turns}`;
    back.disabled = tape.at <= 0; on.disabled = tape.at >= tape.turns;
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target !== line) return;
    const act = { ' ': toggle, ArrowLeft: () => go(tape.at - 1), ArrowRight: () => go(tape.at + 1) }[e.key];
    if (!act) return;
    e.preventDefault(); e.stopImmediatePropagation(); act();
  }, true);
  draw();
  return { draw };
}
