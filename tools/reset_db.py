#!/usr/bin/env python3
"""reset_db.py -- the database anew from server/schema/001-base.sql, keeping what must stay

   The schema has no migrations (no backward compatibility): when it changes, stop the web container, run this, start
   it again. Kept: `meta` (the admin and arena keys' hashes, plug-ins' schema marks are dropped: their
   tables are made anew by their own schema files). Gone: rooms, seats, logs, snapshots, seat cookies, bot results.

   python3 tools/reset_db.py [--db data/bollwerk.db]
"""
import argparse
import os
import sqlite3
import sys
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(ROOT, 'server'))
import server  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--db', default=os.path.join(ROOT, 'data', 'bollwerk.db'))
a = ap.parse_args()
old = sqlite3.connect(a.db)
old.row_factory = sqlite3.Row
meta = [tuple(r) for r in old.execute("SELECT key, value FROM meta WHERE key NOT LIKE 'schema:%'")] if old.execute("SELECT 1 FROM sqlite_master WHERE name = 'meta'").fetchone() else []
rooms = old.execute('SELECT COUNT(*) FROM rooms').fetchone()[0] if old.execute("SELECT 1 FROM sqlite_master WHERE name = 'rooms'").fetchone() else 0
old.close()
keep = '%s.before-reset-%d' % (a.db, int(time.time()))
os.rename(a.db, keep)
for suffix in ('-wal', '-shm'):
    if os.path.exists(a.db + suffix):
        os.remove(a.db + suffix)
new = server.open_db(a.db)
new.executemany('INSERT INTO meta (key, value) VALUES (?, ?)', meta)
new.close()
own = os.stat(os.path.dirname(os.path.abspath(a.db)))
for f in (a.db, a.db + '-wal', a.db + '-shm', keep):
    if os.path.exists(f) and os.getuid() == 0:
        os.chown(f, own.st_uid, own.st_gid)
print('new database: %d meta rows kept, %d rooms and their logs gone (the old file: %s)' % (len(meta), rooms, os.path.basename(keep)))
