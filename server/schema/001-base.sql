-- 001-base.sql -- the site's whole schema (SQLite), applied at start by server/server.py. No migrations (owner,
-- 2026-10-02: no backward compatibility): when the shape changes, this file changes, the database file is made anew
-- (tools/reset_db.py keeps the keys' hashes) and rooms and logs start empty.
--
--   rooms 1 ── n seats        a game: its config and state, who sits where (a human seat: the hash of its join code)
--   rooms 1 ── n log          the room's one ordered sequence: cmd (a seat's rule command, opaque), event (what the
--                             replay player draws, web/static/site/replaylogic.js), system (join, leave, host, pause)
--   rooms 1 ── n snapshots    the core's serialized state at a seq (opaque), so a rejoining client need not re-simulate
--   bot_games, bot_stats,     the arena's mass games (one row each), their per-day roll-up, the computer players' ratings
--   bot_ratings
--   meta                      key/value (the admin key's SHA-256, never the key)
-- No client address and no code is stored anywhere (codes: their SHA-256).

CREATE TABLE rooms (
  num         INTEGER PRIMARY KEY AUTOINCREMENT,   -- the running number shown beside the id
  id          TEXT NOT NULL UNIQUE,                -- the room's name and address: adjective-noun-123 (server/words/). Public, read-only access
  kind        TEXT NOT NULL DEFAULT 'live' CHECK (kind IN ('live', 'turn', 'bots')),   -- turn: a correspondence game, absence is normal; bots: no human seat, fed by the arena
  map         TEXT NOT NULL,
  mode        TEXT NOT NULL DEFAULT 'random' CHECK (mode IN ('random', 'scenario')),
  rules       TEXT NOT NULL,
  seed        TEXT NOT NULL,
  state       TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'running', 'paused', 'finished')),
  host        INTEGER,                             -- the seat that plays the computer players: the lowest present human
  created     INTEGER NOT NULL,                    -- unix seconds
  updated     INTEGER NOT NULL,
  started     INTEGER,                             -- the first command or event
  ended       INTEGER,
  n_terr      INTEGER,                             -- told by the first 'snap' event
  n_log       INTEGER NOT NULL DEFAULT 0,          -- the log's end: the next seq
  n_bytes     INTEGER NOT NULL DEFAULT 0,
  n_events    INTEGER NOT NULL DEFAULT 0,
  last_cmd    INTEGER NOT NULL DEFAULT -1,         -- the seq of the newest cmd entry (the `base` check)
  turns       INTEGER NOT NULL DEFAULT 0,
  turn_seat   INTEGER,                             -- whose turn it is (from the events), and since when
  turn_since  INTEGER,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  winner      INTEGER,                             -- seat
  owners      TEXT,                                -- the owner of every territory now, JSON (from the events; the lobby's tiles)
  n_chat      INTEGER NOT NULL DEFAULT 0,          -- chat messages written
  config      TEXT NOT NULL DEFAULT '{}',          -- what the room was created with, whole (start, late, build, the seats' nets …): the game reads it
  n_hidden    INTEGER NOT NULL DEFAULT 0           -- of them hidden by the room's creator or the admin
);
CREATE INDEX rooms_state ON rooms (state, num DESC);
CREATE INDEX rooms_map ON rooms (map, num DESC);

CREATE TABLE seats (
  room_id    TEXT NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  seat       INTEGER NOT NULL,
  kind       TEXT NOT NULL,                        -- 'human', 'builtin', 'net' or 'net:<name>'
  version    TEXT NOT NULL DEFAULT '',             -- a computer player's version (the arena tells it)
  name       TEXT NOT NULL,
  color      TEXT NOT NULL,
  code_hash  TEXT,                                 -- a human seat's join code (SHA-256); NULL: open, not claimed yet
  present    INTEGER NOT NULL DEFAULT 0,
  last_seen  INTEGER,
  last_batch INTEGER NOT NULL DEFAULT -1,          -- the newest batch number this seat sent (a batch sent twice is skipped)
  PRIMARY KEY (room_id, seat)
) WITHOUT ROWID;
CREATE INDEX seats_kind ON seats (kind, name);

-- A browser that joined a seat with its code holds a cookie from then on (s_<room>): a random token, here its SHA-256.
CREATE TABLE seat_tokens (
  room_id    TEXT NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  seat       INTEGER NOT NULL,
  token_hash TEXT NOT NULL,
  created    INTEGER NOT NULL,
  PRIMARY KEY (room_id, token_hash)
) WITHOUT ROWID;

CREATE TABLE log (
  room_id TEXT NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  seq     INTEGER NOT NULL,
  seat    INTEGER,                                 -- NULL: the server's own entry
  kind    TEXT NOT NULL CHECK (kind IN ('cmd', 'event', 'system', 'chat')),   -- chat: {name, text}; a hidden one: text '', hidden 1
  t       INTEGER NOT NULL,                        -- unix milliseconds, the server's clock
  data    TEXT NOT NULL,                           -- JSON
  PRIMARY KEY (room_id, seq)
) WITHOUT ROWID;

CREATE TABLE snapshots (
  room_id TEXT NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  seq     INTEGER NOT NULL,                        -- the state after the entries below this seq
  hash    TEXT NOT NULL,
  blob    TEXT NOT NULL,
  t       INTEGER NOT NULL,
  PRIMARY KEY (room_id, seq)
) WITHOUT ROWID;

-- The arena's mass games: computer players at full speed, one compact row each. A game is deterministic, so map, rules,
-- players and seed are enough to run it again; `hash` (the final state's) proves the re-run is the same game.
CREATE TABLE bot_games (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  t       INTEGER NOT NULL,                        -- unix seconds
  map     TEXT NOT NULL,
  rules   TEXT NOT NULL,
  mode    TEXT NOT NULL DEFAULT 'random',
  seed    TEXT NOT NULL,
  players TEXT NOT NULL,                           -- JSON: the seats' labels in order, 'kind' or 'kind@version'
  winner  INTEGER,                                 -- seat, NULL: no winner
  turns   INTEGER NOT NULL,
  hash    TEXT NOT NULL,
  room_id TEXT                                     -- a showcase game: its room (the full log is there while it is kept)
);
CREATE INDEX bot_games_t ON bot_games (t);

-- What stays when old mass rows are deleted: per day, map, rules and player label. Kept current at every ingest.
CREATE TABLE bot_stats (
  day   TEXT NOT NULL,                             -- YYYY-MM-DD (UTC)
  map   TEXT NOT NULL,
  rules TEXT NOT NULL,
  label TEXT NOT NULL,
  seats INTEGER NOT NULL DEFAULT 0,                -- seats played (a label twice at a table counts twice)
  wins  INTEGER NOT NULL DEFAULT 0,
  turns INTEGER NOT NULL DEFAULT 0,                -- summed, for the mean game length
  PRIMARY KEY (day, map, rules, label)
) WITHOUT ROWID;

-- The computer players' rating among themselves (never mixed with the humans' leaderboard).
CREATE TABLE bot_ratings (
  label   TEXT PRIMARY KEY,
  seats   INTEGER NOT NULL DEFAULT 0,
  wins    INTEGER NOT NULL DEFAULT 0,
  elo     REAL NOT NULL DEFAULT 1500,
  updated INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
