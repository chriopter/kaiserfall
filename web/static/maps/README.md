# Maps

Five maps of the real earth and five drawn ones, all loaded the same way: `welt` (Schlacht um die Kontinente, a fictional war: the world, 42 territories, dealt),
`weltkrieg` (Der Erste Weltkrieg: Europe, North Africa and the Near East in the borders of 1914), `mittelmeer` (Hannibals Krieg),
`mesopotamien` (Der Untergang Assyriens), `nordamerika` (Der Krieg um den Kontinent). The fictional ones, dealt like `welt`:
`burg` (Der Sturm auf Grauwacht), `weltraum` (Krieg der Trabanten), `unterwelt` (Das Reich unter dem Berg), `piraten` (Die
Kaperinseln), `drachenwinter` (Drachenwinter), and `zufall` (Zufallswelt), each time another one; see "Fictional maps" below.

A map is chosen once per page load (`?map=<id>` for a game without a room, default `welt`; a room's map comes from
its config), so `COLS`, `ROWS` and the map stay module-level constants in `game.js`.

## Files

A scenario's own files live in its folder, `content/scenarios/<id>/` (content/scenarios/README.md); the addresses below are links into it
(`tools/content.py`): `maps/<id>.js` is its `map.js`, `maps/bild/<id>*.webp` its `board*.webp`, `maps/ground/<id>*.webp` its `ground*.webp`.

| File | What | Made by |
|---|---|---|
| `maps/<id>.js` | `export const MAP = {…}`: one map's picture data, start position and the core's text | `python3 tools/build_map.py [<id> …]` |
| `maps/list.js` | `export const LIST`: the list of maps (id, title, war, dates, regions, sides, v) | the same run |
| `maps/status.json` | `{generator, maps: [{id, title, war, dates, grid, landCells, inertCells, regions, groups, borders, landBorders, seaBorders, sides, built (UTC), checksPassed, errors, warnings, notes}]}`: what the last build made of each map, for the site's System page ("Karten") | the same run |
| `maps/bild/<id>.webp`, `<id>-klein.webp` | the map as it looks in the game, for the table of a new game | `tools/map_pictures.sh [<id> …]`, again after every change of the board or a map |
| `maps/index.js` | the loader (below) | by hand |
| `maps/ground/<id>.webp`, `<id>-nah.webp`, `<id>-fern.webp` | the real land under the map: coast and heights, the fine relief the board is painted with, the world around it to the haze (the world map has no `-fern`). Picture only; a map without them is drawn from its cells. Natural Earth 50m and NOAA ETOPO1 (Amante & Eakins 2009), both public domain | `python3 tools/build_ground.py`, whenever a map's cells or window change |
| `core/data/<id>.txt` | the rules core's text of the map (the same string as `MAP.rules`) | the same run |

Inputs: `content/scenarios/<id>/spec.json` (the historian's), `tools/map_tuning.json` (the generator's own tuning per
map), Natural Earth 50m land, lakes and rivers in `tools/ne_50m_*.geojson` (public domain). `welt.js` is
`worldmap.js` (the old generator's output) in the new shape: the same cells and borders. Re-run the generator
whenever a spec changes; it prints an ASCII picture and the checks, and exits 1 when a check fails.

## The loader: `maps/index.js`

```js
import { MAPS, DEFAULT_MAP, mapInfo, selectedId, mapUrl, loadMap, playedMap, gameMap, lonLatPos, cellPos } from './maps/index.js';

MAPS                      // [{id, title, war, dates, regions, sides, v}] in the order they are offered
selectedId()              // the id in the address (?map=…): a listed map, else 'welt'
mapUrl(id)                // this page's address with ?map=<id> (welt: without), the other parameters kept
await loadMap(id)         // the MAP object below; null for an id that is not listed (default id: selectedId())
playedMap()               // the map the running game says it plays: window.bollwerk.state.mapId or window.bollwerk.G.MAP; else null
await gameMap(ms)         // the same, waiting up to ms (default 10 s) for the game's 'newgame' action or its state
lonLatPos(map, lon, lat)  // {x, z}: a place on earth in world units (the inverse of game.js cellLatLon)
```

The story follows the game, not the address: it uses `gameMap()`, so `game.js` exposes the played map
(`window.bollwerk.state.mapId` or the export `MAP`, and the `newgame` action's `map`).

There is no map picker in the running game: the map is chosen in the new-game dialog and the lobby, from `MAPS`
(titles, wars, dates) and `maps/status.json` (state); `mapUrl(id)` is the address that selects a map for a game
without a room.

## The MAP object

```js
{
  id: 'mittelmeer', title: 'Hannibals Krieg', subtitle: 'Zweiter Punischer Krieg', dates: '218 v. Chr. – 201 v. Chr.',
  // the grid: pointy-top hexes, odd rows shifted right (as worldmap.js)
  cols, rows,                        // game.js: COLS, ROWS
  lon0, latTop, lonStep, latStep,    // cellLatLon(c, r) = {lon: lon0 + (c + 0.5 * (r & 1) + 0.5) * lonStep, lat: latTop - (r + 0.5) * latStep}
  // groups (the "continents" of this map): parallel arrays
  continents: ['Hispanien', …], bonus: [5, …], colors: ['#c9a227', …],
  // territories, in the core's order (territory id = index)
  terr: [{key: 'turdetanien',        // the spec's region id
          name: 'Turdetanien', cont: 0,
          cells: [c, r, c, r, …],    // flat, as worldmap.js
          seed: [c, r]}],            // the cell of the region's place: a good spot for the label and the army
  adj: [[a, b], …],                  // every border, a < b: land borders and sea crossings
  sea: [[a, b], …],                  // the borders of adj whose cells do not touch (drawn as crossings; game.js finds them itself too)
  oneway: [[a, b], …],               // a border from a to b only (a catapult, a leap); toll: [[t, n], …]: land t costs its owner n armies a turn
  blocked: [[a, b], …],              // cells touch, no border: the spec names the obstacle (a mountain range)
  closed: [[a, b], …],               // cells touch, no border: the spec lists none (mostly corner contacts of one cell edge)
  inert: [c, r, …],                  // land in no territory: the hinterland beyond the theatre (draw it as land, not playable)
  lakes: [c, r, …],                  // lake cells (water; the Great Lakes, the Dead Sea …)
  // the start position (historical maps; welt: [] and the random deal only)
  sides: [{id, name, color: '#7b2d8b', leader, human: true|false, minor?: true, neutral?: true}],
  start: [[territory, side, armies], …],   // every territory once; the regions nobody held belong to the last side, {neutral: true}
  player: 0,                               // the side the historian gave the human
  rules: 'C 0 5 Hispanien\n…',             // the core's map text (core/data/<id>.txt); welt has none (the core's built-in map)
  // what to draw on top of the terrain, in world units as game.js cellPos (x = √3·(c + 0.5·(r & 1)), z = 1.5·r)
  features: {
    rivers:    [{name, points: [[x, z], …], lonlat: [[lon, lat], …]}],   // one entry per stretch
    mountains: [{name, points: [[x, z], …], lonlat}],
    cities:    [{name, x, z, lon, lat, terr, kind: 'city' | 'fort'}],     // terr: the territory id it lies in (or null)
    marks:     [{kind: 'battle', name, x, z, lon, lat, terr}],            // battles and whatever else the spec places
  },
}
```

## Fictional maps: `tools/build_fiction.py`

`content/scenarios/<id>/drawing.json` is a drawing in the board's units: shapes, lands, walls, heights (the tool's head explains each
word). One run makes the map's file, its line in `list.js`, the core's text and the pictures of its land; `--rules` leaves the
pictures out. `content/scenarios/<id>/dossier.md` holds its name, poster line and the film's words. Afterwards: `tools/map_pictures.sh <id>`.
The pictures of the film and the poster come out of the game's own graphics: `tools/story_pictures.sh [<id>/<name> …]` sets up the
scenes of `content/scenarios/<id>/shots.json` on the film's board and paints them over (`tools/story_paint.py`).
A map may say more than the real ones do, and the view reads it (`theme` missing: everything as ever):

```js
theme: { ground: ['snow', …],          // per territory a kind of gfx/ground.js (KIND); it shows through the owner's colour
         sea: 'space' | 'lava',        // instead of water (gfx/water.js SEAS); no clouds, shuttles instead of ships
         sky: ['#haze', '#zenith'], outland: 'vec3(…)',   // the colour of the country around
         bare: true,                   // only rocks, no plants and villages
         around: false }               // nothing lies beyond the board: no <id>-fern.webp
features.scenery: [{kind: 'wall' | 'tower' | 'gate' | 'tent' | 'crystal' | 'glow' | 'ring' | …}]      // gfx/scenery.js
```

Which figures it borrows: `LIKE` in `gfx/arsenal.js`.

## Worlds drawn by chance: `server/wild.py`

Whoever lays a table on the map `zufall` (or presses "Neue Welt" there) gets a world of his own: `zufall-<seed>`.

```
POST /api/rooms {lobby, map: 'zufall'} │ …/setup {map: 'zufall'}   ─▶ server/worlds.py: a child process draws it (wild.py: its current version wild<N>.py, names: tongues<N>.py)
   ─▶ table `worlds` (schema/008): the whole MAP object, kept as long as a room plays on it ─▶ config.map = 'zufall-<seed>'
   ─▶ GET /maps/zufall-<seed>.js: a map's file like any other, it never changes ─▶ the page, the referee (Site.worlds), recordings
```

There is ONE generator, on the server; what is stored counts, so it may get better without touching a game that has begun.
Beside what every map has, such an object says:

```js
seed, face, wild,        // what it was drawn from, which great form, the generator's version
relief: { w, h, step, edge, low, high,   // a raster of heights over the board, `step` units a sample, the first one `edge` units outside cell 0, 0
          data,                          // base64, a byte a sample, low..high world units; over nothing: land
          kinds },                       // a character per cell, row by row: the number of its ground (gfx/ground.js KIND), '.' the sea
kana: { <name>: … },     // its names in katakana; in the other languages they are as they stand
```

- `maps/relief.js` lays the raster out finer for the board (`gfx/terrain.js` drawnShape, in place of `ground/<id>*.webp`), `maps/atlas.js` paints the
  picture for the table (`photo.js`, in place of `bild/<id>.webp`).
- `kindred(id)` (`maps/index.js`; `worlds.py` has the same) gives the scenario: poster, film, frame, pieces and statistics are those of `zufall`.
- `maps/zufall.js` is one world chosen by hand, for the poster, the film on the title page and the tests: `tools/build_world.py <seed>`.
- The film (`story/zufall/`) is directed on that one; `story/anywhere.js` lays its direction on the world that is played.
- Tests: `tests/worlds_test.py [<how many> [<bollwerk-sim> [<folder>]]]`, then `node tests/maps_check.mjs <folder>`; `MAPS=zufall,zufall` for
  `tests/referee_games.mjs` and `tests/led_games.mjs`.

## Editions: `maps/edition.js`

`maps/<id>.js` and `core/data/<id>.txt` are a map's first edition and stay as they are: games that have begun go on with
them. A change for new games is a line in `MOVED` (a border, a group's bonus and name, a new group with its colour, a
territory's group, a start garrison) under a new `EDITION`, the same in `server/referee.py`; `inEdition(map, edition)` gives
the map as a room plays it (`config.edition`, none: 1). A new line goes behind the last one of its kind, so a new group gets
the next number. A new border between lands that do not touch is a way over land (dashes and a caravan) or, marked `'sea'`,
a crossing. A new group's name needs its words in `lang/maps.json` and its tongue in `gfx/words.js` (`LANDS`).

## The core's text: `core/data/<id>.txt`

```
C <id> <bonus> <name>              a group
T <id> <continent> <name>          a territory, ids in order
A <a> <b>                          a border
O <a> <b>                          a border from a to b only
V <t> <n>                          land t costs its owner n armies a turn (three stay at least)
S <side> <name>                    a side of the start position, ids in order (optional)
H <territory> <side> <armies>      who holds a territory at the start (optional; every territory once, armies >= 1)
```

`S` and `H` exist only on the historical maps. The last side of each is `Unabhängige` (the regions the spec
gives no holder): in `MAP.sides` it carries `neutral: true`; the text cannot say so, the core takes it from
the game (`bw_seat(i, -2)`), as `game.js` does.

## Wiring (game.js, by the core agent)

```js
import { loadMap, selectedId } from './maps/index.js';
const DATA = await loadMap(selectedId());          // top-level await; null cannot happen for a selectedId()
export const COLS = DATA.cols, ROWS = DATA.rows;
export const CONTINENTS = DATA.continents.map((name, i) => ({ name, bonus: DATA.bonus[i], color: DATA.colors[i] }));
// the core: pass DATA.rules (when it is a string) as the map text; the start position is the optional mode 'scenario'
// the players' colours in that mode: DATA.sides[i].color; the human's side: DATA.player
// the view's feature drawer: export const FEATURES = DATA.features (or state.map.features)
```

## Checks

- `tests/maps_check.mjs` (Node): every map loads through the loader and satisfies the invariants.
- `tests/maps_sim.sh`: the core's simulator plays 200 bot games on every `core/data/<id>.txt`.
- `tests/story_check.mjs` (Node): the story module (see `web/static/story/`).
