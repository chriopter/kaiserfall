// The narrator's voice: the browser's own speech synthesis, one sentence at a time. It stands in where there
// is no recording (tape.js). Only voices that live on the visitor's device are used: one that is not `localService` sends
// the text to a company's servers, and nothing leaves the page here. No list of voices at all (some Android and Linux
// browsers): the browser is asked with the language alone. None, or muted: the film goes on with its text (film.js).
//
//   wake()                      inside a click: Safari lets a page speak only after it has spoken once in a gesture
//   voices() ─▶ pick(list, lang) ─▶ the best voice │ null
//   new Voice(lang).say(text, {word(charIndex), end(), fail(why)})      why: 'blocked' (no gesture yet) │ 'broken'
//
// What browsers do, and what is done about it:
//   voices arrive late (Chrome, Android) ......... voices() waits for them, at most 1.5 s
//   Chrome stops after about 15 s of one text .... sentences are short (tests/story_check.mjs: at most 180 characters)
//   cancel() swallows a speak() right after it ... a short pause in between
//   pause()/resume() are unreliable .............. never used: the film stops and says the clause again
//   no 'boundary' events (Android, some voices) .. film.js estimates the word from the time
//   no 'end' event ............................... a watchdog ends the sentence
//   an utterance is collected while it speaks .... it is kept in this.u
const synth = () => (typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null);
/** may the page speak already? (unknown in an older browser: try it) */
export const touched = () => (typeof navigator !== 'undefined' && navigator.userActivation ? navigator.userActivation.hasBeenActive : true);

const SAFARI = typeof navigator !== 'undefined' && /^((?!chrome|chromium|android|crios|fxios).)*safari|iphone|ipad/i.test(navigator.userAgent);
let awake = false;
export function wake() {
  const s = synth(); if (!s || awake || !SAFARI || navigator.userActivation?.isActive === false) return;
  try { const u = new SpeechSynthesisUtterance('.'); u.volume = 0; s.speak(u); awake = true; } catch { /* the film has its text */ }
}

// novelty and telephone voices every Apple device brings along, and the robotic ones
const ODD = /\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph)\b/i;
const GOOD = { de: /anna|petra|helena|markus|viktor|yannick|martin|katja|conrad|hedda|stefan/i, en: /daniel|serena|kate|jamie|oliver|ava|zoe|evan|samantha|hazel|george|susan|sonia|ryan/i, ja: /kyoko|o-ren|hattori|haruka|nanami|ayumi|ichiro|sayaka/i };
const HOME = { de: 'de-de', en: 'en-gb', ja: 'ja-jp' };
export function pick(list, lang = 'de') {
  let best = null, most = -Infinity;
  for (const v of list || []) {
    const l = String(v?.lang || '').toLowerCase().replace('_', '-'), name = String(v?.name || '') + ' ' + String(v?.voiceURI || '');
    if (v?.localService !== true || (l !== lang && !l.startsWith(lang + '-'))) continue;
    const score = (l === HOME[lang] ? 4 : 0) + (/premium/i.test(name) ? 9 : /enhanced|erweitert|natural|neural/i.test(name) ? 7 : 0)
      + (GOOD[lang]?.test(name) ? 3 : 0) + (v.default ? 1 : 0) - (/compact/i.test(name) ? 1 : 0) - (ODD.test(name) ? 12 : 0) - (/espeak|mbrola|festival|robot/i.test(name) ? 15 : 0);
    if (score > most) { best = v; most = score; }
  }
  return best;
}
export function voices(ms = 1500) {
  const s = synth(); if (!s) return Promise.resolve([]);
  const now = () => { try { return s.getVoices() || []; } catch { return []; } };
  if (now().length) return Promise.resolve(now());
  return new Promise((done) => {
    const over = () => { clearTimeout(timer); s.removeEventListener?.('voiceschanged', over); done(now()); };
    const timer = setTimeout(over, ms); s.addEventListener?.('voiceschanged', over);
  });
}

export class Voice {
  constructor(lang = 'de') { this.lang = lang; this.voice = null; this.n = 0; this.u = null; this.timers = []; this.marks = false; }
  /** -> is there something to speak with? */
  async find() { const list = await voices(); this.voice = pick(list, this.lang); return !!this.voice || (!!synth() && !list.length); }
  hush() {
    this.n++; this.u = null; this.timers.forEach(clearTimeout); this.timers = [];
    const s = synth(); if (s) try { s.cancel(); } catch { /* nothing sounds */ }
  }
  say(text, { word, end, fail }, seconds = text.length / 13) {
    const s = synth(); if (!s) { fail('broken'); return; }
    const busy = s.speaking || s.pending; this.hush();
    const n = this.n, after = (ms, f) => this.timers.push(setTimeout(() => { if (n === this.n) f(); }, ms));
    const close = (f, ...a) => { if (n !== this.n) return; this.hush(); f(...a); };
    // swallowed without a word (a cancel() just before, a voice that does not answer): once more, then without naming a voice
    let tries = 0;
    const again = () => { if (++tries > 2) return close(fail, touched() ? 'broken' : 'blocked'); if (tries === 2) this.voice = null; this.u = null; try { s.cancel(); } catch { /* nothing sounds */ } after(150, start); };
    const start = () => {
      const u = this.u = new SpeechSynthesisUtterance(text); let heard = false;
      if (this.voice) u.voice = this.voice;
      u.lang = this.voice?.lang || HOME[this.lang] || this.lang; u.rate = 0.96; u.pitch = 1; u.volume = 1;
      u.onstart = () => { heard = true; };
      u.onboundary = (e) => { heard = true; if (n === this.n && (!e.name || e.name === 'word')) { this.marks = true; word(e.charIndex || 0); } };
      u.onend = () => { if (this.u === u) close(end); };
      u.onerror = (e) => { if (this.u !== u) return; if (e?.error !== 'interrupted' && e?.error !== 'canceled') close(fail, e?.error === 'not-allowed' ? 'blocked' : 'broken'); else if (!heard) again(); };
      try { s.resume?.(); s.speak(u); } catch { close(fail, 'broken'); return; }
      after(2500, () => { if (!heard && this.u === u) again(); });
      after(seconds * 2200 + 6000, () => close(end));
    };
    if (busy) after(90, start); else start();
  }
}
