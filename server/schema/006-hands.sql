-- 006-hands.sql -- the hands of cards in the rooms the server leads (server.py "led rooms"). The log is for everybody; what is
-- one seat's alone stands here and is added for that seat when it reads.
CREATE TABLE hands (
  room_id TEXT NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  seat    INTEGER NOT NULL,
  seq     INTEGER NOT NULL,                        -- from this log entry on
  cards   TEXT NOT NULL,                           -- JSON: the cards' numbers
  PRIMARY KEY (room_id, seat, seq)
) WITHOUT ROWID;
