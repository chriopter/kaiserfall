#!/usr/bin/env python3
"""worlds_frozen.py -- a version of the worlds drawn by chance never changes what it draws (server/wild.py):

   every kept version ─▶ some seeds ─▶ the world as canonical JSON ─▶ its SHA-256 against FINGERPRINTS, written down when the version came
   with a copy of the database (never the live one): every world kept there is drawn again from its seed and version and must be the same;
   those of version 1 can not be, they are counted

  python3 tests/worlds_frozen.py [<copy of bollwerk.db>]
  python3 tests/worlds_frozen.py --new <version>          the fingerprints of a new version, to be written down below once
"""
import hashlib
import json
import os
import sqlite3
import sys
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'server'))
import wild                                                         # noqa: E402
import worlds                                                       # noqa: E402

SEEDS = (1, 145, 4711, 123456789, 987654321012, 2 ** 40 - 1)
FINGERPRINTS = {
    2: {1: 'f4924b04184bc1a90d46', 145: 'cd1f1606d4b7c9d25d51', 4711: '518bc4968d79bf6e2209', 123456789: '227e9c2b1bac92e5f247',
        987654321012: 'e71c4d79afc228e8142c', 2 ** 40 - 1: 'ef56805dbf590b19bee3'},          # written 18 Dec 2026: the same on glibc 3.12 and musl 3.15
}


def canon(m):
    return json.dumps(m, sort_keys=True, ensure_ascii=False, separators=(',', ':'))


def fingerprint(seed, version):
    return hashlib.sha256(canon(wild.make(seed, version)).encode('utf-8')).hexdigest()[:20]


if sys.argv[1:2] == ['--new']:
    print(json.dumps({int(sys.argv[2]): {s: fingerprint(s, int(sys.argv[2])) for s in SEEDS}}, indent=4))
    sys.exit(0)

bad = checks = 0


def ok(fine, what):
    global bad, checks
    checks += 1
    if not fine:
        bad += 1
        print('FAILED:', what)


ok(sorted(FINGERPRINTS) == sorted(wild.KEPT) and wild.CURRENT in wild.KEPT, 'every kept version has its fingerprints, the current one too')
for v, prints in sorted(FINGERPRINTS.items()):
    ok(sorted(prints) == sorted(SEEDS), 'version %d: a fingerprint for every seed' % v)
    for s, want in sorted(prints.items()):
        got = fingerprint(s, v)
        ok(got == want, 'version %d, seed %d: %s, written down %s (a frozen version changed: undo it, make a new version)' % (v, s, got, want))

if len(sys.argv) > 1:
    db = sqlite3.connect('file:%s?mode=ro' % sys.argv[1], uri=True)
    seen = {}
    for wid, blob in db.execute('SELECT id, data FROM worlds ORDER BY id'):
        kept = json.loads(zlib.decompress(blob))
        v, said = kept.get('wild'), worlds.origin(wid)
        ok(said is None or said == (v, kept['seed']), '%s: its name says %s, its data version %s seed %s' % (wid, said, v, kept['seed']))
        if v not in wild.KEPT:
            seen['only in the database (version %s)' % v] = seen.get('only in the database (version %s)' % v, 0) + 1
            continue
        again = dict(json.loads(json.dumps(wild.make(kept['seed'], v))), id=wid)
        ok(again == kept, '%s: drawn again from seed %d, version %d, it is another world' % (wid, kept['seed'], v))
        seen['drawn again (version %d)' % v] = seen.get('drawn again (version %d)' % v, 0) + 1
    print('the database: %s' % (', '.join('%s: %d' % x for x in sorted(seen.items())) or 'no worlds'))
print('worlds_frozen (Python %s): %d checks, %d failed' % (sys.version.split()[0], checks, bad))
sys.exit(1 if bad else 0)
