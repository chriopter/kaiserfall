-- 007-deeds.sql -- every game people play in a room the server leads, so that it can be played again exactly, years later: to learn
-- from, not to show. Nothing of it ever leaves the server while the game runs (the log has what may be seen); tools/games.py reads it.
-- No names: who sat where stands in `seats` as before. Kept for good: only deleting the room by hand deletes it.
CREATE TABLE games (
  room_id TEXT PRIMARY KEY REFERENCES rooms (id) ON DELETE CASCADE,
  t       INTEGER NOT NULL,                        -- unix milliseconds: the deal
  seed    TEXT NOT NULL,                           -- the deal's 64 bits
  game    TEXT NOT NULL,                           -- JSON: map, edition, scenario, bonus, seats, teams (server/referee.py describe)
  map     TEXT NOT NULL,                           -- the map's rules text as the core read it
  rules   TEXT NOT NULL,                           -- the rule set's version
  nets    TEXT NOT NULL                            -- JSON: per slot of a net that plays here its name and the SHA-256 of its file
) WITHOUT ROWID;
CREATE TABLE deeds (
  room_id TEXT NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  n       INTEGER NOT NULL,                        -- the step's number, from 1 (the deal), without a gap
  t       INTEGER NOT NULL,                        -- unix milliseconds
  seat    INTEGER,                                 -- NULL: the deal
  who     TEXT NOT NULL,                           -- human · deputy:<net> (a person was away) · net:<net> · builtin · server · clock (his time was up)
  kind    TEXT NOT NULL,                           -- the wish (core/src/bin/referee.rs "do")
  a       TEXT NOT NULL,                           -- its numbers, JSON
  chance  TEXT NOT NULL,                           -- the 64 bits it was done with
  core    TEXT,                                    -- the core's SHA-256 (12 digits), where it is another than the step before had
  PRIMARY KEY (room_id, n)
) WITHOUT ROWID;
