# Kaiserfall

**Conquer the world: a strategy board game for the browser, free, no install.**

### [▶ Play now at kaiserfall.com](https://kaiserfall.com)

<a href="https://kaiserfall.com"><img src="docs/game.webp" alt="A game of Kaiserfall: Napoleon's Europe, six powers, the film beside the map" width="100%"></a>

- ⚔️ **Classic conquest:** armies, dice, continents, cards
- 📜 **20 historical scenarios:** wars and journeys, Mesopotamia to Vietnam, narrated films
- 🐉 **Fantasy maps:** castle, pirates, dragons, space, a new random world every game
- 🤖 **Six AI opponents:** small neural nets, beginner to expert
- 👥 **Multiplayer:** invite link, live or turn by turn, teams
- 🌍 **English, Deutsch, 日本語:** phone or desktop

<a href="https://kaiserfall.com"><img src="docs/menu.webp" alt="Kaiserfall: the title screen, a castle on an old chart" width="100%"></a>

## Under the hood

- 🦀 **Core:** one rules engine in Rust, WebAssembly in the browser, native on the server
- 🎮 **Game:** the board in Three.js, sound synthesized in the page
- 🌐 **Web:** title screen, tables, ranks and the CPU Coach in plain JavaScript
- 🗄️ **Server:** Python standard library and SQLite; judges every move and rolls the dice
- 🧠 **Opponents:** small MLPs, self-play training, no search at play time

<details>
<summary><b>Where everything lives</b></summary>

**🦀 Core** · `core/`

| Folder | What it does |
|---|---|
| `core/src/` | rules and dice (`lib.rs`), the opponents' nets (`mind.rs`, `net.rs`), training (`learn.rs`, `foresee.rs`) |
| `core/src/bin/` | referee for the server, the tournament, training and measuring |
| `core/wasm/` | builds the core for the browser and the referee |
| `core/land/` | the terrain, computed for the page (WebAssembly) |

**🎮 Game** · `web/static/`

| Folder | What it does |
|---|---|
| `game.js`, `engine.js`, `game-core.js` | the page's door to the core, which runs in a worker |
| `view.js`, `gfx/` | the 3D board: land, sea, armies, battles |
| `sfx/` | sound effects, music and ambience |
| `maps/` | the maps' loader, list and editions; each map's file and pictures are its scenario's (`content/scenarios/`) |
| `story/` | the films' player; each film is its scenario's |
| `tutorial/`, `lang/` | the tutorial; English, Deutsch, 日本語 |

**🌐 Web** · `web/static/`

| Folder | What it does |
|---|---|
| `index.html`, `lobby/` | title screen and the table before a game |
| `site/` | header, accounts, friends, rooms |
| `training/` | CPU Coach: the opponents thinking, live |
| `rank/`, `squad/`, `live/`, `replay/`, `profil/` | ranks, running games, recordings, profiles |

**🗄️ Server** · `server/`

| File | What it does |
|---|---|
| `server.py` | HTTP, rooms, games, SQLite (`schema/`) |
| `referee.py` | asks the Rust referee about every move |
| `worlds.py`, `wild*.py` | random worlds, every version frozen |
| `plugins/` | passkey accounts, friends |

**📜 Content and checks**

| Folder | What it does |
|---|---|
| `content/scenarios/<id>/` | one scenario, all of it: spec or drawing, dossier, sources, two independent checks, film, pictures and credits, narration, translations, the built map |
| `content/bots/<id>/` | one computer player: who he is in every language, his portrait, his current net and where it comes from, his banter; older nets in `content/bots/archive/` |
| `tools/` | builds maps, films, music, narration; deploys |
| `tests/` | rules, server, maps, films, languages, old games |

</details>

## History, sourced

Scenarios written with AI, every fact sourced and double-checked, sources per scenario in `content/scenarios/<scenario>/`. Found a mistake? [Open an issue](https://github.com/chriopter/kaiserfall/issues).

## About / License

- 📄 Code and game content: [MIT](LICENSE)
- 🖼️ Pictures and sounds: open licenses of their own, listed in [CREDITS](web/static/story/CREDITS.md) and [sounds](web/static/sfx/shots/QUELLEN.md)
- 🎙️ Narration recorded with ElevenLabs
