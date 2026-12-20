// t.js -- the languages for modules (runtime.js; on a page /lang.js was there first and has the words)
import './runtime.js';
const L = globalThis.bollwerkLang;
export const $t = L.t, $name = L.name, num = L.num, date = L.date, ago = L.ago, lasts = L.lasts, unit = L.unit, lang = L.lang, locale = L.locale;
/** more words, of one story: lang/story-<map>.json */
export const addWords = dict => L.add('', dict);
