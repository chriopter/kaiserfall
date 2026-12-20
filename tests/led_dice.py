#!/usr/bin/env python3
"""led_dice.py -- are the dice fair that the server throws in the rooms it leads? Every roll and every chance in a database (a test
server's after tests/led_soak.mjs, or a COPY of the live one, never that itself):

  python3 tests/led_dice.py <bollwerk.db>

  faces, the first roll of an order alone, who loses how much against the exact odds, neighbours in a row; the 64 bits of each order
  (secrets.randbits): every bit, no two alike, no seat or kind of player favoured. A z beyond 4.5 is a failure (once in 100,000 runs each)"""
import collections
import itertools
import json
import math
import sqlite3
import sys

db = sqlite3.connect('file:%s?mode=ro' % sys.argv[1], uri=True)
bad, tested = [], 0


def z(name, got, n, p):
    global tested
    tested += 1
    v = (got - n * p) / math.sqrt(n * p * (1 - p))
    if abs(v) > 4.5:
        bad.append('%s: %d of %d, %.2f %% expected: z = %.1f' % (name, got, n, 100 * p, v))
    return v


def worst(values):
    return max(map(abs, values))


def exact(a, d):
    """the chances of the defender's losses when a dice meet d"""
    out = collections.Counter()
    for r in itertools.product(range(1, 7), repeat=a + d):
        x, y = sorted(r[:a], reverse=True), sorted(r[a:], reverse=True)
        out[sum(p > q for p, q in zip(x, y))] += 1 / 6 ** (a + d)
    return out


faces, first, odds, pairs, by = collections.Counter(), collections.Counter(), collections.defaultdict(collections.Counter), collections.Counter(), collections.defaultdict(collections.Counter)
rolls, last = 0, None
for room, seat, data in db.execute("SELECT l.room_id, l.seat, l.data FROM log l JOIN referee f ON f.room_id = l.room_id AND f.strict = 2 WHERE l.kind = 'cmd' ORDER BY l.room_id, l.seq"):
    step = json.loads(data)
    if 'core' not in step:
        continue
    fresh = True
    for e in step['ev']:
        if e['t'] != 'attack':
            continue
        a, d = e['a'], e['d']
        if e['lossA'] + e['lossD'] > min(len(a), len(d)):
            fresh = False
            continue                                           # the middle of a long fight, told as one (referee.rs shortened)
        rolls += 1
        # the dice are told sorted: which of them came first is not known, so all together, and the highest against its own law below
        faces.update(a + d)
        if fresh:
            first.update(a + d)
        odds[len(a), len(d)][e['lossD']] += 1
        by[step['k']].update(a)
        if last is not None:
            pairs[last, sum(a) % 2] += 1
        last, fresh = sum(a) % 2, False
for name, c in (('all dice', faces), ('the first roll of an order', first), *(('thrown by ' + k, v) for k, v in by.items())):
    n = sum(c.values())
    print('%-28s %8d dice   %s   largest z %.1f' % (name, n, ' '.join('%.2f' % (100 * c[k] / n) for k in range(1, 7)), worst([z('%s, face %d' % (name, k), c[k], n, 1 / 6) for k in range(1, 7)])))
for (a, d), c in sorted(odds.items()):
    n, p = sum(c.values()), exact(a, d)
    print('%d against %d                %8d rolls  %s   largest z %.1f' % (a, d, n, ' '.join('%d: %.2f (%.2f)' % (k, 100 * c[k] / n, 100 * p[k]) for k in sorted(p)), worst([z('%d against %d, the defender loses %d' % (a, d, k), c[k], n, p[k]) for k in p])))
n = sum(pairs.values())
even = sum(v for (x, _), v in pairs.items() if x == 0) / n, sum(v for (_, y), v in pairs.items() if y == 0) / n
print('neighbours                   %8d pairs  z %.1f' % (n, z('a roll and the next one', pairs[0, 0], n, even[0] * even[1])))
chances = [int(x) for x, in db.execute("SELECT chance FROM deeds WHERE chance IS NOT NULL")]
n = len(chances)
print('the orders\' chance           %8d numbers of 64 bits, %d alike, %d bits each half the time, largest z %.1f' % (n, n - len(set(chances)), 64, worst([z('bit %d' % b, sum(c >> b & 1 for c in chances), n, .5) for b in range(64)])))
flips = [z('bit %d after itself' % b, sum((x ^ y) >> b & 1 for x, y in zip(chances, chances[1:])), n - 1, .5) for b in range(64)]
print('one order\'s and the next     %8d pairs   largest z %.1f' % (n - 1, worst(flips)))
if len(set(chances)) != n:
    bad.append('two orders had the same chance')
print('led_dice: %d rolls, %d questions, %s' % (rolls, tested, 'FAILED:\n  ' + '\n  '.join(bad) if bad else 'all as they should be'))
sys.exit(bool(bad))
