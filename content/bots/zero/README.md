# Zero, the one who thinks ahead

His net: `zero-6.net`, sha256 `557cc5c36ca6ce3c732445822247414399fd195a4a4cd355f33041ff5da16a4d` (2026-12-25, `../README.md`): halfway between `zero-5` and what it learnt further. No rule: always the best choice.

- Alone among `zero-5`: 1.15 ± 0.02 of an even share; three against three 1.35.

`zero-5`, sha256 `f171d90f996c02181a2d54bc24a28c55dc74535e74f9ff2cb428f698d0fde7ec`. No rule: always the best choice.

| net | begins as | learnt on | against |
|---|---|---|---|
| `zero-3` | a net from nothing that first copied our older Zero, then played on by itself | our 25 maps, worlds drawn by chance (`server/wild.py`) | itself, its own past, our other nets |
| `zero-4` | `zero-3`, with ears for who moves when (`core/src/mind.rs` `table`) | the same | itself, its own past, `atlas-3`, `nova-4`, `rook-6` |
| `zero-5` | `zero-4`, with ears for the hunt, the gates and the front (`core/src/mind.rs` `hunt`), which count nothing at first | our 25 maps (four tables in five), worlds drawn by chance, large worlds made of two such (71 to 78 lands); every room option drawn | itself, its own past, `atlas-3`, `nova-4`, `rook-6`, `zero-3` |

`zero-5`, in full:

- 300 million decisions, `bollwerk-train play` with `WIDE=1 ROOMS=1 RATE=0.0003 BATCH=40000 SEEN=300`, three threads, on 2026-12-17.
- The trainer's room options and the large worlds (`src/learn.rs`) are kept on the branch `liga`; the browser's core needs only `hunt`.
- Earlier trials with other programs and other people's maps were set aside: nothing of theirs is in this net, neither weights nor games.

Older: `zero-5`, `zero-3`, `zero-4`, and `zero-2` (the Zero of older games: a council of `atlas-2`, `rat-3` and `nova` that plays every turn through first,
`core/src/council.rs`), `zero` (`../archive/`).
