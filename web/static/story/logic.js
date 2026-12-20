// The story's logic without the DOM: a story file made safe to show.
// story.js and film.js use it; tests/story_check.mjs runs this file in Node.
//
//   story.json ──normalise()──▶ {title, war, dates, briefing, closing, facts} │ null (nothing to show)

import { $t } from '../lang/t.js';

// === content ===
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const lines = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(text).filter(Boolean);

/** every list a list, every text a string; null when nothing is left */
export function normalise(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw.briefing && typeof raw.briefing === 'object' ? raw.briefing : null;
  const briefing = b && {
    headline: text(b.headline) || text(raw.title), date: text(b.date), place: text(b.place), facts: lines(b.facts), situation: lines(b.situation),
    sides: (Array.isArray(b.sides) ? b.sides : []).filter(s => s && typeof s === 'object').map(s => ({
      id: text(s.id), name: text(s.name) || text(s.id), short: text(s.short) || text(s.name) || text(s.id), leader: text(s.leader), line: text(s.line), human: !!s.human,
      minor: !!s.minor, color: /^#[0-9a-f]{3,8}$/i.test(text(s.color)) ? text(s.color) : '' })),
  };
  const full = briefing && (briefing.facts.length || briefing.situation.length || briefing.sides.length);
  const closing = lines(raw.closing), facts = lines(raw.facts);
  if (!full && !closing.length && !facts.length) return null;
  return { id: text(raw.id), title: text(raw.title), war: text(raw.war), dates: text(raw.dates), briefing: full ? briefing : null, closing, facts };
}
