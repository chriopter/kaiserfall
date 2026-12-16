# Kaiserfall

A strategy game of conquest in the browser: https://kaiserfall.com

This repository holds its scenarios: maps, films, narration, pieces, texts and sources.
See [`scenarios/README.md`](scenarios/README.md) for how they are built.

## How the game is built

Rust computes, the web draws.

| Layer | What it does | Tech |
|---|---|---|
| **Scenarios** | maps, films and their sources: this repository | JSON, Markdown |
| **Interface** | lobby, cards, films | HTML, CSS, JavaScript |
| **Graphics** | land, sea, armies, battles | three.js, WebGL |
| **Core** | rules, dice and the six opponents, the same in browser and server | Rust, WebAssembly |
| **Server** | rooms, accounts, saved games | Python, SQLite |

## Made with AI, held to the sources

These scenarios are developed with artificial intelligence. **They make no claim to historical
perfection.** Mistakes are possible, and a map for a game has to simplify.

**But the standard is high, and the work shows its evidence:**

- **Every claim has sources.** Primary sources in scholarly editions, museums, archives and
  universities come first, encyclopedias after them. Wikipedia is a way to find sources, not one.
- **Two independent sources per claim** are the rule. Where only one exists, the notes say so.
- **Everything is checked twice by agents that did not write it.** One looks for evidence of its own
  before it opens the sources given. A second, on another model, checks the weightiest claims
  again and settles every difference at the source.
- **What is disputed is told as disputed.** What cannot be proved goes.
- **Victims and crimes are named.** War, slavery and persecution are told soberly, without heroes
  and without any side's propaganda.
- **Legend is called legend, fiction is called fiction,** in the first sentence of the film.

How far each scenario has come:

| Scenario | Sources | Check A | Check B |
|---|---|---|---|
| The First World War | yes | done | done |
| Hannibal's War | yes | done | done |
| The Peloponnesian War | yes | done | done |
| The Fall of Assyria | yes | done | done |
| The Mongol Conquests | yes | done | done |
| The War for the Continent | yes | done | done |
| The Napoleonic Wars | yes | done | done |
| The American Civil War | yes | done | done |
| The Peasants' War | yes | done | done |
| The Imjin War | yes | done | done |
| The Thirty Years' War | yes | done | done |
| The Second World War in Europe | yes | done | done |
| The Vietnam War | yes | done | done |
| The Kosovo War | yes | done | done |
| The Pilgrimage of Xuanzang | yes | done | done |
| The Journey of Marco Polo | yes | done | done |
| The Travels of Ibn Battuta | yes | done | done |
| The Voyages of Zheng He | yes | done | done |
| The Odyssey (legend) | yes | done | done |
| Battle for the Continents | fictional | – | – |
| The Storming of Greywatch | fictional | – | – |
| War of the Moons | fictional | – | – |
| The Privateer Isles | fictional | – | – |
| Dragon Winter | fictional | – | – |
| The Realm under the Mountain | fictional | – | – |
| Random World | fictional | – | – |

The lists of single claims follow once every source in them has its exact address; some still lack it.

Found a mistake? Please open an issue and name a source. That is the best help there is.
