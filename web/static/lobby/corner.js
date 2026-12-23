// corner.js -- the row at the top right, the same on the title page and at a table: friends │ sound │ language │ one's own name
//
//   corner(host, {profile}) ─▶ {profile()}   builds the row in host; profile: nodes that stand under the profile in its window
//   The friends' sign puts itself first (site/friends.js); the look is in corner.css, which the pages link.
import { $t } from '/lang/t.js';
import { el } from '/site/site.js?v=15';
import { crest } from '/site/crest.js?v=2';
import { languageButton } from '/lang/language.js?v=5';
import { menuAudio } from './audio.js?v=13';
import { frame } from './screen.js?v=12';

const user = () => window.bollwerkAccount?.me().user;
const cross = box => { const b = el('button','shut','×'); b.type = 'button'; b.setAttribute('aria-label',$t`Schließen`); b.onclick = () => box.close(); return b; };

export function corner(host, { profile: more = [] } = {}) {
  menuAudio(host);
  let row = host.querySelector('.menu-audio');
  if (!row) { row = el('div','menu-audio'); host.append(row); }           // a browser without sound has none yet
  const me = el('button','mine'); me.type = 'button'; row.append(languageButton(),me);
  function nameplate() {
    const u = user();
    me.replaceChildren(...(u ? [crest(u.id,u.name),el('span',null,u.name)] : [el('span',null,$t`Anmelden`)]));
    if (!u) me.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20.500c0-4.500 3.500-7 8-7s8 2.500 8 7"/></svg>');
    me.title = $t`Profil`; me.setAttribute('aria-label',u ? $t`Profil` + ': ' + u.name : $t`Anmelden`);
  }

  // one's own profile: a window over the page. Nobody logged in: the ways in hang from the button; by address (#profile) they stand in the window
  const stays = to => to.pathname.startsWith('/profile/') && decodeURIComponent(to.pathname.split('/')[2] || '') === (user()?.name || '');
  const page = frame('/profile/?embed=1',$t`Mein Profil`,stays), door = el('div','door'), box = el('dialog','account-box profile-box'); page.panel.hidden = true;
  box.setAttribute('aria-label',$t`Profil`); box.append(el('header',null,null,[el('h2',null,$t`Profil`),cross(box)]),el('div','rules-in',null,[door,page.panel,...more])); document.body.append(box);
  function fill() { const on = box.open && !!user(); if (page.panel.hidden !== on) return; page.panel.hidden = !on; page.show(on); }
  const escape = e => { if (e.key === 'Escape' && [...document.querySelectorAll('dialog[open]')].pop() === box) { e.preventDefault(); e.stopPropagation(); box.close(); } };      // also from inside the page shown; a window over it goes first
  box.onclick = e => { if (e.target === box) box.close(); };
  box.onclose = () => { document.removeEventListener('keydown',escape,true); fill(); if (location.hash === '#profile') history.replaceState(null,'',location.pathname + location.search); me.focus({ preventScroll: true }); };
  function profile() { if (box.open) return; document.addEventListener('keydown',escape,true); box.showModal(); fill(); }
  me.onclick = () => { const A = window.bollwerkAccount; if (A && !user()) A.open(me); else profile(); };

  /** passkeys and devices, from the cog beside the own name (profil.js) */
  window.bollwerkHouse = { account() {
    const over = el('dialog','account-box'), inner = frame('/profile/?embed=1&konto=1',$t`Passkeys und Geräte`);
    over.setAttribute('aria-label',$t`Passkeys und Geräte`); over.append(cross(over),inner.panel);
    over.onclick = e => { if (e.target === over) over.close(); }; over.onclose = () => over.remove();
    document.body.append(over); over.showModal(); inner.show(true);
  } };
  // the account's script may come before this row or after it
  let seated = false;
  function known() { if (!seated && window.bollwerkAccount) { seated = true; window.bollwerkAccount.settle(door); } nameplate(); fill(); }
  window.addEventListener('bollwerk-account',known); known();
  return { profile };
}
