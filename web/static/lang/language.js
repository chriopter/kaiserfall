// language.js -- the choice of the language: its flag, and under it English · Deutsch · 日本語, each in its own words
//
//   languageButton() -> the element. One look for every place: title page, table, views, profile, menu, the game's settings
//   <span data-language></span>   in a page (the game's settings): filled by this module itself
//   A choice goes into the cookie bw_lang and, logged in, to the account (runtime.js choose); the page then loads anew,
//   a running game comes back from its room.
import { $t, lang } from './t.js';
const L = globalThis.bollwerkLang;

// small flags, drawn: they are known faster than a word
const FLAGS = { en: '<path fill="#012169" d="M0 0h30v20H0z"/><path fill="none" stroke="#fff" stroke-width="4" d="M0 0l30 20M30 0L0 20"/><path fill="#c8102e" d="M0 0L15 10H12.600L0 1.600zM30 20L15 10h2.400L30 18.400zM30 0h-2.400L15 8.400V10zM0 20h2.400L15 11.600V10z"/><path fill="#fff" d="M11.500 0h7v20h-7zM0 6.500h30v7H0z"/><path fill="#c8102e" d="M13 0h4v20h-4zM0 8h30v4H0z"/>',
  de: '<path fill="#000" d="M0 0h30v7H0z"/><path fill="#d00" d="M0 6.667h30V14H0z"/><path fill="#ffce00" d="M0 13.333h30V20H0z"/>', ja: '<path fill="#fff" d="M0 0h30v20H0z"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>' };
const flag = id => `<svg class="flag" viewBox="0 0 30 20" aria-hidden="true">${FLAGS[id] || ''}</svg>`;

export function languageButton() {
  const box = document.createElement('span'), globe = document.createElement('button'), menu = document.createElement('span');
  box.className = 'bw-lang'; menu.className = 'bw-lang-menu'; menu.hidden = true; globe.type = 'button';
  globe.title = $t`Sprache`; globe.setAttribute('aria-label', $t`Sprache`); globe.setAttribute('aria-haspopup', 'menu');
  globe.innerHTML = flag(lang); globe.setAttribute('aria-label', $t`Sprache` + ': ' + L.LANGS.find(x => x[0] === lang)[1]);
  menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', $t`Sprache`);
  const items = L.LANGS.map(([id, name]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.lang = id; b.innerHTML = flag(id); b.append(name); b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(id === lang));
    b.onclick = () => { show(false); globe.focus(); L.choose(id); };
    menu.append(b);
    return b;
  });
  function show(on) {
    menu.hidden = !on; globe.setAttribute('aria-expanded', String(on));
    if (on) items[L.LANGS.findIndex(x => x[0] === lang)].focus({ preventScroll: true });
  }
  show(false);
  globe.onclick = () => show(menu.hidden);
  box.onkeydown = e => {
    if (menu.hidden) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key === 'Escape') { show(false); globe.focus(); } else if (step) items[(items.indexOf(document.activeElement) + step + items.length) % items.length].focus();
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  document.addEventListener('pointerdown', e => { if (!menu.hidden && !box.contains(e.target)) show(false); }, true);
  box.append(globe, menu);
  return box;
}

if (!document.querySelector('link[href*="/lang/language.css"]')) {
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = new URL('./language.css?v=5', import.meta.url).href;
  document.head.append(css);
}
for (const place of document.querySelectorAll('[data-language]')) place.replaceChildren(languageButton());
