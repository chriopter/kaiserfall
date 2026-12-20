// assets.js -- System › Assets: the pictures put in front of the owner (data/gallery/, tools/gallery.py)
//
//   an admin session ─▶ GET /api/gallery ─▶ a section per group, newest first: a tile per item (picture, title,
//        caption, date, who, size; "neu" since the last visit, remembered in this browser)
//        a click ─▶ large, with previous / next (← →); a video plays; "vorher / nachher": a slider between two
//        pictures; "welche davon": the candidates side by side, with the link to the decision that asks
//   every file comes through GET /api/gallery/file/<group>/<name> with the session (as a blob), nothing is public
import { $t } from '/lang/t.js';
import { $, el, clear, api, href, fmtDate, fmtBytes, empty, icon } from '/site/site.js?v=15';

const page = clear($('page'));
const back = el('a', 'btn', $t`zurück zu System`); back.href = href('/system/');
page.appendChild(el('div', 'head', null, [el('div', null, null, [el('h1', null, 'Assets'), el('div', 'muted', $t`Bilder, Bildschirmfotos und Entwürfe, die dem Betreiber vorgelegt werden. Nur für Admins.`)]), back]));
const host = el('div', 'stack'); page.appendChild(host);
const seen = (() => { try { return Number(localStorage.getItem('bollwerk.gallery.seen') || 0); } catch { return 0; } })();
const blobs = new Map();
async function blob(group, file) {
  const k = group + '/' + file;
  if (!blobs.has(k)) blobs.set(k, fetch('/api/gallery/file/' + group + '/' + encodeURIComponent(file)).then(r => (r.ok ? r.blob() : Promise.reject(r.status))).then(b => URL.createObjectURL(b)));
  return blobs.get(k);
}
function media(item, file, big) {
  const video = /\.(mp4|webm)$/.test(file), n = el(video ? 'video' : 'img');
  if (video) { n.controls = big; n.muted = !big; n.preload = 'metadata'; } else { n.alt = item.title; n.loading = 'lazy'; }
  blob(item.group, file).then(u => { n.src = u; }).catch(() => { n.alt = $t`nicht geladen`; });
  return n;
}
let list = [], at = -1, dlg = null;
function show(i) {
  at = (i + list.length) % list.length;
  const it = list[at];
  if (!dlg) {
    dlg = el('dialog', 'gal-big bw-panel'); document.body.appendChild(dlg);
    dlg.addEventListener('close', () => { dlg.remove(); dlg = null; });
    dlg.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(at + 1); else if (e.key === 'ArrowLeft') show(at - 1); });
    dlg.showModal();
  }
  clear(dlg);
  const prev = el('button', null, null, [icon('back'), ' ' + $t`zurück`]), next = el('button', null, $t`weiter`), close = el('button', 'primary', $t`Schließen`);
  prev.onclick = () => show(at - 1); next.onclick = () => show(at + 1); close.onclick = () => dlg.close();
  let body;
  if (it.compare) {                                     // before / after: the second picture over the first, cut by the slider
    const a = media(it, it.file, true), b = media(it, it.compare, true), top = el('div', 'gal-over', null, [b]), r = el('input');
    r.type = 'range'; r.min = 0; r.max = 100; r.value = 50; r.setAttribute('aria-label', $t`vorher / nachher`);
    const set = () => { top.style.clipPath = 'inset(0 0 0 ' + r.value + '%)'; }; r.oninput = set; set();
    body = el('div', null, null, [el('div', 'gal-compare', null, [a, top]), el('div', 'row', null, [el('span', 'muted', $t`vorher`), r, el('span', 'muted', $t`nachher`)])]);
  } else if (it.choices && it.choices.length) {
    body = el('div', 'gal-choices', null, it.choices.map(c => el('figure', null, null, [media(it, c.file, true), el('figcaption', null, c.label)])));
  } else body = el('div', 'gal-one', null, [media(it, it.file, true)]);
  dlg.appendChild(el('div', 'row', null, [el('h2', null, it.title), el('span', 'muted', (at + 1) + ' / ' + list.length)]));
  dlg.appendChild(body);
  dlg.appendChild(el('p', null, it.caption));
  dlg.appendChild(el('p', 'muted small', fmtDate(it.t) + (it.by ? ' · ' + $t`von ${it.by}` : '') + ' · ' + fmtBytes(it.bytes) + ' · ' + it.group + '/' + it.file));
  dlg.appendChild(el('div', 'row', null, [prev, next, close]));
}
async function load() {
  let d;
  try { d = await api('/api/gallery'); } catch (e) { clear(host).appendChild(el('div', 'empty', e.status === 403 ? $t`Admin-Anmeldung erforderlich.` : $t`Nicht geladen: ${e.message}`)); return; }
  clear(host); list = d.items;
  host.appendChild(el('p', 'muted small', $t`${list.length} Stücke · ${fmtBytes(d.bytes)} von ${fmtBytes(d.max_bytes)} belegt (darüber fallen die ältesten weg) · Hinzufügen:` + ' python3 tools/gallery.py add <Datei> --group <Gruppe> --title "…" --caption "…"'));
  if (!list.length) { host.appendChild(empty($t`Noch nichts vorgelegt.`, 'rooms')); return; }
  for (const g of d.groups) {
    const mine = list.filter(x => x.group === g);
    if (!mine.length) continue;
    const grid = el('div', 'gal-grid');
    for (const it of mine) {
      const t = el('a', 'card link gal-item', null, [el('div', 'gal-pic', null, [media(it, it.file, false)]), el('div', 'gal-body', null, [
        el('div', 'row', null, [el('b', null, it.title), it.t > seen ? el('span', 'tag live', $t`neu`) : null, it.compare ? el('span', 'tag plain', $t`vorher / nachher`) : null, it.choices ? el('span', 'tag plain', $t`welche davon?`) : null]),
        el('div', 'small', it.caption), el('div', 'muted small', fmtDate(it.t) + (it.by ? ' · ' + it.by : '') + ' · ' + fmtBytes(it.bytes))])]);
      t.href = '#'; t.onclick = e => { e.preventDefault(); show(list.indexOf(it)); };
      grid.appendChild(t);
    }
    host.appendChild(el('section', null, null, [el('h2', null, g + ' · ' + mine.length), grid]));
  }
  try { localStorage.setItem('bollwerk.gallery.seen', String(d.now)); } catch { /* "neu" stays */ }
}
load();
