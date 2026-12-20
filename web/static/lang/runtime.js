// runtime.js -- the languages: English (what a first visitor gets), German (the source's own words), Japanese
//
//   $t`Runde ${n}`          looks „Runde {0}“ up in the page's dictionary; missing: English, then the German itself
//   $t`${n} {0|Partie|Partien}`   a plural: {0|one|other} chooses by value 0 (Intl.PluralRules); in every language's text
//   $t(text)                a text that is data (a territory's name, a server's message); unknown: as it is
//   $t`Spieler§viele`       what follows § only tells two equal German words apart; nobody sees it
//   $name(name)             a stored name: the ones the server or the map made up are translated, people's own stay
//
//   The server puts /lang.js together for the visitor's language (cookie bw_lang): this file, then
//   bollwerkLang.add('en', {key: text}) from lang/*.json ({key: [English, Japanese]}, server/server.py "languages").
//   It is the first script of every page and no module, so nothing is ever drawn in the wrong language. Modules take
//   $t from lang/t.js, which also works without a page (Node): there it speaks German. tests/lang_check.mjs finds
//   every key without a translation and every translation without a key.
(function () {
  'use strict';
  if (globalThis.bollwerkLang) return;
  // the game's name as everybody reads it, in every language: to rename the game, change it here and nowhere else (the
  // server reads it from this line too). The keys and the translations go on writing 'Kaiserfall'.
  var GAME = 'Kaiserfall';
  var LOCALES = { en: 'en-GB', de: 'de-DE', ja: 'ja-JP' }, ORDER = { en: 0, ja: 1, de: 2 };
  var words = Object.create(null), made = new Map(), L = { lang: 'de', locale: LOCALES.de, LANGS: [['en', 'English'], ['de', 'Deutsch'], ['ja', '日本語']] };
  function intl(kind, opt) {
    var k = kind + JSON.stringify(opt || 0);
    if (!made.has(k)) made.set(k, new Intl[kind](L.locale, opt));
    return made.get(k);
  }
  function fill(text, values) {
    return text.replace(/\{(\d)(?:\|([^{}]*))?\}/g, function (_, i, forms) {
      var v = values[i];
      if (forms === undefined) return typeof v === 'number' ? L.num(v) : String(v === undefined || v === null ? '' : v);
      forms = forms.split('|');
      return intl('PluralRules').select(Number(v)) === 'one' ? forms[0] : forms[forms.length - 1];
    });
  }
  L.t = function (key) {
    var i, values = Array.prototype.slice.call(arguments, 1);
    if (key && key.raw) { var k = key[0]; for (i = 1; i < key.length; i++) k += '{' + (i - 1) + '}' + key[i]; key = k; }
    else if (key === null || key === undefined) return '';
    key = String(key);
    var text = words[key];
    if (text === undefined) text = key.replace(/§.*$/, '');
    if (GAME !== 'Kaiserfall') text = text.replace(/Kaiserfall/g, GAME);
    return text.indexOf('{') < 0 ? text : fill(text, values);
  };
  L.name = function (name) {
    var m = /^Gast(#\d{4})$/.exec(name); if (m) return L.t('Gast') + m[1];
    m = /^(Spieler|Platz|Computer) (\d+)$/.exec(name);
    return m ? L.t(m[1] + ' {0}', Number(m[2])) : words['name:' + name] || words[name] || name;
  };
  /** 1234567 -> 1,234,567 (four digits stay together) */
  L.num = function (n, opt) { return intl('NumberFormat', Object.assign({ useGrouping: 'min2' }, opt)).format(n); };
  L.date = function (unix, opt) { return intl('DateTimeFormat', opt).format(new Date(unix * 1000)); };
  function span(unix) {
    var s = Math.max(0, Date.now() / 1000 - unix);
    return s < 90 ? null : s < 5400 ? [Math.round(s / 60), 'minute'] : s < 129600 ? [Math.round(s / 3600), 'hour'] : [Math.round(s / 86400), 'day'];
  }
  /** "5 minutes ago" */
  L.ago = function (unix) { var p = span(unix); return p ? intl('RelativeTimeFormat').format(-p[0], p[1]) : L.t('gerade eben'); };
  /** "5 minutes": how long something has lasted */
  L.lasts = function (unix) { var p = span(unix); return p ? L.unit(p[0], p[1]) : L.t('gerade eben'); };
  L.unit = function (n, unit) { return intl('NumberFormat', { style: 'unit', unit: unit, unitDisplay: 'long' }).format(n); };
  /** the page's words: {key: text}, or {key: [English, Japanese, German?]} as the files in lang/ have them */
  L.add = function (lang, dict) {
    if (lang) { L.lang = lang; L.locale = LOCALES[lang]; made.clear(); }
    for (var k in dict) {
      var v = Array.isArray(dict[k]) ? dict[k][ORDER[L.lang]] : dict[k];
      if (!v && L.lang === 'ja') v = dict[k][0];
      if (v && v !== '=') words[k] = v;                 // '=': the German word is this language's too
    }
  };
  /** the visitor chose: remembered in this browser; with an account there too (site/account.js), then the page anew */
  L.remember = function (lang) {
    document.cookie = 'bw_lang=' + lang + '; Path=/; Max-Age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
    return new RegExp('(^|; )bw_lang=' + lang + '(;|$)').test(document.cookie);
  };
  L.choose = function (lang) {
    if (!LOCALES[lang] || lang === L.lang) return Promise.resolve();
    var kept = L.remember(lang), account = globalThis.bollwerkAccount;
    var stored = account && account.me().user ? account.call('language', { lang: lang }).catch(function () {}) : Promise.resolve();
    return stored.then(function () {
      if (!kept) return;
      try { window.top.location.reload(); } catch (e) { location.reload(); }      // chosen in a frame (the profile on the title page): the whole window speaks it
    });
  };
  globalThis.bollwerkLang = L;
  globalThis.$t = L.t;
  globalThis.$name = L.name;
})();
