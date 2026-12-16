# Kaiserfall

A strategy game of conquest in the browser: https://kaiserfall.com

This repository holds its scenarios: maps, films, narration, pieces, texts and sources.
See [`scenarios/README.md`](scenarios/README.md) for how they are built.

## How the game is built

It computes in Rust and draws with plain web technology. No framework, no build step for the pages.

| Layer | What it does | Tech |
|---|---|---|
| **Pages** | lobby, table, cards, chat, in English, German and Japanese | HTML, CSS, JavaScript modules |
| **Board** | land, sea, armies, battles, the zoom down to the ground | three.js on WebGL 2, shaders in GLSL |
| **Films** | each scenario's story, told on a map | JavaScript, recorded narration (ElevenLabs) |
| **Rules core** | rules, dice, cards, replays: one core for browser and server | Rust, in the browser as WebAssembly |
| **Opponents** | Pip, Juno, Rook, Nova, Atlas and Zero decide in about a millisecond | small neural networks (MLP), run by the rules core |
| **Training** | the six play each other day and night and learn from it | Rust |
| **Referee** | checks every move; in new games it rolls the dice, so nobody can look ahead | the same Rust core, beside the server |
| **Server** | rooms, accounts, passkeys, invitations, random worlds | Python, standard library plus WebAuthn |
| **Storage** | rooms, moves, finished games | SQLite |
| **Hosting** | runs it all | Docker, Cloudflare Tunnel |
| **Scenarios** | this repository: maps, films, sources | JSON, Markdown, WebP, MP3 |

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
