-- 001-accounts.sql -- the accounts' tables (SQLite): the schema of the plug-in server/plugins/accounts.py, applied at
-- start by the server (app.schema('accounts', this folder): every NNN-*.sql above meta 'schema:accounts', once, in
-- order). Never edit an applied file: add 002-….sql.
--
--   accounts 1 ── n account_credentials   a passkey: the credential id and its public key (COSE), the sign counter
--   accounts 1 ── n account_sessions      a login in one browser: the SHA-256 of the cookie's token, never the token
--   accounts 1 ── n account_seats ── seats   which seat of which room belongs to the account (a seat: one account)
--   account_challenges                    a running WebAuthn ceremony: its challenge, single use, a few minutes
--   account_days                          per day: registrations, logins, deletions (numbers only; they stay)
--
-- Personal data: the display name, nothing else. No e-mail, no password, no client address, no full user agent
-- (a session keeps "Firefox · Linux"). Deleting an account removes every row of it (ON DELETE CASCADE).

CREATE TABLE accounts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,    -- internal only, never shown
  public_id    TEXT NOT NULL UNIQUE,                 -- random, 12 characters: /profil/<public_id>
  user_handle  BLOB NOT NULL UNIQUE,                 -- WebAuthn user.id: 32 random bytes, tells nothing about the user
  name         TEXT NOT NULL,                        -- the display name
  name_key     TEXT NOT NULL UNIQUE,                 -- the name folded (case, width, separators): one account per name
  created      INTEGER NOT NULL,                     -- unix seconds
  name_changed INTEGER,
  last_login   INTEGER,
  admin        INTEGER NOT NULL DEFAULT 0            -- set only by tools/accounts.py
);

CREATE TABLE account_credentials (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id    INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  credential_id BLOB NOT NULL UNIQUE,
  public_key    BLOB NOT NULL,                       -- the credential public key as the authenticator sent it: COSE_Key (CBOR)
  alg           INTEGER NOT NULL,                    -- COSE algorithm: -7 ES256, -257 RS256
  sign_count    INTEGER NOT NULL DEFAULT 0,          -- the highest counter seen (a synced passkey: always 0)
  transports    TEXT NOT NULL DEFAULT '[]',          -- JSON, as the browser told (for excludeCredentials)
  synced        INTEGER NOT NULL DEFAULT 0,          -- the backup-eligible flag: a passkey that syncs between devices
  backed_up     INTEGER NOT NULL DEFAULT 0,          -- the backup-state flag at the last use
  user_verified INTEGER NOT NULL DEFAULT 0,          -- the user-verified flag at the last use
  label         TEXT NOT NULL DEFAULT '',            -- "Chrome · Android": where it was made, to tell them apart
  created       INTEGER NOT NULL,
  last_used     INTEGER,
  rollbacks     INTEGER NOT NULL DEFAULT 0,          -- assertions refused because the counter did not grow (a copy?)
  rollback_at   INTEGER
);
CREATE INDEX account_credentials_account ON account_credentials (account_id);

CREATE TABLE account_sessions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash    TEXT NOT NULL UNIQUE,                -- SHA-256 of the cookie's token
  account_id    INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  credential_id INTEGER REFERENCES account_credentials (id) ON DELETE CASCADE,   -- the passkey that opened it: gone with it
  created       INTEGER NOT NULL,
  auth_at       INTEGER NOT NULL,                    -- when the passkey was last shown (adding a passkey, deleting: recent)
  last_seen     INTEGER NOT NULL,                    -- coarse (written at most every 10 minutes)
  expires       INTEGER NOT NULL,
  label         TEXT NOT NULL DEFAULT ''             -- "Firefox · Linux"
);
CREATE INDEX account_sessions_account ON account_sessions (account_id);

CREATE TABLE account_seats (
  room_id    TEXT NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  seat       INTEGER NOT NULL,
  account_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  linked     INTEGER NOT NULL,                       -- unix seconds
  PRIMARY KEY (room_id, seat)
) WITHOUT ROWID;
CREATE INDEX account_seats_account ON account_seats (account_id, room_id);

CREATE TABLE account_challenges (
  id_hash     TEXT PRIMARY KEY,                      -- SHA-256 of the ceremony cookie: the challenge belongs to that browser
  kind        TEXT NOT NULL CHECK (kind IN ('register', 'login', 'add')),
  challenge   BLOB NOT NULL,
  account_id  INTEGER REFERENCES accounts (id) ON DELETE CASCADE,   -- add: whose passkey it becomes
  user_handle BLOB,                                  -- register: the new account's handle and name (made at verify)
  name        TEXT,
  expires     INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE account_days (
  day           TEXT PRIMARY KEY,                    -- YYYY-MM-DD (UTC)
  registrations INTEGER NOT NULL DEFAULT 0,
  logins        INTEGER NOT NULL DEFAULT 0,
  deletions     INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
