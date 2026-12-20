// world.mjs -- for tests against a server: 'zufall' among the maps is a world the server draws for a table, as it does for people
import { giveMap, isWorld } from '../web/static/maps/index.js?v=10';      // (the address game-core.js has: the same module)

/** a map's id as the game gets it: 'zufall' -> a fresh world's, its data known to the page; a world's own id: fetched; any other: itself */
export async function world(map, base, fetcher = fetch) {
  if (map === 'zufall') {
    const r = await fetcher(base + '/api/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lobby: true, map, name: 'Test' }) });
    if (!r.ok) throw new Error('no world: ' + r.status + ' ' + await r.text());
    map = (await r.json()).room.map;
  }
  if (isWorld(map)) giveMap(JSON.parse((await (await fetcher(`${base}/maps/${map}.js`)).text()).match(/export const MAP = (\{.*\});/s)[1]));
  return map;
}
