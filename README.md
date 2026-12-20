<a href="https://kaiserfall.com"><img src="docs/menu.webp" alt="Kaiserfall: the title screen, a castle on an old chart" width="100%"></a>

# Kaiserfall

**Conquer the world: a strategy board game for the browser, free, no install.**

### [▶ Play now at kaiserfall.com](https://kaiserfall.com)

- ⚔️ **Classic territory conquest:** place armies, roll the dice, hold continents, trade cards
- 📜 **20 historical scenarios,** wars and great journeys from Mesopotamia to Vietnam, each with its powers, its start and a narrated film
- 🐉 **Fantasy maps and new worlds:** a castle, pirates, dragons, space, and a world drawn by chance for every table
- 🤖 **Six computer opponents,** each its own small neural net, from Pip for beginners to Zero for the best
- 👥 **With friends:** one link, live or by field post (a turn when you have time), teams and alliances
- 🌍 **English, Deutsch, 日本語,** on a phone or a large screen

<a href="https://kaiserfall.com"><img src="docs/game.webp" alt="A game of Kaiserfall: Napoleon's Europe, six powers, the film beside the map" width="100%"></a>

## Made with AI, held to the sources

The scenarios are written with AI and make no claim to historical perfection. But every claim has sources, two where they exist, and every scenario was checked twice by agents that did not write it. What is disputed is told as disputed, legend is called legend, fiction is called fiction. Found a mistake? [Open an issue](https://github.com/chriopter/kaiserfall/issues) and name a source.

## Under the hood

- **One rules core in Rust,** compiled to WebAssembly for the browser and run natively by the server, which judges every move and rolls the dice
- **Opponents:** small MLPs trained by self-play on our own maps; in a game they only look, they never search ahead
- **Browser:** plain JavaScript modules and Three.js; the sound is synthesized in the page
- **Server:** Python standard library and SQLite, accounts with passkeys

Pictures and recordings come from open collections, the narration is recorded with ElevenLabs. Sources: [pictures and films](web/static/story/quellen.md), [sounds](web/static/sfx/shots/QUELLEN.md).
