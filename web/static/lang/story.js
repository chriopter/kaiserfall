// story.js -- a map and its story in the page's language. The files stay German (tools/build_map.py, build_story.py
// write them; the rules' text is made from them), what is shown goes through here.
//
//   told(id, data)        ─▶ lang/story-<id>.json {German: [English, Japanese]} ─▶ the same data (story.json,
//                            film.json with its pictures), the texts translated
//   ownMap(map)           ─▶ the map's data with translated names of territories and cities, for a drawing
import { $t, addWords, lang } from './t.js';

const KEEP = new Set(['id', 'color', 'file', 'where', 'page', 'licence', 'basis', 'checked']);
function tell(v, key) {
  if (typeof v === 'string') return KEEP.has(key) ? v : $t(v.replace(/\s+/g, ' ').trim());        // the files have thin spaces in their numbers, the keys plain ones
  if (Array.isArray(v)) return v.map(x => tell(x, key));
  if (!v || typeof v !== 'object') return v;
  const out = {};
  for (const [k, x] of Object.entries(v)) out[k] = tell(x, k);
  return out;
}
export async function told(id, raw) {
  if (lang === 'de') return raw;
  try {
    const r = await fetch(new URL('./story-' + id + '.json', import.meta.url));
    if (r.ok) addWords(await r.json());
  } catch { /* the story stays German */ }
  return tell(raw, '');
}
export function ownMap(map) {
  if (!map || lang === 'de') return map;
  const named = x => ({ ...x, name: $t(x.name) }), f = map.features;
  return { ...map, title: $t(map.title), terr: map.terr.map(named), features: f && { ...f, cities: (f.cities || []).map(named) } };
}
