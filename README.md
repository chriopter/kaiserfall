<a href="https://kaiserfall.com"><img src="docs/menu.webp" alt="Kaiserfall: the title screen, a castle on an old chart" width="100%"></a>

# Kaiserfall

**Conquer the world: a strategy board game for the browser, free, no install.**

### [▶ Play now at kaiserfall.com](https://kaiserfall.com)

- ⚔️ **Classic conquest:** armies, dice, continents, cards
- 📜 **20 historical scenarios:** wars and journeys, Mesopotamia to Vietnam, narrated films
- 🐉 **Fantasy maps:** castle, pirates, dragons, space, a new random world every game
- 🤖 **Six AI opponents:** small neural nets, beginner to expert
- 👥 **Multiplayer:** invite link, live or turn by turn, teams
- 🌍 **English, Deutsch, 日本語:** phone or desktop

<a href="https://kaiserfall.com"><img src="docs/game.webp" alt="A game of Kaiserfall: Napoleon's Europe, six powers, the film beside the map" width="100%"></a>

## Under the hood

- 🦀 **Rust core:** WebAssembly in the browser, native on the server, which judges every move and rolls the dice
- 🧠 **Opponents:** small MLPs, self-play training, no search at play time
- 🎨 **Browser:** plain JavaScript, Three.js, synthesized sound
- 🗄️ **Server:** Python standard library, SQLite, passkeys

## History, sourced

Scenarios written with AI, every fact sourced and double-checked, sources per scenario in `web/static/story/<scenario>/quellen.md`. Found a mistake? [Open an issue](https://github.com/chriopter/kaiserfall/issues).

## About / License

- 📄 Code and game content: [MIT](LICENSE)
- 🖼️ Pictures and sounds: open licenses of their own, listed in [CREDITS](web/static/story/CREDITS.md) and [sounds](web/static/sfx/shots/QUELLEN.md)
- 🎙️ Narration recorded with ElevenLabs
