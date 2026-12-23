// bonus.js -- what a room's two bonuses bring: the continents by the round, the sets of cards one after the other. The
// same whole-number sums as the rules core (core/src/lib.rs Game::grown, set_worth); tests/game_check.mjs holds them together.
//
//   growth   0 fixed │ 101 102 103 an army more every fifth, every second, every round │ 1 to 100 per cent more a round
//   levy     what the lands themselves bring, one army for every three, at least three: the same steps as the growth
//   cards    2 fixed │   3   1   4 the rows 2 2 3 3 …, 4 6 8 10 15 …, 5 10 15 …         │ 103 110 120 per cent more a set
//            5 no cards at all: nobody draws any
//            0 the row 4 6 8 10 … and the continents' growth on top of it: rooms from before the sets had their own
// Nothing here knows the page.

const swell = (base, percent, times) => { let f = 1e6; for (let i = 0; i < times; i++) f = Math.floor(f * (100 + percent) / 100); return Math.floor((base * f + 5e5) / 1e6); };
const EVERY = { 101: 5, 102: 2, 103: 1 };
/** what `base` armies are worth after so many rounds played */
export function grown(base, growth, rounds) {
  const n = Math.min(60, rounds);
  return !growth ? base : EVERY[growth] ? base + Math.floor(n / EVERY[growth]) : swell(base, growth, n);
}
/** what so many lands bring after so many rounds played */
export const levied = (lands, levy, rounds) => grown(Math.max(3, Math.floor(lands / 3)), levy, rounds);
/** the table plays without cards */
export const NO_CARDS = 5;
/** the armies of the next set, after so many trades and rounds */
export function setWorth(cards, trades, growth = 0, rounds = 0) {
  const row = trades < 4 ? 4 + 2 * trades : 15 + 5 * (trades - 4);
  return !cards ? grown(row, growth, rounds) : cards > 100 ? swell(5, cards - 100, Math.min(40, trades)) : { 2: 5, 3: 2 + (trades >> 1), 4: 5 * (trades + 1), [NO_CARDS]: 0 }[cards] ?? row;
}
/** what a table chooses from, by the kind of it: in whole armies (always the same, or more of them by steps), or by per cent; the same order for both */
export const CHOICES = {
  levy: { fixed: [0, 101, 102, 103], percent: [3, 10, 20] },
  growth: { fixed: [0, 101, 102, 103], percent: [3, 10, 20] },
  cards: { fixed: [2, 3, 1, 4], percent: [103, 110, 120], off: [NO_CARDS] },
};
/** per cent of a choice, 0 when it has none */
export const percent = { levy: v => (v > 100 ? 0 : v), growth: v => (v > 100 ? 0 : v), cards: v => (v > 100 ? v - 100 : 0) };
/** the kind a choice is of */
export const kindOf = (what, v) => (what === 'cards' && v === NO_CARDS ? 'off' : percent[what](v) ? 'percent' : 'fixed');
