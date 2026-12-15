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
```

`historic/` is the first collection. Others can stand beside it later.

## Inside a scenario

```
scenario.json     title, years, powers, colours, starting positions
map/              territories, borders, coasts, relief
film/             script and camera as JSON; the film is drawn live, there are no video files
models/           its own pieces, where it has any:
  units/            soldier, rider, gun
  buildings/        castle, tower, town
  nature/           trees, rocks, ships
audio/
  voice/<lang>/     the narrator: de, en, ja
  sounds/           its own battle sounds and music, where it has any
images/           paintings, map picture, icon
text/<lang>.json  every word the player reads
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
without a single model of its own. Player colours are applied by the game: a model
marks the parts that take them.

## Rules

- A new scenario is a new folder: no list in the code has to be edited.
- The folder name is `<year>-<place or name>`, lower case, `bc` after the year where needed.
- A folder name never changes once games have been played on it.
- No picture, sound or text without its origin in `SOURCES.md`.

## State

The folders are filled one by one when the current work on maps, languages and the
1914 starting positions is done. Until the move, the old repository remains the
source of the live site.
