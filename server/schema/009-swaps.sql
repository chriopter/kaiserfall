-- 009-swaps.sql -- a game the server leads was taken up again after a long break: from here on its computer players play with their
-- current nets (server.py renew). tools/games.py plays a recorded game with the nets of `games` up to the first row, then with each row's.
-- No row: the nets of the deal to the end, as every game before this table.
CREATE TABLE swaps (
  room_id TEXT NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  n       INTEGER NOT NULL,                        -- after this many deeds; twice without a deed between them: the later one counts
  t       INTEGER NOT NULL,                        -- unix milliseconds
  seats   TEXT NOT NULL,                           -- JSON: who plays the seats from here on, as `games`.game has them
  nets    TEXT NOT NULL,                           -- JSON: per slot its net's name and the SHA-256 of its file, as `games`.nets
  PRIMARY KEY (room_id, n)
) WITHOUT ROWID;
