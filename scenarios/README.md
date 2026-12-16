# Scenarios

One folder per scenario. It holds everything that belongs to that scenario alone;
what all of them share lives in `assets/` at the top of the repository.

```
scenarios/
  historic/
    1914-world/             The First World War
    431bc-peloponnesian-war/ The Peloponnesian War
    218bc-hannibal/         Hannibal's War
    626bc-assyria/          The Fall of Assyria
    1206-mongols/           The Mongol Conquests
    1754-north-america/     The War for the Continent
    1805-napoleonic-wars/   The Napoleonic Wars
    1861-american-civil-war/ The American Civil War
    1524-peasants-war/      The Peasants' War
    1592-imjin-war/         The Imjin War
    1618-thirty-years-war/  The Thirty Years' War
    1939-europe/            The Second World War in Europe
    1955-vietnam/           The Vietnam War
    1998-kosovo/            The Kosovo War
  journeys/
    1271-marco-polo/        The Journey of Marco Polo
    629-xuanzang/           The Pilgrimage of Xuanzang
    1325-ibn-battuta/       The Travels of Ibn Battuta
    1405-zheng-he/          The Voyages of Zheng He
    odyssey/                The Odyssey
  fictional/
    continents/             Battle for the Continents
    castle-grauwacht/       The Storming of Greywatch
    war-of-the-moons/       War of the Moons
    privateer-isles/        The Privateer Isles
    dragon-winter/          Dragon Winter
    realm-under-the-mountain/ The Realm under the Mountain
    random-world/           Random World, a new one for every game
  check.py                  checks every scenario
```

`historic/` is what happened, `journeys/` are travels told on a map whose lands are dealt (the Odyssey
is a legend, and its film says so), `fictional/` is made up. The film of a fictional scenario
begins by saying so.

## Inside a scenario

```
scenario.json     powers, colours, territory groups, who holds what with how many armies
SOURCES.md        historical sources and image rights
source/           written by hand
  map.json        where the territories lie, their borders and sea routes, rivers, cities, with reasons
  dossier.md      the facts in depth, and what research disputes
  drawing.json    an invented map as it was drawn: coasts, heights, walls, what stands there
  pictures.json   how its pictures were set up in the game's own graphics
  idea.md         what the invented map is about
generator/        only where chance draws the map: see "A map drawn by chance"
text/<lang>.json  every word the player reads, under an id: film.1.title, power.rom.name
film/
  direction.json  camera, marches, battles, names, scene by scene; drawn live, there are no video files
audio/
  voice/<lang>/   the narrator, one file per scene, with the time of every word
images/           the paintings
models/           its own pieces, where it has any, as GLB, each with a -low version
build/            worked out from the above: never change it by hand
  map.json        the board cell by cell
  rules.txt       the same for the rules engine
  ground/         coast, heights and relief
  preview.webp    the map as it looks in the game
```

Three things hold everywhere:

- **Every fact stands in one place.** Armies are in `scenario.json`, borders in `source/map.json`, words in `text/`.
- **Files refer to each other by id**, never by number or by a German word. A text can be corrected in one language
  without touching the others.
- **`build/` can be thrown away.** It is here so that the game need not compute it.

## A map drawn by chance

`fictional/random-world` has no fixed map. `scenario.json` says so (`random`), and `generator/` holds what makes one:

```
wild.py           a seed ─▶ coasts, heights, rivers, climate, territories, groups, sea routes (Python, no packages)
tongues.py        the invented names, in three languages' letters; words/places.txt: what is never a name
worlds.py         how the game's server draws worlds ahead and keeps each one for as long as a game is played on it
relief.js         how the page reads the heights of a world
anywhere.js       how the one film is laid over any world: territories by their place in the list, camera and battle by theirs on the board
```

`python3 generator/wild.py <seed>` draws one. `scenario.json`, `source/map.json`, `build/` and the names in `text/` are one world
as the example: the one on the cover and in the film. It was drawn once and stays; the generator has changed since, so its
seed (`random.example`) leads to another world today. That is why a game stores its world and never draws it again.

## Shared or its own

A scenario brings only what differs. The game looks in the scenario first and falls
back to the shared set, piece by piece, under the same file name:

```
scenarios/historic/218bc-hannibal/models/units/rider.glb     used if present
assets/models/units/rider.glb                                otherwise
```

So Hannibal can have elephants and 1914 its guns, while a new scenario is playable
without a single model of its own. Player colours are applied by the game: the
material `team` takes them, `own` stays as painted.

## Rules

- A new scenario is a new folder: no list in the code has to be edited.
- The folder name is `<year>-<place or name>`, lower case, `bc` after the year where needed.
- A folder name never changes once games have been played on it.
- No picture, sound or text without its origin in `SOURCES.md`.

## State

All twenty-six scenarios of the running game are here and whole (`python3 scenarios/check.py`). The running game still
reads them from the old repository; until it moves, changes are made there and exported to here.

Music and sounds are code, not files: `assets/sound/`.
