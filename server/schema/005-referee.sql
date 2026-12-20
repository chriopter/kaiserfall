-- 005-referee.sql -- what the referee (server/referee.py) knows of a room with people in it: the game as it stands after the
-- last command it has judged. Written in the transaction that writes the command, so after a kill the two still agree.
CREATE TABLE referee (
  room_id TEXT PRIMARY KEY REFERENCES rooms (id) ON DELETE CASCADE,
  strict  INTEGER NOT NULL DEFAULT 0,              -- begun under the referee: its first command is refused, too, when it does not fit
  game    TEXT,                                    -- JSON: the description the game was begun with (referee.describe); NULL: no command yet
  state   BLOB,                                    -- the core's saved state
  hash    TEXT,                                    -- and its hash, as the clients compute it
  n       INTEGER NOT NULL DEFAULT 0,              -- how many commands that is
  seq     INTEGER NOT NULL DEFAULT -1,             -- the log entry of the last of them
  note    TEXT                                     -- why this room goes on unchecked; NULL: it is checked
) WITHOUT ROWID;
