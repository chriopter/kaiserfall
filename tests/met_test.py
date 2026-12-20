#!/usr/bin/env python3
"""met_test.py -- which finished games count as played against people, and what they tell (server.py met_in); then, with a copy of a
database, what comes out of it:   python3 -B tests/met_test.py [bollwerk.db]   (it only reads)"""
import json
import os
import sqlite3
import sys
import tempfile

os.environ['BOLLWERK_DATA'] = tempfile.mkdtemp()                       # never the real one
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server'))
import server                                                       # noqa: E402


def room(kinds, winner, owners, teams=None, nets=()):
    conf = {'seats': [{'kind': k.split(':')[0], **({'net': k.split(':')[1]} if ':' in k else {})} for k in kinds], **({'teams': teams} if teams else {})}
    return {'config': json.dumps(conf), 'owners': json.dumps(owners), 'winner': winner}, [{'seat': i, 'kind': k.split(':')[0], 'version': (k.split(':') + [''])[1]} for i, k in enumerate(kinds)]


def see(kinds, winner, owners, events=(), teams=None):
    r, seats = room(kinds, winner, owners, teams)
    return server.met_in(r, seats, [('cmd' if e['k'] == 'bot' else 'event', e.get('p'), json.dumps(e)) for e in events])


def same(got, want, what):
    if got != want:
        raise SystemExit('FAILED: %s: %s, not %s' % (what, got, want))
    print('ok  ' + what)


turn, hit = (lambda p: {'k': 'turn', 'p': p}), (lambda p, conq=0: {'k': 'attack', 'p': p, 'conq': conq})
story = [turn(0), hit(0), hit(0, 1), hit(0, 1), turn(1), hit(1, 1), turn(0), {'k': 'place', 'p': 0}, turn(1), turn(0), hit(0)]
same(see(['human', 'net:pip-5', 'net:juno-5'], 1, [1, 1, 1], story), ({'pip': True, 'juno': False}, [3, 2, 1]), 'to the end; people: three turns, two lands, one turn without an attack')
same(see(['human', 'net:pip-5'], 1, [1, 1], [turn(0), hit(0, 1)] + [turn(0)] * 5 + [turn(0), hit(0)])[1], [2, 1, 0], 'five turns in a row without an attack: he only passes, not counted')
same(see(['human', 'net:pip-5'], 1, [1, 1], [turn(0), hit(0, 1), turn(0), {'k': 'bot', 'p': 0}, hit(0, 1), turn(1)])[1], [1, 1, 0], 'what the computer played for somebody away is not his')
same(see(['human', 'net:pip-5', 'net:pip-4'], 2, [2, 2]), ({'pip': True}, [0, 0, 0]), 'a player twice at one table is one game, all his nets together')
same(see(['human', 'net:pip-5', 'net:juno-5'], 1, [1, 1, 2], story), ({}, [3, 2, 1]), 'given up: another one still stands')
same(see(['human', 'net:pip-5'], 1, [1, 0]), ({}, [0, 0, 0]), 'given up: the human himself still stands')
same(see(['human', 'net:pip-5', 'neutral'], 0, [0, 2, 2]), ({'pip': False}, [0, 0, 0]), 'a garrison that is left is no enemy')
same(see(['human', 'net:pip-5', 'net:juno-5', 'net:rook-6'], 1, [1, 2], teams=[0, 1, 1, 0]), ({'pip': True, 'juno': True}, [0, 0, 0]), 'sides win together; who fought beside the human met nobody')
same(see(['human', 'builtin'], 1, [1, 1]), ({}, [0, 0, 0]), 'the built-in player is none of the six')
same(see(['human', 'net:pip-5'], None, []), ({}, [0, 0, 0]), 'no winner')
if len(sys.argv) > 1:
    server._db = sqlite3.connect('file:%s?mode=ro' % sys.argv[1], uri=True, check_same_thread=False)
    server.meet()
    rooms = server._met['rooms']
    print('%d finished rooms with people, %d with computer players played to the winner' % (len(rooms), sum(bool(x[0]) for x in rooms.values())))
    server._met['at'] = server.time.monotonic()
    got = server.met()
    n, lands, quiet = got['human']
    print(got['people'], '| people: %d turns, %.2f lands a turn, %d %% without an attack' % (n, lands / max(1, n), 100 * quiet / max(1, n)))
