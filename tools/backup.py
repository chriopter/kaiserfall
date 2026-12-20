#!/usr/bin/env python3
"""backup.py -- a copy of the site's database every night: every game people ever played is in it, and the accounts.

  python3 tools/backup.py [target folder]       (default /home/bollwerk/backups/nightly; the timer kaiserfall-backup runs it)

  data/bollwerk.db ── SQLite's own backup, while the server runs ─▶ checked (integrity, the rooms are there) ─▶ <day>.db.gz
  Kept: the last 7 days, and the Sundays of the last 8 weeks. An older one goes only after a new one has passed the check.
  data/backup.json tells the System page when, how large and what is in it.
  Back: stop web, gunzip -c <day>.db.gz > data/bollwerk.db (owner 1000:1000, without the old -wal and -shm), start web.
"""
import datetime
import gzip
import json
import os
import shutil
import sqlite3
import sys
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/bollwerk/backups/nightly'
DAYS, WEEKS = 7, 8

os.umask(0o077)
os.makedirs(OUT, exist_ok=True)
today = datetime.date.today()
raw, part, done = (os.path.join(OUT, '%s.db%s' % (today, x)) for x in ('.raw', '.gz.part', '.gz'))
try:
    live = sqlite3.connect('file:%s?mode=ro' % os.path.join(ROOT, 'data', 'bollwerk.db'), uri=True, timeout=60)
    copy = sqlite3.connect(raw)
    live.backup(copy, pages=4096, sleep=0.02)
    live.close()
    copy.execute('PRAGMA journal_mode = DELETE')
    if copy.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
        sys.exit('backup: the copy is damaged')
    games = copy.execute("SELECT COUNT(*) FROM rooms WHERE kind <> 'bots'").fetchone()[0]
    moves = copy.execute("SELECT COUNT(*) FROM log l JOIN rooms r ON r.id = l.room_id WHERE r.kind <> 'bots' AND l.kind = 'cmd'").fetchone()[0]
    people = copy.execute('SELECT COUNT(*) FROM accounts').fetchone()[0]
    copy.close()
    with open(raw, 'rb') as a, gzip.open(part, 'wb', 6) as b:
        shutil.copyfileobj(a, b, 1 << 20)
    os.replace(part, done)
finally:
    for f in (raw, part, raw + '-journal'):
        if os.path.exists(f):
            os.remove(f)
for name in os.listdir(OUT):
    try:
        day = datetime.date.fromisoformat(name[:-6]) if name.endswith('.db.gz') else None
    except ValueError:
        continue
    if day and (today - day).days >= DAYS and not (day.weekday() == 6 and (today - day).days < 7 * WEEKS):
        os.remove(os.path.join(OUT, name))
note = os.path.join(ROOT, 'data', 'backup.json')          # the site's container does not see the backups' folder, only data/
with open(note + '.part', 'w') as f:
    json.dump({'t': int(time.time()), 'bytes': os.path.getsize(done), 'games': games, 'moves': moves, 'accounts': people}, f)
os.chmod(note + '.part', 0o644)
os.replace(note + '.part', note)
print('backup: %s, %.0f MB, %d games of people with %d moves, %d accounts' % (done, os.path.getsize(done) / 1e6, games, moves, people))
