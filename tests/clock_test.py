#!/usr/bin/env python3
"""clock_test.py -- the clock of a live game (server/clock.py) by itself: when it runs, when it stands still, who may end whose turn.
The same against a server, with two browsers' clients: tests/clock_games.mjs      python3 tests/clock_test.py"""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server'))
import clock  # noqa: E402

n = 0


def ok(c, text):
    global n
    n += 1
    if not c:
        print('FAILED: ' + text)
        sys.exit(1)


def game(seconds=30, **conf):
    r = {'id': 'x', 'kind': 'live', 'state': 'running', 'turns': 1, 'turn_seat': 0, 'owners': json.dumps([0, 1, 2, 2]), 'config': json.dumps({'clock': seconds, **conf})}
    return r, [{'seat': i, 'kind': k, 'present': p} for i, (k, p) in enumerate([('human', 1), ('human', 1), ('net', 0)])], clock.Clocks()


def turn(r, seat):
    r.update(turns=r['turns'] + 1, turn_seat=seat)


r, s, c = game()
ok(c.tell(r, s, 100)['left'] == 55000 and c.tell(r, s, 100)['runs'], 'his turn begins: the seconds, and the time to see what happened')
ok(c.heard(r, s, 0, 102, ready=1) and c.tell(r, s, 102)['left'] == 30000 and not c.heard(r, s, 0, 110, ready=1), 'his page is ready: from here, and only once')
ok(not c.late(r, s, 0, 133.9) and c.late(r, s, 0, 134.1) and not c.late(r, s, 1, 134.1), 'an order sent in the last moment counts, a later one does not; the next player\'s is not late')
ok(not c.late(r, s, 0, 147), 'nobody has ended it for him: his own page may')
ok(not c.open(r, s, 0, 133) and c.open(r, s, 0, 134) and not c.open(r, s, 1, 134), 'then the others end his turn, and nobody else\'s')
c.played('x', 0, False, 134)
turn(r, 1)
ok(c.tell(r, s, 135)['left'] == 55000 and c.tell(r, s, 135)['idle'] == [], 'the next one; once is no habit')
c.played('x', 1, True, 140)
turn(r, 2)
ok(not c.tell(r, s, 141)['runs'] and not c.open(r, s, 2, 1e6), 'a computer player has no clock')
turn(r, 0)
c.look(r, s, 150)
c.played('x', 0, False, 150 + 57)
turn(r, 1)
ok(c.tell(r, s, 200)['idle'] == [0], 'twice in a row without an order: the computer plays for him')
turn(r, 0)
ok(not c.tell(r, s, 210)['runs'] and c.open(r, s, 0, 210) and not c.late(r, s, 0, 999), 'at once, and he may come back at any time')
ok(c.heard(r, s, 0, 212, awake=True) and c.tell(r, s, 212) == {'seat': 0, 'turn': 6, 'of': 30, 'left': 30000, 'runs': True, 'idle': []}, 'he does something: his turn again, from here')

r, s, c = game()
c.look(r, s, 0)
c.played('x', 0, False, 57)
turn(r, 1); c.look(r, s, 50); turn(r, 0); c.look(r, s, 60)
c.played('x', 0, True, 61); c.played('x', 0, False, 60 + 57)
turn(r, 1)
ok(c.tell(r, s, 120)['idle'] == [], 'who plays and is only slow stays in the game')

r, s, c = game(60)
c.look(r, s, 0); c.heard(r, s, 0, 0, ready=1)
r['config'] = json.dumps({'clock': 60, 'rest': {'on': True}})
ok(c.tell(r, s, 20) == {'seat': 0, 'turn': 1, 'of': 60, 'left': 40000, 'runs': False, 'idle': []} and c.tell(r, s, 5000)['left'] == 40000, 'a break: it stands still')
r['config'] = json.dumps({'clock': 60})
ok(c.tell(r, s, 5000)['left'] == 40000 and c.tell(r, s, 5010)['left'] == 30000, 'and goes on where it stood')
s[1]['present'] = 0
ok(not c.tell(r, s, 5038)['runs'] and not c.late(r, s, 0, 9999), 'nobody is waiting: no clock')
s[1]['present'] = 1
ok(c.tell(r, s, 6000)['left'] == 5000, 'he is back: at least a breath')
for what, change in {'given up': {'config': json.dumps({'clock': 60, 'gave': [1]})}, 'fallen': {'owners': json.dumps([0, 0, 2])}, 'a game over days': {'kind': 'turn'}, 'over': {'state': 'finished'}}.items():
    r2 = dict(r, **change)
    ok(not (clock.Clocks().tell(r2, s, 0) or {'runs': False})['runs'], 'one person alone, or no live game: ' + what)
ok(clock.Clocks().tell(dict(r, config='{}'), s, 0) is None, 'a table without a clock has none')
print('clock: %d checks passed' % n)
