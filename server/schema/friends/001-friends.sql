-- 001-friends.sql -- friends and invitations (SQLite): the schema of the plug-in server/plugins/friends.py, applied at start
-- by the server (meta 'schema:friends'). It needs the accounts' tables (plug-ins load in the order of their names).
-- Never edit an applied file: add 002-….sql.
--
--   accounts n ── n accounts   friends         one row per pair (low < high), whoever asked: so it ends for both at once
--   rooms    1 ── n            friend_invites  a letter from one friend to another: come to this table
--
-- Who is online is nowhere here: it lives in the server's memory. Deleting an account or a room removes its rows.

CREATE TABLE friends (
  low      INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  high     INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  asked_by INTEGER NOT NULL,                         -- low or high
  state    TEXT NOT NULL CHECK (state IN ('asked', 'friends', 'declined')),   -- declined: the one who asked is not told
  hidden   INTEGER NOT NULL DEFAULT 0,               -- declined, and the one who asked took the request back
  since    INTEGER NOT NULL,                         -- unix seconds, of the state
  PRIMARY KEY (low, high),
  CHECK (low < high AND asked_by IN (low, high))
) WITHOUT ROWID;
CREATE INDEX friends_high ON friends (high);

CREATE TABLE friend_invites (
  room_id  TEXT NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  to_id    INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  from_id  INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  expires  INTEGER NOT NULL,                         -- unix seconds; later the row means nothing and goes with the next invitation
  declined INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (room_id, to_id, from_id)
) WITHOUT ROWID;
CREATE INDEX friend_invites_to ON friend_invites (to_id);
CREATE INDEX friend_invites_from ON friend_invites (from_id);
