#!/usr/bin/env python3
"""worlds_test.py -- the worlds drawn by chance (server/wild.py and its current version, worlds.py): many seeds, every world a good one.

   seed ─▶ the same world twice ─▶ judge(), and what the board needs (the heights say land where the cells do, the sea all around)
        ─▶ names: none twice, none that exists, each in katakana ─▶ the core plays on it: every game ends, every seat wins its share
        ─▶ the keeping of them: an id, a row, the file the browser gets

  python3 tests/worlds_test.py [<how many, 60> [<bollwerk-sim> [<folder: the worlds are left there for tests/maps_check.mjs>]]]
"""
import base64
import collections
import json
import os
import re
import sqlite3
import subprocess
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'server'))
import referee                                                      # noqa: E402
import wild                                                         # noqa: E402
import worlds                                                       # noqa: E402

now = wild.now                                                      # the current version
tongues = now.tongues

MANY = int(sys.argv[1]) if len(sys.argv) > 1 else 60
SIM = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'core/target/release/bollwerk-sim')
OUT = sys.argv[3] if len(sys.argv) > 3 else None
bad = checks = 0


def ok(fine, what):
    global bad, checks
    checks += 1
    if not fine:
        bad += 1
        print('FAILED:', what)


faces, spans, tries, names_seen, lands, sea, seats, tables, games, turns = collections.Counter(), [], [], collections.Counter(), [], [], collections.Counter(), collections.Counter(), 0, 0
for n in range(MANY):
    seed = 7919 * n + 13 * n * n + 1
    t0 = time.perf_counter()
    m = wild.make(seed)
    spans.append((time.perf_counter() - t0) * 1000)
    m['id'] = worlds.named(seed, wild.CURRENT)
    what = 'seed %d (%s)' % (seed, m['title'])
    if n % 20 == 0:
        ok(dict(wild.make(seed), id=m['id']) == m, what + ': the same seed, the same world')
    ok(not now.judge(m), '%s: %s' % (what, now.judge(m)))
    size = len(json.dumps(m, ensure_ascii=False))
    ok(size < 150000, '%s: %d bytes' % (what, size))
    # the heights: land and water where the cells say so, nothing but sea at the rim
    r = m['relief']
    raw = base64.b64decode(r['data'])
    ok(len(raw) == r['w'] * r['h'] and len(r['kinds']) == m['cols'] * m['rows'], what + ': its raster is whole')
    high = now.at_cells([v / 255 * (r['high'] - r['low']) + r['low'] for v in raw])
    own = {t['cells'][k + 1] * m['cols'] + t['cells'][k] for t in m['terr'] for k in range(0, len(t['cells']), 2)}
    wrong = [round(h, 3) for i, h in enumerate(high) if (h > 0) != (i in own)]
    ok(not wrong, '%s: cells that are not what the heights say: %s' % (what, wrong))
    ok(all((r['kinds'][i] == '.') != (i in own) for i in range(len(high))), what + ': a kind of ground for every cell of land')
    ok(max(raw[:r['w']] + raw[-r['w']:] + raw[::r['w']] + raw[r['w'] - 1::r['w']]) / 255 * (r['high'] - r['low']) + r['low'] < 0, what + ': the sea all around')
    # the names
    said = m['continents'] + [t['name'] for t in m['terr']] + [c['name'] for c in m['features']['cities']] + [m['title']]
    ok(all(re.fullmatch('[A-Z][a-z]{3,9}', x) and re.fullmatch('[ァ-ヴー]{2,9}', m['kana'].get(x, '')) for x in said), what + ': names to be read, and their katakana')
    names_seen.update(set(said))
    ok(sum(b for b in m['bonus']) <= 45 and all(2 <= b <= 9 for b in m['bonus']), '%s: bonuses %s' % (what, m['bonus']))
    if OUT:
        with open(os.path.join(OUT, m['id'] + '.json'), 'w', encoding='utf-8') as f:
            json.dump(m, f, ensure_ascii=False)
    if os.path.exists(SIM):
        with tempfile.NamedTemporaryFile('w', suffix='.txt', encoding='utf-8') as f:
            f.write(m['rules'])
            f.flush()
            ran = subprocess.run([SIM, f.name, str(n * 1000 + 1), '200'], capture_output=True, text=True)
        rows = [x.split() for x in ran.stdout.splitlines() if re.match(r'\d+ [2-6] [0-5] ', x)]                  # seed, players, winner's seat, turns …
        ok(len(rows) == 200 and ' 0 hit the turn limit' in ran.stdout + ran.stderr, '%s: every game ends: %s' % (what, (ran.stdout + ran.stderr)[-120:]))
        for x in rows:
            games, turns = games + 1, turns + int(x[3])
            tables[int(x[1])] += 1
            seats[(int(x[1]), int(x[2]))] += 1
    faces[m['face']] += 1
    tries.append(m['attempt'] + 1)
    lands.append(len(m['terr']))
    sea.append(len(m['sea']))
spans.sort()
ok(set(faces) == set(now.FACES) or MANY < 40, 'every great form comes up: %s' % faces)
ok(spans[len(spans) // 2] < 300, 'half of them in less than 300 ms: %.0f' % spans[len(spans) // 2])
print('%d worlds: %s; lands %d to %d, crossings %d to %d; %.1f tries, %.0f ms in the middle, %.0f at most; the most frequent names: %s' % (
    MANY, dict(faces), min(lands), max(lands), min(sea), max(sea), sum(tries) / MANY, spans[len(spans) // 2], spans[-1], names_seen.most_common(4)))
if games:
    print('%d games, %.0f turns in the mean' % (games, turns / games))
    for n in sorted(tables):
        share = [seats[(n, s)] / tables[n] for s in range(n)]
        print('  %d players: the seats win %s' % (n, ', '.join('%.1f %%' % (100 * x) for x in share)))
        ok(max(abs(x - 1 / n) for x in share) < .045, '%d players: every seat wins nearly its share' % n)

# the tongues
ok(tongues.kana('Tarvelun') == 'タルヴェルン' and tongues.kana('Shimba') == 'シンバ', 'katakana')
ok(not any(tongues.fit(x) for x in ('Berlin', 'Osaka', 'Nilufar Roma', 'Hitlerad', 'Fuckar', 'Aaab', 'Lolo', 'Kotz')), 'what exists and what is ugly is no name')
ok(len(tongues.real()) > 4000, 'the list of what exists')

# the keeping of them
with tempfile.TemporaryDirectory() as d:
    db = sqlite3.connect(d + '/x.db')
    with open(os.path.join(ROOT, 'server/schema/008-worlds.sql'), encoding='utf-8') as f:
        db.executescript(f.read())
    name, text = worlds.draw(4711)
    db.execute('INSERT INTO worlds VALUES (?,?,?)', (name, 1, worlds.pack(text)))
    db.commit()
    shelf = worlds.Shelf(d + '/x.db')
    worlds.refill()
    until = time.monotonic() + 30
    while len(worlds._ready) < worlds.AHEAD and time.monotonic() < until:
        time.sleep(.05)
    t0, got = time.monotonic(), {worlds.fresh()[0] for _ in range(worlds.AHEAD)}
    ok(len(got) == worlds.AHEAD and time.monotonic() - t0 < .05, 'some lie ready, every one another')
    ok(worlds.fresh()[0] not in got, 'and when they are gone one is drawn')
    ok(name == 'zufall-2000003mv' and worlds.origin(name) == (wild.CURRENT, 4711) and shelf.map(name)['id'] == name and {k: v for k, v in shelf.map(name).items() if k != 'id'} == {k: v for k, v in json.loads(json.dumps(wild.make(4711))).items() if k != 'id'}, 'drawn by a child, kept, read')
    ok(shelf.file(name).startswith(b'// ') and b'export const MAP = {' in shelf.file(name), 'the file')
    ok(shelf.text('zufall-nirgends') is None and shelf.text('zufall') is None and shelf.text('../x') is None and shelf.text(None) is None, 'nothing else')
    site = referee.Site(os.path.join(ROOT, 'web/static'))
    ok(site.map(name) is None, 'without a shelf no world')
    site.worlds = shelf.map
    ok(site.rules(name, 3) == shelf.map(name)['rules'] and site.map('zufall-x1') is None and site.map('welt')['id'] == 'welt', 'the referee reads them')
    ok(worlds.kindred(name) == 'zufall' and worlds.kindred('welt') == 'welt' and worlds.kindred('zufall') == 'zufall', 'kindred')
    ok(worlds.origin('zufall-2xgdhn9w') is None and worlds.kindred('zufall-2xgdhn9w') == 'zufall' and worlds.origin('welt') is None and worlds.origin(worlds.named(2 ** 40 - 1, 2)) == (2, 2 ** 40 - 1), 'names: those of version 1 have none, a new one says both')
print('worlds: %d checks, %d failed' % (checks, bad))
sys.exit(1 if bad else 0)
