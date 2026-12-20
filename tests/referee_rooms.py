#!/usr/bin/env python3
"""referee_rooms.py -- does the server's referee follow every game people have played? Every command of every room with people in it
is judged from the first one on, as server.py catch_up does, on a COPY of the live database (never the live one). A room the server
leads (config.led) keeps wishes, not commands: tools/games.py <db> check plays those again, here they are only counted.

  python3 tests/referee_rooms.py <copy of bollwerk.db> [referee]        the referee: core/wasm/referee.sh
"""
import json
import os
import sqlite3
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'server'))
import referee                                                      # noqa: E402
import worlds                                                       # noqa: E402

db = sqlite3.connect('file:%s?mode=ro' % sys.argv[1], uri=True)
db.row_factory = sqlite3.Row
judge = referee.Referee(sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'core/target/release/bollwerk-referee'), os.path.join(ROOT, 'web', 'static'), print)
judge.site.worlds = worlds.Shelf(sys.argv[1]).map
count = {'ok': 0, 'empty': 0, 'BAD': 0, 'led': 0}
for r in db.execute("SELECT * FROM rooms WHERE kind <> 'bots' ORDER BY num").fetchall():
    conf = json.loads(r['config'] or '{}')
    if conf.get('lobby'):
        continue
    if conf.get('led'):
        count['led'] += 1
        continue
    seats = [dict(x) for x in db.execute('SELECT * FROM seats WHERE room_id = ? ORDER BY seat', (r['id'],))]
    log = db.execute("SELECT seat, data FROM log WHERE room_id = ? AND kind = 'cmd' ORDER BY seq", (r['id'],)).fetchall()
    known_from = 0
    games, t0 = referee.descriptions(judge.site, dict(r), seats), time.monotonic()
    v = judge.judge(games, None, 0, [(x[0], json.loads(x[1])) for x in log])
    snap = db.execute('SELECT seq, hash, blob FROM snapshots WHERE room_id = ? ORDER BY seq DESC LIMIT 1', (r['id'],)).fetchone() if v and v.bad else None
    old = referee.saved(judge.site, dict(r), tuple(snap)) if snap else None
    if old:
        after = [(x[0], json.loads(x[1])) for x in db.execute("SELECT seat, data FROM log WHERE room_id = ? AND kind = 'cmd' AND seq >= ? ORDER BY seq", (r['id'], snap[0]))]
        again = judge.judge([old[0]], old[1], old[2], after)
        if again and not again.bad and (after or again.hash == snap[1]):
            print('%s: command %d does not fit (%s); from its snapshot (command %d) on:' % (r['id'], v.ran, v.bad[1], old[2]))
            games, v, log = [old[0]], again, after
            known_from = snap[0]
    ms, said = (time.monotonic() - t0) * 1000, ''
    if v is None:
        sys.exit('the referee is not there: ' + judge.why)
    if not v.bad:
        # what the core tells now is what was recorded then (the snaps came from another clock and the card events are the same)
        known = [json.loads(x[0]) for x in db.execute("SELECT data FROM log WHERE room_id = ? AND kind = 'event' AND seq >= ? ORDER BY seq", (r['id'], known_from))]
        rolls = lambda es, k: [(e['p'], e['from'], e['to']) for e in es if e.get(k) == 'attack']                      # noqa: E731
        a, b = rolls(known, 'k'), rolls([e for _, e in v.events], 't')
        if log and a != b:
            said = ' | recorded rolls %d, judged %d' % (len(a), len(b))
        if r['state'] == 'finished' and v.now.get('winner') != r['winner']:
            said += ' | WINNER %s, recorded %s' % (v.now.get('winner'), r['winner'])
    what = 'BAD' if v.bad else 'ok' if log else 'empty'
    count[what] += 1
    print('%-26s %-12s %-8s %-5s commands %3d of %3d in %6.1f ms, description %s%s%s' % (r['id'], r['map'], r['state'], what, v.ran, len(log), ms,
          games.index(v.game) + 1 if v.game else '-', ' | %s' % (v.bad,) if v.bad else '', said))
print('rooms: %(ok)d followed to the end, %(empty)d without a command, %(BAD)d not; %(led)d led by the server (tools/games.py check)' % count)
sys.exit(1 if count['BAD'] else 0)
