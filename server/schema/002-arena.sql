-- 002-arena.sql -- what the mass arena leaves in the database (tools/arena.py posts it every five minutes)
--
--   arena_games   the unusual games: of every five-minute window the arena keeps the hundredth of its games whose
--                 outcome is the most unusual (tools/arena.py scores them), one lean row each. All of them for some
--                 days, then only each window's top few (why & 16) for a month (server.py: UNUSUAL_*).
--   arena_runs    what a row's `run` says: the simulator's build and the map (a text once, not per row)
--   arena_days    ALL games, not the sample: per day, map and player count the games, turns, trades and the wins per
--                 seat. Kept for good: the fairness of the game is read from it.
--   arena_cum     the arena's running totals as it last told them (it posts totals, the server adds the difference
--                 to the day: a post sent twice counts once)

CREATE TABLE arena_runs (
  id    INTEGER PRIMARY KEY,
  build TEXT NOT NULL,
  map   TEXT NOT NULL,
  UNIQUE (build, map)
);

CREATE TABLE arena_games (
  seed    INTEGER PRIMARY KEY,                     -- the game is a pure function of (build, map, seed, players); seeds only grow, so rowid order is time order
  t       INTEGER NOT NULL,                        -- unix seconds (the post's time)
  run     INTEGER NOT NULL,                        -- arena_runs.id
  players INTEGER NOT NULL,
  winner  INTEGER NOT NULL,                        -- seat
  turns   INTEGER NOT NULL,
  trades  INTEGER NOT NULL,
  hash    INTEGER NOT NULL,                        -- the end state's hash: 64 bits, signed here (hex in the API)
  score   INTEGER NOT NULL,                        -- how unusual, in hundredths: -log10 of the share of games at least as extreme
  why     INTEGER NOT NULL                         -- 1 short, 2 long, 3 many card trades for its length, 4 few; +8 won by the seat that wins least; +16 among its window's top
);

CREATE TABLE arena_days (
  day     TEXT NOT NULL,                           -- YYYY-MM-DD (UTC)
  map     TEXT NOT NULL,
  players INTEGER NOT NULL,
  games   INTEGER NOT NULL DEFAULT 0,
  turns   INTEGER NOT NULL DEFAULT 0,
  trades  INTEGER NOT NULL DEFAULT 0,
  wins    TEXT NOT NULL,                           -- JSON: wins per seat
  PRIMARY KEY (day, map, players)
) WITHOUT ROWID;

CREATE TABLE arena_cum (
  map     TEXT NOT NULL,
  players INTEGER NOT NULL,
  games   INTEGER NOT NULL,
  turns   INTEGER NOT NULL,
  trades  INTEGER NOT NULL,
  wins    TEXT NOT NULL,
  PRIMARY KEY (map, players)
) WITHOUT ROWID;
