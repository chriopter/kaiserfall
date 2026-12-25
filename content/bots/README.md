# The computer players

Each of the six lives in one folder, `content/bots/<id>/` (`pip`, `juno`, `rook`, `nova`, `atlas`, `zero`), with the same few files:

```
content/bots/rook/
  bot.js         who he is: id, his net's name, strength (plain, level), icon, trait, title and description in German,
                 the same words in English and Japanese (words), his portrait (face); no imports: the site, the tests and the tools read it as it is
  rook-9.net     his current net, named as its slot (web/static/site/bots.js SLOTS), the only net in his folder
  banter.json    what he says while he plays alone against somebody (web/static/gfx/banter.js)
  README.md      where his net comes from: what it learnt, how it was measured, its SHA-256
content/bots/archive/   the older nets and the ones of no player (A, B, rat-*, zero-2 …): rooms the server does not lead still play with them,
                        recorded games are played again with them, and `nova` stands in for people who are away
```

The site keeps its addresses; `tools/content.py` makes them links into these folders (`/bots/<id>/`, `/bots/banter/<id>.json`,
`/nets/<net>.net`); the server allows them (`server/server.py` resolve), the containers mount `content/` at `/content`.

Rules:

- A net is never replaced and never changed. A computer player's turn is recorded as one command (`bot`), not as its single moves: whoever plays
  it again needs the very net it was played with. That is every page that joins a room the server does not lead, and every recorded game
  (`tools/games.py check`). A room the server leads goes on from its saved state, and with the current nets once somebody comes back
  after nobody was there for 30 minutes (`server/server.py` renew: each player to his own current net, `bot.js`); the table `swaps` says after which
  step, so its record needs the old net and the new one. A better net is a new file in a new slot
  (`tools/candidate.sh`, `tools/fit.sh`): `bot.js` names it, the one before moves to `archive/`, and `SLOTS` (web/static/site/bots.js) gets it at its end.
  `core/wasm/status.py` stamps the bundle, `tests/game_check.mjs` and `tests/brain_check.mjs` read every net.
- His words: German in `bot.js`, their English and Japanese beside them in `words` (`tests/lang_check.mjs`). How hard he is: `tools/fit.sh`.
  What draws him to an attack (the CPU Coach): `tools/coach_drives.mjs` ─▶ `web/static/training/drives.json`.

## Where the nets come from

Every net here has learnt from our own games only. What it has seen while learning is written down before it gets a slot; each player's
README says it of his own. What holds for all of them:

- The trainer ran in a container that had only our maps, our nets and the program; no other programs at the table, no maps of others.
- The last state is the net. None is picked from the states on the way, so no measurement chooses it.
- Nothing of other programs or other people's maps is in them, neither in learning nor in measuring; those are for the last examination only,
  after the learning has ended. Some ideas for what to look at (an enemy worth his cards, the gates of a continent) came from watching how
  other programs play. No code of theirs was taken.

2026-12-19, `atlas-4`, `nova-5`, `rook-7`, `pip-6`: each began as his older net with its rule taken off (`0 50 50 0 0 0`), with ears for all
`zero-5` hears (`ahead`, `table`, `hunt`), which count nothing at first, each keeping the size of his layers, and learnt alone on what `zero-5`
learnt on, against itself, its own past, `zero-5`, `atlas-3`, `nova-4`, `rook-6`, `juno-5`, `pip-5` (these with their rules): `bollwerk-train play`
with `WIDE=1 ROOMS=1 RATE=0.0003 BATCH=15000`, one thread each. The trainer was built from the branch `liga` as for `zero-5`, sha256
`b9f8fd2f5d02ebd5c7d088d99980a603416ce11bb504cbcd6458f1b9240e24fb`. Then only the rule was fitted, as `tools/fit.sh` does (`bollwerk-gentle fit`,
2400 games a step, our 25 maps and 24 worlds drawn by chance), each to his `plain` as before; so that each is at least as strong as his older net
at that aim, the rule's `bold` was chosen by measuring, the rest of it is as before. Measured with seeds of their own (`bollwerk-rate`), the new one
alone among his older one at every step of the bonuses, two to six players, two sides and wars, 400 games a cell (pip 300).

2026-12-20, `juno-6`, `nova-6`, `rook-8`, `pip-7`: the same weights as `juno-5`, `nova-5`, `rook-7`, `pip-6`, nothing learnt anew; their rule
holds a character beside the misses (`core/src/net.rs` `Rule`, four more numbers in the head; older nets have none and play on to the bit). It
wears off as the rest of the rule. The misses fitted as `tools/fit.sh` does (`bollwerk-gentle fit`, 4800 games a step, our 25 maps and 24 worlds
drawn by chance). The character measured with 8000 games alone among the six of 2026-12-19, every kind of table; how hard with `bollwerk-gentle`
(9600 games); each new one alone among his older one with `bollwerk-manner grid` (every step of the bonuses, two to six players, two sides and
wars, 600 games a cell, two rows of seeds), wins against an even share ± 0.017. The order stays: duels and tables of four,
Zero > Atlas > Nova > Rook > Juno > Pip (`bollwerk-rate`, growth 102 and 101).

2026-12-24 and 25, `juno-7`, `rook-9`, `nova-7`, `atlas-5`, `zero-6`: each learnt on from the net before, on all 40 maps of today (the fourteen new ones among them) and 24
worlds drawn by chance. The tables came from the walk (`core/src/learn.rs` `walk`): every map, dealt or as the war began, with every number of players, every
way to divide them into teams, every growth, every growth of the armies for lands and every row of cards; who begins is drawn. `bollwerk-train play`, three threads
each, `SPREAD=0.006 RATE=0.0003`, 40 to 120 minutes; `juno`, `rook` and `zero` a second time with three tables in ten a duel (`DUELS=0.3`), since the walk alone had cost
them duels. What had learnt was much better in teams and a little worse in duels or at full tables; so the net of the site is the mean of the old weights and the new
ones, half and half, which is at least as good as the old one at nearly every kind of table. The rule knows one thing more, `reap` (`core/src/net.rs`): one land is missing to a
continent and enough armies stand beside it, then it is taken, whatever he misses otherwise; not for `pip`, and `zero` needs none. Then the misses were fitted so that each is as hard for the plain player
as the net before, measured over today's maps (4800 games). Alone among the older one, rules on, seeds of their own (`bollwerk-manner grid`, 360 games a cell).
The order stays: Zero > Atlas > Nova > Rook > Juno > Pip in duels and at tables of four (`bollwerk-rate`, 2000 games a pair).
