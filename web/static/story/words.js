// words.js -- a film's sentence as words: what is read, what is said for it, and how long it takes. The film (film.js)
// and the tool that has the narrator recorded (tools/narrate.mjs) cut a sentence the same way: a recording's times are
// told by the word's number.
//
//   words(sentence, lang, say) ─▶ [{text, spoken, at}], total       at: the word's place on the sentence's own clock
export function words(sentence, lang, say = {}) {
  let at = 0;
  const parts = lang === 'ja' ? [...new Intl.Segmenter('ja', { granularity: 'word' }).segment(sentence)].map(x => x.segment) : sentence.match(/[^ ]+/g);
  const list = parts.map((text) => {
    const [, core, rest] = /^(.*?)([.,;:!?]*)$/.exec(text), spoken = ((say[core] || core) + rest).replace(/ /g, ''), w = { text, spoken, at };
    at += spoken.length * (lang === 'ja' ? 2.2 : 1) + (lang === 'ja' ? 0 : 1.2) + (/[.!?:。]$/.test(text) && !/^(v|n|Chr)\.$/.test(text) ? 6 : /[,;–、]$/.test(text) ? 3 : 0);
    return w;
  });
  for (let i = 1; i < list.length; i++) if (lang === 'de' && /^Chr\.[,.:]?$/.test(list[i].text) && /^[vn]\.$/.test(list[i - 1].text)) {       // "v. Chr." is read out
    list[i - 1].spoken = list[i - 1].text[0] === 'v' ? 'vor' : 'nach'; list[i].spoken = 'Christus' + list[i].text.slice(4);
  }
  list.total = at; return list;
}
/** words as one text, and where each begins in it */
export function joined(list, lang) {
  const starts = []; let text = '';
  for (const w of list) { if (text && lang !== 'ja') text += ' '; starts.push(text.length); text += w.spoken; }
  return { text, starts };
}
