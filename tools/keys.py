#!/usr/bin/env python3
"""The server's two keys: makes .secrets/<name>-key if it is missing (mode 600, never printed) and stores its SHA-256 in
the database, which is what the server compares.

   python3 tools/keys.py admin | arena   [--db data/bollwerk.db]
"""
import argparse
import os
import secrets
import sqlite3
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(ROOT, 'server'))
import server  # noqa: E402

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('name', choices=('admin', 'arena'))
ap.add_argument('--db', default=os.path.join(ROOT, 'data', 'bollwerk.db'))
a = ap.parse_args()
path = os.path.join(ROOT, '.secrets', a.name + '-key')
if not os.path.exists(path):
    os.makedirs(os.path.dirname(path), mode=0o700, exist_ok=True)
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as f:
        f.write(secrets.token_urlsafe(32) + '\n')
    print('made .secrets/%s-key' % a.name)
os.chmod(path, 0o600)
with open(path) as f:
    key = f.read().strip()
db = sqlite3.connect(a.db, timeout=30)
db.execute('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', (a.name + '_key_sha256', server.sha(key)))
db.commit()
db.close()
# the database's files belong to whoever owns its folder (the container's user), also when root ran this
own = os.stat(os.path.dirname(os.path.abspath(a.db)))
for f in (a.db, a.db + '-wal', a.db + '-shm'):
    if os.getuid() == 0 and os.path.exists(f):
        os.chown(f, own.st_uid, own.st_gid)
print('stored the %s key\'s SHA-256 in the database' % a.name)
