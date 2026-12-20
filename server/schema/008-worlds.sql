-- 008-worlds.sql -- the worlds drawn by chance (server/wild.py), whole, as the browsers load them: a game plays the world it was
-- begun on for good, however the generator changes. Served as /maps/<id>.js (server/worlds.py).
-- A row goes only when no room names it any more (server.py prune): the ones that were looked at and rolled away.
CREATE TABLE worlds (
  id      TEXT PRIMARY KEY,                        -- zufall-<the seed in base 36>
  t       INTEGER NOT NULL,                        -- unix seconds
  data    BLOB NOT NULL                            -- the MAP object as JSON (web/static/maps/README.md), zlib
) WITHOUT ROWID;
