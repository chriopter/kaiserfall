# Scenarios

One folder per scenario. It holds everything that belongs to that scenario alone;
what all of them share lives in `assets/` at the top of the repository.

```
scenarios/
  historic/
    1914-world/             The First World War
    218bc-hannibal/         Hannibal's War
    626bc-assyria/          The Fall of Assyria
    1754-north-america/     The War for the Continent
  fictional/
    continents/             Battle for the Continents
  check.py                  checks every scenario
```

`historic/` is what happened, `fictional/` is made up. The film of a fictional scenario
begins by saying so.

## Inside a scenario

```
scenario.json     title, years, powers, colours, territory groups, starting positions
map/
  map.json        the board: territories, borders, sea routes, rivers, cities
  rules.txt       the same for the rules engine
  spec.json       the historian's draft the board was made from
  dossier.md      the facts in depth, and what research disputes
  ground/         coast and heights: coast, near, far
film/
  script.json     the scenes and their sentences
  direction.json  camera, marches, battles, names; the film is drawn live, there are no video files
  briefing.json   how things stand at the start, facts for between the rounds, how it ended
  relief.*        the land the film plays on
models/           its own pieces, where it has any, as GLB, each with a -low version:
  units/          soldier, rider, gun, ships
  buildings/      fort
audio/
  voice/<lang>/   the narrator, one file per scene, with the time of every word
images/           paintings, pictures of the map
text/<lang>.json  every word the player reads: the German text is the key
SOURCES.md        historical sources and image rights
```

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

All five scenarios are here and whole (`python3 scenarios/check.py`). The running game still
reads them from the old repository; until it moves, changes are made there and exported to here.

Open: a Japanese narrator, own sounds and music as files.
