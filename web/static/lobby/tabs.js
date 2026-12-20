// tabs.js -- one place, several views: the friends, the own games, the profile, the ranking, the coach as tabs
//
//   view = {id, label, panel, tools, show(on)}   tools: what stands at the right of the tabs while the view is open
//   Only the open view is told show(true); it alone may ask the server. What show() returns is kept as view.loading.
import { el } from '/site/site.js?v=15';

export function tabbed(host, label, views) {
  const list = el('div','tabs'), tools = el('div','tab-tools'), body = el('div','tab-body');
  list.setAttribute('role','tablist');
  list.setAttribute('aria-label',label);
  let open = null;
  for (const v of views) {
    const name = v.name = el('span',null,v.label);
    v.number = el('span','tab-count');
    v.number.setAttribute('aria-hidden','true');
    v.tab = el('button',null,null,[name,v.number]);
    v.tab.type = 'button';
    v.tab.id = 'tab-' + v.id;
    v.tab.setAttribute('role','tab');
    v.tab.setAttribute('aria-controls',v.id);
    v.tab.setAttribute('aria-label',v.label);
    v.tab.onclick = () => select(v.id);
    v.panel.id = v.id;
    v.panel.setAttribute('role','tabpanel');
    v.panel.setAttribute('aria-labelledby',v.tab.id);
    list.append(v.tab); tools.append(v.tools); body.append(v.panel);
  }
  list.onkeydown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const shown = views.filter(v => !v.tab.hidden), at = shown.findIndex(v => v.tab === e.target), n = shown.length;
    const next = {ArrowRight: at+1, ArrowLeft: at-1, Home: 0, End: n-1}[e.key];
    if (at < 0 || next === undefined) return;
    e.preventDefault();
    const v = shown[(next+n) % n];
    select(v.id);
    v.tab.focus();
  };
  function mark() {
    for (const v of views) {
      const on = v === open;
      v.panel.hidden = v.tools.hidden = !on;
      v.tab.tabIndex = on ? 0 : -1;
      v.tab.setAttribute('aria-selected',String(on));
    }
  }
  function select(id) {
    const v = views.find(x => x.id === id);
    if (!v || v.tab.hidden) return false;
    if (v !== open) {
      open?.show(false);
      open = v;
      mark();
      v.loading = v.show(true);
    }
    return true;
  }
  /** a number beside the name; `due`: it glows, and `hint` says why */
  function count(id,n,hint,due = false) {
    const v = views.find(x => x.id === id);
    v.number.textContent = n || '';
    v.tab.classList.toggle('due',due);
    v.tab.title = hint;
    v.tab.setAttribute('aria-label',hint ? `${v.label}, ${hint}` : v.label);
  }
  /** take a tab away or bring it back; the open one gives way to the first */
  function allow(id,yes) {
    const v = views.find(x => x.id === id);
    v.tab.hidden = !yes;
    if (!yes && v === open) select(views.find(x => !x.tab.hidden).id);
  }
  mark();
  host.append(el('div','head tab-head',null,[list,tools]),body);
  const rename = (id,text) => { const v = views.find(x => x.id === id); v.label = v.name.textContent = text; v.tab.setAttribute('aria-label',text); };
  return { select, count, allow, rename, get open() { return open?.id; } };
}
