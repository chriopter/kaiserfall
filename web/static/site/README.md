# The site layer (`web/static/site/`) and its contracts

Everything of the site lives here and in one folder per page (`lobby/ live/ replay/ rank/ squad/ coach/ system/`),
served by `server/server.py` (standard library, SQLite in `data/bollwerk.db`). No framework, no build step.

| File | What |
|---|---|
| `menu.js`, `menu.css`, `sections.js` | shared header, game overlay and room notifications; Live includes history and Rank includes opponents |
| `room.js` | the game's transport to its room (below) |
| `recorder.js`, `recorder-core.js` | turns the running game into replay events and writes them into the room's log |
| `replaylogic.js` | the replay event format, `apply`, `Replay` (seek = step), `fromLog`, `describe` |
| `map2d.js` | a map as a flat picture (`maps/<id>.js`, exported `MAP`; `worldmap.js` stands in) |
| `site.js`, `site.css`, `chart.js`, `newroom.js` | shared helpers, the look, the line chart, the "Neues Spiel" dialog |

## Languages (`web/static/lang/`)

English (a first visitor's), German (the source's own words), Japanese. The German text stays in the code and is the key:

- in a script `$t\`Runde ${n}\`` (modules: `import { $t } from '/lang/t.js'`; classic scripts: `window.bollwerkLang.t`); a
  plural is `$t\`${n} {0|Partie|Partien}\``; `$t(text)` looks up data; `Spieler§viele` tells two equal words apart; `$name()`
  shows a stored name (those the server or a map made up are translated, people's own are not)
- in a page `data-t` on an element (its content), `data-t-attr="title,alt"`: the server translates them before it sends the page
- the words: `lang/ui.json`, `maps.json`, `rules.json`, `admin.json` (the operator's pages: `/lang.js?d=admin`),
  `story-<map>.json`: `{German: [English, Japanese]}`; `"="`: the German word is right there too
- a film's sentences (`story/<map>/film.json`): each entry keeps the number of sentences and stays short enough for one breath
  (180 characters, 100 in Japanese), for the direction hangs on them; the voice is picked per language in `story/voice.js`
- numbers and dates: `num`, `date`, `ago`, `lasts` of `lang/t.js`
- never translated: what goes into the rules' text, a room's config, log or chat (`tests/lang_game.mjs`)
- after a change: `node tests/lang_check.mjs` (`--missing` lists what is to translate)

The game's name: `GAME` in `lang/runtime.js`, one line, for scripts and (read by the server) pages, in every language. Keys and
translations go on writing "Bollwerk"; a script shows the name as `$t\`Bollwerk\``, a page with `data-t`.

The choice: the cookie `bw_lang`; with an account also `accounts.lang`, which wins at a login (`site/account.js` follow).

## Rooms: the model

**New rooms with people in them are led by the server** (`config.led`, server.py "led rooms", page: `led.js`): it deals, rolls the
dice and plays the computers and whoever stands in for somebody away. A player sends wishes (`RoomClient.act`: `POST …/act {batch, n,
base, list: [{k, a}]}`), the answer and the log bring steps: `cmd` entries `{n, k, q, ev, core, f}`, `core` being the state with every
hand, the deck and the chance blanked; `hand` is added for the reader's own seat alone. No host, no snapshots, no restore: a step is
on disk before anybody hears of it. The rest of this section is the older way, which rooms begun before go on with.

The server keeps, per room, **one ordered log** and relays it. The rules run in every client (lockstep) and, for rooms with
people in them, on the server: its referee (`server/referee.py`, the same Rust core as a program of its own) plays every command
before it is written. Against the rules, or another state hash than the sender's: `409 refused`, nothing is written, the page
goes back to the room's state (`game-core.js` flush). The events, whose turn it is and who has won are the server's word there;
events a client sends are left out. A room is the unit of Lobby, Live, Replay, Rank and Squad; afterwards the same room is the replay.

- room: `id` (6 characters, the number people pass on), `num` (running number), `kind` (`live` | `turn` | `bots`),
  `map`, `mode` (`random` | `scenario`), `rules`, `seed`, `state` (`waiting` | `running` | `paused` | `finished`),
  `host` (the seat that plays the computer seats: the lowest-numbered present human), `turn` `{seat, since}`,
  `seats: [{seat, kind: human | builtin | net…, name, color, present, last_seen, open}]`, `watchers`.
- a room's `id` is its name and its address: `<adjective>-<noun>-<three digits>`, German, ASCII (`goldene-gans-913`,
  `server/words/`): `https://…/goldene-gans-913` serves the game page (`spiel.html`), `/goldene-gans-913/replay?t=<seq>`
  its recording at a moment. Rooms from before 2026-10-02 keep their six-character ids under `/spiel.html?room=<id>`.
- a human seat has a **join code** (long, random; the server stores only its SHA-256), needed exactly once: the
  invitation is `/<name>#p=<code>` (the fragment is sent to no server and is in no referrer). `fromUrl()` takes it out
  of the address bar, `joinRoom(id, code)` gets a **seat cookie** back (`s_<name>`: a random token, the server keeps
  its hash; `HttpOnly`, `Secure`, `SameSite=Lax`, a year, sent to `/api/rooms` only). From then on the plain address
  is enough in that browser: `joinRoom(id)` seats it. The creator's browser gets its cookie when the room is made.
  A seat linked to an account (the accounts plug-in) needs neither. Without cookie, code or account: an observer.
- requests that change something and are authenticated by a cookie must carry `X-Bollwerk: 1` and, when the browser
  names it, our own `Origin` (`room.js` and `site.js` send the header on everything). A code in the body needs neither.
- presence: a player's heartbeat every 10 s; silent for 30 s = left. Joins, leaves, host changes, pause and resume
  become `system` entries. No human present: `paused`, the room simply waits (kind `turn`: that is the normal case).

### Log entries

`{seq, seat, kind, t, data}`; `seq` counts from 0 without gaps, `t` is the server's clock (unix ms).

| kind | seat | data | written by |
|---|---|---|---|
| `cmd` | the seat the command is for | opaque JSON (what the core's action interface takes), at most 2 KB | that seat's player; a computer seat's: the host |
| `event` | the writer | one replay event (see `replaylogic.js`: `snap place trade attack fortify phase turn elim over set cards log`), validated field by field | the host only (so there is one writer); the first event of a room is a `snap` |
| `chat` | the writer | `{name, text}`: plain text, cleaned, at most 300 characters; a hidden one `{name, text: '', hidden: 1}` | a seated player (never a spectator; bots rooms have none); 5 at once, then one every 2 s per seat |
| `system` | null | `{type: join | leave | host | pause | resume | hide, seat?, name?, reason?, seq?}` | the server (`hide`: the chat message at `seq` was taken away by the room's creator or the admin) |

Snapshots are apart from the log: `{seq, hash, blob}` = the core's serialized state after the entries below `seq`
(`blob` opaque text, at most 200 KB; the newest three are kept). The first snapshot at a seq stands; a later one with
another hash gets `match: false` (the clients have diverged).

### What is on disk when: `persisted`, `boot`, restore

The server writes rarely (the disk is shared): a room with a human seat every 30 s, machine-only games every 5 min,
rare things (a room is made, a seat claimed) at once; an idle server writes nothing. Everyone is
served from memory at once; only the disk lags. Every answer about a room carries `boot` (this run of the server) and
`persisted` (the log's end that is on disk). Killed in between, the server comes back with a shorter log. `room.js`
handles it: each client keeps the entries from `persisted` on; when `boot` changes and the server's `end` is behind,
a seated client sends `POST …/log {code, restore: true, base, entries: [{seq, seat, kind, t, data}]}` (accepted for
15 minutes after a start, contiguous from the server's end, any kind and seat, the original order). If nobody can
(only spectators were there), `onReset({end})` fires: build the state anew from a fresh join. What is lost for good:
at most 30 s of a room whose every player closed the page in exactly those seconds.

### `base`: when a command is refused

A batch that contains a `cmd` is refused (`409 stale base`) when a `cmd` exists at or after `base`, i.e. when the
sender had not seen every command. `event` and `system` entries after `base` do not count (they change nothing in
the rules), so the recorder's events never make a player's command fail. `batch` (a number that only grows per seat)
makes a resent batch harmless.

## `room.js`: what the game calls

```js
import { createRoom, joinRoom, claimSeat, send, snapshot, onEntries, onPresence, leave, status, fromUrl, summarize } from './site/room.js?v=9';

const { room, codes, you, url, replay } = await createRoom({ kind: 'live' | 'turn', map, mode, rules, seed?, name, seats: [{ kind: 'human', name?, open? }, { kind: 'builtin' }, …] });
const j = await joinRoom(id, code);     // code omitted: a spectator
// j = { role: 'player' | 'spectator', seat, config (the room's public facts), seed, snapshot: {seq, hash, blob} | null,
//       entries: [the log from the snapshot on], host }
onEntries(entries => …);                // every later entry, in seq order, exactly once, the own ones too
onPresence(({ state, host, present, turn, room }) => …);
onReset(({ end }) => …);                // rare: the server lost entries and nobody could hand them back; join again
const r = await send([{ kind: 'cmd', data }, { kind: 'cmd', seat: 2, data }]);   // seat: a computer seat, by the host
// r = { ok: true, end } | { ok: false, conflict: true, end } (the missing entries were delivered first: decide anew)
//   | { ok: false, finished: true } | { ok: false, refused: true, code, reason } (against the rules, says the server)
await snapshot(seq, hash, blob);        // -> { match, stored }; without blob: compare only
await sendChat('Guter Zug!');           // a chat entry {kind: 'chat', seat, data: {name, text}}: it comes back through onEntries
const history = await chatHistory();    // [{seq, seat, name, text, t, hidden}]
await hideChat(seq);                    // the room's creator (seat 0's human) or the admin; everyone gets {kind: 'system', data: {type: 'hide', seq}}
// for the game's chat box: window.bollwerk.chat = { send: sendChat, history: chatHistory, onMessage: cb => onEntries(es => es.filter(e => e.kind === 'chat').forEach(cb)) }
// Chat text is plain text everywhere: put it into the page with textContent, never as HTML, and do not turn it into links.
status();                               // { kind, state, turn, turnName, myTurn, waitingFor, host, text (the banner's words) }
summarize(entries, seat, room.id);      // "seit deinem letzten Zug": what the others did, and the replay link
await leave();
```

Rules for the game's side: apply a command only when it comes back through `onEntries` (the own ones too); build the
state from `snapshot` + `entries` at join; run the computer seats only while `host === seat`; dispatch
`window.dispatchEvent(new CustomEvent('bollwerk:action', {detail}))` for every state change and keep
`window.bollwerk.state` current: the recorder turns both into `event` entries (it also works from the state alone).
`fromUrl()` reads the room from the path (`/<name>`, or `?room=`) and the code from the fragment (`#p=`), once.

`bollwerk:action` details the recorder understands (others are ignored; whatever they leave untold the recorder's
diff of `window.bollwerk.state` adds):
`{type: 'newgame'}` · `{type: 'place', player, territory, n}` · `{type: 'trade', player, n}` ·
`{type: 'attack', player, from, to, attackDice: [..], defendDice: [..], lossA, lossD, conquered, moved}` ·
`{type: 'fortify', player, from, to, n}` · `{type: 'phase', player, phase}` · `{type: 'turn', player, turn}` ·
`{type: 'eliminated', player, by}` · `{type: 'over', winner}`.
`window.bollwerk` may carry `map`, `rules`, `seed`, `mode` for the room a legacy game gets made for it.

## A voice call in a room (signalling only)

```js
import { iceConfig, callJoin, callLeave, callMute, callSignal, onCallSignal, onCallPresence } from './site/room.js?v=9';
const { iceServers } = await iceConfig();          // public STUN servers; no TURN relay (see below)
onCallPresence(c => …);                            // {in: [seats], muted: [seats]} | null
onCallSignal((fromSeat, data) => …);               // data: {type: 'offer' | 'answer' | 'candidate' | 'hangup', …}
await callJoin();                                  // only after the player agreed: a peer-to-peer call shows his IP address to the others in it
await callSignal(toSeat, { type: 'offer', sdp }); await callMute(true); await callLeave();
```

The server relays these messages between seats that are both in the call, in memory only (at most 16 KB each, 80 at
once then 8 a second per seat, gone when delivered or after a minute): never in the database, the log or the replay.
Spectators neither send nor receive. A seat that leaves the room leaves the call. The log notes only that a call
began and ended (`system` `{type: 'call', state: 'start' | 'end'}`). No audio touches the server. Without a TURN relay
two players who both sit behind strict (symmetric) NATs will not connect; a relay would be a service of its own with
its own public UDP/TCP port (it cannot run through the Cloudflare tunnel) and credentials handed out by `/api/ice`.

## HTTP API (JSON; limits per client address; `server/server.py` has the table)

`POST /api/rooms` · `GET /api/rooms?state=&kind=&map=&limit=&before=` · `GET /api/rooms/<id>` ·
`POST /api/rooms/<id>/join {code} | {seat, name} | {}` · `GET /api/rooms/<id>/log?after=<seq>&wait=<0…20>&kinds=&v=` ·
`POST /api/rooms/<id>/log {code, base, batch, entries, tell?}` (`tell: true`: the answer has the `entries` from base on) · `POST|GET /api/rooms/<id>/snapshot` ·
`POST /api/rooms/<id>/presence {code, state: here | left}` · `POST /api/rooms/<id>/call` · `POST /api/rooms/<id>/chat/hide {seq}` · `GET /api/ice` · `POST /api/rooms/mine {rooms: [{id, code}]}` ·
`GET /api/lobby` · `GET /api/arena/recent` · `GET /api/arena/unusual?limit=&windows=` · `GET /api/rank` · `GET /api/pulse`

Admin sessions only: `/system/`, `/warroom/`, `/profil/?konten=1` and its user list.
New accounts are users. Grant/revoke by verified profile ID with `python3 tools/accounts.py admin <id> on|off`.
Admin (session or `X-Admin-Key`): `GET /api/status`, `GET /api/arena`, `GET /api/account/system` (metrics),
`POST /api/rooms/<id>/delete`.

The long poll: `wait` holds the request up to 20 s until an entry arrives. At most 80 readers wait at once (12 per
room, not counting those with a seat in it; 10 per client address); a reader over that gets its answer at once with
`"poll": 2000` and polls plainly. A reader that hangs up frees its place within about a second.

## The arena's ingest (kind `bots`, mass games)

Only on the **internal port** (`BOLLWERK_INTERNAL_PORT`, 8789 in the container; not published by compose, so neither
the host's loopback port nor the tunnel reaches it; another container on the compose network `web` does:
`http://web:8789`). Each request also needs: a loopback or private peer, **no** proxy header (`CF-Connecting-IP`,
`CF-Ray`, `X-Forwarded-For`, …: every request that came through the tunnel has them and cannot shed them) and
`X-Arena-Key: <.secrets/arena-key>` (`python3 tools/keys.py arena` makes the key and stores its hash).

| Request | Body | Answer |
|---|---|---|
| `POST /api/arena/rooms` | `{map, rules, mode?, seed, seats: [{kind, version?, name?, color?}]}` (2–8 seats, none human) | `{room, end: 0}`; the room is `bots`, `running` |
| `POST /api/arena/rooms/<id>/log` | `{base, entries: [{kind: 'event' | 'cmd', seat?, data}], hash?, snapshot?: {hash, blob}}`, at most 400 entries; `snapshot` = the core's state after this batch, as a hosting browser saves it (kept in memory, the newest written with the machine-only flush: an observer's game page starts from it); `base` = the log's end as the arena knows it (a batch sent twice is skipped, a gap is `409` with `end`) | `{end, state}`; an `over` event finishes the room, counts it in the ratings and keeps a compact row with `hash` (an `over` without a winner, `winner: -1`, only finishes it) |
| `POST /api/arena/games` | `{games: [{map, rules, mode?, seed, players: [{kind, version?}], winner, turns, hash, t?}]}`, at most 500 | `{counted, waiting}`: kept in memory, written with the next machine-only flush (every 5 min or at 5000 games): then every game counts in statistics and ratings; rows beyond the daily cap are not stored |
| `POST /api/arena/unusual` | `{build, map, t?, totals?: {"<players>": {games, turns, trades, wins: [per seat]}}, games: [[seed, players, winner seat, turns, trades, hash, score, why]]}`, at most 4000 rows; `totals` are the arena's RUNNING totals of all its games | `{counted, stored, dropped}`: the difference to the totals told last goes to the day (`arena_days`, kept for good; a post sent twice counts once); the rows go to `arena_games` (38 bytes each; at most `BOLLWERK_UNUSUAL_PER_DAY` a day, 1 000 000) |
| `POST /api/arena/status` | `{cpu_share, games_per_s, showcase, note}` | shown on System |
| `GET /api/arena/ping` | | `{ok: true}` |

These requests are not held to the per-address request rate (the key is their limit).
Events are exactly the replay events of every room (first a `snap`), so tiles, observer mode and replay work unchanged.
A bots room's entries wait in memory up to 5 minutes (readers get them at once). After a server restart the arena's
next batch gets `409 a gap`: it starts a new room (nothing is handed back for machine-only games). The mass arena
(`tools/arena.py`, compose service `arena`) keeps no game itself; the site reads its `data/arena/status.json`.

**The showcase** (`tools/showcase.mjs`, compose service `showcase`): five `bots` rooms that always run, for the lobby:
the world map with 2, 4 and 6 players (the built-in player and the nets), two of the historical maps (their start
positions). It plays with the browser's own core (`engine.js` + `core.wasm` under Node) and posts what a hosting
browser would write: the numbered `cmd` entries with their hashes, the core's events, a `snap` per turn, a snapshot
every four turns; about four actions a second per room, one post a second. A finished room keeps its lobby tile for
20 s (the winner), then the next game's room takes its place. A new core build or a stop ends its rooms (`over`
without a winner). `tests/showcase_check.mjs`: the log through `game-core.js` `joinGame`, every hash agrees.

**The mass games on the site**: `GET /api/arena` (admin) is the arena service's `status.json`; `GET /api/arena/recent`
(public, built at most once a second from `data/arena/recent.json`, which the arena replaces every 2 s) is
`{t, build, map, rate, games_total, games: [[seed, players, winner seat, turns, trades, hash], …]}`: the up to 1000
games of its latest tick (the war room, `/warroom/`). Each is a pure function of (build, map, seed, players): all seats
the built-in player, dealt on the world map. A browser plays one again with the page's own core and gets the same
line: `s = await newGame({ai: players, human: false, seed, opponents: ['builtin'], mode: 'random', room: false})`, then
`await aiTurn(s)` until `s.winner !== null` (the number of calls = turns), `s.trades`, and `await stateHash(s)` = hash
(`game-core.js` on the world map; one game per page at a time; `tests/game_check.mjs` holds the core to it).

**What the mass games leave behind** (`tools/arena.py` posts every five minutes; its header defines the scores):
- *Unusual games.* Every game is scored against the running distribution of its player count: how few games are as
  short, as long, have as many or as few card trades for their length (`score` = -log10 of that share: 2 = one in a
  hundred, 4 = one in ten thousand), a little more when the least-winning seat won. Of each five-minute window
  (about 300 000 games) the most unusual hundredth is stored, 864 000 rows a day, 31.5 MB (measured: 38 bytes a row).
  All of them stay 2.5 days (`BOLLWERK_UNUSUAL_KEEP_DAYS`), each window's top thirty stay thirty days
  (`BOLLWERK_UNUSUAL_TOP_DAYS`), `BOLLWERK_UNUSUAL_MAX_ROWS` (2 500 000) is the hard end: about 90 MB in all.
  `GET /api/arena/unusual?limit=<1…500, 50>&windows=<1…12, 1>` (public, kept 5 s): `{share: 0.01, window_s: 300, rows,
  bytes, keep_days, top_days, windows: [{t, games}], criteria: {kurz, lang, viele_tausche, wenige_tausche, platz: German
  words}, games: [{seed, players, winner, turns, trades, hash, build, map, t, score, why: 'kurz' | 'lang' |
  'viele_tausche' | 'wenige_tausche', least_seat: bool, top: bool}]}`: the games of the latest window(s), the most
  unusual first. seed, players, build and map play a game again (above); `hash` is what the replay must reach.
- *Conspicuous seats* ("Auffälligkeiten nach Platz"), from ALL games: `GET /api/arena` carries `fairness: [{map,
  players, games, shares: [% per seat], even, deviation, margin, mean_turns, verdict, window_days: 7, since, today:
  {…} | null, total: {…, days, first}, days: [{day, games, shares, deviation, margin, verdict}] (the last 14)}]`.
  verdict: a seat's share against the even share in percentage points, less the uncertainty of that many games (3.29
  standard errors): more than 2 `auffaellig`, more than 5 `krass`, fewer than 1000 games `offen`, else `fair`.
  The System page shows both blocks.

A showcase room's log: 60 000 entries / 6 MB. Not fed for 120 s: `paused`. Retention: `BOLLWERK_SHOWCASE_DAYS` (14),
`BOLLWERK_MASS_KEEP_DAYS` (7), `BOLLWERK_MASS_PER_DAY` (100 000), `BOLLWERK_MAX_DB` (500 MB); the per-day statistics
(`bot_stats`) and the ratings stay. Rooms with a human seat are never removed automatically (only rooms that never started, after a day).
