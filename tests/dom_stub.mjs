// A very small DOM for the story module's test in Node: elements with children, attributes, listeners and the few
// properties web/static/story/story.js touches. No layout, no parsing (innerHTML is a plain property).
//
//   install({search, storage}) ──▶ globalThis.document / window / location / localStorage / CustomEvent / fetch
//   fetch: file: URLs are read from disk (a missing file: {ok: false}), `files` overrides by path ending
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

class Node_ {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase(); this.children = []; this.parentNode = null; this.attrs = new Map();
    this.listeners = {}; this._text = ''; this.className = ''; this.innerHTML = ''; this.style = {}; this.value = ''; this.checked = false;
    this.disabled = false; this.scrollTop = 0;
    const self = this;
    this.classList = {
      add: (c) => { if (!self.classList.contains(c)) self.className = (self.className + ' ' + c).trim(); },
      remove: (c) => { self.className = self.className.split(/\s+/).filter(x => x && x !== c).join(' '); },
      contains: (c) => self.className.split(/\s+/).includes(c),
      toggle: (c, on) => { const want = on === undefined ? !self.classList.contains(c) : !!on; if (want) self.classList.add(c); else self.classList.remove(c); return want; },
    };
  }
  get hidden() { return this.attrs.has('hidden'); }
  set hidden(v) { if (v) this.attrs.set('hidden', ''); else this.attrs.delete('hidden'); }
  get id() { return this.attrs.get('id') || ''; }
  setAttribute(k, v) { if (k === 'class') this.className = String(v); else this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  hasAttribute(k) { return this.attrs.has(k); }
  removeAttribute(k) { this.attrs.delete(k); }
  get firstChild() { return this.children[0] || null; }
  appendChild(n) { if (n.parentNode) n.parentNode.removeChild(n); n.parentNode = this; this.children.push(n); return n; }
  append(...ns) { for (const n of ns) this.appendChild(typeof n === 'string' ? new Text_(n) : n); }
  insertBefore(n, ref) { if (n.parentNode) n.parentNode.removeChild(n); const i = this.children.indexOf(ref); n.parentNode = this; this.children.splice(i < 0 ? this.children.length : i, 0, n); return n; }
  removeChild(n) { const i = this.children.indexOf(n); if (i >= 0) { this.children.splice(i, 1); n.parentNode = null; } return n; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  contains(n) { for (let x = n; x; x = x.parentNode) if (x === this) return true; return false; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  set textContent(v) { this.children = []; this._text = String(v); }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter(f => f !== fn); }
  /** runs the listeners here and up the tree (bubbling), until stopPropagation */
  dispatchEvent(e) {
    if (!e.target) e.target = this;
    let stopped = false;
    e.stopPropagation = () => { stopped = true; };
    e.preventDefault = e.preventDefault || (() => {});
    for (let n = this; n && !stopped; n = n.parentNode) for (const fn of [...(n.listeners[e.type] || [])]) fn(e);
    return true;
  }
  click() { this.dispatchEvent({ type: 'click' }); }
  focus() { globalThis.document.activeElement = this; }
  scrollIntoView() {}
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
  querySelector(sel) { for (const n of this.walk()) if (matches(n, sel)) return n; return null; }
  querySelectorAll(sel) { return [...this.walk()].filter(n => matches(n, sel)); }
}
class Text_ extends Node_ { constructor(t) { super('#text'); this._text = String(t); } }
function matches(n, sel) {
  if (n instanceof Text_) return false;
  if (sel.startsWith('#')) return n.id === sel.slice(1);
  if (sel.startsWith('.')) return n.classList.contains(sel.slice(1));
  return n.tagName === sel.toUpperCase();
}

export function install({ search = '', storage = {}, files = {} } = {}) {
  const doc = new Node_('#document');
  doc.head = doc.appendChild(new Node_('head'));
  doc.body = doc.appendChild(new Node_('body'));
  doc.createElement = (t) => new Node_(t);
  doc.createTextNode = (t) => new Text_(t);
  doc.getElementById = (id) => doc.querySelector('#' + id);
  doc.activeElement = doc.body;
  const win = new Node_('#window');
  const g = globalThis;
  g.document = doc;
  g.window = g;
  g.addEventListener = win.addEventListener.bind(win);
  g.removeEventListener = win.removeEventListener.bind(win);
  g.dispatchEvent = (e) => win.dispatchEvent(e);
  g.CustomEvent = class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } };
  g.location = { search, href: 'http://test/' + search };
  const store = new Map(Object.entries(storage));
  g.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };
  g.fetch = async (url) => {
    const clean = String(url).split('?')[0];
    for (const [ending, body] of Object.entries(files)) if (clean.endsWith(ending)) return body === null ? { ok: false, status: 404 } : { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)) };
    const path = fileURLToPath(clean);
    if (!existsSync(path)) return { ok: false, status: 404 };
    return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(path, 'utf8')) };
  };
  delete g.Audio; delete g.speechSynthesis; delete g.SpeechSynthesisUtterance; delete g.bollwerk;
  return { doc, store, el: (tag, id) => { const n = new Node_(tag); if (id) n.setAttribute('id', id); return n; } };
}
