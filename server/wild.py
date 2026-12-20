#!/usr/bin/env python3
"""wild.py -- which version draws the worlds by chance: seed and version are enough to draw the same world again, any time.

   make(seed[, version]) ─▶ wild<version>.py, FROZEN once it is out: what a version draws never changes (tests/worlds_frozen.py
   holds fingerprints of each). A better generator is a new version: copy the newest wild<N>.py (and tongues<N>.py, words/places<N>.txt
   if they change too) to N+1, change the copy, set CURRENT. The database (server/worlds.py) stays the truth for every game.

   Version 1 (until 18 December 2026) is gone: its worlds live in the database only, their names have no version (zufall-<seed>).
   What a version needs beyond its own files: CPython 3.12 or later (sum() of floats adds otherwise: other worlds), the order in which
   CPython walks a set of numbers, its random module, and the platform's math library (sin, cos, exp, **). Glibc with 3.12 and musl
   with 3.15 draw the same; tests/worlds_frozen.py says when that is no longer so.

   python3 server/wild.py <seed> …        an ASCII picture and the figures of each world (the current version)
   python3 server/wild.py --json <seed>   the MAP object (server/worlds.py)
"""
import importlib
import json
import sys

CURRENT = 2
KEPT = (2,)                                # the versions that can be drawn again


def generator(version=CURRENT):
    """the module of a version"""
    if version not in KEPT:
        raise ValueError('version %s of the worlds cannot be drawn again: only the database has them' % version)
    return importlib.import_module('wild%d' % version)


now = generator()


def make(seed, version=CURRENT):
    if sys.version_info < (3, 12):
        raise RuntimeError('the worlds need Python 3.12 or later (sum() adds floats otherwise)')
    return generator(version).make(seed)


if __name__ == '__main__':
    if sys.argv[1:2] == ['--json']:
        json.dump(make(int(sys.argv[2])), sys.stdout)
        sys.exit(0)
    import runpy
    runpy.run_path(now.__file__, run_name='__main__')
