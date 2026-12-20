-- 003-lessons.sql -- tutorials people began: they run in the browser alone (no room), so their page tells how far it came.
--
-- Shown to the admin only (GET account/rounds, the System page). The name is the one a seat would get: the account's, or
-- Gast#1234. Nothing else about the person is kept; the newest 500 stay, for 90 days at most.

CREATE TABLE lessons (
  id      TEXT PRIMARY KEY,                        -- drawn by the page
  name    TEXT NOT NULL,
  account INTEGER REFERENCES accounts (id) ON DELETE CASCADE,
  started REAL NOT NULL,
  updated REAL NOT NULL,
  step    INTEGER NOT NULL,                        -- the step that stands there, from 1
  steps   INTEGER NOT NULL,
  state   TEXT NOT NULL CHECK (state IN ('running', 'done', 'skipped'))
) WITHOUT ROWID;
CREATE INDEX lessons_started ON lessons (started);
