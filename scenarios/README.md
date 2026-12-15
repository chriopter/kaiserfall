# Scenarios

One folder per scenario. It holds everything that belongs to that scenario alone;
what all of them share (figures, castles, fonts, sounds) lives outside.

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
audio/<lang>/     the narrator: de, en, ja
images/           paintings, map picture, icon
text/<lang>.json  every word the player reads
SOURCES.md        historical sources and image rights
```

## Rules

- A new scenario is a new folder: no list in the code has to be edited.
- The folder name is `<year>-<place or name>`, lower case, `bc` after the year where needed.
- A folder name never changes once games have been played on it.
- No picture, sound or text without its origin in `SOURCES.md`.

## State

The folders are filled one by one when the current work on maps, languages and the
1914 starting positions is done. Until the move, the old repository remains the
source of the live site.
