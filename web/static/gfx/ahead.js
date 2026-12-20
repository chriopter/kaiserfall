// ahead.js -- first script of the game's page: the rules core and the land's pictures are asked for at once. The view (view.js) waits for three.js
// before its first line runs; on a slow line one thing would come after the other. A world drawn by chance has no pictures (maps/relief.js)
import { selectedId, loadMap } from '../maps/index.js';
import('../game.js').catch(() => { /* view.js tells what is wrong */ });
const room = /^\/([a-z]+-[a-z]+-\d{3})\/?$/.exec(location.pathname)?.[1], asked = new URLSearchParams(location.search).get('map');
const id = room ? await fetch('/api/rooms/' + room).then(r => r.json()).then(r => r.map, () => null) : asked === 'tutorial' ? null : selectedId(location.search);
const map = id && await loadMap(id), around = id !== 'welt' && map?.theme?.around !== false;      // the whole earth has nothing around it, some drawn worlds neither (gfx/terrain.js)
if (map && !map.relief) for (const part of ['', '-nah', ...(around ? ['-fern'] : [])]) new Image().src = new URL(`../maps/ground/${id}${part}.webp${new URL(import.meta.url).search}`, import.meta.url).href;
