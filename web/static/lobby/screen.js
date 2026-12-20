// screen.js -- the title page's next page: the menu steps aside, the castle stays behind it, one title line: "‹ Kaiserfall" leads home, beside it where one is
//
//   screens(host, views) ─▶ {open(id), close(), get id}      view = {id, title, opener, panel, tools?, show(on)}
//   frame(url, title)    ─▶ {panel, show}: a page of ours as a panel, as high as it is long
//   The browser's own way back works too: an open screen is an entry of the history (#id).
import { $t } from '/lang/t.js';
import { languageButton } from '/lang/language.js?v=6';
import { el } from '/site/site.js?v=15';

export function screens(host, views) {
  const back = el('button','back','‹ ' + $t`Kaiserfall`), name = el('h2'), tools = el('div','tab-tools'), body = el('div','screen-body');
  let now = null, from = null;
  back.type = 'button'; back.onclick = () => close();
  host.className = 'screen'; host.hidden = true; host.setAttribute('role','dialog'); host.setAttribute('aria-modal','true');
  const tongue = languageButton(); tongue.classList.add('screen-lang');      // the language can be changed wherever one is
  host.append(tongue,el('div','screen-in',null,[el('div','head',null,[back,name,tools]),body]));
  for (const v of views) {
    v.panel.hidden = true; body.append(v.panel);
    if (v.tools) { v.tools.hidden = true; tools.append(v.tools); }
    v.opener.addEventListener('click',() => open(v.id));
  }
  function turn(v) {
    if (v === now) return;
    const was = now; now = v; was?.show?.(false);
    for (const x of views) { x.panel.hidden = x !== now; if (x.tools) x.tools.hidden = x !== now; }
    host.hidden = !now; if (now) host.dataset.view = now.id; document.documentElement.classList.toggle('on-screen',!!now);
    if (!now) { (from || was.opener).focus({ preventScroll: true }); return; }
    from = document.activeElement !== document.body ? document.activeElement : null;
    name.textContent = now.title; host.setAttribute('aria-label',now.title); host.scrollTop = 0; now.show?.(true); back.focus({ preventScroll: true });
  }
  function open(id) {
    const v = views.find(x => x.id === id);
    if (!v) return false;
    if (v !== now && location.hash !== '#' + id) history.pushState({ screen: id },'','#' + id);
    turn(v); return true;
  }
  function close() {
    if (!now) return;
    if (history.state?.screen === now.id) history.back();         // popstate does the rest
    else { history.replaceState(null,'',location.pathname + location.search); turn(null); }
  }
  addEventListener('popstate',() => { const v = views.find(x => '#' + x.id === location.hash); if (v || now) turn(v || null); });
  document.addEventListener('keydown',e => { if (e.key === 'Escape' && now && !e.defaultPrevented && !document.querySelector('dialog:modal')) close(); });
  return { open, close, get id() { return now?.id; } };
}

/** stays(url): links that may open inside the frame; every other one leads the whole window */
export function frame(url, title, stays) {
  const page = el('iframe','page-frame'); page.title = title;
  const fit = () => { try { const d = page.contentDocument, h = Math.ceil(d.body.getBoundingClientRect().height); d.documentElement.style.overflow = 'hidden'; if (h > 40 && Math.abs(h - page.clientHeight) > 1) page.style.height = h + 'px'; } catch { /* not ours any more */ } };
  page.onload = () => {
    let w; try { w = page.contentWindow; if (w.location.href === 'about:blank') return; new w.ResizeObserver(fit).observe(w.document.body); } catch { return; }
    w.document.documentElement.style.background = w.document.body.style.background = 'none';      // it lies on our table
    w.document.documentElement.classList.add('framed');
    fit();
    w.addEventListener('keydown',e => { if (e.key === 'Escape' && !w.document.querySelector('dialog[open]')) document.dispatchEvent(new KeyboardEvent('keydown',{ key: 'Escape' })); });
    w.document.addEventListener('click',e => {
      const a = e.target.closest?.('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const to = new URL(a.href,w.location.href);
      if (to.pathname === w.location.pathname && to.hash) {
        const n = w.document.getElementById(to.hash.slice(1)); if (!n) return;
        e.preventDefault(); const over = page.closest('.screen, .rules-in'), y = page.getBoundingClientRect().top + n.getBoundingClientRect().top - 20;
        (over || window).scrollBy({ top: y, behavior: 'smooth' }); return;
      }
      if (stays && stays(to)) return;
      e.preventDefault(); to.searchParams.delete('embed'); location.assign(to);
    });
  };
  // replace(), not src: a frame's own step in the history would stand between the visitor and "Zurück"
  return { panel: page, show(on) { const to = on ? url : 'about:blank'; try { page.contentWindow.location.replace(to); } catch { page.src = to; } } };
}
