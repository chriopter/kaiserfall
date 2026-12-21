# Where Zero's nets come from

Every net here has learnt from our own games only. What it has seen while learning is written down before it gets a slot.

| net | begins as | learnt on | against |
|---|---|---|---|
| `zero-3` | a net from nothing that first copied our older Zero, then played on by itself | our 25 maps, worlds drawn by chance (`server/wild.py`) | itself, its own past, our other nets |
| `zero-4` | `zero-3`, with ears for who moves when (`src/mind.rs` `table`) | the same | itself, its own past, `atlas-3`, `nova-4`, `rook-6` |
| `zero-5` | `zero-4`, with ears for the hunt, the gates and the front (`src/mind.rs` `hunt`), which count nothing at first | our 25 maps (four tables in five), worlds drawn by chance, large worlds made of two such (71 to 78 lands); every room option drawn | itself, its own past, `atlas-3`, `nova-4`, `rook-6`, `zero-3` |
| `atlas-4`, `nova-5`, `rook-7`, `pip-6` | `atlas-3`, `nova-4`, `rook-6`, `pip-5` without their rule, with ears for all `zero-5` hears (`ahead`, `table`, `hunt`), which count nothing at first; each keeps the size of his layers | as `zero-5` | itself, its own past, `zero-5`, `atlas-3`, `nova-4`, `rook-6`, `juno-5`, `pip-5` (these with their rules) |

`zero-5`, in full:

- 300 million decisions, `bollwerk-train play` with `WIDE=1 ROOMS=1 RATE=0.0003 BATCH=40000 SEEN=300`, three threads, on 2026-12-17.
- The trainer ran in a container that had only our maps, our nets and the program; no other programs at the table, no maps of others.
- The trainer's room options and the large worlds (`src/learn.rs`) are kept on the branch `liga`; the browser's core needs only `hunt`.
- `web/static/nets/zero-5.net`, sha256 `f171d90f996c02181a2d54bc24a28c55dc74535e74f9ff2cb428f698d0fde7ec`.
- The last state is the net. None is picked from the states on the way, so no measurement chooses it.
- Earlier trials with other programs and other people's maps were set aside: nothing of theirs is in this net, neither weights nor games.
- Other programs and other people's maps are for the last examination only, after the learning has ended.
- Some ideas for what to look at (an enemy worth his cards, the gates of a continent) came from watching how other programs play. No code of theirs was taken.

`atlas-4`, `nova-5`, `rook-7`, `pip-6`, in full:

- Each began as his older net with its rule taken off (`0 50 50 0 0 0`) and learnt alone, `bollwerk-train play` with `WIDE=1 ROOMS=1 RATE=0.0003 BATCH=15000`,
  one thread each, on 2026-12-19: `SEEN=120` (atlas, nova), `100` (rook), `80` (pip) million decisions. The trainer was built from the branch `liga` as for `zero-5`,
  sha256 `b9f8fd2f5d02ebd5c7d088d99980a603416ce11bb504cbcd6458f1b9240e24fb`; its container had only our maps, our nets and the program.
- The last state is the net; then only the rule was fitted, as `tools/fit.sh` does (`bollwerk-gentle fit`, 2400 games a step, our 25 maps and 24 worlds drawn
  by chance), each to his `plain` as before. So that each is at least as strong as his older net at that aim, the rule's `bold` was chosen by measuring, the
  rest of it is as before: atlas 30 (was 100), rook 40 (was 75), pip 60 (was 30). With the old `bold` each was weaker than his older net (atlas 0.90,
  rook 1.01 with duels at 0.91, pip 0.71 of an even share).
- Measured with seeds of their own (`bollwerk-rate`), the new one alone among his older one at every step of the bonuses, two to six players, two
  sides and wars, 400 games a cell (pip 300), wins against an even share: atlas-4 1.17 ± 0.02, nova-5 1.07 ± 0.02, rook-7 1.05 ± 0.02, pip-6 1.14 ± 0.02.
- `juno` learnt the same way (80 million), but no rule was found that keeps her aim and her character and is as strong as `juno-5`: she stays `juno-5`.
- `atlas-4.net` sha256 `8c54b46508674c0c34006d453a4592c714a99b0d16861059ef34b419c9c15127`, `nova-5.net` `8d8938899dfa541f76d5098bf025622fd9bff7bfdd948bcd41602688a2ae8c44`,
  `rook-7.net` `8390188bc74e480e95b38ee55decfaa62354ddfec4a3024f80afcb5047da4976`, `pip-6.net` `42896f9edb9308db76ef5b5bb43814b1ab678e8e239eb25d1344e4cf652e1a80`.
- Nothing of other programs or other people's maps is in them, neither in learning nor in measuring.

`juno-6`, `nova-6`, `rook-8`, `pip-7`: the same weights as `juno-5`, `nova-5`, `rook-7`, `pip-6`, nothing learnt anew; their rule holds a character
beside the misses (`src/net.rs` `Rule`, four more numbers in the head; older nets have none and play on to the bit). It wears off as the rest of the rule.

| net | character | in the head | measured, old net → new (8000 games alone among the six of 2026-12-19, every kind of table) |
|---|---|---|---|
| `juno-6` | begins no attack under 1.5 to 1 | `shy 15`, misses 136 (were 152) | attacks begun under 1.5:1 7.1 % → 1.2 %, under 2:1 10.1 % → 4.5 % |
| `nova-6` | likes to break an enemy's whole continent: +1.5 to such an attack's score | `wreck 1500`, misses 480 (496) | where she could break one, she did 34 % → 45 % |
| `rook-8` | likes the continent he is taking (attacks) and the ones he holds (armies): +1 | `wall 1000`, misses 159 (183) | armies put in a continent of his own 17.6 % → 24.4 %, continents held 0.99 → 1.08 |
| `pip-7` | after a conquest all march in, the border forgotten | `rush 1`, misses 527 as before | all marched in where the land stayed a front 74 % → 100 % |

- The misses fitted as `tools/fit.sh` does (`bollwerk-gentle fit`, 4800 games a step, our 25 maps and 24 worlds drawn by chance); `pip-7` keeps `pip-6`'s, which
  meets his aim with the character too. Measured with `bollwerk-gentle` (9600 games), the plain player wins: juno-6 84.9 % (juno-5 87.3), nova-6 19.4 (19.8),
  rook-8 57.5 (56.6), pip-7 95.1 (94.7); who plays for fun: pip-7 18.5 % (19.0).
- Each new one alone among his older one (`bollwerk-manner grid`: every step of the bonuses, two to six players, two sides and wars, 600 games a cell, two rows
  of seeds), wins against an even share: juno-6 1.01 and 1.04, nova-6 1.00 and 1.04, rook-8 1.12 and 1.09, pip-7 0.97 and 1.01 (± 0.017 each).
- Set aside: Juno at 2 to 1 (0.82 to 0.87 of juno-5), Juno without the turns she sits still (`idle` 0 to 150, which `shy` was to replace: 0.71 to 0.80), Juno's net
  learnt anew (0.68), Nova at +2 and +3 (0.95), Rook with armies in his continents alone (0.95), Pip with fewer misses (harder for who plays for fun: 16 %).
- The order stays: duels and tables of four, Zero > Atlas > Nova > Rook > Juno > Pip (`bollwerk-rate`, growth 102 and 101).
- `juno-6.net` sha256 `b3e0561cd78de597ae8c962469989ad154c24c9fc9d8290f248751df77e2546c`, `nova-6.net` `413bf89c10b744826b87e138c8ed09b05d04589d2b7ab7945577a6b94eb7c6c6`,
  `rook-8.net` `7eb57a1082e48752c425e816c1a0441bab0df47487c0164c11acead18fb90952`, `pip-7.net` `843c31803f0d53c2bf7faea3bb28044436cc0fbdc6c1b7553e1e898641d5930c`.
