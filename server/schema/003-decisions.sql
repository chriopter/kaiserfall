-- Private operator decisions have their own storage. On upgrades open_db()
-- imports only decision rows from the historical shared table in this transaction.
CREATE TABLE decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  text TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered','closed')),
  summary TEXT NOT NULL DEFAULT '',
  options TEXT NOT NULL DEFAULT '[]',
  images TEXT NOT NULL DEFAULT '[]',
  recommend INTEGER,
  recommend_why TEXT NOT NULL DEFAULT '',
  chosen INTEGER,
  answered INTEGER
);
