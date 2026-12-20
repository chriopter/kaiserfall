"""worlds.py -- the worlds drawn by chance: made once, kept for good (schema/008-worlds.sql).

   a table wants the map 'zufall' ─▶ fresh(): one of AHEAD that lie ready ◀── draw() ─▶ a child process (wild.py: a third of a second of computing, at low priority and
                                     outside this one, so that no game waits for it) ─▶ server.py writes the row ─▶ 'zufall-<seed>'
   Shelf: what is there, read over a connection of its own, so nobody needs the server's lock for it
       .map(id)   the MAP object, for the referee (referee.Site.worlds) and the tables
       .file(id)  the file /maps/<id>.js; it never changes
   A name says how to draw its world again: zufall-2000003mv = version 2 (wild2.py), seed 3mv in base 36 = 4711 (named(), origin()).
"""
import collections
import json
import os
import re
import secrets
import sqlite3
import subprocess
import sys
import threading
import time
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
WILD = 'zufall'                            # the scenario: a map of its own (a world chosen by hand, for poster and tests), and the name of them all
WORLD_RE = re.compile(r'^zufall-[0-9a-z]{1,13}$')
SEED = 8                                   # base-36 signs of a seed: secrets.randbits(40) fits; so every name of version 1 is shorter than a new one
SECONDS = 20
_one = threading.Semaphore(1)              # one world at a time: who asks meanwhile waits
AHEAD = 3                                  # so many lie ready in memory: a seed now and then takes most of a second, and nobody is to wait for that
_ready, _filling = collections.deque(), threading.Semaphore(1)


def kindred(map_id):
    """the scenario a map belongs to"""
    return WILD if WORLD_RE.match(map_id or '') else map_id


def base36(n):
    out = ''
    while n or not out:
        n, d = divmod(n, 36)
        out = '0123456789abcdefghijklmnopqrstuvwxyz'[d] + out
    return out


def fresh():
    """a world nobody has seen, out of the few that were drawn ahead; none left: the next one that gets done -> as draw()"""
    end = time.monotonic() + SECONDS
    while time.monotonic() < end:
        try:
            made = _ready.popleft()
        except IndexError:
            refill()
            time.sleep(.02)
            continue
        refill()
        return made
    return None


def refill():
    """some worlds are drawn ahead, one after the other, beside everything else"""
    def work():
        try:
            while len(_ready) < AHEAD:
                made = draw()
                if not made:
                    return
                _ready.append(made)
        finally:
            _filling.release()
    if len(_ready) < AHEAD and _filling.acquire(blocking=False):
        threading.Thread(target=work, daemon=True).start()


def draw(seed=None):
    """a world -> (its id, the MAP object as JSON text); None: it did not work"""
    seed = secrets.randbits(40) if seed is None else seed
    if not _one.acquire(timeout=SECONDS):
        return None
    try:
        child = subprocess.Popen([sys.executable, '-B', os.path.join(HERE, 'wild.py'), '--json', str(seed)], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        try:
            os.setpriority(os.PRIO_PROCESS, child.pid, 10)
            out = child.communicate(timeout=SECONDS)[0]
        except (OSError, subprocess.TimeoutExpired):
            child.kill()
            child.communicate()
            return None
    except OSError:
        return None
    finally:
        _one.release()
    if child.returncode or not out:
        return None
    made = json.loads(out)
    name = named(seed, made['wild'])
    return name, json.dumps(dict(made, id=name), ensure_ascii=False, separators=(',', ':'))


def named(seed, version):
    """zufall-<the version in one sign><the seed in base 36, eight signs at least>: what it takes to draw it again (wild.make)"""
    return '%s-%s%s' % (WILD, base36(version), base36(seed).rjust(SEED, '0'))


def origin(map_id):
    """a world's name -> (version, seed); None: no world, or one of version 1, whose name has no version (zufall-<seed>, eight signs at most)"""
    if not WORLD_RE.match(map_id or '') or len(map_id) <= len(WILD) + 1 + SEED:
        return None
    return int(map_id[len(WILD) + 1], 36), int(map_id[len(WILD) + 2:], 36)


def pack(text):
    return zlib.compress(text.encode('utf-8'), 9)


class Shelf:
    """the worlds in a database; path: the file, or a function that says which (the server knows it only once it runs)"""
    def __init__(self, path, keep=24):
        self.path, self.keep = path, keep
        self.lock, self.texts, self.maps = threading.Lock(), collections.OrderedDict(), collections.OrderedDict()

    def _kept(self, shelf, map_id, read):
        with self.lock:
            if map_id in shelf:
                shelf.move_to_end(map_id)
                return shelf[map_id]
        got = read(map_id)
        if got is not None:
            with self.lock:
                shelf[map_id] = got
                while len(shelf) > self.keep:
                    shelf.popitem(last=False)
        return got

    def _read(self, map_id):
        db = sqlite3.connect('file:%s?mode=ro' % (self.path() if callable(self.path) else self.path), uri=True, timeout=10)
        try:
            row = db.execute('SELECT data FROM worlds WHERE id = ?', (map_id,)).fetchone()
        except sqlite3.OperationalError:                   # a copy from before there were worlds
            row = None
        finally:
            db.close()
        return zlib.decompress(row[0]).decode('utf-8') if row else None

    def text(self, map_id):
        """the world as JSON text, or None: there is none of that name"""
        return self._kept(self.texts, map_id, self._read) if WORLD_RE.match(map_id or '') else None

    def map(self, map_id):
        return self._kept(self.maps, map_id, lambda i: (lambda t: t and json.loads(t))(self.text(i)))

    def file(self, map_id):
        text = self.text(map_id)
        return text and ('// A world drawn by chance (server/wild.py); kept as it was when its first table was laid.\nexport const MAP = %s;\n' % text).encode('utf-8')
