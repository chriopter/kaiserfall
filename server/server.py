#!/usr/bin/env python3
"""server.py -- the Kaiserfall site's one server: the static files and the JSON API (standard library only)

   browser ──GET /…──────────▶ static()   web/static, no listing, no path from outside the root
           ──GET/POST /api/…─▶ api()      limits ─▶ validation ─▶ SQLite (one connection, one lock, WAL)

   endpoint                              who      what
   ────────────────────────────────────┼────────┼──────────────────────────────────────────────────────────
   POST /api/rooms                       anyone   a new room {kind, map, mode, seats, name} -> the room, the human
                                                  seats' join codes and URLs (told once, stored as hashes)
   GET  /api/rooms[?state=&map=]         anyone   the list (newest first; limit, before)
   GET  /api/rooms/<id>                  anyone   one room's public facts (no codes): state, kind, seats and who
                                                  is present, the host, whose turn it is and since when
   POST /api/rooms/mine                  codes    {rooms: [{id, code}]} -> each room, the code's seat, "my turn"
   POST /api/rooms/<id>/join             anyone   {code} a player, {seat} claims an open seat, {} a spectator
                                                  -> role, seat, the room, the latest snapshot, the log after it
   GET  /api/rooms/<id>/log?after=&wait= anyone   the entries after a seq; wait: up to 20 s for new ones (long poll)
   POST /api/rooms/<id>/log              code     append {code, base, batch, entries}: cmd (stale base refused),
                                                  event (the host only, validated); in a room with people the rules core
                                                  itself judges the commands and tells the events (see "the referee")
   POST /api/rooms/<id>/act              code     a led room: the player's wishes {batch, n, base, list}; the server rolls the dice and
                                                  answers with what happened (see "led rooms")
   POST /api/rooms/<id>/snapshot         code     {seq, hash, blob}: the core's state; GET: the latest
   POST /api/rooms/<id>/presence         code     {state: here | left}, the heartbeat; in a game with a clock (clock.py) also
                                                  ready: the turn his page shows him now, awake: true: he does something again
   POST /api/rooms/<id>/call             code     a voice call's signalling {action: join | leave | mute | signal, to, data}:
                                                  relayed between seats in the call, memory only; GET /api/ice: the STUN servers
   POST /api/rooms/<id>/chat/hide        creator  {seq}: a chat message's text is removed (the creator's seat, or the admin)
   POST /api/rooms/<id>/delete           admin    remove a room
   GET  /maps/zufall-<seed>.js           anyone   a world drawn by chance (worlds.py): made for a table whose map is 'zufall' (POST
                                                  /api/rooms, …/setup), kept as long as a room plays on it
   GET  /api/lobby                       anyone   the start page's tiles in one answer (built once a second)
   POST /api/arena/rooms, …/<id>/log,    arena    the computer players' games: a showcase room and its log, mass games
        /api/arena/games                          one row each. Internal port only, private peer, no proxy header, key
   GET  /api/arena                       admin    the arena service's own status file (data/arena/status.json) and the
                                                  fairness: per map and player count the seats' shares and a verdict
   POST /api/arena/unusual               arena    every five minutes: the arena's running totals (ALL games: wins per seat)
                                                  and the window's most unusual hundredth of games -> arena_days, arena_games
   GET  /api/arena/unusual[?limit=&windows=] anyone the most unusual games of the latest window(s), the most unusual first:
                                                  {seed, players, winner, turns, trades, hash, build, map, t, score, why, …}
   GET  /api/arena/cup                   anyone   the computer players against each other at every kind of table: {t, games, rows, pairs, …}, how they play, and how
                                                 they did against people (api_cup, met)
   GET  /api/arena/recent                anyone   the games of the arena's latest tick (data/arena/recent.json): {t, build,
                                                  map, rate, games_total, games: [[seed, players, winner seat, turns, trades, hash]]}
   GET  /api/gallery[/file/<g>/<name>]   admin    the pictures put before the owner (data/gallery/, tools/gallery.py)
   GET  /api/rank                        anyone   the leaderboard: humans by name, computers by kind, bot ratings
   GET  /api/pulse                       anyone   the header's light: rooms running
   GET  /api/clock                       anyone   the server's time, ms: what is to sound at the same moment for all (site/clock.js)
   GET  /api/status                      admin    uptime, database, counts, container facts, the last 24 hours as curves
   GET  /api/admin/check                 admin    is this key the admin's

   every 5 s: seats silent for 30 s have left ('leave' entry, the host role moves, no human present: paused)
   writes: see "Tx" (rare ones at once; human rooms one commit per 30 s; machine-only games per 5 min; idle: none)

   Unusual games (tools/arena.py scores every game against the running distribution of its player count; its header
   has the criteria): short, long, many or few card trades for the length, a win by the seat that wins least.

   Conspicuous seats (the arena's games, all of them): a seat's share of the wins against the even share 100 / players, in
   percentage points, less the measuring uncertainty of that many games (3.29 standard errors: 99.9 %):
     more than 2 points 'auffaellig', more than 5 'krass', fewer than 1000 games 'offen', else 'fair'

   The admin key itself is never here: the database holds its SHA-256 (tools/keys.py admin).
   No client address is written anywhere (not to the database, not to the log); the limits live in memory.
   Join codes: long random values, compared in constant time, stored as SHA-256, never logged, in no list.

Sections (search for `=== <name> ===`): config, db, limits, validation, rooms, lobby, arena, static, server
"""
import base64
import calendar
import collections
import hashlib
import hmac
import http.cookies
import importlib.util
import ipaddress
import itertools
import json
import os
import re
import secrets
import select
import signal
import socket
import sqlite3
import sys
import threading
import time
import unicodedata
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

import clock
import referee
import worlds

# === config ===
HERE = os.path.dirname(os.path.abspath(__file__))
STATIC = os.environ.get('BOLLWERK_STATIC', os.path.join(HERE, '..', 'web', 'static'))
# the scenarios and the computer players (content/scenarios, content/bots): web/static leads into them by relative links
# (tools/content.py), so content/ lies beside web/ (in the container: /site and /content); only these links may leave STATIC
CONTENT = os.environ.get('BOLLWERK_CONTENT', os.path.join(STATIC, '..', '..', 'content'))
DATA = os.environ.get('BOLLWERK_DATA', os.path.join(HERE, '..', 'data'))
SCHEMA = os.path.join(HERE, 'schema')
PORT = int(os.environ.get('BOLLWERK_PORT', '8788'))
BIND = os.environ.get('BOLLWERK_BIND', '0.0.0.0')
IMPRINT = os.environ.get('BOLLWERK_IMPRINT', '').strip()       # whose site this is: the address /imprint leads to. Set on the host alone (.secrets/compose.env), never in git; empty: no imprint
IMPRINT = IMPRINT if re.match(r'^https?://[^\s"<>]+$', IMPRINT) else ''

MAX_BODY = 256 * 1024            # one request's body
MAX_BATCH = 400                  # log entries per batch
MAX_LOG = 60000                  # a room's log: entries, bytes
MAX_LOG_BYTES = 6 * 1024 * 1024
MAX_CMD_BYTES = 2048             # one command's JSON
MAX_BLOB = 200 * 1024            # a snapshot's serialized state
KEEP_SNAPSHOTS = 3
MAX_ROOMS_DAY = 2000
LOG_PAGE = 5000
PRESENT_SECONDS = int(os.environ.get('BOLLWERK_PRESENT_S', '30'))   # a seat silent this long has left
REST_ASK_SECONDS = 60                                                  # so long a question for a break waits for the others
RESUME_SECONDS = float(os.environ.get('BOLLWERK_RESUME_S', '1800'))    # a led game nobody has been in for so long and then somebody comes back: taken up again (renew)
AWAY_SECONDS = int(os.environ.get('BOLLWERK_AWAY_S', '60'))         # in a live game: then the host's computer plays for him until he is back
SWEEP_SECONDS = float(os.environ.get('BOLLWERK_SWEEP_S', '5'))
WAIT_MAX = 20                    # the long poll: seconds, and how many may wait (in all, per room, per client)
WAITS_WATCH = 100
WAITS_TOTAL, WAITS_ROOM, WAITS_CLIENT = 150, 12, 10     # spectators only up to WAITS_WATCH of them: the players' news comes first; a client is an address: a whole household, with its tabs. Without a place: every 2 s
INTERNAL_PORT = int(os.environ.get('BOLLWERK_INTERNAL_PORT', '0'))             # the arena's ingest, never published
MAX_DB_BYTES = int(os.environ.get('BOLLWERK_MAX_DB', str(4 * 1024 ** 3)))   # the storage budget: above it nothing new is written. A led game takes about 0.4 MB and is kept for good
MASS_PER_DAY = int(os.environ.get('BOLLWERK_MASS_PER_DAY', '100000'))           # mass game rows a day
MASS_KEEP_DAYS = float(os.environ.get('BOLLWERK_MASS_KEEP_DAYS', '7'))          # then only their per-day statistics stay
SHOWCASE_DAYS = float(os.environ.get('BOLLWERK_SHOWCASE_DAYS', '14'))           # a finished bots room's log is kept this long
PRUNE_SECONDS = float(os.environ.get('BOLLWERK_PRUNE_S', '600'))
# the arena's unusual games (arena_games): 38 bytes a row measured (31.5 MB a day), 864 000 rows a day at 1000 games/s. Their share
# of the database stays under 100 MB: 2.5 days in full (79 MB), then each window's top thirty for thirty days (10 MB)
SAMPLE_PER_DAY = int(os.environ.get('BOLLWERK_UNUSUAL_PER_DAY', '1000000'))     # rows a day (UTC); 1 % of 1000 games/s is 864 000
SAMPLE_KEEP_DAYS = float(os.environ.get('BOLLWERK_UNUSUAL_KEEP_DAYS', '2.5'))  # every row is kept this long
SAMPLE_TOP = 16                                                                 # the bit in `why`: among its window's top (the arena sets it)
SAMPLE_THIN_DAYS = float(os.environ.get('BOLLWERK_UNUSUAL_TOP_DAYS', '30'))     # the windows' top rows stay this long
SAMPLE_MAX_ROWS = int(os.environ.get('BOLLWERK_UNUSUAL_MAX_ROWS', '2500000'))   # the hard end
SAMPLE_ROW_BYTES = 38
WHY = {1: 'kurz', 2: 'lang', 3: 'viele_tausche', 4: 'wenige_tausche'}
FAIR_NOTICE, FAIR_GROSS, FAIR_Z, FAIR_MIN_GAMES, FAIR_WINDOW_DAYS = 2.0, 5.0, 3.29, 1000, 7
REFEREE = os.environ.get('BOLLWERK_REFEREE', os.path.join(HERE, '..', 'core', 'target', 'release', 'bollwerk-referee'))   # core/wasm/referee.sh builds it; 'off': nobody judges (the transport's own tests)
TEST_HOOKS = os.environ.get('BOLLWERK_TEST_HOOKS') == '1'       # the tests' shorter intervals and their "crash" switch; never set in production


def _interval(name, default):
    v = float(os.environ.get(name, default))
    return v if TEST_HOOKS else min(300.0, max(15.0, v))


# The disk is shared with a busy service: what is frequent is kept in memory and written in ONE transaction per interval.
FLUSH_HUMAN_S = _interval('BOLLWERK_FLUSH_HUMAN_S', '30')        # rooms with a human seat (live, turn)
FLUSH_BOTS_S = _interval('BOLLWERK_FLUSH_BOTS_S', '300')         # machine-only games: bots rooms and the arena's mass games
BUFFER_MAX_BYTES = 8 * 1024 * 1024       # the human rooms' unwritten payload in all: more than that is written early
BUFFER_ROOM_BYTES = 2 * 1024 * 1024      # ... and of one room
BOTS_MAX_BYTES = 4 * 1024 * 1024         # the bots rooms' unwritten entries in all
MASS_MAX = 5000                          # the arena's unwritten mass games
RESTORE_SECONDS = 900                    # after a start, a room's clients may hand back what the server lost
BOOT = [secrets.token_hex(4)]            # this run of the server; a client that sees it change knows the server restarted
BOTS_STALL_SECONDS = 120         # a bots room the arena has not fed for this long is paused
LOBBY_OVER_S = 20                # a finished bots room stays among the lobby's tiles this long (the showcase holds its slot as long)
WATCH_SECONDS = 30               # a spectator counts this long after its last read
MAX_TERR = 200
MAX_PLAYERS = 8
MAX_THREADS = 200                # both listeners together; the container's pids_limit is 256
VERSIONED_MAX_AGE = 3600         # the game's ?v= assets
# per client address: (burst, refill per second)
LIMITS = {'act': (120, 15.0), 'api': (240, 4.0), 'log': (600, 30.0), 'room': (20, 1 / 30), 'world': (20, 1 / 30), 'admin': (10, 1 / 60), 'code': (20, 1 / 10), 'chat': (5, 0.5), 'signal': (80, 8.0)}     # chat: per seat, five at once, then one every two seconds

STARTED = time.time()

# === db ===
_lock = threading.Lock()
_db = None
_site = referee.Site(STATIC)              # the maps' powers, for the tables
_shelf = worlds.Shelf(lambda: DB_PATH)    # the worlds drawn by chance (worlds.py)
_site.worlds = _shelf.map
_clocks = clock.Clocks()                 # the live games' clocks (clock.py); under _lock


def won(winner, seat, config):
    """has this seat won? The winner himself, and who fights on his side (config.teams: per seat its side)"""
    if winner is None or seat is None:
        return 0
    if winner == seat or not config or '"teams"' not in config:
        return int(winner == seat)
    teams = json.loads(config).get('teams') or []
    side = lambda s: teams[s] if s < len(teams) else s         # noqa: E731
    return int(side(winner) == side(seat))


def open_db(path):
    """the database file, the schema applied: every schema/NNN-*.sql above PRAGMA user_version, once, in order"""
    db = sqlite3.connect(path, check_same_thread=False, isolation_level=None, timeout=10)
    db.execute('PRAGMA journal_mode=WAL')
    db.execute('PRAGMA synchronous=NORMAL')
    db.execute('PRAGMA temp_store=MEMORY')
    db.execute('PRAGMA cache_size=-32000')               # 32 MB: a whole interval's changes stay in memory until its one commit
    db.execute('PRAGMA wal_autocheckpoint=1000')         # looked at only at a commit, so at most one checkpoint per flush
    db.execute('PRAGMA foreign_keys=ON')
    db.create_function('won', 3, won, deterministic=True)
    have = db.execute('PRAGMA user_version').fetchone()[0]
    for name in sorted(os.listdir(SCHEMA)):
        m = re.match(r'^(\d{3})-[a-z0-9-]+\.sql$', name)
        if not m or int(m.group(1)) <= have:
            continue
        with open(os.path.join(SCHEMA, name), encoding='utf-8') as f:
            script = f.read()
            if name == '003-decisions.sql' and have in (1, 2):
                # Preserve IDs and media references; historical reports stay offline.
                cols = 'id, ref, created, updated, text, name, note, status, summary, options, images, recommend, recommend_why, chosen, answered'
                script += f"\nINSERT INTO decisions ({cols}) SELECT {cols} FROM tickets WHERE kind = 'decision';"
            db.executescript('BEGIN;\n' + script + '\nPRAGMA user_version=%d;\nCOMMIT;' % int(m.group(1)))
    return db


def db_bytes(path):
    return sum(os.path.getsize(path + s) for s in ('', '-wal') if os.path.exists(path + s))


_used = [0.0, 0]


def db_used():
    """the bytes the data really takes (the file minus its free pages: a SQLite file does not shrink when rows go);
    asked at most every 3 s; the caller holds the lock"""
    if time.monotonic() - _used[0] > 3:
        page = _db.execute('PRAGMA page_size').fetchone()[0]
        _used[1] = (_db.execute('PRAGMA page_count').fetchone()[0] - _db.execute('PRAGMA freelist_count').fetchone()[0]) * page
        _used[0] = time.monotonic()
    return _used[1]


def sha(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


# === what the System page shows about the server itself ===
_seen = {'requests': 0, 'tunnel': None, 'tunnel_first': None, 'event': None, 'arena': None}
_samples = collections.deque(maxlen=13)                 # one every SWEEP_SECONDS: about the last minute
_errors = collections.deque(maxlen=30)
_arena_status = {}


def note_error(text):
    _errors.append({'t': int(time.time()), 'text': text[:200]})
    sys.stdout.write(text + '\n')


LED = os.environ.get('BOLLWERK_LED') == 'on'               # the switch: new rooms are led by the server ("led rooms"). Off: they begin the older way; a led game that has begun goes on as it is
_judge = None if REFEREE == 'off' else referee.Referee(REFEREE, STATIC, note_error)
if _judge:
    _judge.site.worlds = _shelf.map


def read_first(*paths):
    for p in paths:
        try:
            with open(p, encoding='ascii') as f:
                return f.read(400).strip()
        except (OSError, ValueError):
            pass
    return None


def sample():
    """requests, the container's CPU time, the host's CPU time (/proc/stat is the host's, also inside a container)"""
    usage = None
    for line in (read_first('/sys/fs/cgroup/cpu.stat') or '').split('\n'):
        if line.startswith('usage_usec'):
            usage = int(line.split()[1])
    busy = total = None
    cpu = (read_first('/proc/stat') or '').split('\n')[0].split()
    if len(cpu) >= 8 and cpu[0] == 'cpu':
        v = [int(x) for x in cpu[1:9]]
        total, busy = sum(v), sum(v) - v[3] - v[4]
    _samples.append((time.monotonic(), _seen['requests'], usage, busy, total))


def rates():
    if len(_samples) < 2:
        return {'window_s': 0, 'requests_per_s': None, 'container_cpu': None, 'host_cores_busy': None}
    a, b = _samples[0], _samples[-1]
    dt = max(0.001, b[0] - a[0])
    return {'window_s': round(dt), 'requests_per_s': round((b[1] - a[1]) / dt, 2),
            'container_cpu': round((b[2] - a[2]) / 1e6 / dt, 3) if a[2] is not None and b[2] is not None else None,
            'host_cores_busy': round((b[3] - a[3]) / max(1, b[4] - a[4]) * (os.cpu_count() or 1), 2) if a[3] is not None and b[3] is not None else None}


def host_memory():
    """(total, available) of the machine in bytes, None where unknown"""
    mem = {}
    for line in (read_first('/proc/meminfo') or '').split('\n'):
        parts = line.split()
        if len(parts) >= 2 and parts[0] in ('MemTotal:', 'MemAvailable:'):
            mem[parts[0][:-1]] = int(parts[1]) * 1024
    return mem.get('MemTotal'), mem.get('MemAvailable')


def own_memory():
    """what this container holds in bytes, without the files the kernel would drop at once (its cache fills any limit)"""
    used = read_first('/sys/fs/cgroup/memory.current')
    cached = re.search(r'^inactive_file (\d+)$', read_small('/sys/fs/cgroup/memory.stat') or '', re.M)
    return str(max(0, int(used) - int(cached.group(1) if cached else 0))) if used and used.isdigit() else None


def disk():
    """(total, free) of the data folder's disk in bytes"""
    try:
        v = os.statvfs(DATA)
        return v.f_blocks * v.f_frsize, v.f_bavail * v.f_frsize
    except OSError:
        return None, None


# The System page's curves: one row a minute, the last 24 hours, in memory; a clean stop writes them to
# data/status-history.json and the next start reads them back, so that a deploy does not empty the page.
HISTORY = ('t', 'cpu', 'web', 'ram', 'disk', 'requests', 'players', 'watchers', 'people', 'bots', 'db', 'sims', 'commands', 'rows')
HISTORY_SECONDS, HISTORY_POINTS = 60, 180              # a row this often; the page gets at most so many points
_history = collections.deque(maxlen=86400 // HISTORY_SECONDS)
_marks = {'at': 0.0, 'commands': 0, 'rows': None}


def note_history():
    """called by the sweeper after every sample(); cpu: share of the machine, web: cores, commands and rows: per minute"""
    now, at = time.time(), time.monotonic()
    r = rates()
    if r['requests_per_s'] is None or _marks['at'] and at - _marks['at'] < HISTORY_SECONDS:
        return
    minutes = (at - _marks['at']) / 60 if _marks['at'] else None
    commands = _judge.commands if _judge else 0
    total, free = host_memory()
    with _lock:
        running = dict(_db.execute("SELECT kind = 'bots', COUNT(*) FROM rooms WHERE state = 'running' GROUP BY 1").fetchall())
        bots, used, players, changes = running.get(1, 0) - sum(bots_ended().values()), db_used(), len(_beats), _db.total_changes
    with _wake:
        watchers = sum(len(v) for v in _watch.values())
    arena = arena_file()
    per = lambda new, old: round(max(0, new - old) / minutes, 1) if minutes else None       # noqa: E731
    _history.append((int(now), None if r['host_cores_busy'] is None else round(r['host_cores_busy'] / (os.cpu_count() or 1), 3), r['container_cpu'],
                     total - free if total and free else None, disk()[1], r['requests_per_s'], players, watchers, running.get(0, 0), bots, used,
                     arena['rate'] if arena and not arena['stale'] else None, per(commands, _marks['commands']), per(changes, _marks['rows'] or 0)))
    _marks.update(at=at, commands=commands, rows=changes)


def history():
    """-> {column: [values]}, oldest first; more than HISTORY_POINTS rows: neighbours become their mean"""
    got = list(_history)
    step = max(1, -(-len(got) // HISTORY_POINTS))
    def mean(values):                                                                       # noqa: E306
        values = [v for v in values if v is not None]
        return round(sum(values) / len(values), 3) if values else None
    parts = [got[max(0, end - step):end] for end in range(len(got), 0, -step)][::-1]        # the newest part is always whole
    return {name: [p[-1][0] if not i else mean([row[i] for row in p]) for p in parts] for i, name in enumerate(HISTORY)}


def keep_history():
    path = os.path.join(DATA, 'status-history.json')
    try:
        with open(path + '.part', 'w', encoding='ascii') as f:
            json.dump({'columns': HISTORY, 'rows': list(_history), 'tables': _tables}, f, separators=(',', ':'))
        os.replace(path + '.part', path)
    except OSError as e:
        note_error('history: %s' % type(e).__name__)


def load_history():
    """what the last run kept; another version's columns or a broken file: the curves begin anew"""
    try:
        raw, now = json.loads(read_small(os.path.join(DATA, 'status-history.json'), 1024 * 1024) or 'null'), time.time()
        if isinstance(raw, dict) and tuple(raw['columns']) == HISTORY:
            _history.extend(tuple(row) for row in raw['rows'] if len(row) == len(HISTORY) and now - 86400 < row[0] <= now and all(v is None or number(v) is not None for v in row))
            if number(raw['tables']['at']) is not None and all({'name', 'rows', 'bytes'} <= set(t) for t in raw['tables']['list']):
                _tables.update(at=raw['tables']['at'], list=raw['tables']['list'])
    except (ValueError, KeyError, TypeError, RecursionError):
        pass


# === limits ===
_buckets = {}
_buckets_lock = threading.Lock()


def client_key(peer, header):
    """the client's address for the limits: the tunnel's CF-Connecting-IP, believed only from a loopback or private
    (docker bridge) peer; an IPv6 client counts by its /64"""
    try:
        ip = ipaddress.ip_address(peer)
        if ip.version == 6 and ip.ipv4_mapped:
            ip = ip.ipv4_mapped
        if header and (ip.is_loopback or ip.is_private):
            ip = ipaddress.ip_address(header.strip()[:64])
        if ip.version == 6:
            return str(ipaddress.ip_network((int(ip) >> 64 << 64, 64)))
        return str(ip)
    except ValueError:
        return 'unknown'


def allow(kind, key, cost=1.0, now=None):
    """a token bucket per (kind, client); False when it is empty"""
    burst, rate = LIMITS[kind]
    now = time.monotonic() if now is None else now
    with _buckets_lock:
        if len(_buckets) > 20000:                      # a flood of addresses: forget the ones that are full again
            for k in [k for k, (t, at) in _buckets.items() if t + (now - at) * LIMITS[k[0]][1] >= LIMITS[k[0]][0]]:
                del _buckets[k]
            if len(_buckets) > 20000:
                _buckets.clear()
        tokens, at = _buckets.get((kind, key), (burst, now))
        tokens = min(burst, tokens + (now - at) * rate)
        if tokens < cost:
            _buckets[(kind, key)] = (tokens, now)
            return False
        _buckets[(kind, key)] = (tokens - cost, now)
        return True


# === validation ===
class Bad(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status, self.message = status, message


def clean(value, limit, multiline=False):
    """user text: a string, NFC, no control or format characters (bidi overrides too), trimmed, at most `limit`"""
    if not isinstance(value, str):
        raise Bad(400, 'text expected')
    if len(value) > limit * 4:
        raise Bad(400, 'text too long')
    value = unicodedata.normalize('NFC', value)
    out = []
    for ch in value:
        if multiline and ch == '\n':
            out.append(ch)
        elif ch in '\t\r\n':
            out.append(' ')
        elif unicodedata.category(ch)[0] != 'C':
            out.append(ch)
    value = ''.join(out).strip()
    if not multiline:
        value = re.sub(r'\s+', ' ', value)
    else:
        value = re.sub(r'\n{3,}', '\n\n', value)
    if len(value) > limit:
        raise Bad(400, 'text too long')
    return value


def integer(obj, key, lo, hi, default=None):
    v = obj.get(key, default)
    if isinstance(v, bool) or not isinstance(v, int) or not lo <= v <= hi:
        raise Bad(400, 'bad number: ' + key)
    return v


def int_list(obj, key, lo, hi, min_len, max_len):
    v = obj.get(key)
    if not isinstance(v, list) or not min_len <= len(v) <= max_len:
        raise Bad(400, 'bad list: ' + key)
    for x in v:
        if isinstance(x, bool) or not isinstance(x, int) or not lo <= x <= hi:
            raise Bad(400, 'bad list: ' + key)
    return v


KIND_RE = re.compile(r'^[a-z0-9][a-z0-9:_.-]{0,31}$')
WORD_RE = re.compile(r'^[a-z0-9][a-z0-9._-]{0,31}$')
COLOR_RE = re.compile(r'^#[0-9a-fA-F]{6}$')
PHASE_RE = re.compile(r'^[a-z]{1,16}$')
ARMY = 999_999_999                  # a long game whose bonuses grow by per cent reaches millions (the core counts in 32 bits)


def valid_event(e, n_terr, n_players):
    """one event, rebuilt from the known fields only (the format: web/static/site/replaylogic.js)"""
    if not isinstance(e, dict):
        raise Bad(400, 'bad event')
    k = e.get('k')
    out = {'k': k, 'at': integer(e, 'at', 0, 2 ** 31 - 1, 0)}
    seat = lambda key, lo=0, d=None: integer(e, key, lo, n_players - 1, d)      # noqa: E731
    terr = lambda key: integer(e, key, 0, n_terr - 1)                           # noqa: E731
    if k == 'snap':
        out['o'] = int_list(e, 'o', -1, n_players - 1, n_terr, n_terr)
        out['a'] = int_list(e, 'a', 0, ARMY, n_terr, n_terr)
        out['cur'] = seat('cur')
        out['phase'] = e.get('phase')
        out['turn'] = integer(e, 'turn', 0, ARMY)
        out['alive'] = int_list(e, 'alive', 0, 1, n_players, n_players)
        if e.get('c') is not None:
            out['c'] = int_list(e, 'c', 0, 999, n_players, n_players)
        if e.get('winner') is not None:
            out['winner'] = seat('winner')
    elif k == 'place':
        out.update(p=seat('p'), tid=terr('tid'), n=integer(e, 'n', 1, ARMY))
    elif k == 'trade':
        out.update(p=seat('p'), n=integer(e, 'n', 0, ARMY))
        if e.get('cards') is not None:
            out['cards'] = int_list(e, 'cards', 0, 999, 0, 8)
    elif k == 'attack':
        out.update(p=seat('p'), **{'from': terr('from')}, to=terr('to'), ad=int_list(e, 'ad', 1, 20, 0, 8),
                   dd=int_list(e, 'dd', 1, 20, 0, 8), la=integer(e, 'la', 0, ARMY), ld=integer(e, 'ld', 0, ARMY),
                   conq=1 if e.get('conq') else 0, moved=integer(e, 'moved', 0, ARMY, 0))
    elif k == 'fortify':
        out.update(p=seat('p'), **{'from': terr('from')}, to=terr('to'), n=integer(e, 'n', 1, ARMY))
    elif k == 'phase':
        out.update(p=seat('p'), phase=e.get('phase'))
    elif k == 'turn':
        out.update(p=seat('p'), turn=integer(e, 'turn', 0, ARMY))
    elif k == 'elim':
        out.update(p=seat('p'))
        if e.get('by') is not None:
            out['by'] = seat('by')
    elif k == 'over':
        out.update(winner=seat('winner', -1))
    elif k == 'set':
        out.update(tid=terr('tid'), o=seat('o', -1), a=integer(e, 'a', 0, ARMY))
    elif k == 'cards':
        out.update(c=int_list(e, 'c', 0, 999, n_players, n_players))
    elif k == 'card':
        out.update(p=seat('p'))
    elif k == 'log':
        out.update(text=clean(e.get('text'), 200))
    else:
        raise Bad(400, 'unknown event kind')
    if 'phase' in out and (not isinstance(out['phase'], str) or not PHASE_RE.match(out['phase'])):
        raise Bad(400, 'bad phase')
    return out


# === plug-ins ===
# Another module docks on here instead of editing this file: every server/plugins/*.py (BOLLWERK_PLUGINS: another
# folder) is loaded at start and its register(app) is called once, before the server listens.
#
#   app.route('POST', r'account/login', fn)     fn(req) -> (status, dict | bytes | Raw); the pattern is a regular
#                                               expression for the path after /api/ (fully matched; req.match); its
#                                               first part may not be one of the core's (CORE_PATHS)
#   req: .method .path .query (dict) .body (the JSON object of a POST, else None) .client (the limits' key) .headers
#        .cookies (dict) .set_cookie(name, value, max_age=…) .same_origin() .account (the 'account' hook's answer)
#   app.schema('accounts', folder)              NNN-*.sql files of the plug-in, each applied once (meta 'schema:<name>')
#   app.limit('login', burst, per_second); app.allow('login', req.client) -> bool
#   app.tx() (a write transaction on the one connection), app.rows(sql, args), app.db(), app.Bad, app.clean, app.sha,
#   app.cookies(handler) (for the 'account' hook, which gets the handler), app.csrf_ok(handler) (the site's rule for
#   cookie-authenticated writes: the header X-Bollwerk: 1 and our own Origin)
#   app.header('/site/account.js', '/site/account.css')   files the header loads on every page (menu.js; the slot:
#                                               window.bollwerkMenu.slot('account'))
#   app.hooks[name] = fn, called by the core when set:
#     'account'      fn(handler) -> {'id', 'name', 'public_id', 'admin': bool} | None     who this request is
#     'seat'         fn(account, room_id) -> seat number | None    the seat that account holds in the room (no code needed)
#     'my_rooms'     fn(account) -> [(room_id, seat)]              for "Meine Räume" (POST /api/rooms/mine {account: true})
#     'rooms'        fn(list of public room dicts)                 add e.g. seat['profile'] = public id (lists, lobby, join)
#     'person'       fn(account | None, wished name) -> the name at a seat
#     'seat_linked'  fn(room_id, seat) -> bool                     the seat belongs to some account (its name is not to be overwritten)
#     'claimed'      fn(account | None, room_id, seat)             a human seat was taken or created by this request
#     'unseated'     fn(room_id, seat)                             a seat left a table that had not begun: its link goes
#     'reseated'     fn(room_id, {old: new})                       the seats got their final numbers (a table starts)
#     'rank'         fn(result, query)                             add e.g. human['profile']; result['accounts'] = True
#     'status'       fn(result)                                    append to result['services'] and result['tiles']
#                                                                  ({'k', 'v', 's', 'link'?}): shown on the System page
#   An account whose hook answer has admin = True passes every admin check; the admin key stays valid beside it.
CORE_PATHS = ('rooms', 'gallery', 'arena', 'ice', 'test', 'lobby', 'rank', 'status', 'pulse', 'clock', 'admin')
_req = threading.local()


class Req:
    def __init__(self, handler, method, path, query, body, client, match):
        self.handler, self.method, self.path, self.query, self.body, self.client, self.match = handler, method, path, query, body, client, match
        self.headers = handler.headers

    @property
    def cookies(self):
        return read_cookies(self.handler)

    @property
    def account(self):
        return current_account()

    def need_admin(self):
        need_admin(self.handler, self.client)

    def set_cookie(self, name, value, max_age=None, path='/', http_only=True, same_site='Lax', secure=True):
        """a cookie on this request's answer; max_age 0 deletes it. name and value: token characters only"""
        if not re.match(r'^[A-Za-z0-9_-]{1,64}$', name) or not re.match(r'^[A-Za-z0-9._~+/=-]{0,2048}$', value) or same_site not in ('Lax', 'Strict', 'None'):
            raise ValueError('bad cookie')
        c = '%s=%s; Path=%s; SameSite=%s' % (name, value, path, same_site)
        if max_age is not None:
            c += '; Max-Age=%d' % int(max_age)
        if http_only:
            c += '; HttpOnly'
        if secure:
            c += '; Secure'
        self.handler.extra.append(('Set-Cookie', c))

    def same_origin(self):
        """a browser's cross-site request names its origin: False then. No Origin header (not a browser): True"""
        origin = self.headers.get('Origin')
        return origin is None or urlsplit(origin).netloc == self.headers.get('Host', '')


def read_cookies(handler):
    try:
        jar = http.cookies.SimpleCookie(handler.headers.get('Cookie', '')[:8192])
        return {k: v.value for k, v in jar.items()}
    except http.cookies.CookieError:
        return {}


class App:
    def __init__(self):
        self.routes, self.hooks, self.header_files, self.schemas = [], {}, [], []
        self.Bad, self.Raw, self.clean, self.sha, self.allow, self.won = Bad, None, clean, sha, allow, won

    def route(self, method, pattern, fn):
        if method not in ('GET', 'POST') or pattern.split('/')[0] in CORE_PATHS:
            raise ValueError('a plug-in route is GET or POST and outside the core\'s paths: ' + pattern)
        self.routes.append((method, re.compile(pattern), fn))

    def schema(self, name, folder):
        if not WORD_RE.match(name):
            raise ValueError('bad schema name')
        self.schemas.append((name, folder))

    def limit(self, kind, burst, per_second):
        if kind in LIMITS:
            raise ValueError('this limit exists: ' + kind)
        LIMITS[kind] = (burst, per_second)

    def header(self, *paths):
        for p in paths:
            if not re.match(r'^/site/[a-z0-9._-]+\.(js|css)$', p):
                raise ValueError('a header file lives in /site/: ' + p)
            self.header_files.append(p)

    def cookies(self, handler):
        return read_cookies(handler)

    def lang(self, handler):
        """the visitor's language: en, de or ja"""
        return visitor_lang(handler)

    def csrf_ok(self, handler):
        return csrf_ok(handler)

    def tx(self, now=True):
        """a write; now=True (the default): on disk when the block ends. now=False: with the next 30-second flush"""
        return Tx(now=now)

    def rows(self, sql, args=()):
        return rows(sql, args)

    def free_chairs(self, conf, people):
        return free_chairs(conf, people)

    def db(self):
        return _db

    @property
    def lock(self):
        return _lock


app = App()


def apply_plugin_schemas():
    for name, folder in app.schemas:
        key = 'schema:' + name
        have = _db.execute('SELECT value FROM meta WHERE key = ?', (key,)).fetchone()
        have = int(have[0]) if have else 0
        for fn in sorted(os.listdir(folder)):
            m = re.match(r'^(\d{3})-[a-z0-9-]+\.sql$', fn)
            if not m or int(m.group(1)) <= have:
                continue
            with open(os.path.join(folder, fn), encoding='utf-8') as f:
                _db.executescript('BEGIN;\n' + f.read() + "\nINSERT INTO meta (key, value) VALUES ('%s', '%d') ON CONFLICT (key) DO UPDATE SET value = excluded.value;\nCOMMIT;"
                                  % (key, int(m.group(1))))


def load_plugins():
    folder = os.environ.get('BOLLWERK_PLUGINS', os.path.join(HERE, 'plugins'))
    if not os.path.isdir(folder):
        return
    for fn in sorted(os.listdir(folder)):
        if not fn.endswith('.py') or fn.startswith('_'):
            continue
        spec = importlib.util.spec_from_file_location('bollwerk_plugin_' + fn[:-3], os.path.join(folder, fn))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        mod.register(app)
        sys.stdout.write('plug-in %s loaded\n' % fn)


def hook(name, *args):
    fn = app.hooks.get(name)
    return fn(*args) if fn else None


def person_name(wanted):
    """the name this request's person gets at a seat: the 'person' hook decides (accounts: one's own, or Gast#1234), without it as wished"""
    return hook('person', current_account(), wanted) or wanted or 'Gast'


def current_account():
    """who this request is, by the 'account' hook (asked once per request), else None"""
    if not hasattr(_req, 'account'):
        h = getattr(_req, 'handler', None)
        _req.account = hook('account', h) if h is not None else None
    return _req.account


# === rooms ===
ROOM_RE = re.compile(r'^[a-z]{2,24}-[a-z]{2,24}-\d{3}$')    # a room's id is its name and its address: goldene-gans-913
SLUG_RE = ROOM_RE
_words = {}


def room_id(text):
    """what a request names as a room, as stored (lower case); '' when it is not a string"""
    return text.lower() if isinstance(text, str) else ''


def new_slug():
    """adjective-noun-123 from server/words/: brave-falcon-650"""
    if not _words:
        for name in ('first', 'second'):
            with open(os.path.join(HERE, 'words', name + '.txt'), encoding='ascii') as f:
                _words[name] = [w for w in (ln.strip() for ln in f) if re.match(r'^[a-z]{2,20}$', w)]
    return '%s-%s-%d' % (secrets.choice(_words['first']), secrets.choice(_words['second']), 100 + secrets.randbelow(900))


def next_slug(rid):
    """the same people's next round: the same name, the next number (goldene-gans-913 -> goldene-gans-914)"""
    name, n = rid.rsplit('-', 1)
    return '%s-%03d' % (name, int(n) + 1 if int(n) < 999 else 100)


def latest_round(rid):
    """where a room's address leads: a finished game whose people went on leads to their newest round; under _lock"""
    for _ in range(100):
        r = rows('SELECT state, config FROM rooms WHERE id = ?', (rid,))
        after = (json.loads(r[0]['config'] or '{}').get('again') or {}).get('room') if r and r[0]['state'] == 'finished' else None
        if not after or not rows('SELECT 1 FROM rooms WHERE id = ?', (after,)):
            break
        rid = after
    return rid


STATES = ('waiting', 'running', 'paused', 'finished')
SEAT_COLORS = ['#e04848', '#3d8bf0', '#3fbf6f', '#e6b322', '#b266e0', '#e07a2e', '#2bb5a8', '#c0c0c8']
HASH_RE = re.compile(r'^[A-Za-z0-9+/=_.:-]{1,128}$')


# What is written when (the owner's rule: the disk must not be loaded by frequent small writes):
#   at once        rare and not to be lost: a room is made, a seat is claimed, admin deletes,
#                  a plug-in's writes (accounts): Tx(now=True) commits when its block ends
#   human rooms    log entries, snapshots, presence changes: they go into ONE open SQLite transaction (its changed pages
#                  stay in the page cache) which is committed every FLUSH_HUMAN_S, earlier when BUFFER_MAX_BYTES /
#                  BUFFER_ROOM_BYTES of payload wait, and on SIGTERM. Reads use the same connection, so they see it all.
#   bots rooms     their entries and counters wait in _bots (read paths merge them in), the arena's mass games in _mass;
#                  written every FLUSH_BOTS_S (or at BOTS_MAX_BYTES / MASS_MAX)
#   never          heartbeats (in memory: _beats), rate limits, watchers, the long poll: an idle server writes nothing
# A kill loses at most one interval. Human rooms: the clients hold what is not yet `persisted` and hand it back
# (POST …/log {restore: true}); bots: the arena starts a new room.
_pend = {'open': False, 'since': 0.0, 'bytes': 0, 'changes0': 0, 'rooms': {}, 'room_bytes': {}}
_flush = {'human_last': None, 'bots_last': None, 'last_rows': 0, 'last_bytes': 0, 'hist': collections.deque(maxlen=800)}
_beats = {}                              # (room, seat) -> the last heartbeat (unix); a seat here is present
_bots = {}                               # bots room -> {'row': fields over the stored row, 'entries': [...], 'bytes', 'fed', 'result', 'snap'}
_mass = []                               # the arena's mass games not yet written
_bots_since = [None]


def commit():
    """the one write: everything changed since the last commit (the lock is held)"""
    if not _pend['open']:
        return
    changed = _db.total_changes - _pend['changes0']
    _db.execute('COMMIT')                              # nothing changed: SQLite writes nothing
    if changed:
        now = time.time()
        _flush.update(human_last=int(now), last_rows=changed, last_bytes=_pend['bytes'])
        _flush['hist'].append((now, changed, _pend['bytes']))
    _pend.update(open=False, bytes=0, rooms={}, room_bytes={})
    _used[0] = 0.0


class Tx:
    """a write: the lock, the open transaction (begun when there is none), a savepoint for this block alone (a block
    that raises is undone, the rest stays). now=True: committed when the block ends (rare writes that must not be lost)"""
    def __init__(self, now=False):
        self.now = now

    def __enter__(self):
        _lock.acquire()
        try:
            if not _pend['open']:
                _db.execute('BEGIN')                       # deferred: the file is not touched before the first real write
                _pend.update(open=True, since=time.monotonic(), changes0=_db.total_changes)
            _db.execute('SAVEPOINT block')
        except BaseException:
            _lock.release()
            raise
        return _db

    def __exit__(self, et, ev, tb):
        try:
            if et:
                _db.execute('ROLLBACK TO block')
            _db.execute('RELEASE block')
            if _db.total_changes == _pend['changes0']:     # nothing was written at all: the transaction ends here, untouched
                _db.execute('COMMIT')
                _pend.update(open=False, bytes=0, rooms={}, room_bytes={})
            elif (self.now and not et) or _pend['bytes'] > BUFFER_MAX_BYTES or any(v > BUFFER_ROOM_BYTES for v in _pend['room_bytes'].values()):
                commit()
        finally:
            _lock.release()


def persisted(r):
    """the end of this room's log that is safely on disk"""
    if r['id'] in _bots:
        return r['n_log'] - len(_bots[r['id']]['entries'])
    return _pend['rooms'].get(r['id'], r['n_log'])


# the long poll: a reader waits until its room's generation moves; one lock for all, a bell for each room with readers, so that news wakes nobody else
_wake = threading.Lock()
_bells = {}
_gen = {}
_waits = {'total': 0, 'room': {}, 'client': {}}


# who watches: spectators' reads carry v=<a random id per tab>; counted per room for WATCH_SECONDS, in memory only
_watch = {}
V_RE = re.compile(r'^[a-z0-9]{6,20}$')


def watch(rid, key, v):
    if not v or not V_RE.match(v):
        return
    with _wake:
        room = _watch.setdefault(rid, {})
        if len(room) < 2000 or (key, v) in room:
            room[(key, v)] = time.monotonic()
        if len(_watch) > 2000:
            _watch.clear()


def watchers(rid):
    now = time.monotonic()
    with _wake:
        room = _watch.get(rid)
        if not room:
            return 0
        for k in [k for k, t in room.items() if now - t > WATCH_SECONDS]:
            del room[k]
        if not room:
            del _watch[rid]
        return len(room)


def woke(*room_ids):
    with _wake:
        if len(_gen) > 5000:
            _gen.clear()
        for r in room_ids:
            _gen[r] = _gen.get(r, 0) + 1
            if r in _bells:
                _bells[r].notify_all()


def rows(sql, args=()):
    cur = _db.execute(sql, args)
    names = [d[0] for d in cur.description]
    return [dict(zip(names, r)) for r in cur.fetchall()]


def room_row(rid):
    rid = room_id(rid)
    if not ROOM_RE.match(rid):
        raise Bad(404, 'no such room')
    r = rows('SELECT * FROM rooms WHERE id = ?', (rid,))
    if not r:
        raise Bad(404, 'no such room')
    return overlay(r)[0]


def bots_ended():
    """bots rooms the database still calls running although they are finished or paused in memory (until the machine-only
    flush): {state: how many}; the lock is held"""
    out = {}
    for (rid,) in _db.execute("SELECT id FROM rooms WHERE kind = 'bots' AND state = 'running'"):
        st = _bots.get(rid, {}).get('row', {}).get('state', 'running')
        if st != 'running':
            out[st] = out.get(st, 0) + 1
    return out


def overlay(room_rows):
    """the stored rows with what a bots room has only in memory so far"""
    for r in room_rows:
        b = _bots.get(r['id'])
        if b:
            r.update(b['row'])
    return room_rows


def seats_of(rid):
    return rows('SELECT seat, kind, version, name, color, code_hash, present, last_seen, last_batch FROM seats WHERE room_id = ? ORDER BY seat', (rid,))


def public(r, seats):
    """a room as anyone may see it: no code, no hash"""
    return {'id': r['id'], 'num': r['num'], 'kind': r['kind'], 'map': r['map'], 'mode': r['mode'], 'rules': r['rules'], 'seed': r['seed'],
            'state': r['state'], 'host': r['host'], 'created': r['created'], 'updated': r['updated'], 'started': r['started'], 'ended': r['ended'],
            'n': r['n_terr'], 'end': r['n_log'], 'events': r['n_events'], 'turns': r['turns'],
            'turn': {'seat': r['turn_seat'], 'since': r['turn_since']} if r['turn_seat'] is not None and r['state'] != 'finished' else None, 'duration_ms': r['duration_ms'], 'winner': r['winner'],
            'watchers': watchers(r['id']), 'call': call_state(r['id']), 'config': json.loads(r.get('config') or '{}'),
            'o': json.loads(r['owners']) if r.get('owners') else None,       # who owns each territory now: the tiles' miniature
            'seats': [{'seat': s['seat'], 'kind': s['kind'], 'version': s.get('version', ''), 'name': s['name'], 'color': s['color'], 'present': bool(s['present']),
                       'last_seen': int(_beats.get((r['id'], s['seat']), 0)) or s['last_seen'], 'open': s['kind'] == 'human' and s['code_hash'] is None} for s in seats]}


def with_seats(room_rows):
    out = []
    if room_rows:
        by = {}
        for s in rows('SELECT room_id, seat, kind, version, name, color, code_hash, present, last_seen FROM seats WHERE room_id IN (%s) ORDER BY seat'
                      % ','.join('?' * len(room_rows)), [r['id'] for r in room_rows]):
            by.setdefault(s['room_id'], []).append(s)
        out = [public(r, by.get(r['id'], [])) for r in room_rows]
        hook('rooms', out)
    return out


def add_log(r, items, now):
    """append (seat, kind, data[, t]) entries to room r (a dict, kept current); inside a Tx"""
    t0 = int(now * 1000)
    _pend['rooms'].setdefault(r['id'], r['n_log'])
    size = 0
    for item in items:
        seat, kind, data = item[:3]
        body = data if isinstance(data, str) else json.dumps(data, separators=(',', ':'), ensure_ascii=False)
        _db.execute('INSERT INTO log (room_id, seq, seat, kind, t, data) VALUES (?,?,?,?,?,?)', (r['id'], r['n_log'], seat, kind, item[3] if len(item) > 3 else t0, body))
        if kind == 'cmd':
            r['last_cmd'] = r['n_log']
        r['n_log'] += 1
        size += len(body.encode('utf-8'))
        r['n_events'] += kind == 'event'
    r['n_bytes'] += size
    r['updated'] = int(now)
    _pend['bytes'] += size
    _pend['room_bytes'][r['id']] = _pend['room_bytes'].get(r['id'], 0) + size
    _db.execute('UPDATE rooms SET n_log = ?, n_bytes = ?, n_events = ?, last_cmd = ?, updated = ? WHERE id = ?',
                (r['n_log'], r['n_bytes'], r['n_events'], r['last_cmd'], r['updated'], r['id']))


def settle(r, now):
    """after a presence change: who is the host (the lowest present human seat), and running or paused; inside a Tx"""
    if r['state'] == 'finished':
        return
    host = _db.execute("SELECT MIN(seat) FROM seats WHERE room_id = ? AND kind = 'human' AND present = 1", (r['id'],)).fetchone()[0]
    items = []
    if host != r['host']:
        r['host'] = host
        items.append((None, 'system', {'type': 'host', 'seat': host}))
    state = r['state']
    if state == 'running' and host is None:
        state = 'paused'
        items.append((None, 'system', {'type': 'pause'}))
    elif state == 'paused' and host is not None:
        state = 'running'
        items.append((None, 'system', {'type': 'resume'}))
        if led(r):
            renew(r, now)
    if items:
        r['state'] = state
        _db.execute('UPDATE rooms SET host = ?, state = ? WHERE id = ?', (host, state, r['id']))
        add_log(r, items, now)
    _clocks.look(r, seats_of(r['id']), now)
    if led(r):
        drive(r['id'])                                         # who is there decides whether somebody is stood in for


def touch(r, s, now):
    """seat s is here: a heartbeat (memory only); when it was away: present again, a join entry; inside a Tx"""
    if r['state'] == 'finished':
        return
    _beats[(r['id'], s['seat'])] = now
    if not s['present']:
        s['present'] = 1
        _clocks.back(r['id'], s['seat'])
        _db.execute('UPDATE seats SET present = 1, last_seen = ? WHERE room_id = ? AND seat = ?', (int(now), r['id'], s['seat']))
        add_log(r, [(None, 'system', {'type': 'join', 'seat': s['seat'], 'name': s['name']})], now)
        settle(r, now)


def csrf_ok(handler):
    """a request that is authenticated by a cookie must come from our own pages: the header only our scripts set
    (a foreign page cannot add it without a preflight we never grant) and, when the browser names it, our origin"""
    origin = handler.headers.get('Origin')
    return handler.headers.get('X-Bollwerk') == '1' and (origin is None or urlsplit(origin).netloc == handler.headers.get('Host', ''))


def cookie_name(rid):
    return 's_' + re.sub(r'[^a-z0-9]', '_', rid.lower())


def seat_cookie(r, s):
    """this browser sits on seat s from now on: a cookie with a random token (stored as its hash), sent to the rooms'
    API only; inside a Tx"""
    h = getattr(_req, 'handler', None)
    if h is None:
        return
    token = secrets.token_urlsafe(24)
    _db.execute('INSERT INTO seat_tokens (room_id, seat, token_hash, created) VALUES (?,?,?,?)', (r['id'], s['seat'], sha(token), int(time.time())))
    _db.execute('DELETE FROM seat_tokens WHERE room_id = ? AND seat = ? AND token_hash NOT IN (SELECT token_hash FROM seat_tokens WHERE room_id = ? AND seat = ? ORDER BY created DESC LIMIT 8)',
                (r['id'], s['seat'], r['id'], s['seat']))
    h.extra.append(('Set-Cookie', '%s=%s; Path=/api/rooms; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax' % (cookie_name(r['id']), token)))


def seat_by_cookie(r):
    """the seat this browser's cookie for the room opens, else None (compared in constant time against every token)"""
    h = getattr(_req, 'handler', None)
    token = read_cookies(h).get(cookie_name(r['id'])) if h is not None else None
    if not token or len(token) > 100:
        return None
    want, found = sha(token), None
    for seat, th in _db.execute('SELECT seat, token_hash FROM seat_tokens WHERE room_id = ?', (r['id'],)):
        if hmac.compare_digest(want, th):
            found = seat
    return found


def seat_by_code(r, code, key, write=True):
    """the human seat of this request, else 403. Three ways in: the join code (compared in constant time against every
    seat's hash); without one the browser's seat cookie for this room; or the seat the logged-in account holds (the
    'seat' hook). The two cookie ways need csrf_ok() when the request changes something (write)."""
    found = None
    if code is None:
        n = seat_by_cookie(r)
        if n is None and current_account():
            n = hook('seat', current_account(), r['id'])
        got = [s for s in seats_of(r['id']) if s['seat'] == n and s['kind'] == 'human'] if n is not None else []
        if got:
            if write and not csrf_ok(getattr(_req, 'handler', None)):
                raise Bad(403, 'this request did not come from the site')
            return got[0]
    if isinstance(code, str) and 8 <= len(code) <= 100:
        h = sha(code)
        for s in seats_of(r['id']):
            if s['code_hash'] and hmac.compare_digest(h, s['code_hash']):
                found = s
    if not found:
        if not allow('code', key):
            raise Bad(429, 'too many wrong codes')
        raise Bad(403, 'this code opens no seat of this room')
    return found


GAME_PAGE = '/spiel.html'               # the game itself; '/' is the main page (site.js GAME and menu.js GAME: change together)


TABLE_PAGE = '/lobby/tisch.html'        # a room before its game: who is there, what will be played


def seat_url(rid, code):
    """the invitation: the room's address with the code in the fragment (never sent to a server, in no referrer); the
    page hands it to the join endpoint once, gets the seat cookie and removes it from the address"""
    return '/%s#p=%s' % (rid, code)


def room_url(rid):
    return '/' + rid


def new_world(key):
    """a world nobody has seen yet, drawn and kept (worlds.py) -> its id. Not under the lock: it takes a moment"""
    if not allow('world', key):
        raise Bad(429, 'too many new worlds')
    with _lock:
        writable()
    made = worlds.fresh()
    if not made:
        note_error('no world was drawn')
        raise Bad(503, 'no world was drawn')
    with Tx(now=True):
        _db.execute('INSERT OR IGNORE INTO worlds (id, t, data) VALUES (?,?,?)', (made[0], int(time.time()), worlds.pack(made[1])))
    return made[0]


def known_map(map_id):
    """a world nobody has drawn is no map"""
    if map_id.startswith(worlds.WILD + '-') and not _shelf.text(map_id):
        raise Bad(400, 'bad map')


def api_new_room(body, key):
    if not allow('room', key):
        raise Bad(429, 'too many new rooms')
    if body.get('lobby') is True and body.get('map') == worlds.WILD:
        body = dict(body, map=new_world(key))
    out, lobby = {}, body.get('lobby') is True                 # a table: the room is open, its game is set up afterwards (api_setup, api_start)
    if body.get('kind', 'live') not in ('live', 'turn'):                # 'bots' rooms are the arena's (the internal port)
        raise Bad(400, 'bad kind')
    out['kind'] = body.get('kind', 'live')
    # the rules id is the game's own: a room made without one (the lobby's dialog) has none, and the game that begins
    # it stamps its own; a made-up default here made every such room look like another version's
    for k, default in (('map', None), ('rules', '')):
        v = body.get(k, default)
        if not isinstance(v, str) or not (WORD_RE.match(v) or (k == 'rules' and k not in body)):
            raise Bad(400, 'bad ' + k)
        out[k] = v
    mode = body.get('mode', 'random')
    if mode not in ('random', 'scenario'):
        raise Bad(400, 'bad mode')
    known_map(out['map'])
    seed = clean(str(body['seed'])[:200], 40) if body.get('seed') not in (None, '') else str(secrets.randbits(48))
    if LED and _judge:
        seed = ''                                              # a led room's chance is the server's secret: nobody names a seed, nobody is told one
        if not lobby:
            body = led_config({k: v for k, v in body.items() if k not in ('seed', 'rest', 'again', 'code')}, out)
    creator = person_name(clean(body.get('name', ''), 48))
    config = json.dumps(body, separators=(',', ':'), ensure_ascii=False)      # kept whole and returned as given: the game's fields are its own
    if len(config.encode('utf-8')) > 4096:
        raise Bad(413, 'the room\'s config is too large')
    seats = body.get('seats') if not lobby else [{'kind': 'human'}]
    if lobby:
        table = table_config(body)
        seat_chairs(table, [0])
        config = json.dumps(table, separators=(',', ':'), ensure_ascii=False)
    if not isinstance(seats, list) or not (lobby or 2 <= len(seats) <= MAX_PLAYERS):
        raise Bad(400, 'bad seats')
    made, first_human = [], None
    for i, s in enumerate(seats):
        if not isinstance(s, dict) or not isinstance(s.get('kind'), str) or not KIND_RE.match(s['kind']):
            raise Bad(400, 'bad seat')
        human = s['kind'] == 'human'
        name = clean(s.get('name', ''), 48)                 # a side's historical name can be long (43 on one map)
        color = s.get('color', SEAT_COLORS[i])
        if not isinstance(color, str) or not COLOR_RE.match(color):
            raise Bad(400, 'bad seat colour')
        code = None
        if human and first_human is None:
            first_human, name, code = i, (name if name and mode == 'scenario' else person_name(name) if name else creator), secrets.token_urlsafe(18)
        elif human and not s.get('open'):
            code = secrets.token_urlsafe(18)
        made.append({'seat': i, 'kind': s['kind'], 'name': name or ('Spieler %d' % (i + 1) if human else 'Computer %d' % (i + 1)), 'color': color.lower(), 'code': code})
    if first_human is None:
        raise Bad(400, 'a room needs a human seat')
    now = int(time.time())
    with Tx(now=True):
        writable()
        if _db.execute('SELECT COUNT(*) FROM rooms WHERE created > ?', (now - 86400,)).fetchone()[0] >= MAX_ROOMS_DAY:
            raise Bad(429, 'too many rooms today')
        for _ in range(20):
            rid = new_slug()
            if not _db.execute('SELECT 1 FROM rooms WHERE id = ?', (rid,)).fetchone():
                break
        else:
            raise Bad(503, 'no free room number')
        _db.execute('INSERT INTO rooms (id, kind, map, mode, rules, seed, created, updated, config) VALUES (?,?,?,?,?,?,?,?,?)',
                    (rid, out['kind'], out['map'], mode, out['rules'], seed, now, now, config))
        _db.executemany('INSERT INTO seats (room_id, seat, kind, name, color, code_hash) VALUES (?,?,?,?,?,?)',
                        [(rid, m['seat'], m['kind'], m['name'], m['color'], sha(m['code']) if m['code'] else None) for m in made])
        _db.execute('INSERT INTO referee (room_id, strict) VALUES (?, ?)', (rid, 2 if LED and _judge and not lobby else 1))
        room = public(room_row(rid), seats_of(rid))
        hook('claimed', current_account(), rid, first_human)
        seat_cookie({'id': rid}, {'seat': first_human})    # the creator's browser sits on its seat at once
    if not lobby:
        drive(rid)
    codes = [{'seat': m['seat'], 'name': m['name'], 'code': m['code'], 'url': seat_url(rid, m['code'])} for m in made if m['code']]
    return {'room': room, 'codes': codes, 'you': codes[0], 'url': room_url(rid), 'watch': room_url(rid), 'replay': '/' + rid + '/replay'}


# === tables ===
# "Neues Spiel" opens a room at once: a table. Its address is the one invitation; whoever opens it and says his name
# sits down (api_join {join: true}), the creator (seat 0) sets the game up meanwhile and starts it. The server knows no
# rules: what the game is (map, sides, computer players) is the creator's page's word, kept in the room's config.
#
#   POST /api/rooms {lobby: true, kind, map, mode, bots, max}   ─▶ a room with one seat, state 'waiting', config.lobby
#   POST …/join {join: true, name}                              ─▶ a seat, its code and cookie (409: full)
#   POST …/setup {kind, map, mode, bots, max, public, chairs, auto, ready}   the creator; {remove: seat}; a guest: {leave: true}; anybody:
#                {own: his team}, {chair: the power he would rather lead}
#   POST …/start {seats: [{kind: 'human', from: seat, color} | {kind, net, name, color}]}   every seated human once, else
#                409 (somebody came or went): the seats get their final numbers, config.lobby goes, the game page takes over
#   POST …/again {}                                             the game is over, a player wants another: the same people's
#                next table (made by the first who asks, its creator the one who started this game) and his seat at it
def in_lobby(r):
    return r['state'] == 'waiting' and bool(json.loads(r.get('config') or '{}').get('lobby'))


def table_config(body):
    """what the creator chose so far, checked for its shape; its meaning is the pages' own"""
    out = {'lobby': True, 'public': body.get('public') is True}
    known_map(str(body.get('map')))
    for k, ok in (('kind', lambda v: v in ('live', 'turn')), ('mode', lambda v: v in ('random', 'scenario')), ('map', lambda v: isinstance(v, str) and WORD_RE.match(v))):
        v = body.get(k, {'kind': 'live', 'mode': 'random'}.get(k))
        if not ok(v):
            raise Bad(400, 'bad ' + k)
        out[k] = v
    out['max'] = integer(body, 'max', 2, MAX_PLAYERS, 6)
    out['growth'] = integer(body, 'growth', 0, 103, 3)         # the continents' bonuses: per cent a round, 101 to 103 by steps (web/static/site/bonus.js)
    out['edition'] = referee.EDITION                           # the maps' edition (web/static/maps/edition.js)
    out['relief'] = 1                                          # the rules new games are begun with (the same file's RELIEF, ROUNDS, SPOILS, EVEN)
    out['rounds'] = out['spoils'] = out['even'] = 1
    out['cards'] = integer(body, 'cards', 0, 120, 1)           # the row of the card sets (the same file)
    if out['cards'] not in referee.CARDS:
        raise Bad(400, 'bad cards')
    bots = body.get('bots', [])
    if not isinstance(bots, list) or len(bots) >= MAX_PLAYERS or not all(isinstance(b, str) and WORD_RE.match(b) for b in bots):
        raise Bad(400, 'bad bots')
    out['bots'] = bots
    chairs = body.get('chairs')                                # who sits where was said (below); a table from before, or one that follows a game, has none
    if chairs is not None:
        if not isinstance(chairs, dict) or len(chairs) > 24 or not all(isinstance(k, str) and k.isdigit() and len(k) < 3 and type(v) is int and -1 <= v < MAX_PLAYERS for k, v in chairs.items()):
            raise Bad(400, 'bad chairs')
        out['chairs'] = chairs
        if body.get('auto') is True and out['kind'] == 'turn':
            out.update(auto=True, ready=ready_seats(body.get('ready')))
    out.update(table_rules(body))
    return out


# Who sits where. config.chairs of a war: {the power's number: the seat of the person who leads it | -1: free, waits for a person}; a power that
# is not named is a computer player's. With dealt lands it is empty, and every place neither a person nor a computer player has is free. A
# newcomer takes a free place, never a computer player's. Field post: config.auto begins the game as soon as no place is free, also when
# its creator is away; config.ready are the seats as his page laid them out, a free one {kind: 'human', from: -1}.
def ready_seats(seats):
    if not isinstance(seats, list) or not 2 <= len(seats) <= MAX_PLAYERS or len(json.dumps(seats)) > 1800 or not all(isinstance(x, dict) for x in seats):
        raise Bad(400, 'bad seats')
    return [{k: x[k] for k in ('kind', 'from', 'net', 'bot', 'name', 'color', 'team') if k in x} for x in seats]


def powers_of(conf):
    """the powers of a war somebody can lead, the one the map gives its player first"""
    sides = (_site.map(conf['map']) or {}).get('sides') or []
    return sorted((i for i, x in enumerate(sides) if not x.get('neutral')), key=lambda i: not sides[i].get('human'))


def seat_chairs(conf, people):
    """everybody at the table has exactly one chair, whatever the page said"""
    if 'chairs' not in conf:
        return
    said, out = conf['chairs'], {}
    if conf['mode'] == 'scenario':
        play = powers_of(conf)
        for i in play:
            v = said.get(str(i))
            if v == -1 or (v in people and v not in out.values()):
                out[str(i)] = v
        for n in people:
            if n not in out.values():
                at = next((k for k, v in out.items() if v == -1), None) if n else None
                at = at or next((str(i) for i in play if str(i) not in out), None) or next((k for k, v in out.items() if v == -1), None)
                if at is None:
                    raise Bad(409, 'more people than seats')
                out[at] = n
    conf['chairs'] = out
    if not free_chairs(conf, len(people)):
        conf.pop('auto', None), conf.pop('ready', None)


def free_chairs(conf, people):
    """how many more people may sit down"""
    if 'chairs' not in conf:
        return conf['max'] - people                            # as it was: a person comes before a computer player
    return sum(v == -1 for v in conf['chairs'].values()) if conf['mode'] == 'scenario' else conf['max'] - people - len(conf['bots'])


def table_rules(conf):
    """what a table may choose beside the bonuses; left out: the game as it always was. clock: the seconds a player has (clock.py);
    sides: how many teams, team: who is in which, as far as it was said ({'h<seat>' | a computer player's id | 's<side of the war>': 0 to 2})"""
    out, seconds, sides, team = {}, conf.get('clock') or 0, conf.get('sides') or 0, conf.get('team') or {}
    if seconds not in (0,) + clock.CHOICES or sides not in (0, 2, 3) or isinstance(sides, bool):
        raise Bad(400, 'bad rules')
    if not isinstance(team, dict) or len(team) > 24 or not all(isinstance(k, str) and WORD_RE.match(k) and type(v) is int and 0 <= v <= 2 for k, v in team.items()):
        raise Bad(400, 'bad team')
    if seconds:
        out['clock'] = seconds
    if sides:
        out.update(sides=sides, team=team)
    return out


def teams_of(seats):
    """who fights together, as the rules core takes it: per seat the first seat of its side. From the seats' `team`; None: everybody
    for himself. A neutral garrison is on nobody's side"""
    if not any(x.get('team') is not None for x in seats):
        return None
    first, out = {}, []
    for i, x in enumerate(seats):
        if x['kind'] == 'neutral':
            out.append(i)
            continue
        out.append(first.setdefault(integer(x, 'team', 0, MAX_PLAYERS - 1), i))
    if len(first) < 2:
        raise Bad(400, 'one side alone')
    return out


def leads(r, s):
    """may this seat set the table up? Its creator; at a table that follows a game also the first who is there, while
    the creator has not come (he may never)"""
    return s['seat'] == 0 or (r['host'] == s['seat'] and bool(json.loads(r['config']).get('after')))


def save_table(r, conf):
    r['config'] = json.dumps(conf, separators=(',', ':'), ensure_ascii=False)
    r.update(kind=conf['kind'], map=conf['map'], mode=conf['mode'])
    _db.execute('UPDATE rooms SET kind = ?, map = ?, mode = ?, config = ? WHERE id = ?', (r['kind'], r['map'], r['mode'], r['config'], r['id']))


def sit_down(r, name, key, now, color=None):
    """a newcomer takes a seat at the table, in his colour of the last round or the first free one; inside a Tx -> (the seat, its code)"""
    conf, there = json.loads(r['config']), seats_of(r['id'])
    taken, worn = [s['seat'] for s in there], [s['color'] for s in there]
    if len(taken) >= conf['max'] or free_chairs(conf, len(taken)) < 1:
        raise Bad(409, 'the table is full')
    if not allow('room', key):
        raise Bad(429, 'too many joins')
    n, code = next(i for i in range(MAX_PLAYERS) if i not in taken), secrets.token_urlsafe(18)
    name = person_name(clean(name, 24))
    _db.execute("INSERT INTO seats (room_id, seat, kind, name, color, code_hash) VALUES (?,?,'human',?,?,?)", (r['id'], n, name, color if color and color not in worn else next(c for c in SEAT_COLORS if c not in worn), sha(code)))
    if 'chairs' in conf:
        at = next((k for k, v in conf['chairs'].items() if v == -1), None)
        if at is not None:
            conf['chairs'][at] = n
            save_table(r, conf)
    elif len(taken) + 1 + len(conf['bots']) > conf['max']:     # a human comes before a computer player
        conf['bots'] = conf['bots'][:conf['max'] - len(taken) - 1]
        save_table(r, conf)
    hook('claimed', current_account(), r['id'], n)
    s = [x for x in seats_of(r['id']) if x['seat'] == n][0]
    seat_cookie(r, s)
    touch(r, s, now)
    return s, code


def get_up(r, seat, now):
    """a seat leaves the table for good: its cookie, its account link and its place go; inside a Tx"""
    hook('unseated', r['id'], seat)
    _beats.pop((r['id'], seat), None)
    _db.execute('DELETE FROM seat_tokens WHERE room_id = ? AND seat = ?', (r['id'], seat))
    _db.execute('DELETE FROM seats WHERE room_id = ? AND seat = ?', (r['id'], seat))
    conf = json.loads(r['config'])
    if seat in conf.get('chairs', {}).values():                # his chair is free again
        save_table(r, dict(conf, chairs={k: -1 if v == seat else v for k, v in conf['chairs'].items()}))
    settle(r, now)


def table_seat(r, body, key):
    s = seat_by_code(r, body.get('code'), key)
    if not in_lobby(r):
        raise Bad(409, 'the game has begun')
    return s


def own_side(r, s, side):
    """somebody at the table goes over to a side of his own choice; computers make room (tisch.js teamed()). In a war of history it is
    the power he leads that changes: the creator has the one the map gives its player, the guests the next ones"""
    conf, me = json.loads(r['config']), 'h%d' % s['seat']
    if conf['mode'] == 'scenario' and not 0 <= side < conf.get('sides', 0):
        raise Bad(409, 'no such team')
    if conf['mode'] == 'scenario':
        play, at = powers_of(conf), [x['seat'] for x in seats_of(r['id'])].index(s['seat'])
        chair = next((k for k, v in conf.get('chairs', {}).items() if v == s['seat']), None)
        if chair is None and at >= len(play):
            raise Bad(409, 'no power of his own')
        me = 's%s' % (play[at] if chair is None else chair)
    team = {k: v for k, v in (conf.get('team') or {}).items() if k != me}
    if side >= 0:
        team[me] = side
    if conf['mode'] != 'scenario':                             # dealt lands: everybody chooses, -1: he stands alone
        conf['sides'] = 3 if team else 0
    save_table(r, dict(conf, team=team))


def change_chair(r, s, to):
    """somebody leads another power, a free one or a computer player's; his own becomes what that one was. Where a field post begins by
    itself (config.ready) only the creator, whose page lays the seats out anew, takes a computer player's"""
    conf = json.loads(r['config'])
    play = powers_of(conf) if conf['mode'] == 'scenario' else []
    chairs = conf['chairs'] if 'chairs' in conf else {str(i): x['seat'] for i, x in zip(play, seats_of(r['id']))}
    was, there = next((k for k, v in chairs.items() if v == s['seat']), None), chairs.get(to)
    if was is None or int(to) not in play or not (there == -1 or (there is None and (leads(r, s) or not conf.get('auto')))):
        raise Bad(409, 'this seat is not free')
    if there is None:                                          # config.bots lead what is left, in the map's order: each keeps his power, the one who makes room gets the other
        left, bots = [str(i) for i in sorted(play) if str(i) not in chairs], conf['bots']
        led = dict(zip(left, bots))
        if to in led:
            led[was] = led.pop(to)
        conf['bots'] = [led[k] for k in sorted(led, key=int)] + bots[len(left):]
    chairs = {k: v for k, v in chairs.items() if k not in (was, to)}
    save_table(r, dict(conf, chairs=dict(chairs, **({was: -1} if there == -1 else {}), **{to: s['seat']})))


def api_setup(rid, body, key):
    now = time.time()
    if body.get('map') == worlds.WILD:                         # another world: drawn only for who may choose it, and before the lock is taken
        with _lock:
            r = room_row(rid)
            if not leads(r, table_seat(r, body, key)):
                raise Bad(403, 'only the creator sets the game up')
        body = dict(body, map=new_world(key))
    with Tx(now=True):
        r = room_row(rid)
        s = table_seat(r, body, key)
        if body.get('leave') is True and s['seat'] != 0:
            get_up(r, s['seat'], now)
        elif body.get('own') is not None:
            own_side(r, s, integer(body, 'own', -1, 2))
        elif body.get('chair') is not None:
            change_chair(r, s, str(integer(body, 'chair', 0, 23)))
        elif not leads(r, s):
            raise Bad(403, 'only the creator sets the game up')
        elif body.get('remove') is not None:
            n = integer(body, 'remove', 1, MAX_PLAYERS - 1)
            if n in [x['seat'] for x in seats_of(r['id'])]:
                get_up(r, n, now)
        else:
            conf = table_config(body)
            if json.loads(r['config']).get('after'):
                conf.update({k: v for k, v in json.loads(r['config']).items() if k in ('after', 'colors')})
            people = [x['seat'] for x in seats_of(r['id'])]
            if len(people) > conf['max']:
                raise Bad(409, 'more people than seats')
            conf['bots'] = conf['bots'][:conf['max'] - len(people)]
            seat_chairs(conf, people)
            save_table(r, conf)
        add_log(r, [(None, 'system', {'type': 'setup'})], now)
        room = public(r, seats_of(r['id']))
        hook('rooms', [room])
    woke(r['id'])
    return {'room': room}


def begin(r, seats, now):
    """the table becomes a game, its seats get their final numbers; inside a Tx -> {the seat at the table: the seat in the game}"""
    if not isinstance(seats, list) or not 2 <= len(seats) <= MAX_PLAYERS:
        raise Bad(400, 'bad seats')
    place, bots = {}, []
    for i, x in enumerate(seats):
        if not isinstance(x, dict) or not isinstance(x.get('kind'), str) or not KIND_RE.match(x['kind']):
            raise Bad(400, 'bad seat')
        color = x.get('color', SEAT_COLORS[i])
        if not isinstance(color, str) or not COLOR_RE.match(color):
            raise Bad(400, 'bad seat colour')
        if x['kind'] == 'human':
            old = integer(x, 'from', 0, MAX_PLAYERS - 1)
            if old in place:
                raise Bad(400, 'a seat twice')
            place[old] = (i, color.lower())
        else:
            net = x.get('net', '')
            if not isinstance(net, str) or (net and not WORD_RE.match(net)):
                raise Bad(400, 'bad net')
            bots.append((r['id'], i, x['kind'], net, clean(x.get('name', ''), 48) or 'Computer %d' % (i + 1), color.lower()))
    if set(place) != {x['seat'] for x in seats_of(r['id'])}:
        raise Bad(409, 'the table has changed')
    teams = teams_of(seats)
    # the seats' final numbers: first out of each other's way, then to their places
    moves = {old: new for old, (new, _) in place.items()}
    for table in ('seats', 'seat_tokens'):
        _db.execute('UPDATE %s SET seat = seat + 100 WHERE room_id = ?' % table, (r['id'],))
        for old, new in moves.items():
            _db.execute('UPDATE %s SET seat = ? WHERE room_id = ? AND seat = ?' % table, (new, r['id'], old + 100))
    hook('reseated', r['id'], moves)
    for old, (new, color) in place.items():
        _db.execute('UPDATE seats SET color = ? WHERE room_id = ? AND seat = ?', (color, r['id'], new))
    beats = {old: _beats.pop((r['id'], old)) for old in moves if (r['id'], old) in _beats}
    for old, t in beats.items():
        _beats[(r['id'], moves[old])] = t
    _db.executemany('INSERT INTO seats (room_id, seat, kind, version, name, color) VALUES (?,?,?,?,?,?)', bots)
    conf = json.loads(r['config'])
    conf = {**table_rules(conf), **({'teams': teams} if teams else {}), 'rounds': 1, 'spoils': 1, 'even': 1, 'kind': conf['kind'], 'map': conf['map'], 'mode': conf['mode'], 'growth': conf.get('growth', 3), 'cards': conf.get('cards', 1), 'relief': 1, 'edition': referee.EDITION, 'public': bool(conf.get('public')), 'owner': moves.get(0, 0), 'seats': [{k: x[k] for k in ('kind', 'net', 'name', 'color', 'bot') if isinstance(x.get(k), str)} for x in seats]}
    led = bool(LED and _judge)
    if led:
        conf = led_config(conf, conf)
        r['seed'] = ''
        _db.execute("UPDATE rooms SET seed = '' WHERE id = ?", (r['id'],))
    if len(json.dumps(conf, ensure_ascii=False).encode('utf-8')) > 4096:
        raise Bad(413, 'the room\'s config is too large')
    save_table(r, conf)
    _db.execute('INSERT OR REPLACE INTO referee (room_id, strict) VALUES (?, ?)', (r['id'], 2 if led else 1))
    add_log(r, [(None, 'system', {'type': 'start'})], now)
    settle(r, now)
    return moves


def begin_by_itself(r, now):
    """field post, and the last free place is taken: the game begins as its creator laid it out -> the moves, None: not yet"""
    conf, people = json.loads(r['config']), [x['seat'] for x in seats_of(r['id'])]
    if not conf.get('auto') or free_chairs(conf, len(people)):
        return None
    seats, left = [dict(x) for x in conf['ready']], list(people)
    places = [(i, x) for i, x in enumerate(seats) if x.get('kind') == 'human']
    if len(places) != len(people):
        return None
    war = conf['mode'] == 'scenario'
    for i, x in places:                                        # first everybody to his own place, then the newcomers to the free ones
        n = conf['chairs'].get(str(i)) if war else x.get('from')
        x['from'] = n if n in left else -1
        if n in left:
            left.remove(n)
    for i, x in places:
        if x['from'] == -1:
            x['from'] = left.pop(0)
    return begin(r, seats, now)


def api_start(rid, body, key):
    now = time.time()
    with Tx(now=True):
        r = room_row(rid)
        if not leads(r, table_seat(r, body, key)):
            raise Bad(403, 'only the creator starts the game')
        begin(r, body.get('seats'), now)
        room = public(r, seats_of(r['id']))
        hook('rooms', [room])
    woke(r['id'])
    drive(r['id'])
    return {'room': room}


def side_of(conf, seat):
    """the number of a seat's team, counted from 0 in the order of their first seats; None: no teams, or he stands alone"""
    order = teams_in(conf)
    return order.index(conf['teams'][seat]) if order and conf['teams'][seat] in order else None


def teams_in(conf):
    """the teams of two and more a game was played in, in the order of their first seats"""
    play = [t for t, x in zip(conf.get('teams') or [], conf.get('seats') or []) if x.get('kind') != 'neutral']
    return sorted({t for t in play if play.count(t) > 1 or conf.get('mode') == 'scenario'})


def api_again(rid, body, key):
    now = time.time()
    with Tx(now=True):
        old = room_row(rid)
        s = seat_by_code(old, body.get('code'), key)
        if old['state'] != 'finished':
            raise Bad(409, 'the game is not over')
        conf = json.loads(old['config'] or '{}')
        again = conf.get('again')
        if again and not rows("SELECT 1 FROM rooms WHERE id = ? AND state = 'waiting'", (again['room'],)):
            again = None                                       # that one has begun without him, or is gone: another
        if not again:
            if not allow('room', key):
                raise Bad(429, 'too many new rooms')
            writable()
            new = next_slug(old['id'])
            while _db.execute('SELECT 1 FROM rooms WHERE id = ?', (new,)).fetchone():
                new = next_slug(new)
            people = [x for x in seats_of(old['id']) if x['kind'] == 'human']
            owner = next((x for x in people if x['seat'] == conf.get('owner')), people[0])
            table = table_config({**{k: conf[k] for k in ('growth', 'cards', 'public', 'clock', 'sides') if conf.get(k) is not None and (k != 'public' or conf[k])}, 'kind': old['kind'], 'map': old['map'], 'mode': old['mode'], 'bots': [x['bot'] for x in conf.get('seats', []) if isinstance(x, dict) and WORD_RE.match(str(x.get('bot', '')))][:MAX_PLAYERS - 1]})
            table['after'] = old['id']
            if len(people) == 1:                               # alone against computers: the same place, as many of them
                table.update(max=sum(x.get('kind') != 'neutral' for x in conf['seats']), chairs={str(owner['seat']): 0} if old['mode'] == 'scenario' else {})
                seat_chairs(table, [0])
            if conf.get('teams') and table.get('sides'):       # the same sides again; who comes back finds his own (below)
                order = teams_in(conf)
                table['team'] = {k: order.index(conf['teams'][i]) for i, x in enumerate(conf['seats']) if x.get('kind') != 'neutral'
                                 for k in ['s%d' % i if old['mode'] == 'scenario' else 'h0' if i == owner['seat'] else x.get('bot')] if k and conf['teams'][i] in order[:3]}
            table['colors'] = {x['bot']: x['color'] for x in conf.get('seats', []) if isinstance(x, dict) and x.get('color') and WORD_RE.match(str(x.get('bot', '')))}
            _db.execute("INSERT INTO rooms (id, kind, map, mode, rules, seed, created, updated, config) VALUES (?,?,?,?,'',?,?,?,?)",
                        (new, table['kind'], table['map'], table['mode'], '' if LED and _judge else str(secrets.randbits(48)), int(now), int(now), json.dumps(table, separators=(',', ':'), ensure_ascii=False)))
            _db.execute("INSERT INTO seats (room_id, seat, kind, name, color, code_hash) VALUES (?,0,'human',?,?,?)", (new, owner['name'], owner['color'], sha(secrets.token_urlsafe(18))))
            again = {'room': new, 'seats': {str(owner['seat']): 0}}
        r = room_row(again['room'])
        mine = again['seats'].get(str(s['seat']))
        if mine is None or mine not in [x['seat'] for x in seats_of(r['id'])]:
            seat, _ = sit_down(r, s['name'], key, now, s['color'])
            again['seats'][str(s['seat'])] = seat['seat']
            side = side_of(conf, s['seat'])
            if side is not None and r['mode'] != 'scenario':
                table = json.loads(r['config'])
                if table.get('sides') and side < table['sides']:
                    save_table(r, dict(table, team=dict(table.get('team') or {}, **{'h%d' % seat['seat']: side})))
        else:
            seat = [x for x in seats_of(r['id']) if x['seat'] == mine][0]
            if not hook('seat_linked', r['id'], mine):
                hook('claimed', current_account(), r['id'], mine)
            seat_cookie(r, seat)
            touch(r, seat, now)
        conf['again'] = again
        _db.execute('UPDATE rooms SET config = ? WHERE id = ?', (json.dumps(conf, separators=(',', ':'), ensure_ascii=False), old['id']))
    woke(r['id'])
    return {'room': r['id'], 'seat': seat['seat'], 'url': room_url(r['id'])}


def api_rest(rid, body, key):
    """a break of a live game, for all: {do: 'ask' | 'yes' | 'no' | 'go'}. One asks, every other person who is there agrees
    (nobody else there: at once), then the game rests, as long as it takes, until somebody goes on. Kept in the room's
    config as rest: {by, yes: [seats], on: does it rest, at}; the pages hold still meanwhile (game-core.js)"""
    do, now = body.get('do'), time.time()
    if do not in ('ask', 'yes', 'no', 'go'):
        raise Bad(400, 'bad do')
    with Tx(now=True):
        r = room_row(rid)
        s = seat_by_code(r, body.get('code'), key)
        if r['kind'] != 'live' or r['state'] == 'finished' or in_lobby(r):
            raise Bad(409, 'no game to rest')
        conf = json.loads(r['config'] or '{}')
        rest = conf.get('rest')
        if rest and not rest['on'] and now - rest['at'] > REST_ASK_SECONDS:
            rest = None                                        # nobody answered: the question is over
        if do == 'ask' and not rest:
            if not allow('chat', '%s/%d' % (r['id'], s['seat'])):
                raise Bad(429, 'too many questions')
            rest = {'by': s['seat'], 'yes': [s['seat']], 'on': False, 'at': int(now)}
        elif do == 'yes' and rest and not rest['on'] and s['seat'] not in rest['yes']:
            rest['yes'].append(s['seat'])
        elif do == 'no' and rest and not rest['on'] or do == 'go' and rest and rest['on']:
            rest = None
        if rest and not rest['on'] and all(x['seat'] in rest['yes'] for x in seats_of(r['id']) if x['kind'] == 'human' and x['present']):
            rest.update(on=True, at=int(now))
        conf.pop('rest', None)
        if rest:
            conf['rest'] = rest
        r['config'] = json.dumps(conf, separators=(',', ':'), ensure_ascii=False)
        _db.execute('UPDATE rooms SET config = ? WHERE id = ?', (r['config'], r['id']))
        _clocks.look(r, seats_of(r['id']), now)
        add_log(r, [(None, 'system', {'type': 'rest', 'do': do, 'seat': s['seat'], 'rest': rest})], now)
    woke(r['id'])
    drive(r['id'])
    return {'rest': rest}


def api_giveup(rid, body, key):
    """a seat gives its game up, for good. With another person still in it the game goes on: the seat is left (the others
    let the computer play it), and it is out of its owner's open games. With nobody but computers left the game is over,
    and the strongest of them has won. Who gave up is in the room's config: gave = [seats]. A table that still waits for its game: its
    creator closes it, a guest leaves"""
    now = time.time()
    with Tx(now=True):
        r = room_row(rid)
        s = seat_by_code(r, body.get('code'), key)
        if in_lobby(r):
            if leads(r, s):
                _db.execute('DELETE FROM rooms WHERE id = ?', (r['id'],))
            else:
                get_up(r, s['seat'], now)
                add_log(r, [(None, 'system', {'type': 'setup'})], now)
            woke(r['id'])
            return {'over': leads(r, s)}
        if r['state'] == 'finished' or r['kind'] == 'bots':
            raise Bad(409, 'no game to give up')
        conf, seats = json.loads(r['config'] or '{}'), seats_of(r['id'])
        gave = conf.setdefault('gave', [])
        if s['seat'] not in gave:
            gave.append(s['seat'])
        conf.pop('rest', None)
        _db.execute('UPDATE rooms SET config = ? WHERE id = ?', (json.dumps(conf, separators=(',', ':'), ensure_ascii=False), r['id']))
        add_log(r, [(None, 'system', {'type': 'giveup', 'seat': s['seat'], 'name': s['name']})], now)
        if any(x['kind'] == 'human' and x['seat'] not in gave for x in seats):
            _db.execute('UPDATE seats SET present = 0 WHERE room_id = ? AND seat = ?', (r['id'], s['seat']))
            _beats.pop((r['id'], s['seat']), None)
            settle(r, now)
        else:
            held = json.loads(r['owners']) if r['owners'] else []
            rivals = [x['seat'] for x in seats if x['seat'] not in gave and x['kind'] != 'neutral']
            # with teams the strongest of another side than the one that gives up last: the one with the most lands together, there its largest
            foes = [n for n in rivals if not won(s['seat'], n, r['config'])] or rivals
            lands = lambda n: sum(held.count(m) for m in rivals if won(n, m, r['config']))      # noqa: E731
            winner = max(foes, key=lambda n: (lands(n), held.count(n), -n)) if foes else None
            r['state'] = 'finished'
            _db.execute("UPDATE rooms SET state = 'finished', ended = ?, winner = ?, turn_seat = NULL WHERE id = ?", (int(now), winner, r['id']))
    woke(r['id'])
    drive(r['id'])
    return {'over': r['state'] == 'finished'}


def waits_for(room, seat):
    """does this game (as public() tells it) wait for the person on this seat? It is his turn; or, by field post, the turn of a computer player or of
    somebody who gave up and nobody is there whose page could play it"""
    if not room['turn'] or room['state'] not in ('running', 'paused'):
        return False
    at, gave = room['turn']['seat'], room['config'].get('gave') or []
    if at == seat or seat in gave:
        return seat not in gave
    return (room['kind'] == 'turn' and not room['config'].get('led') and room['host'] is None
            and (at in gave or any(s['seat'] == at and s['kind'] != 'human' for s in room['seats'])))


def api_mine(body, key):
    """the rooms a browser holds codes for: each with the seat the code opens and whether it is that seat's turn"""
    asked = body.get('rooms')
    if not isinstance(asked, list) or len(asked) > 30:
        raise Bad(400, 'rooms expected, at most 30')
    out = []
    with _lock:
        if body.get('account') and current_account():        # the seats the logged-in account holds, no codes needed
            for mine_id, n in (hook('my_rooms', current_account()) or [])[:30]:
                got = rows('SELECT * FROM rooms WHERE id = ?', (mine_id,))
                if got and not any(isinstance(a, dict) and room_id(a.get('id')) == mine_id for a in asked):
                    room = public(got[0], seats_of(mine_id))
                    out.append({'id': mine_id, 'seat': n, 'room': room, 'account': True,
                                'my_turn': waits_for(room, n)})
        for a in asked:
            if not isinstance(a, dict) or not ROOM_RE.match(room_id(a.get('id'))):
                raise Bad(400, 'bad room')
            got = rows('SELECT * FROM rooms WHERE id = ?', (room_id(a['id']),))
            if not got:
                out.append({'id': room_id(a['id']), 'gone': True})
                continue
            r = got[0]
            try:
                s = seat_by_code(r, a.get('code'), key, write=False)
            except Bad as e:
                if e.status == 429:
                    raise
                out.append({'id': r['id'], 'gone': True})
                continue
            # accounts start: a logged-in browser takes over the seats it holds by code or seat cookie (account.js after
            # login or registration: {claim: true}); a seat that has an account already stays there
            if body.get('claim') and current_account() and csrf_ok(getattr(_req, 'handler', None)):
                hook('claimed', current_account(), r['id'], s['seat'])
            # accounts end
            room = public(r, seats_of(r['id']))
            out.append({'id': r['id'], 'seat': s['seat'], 'room': room,
                        'my_turn': waits_for(room, s['seat'])})
        hook('rooms', [m['room'] for m in out if 'room' in m])
    return {'now': int(time.time()), 'rooms': out}


def api_rooms(q):
    now = int(time.time())
    limit = qint(q, 'limit', 1, 100, 50)
    # a table is nobody's business but its guests', unless its creator offers it to everybody
    where, args = "num < ? AND NOT (state = 'waiting' AND COALESCE(json_extract(config, '$.lobby'), 0) AND NOT COALESCE(json_extract(config, '$.public'), 0))", [qint(q, 'before', 0, 2 ** 40, 2 ** 40)]
    st = q.get('state')
    groups = {'active': ('waiting', 'running', 'paused'), 'played': ('running', 'paused', 'finished')}
    if st:
        want = groups.get(st) or ((st,) if st in STATES else None)
        if not want:
            raise Bad(400, 'bad state')
        where += ' AND state IN (%s)' % ','.join('?' * len(want))
        args += want
    if q.get('map'):
        more, named = qmap(q)
        where += more
        args += named
    if q.get('kind'):
        if q['kind'] not in ('live', 'turn', 'bots'):
            raise Bad(400, 'bad kind')
        where += ' AND kind = ?'
        args.append(q['kind'])
    with _lock:
        found = overlay(rows('SELECT * FROM rooms WHERE %s ORDER BY num DESC LIMIT ?' % where, args + [limit]))
        if st:                                             # a bots room's state may be newer in memory than in its row
            found = [r for r in found if r['state'] in want]
        out = with_seats(found)
        maps = maps_played()
    return {'now': now, 'rooms': out, 'maps': maps}


def entries_json(rid, after, limit, kinds=None, seat=None):
    """the log after seq `after` as JSON text (the data is our own JSON, joined, not parsed again); a bots room's
    entries that are only in memory so far follow the stored ones"""
    sql, args = 'SELECT seq, seat, kind, t, data FROM log WHERE room_id = ? AND seq > ?', [rid, after]
    if kinds:
        sql += ' AND kind IN (%s)' % ','.join('?' * len(kinds))
        args += kinds
    got = _db.execute(sql + ' ORDER BY seq LIMIT ?', args + [limit]).fetchall()
    b = _bots.get(rid)
    if b and len(got) < limit:
        got += [e for e in b['entries'] if e[0] > after and (not kinds or e[2] in kinds)][:limit - len(got)]
    if seat is not None and got and any(e[2] == 'cmd' for e in got):        # a led room: this seat's own hand, from the entry on that changed it
        held = _db.execute('SELECT seq, cards FROM hands WHERE room_id = ? AND seat = ? AND seq <= ? ORDER BY seq', (rid, seat, got[-1][0])).fetchall()
        if held:
            at, out = 0, []
            for e in got:
                while at + 1 < len(held) and held[at + 1][0] <= e[0]:
                    at += 1
                out.append(e if e[2] != 'cmd' or held[at][0] > e[0] else tuple(e[:4]) + (e[4][:-1] + ',"hand":' + held[at][1] + '}',))
            got = out
    text = ','.join('{"seq":%d,"seat":%s,"kind":"%s","t":%d,"data":%s}' % (e[0], 'null' if e[1] is None else e[1], e[2], e[3], e[4]) for e in got)
    return '[' + text + ']', len(got), (got[-1][0] if got else after)


def api_join(rid, body, key):
    now = time.time()
    extra = {}
    with Tx(now=body.get('seat') is not None or body.get('code') is not None or body.get('join') is True):   # a claimed seat's code, a seat cookie's token: written at once
        r = room_row(rid)
        role, seat = 'spectator', None
        by_cookie = body.get('code') is None and seat_by_cookie(r) is not None
        if body.get('code') is not None or by_cookie or (body.get('account') and current_account() and hook('seat', current_account(), r['id']) is not None):
            s = seat_by_code(r, body.get('code'), key)
            role, seat = 'player', s['seat']
            if body.get('code') is not None and seat_by_cookie(r) != s['seat']:
                seat_cookie(r, s)                          # from now on this browser needs no code
                extra['cookie'] = True
            linked = hook('seat_linked', r['id'], s['seat']) or (current_account() and hook('seat', current_account(), r['id']) == s['seat'])
            if body.get('name') and r['state'] != 'finished' and not linked:       # a seat that belongs to an account keeps the account's name
                name = person_name(clean(body['name'], 24))
                if name and name != s['name']:
                    _db.execute('UPDATE seats SET name = ? WHERE room_id = ? AND seat = ?', (name, r['id'], seat))
                    s['name'] = name
            if r['state'] != 'finished':
                touch(r, s, now)
        elif body.get('join') is True and in_lobby(r):     # a newcomer at a table that is still being set up
            s, code = sit_down(r, body.get('name', ''), key, now)
            role, seat, extra = 'player', s['seat'], {'code': code, 'url': seat_url(r['id'], code), 'cookie': True}
            try:
                begun = begin_by_itself(r, now)
            except Bad:                                        # not as it was laid out: the creator starts it himself
                begun = None
            seat = begun[seat] if begun else seat
        elif body.get('seat') is not None:                 # an open seat is claimed: its code is made now and told once
            n = integer(body, 'seat', 0, MAX_PLAYERS - 1)
            s = [x for x in seats_of(r['id']) if x['seat'] == n and x['kind'] == 'human' and x['code_hash'] is None]
            if not s or r['state'] == 'finished':
                raise Bad(409, 'this seat is not open')
            if not allow('room', key):
                raise Bad(429, 'too many joins')
            s, code = s[0], secrets.token_urlsafe(18)
            name = person_name(clean(body.get('name', ''), 24))
            _db.execute('UPDATE seats SET code_hash = ?, name = ? WHERE room_id = ? AND seat = ?', (sha(code), name, r['id'], n))
            s['name'] = name
            touch(r, s, now)
            hook('claimed', current_account(), r['id'], n)
            seat_cookie(r, s)
            role, seat, extra = 'player', n, {'code': code, 'url': seat_url(r['id'], code), 'cookie': True}
        snap = None if led(r) else latest_snapshot(r['id'])
        start = snap[0] - 1 if snap else -1
        text, n, last = led_story(r, seat) if led(r) else entries_json(r['id'], start, LOG_PAGE)
        room = public(r, seats_of(r['id']))
        hook('rooms', [room])
        keep = persisted(r)
    woke(r['id'])
    head = dict(extra, role=role, seat=seat, room=room, seed=room['seed'], host=room['host'], end=room['end'], more=last + 1 < room['end'], boot=BOOT[0], persisted=keep,
                snapshot={'seq': snap[0], 'hash': snap[1], 'blob': snap[2]} if snap else None)
    return (json.dumps(head, ensure_ascii=False)[:-1] + ',"entries":' + text + '}').encode('utf-8')


def hung_up():
    """has this request's client gone (a page that was closed or loaded anew)?"""
    sock = _req.handler.connection
    try:
        return bool(select.select([sock], [], [], 0)[0]) and sock.recv(1, socket.MSG_PEEK) == b''
    except (OSError, ValueError):
        return True


def api_log_get(rid, q, key):
    after = int(q.get('after', '-1')) if re.match(r'^-1$|^\d{1,9}$', q.get('after', '-1')) else None
    if after is None:
        raise Bad(400, 'bad number: after')
    wait = qint(q, 'wait', 0, WAIT_MAX, 0)
    limit = qint(q, 'limit', 1, LOG_PAGE, LOG_PAGE)
    kinds = None
    if q.get('kinds'):
        kinds = q['kinds'].split(',')
        if not kinds or any(k not in ('cmd', 'event', 'system', 'chat') for k in kinds):
            raise Bad(400, 'bad kinds')
    rid = room_id(rid)
    watch(rid, key, q.get('v'))
    deadline = time.monotonic() + wait
    waiting = False
    poll = mark = None
    try:
        while True:
            with _wake:
                gen = _gen.get(rid, 0)
            with _lock:
                r = room_row(rid)
                me = request_seat(r) if rid in _calls or led(r) else None
                ticks = _clocks.tell(r, seats_of(rid), time.time()) if '"clock"' in (r['config'] or '') else None
                mark = _clocks.mark(rid) if mark is None else mark
                text, n, last = entries_json(rid, after, limit, kinds, me if led(r) else None)
                present = [x[0] for x in _db.execute('SELECT seat FROM seats WHERE room_id = ? AND present = 1 ORDER BY seat', (rid,))]
                keep = persisted(r)
                signals = signals_for(rid, me) if me is not None else []
            left = deadline - time.monotonic()
            if r['n_log'] > after + 1 or left <= 0 or r['state'] == 'finished' or signals or _clocks.mark(rid) != mark:
                break
            if not waiting:                            # a place among the waiting readers, else: come back soon
                with _lock:
                    seated = request_seat(r) is not None       # the spectators take no player's place
                with _wake:
                    w = _waits
                    if w['total'] >= (WAITS_TOTAL if seated else WAITS_WATCH) or (w['room'].get(rid, 0) >= WAITS_ROOM and not seated) or w['client'].get(key, 0) >= WAITS_CLIENT:
                        poll = 2000
                        break
                    w['total'] += 1
                    w['room'][rid] = w['room'].get(rid, 0) + 1
                    w['client'][key] = w['client'].get(key, 0) + 1
                    waiting = True
            with _wake:
                bell = _bells.setdefault(rid, threading.Condition(_wake))
                while _gen.get(rid, 0) == gen and left > 0:
                    if not bell.wait(timeout=min(left, 1.0)) and hung_up():
                        raise ConnectionResetError     # nobody hears the answer: the place is free again
                    left = deadline - time.monotonic()
    finally:
        if waiting:
            with _wake:
                w = _waits
                w['total'] -= 1
                for d, k in ((w['room'], rid), (w['client'], key)):
                    d[k] -= 1
                    if d[k] <= 0:
                        del d[k]
                if rid not in w['room']:
                    _bells.pop(rid, None)
    end = r['n_log'] if n < limit else last + 1         # a full page: the reader goes on from its last entry
    watch(rid, key, q.get('v'))
    tail = {'end': end, 'state': r['state'], 'host': r['host'], 'present': present, 'winner': r['winner'], 'watchers': watchers(rid),
            'turn': {'seat': r['turn_seat'], 'since': r['turn_since']} if r['turn_seat'] is not None and r['state'] != 'finished' else None,
            'boot': BOOT[0], 'persisted': keep, 'call': call_state(rid)}
    if ticks:
        tail['clock'] = ticks
    if signals:
        tail['signals'] = signals                          # for this seat alone, and only once
    if poll:
        tail['poll'] = poll
    return ('{"entries":' + text + ',' + json.dumps(tail)[1:]).encode('utf-8')


def from_core(d, at):
    """an event as the rules core tells it (the 'bollwerk:action' detail: {t: 'attack', p, from, to, a, d, lossA, …};
    the trainer's published games use the same shape) -> the stored replay event; None: a kind the replay does not know"""
    t = d.get('t', d.get('type'))
    g = d.get
    if t == 'turn':
        out = {'k': 'turn', 'p': g('p'), 'turn': g('turnNo', g('turn'))}
    elif t == 'phase':
        out = {'k': 'phase', 'p': g('p'), 'phase': g('phase')}
    elif t == 'trade':
        out = {'k': 'trade', 'p': g('p'), 'n': g('value', g('n', 0))}
    elif t == 'place':
        out = {'k': 'place', 'p': g('p'), 'tid': g('terr', g('tid')), 'n': g('n')}
    elif t == 'attack':
        out = {'k': 'attack', 'p': g('p'), 'from': g('from'), 'to': g('to'), 'ad': g('a', []), 'dd': g('d', []), 'la': g('lossA', 0), 'ld': g('lossD', 0),
               'conq': 1 if g('conquered') else 0, 'moved': g('moved', 0)}
    elif t == 'fortify':
        out = {'k': 'fortify', 'p': g('p'), 'from': g('from'), 'to': g('to'), 'n': g('n')}
    elif t == 'card':
        out = {'k': 'card', 'p': g('p')}
    elif t == 'eliminated':
        out = {'k': 'elim', 'p': g('p')}
        if g('by') is not None:
            out['by'] = g('by')
    elif t == 'over':
        out = {'k': 'over', 'winner': g('winner', -1)}
    else:
        return None
    out['at'] = g('at', at)
    return out


class Fold:
    """what a batch of events changes in a room's facts: the territory count, turns, duration, whose turn, the end,
    and the owners of the territories (snap, set and a conquest move them: the lobby's tiles; no rule is run).
    believe: who says so? 'core': the referee, or nobody judges here (the arena, the tests); 'later': a player, while the
    referee is away: an end is not taken from him; 'room': a player of a room that cannot be checked: it ends, without a winner"""
    def __init__(self, r, n_seats, believe='core'):
        self.r, self.n_seats, self.n_terr, self.believe = r, n_seats, r['n_terr'], believe
        self.turns, self.dur, self.cur, self.over, self.winner = r['turns'], r['duration_ms'], r['turn_seat'], False, None
        self.owners, self.moved = (json.loads(r['owners']) if r['owners'] else None), False

    def event(self, d):
        """-> the event as stored (JSON text), or None for a kind of the core's that the replay does not know (left out,
        the batch stands). Until a 'snap' told how many territories there are, territory numbers are only bounded."""
        if isinstance(d, dict) and 'k' not in d and ('t' in d or 'type' in d):
            started = self.r.get('started') or time.time()
            d = from_core(d, max(0, min(2 ** 31 - 1, int((time.time() - started) * 1000))))
            if d is None:
                return None
        if self.n_terr is None and isinstance(d, dict) and d.get('k') == 'snap' and isinstance(d.get('o'), list) and 1 <= len(d['o']) <= MAX_TERR:
            self.n_terr = len(d['o'])
        ev = valid_event(d, self.n_terr or MAX_TERR, self.n_seats)
        k = ev['k']
        if k == 'over' and self.believe == 'later':
            return None
        self.dur = max(self.dur, ev['at'])
        if k in ('turn', 'snap'):
            self.turns = max(self.turns, ev['turn'])
        if k in ('turn', 'snap', 'phase'):
            self.cur = ev['cur'] if k == 'snap' else ev['p']
        if k == 'over':
            self.over, self.winner = True, (ev['winner'] if ev['winner'] >= 0 and self.believe == 'core' else None)
        if k == 'snap':
            self.owners, self.moved = list(ev['o']), True
        elif self.owners is not None and k == 'set' and self.owners[ev['tid']] != ev['o']:
            self.owners[ev['tid']], self.moved = ev['o'], True
        elif self.owners is not None and k == 'attack' and ev['conq']:
            self.owners[ev['to']], self.moved = ev['p'], True
        return json.dumps(ev, separators=(',', ':'), ensure_ascii=False)

    def fields(self, now, state):
        """the room's columns after this batch (r is brought up to date too)"""
        r = self.r
        f = {'n_terr': self.n_terr, 'turns': self.turns, 'duration_ms': self.dur, 'state': state, 'started': r['started'] or int(now),
             'ended': int(now) if self.over else None, 'winner': self.winner, 'turn_seat': self.cur,
             'turn_since': r['turn_since'] if self.cur == r['turn_seat'] else int(now),
             'owners': json.dumps(self.owners, separators=(',', ':')) if self.owners is not None else None}
        r.update(f)
        return f

    def save(self, now, state):
        f = self.fields(now, state)
        cols = sorted(f)
        _db.execute('UPDATE rooms SET %s WHERE id = ?' % ', '.join(c + ' = ?' for c in cols), [f[c] for c in cols] + [self.r['id']])


# === the referee ===
# In a room with people every command is played by the server's own rules core (referee.py) before it is written: what is
# against the rules, or leaves another state than its sender says, is refused ('refused', the client goes back to the room's
# state). What happened, whose turn it is and who has won is the core's word; the events a client sends along are left out.
#
#   POST …/log ─▶ take_log(): may this seat send this? ─▶ Ask ─▶ judge, without the lock ─▶ take_log() again: has nothing
#                 changed meanwhile? (else 'stale base') ─▶ the commands, their events, the new state: one transaction
#
#   the table `referee` (schema/005): the state after the last command judged
#   the referee is away          the room goes on as it did before there was one (the clients check each other), but nobody wins; what
#                                was written meanwhile is judged when it is back: catch_up(), by the next command or judge_later()
#   a room from before it        its log is judged from the start, or else from its newest snapshot. Neither fits, or a command written
#                                unjudged was against the rules: `note` says why, the room goes on unchecked and counts
#                                nowhere (no winner)
class Ask(Exception):
    """the referee has to be asked first: about this case, these commands"""
    def __init__(self, case, cmds):
        super().__init__('ask')
        self.case, self.cmds = case, cmds


_unjudged = [True]                       # there may be commands nobody has judged: judge_later() looks


def case_of(r):
    """what the referee knows of room r, None when nobody judges it; the lock is held"""
    if not _judge or r['kind'] == 'bots':
        return None
    got = rows('SELECT strict, game, state, hash, n, seq, note FROM referee WHERE room_id = ?', (r['id'],))
    case = got[0] if got else {'strict': 0, 'game': None, 'state': None, 'hash': None, 'n': 0, 'seq': -1, 'note': None}
    case['games'] = [json.loads(case['game'])] if case['game'] else referee.descriptions(_judge.site, r, seats_of(r['id']))
    return case


def save_case(r, case, verdict):
    """the state after the room's last command; inside a Tx"""
    _db.execute('INSERT INTO referee (room_id, strict, game, state, hash, n, seq) VALUES (?,?,?,?,?,?,?) ON CONFLICT (room_id) DO UPDATE SET '
                'game = excluded.game, state = excluded.state, hash = excluded.hash, n = excluded.n, seq = excluded.seq',
                (r['id'], case['strict'], json.dumps(verdict.game, separators=(',', ':')), verdict.state, verdict.hash, case['n'] + verdict.ran, r['last_cmd']))


def uncheck(r, case, why):
    """this room cannot be checked (any more); inside a Tx"""
    _db.execute('INSERT INTO referee (room_id, strict, note) VALUES (?,?,?) ON CONFLICT (room_id) DO UPDATE SET note = excluded.note', (r['id'], case['strict'], why[:200]))
    note_error('referee: room %s goes on unchecked: %s' % (r['id'], why))


def believed(case, down):
    return 'room' if case and case['note'] else 'later' if case and down else 'core'


def catch_up(rid):
    """the commands of a room that were written without a referee are judged now; the lock is not held"""
    for _ in range(100):
        with _lock:
            r = room_row(rid)
            case = case_of(r) if r['state'] != 'finished' else None
            if not case or case['note'] or r['last_cmd'] <= case['seq']:
                return
            got = _db.execute("SELECT seq, seat, data FROM log WHERE room_id = ? AND kind = 'cmd' AND seq > ? ORDER BY seq", (r['id'], case['seq'])).fetchall()
            snap = latest_snapshot(r['id']) if not case['strict'] and case['seq'] < 0 else None
        cmds, n = [(seat, json.loads(data)) for _, seat, data in got], case['n']
        verdict = _judge.judge(case['games'], case['state'], n, cmds)
        if verdict and verdict.bad and snap:
            old, rest = referee.saved(_judge.site, r, snap), [c for c, e in zip(cmds, got) if e[0] >= snap[0]]
            again = _judge.judge([old[0]], old[1], old[2], rest) if old else None
            if again and not again.bad and (rest or again.hash == snap[1]):
                verdict, n = again, old[2]
                sys.stdout.write('referee: room %s is judged from its snapshot on, command %d\n' % (r['id'], n))
        if verdict is None:
            return
        now = time.time()
        with Tx():
            r = room_row(rid)
            if r['state'] == 'finished' or case_of(r) != case:
                continue                                       # another request was faster
            if verdict.bad:
                uncheck(r, case, 'command %d (entry %d): %s' % (case['n'] + verdict.ran, got[min(verdict.ran, len(got) - 1)][0], verdict.bad[1]))
                return
            save_case(dict(r, last_cmd=got[-1][0]), dict(case, n=n), verdict)
            fold = Fold(r, max(len(seats_of(rid)), len(verdict.now['alive'])))
            fold.event(verdict.now)                            # whose turn it is, who owns what
            over = 'winner' in verdict.now
            items = [(None, 'event', fold.event(e)) for e in ({'t': 'over', 'winner': verdict.now['winner']}, verdict.now)] if over else []
            fold.save(now, 'finished' if over else r['state'])
            if over:
                add_log(r, items, now)
                forget_chat(r)
                woke(r['id'])


def judge_later():
    """a thread of its own: a long log, or one with players that think ahead, takes its time"""
    while True:
        time.sleep(SWEEP_SECONDS)
        try:
            judge_waiting()
            lead_the_absent()
        except (sqlite3.Error, Bad) as e:
            note_error('referee: %s' % type(e).__name__)


def judge_waiting():
    """rooms with commands nobody has judged (from before the referee, or from while it was away)"""
    if not _judge or not _judge.ready() or not _unjudged[0]:
        return
    _unjudged[0] = False
    with _lock:
        waiting = [x[0] for x in _db.execute("SELECT r.id FROM rooms r LEFT JOIN referee f ON f.room_id = r.id WHERE r.kind <> 'bots' AND r.state <> 'finished' AND f.note IS NULL "
                                             'AND COALESCE(f.strict, 0) < 2 AND r.last_cmd > COALESCE(f.seq, -1)').fetchall()]
    for rid in waiting:
        try:
            catch_up(rid)
        except Bad:
            continue                                           # the room is gone
        if _judge.down:
            _unjudged[0] = True                                # he is away (again)
            return


# === led rooms ===
# A new room with people in it is led by the server (its config says led: true): the seed and the chance are his secret, the
# players send wishes, the computer players and whoever stands in for an absent player move here. A browser plays no rule for
# anybody else and needs no host. Rooms begun before go on the older way ("the referee" above).
#
#   POST …/act {code, batch, n, base, list: [{k, a: [numbers]}]}      n: the steps the player has seen (another number: 409 'stale', unless all that
#                                                                     came since is his own, from another window: then it is done after that)
#                                                                     after: do it once that batch is done (a page that closes, see led.js)
#        wishes (referee.py WISHES; core/src/bin/referee.rs wish)      base: his log's end; the answer brings the entries from there on
#        ─▶ the core does them with fresh chance ─▶ written and COMMITTED (Tx now) ─▶ only then answered and told: nobody can look at a
#           throw and take it back, and what somebody has seen survives a kill. A batch sent twice is done once
#
#   the log, for everybody       'cmd': a step {n, k, q: the player's batch, ev: [events], core: the state with every hand, the deck and the
#                                chance blanked, f: what a fight came to}, then the recording's events
#   the table `hands`            each seat's own cards; entries_json() adds `hand` to the steps for that seat alone
#   games, deeds                 the secret record: the seed, every wish with its chance, who did it and when (schema/007, tools/games.py)
#   swaps                        the computer players' newer nets in a game that was taken up again (renew, schema/009)
#   driver()                     the computer players' turns, one after the other; whoever is away for AWAY_SECONDS from a live game others
#                                are in has his turn played, and whoever has given up at once; with a clock
#                                (clock.py) a turn whose time is up is ended by the rules, and who lets that happen twice is played for. With nobody there the game stands at the next person's turn
DRIVERS = 4
BOT_PAUSE = 0.2                          # between two turns of computer players: the readers are not woken in a storm
_todo = {}                               # rooms that may have a move to make: id -> not before (monotonic)
_todo_news = threading.Condition()


def led(r):
    return r['kind'] != 'bots' and bool(_judge) and bool(json.loads(r.get('config') or '{}').get('led'))


def led_config(conf, room):
    """what a led room keeps of its description, checked: can this game be played?"""
    conf = dict(conf, led=True, edition=referee.EDITION, growth=integer(conf, 'growth', 0, 103, 3), cards=integer(conf, 'cards', 0, 120, 1), relief=1, rounds=1, spoils=1, even=1)      # what there is: referee.describe (GROWTHS, CARDS)
    if conf.get('clock') not in (None, 0) + clock.CHOICES:
        raise Bad(400, 'bad rules')
    teams, seats = conf.get('teams'), conf.get('seats')
    if teams is not None and not (isinstance(teams, list) and isinstance(seats, list) and len(teams) == len(seats) and all(type(t) is int and 0 <= t < len(seats) for t in teams)
                                  and len({t for t, x in zip(teams, seats) if isinstance(x, dict) and x.get('kind') != 'neutral'}) > 1):
        raise Bad(400, 'bad teams')
    if _judge.rules:
        conf['rules'] = _judge.rules
    if not isinstance(conf.get('seats'), list) or not _judge.playable(conf, room):
        raise Bad(400, 'this game cannot be played')
    return conf


def drive(rid, wait=0.0):
    """somebody looks whether room rid has a move to make"""
    with _todo_news:
        at = time.monotonic() + wait
        _todo[rid] = min(at, _todo.get(rid, at))
        _todo_news.notify()


def driver():
    while True:
        with _todo_news:
            now = time.monotonic()
            rid = min(_todo, key=_todo.get) if _todo else None
            if rid is None or _todo[rid] > now:
                _todo_news.wait(None if rid is None else _todo[rid] - now)
                continue
            del _todo[rid]
        try:
            again = lead_on(rid)
        except Bad as e:                                       # the room is gone: nothing left to do. Anything else: a room is never forgotten, its players would wait for ever
            again = None if e.status == 404 else 60.0
            if again:
                note_error('led room %s: %s' % (rid, e))
        except Exception as e:                                 # the thread must live: its rooms would stand still
            note_error('led room %s: %s: %s' % (rid, type(e).__name__, e))
            again = 10.0
        if again is not None:
            drive(rid, again)


def lead_the_absent():
    """a turn of somebody who has left: looked at every few seconds"""
    with _lock:
        got = _db.execute("SELECT r.id FROM rooms r JOIN referee f ON f.room_id = r.id AND f.strict = 2 JOIN seats s ON s.room_id = r.id AND s.seat = r.turn_seat "
                          "WHERE r.state = 'running' AND r.kind = 'live' AND s.kind = 'human' AND s.present = 0 AND s.last_seen <= ?", (int(time.time()) - AWAY_SECONDS,)).fetchall()
    for (rid,) in got:
        drive(rid)


def watch_clocks():
    """a thread of its own: the led games whose player to move has no time left. Looked at in memory only"""
    while True:
        time.sleep(0.25)
        now = time.time()
        with _lock:
            due = [rid for rid, c in _clocks.rooms.items() if c['led'] and c['ends'] is not None and now > c['ends'] + clock.GRACE]
        for rid in due:
            drive(rid)


def led_case(r):
    """a led room's game: {game, state, n}; the lock is held"""
    got = _db.execute('SELECT game, state, n FROM referee WHERE room_id = ? AND strict = 2', (r['id'],)).fetchone()
    if not got:
        raise Bad(404, 'no such game')
    return {'game': json.loads(got[0]) if got[0] else _judge.playable(json.loads(r['config']), r), 'state': got[1], 'n': got[2]}


def renew(r, now):
    """somebody comes back to a led game in which nobody has been for RESUME_SECONDS: from now on its computer players play with their
    current nets, each with his own (referee.py current), as a saved game is loaded elsewhere. Never while anybody is there. A computer
    player's turn is one step, so it is never in the middle of one; one being thought out just now is thought out again (lead_on). The
    rules, the bonuses, the map stay, and so does who stands in for the absent (`deputy`: no opponent, the net stands in each of his deeds).
    Inside a Tx"""
    gone = _db.execute("SELECT t FROM log WHERE room_id = ? AND kind = 'system' AND data = '{\"type\":\"pause\"}' ORDER BY seq DESC LIMIT 1", (r['id'],)).fetchone()
    case = led_case(r)
    if not gone or now - gone[0] / 1000 < RESUME_SECONDS or not case['state'] or referee.mover(case['state']) is None:
        return
    was = case['game']['seats']
    seats = [_judge.site.current(k) if k > 0 else k for k in was]
    if seats == was:
        return
    game, state = referee.reseated(case['game'], case['state'], seats)
    _db.execute('UPDATE referee SET game = ?, state = ? WHERE room_id = ?', (json.dumps(game, separators=(',', ':')), state, r['id']))
    _db.execute('INSERT OR REPLACE INTO swaps (room_id, n, t, seats, nets) VALUES (?,?,?,?,?)', (r['id'], case['n'], int(now * 1000), json.dumps(seats, separators=(',', ':')), json.dumps(_judge.nets(game), separators=(',', ':'))))
    # who sits there, as everybody is told
    conf, slots = json.loads(r['config']), _judge.site.slots()
    for i, k in enumerate(seats):
        if k != was[i]:
            conf['seats'][i]['net'] = slots[k - 1]
            _db.execute("UPDATE seats SET version = ? WHERE room_id = ? AND seat = ? AND version <> ''", (slots[k - 1], r['id'], i))
    r['config'] = json.dumps(conf, separators=(',', ':'), ensure_ascii=False)
    _db.execute('UPDATE rooms SET config = ? WHERE id = ?', (r['config'], r['id']))


def resting(r):
    return bool((json.loads(r['config'] or '{}').get('rest') or {}).get('on'))


def gave_up(r):
    """the seats whose people have given the game up, for good"""
    return json.loads(r['config'] or '{}').get('gave') or []


def server_moves(r, case, now):
    """-> the wish the server itself has now for this room, None: a person is to move, or the game rests or is over"""
    if r['state'] == 'finished' or resting(r):
        return None
    if not case['state']:
        return 'begin', 0, []
    cur = referee.mover(case['state'])
    if cur is None or cur >= len(case['game']['seats']):
        return None
    if case['game']['seats'][cur] != -1:
        return 'bot', cur, []
    nova, seats = [_judge.site.slots().index('nova') + 1], seats_of(r['id'])
    if cur in gave_up(r):
        return 'deputy', cur, nova                             # nobody waits for him, whatever kind of game it is
    people = [s for s in seats if s['kind'] == 'human']
    ticks = _clocks.look(r, seats, now)                        # a game with a clock (clock.py): only while somebody else is there
    if ticks and ticks['seat'] == cur and any(s['present'] and s['seat'] != cur for s in people):
        if _clocks.idle(ticks, cur):
            return 'deputy', cur, nova                         # twice without an order of his own: until he does something
        if ticks['ends'] is not None and now > ticks['ends'] + clock.GRACE:
            return 'overdue', cur, []                          # his time is up: the turn is brought to its end, nothing is begun
    away = [s for s in people if s['seat'] == cur and not s['present'] and s['last_seen'] and now - s['last_seen'] >= AWAY_SECONDS]
    if r['kind'] == 'live' and away and any(s['present'] for s in people):
        return 'deputy', cur, nova
    return None


def first_seat(game):
    return next(i for i, k in enumerate(game['seats']) if k != -2)


def lead_on(rid):
    """one move of the server's -> look again after so many seconds, or None"""
    with _lock:
        r = room_row(rid)
        case = led_case(r)
        move = server_moves(r, case, time.time())
    if not move:
        return None
    if move[0] == 'begin':
        move = ('begin', first_seat(case['game']), [])
    done = _judge.lead(case['game'], case['state'], [move])
    if done is None:
        return 2.0                                             # he is away: the game waits for him
    if done.bad or not done.steps:
        note_error('led room %s: %s: %s' % (rid, move[0], done.bad and done.bad[1]))
        return 60.0
    with Tx(now=True):
        r = room_row(rid)
        if led_case(r) != case or not server_moves(r, case, time.time()):
            return 0.0                                         # something came between: this throw never happened
        write_steps(r, case, done, None if move[0] == 'begin' else move[1], None, time.time(), own=False)
    woke(r['id'])
    return BOT_PAUSE


def whose(game, step, seat):
    """who did it: what is learnt from people must not be a computer's in their place"""
    slots = _judge.site.slots()
    if step.kind == 'begin':
        return 'server'
    if step.kind == 'deputy':
        return 'deputy:' + slots[step.a[0] - 1]
    if step.kind == 'overdue':
        return 'clock'
    if step.kind == 'bot':
        return 'net:' + slots[game['seats'][seat] - 1] if game['seats'][seat] > 0 else 'builtin'
    return 'human'


def write_steps(r, case, done, seat, batch, now, own=True):
    """what the core did into the log, the hands, the room's facts; inside a Tx that commits"""
    fold = Fold(r, max(len(case['game']['seats']), case['state'][21] if case['state'] else done.state[21]))
    items, hands, n = [], [], case['n']
    have = {s: json.loads(c) for s, c in _db.execute('SELECT seat, cards FROM hands WHERE room_id = ? ORDER BY seq', (r['id'],))}
    if not case['state']:                                  # the deal: all it takes to play this game again (schema/007)
        _db.execute('INSERT INTO games (room_id, t, seed, game, map, rules, nets) VALUES (?,?,?,?,?,?,?)', (r['id'], int(now * 1000), str(done.seed), json.dumps(case['game'], separators=(',', ':')),
                    _judge.site.rules(case['game']['map'], case['game']['edition']), _judge.rules, json.dumps(_judge.nets(case['game']), separators=(',', ':'))))
    core = _db.execute('SELECT core FROM deeds WHERE room_id = ? AND core IS NOT NULL ORDER BY n DESC LIMIT 1', (r['id'],)).fetchone()
    for step in done.steps:
        _db.execute('INSERT INTO deeds (room_id, n, t, seat, who, kind, a, chance, core) VALUES (?,?,?,?,?,?,?,?,?)', (r['id'], n + 1, int(now * 1000), seat, whose(case['game'], step, seat),
                    step.kind, json.dumps(step.a, separators=(',', ':')), str(step.chance), None if core and core[0] == _judge.core() else _judge.core()))
        core = (_judge.core(),)
        at, n = r['n_log'] + len(items), n + 1
        items.append((seat, 'cmd', {'n': n, 'k': step.kind, 'q': batch, 'ev': [e for e in step.events if 'k' not in e], 'core': base64.b64encode(step.view).decode('ascii'),
                                    **({'f': step.fight} if step.fight else {})}))
        items += [(None, 'event', fold.event(e)) for e in step.events]
        for p, cards in step.hands.items():
            if p < len(case['game']['seats']) and case['game']['seats'][p] == -1 and have.get(p, []) != cards:
                hands.append((r['id'], p, at, json.dumps(cards, separators=(',', ':'))))
                have[p] = cards
    fold.save(now, 'finished' if fold.over else 'running' if r['state'] == 'waiting' else r['state'])
    add_log(r, items, now)
    if seat is not None:
        _clocks.played(r['id'], seat, own, now)
    _clocks.look(r, seats_of(r['id']), now)
    _db.executemany('INSERT INTO hands (room_id, seat, seq, cards) VALUES (?,?,?,?)', hands)
    _db.execute('UPDATE referee SET game = ?, state = ?, n = ?, seq = ? WHERE room_id = ?', (json.dumps(case['game'], separators=(',', ':')), done.state, n, r['last_cmd'], r['id']))
    if r['host'] is None and r['state'] == 'running':
        settle(r, now)                                         # begun with nobody there
    if fold.over:
        forget_chat(r)


def led_story(r, seat):
    """what who joins a led room needs: the talk so far, and the steps from his own last one on (what happened meanwhile) -> as entries_json"""
    own = _db.execute("SELECT MAX(seq) FROM log WHERE room_id = ? AND kind = 'cmd' AND seat = ?", (r['id'], seat)).fetchone()[0] if seat is not None else None
    start = min(max(own or 0, r['n_log'] - 1200), max(0, r['last_cmd']))
    talk = entries_json(r['id'], -1, LOG_PAGE, ['chat'])[0]
    text, n, last = entries_json(r['id'], start - 1, LOG_PAGE, None, seat)
    old = [e for e in json.loads(talk) if e['seq'] < start]
    return ('[' + json.dumps(old, separators=(',', ':'), ensure_ascii=False)[1:-1] + (',' if old and n else '') + text[1:], n + len(old), last)


def wished(r, seat, batch):
    """has this batch been done? Looked up in the seat's last steps, not compared with the last number: a seat may be played from two pages
    whose clocks disagree (site/room.js counts from the clock), and a line of chat may overtake a wish"""
    last = _db.execute("SELECT substr(data, 1, 80) FROM log WHERE room_id = ? AND kind = 'cmd' AND seat = ? ORDER BY seq DESC LIMIT 200", (r['id'], seat))
    return any('"q":%d,' % batch in head for head, in last)    # write_steps() puts it in front


def own_since(r, seat, n):
    """the steps after the n-th: -> (were there only this seat's own, was there one of its own?). The same player at two windows: what the
    other one has done meanwhile does not undo a wish, it comes after it"""
    since = _db.execute('SELECT who, seat FROM deeds WHERE room_id = ? AND n > ?', (r['id'], n)).fetchall()
    mine = [w == 'human' and s == seat for w, s in since]
    return bool(mine) and all(mine), any(mine)


def api_act(rid, body, key):
    wishes, batch, n = body.get('list'), integer(body, 'batch', 0, 2 ** 53), integer(body, 'n', 0, MAX_LOG * 4)
    base = integer(body, 'base', 0, MAX_LOG * 4)               # a led log may be longer than another (below), and has the talk and the computers' turns behind that
    if not isinstance(wishes, list) or not 1 <= len(wishes) <= 60:
        raise Bad(400, 'wishes expected')
    asked = done = None
    if body.get('after') is not None:                          # a page that closes sends its last wishes side by side: these stand on that batch
        after, end = integer(body, 'after', 0, 2 ** 53), time.time() + 3
        while True:
            with Tx():
                r = room_row(rid)
                if wished(r, seat_by_code(r, body.get('code'), key)['seat'], after):
                    break
            if time.time() > end:
                raise Bad(409, 'what these wishes stand on has not been done')
            time.sleep(0.05)

    def answer(r, s, status, **more):
        text, _, last = entries_json(r['id'], base - 1, LOG_PAGE, None, s['seat'])
        head = json.dumps(dict(more, end=min(r['n_log'], last + 1) if last >= base else r['n_log'], state=r['state'], persisted=persisted(r), boot=BOOT[0]), ensure_ascii=False)
        return status, (head[:-1] + ',"entries":' + text + '}').encode('utf-8')
    for _ in range(4):
        with Tx(now=True):
            now = time.time()
            r = room_row(rid)
            s = seat_by_code(r, body.get('code'), key)
            if not led(r):
                raise Bad(409, 'the server does not lead this room')
            touch(r, s, now)
            case = led_case(r)
            if case['n'] != n and wished(r, s['seat'], batch):
                return answer(r, s, 200, dup=True)             # sent twice: done once (nothing done since: then it was not)
            if r['state'] == 'finished':
                return answer(r, s, 409, error='the room is finished')
            own, any_own = own_since(r, s['seat'], n) if case['n'] > n else (False, False)
            if case['n'] != n and not own or not case['state']:
                return answer(r, s, 409, error='stale', own=any_own)
            if resting(r):
                return answer(r, s, 409, error='refused', code=19, reason='the game rests')
            if referee.mover(case['state']) != s['seat'] or s['seat'] in gave_up(r):
                return answer(r, s, 409, error='refused', code=2, reason='another seat is to move', own=any_own)
            if _clocks.late(r, seats_of(r['id']), s['seat'], now):
                return answer(r, s, 409, error='refused', code=20, reason='the time is up')
            if asked == case:
                if done is None:
                    raise Bad(503, 'the referee is away')      # the page sends it again; nothing has happened
                if done.steps:
                    if r['n_log'] > MAX_LOG * 2 or r['n_bytes'] > MAX_LOG_BYTES * 4:
                        raise Bad(413, 'the room\'s log is full')
                    write_steps(r, case, done, s['seat'], batch, now)
                out = answer(r, s, 409 if done.bad else 200, **({'error': 'refused', 'code': done.bad[0], 'reason': done.bad[1]} if done.bad else {}))
                break
        good, bad = [], None
        for it in wishes:
            try:
                kind, a = referee.wish(it)
            except referee.Refused as e:
                bad = (e.code, e.reason)
                break
            good.append((kind, s['seat'], a))
        asked, done = case, _judge.lead(case['game'], case['state'], good) if good else referee.Led([], bad, case['game'], case['state'], None)
        if done and bad and not done.bad:
            done = done._replace(bad=bad)
    else:
        raise Bad(503, 'busy')
    if done.steps:
        woke(r['id'])
        drive(r['id'])
    return out


def api_log_post(rid, body, key):
    entries = body.get('entries')
    if not isinstance(entries, list):
        raise Bad(400, 'entries expected')
    if len(entries) > MAX_BATCH:
        raise Bad(413, 'too many entries in one batch')
    base = integer(body, 'base', 0, MAX_LOG)
    batch = integer(body, 'batch', 0, 2 ** 53) if body.get('batch') is not None else None
    if _judge and any(isinstance(e, dict) and e.get('kind') == 'cmd' for e in entries):
        catch_up(room_id(rid))
    asked = verdict = None
    for _ in range(3):
        try:
            out = take_log(rid, body, key, entries, base, batch, asked, verdict)
        except Ask as q:                                       # raised before anything was written
            asked, verdict = q.case, _judge.judge(q.case['games'], q.case['state'], q.case['n'], q.cmds)
            continue
        woke(room_id(rid))
        if body.get('tell') is True and out[0] == 200:         # what the room has since base: the sender need not ask for it
            with _lock:
                r = room_row(rid)
                me = seat_by_code(r, body.get('code'), key)['seat'] if led(r) else None      # a led room: with his own hand
                text, n, last = entries_json(r['id'], base - 1, LOG_PAGE, None, me)
                head = dict(out[1], end=r['n_log'], persisted=persisted(r), boot=BOOT[0])
            return 200, (json.dumps(head)[:-1] + ',"entries":' + text + '}').encode('utf-8')
        return out
    return 409, {'error': 'stale base', 'end': base, 'boot': BOOT[0]}


def ruling(r, case, asked, verdict, cmds):
    """-> (the verdict that counts for these commands or None: nobody judges them, is the referee away); raises Ask when he
    has to be asked first; inside a Tx"""
    if not case or case['note']:
        return None, False
    if r['last_cmd'] > case['seq']:                            # catch_up() could not: he is away
        return None, True
    if asked != case:
        raise Ask(case, cmds)
    if verdict is None:
        return None, True
    if verdict.bad and not case['strict'] and case['n'] == 0:
        uncheck(r, case, 'the first command: ' + verdict.bad[1])
        case['note'] = verdict.bad[1]
        return None, False
    return verdict, False


def refused(r, s, case, verdict):
    code, why = verdict.bad
    sys.stdout.write('refused: room %s seat %d command %d: %s\n' % (r['id'], s['seat'], case['n'] + verdict.ran, why))
    return 409, {'error': 'refused', 'code': code, 'reason': why, 'end': r['n_log'], 'boot': BOOT[0]}


def told(r, case, verdict, cmds):
    """the events the core tells of these commands: [(which command, the event)], the start of the game with its first entry"""
    taken = next((i for i, (_, d) in enumerate(cmds) if d['k'] == 'seat'), None)      # a late start: the opening before it is not told
    return [(at, e) for at, e in verdict.events if (at >= taken if taken is not None else at >= 0 or r['n_events'] == 0)]


def take_log(rid, body, key, entries, base, batch, asked, verdict):
    now = time.time()
    with Tx():
        r = room_row(rid)
        s = seat_by_code(r, body.get('code'), key)
        if led(r) and (body.get('restore') or any(not isinstance(e, dict) or e.get('kind') != 'chat' for e in entries)):
            return 409, {'error': 'refused', 'code': 4, 'reason': 'the server leads this room', 'end': r['n_log'], 'boot': BOOT[0]}
        if body.get('restore'):
            return restore(r, s, entries, now, asked, verdict)
        if r['state'] == 'finished':
            return 409, {'error': 'the room is finished', 'end': r['n_log']}
        if batch is not None and batch <= s['last_batch']:
            return 200, {'end': r['n_log'], 'first': r['n_log'], 'dup': True, 'last': s['last_batch']}       # sent twice: already here
        if in_lobby(r) and any(not isinstance(e, dict) or e.get('kind') != 'chat' for e in entries):
            return 409, {'error': 'the game has not begun', 'end': r['n_log'], 'boot': BOOT[0]}
        touch(r, s, now)
        if any(isinstance(e, dict) and e.get('kind') == 'cmd' for e in entries) and r['last_cmd'] >= base:
            return 409, {'error': 'stale base', 'end': r['n_log'], 'boot': BOOT[0]}
        seats = seats_of(r['id'])
        cmds, chats = [], 0
        for e in entries:
            if not isinstance(e, dict) or e.get('kind') not in ('cmd', 'event', 'chat'):
                raise Bad(400, 'bad entry')
            if e['kind'] == 'cmd':
                target = integer(e, 'seat', 0, len(seats) - 1, s['seat'])
                away = target in gave_up(r) or (r['kind'] == 'live' and seats[target]['kind'] == 'human' and not seats[target]['present'] and seats[target]['last_seen']
                        and now - seats[target]['last_seen'] >= AWAY_SECONDS - 2)
                if target == s['seat'] and _clocks.late(r, seats, target, now):
                    return 409, {'error': 'refused', 'code': 20, 'reason': 'the time is up', 'end': r['n_log'], 'boot': BOOT[0]}
                stands_in = seats[target]['kind'] == 'human' and _clocks.open(r, seats, target, now)       # his time is up: whoever is there ends his turn
                if target != s['seat'] and not stands_in and (r['host'] != s['seat'] or (seats[target]['kind'] == 'human' and not away)):
                    raise Bad(403, 'only the host plays the computer seats, and nobody another human\'s who is here')
                if len(json.dumps(e.get('data'), separators=(',', ':'), ensure_ascii=False).encode('utf-8')) > MAX_CMD_BYTES:
                    raise Bad(413, 'a command is too large')
                cmds.append((target, e.get('data')))
            elif e['kind'] == 'event':
                # a player's own commands bring the events they produced; events alone are the host's
                if r['host'] != s['seat'] and not any(isinstance(x, dict) and x.get('kind') == 'cmd' for x in entries):
                    raise Bad(403, 'only the host records events')
            else:
                chats += 1
        if cmds and (json.loads(r['config'] or '{}').get('rest') or {}).get('on'):
            return 409, {'error': 'refused', 'code': 19, 'reason': 'the game rests', 'end': r['n_log'], 'boot': BOOT[0]}
        case, down, judged = None, False, None
        if len(entries) > chats:
            case = case_of(r)
            if case and not case['note'] and not cmds and r['n_events']:
                judged = referee.Verdict(0, None, [], None, None, None, None)      # events alone, after the start: not his to tell
            else:
                judged, down = ruling(r, case, asked, verdict, cmds)
            if judged and judged.bad:
                return refused(r, s, case, judged)
            if down:
                _unjudged[0] = True
        news = told(r, case, judged, cmds) if judged else []
        fold = Fold(r, max([len(seats)] + [len(e['alive']) for _, e in news if 'alive' in e]), believed(case, down))
        items, size, at = [], 0, -1

        def happened(upto):
            while news and news[0][0] <= upto:
                items.append((None, 'event', fold.event(news.pop(0)[1])))      # nobody's entry: the server's
        happened(-1)
        for e in entries:
            if e['kind'] == 'chat':
                # free text from the internet: a string, cleaned, at most 300 characters, kept and served as plain text
                d = e.get('data')
                text = clean(d.get('text') if isinstance(d, dict) else None, 300)
                if not text:
                    raise Bad(400, 'an empty message')
                if not allow('chat', '%s/%d' % (r['id'], s['seat'])):
                    raise Bad(429, 'too many messages, wait a moment')
                items.append((s['seat'], 'chat', json.dumps({'name': s['name'], 'text': text}, separators=(',', ':'), ensure_ascii=False)))
            elif e['kind'] == 'cmd':
                at += 1
                target, d = cmds[at]
                items.append((target, 'cmd', json.dumps({k: d[k] for k in ('k', 'a', 's', 'h', 'n')} if judged else d, separators=(',', ':'), ensure_ascii=False)))
                happened(at)
            elif not judged:
                data = fold.event(e.get('data'))
                if data is not None:
                    items.append((s['seat'], 'event', data))
        size = sum(len(x[2].encode('utf-8')) for x in items)
        if r['n_log'] + len(items) > MAX_LOG or r['n_bytes'] + size > MAX_LOG_BYTES:
            raise Bad(413, 'the room\'s log is full')
        writable()
        first = r['n_log']
        if items:
            if len(items) > chats:                         # chat alone does not start a game
                fold.save(now, 'finished' if fold.over else 'running' if r['state'] == 'waiting' else r['state'])
            add_log(r, items, now)
            for target in {t for t, _ in cmds}:
                _clocks.played(r['id'], target, target == s['seat'], now)
            _clocks.look(r, seats, now)
            if judged and cmds:
                save_case(r, case, judged)
            if fold.over:
                forget_chat(r)
            if chats:
                _db.execute('UPDATE rooms SET n_chat = n_chat + ? WHERE id = ?', (chats, r['id']))
        if batch is not None:
            _db.execute('UPDATE seats SET last_batch = ? WHERE room_id = ? AND seat = ?', (batch, r['id'], s['seat']))
        return 200, {'end': r['n_log'], 'first': first, 'persisted': persisted(r), 'boot': BOOT[0]}


SYSTEM_TYPES = ('join', 'leave', 'host', 'pause', 'resume', 'hide', 'call', 'setup', 'start', 'rest', 'giveup')


def restore(r, s, entries, now, asked=None, verdict=None):
    """after a kill the server lost up to one interval of this room's log; a seated client hands the lost tail back as
    it had it: entries with their seq, contiguous from the log's end, any kind and seat (their order is the game's).
    Only for RESTORE_SECONDS after a start. What is already here again (another client was faster) is skipped. The
    commands are judged like new ones, and the events are the core's again: it tells the same ones in the same places"""
    if time.time() - STARTED > RESTORE_SECONDS:
        return 409, {'error': 'nothing to restore', 'end': r['n_log'], 'boot': BOOT[0]}
    if r['state'] == 'finished':
        return 409, {'error': 'the room is finished', 'end': r['n_log'], 'boot': BOOT[0]}
    seats = seats_of(r['id'])
    cmds = [(e.get('seat'), e.get('data')) for e in entries if isinstance(e, dict) and e.get('kind') == 'cmd' and isinstance(e.get('seq'), int) and e['seq'] >= r['n_log']]
    case = case_of(r)
    judged, down = ruling(r, case, asked, verdict, cmds) if cmds or (case and r['n_events'] == 0) else (None, False)
    if judged and judged.bad:
        return refused(r, s, case, judged)
    if down:
        _unjudged[0] = True
    owed, at = told(r, case, judged, cmds) if judged else [], -1
    items, size, fold = [], 0, Fold(r, max([len(seats)] + [len(e['alive']) for _, e in owed if 'alive' in e]), believed(case, down))
    want = r['n_log']
    for e in entries:
        if not isinstance(e, dict) or e.get('kind') not in ('cmd', 'event', 'system', 'chat'):
            raise Bad(400, 'bad entry')
        seq = integer(e, 'seq', 0, MAX_LOG)
        if seq < r['n_log']:
            continue
        if seq != want:
            return 409, {'error': 'a gap', 'end': r['n_log'], 'boot': BOOT[0]}
        want += 1
        seat = integer(e, 'seat', 0, len(seats) - 1) if e.get('seat') is not None else None
        t = integer(e, 't', 0, int(now * 1000) + 60000, int(now * 1000))
        if e['kind'] == 'cmd':
            at += 1
            data = json.dumps(e.get('data'), separators=(',', ':'), ensure_ascii=False)
            if seat is None or len(data.encode('utf-8')) > MAX_CMD_BYTES:
                raise Bad(400, 'bad command')
        elif e['kind'] == 'chat':
            d = e.get('data') if isinstance(e.get('data'), dict) else {}
            if seat is None:
                raise Bad(400, 'bad chat entry')
            data = json.dumps({'name': clean(d.get('name', ''), 24), 'text': clean(d.get('text', ''), 300)}, separators=(',', ':'), ensure_ascii=False)
        elif e['kind'] == 'event':
            d = e.get('data')
            if case and not case['note'] and not down:         # the core's own, with the time it had
                seat = None
                d = {**owed.pop(0)[1], 'at': integer(d, 'at', 0, 2 ** 31 - 1, 0)} if owed and owed[0][0] <= at and isinstance(d, dict) else None
            data = fold.event(d) if d is not None else None
            if data is None:
                data = '{"k":"log","at":0,"text":""}'      # keeps the seqs as the clients had them
        else:
            d = e.get('data')
            if not isinstance(d, dict) or d.get('type') not in SYSTEM_TYPES:
                raise Bad(400, 'bad system entry')
            sys_d = {'type': d['type']}
            if d.get('seat') is not None:
                sys_d['seat'] = integer(d, 'seat', 0, len(seats) - 1)
            elif d['type'] == 'host':
                sys_d['seat'] = None
            if d.get('name') is not None:
                sys_d['name'] = clean(d['name'], 24)
            if d.get('reason') in ('left', 'timeout'):
                sys_d['reason'] = d['reason']
            if d['type'] == 'hide':
                sys_d['seq'] = integer(d, 'seq', 0, MAX_LOG)
            data, seat = json.dumps(sys_d, separators=(',', ':'), ensure_ascii=False), None
        items.append((seat, e['kind'], data, t))
        size += len(data.encode('utf-8'))
    for _, d in owed:                                          # the batch ended between a command and its events: the next one begins with them
        items.append((None, 'event', fold.event(d)))
    if r['n_log'] + len(items) > MAX_LOG or r['n_bytes'] + size > MAX_LOG_BYTES:
        raise Bad(413, 'the room\'s log is full')
    if items:
        writable()
        fold.save(now, 'finished' if fold.over else 'running' if r['state'] == 'waiting' else r['state'])
        add_log(r, items, now)
        if judged and cmds:
            save_case(r, case, judged)
        touch(r, s, now)
    return 200, {'end': r['n_log'], 'restored': len(items), 'persisted': persisted(r), 'boot': BOOT[0]}


def forget_chat(r):
    """the round is over: what was said in it goes for good (the entries stay, empty: the log has no gaps); inside a Tx"""
    _db.execute("UPDATE log SET data = '{\"name\":\"\",\"text\":\"\",\"hidden\":1}' WHERE room_id = ? AND kind = 'chat'", (r['id'],))


def api_chat_hide(rid, body, key, handler):
    """a chat message is taken away: by the room's creator (its first human seat) or the admin. Its text is removed from
    the log for good; a system entry tells everyone who has it on the screen."""
    now = time.time()
    with Tx():
        r = room_row(rid)
        if handler.headers.get('X-Admin-Key') or (current_account() or {}).get('admin'):
            need_admin_locked(handler, key)
        else:
            s = seat_by_code(r, body.get('code'), key)
            first = _db.execute("SELECT MIN(seat) FROM seats WHERE room_id = ? AND kind = 'human'", (r['id'],)).fetchone()[0]
            if s['seat'] != first:
                raise Bad(403, 'only the room\'s creator or the admin hides a message')
        seq = integer(body, 'seq', 0, MAX_LOG)
        row = _db.execute("SELECT data FROM log WHERE room_id = ? AND seq = ? AND kind = 'chat'", (r['id'], seq)).fetchone()
        if not row:
            raise Bad(404, 'no such message')
        d = json.loads(row[0])
        if not d.get('hidden'):
            _db.execute('UPDATE log SET data = ? WHERE room_id = ? AND seq = ?', (json.dumps({'name': d.get('name', ''), 'text': '', 'hidden': 1}, separators=(',', ':'), ensure_ascii=False), r['id'], seq))
            _db.execute('UPDATE rooms SET n_hidden = n_hidden + 1 WHERE id = ?', (r['id'],))
            add_log(r, [(None, 'system', {'type': 'hide', 'seq': seq})], now)
    woke(r['id'])
    return {'ok': True, 'seq': seq}


# === calls ===
# A voice call between the players of a room is peer to peer (WebRTC); the server only passes the small messages the
# browsers need to find each other (offer, answer, candidate, hangup), from one seat in the call to another seat in
# the call. Memory only: never in the database, the log or the replay, gone once delivered or after a minute. No audio
# ever touches the server. The log notes only THAT a call began and ended (system entries {type: 'call'}).
_calls = {}                              # room -> {'in': {seat: muted}, 'queue': {seat: [(time, from, data)]}}
_call_stats = {'day': '', 'today': 0}
SIGNAL_TYPES = ('offer', 'answer', 'candidate', 'hangup')
SIGNAL_MAX_BYTES = 16 * 1024
SIGNAL_SECONDS = 60
STUN = [u for u in os.environ.get('BOLLWERK_STUN', 'stun:stun.l.google.com:19302,stun:stun.cloudflare.com:3478').split(',') if re.match(r'^stuns?:[A-Za-z0-9.-]+(:\d+)?$', u)]


def call_state(rid):
    c = _calls.get(rid)
    return {'in': sorted(c['in']), 'muted': sorted(k for k, v in c['in'].items() if v)} if c and c['in'] else None


def call_drop(r, seat, now):
    """a seat is out of the call (it left it, or left the room); the last one out ends the call; inside a Tx"""
    c = _calls.get(r['id'])
    if not c or seat not in c['in']:
        return
    del c['in'][seat]
    c['queue'].pop(seat, None)
    if not c['in']:
        del _calls[r['id']]
        if r['state'] != 'finished':
            add_log(r, [(None, 'system', {'type': 'call', 'state': 'end'})], now)


def signals_for(rid, seat):
    """what waits for this seat, taken out of the queue (what is older than a minute is dropped)"""
    c = _calls.get(rid)
    if not c or seat not in c['queue']:
        return []
    now = time.time()
    out = [{'from': f, 'data': d} for t, f, d in c['queue'].pop(seat) if now - t <= SIGNAL_SECONDS]
    return out


def api_call(rid, body, key):
    action = body.get('action')
    if action not in ('join', 'leave', 'signal', 'mute'):
        raise Bad(400, 'bad action')
    now = time.time()
    with Tx():
        r = room_row(rid)
        s = seat_by_code(r, body.get('code'), key)          # seated players only: a spectator neither sends nor receives
        seat = s['seat']
        if r['state'] == 'finished':
            raise Bad(409, 'the room is finished')
        c = _calls.get(r['id'])
        if action == 'join':
            touch(r, s, now)
            if not c:
                c = _calls[r['id']] = {'in': {}, 'queue': {}}
                day = time.strftime('%Y-%m-%d')
                if _call_stats['day'] != day:
                    _call_stats.update(day=day, today=0)
                _call_stats['today'] += 1
                add_log(r, [(None, 'system', {'type': 'call', 'state': 'start'})], now)
            c['in'].setdefault(seat, False)
        elif action == 'leave':
            call_drop(r, seat, now)
        elif not c or seat not in c['in']:
            raise Bad(403, 'join the call first')
        elif action == 'mute':
            c['in'][seat] = bool(body.get('muted'))
        else:
            to = integer(body, 'to', 0, MAX_PLAYERS - 1)
            data = body.get('data')
            if to == seat or to not in c['in']:
                raise Bad(403, 'that seat is not in the call')      # nobody is reached who did not join
            if not isinstance(data, dict) or data.get('type') not in SIGNAL_TYPES or len(json.dumps(data)) > SIGNAL_MAX_BYTES:
                raise Bad(400 if not isinstance(data, dict) or data.get('type') not in SIGNAL_TYPES else 413, 'bad signal')
            if not allow('signal', '%s/%d' % (r['id'], seat)):
                raise Bad(429, 'too many signals')
            q = c['queue'].setdefault(to, [])
            q[:] = [x for x in q if now - x[0] <= SIGNAL_SECONDS][-99:]
            q.append((now, seat, data))
        out = {'call': call_state(r['id'])}
    woke(r['id'])
    return out


def api_ice():
    """what the browsers use to find a way to each other: public STUN servers (BOLLWERK_STUN). No TURN relay: where
    both sides sit behind strict NATs the call does not connect (a relay would be a service of its own)"""
    return {'iceServers': [{'urls': STUN}] if STUN else [], 'turn': False}


def request_seat(r):
    """the seat a read request speaks for, when it says so: the seat cookie, or the code in the X-Seat-Code header"""
    n = seat_by_cookie(r)
    h = getattr(_req, 'handler', None)
    code = h.headers.get('X-Seat-Code') if h is not None else None
    if n is None and code and 8 <= len(code) <= 100:
        want = sha(code)
        for s in seats_of(r['id']):
            if s['code_hash'] and hmac.compare_digest(want, s['code_hash']):
                n = s['seat']
    if n is None and current_account():
        n = hook('seat', current_account(), r['id'])
    return n


def api_snapshot_post(rid, body, key):
    h, blob = body.get('hash'), body.get('blob')
    if not isinstance(h, str) or not HASH_RE.match(h):
        raise Bad(400, 'bad hash')
    if blob is not None and (not isinstance(blob, str) or len(blob) > MAX_BLOB):
        raise Bad(413 if isinstance(blob, str) else 400, 'bad blob')
    now = time.time()
    with Tx():
        r = room_row(rid)
        s = seat_by_code(r, body.get('code'), key)
        seq = integer(body, 'seq', 0, r['n_log'])
        if led(r):
            return {'seq': seq, 'match': None, 'stored': False}
        have = _db.execute('SELECT hash FROM snapshots WHERE room_id = ? AND seq = ?', (r['id'], seq)).fetchone()
        if have:                                           # the first one stands; a second tells whether it agrees
            return {'seq': seq, 'match': have[0] == h, 'stored': False}
        case = case_of(r) if r['state'] != 'finished' else None
        if case and not case['note']:                      # who joins begins with it: only the state the referee has himself
            if case['seq'] != r['last_cmd'] or r['last_cmd'] >= seq or not case['state']:
                return {'seq': seq, 'match': None, 'stored': False}
            if case['hash'] != h:
                return {'seq': seq, 'match': False, 'stored': False}
            blob = snapshot_of(r, case, blob) if blob is not None else None
        if blob is None:
            return {'seq': seq, 'match': None, 'stored': False}
        writable()
        _db.execute('INSERT INTO snapshots (room_id, seq, hash, blob, t) VALUES (?,?,?,?,?)', (r['id'], seq, h, blob, int(now)))
        _pend['bytes'] += len(blob)
        _pend['room_bytes'][r['id']] = _pend['room_bytes'].get(r['id'], 0) + len(blob)
        _db.execute('DELETE FROM snapshots WHERE room_id = ? AND seq NOT IN (SELECT seq FROM snapshots WHERE room_id = ? ORDER BY seq DESC LIMIT ?)',
                    (r['id'], r['id'], KEEP_SNAPSHOTS))
        if r['state'] != 'finished':
            touch(r, s, now)
        return {'seq': seq, 'match': True, 'stored': True}


def snapshot_of(r, case, blob):
    """a client's snapshot of a judged room: the referee's state, with the game's description as the page wants it (names and
    colours with it), when that describes this game; else None"""
    try:
        conf = dict(json.loads(blob)['config'], edition=case['games'][0]['edition'])
        same = referee.describe(_judge.site, conf, r) == case['games'][0] and conf.get('map') == r['map'] and conf.get('rules') == _judge.rules
    except (KeyError, TypeError, ValueError, AttributeError, OverflowError, RecursionError):
        same = False
    return json.dumps({'v': 1, 'n': case['n'], 'core': base64.b64encode(case['state']).decode('ascii'), 'config': conf}, separators=(',', ':'), ensure_ascii=False) if same else None


def latest_snapshot(rid):
    """(seq, hash, blob) of a room's newest snapshot, or None; a bots room's waits in memory until the machine-only flush"""
    b = _bots.get(rid)
    if b and b.get('snap'):
        return b['snap']
    return _db.execute('SELECT seq, hash, blob FROM snapshots WHERE room_id = ? ORDER BY seq DESC LIMIT 1', (rid,)).fetchone()


def api_snapshot_get(rid):
    with _lock:
        r = room_row(rid)
        snap = None if led(r) else latest_snapshot(r['id'])
    return {'snapshot': {'seq': snap[0], 'hash': snap[1], 'blob': snap[2]} if snap else None}


def api_presence(rid, body, key):
    state = body.get('state', 'here')
    if state not in ('here', 'left'):
        raise Bad(400, 'bad state')
    now, said = time.time(), {'ready': integer(body, 'ready', 0, ARMY) if body.get('ready') is not None else None, 'awake': body.get('awake') is True}
    with _lock:                                            # the plain heartbeat of a seat that is here: memory only, no write
        r = room_row(rid)
        s = seat_by_code(r, body.get('code'), key)
        if state == 'here' and (said['awake'] or said['ready'] is not None) and _clocks.heard(r, seats_of(r['id']), s['seat'], now, **said):
            woke(r['id'])
        if r['state'] == 'finished' or (state == 'here' and s['present']) or (state == 'left' and not s['present']):
            if state == 'here' and r['state'] != 'finished':
                _beats[(r['id'], s['seat'])] = now
            return {'seat': s['seat'], 'boot': BOOT[0], 'room': with_seats([r])[0]}
    with Tx():
        r = room_row(rid)
        s = seat_by_code(r, body.get('code'), key)
        if state == 'here':
            touch(r, s, now)
        elif s['present']:
            _beats.pop((r['id'], s['seat']), None)
            call_drop(r, s['seat'], now)
            _db.execute('UPDATE seats SET present = 0, last_seen = ? WHERE room_id = ? AND seat = ?', (int(now), r['id'], s['seat']))
            add_log(r, [(None, 'system', {'type': 'leave', 'seat': s['seat'], 'name': s['name'], 'reason': 'left'})], now)
            settle(r, now)
        room = public(r, seats_of(r['id']))
        hook('rooms', [room])
    woke(r['id'])
    return {'seat': s['seat'], 'boot': BOOT[0], 'room': room}


def sweep(now):
    """seats silent for PRESENT_SECONDS have left (a 'leave' entry, the host moves, the room pauses); a bots room the
    arena stopped feeding pauses. Looked up in memory: nothing is read or written while nothing changed"""
    gone = [(k, t) for k, t in list(_beats.items()) if now - t > PRESENT_SECONDS]
    for b in _bots.values():
        if b['row'].get('state', 'running') == 'running' and now - b['fed'] > BOTS_STALL_SECONDS:
            b['row']['state'] = 'paused'
    if not gone:
        return
    touched = []
    with Tx():
        for (rid, seat), t in gone:
            _beats.pop((rid, seat), None)
            got = rows('SELECT * FROM rooms WHERE id = ?', (rid,))
            if not got:
                continue
            r = got[0]
            name = _db.execute('SELECT name FROM seats WHERE room_id = ? AND seat = ?', (rid, seat)).fetchone()
            _db.execute('UPDATE seats SET present = 0, last_seen = ? WHERE room_id = ? AND seat = ?', (int(t), rid, seat))
            if r['state'] != 'finished' and name:
                call_drop(r, seat, now)
                add_log(r, [(None, 'system', {'type': 'leave', 'seat': seat, 'name': name[0], 'reason': 'timeout'})], now)
                settle(r, now)
                touched.append(rid)
    if touched:
        woke(*touched)


def prune(now):
    """the storage budget's upkeep: rooms that never started go after a day; a finished (or dead) bots room after
    SHOWCASE_DAYS; mass rows after MASS_KEEP_DAYS (their per-day statistics stay: bot_stats is kept at every ingest);
    over 90 % of the budget the oldest bots data goes early; the arena's sample is thinned (sample_prune). A room with
    a human seat is never removed here."""
    out = {'waiting': 0, 'showcase': 0, 'mass': 0, 'sample': 0}
    with Tx(now=True):
        # looked up first: even a DELETE that matches nothing would start a write transaction and touch the files
        for name, table, where, arg in (('waiting', 'rooms', "state = 'waiting' AND kind <> 'turn' AND created < ?", int(now) - 86400),
                                        ('waiting', 'rooms', "state = 'waiting' AND kind = 'turn' AND updated < ?", int(now) - 30 * 86400),      # field post waits for its people, and for the first move
                                        ('showcase', 'rooms', "kind = 'bots' AND state <> 'running' AND updated < ?", int(now - SHOWCASE_DAYS * 86400)),
                                        ('mass', 'bot_games', 't < ?', int(now - MASS_KEEP_DAYS * 86400))):
            if _db.execute('SELECT 1 FROM %s WHERE %s LIMIT 1' % (table, where), (arg,)).fetchone():
                out[name] += _db.execute('DELETE FROM %s WHERE %s' % (table, where), (arg,)).rowcount
        _used[0] = 0.0
        for _ in range(8):
            if db_used() <= 0.9 * MAX_DB_BYTES:
                break
            n = _db.execute('DELETE FROM bot_games WHERE id IN (SELECT id FROM bot_games ORDER BY id LIMIT 20000)').rowcount
            m = _db.execute("DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE kind = 'bots' AND state <> 'running' ORDER BY num LIMIT 20)").rowcount
            out['mass'] += n
            out['showcase'] += m
            _used[0] = 0.0
            if not n and not m:
                break
        out['sample'] = sample_prune(now)
        # worlds that were rolled away: no room has them any more, and none was laid on them since yesterday
        gone = "t < ? AND NOT EXISTS (SELECT 1 FROM rooms WHERE rooms.map = worlds.id)"
        if _db.execute('SELECT 1 FROM worlds WHERE %s LIMIT 1' % gone, (int(now) - 86400,)).fetchone():
            out['worlds'] = _db.execute('DELETE FROM worlds WHERE %s' % gone, (int(now) - 86400,)).rowcount
    if any(out.values()):
        sys.stdout.write('prune: %s\n' % json.dumps(out))
    return out


def flush_bots():
    """the machine-only games' turn to be written: the bots rooms' waiting entries and counters, finished showcase
    games into ratings and statistics, the mass games (rows up to the daily cap; every game counts)"""
    with Tx(now=True):
        now = time.time()
        rows_n = size = 0
        for rid, b in list(_bots.items()):
            if not _db.execute('SELECT 1 FROM rooms WHERE id = ?', (rid,)).fetchone():
                del _bots[rid]                             # removed meanwhile (the admin, pruning)
                continue
            if b['entries']:
                _db.executemany('INSERT INTO log (room_id, seq, seat, kind, t, data) VALUES (?,?,?,?,?,?)', [(rid,) + e for e in b['entries']])
                rows_n += len(b['entries'])
                size += b['bytes']
            if b['row']:
                cols = sorted(b['row'])
                _db.execute('UPDATE rooms SET %s WHERE id = ?' % ', '.join(c + ' = ?' for c in cols), [b['row'][c] for c in cols] + [rid])
            if b.get('snap'):                              # the newest only: an observer's page starts from it
                _db.execute('DELETE FROM snapshots WHERE room_id = ?', (rid,))
                _db.execute('INSERT INTO snapshots (room_id, seq, hash, blob, t) VALUES (?,?,?,?,?)', (rid,) + b['snap'] + (int(now),))
                size += len(b['snap'][2])
            if b['result']:
                map_id, rules, mode, seed, labels, winner, turns, h = b['result']
                record_result(map_id, rules, labels, winner, turns, now)
                _db.execute('INSERT INTO bot_games (t, map, rules, mode, seed, players, winner, turns, hash, room_id) VALUES (?,?,?,?,?,?,?,?,?,?)',
                            (int(now), map_id, rules, mode, seed, json.dumps(labels), winner, turns, h, rid))
            if b['row'].get('state') == 'finished':
                del _bots[rid]
            else:
                b.update(entries=[], bytes=0, result=None, snap=None, row={k: v for k, v in b['row'].items() if k == 'state' and v == 'paused'})
        room = MASS_PER_DAY - _db.execute('SELECT COUNT(*) FROM bot_games WHERE t > ? AND room_id IS NULL', (int(now) - 86400,)).fetchone()[0]
        stored = 0
        for t, map_id, rules, mode, seed, labels, winner, turns, h in _mass:
            record_result(map_id, rules, labels, winner, turns, t)
            today = t > int(now) - 86400                   # the cap is per day: a game dated earlier does not use it up
            if not today or stored < room:
                _db.execute('INSERT INTO bot_games (t, map, rules, mode, seed, players, winner, turns, hash) VALUES (?,?,?,?,?,?,?,?,?)',
                            (t, map_id, rules, mode, seed, json.dumps(labels), winner, turns, h))
                stored += today
        del _mass[:]
        _pend['bytes'] += size
        _bots_since[0] = None
        _flush['bots_last'] = int(now)


def bots_bytes():
    return sum(b['bytes'] for b in _bots.values())


def flush_due():
    """the timers: human rooms every FLUSH_HUMAN_S, machine-only games every FLUSH_BOTS_S"""
    with _lock:
        if _pend['open'] and time.monotonic() - _pend['since'] >= FLUSH_HUMAN_S:
            commit()
        due = _bots_since[0] is not None and time.monotonic() - _bots_since[0] >= FLUSH_BOTS_S
    if due:
        flush_bots()


def flush_all():
    """a clean stop: everything that waits is written"""
    if _bots_since[0] is not None:
        flush_bots()
    with _lock:
        commit()


def sweeper():
    last = time.monotonic()
    tick = 0.0
    while True:
        time.sleep(min(1.0, SWEEP_SECONDS))
        try:
            flush_due()
            if time.monotonic() - tick >= SWEEP_SECONDS:
                tick = time.monotonic()
                sample()
                sweep(time.time())
                note_history()
            if time.monotonic() - last > PRUNE_SECONDS:
                last = time.monotonic()
                prune(time.time())
        except (sqlite3.Error, Bad) as e:
            note_error('sweep: %s' % type(e).__name__)


# === lobby ===
_lobby = [0.0, b'']


def api_lobby():
    """everything the start page's tiles need, in one answer, built at most once a second: the running rooms with
    their seats, each seat's territory count, the owners of all territories, the turn, who watches; and the showcase
    rooms that ended a moment ago"""
    if time.monotonic() - _lobby[0] < 1.0:
        return _lobby[1]
    now = int(time.time())
    with _lock:
        # a showcase game that has just ended keeps its tile for LOBBY_OVER_S (the winner is on it), then the next one's replaces it
        got = [r for r in overlay(rows("SELECT * FROM rooms WHERE state = 'running' OR (kind = 'bots' AND state = 'finished' AND ended > ?) ORDER BY (kind = 'bots'), updated DESC LIMIT 24", (now - LOBBY_OVER_S,)))
               if r['state'] == 'running' or (r['state'] == 'finished' and r['kind'] == 'bots' and (r['ended'] or 0) > now - LOBBY_OVER_S)]
        tiles = []
        for room, r in zip(with_seats(got), got):
            tiles.append(room)
        counts = dict(_db.execute('SELECT state, COUNT(*) FROM rooms GROUP BY state').fetchall())
        for st, n in bots_ended().items():
            counts['running'], counts[st] = counts.get('running', 0) - n, counts.get(st, 0) + n
    _lobby[1] = json.dumps({'now': now, 'rooms': tiles, 'counts': {k: counts.get(k, 0) for k in STATES}}, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    _lobby[0] = time.monotonic()
    return _lobby[1]


# === arena ===
# The ingest of the computer players' games (a service of its own, later). Reached ONLY on the internal port (never
# published, so the tunnel cannot get there), from a loopback or private peer, without any proxy header, with the key
# (.secrets/arena-key; here only its SHA-256). Same log format as every room.
LABEL_RE = re.compile(r'^[a-z0-9][a-z0-9:_.@-]{0,47}$')
PROXY_HEADERS = ('CF-Connecting-IP', 'CF-Ray', 'CF-Visitor', 'CDN-Loop', 'X-Forwarded-For', 'X-Real-IP', 'Forwarded')


def need_arena(handler):
    if not getattr(handler.server, 'internal', False):
        raise Bad(404, 'no such endpoint')
    try:
        ip = ipaddress.ip_address(handler.client_address[0])
        ip = ip.ipv4_mapped or ip if ip.version == 6 else ip
        local = ip.is_loopback or ip.is_private
    except ValueError:
        local = False
    if not local or any(handler.headers.get(h) for h in PROXY_HEADERS):
        raise Bad(403, 'internal only')
    given = handler.headers.get('X-Arena-Key', '')
    with _lock:
        r = _db.execute("SELECT value FROM meta WHERE key = 'arena_key_sha256'").fetchone()
    if not (r and 0 < len(given) <= 200 and hmac.compare_digest(sha(given), r[0])):
        if not allow('admin', 'arena:' + handler.client_address[0]):
            raise Bad(429, 'too many tries')
        raise Bad(403, 'the arena key is needed')


def label_of(kind, version):
    return kind + ('@' + version if version else '')


def record_result(map_id, rules, labels, winner, turns, now):
    """one finished computer game into the per-day statistics and the ratings (Elo: the winner against each loser of
    another label, K = 16 shared among the losers); inside a Tx"""
    day = time.strftime('%Y-%m-%d', time.gmtime(now))
    for seat, label in enumerate(labels):
        won = int(winner == seat)
        _db.execute('INSERT INTO bot_stats (day, map, rules, label, seats, wins, turns) VALUES (?,?,?,?,1,?,?) '
                    'ON CONFLICT (day, map, rules, label) DO UPDATE SET seats = seats + 1, wins = wins + excluded.wins, turns = turns + excluded.turns',
                    (day, map_id, rules, label, won, turns))
        _db.execute('INSERT INTO bot_ratings (label, seats, wins, updated) VALUES (?,1,?,?) '
                    'ON CONFLICT (label) DO UPDATE SET seats = seats + 1, wins = wins + excluded.wins, updated = excluded.updated', (label, won, int(now)))
    if winner is None:
        return
    elo = dict(_db.execute('SELECT label, elo FROM bot_ratings WHERE label IN (%s)' % ','.join('?' * len(labels)), labels).fetchall())
    w, losers = labels[winner], [x for i, x in enumerate(labels) if i != winner and x != labels[winner]]
    for lo in losers:
        expect = 1 / (1 + 10 ** ((elo[lo] - elo[w]) / 400))
        delta = 16.0 / len(losers) * (1 - expect)
        elo[w] += delta
        elo[lo] -= delta
    if losers:
        _db.executemany('UPDATE bot_ratings SET elo = ? WHERE label = ?', [(v, k) for k, v in elo.items()])


def arena_new_room(body):
    out = {}
    for k, default in (('map', None), ('rules', 'core-1')):
        v = body.get(k, default)
        if not isinstance(v, str) or not WORD_RE.match(v):
            raise Bad(400, 'bad ' + k)
        out[k] = v
    mode = body.get('mode', 'random')
    if mode not in ('random', 'scenario'):
        raise Bad(400, 'bad mode')
    known_map(out['map'])
    seed = clean(str(body.get('seed', ''))[:200], 40)
    seats = body.get('seats')
    if not seed or not isinstance(seats, list) or not 2 <= len(seats) <= MAX_PLAYERS:
        raise Bad(400, 'seed and 2 to %d seats expected' % MAX_PLAYERS)
    made = []
    for i, s in enumerate(seats):
        kind, version = (s.get('kind'), s.get('version', '')) if isinstance(s, dict) else (None, '')
        if not isinstance(kind, str) or not KIND_RE.match(kind) or kind == 'human' or not isinstance(version, str) or not re.match(r'^[a-z0-9._-]{0,16}$', version):
            raise Bad(400, 'bad seat')
        color = s.get('color', SEAT_COLORS[i])
        if not isinstance(color, str) or not COLOR_RE.match(color):
            raise Bad(400, 'bad seat colour')
        made.append((i, kind, version, clean(s.get('name', ''), 24) or label_of(kind, version), color.lower()))
    # the sides of a game with allies: per seat the side it fights for
    teams = body.get('teams')
    if teams is not None and not (isinstance(teams, list) and len(teams) == len(made) and all(type(x) is int and 0 <= x < len(made) for x in teams)):
        raise Bad(400, 'bad teams')
    conf = json.dumps({'teams': teams} if teams else {})
    now = int(time.time())
    with Tx(now=True):
        writable()
        for _ in range(20):
            rid = new_slug()
            if not _db.execute('SELECT 1 FROM rooms WHERE id = ?', (rid,)).fetchone():
                break
        else:
            raise Bad(503, 'no free room number')
        _bots[rid] = {'row': {}, 'entries': [], 'bytes': 0, 'fed': time.time(), 'result': None}
        _db.execute("INSERT INTO rooms (id, kind, map, mode, rules, seed, state, created, updated, started, config) VALUES (?,'bots',?,?,?,?,'running',?,?,?,?)",
                    (rid, out['map'], mode, out['rules'], seed, now, now, now, conf))
        _db.executemany('INSERT INTO seats (room_id, seat, kind, version, name, color) VALUES (?,?,?,?,?,?)', [(rid,) + m for m in made])
        return {'room': public(room_row(rid), seats_of(rid)), 'end': 0}


def arena_log(rid, body):
    """a bots room's entries: validated and folded like any room's, but kept in memory (_bots) until the machine-only
    games' flush; every read path merges them in, so tiles, observers and the replay see them at once. `snapshot`
    {hash, blob}: the core's state after this batch (the game page of an observer starts from the newest one)"""
    entries = body.get('entries')
    if not isinstance(entries, list) or len(entries) > MAX_BATCH:
        raise Bad(413 if isinstance(entries, list) else 400, 'entries expected, at most %d' % MAX_BATCH)
    base = integer(body, 'base', 0, MAX_LOG)
    snap = body.get('snapshot')
    if snap is not None and not (isinstance(snap, dict) and isinstance(snap.get('hash'), str) and HASH_RE.match(snap['hash'])
                                 and isinstance(snap.get('blob'), str) and len(snap['blob']) <= MAX_BLOB):
        raise Bad(400, 'bad snapshot')
    now = time.time()
    with _lock:
        r = room_row(rid)
        if r['kind'] != 'bots':
            raise Bad(403, 'not a bots room')
        if base > r['n_log']:
            return 409, {'error': 'a gap', 'end': r['n_log']}      # the server lost its tail (a restart): start a new room
        entries = entries[r['n_log'] - base:]              # a batch sent twice: what is already here is skipped
        b = _bots.setdefault(r['id'], {'row': {}, 'entries': [], 'bytes': 0, 'fed': now, 'result': None})
        b['fed'] = now
        if not entries:
            return 200, {'end': r['n_log'], 'state': r['state']}
        if r['state'] == 'finished':
            return 409, {'error': 'the room is finished', 'end': r['n_log']}
        seats = seats_of(r['id'])
        items, size, fold = [], 0, Fold(r, len(seats))
        seq, last_cmd, n_events, t = r['n_log'], r['last_cmd'], r['n_events'], int(now * 1000)
        for e in entries:
            if not isinstance(e, dict) or e.get('kind') not in ('cmd', 'event'):
                raise Bad(400, 'bad entry')
            seat = integer(e, 'seat', 0, len(seats) - 1) if e.get('seat') is not None else None
            if e['kind'] == 'cmd':
                data = json.dumps(e.get('data'), separators=(',', ':'), ensure_ascii=False)
                if len(data.encode('utf-8')) > MAX_CMD_BYTES:
                    raise Bad(413, 'a command is too large')
                last_cmd = seq
            else:
                data = fold.event(e.get('data'))
                if data is None:
                    continue
                n_events += 1
            items.append((seq, seat, e['kind'], t, data))
            seq += 1
            size += len(data.encode('utf-8'))
        if seq > MAX_LOG or r['n_bytes'] + size > MAX_LOG_BYTES:
            raise Bad(413, 'the room\'s log is full')
        writable()
        b['row'].update(fold.fields(now, 'finished' if fold.over else 'running'))
        b['row'].update(n_log=seq, n_bytes=r['n_bytes'] + size, n_events=n_events, last_cmd=last_cmd, updated=int(now))
        b['entries'] += items
        b['bytes'] += size
        if snap:                                           # the core's state after this batch, as a hosting browser saves it
            b['snap'] = (seq, snap['hash'], snap['blob'])
        # a game with sides is no measure of one player alone (the cup counts those)
        if fold.over and fold.winner is not None and not json.loads(r.get('config') or '{}').get('teams'):      # a game ended without a winner (the driver stopped) counts nowhere
            h = body.get('hash', '')
            b['result'] = (worlds.kindred(r['map']), r['rules'], r['mode'], r['seed'], [label_of(x['kind'], x['version']) for x in seats], fold.winner, fold.turns,
                           h if isinstance(h, str) and HASH_RE.match(h) else '')
        if _bots_since[0] is None:
            _bots_since[0] = time.monotonic()
        out = {'end': seq, 'state': b['row']['state']}
        early = bots_bytes() > BOTS_MAX_BYTES
    woke(r['id'])
    if early:
        flush_bots()
    return 200, out


def arena_games(body):
    """mass games, one compact row each. They wait in memory and are written with the machine-only games' flush: then
    every game counts in statistics and ratings, rows are stored up to the daily cap"""
    games = body.get('games')
    if not isinstance(games, list) or len(games) > 500:
        raise Bad(413 if isinstance(games, list) else 400, 'games expected, at most 500')
    now = int(time.time())
    clean_games = []
    for g in games:
        if not isinstance(g, dict):
            raise Bad(400, 'bad game')
        for k in ('map', 'rules'):
            if not isinstance(g.get(k), str) or not WORD_RE.match(g[k]):
                raise Bad(400, 'bad ' + k)
        players = g.get('players')
        if not isinstance(players, list) or not 2 <= len(players) <= MAX_PLAYERS:
            raise Bad(400, 'bad players')
        labels = []
        for p in players:
            kind, version = (p.get('kind'), p.get('version', '')) if isinstance(p, dict) else (None, '')
            if not isinstance(kind, str) or not KIND_RE.match(kind) or kind == 'human' or not isinstance(version, str) or not re.match(r'^[a-z0-9._-]{0,16}$', version):
                raise Bad(400, 'bad player')
            labels.append(label_of(kind, version))
        winner = integer(g, 'winner', 0, len(labels) - 1) if g.get('winner') is not None else None
        h, seed, mode = g.get('hash'), clean(str(g.get('seed', ''))[:200], 40), g.get('mode', 'random')
        if not isinstance(h, str) or not HASH_RE.match(h) or not seed or mode not in ('random', 'scenario'):
            raise Bad(400, 'bad hash, seed or mode')
        t = integer(g, 't', 0, now + 60, now)
        clean_games.append((t, g['map'], g['rules'], mode, seed, labels, winner, integer(g, 'turns', 0, ARMY), h))
    with _lock:
        writable()
        _mass.extend(clean_games)                          # written with the machine-only games' flush
        if _bots_since[0] is None:
            _bots_since[0] = time.monotonic()
        early, waiting = len(_mass) >= MASS_MAX, len(_mass)
    if early:
        flush_bots()
    return {'counted': len(clean_games), 'waiting': 0 if early else waiting}


_sample = {'day': '', 'today': 0, 'rows': None}


def sample_today(day):
    """how many sample rows of this UTC day are stored (counted once, then kept in memory); the lock is held"""
    if _sample['day'] != day:
        start = calendar.timegm(time.strptime(day, '%Y-%m-%d'))
        _sample.update(day=day, today=_db.execute('SELECT COUNT(*) FROM arena_games WHERE t >= ?', (start,)).fetchone()[0])
    return _sample['today']


def sample_rows():
    """the sample's size: millions of rows, so nobody counts them while he holds the lock. count_tables() does at the
    start, every post adds its own, and prune() sets it right"""
    return _sample['rows'] or 0


def arena_sample(body):
    """the mass arena's five-minute post: {build, map, t?, totals: {players: {games, turns, trades, wins: [per seat]}},
    games: [[seed, players, winner seat, turns, trades, hash, score, why]]}.
    totals are the arena's RUNNING totals of all its games: the difference to what it told last goes to the day
    (arena_days), so a post sent twice counts once; totals that fell (the arena began anew) count from zero.
    games are the window's most unusual hundredth (the arena scores and picks them): a lean row each, up to
    SAMPLE_PER_DAY a day."""
    build, map_id = body.get('build'), body.get('map')
    if not isinstance(build, str) or not re.match(r'^[0-9a-f]{1,24}$', build) or not isinstance(map_id, str) or not WORD_RE.match(map_id):
        raise Bad(400, 'bad build or map')
    now = int(time.time())
    t = integer(body, 't', 0, now + 60, now)
    totals, games = body.get('totals', {}), body.get('games', [])
    if not isinstance(totals, dict) or len(totals) > 8 or not isinstance(games, list) or len(games) > 4000:
        raise Bad(413 if isinstance(games, list) and len(games) > 4000 else 400, 'totals and at most 4000 games expected')
    told = []
    for k, v in totals.items():
        if not re.match(r'^[2-8]$', str(k)) or not isinstance(v, dict):
            raise Bad(400, 'bad totals')
        told.append((int(k), integer(v, 'games', 0, 2 ** 53), integer(v, 'turns', 0, 2 ** 53), integer(v, 'trades', 0, 2 ** 53, 0), int_list(v, 'wins', 0, 2 ** 53, int(k), int(k))))
    rows_in = []
    for g in games:
        if not (isinstance(g, list) and len(g) == 8 and all(isinstance(x, int) and not isinstance(x, bool) for x in g[:5] + g[7:]) and isinstance(g[5], str) and re.match(r'^[0-9a-f]{1,16}$', g[5])
                and 0 <= g[0] < 2 ** 62 and 2 <= g[1] <= MAX_PLAYERS and 0 <= g[2] < g[1] and 0 <= g[3] <= ARMY and 0 <= g[4] <= ARMY
                and number(g[6]) is not None and 0 <= g[6] <= 99 and 0 <= g[7] <= 31):
            raise Bad(400, 'bad game')
        h = int(g[5], 16)
        rows_in.append((g[0], t, g[1], g[2], g[3], g[4], h - 2 ** 64 if h >= 2 ** 63 else h, int(round(g[6] * 100)), g[7]))
    day, counted = time.strftime('%Y-%m-%d', time.gmtime(t)), 0
    with Tx(now=True):
        writable()
        for players, n, turns, trades, wins in told:
            old = _db.execute('SELECT games, turns, trades, wins FROM arena_cum WHERE map = ? AND players = ?', (map_id, players)).fetchone()
            was = (old[0], old[1], old[2], json.loads(old[3])) if old else (0, 0, 0, [0] * players)
            if n < was[0] or turns < was[1] or any(a < b for a, b in zip(wins, was[3])):
                was = (0, 0, 0, [0] * players)             # the arena began anew
            dn, dw = n - was[0], [a - b for a, b in zip(wins, was[3])]
            if not old or (n, turns, trades, wins) != (old[0], old[1], old[2], json.loads(old[3])):
                _db.execute('INSERT OR REPLACE INTO arena_cum (map, players, games, turns, trades, wins) VALUES (?,?,?,?,?,?)', (map_id, players, n, turns, trades, json.dumps(wins)))
            if dn <= 0:
                continue
            have = _db.execute('SELECT games, turns, trades, wins FROM arena_days WHERE day = ? AND map = ? AND players = ?', (day, map_id, players)).fetchone()
            base = (have[0], have[1], have[2], json.loads(have[3])) if have else (0, 0, 0, [0] * players)
            _db.execute('INSERT OR REPLACE INTO arena_days (day, map, players, games, turns, trades, wins) VALUES (?,?,?,?,?,?,?)',
                        (day, map_id, players, base[0] + dn, base[1] + turns - was[1], base[2] + max(0, trades - was[2]), json.dumps([a + b for a, b in zip(base[3], dw)])))
            counted += dn
        stored = 0
        if rows_in:
            run = _db.execute('SELECT id FROM arena_runs WHERE build = ? AND map = ?', (build, map_id)).fetchone()
            run = run[0] if run else _db.execute('INSERT INTO arena_runs (build, map) VALUES (?,?)', (build, map_id)).lastrowid
            today = time.strftime('%Y-%m-%d', time.gmtime(now))
            room = len(rows_in) if day != today else max(0, SAMPLE_PER_DAY - sample_today(today))   # the cap is per day: rows dated earlier do not use it up
            keep = rows_in[:room]
            before = _db.total_changes
            _db.executemany('INSERT OR IGNORE INTO arena_games (seed, t, run, players, winner, turns, trades, hash, score, why) VALUES (?,?,?,?,?,?,?,?,?,?)', [(r[0], r[1], run) + r[2:] for r in keep])
            stored = _db.total_changes - before
            if day == today:
                _sample['today'] += stored
            if _sample['rows'] is not None:
                _sample['rows'] += stored
            _pend['bytes'] += stored * SAMPLE_ROW_BYTES
    _fair[0] = 0.0
    _unusual.clear()
    return {'counted': counted, 'stored': stored, 'dropped': len(rows_in) - stored}


def sample_prune(now):
    """the unusual games' upkeep, inside prune's Tx: rows older than SAMPLE_THIN_DAYS go; of rows older than
    SAMPLE_KEEP_DAYS only each window's top stay (why & 16); above SAMPLE_MAX_ROWS the oldest go. Seeds only grow, so the table
    is in time order: every step walks a bounded piece from a known place (meta 'arena_thinned': thinned up to that
    seed), never the whole table. Nothing is written when nothing is due."""
    gone, step = 0, 20000
    old = int(now - SAMPLE_THIN_DAYS * 86400)
    for _ in range(20):
        first = _db.execute('SELECT seed, t FROM arena_games ORDER BY seed LIMIT 1').fetchone()
        if not first or first[1] >= old:
            break
        n = _db.execute('DELETE FROM arena_games WHERE seed IN (SELECT seed FROM arena_games ORDER BY seed LIMIT ?) AND t < ?', (step, old)).rowcount
        gone += n
        if n < step:
            break
    cut = int(now - SAMPLE_KEEP_DAYS * 86400)
    m = _db.execute("SELECT value FROM meta WHERE key = 'arena_thinned'").fetchone()
    marker = mark0 = int(m[0]) if m else -1
    for _ in range(20):
        end, whole = _db.execute('SELECT seed, t FROM arena_games WHERE seed > ? ORDER BY seed LIMIT 1 OFFSET ?', (marker, step - 1)).fetchone(), True
        if not end:
            end, whole = _db.execute('SELECT seed, t FROM arena_games WHERE seed > ? ORDER BY seed DESC LIMIT 1', (marker,)).fetchone(), False
        if not end:
            break
        if _db.execute('SELECT 1 FROM arena_games WHERE seed > ? AND seed <= ? AND t < ? AND why & ? = 0 LIMIT 1', (marker, end[0], cut, SAMPLE_TOP)).fetchone():
            gone += _db.execute('DELETE FROM arena_games WHERE seed > ? AND seed <= ? AND t < ? AND why & ? = 0', (marker, end[0], cut, SAMPLE_TOP)).rowcount
        if end[1] >= cut:
            break                                          # younger rows begin inside this piece: the next time from the same place
        marker = end[0]
        if not whole:
            break
    if marker != mark0:
        _db.execute("INSERT OR REPLACE INTO meta (key, value) VALUES ('arena_thinned', ?)", (str(marker),))
    total = _db.execute('SELECT COUNT(*) FROM arena_games').fetchone()[0]
    if total > SAMPLE_MAX_ROWS:
        cut = _db.execute('DELETE FROM arena_games WHERE seed IN (SELECT seed FROM arena_games ORDER BY seed LIMIT ?)', (min(200000, total - SAMPLE_MAX_ROWS),)).rowcount
        gone, total = gone + cut, total - cut
    _sample['rows'] = total
    if gone:
        _sample['day'] = ''
        _unusual.clear()
    return gone


_unusual = {}


def api_arena_unusual(q):
    """the most unusual games of the latest `windows` (1 to 12) five-minute windows, the most unusual first, at most
    `limit` (500): each with what plays it again (seed, players, build, map) and why it is unusual; kept 5 s"""
    limit, windows = qint(q, 'limit', 1, 500, 50), qint(q, 'windows', 1, 12, 1)
    hit = _unusual.get((limit, windows))
    if hit and time.monotonic() - hit[0] < 5:
        return hit[1]
    with _lock:
        got = _db.execute('SELECT g.seed, g.players, g.winner, g.turns, g.trades, g.hash, r.build, r.map, g.t, g.score, g.why FROM arena_games g JOIN arena_runs r ON r.id = g.run '
                          'ORDER BY g.seed DESC LIMIT ?', (4000 * windows,)).fetchall()
        total = sample_rows()
    times = sorted({g[8] for g in got}, reverse=True)[:windows]
    rows = sorted((g for g in got if g[8] in times), key=lambda g: (-g[9], -g[0]))
    out = {'share': 0.01, 'window_s': 300, 'rows': total, 'bytes': total * SAMPLE_ROW_BYTES, 'keep_days': SAMPLE_KEEP_DAYS, 'top_days': SAMPLE_THIN_DAYS,
           'windows': [{'t': t, 'games': sum(1 for g in got if g[8] == t)} for t in times],
           'criteria': {'kurz': 'außergewöhnlich kurze Partie', 'lang': 'außergewöhnlich lange Partie', 'viele_tausche': 'ungewöhnlich viele Kartentausche für ihre Länge',
                        'wenige_tausche': 'ungewöhnlich wenige Kartentausche für ihre Länge', 'platz': 'gewonnen vom Platz, der am seltensten gewinnt'},
           'games': [{'seed': g[0], 'players': g[1], 'winner': g[2], 'turns': g[3], 'trades': g[4], 'hash': '%016x' % (g[5] % 2 ** 64), 'build': g[6], 'map': g[7], 't': g[8],
                      'score': g[9] / 100, 'why': WHY.get(g[10] & 7, ''), 'least_seat': bool(g[10] & 8), 'top': bool(g[10] & SAMPLE_TOP)} for g in rows[:limit]]}
    if len(_unusual) > 50:
        _unusual.clear()
    _unusual[(limit, windows)] = (time.monotonic(), out)
    return out


# the fairness of the game, from ALL the arena's games (arena_days): the definition is in this file's header
def fair_verdict(row):
    """(games, wins: JSON text or list) -> {games, shares: [% per seat], even, deviation, margin, verdict}"""
    games, wins = row[0], (json.loads(row[1]) if isinstance(row[1], str) else row[1])
    n, even = max(1, sum(wins)), 100.0 / len(wins)
    shares = [100.0 * w / n for w in wins]
    dev = max(abs(x - even) for x in shares)
    margin = FAIR_Z * 100.0 * ((even / 100.0) * (1 - even / 100.0) / n) ** 0.5
    sure = dev - margin
    verdict = 'offen' if games < FAIR_MIN_GAMES else 'krass' if sure > FAIR_GROSS else 'auffaellig' if sure > FAIR_NOTICE else 'fair'
    return {'games': games, 'shares': [round(x, 2) for x in shares], 'even': round(even, 2), 'deviation': round(dev, 2), 'margin': round(margin, 2), 'verdict': verdict}


_fair = [0.0, []]


def fairness():
    """per map and player count: the last FAIR_WINDOW_DAYS days together (shares, verdict), today, all days together,
    and the last 14 days one by one (the trend); built at most every 5 s"""
    if time.monotonic() - _fair[0] < 5:
        return _fair[1]
    today = time.strftime('%Y-%m-%d', time.gmtime())
    since = time.strftime('%Y-%m-%d', time.gmtime(time.time() - (FAIR_WINDOW_DAYS - 1) * 86400))
    with _lock:
        got = _db.execute('SELECT day, map, players, games, turns, wins FROM arena_days ORDER BY map, players, day').fetchall()
    by = {}
    for day, map_id, players, games, turns, wins in got:
        by.setdefault((map_id, players), []).append((day, games, turns, json.loads(wins)))
    out = []
    for (map_id, players), days in by.items():
        def total(part):
            games, turns = sum(d[1] for d in part), sum(d[2] for d in part)
            v = fair_verdict((games, [sum(d[3][i] for d in part) for i in range(players)]))
            v['mean_turns'] = round(turns / games, 1) if games else None
            return v
        recent = [d for d in days if d[0] >= since] or days[-1:]
        row = dict(total(recent), map=map_id, players=players, window_days=FAIR_WINDOW_DAYS, since=recent[0][0],
                   today=total([d for d in days if d[0] == today]) if days[-1][0] == today else None, total=dict(total(days), days=len(days), first=days[0][0]),
                   days=[dict(total([d]), day=d[0]) for d in days[-14:]])
        out.append(row)
    _fair[0], _fair[1] = time.monotonic(), out
    return out


def arena_status(body):
    """the arena tells how it is doing (kept in memory, shown on the System page): {cpu_share, games_per_s, showcase, note}"""
    _arena_status.clear()
    for k in ('cpu_share', 'games_per_s', 'showcase'):
        if number(body.get(k)) is not None:
            _arena_status[k] = number(body[k])
    _arena_status['note'] = soft(body.get('note'), 200)
    # Other arena calls update _seen['arena'] too, even if showcase has stopped.
    if 'showcase' in _arena_status:
        _arena_status['showcase_at'] = int(time.time())
    return {'ok': True}


def arena_route(handler, parts, body, get):
    need_arena(handler)
    _seen['arena'] = int(time.time())
    n = len(parts)
    if not get and parts == ['arena', 'status']:
        return 200, arena_status(body)
    if not get and parts == ['arena', 'worlds']:            # the showcase plays on worlds of its own
        return 200, {'map': new_world('arena')}
    if not get and parts == ['arena', 'rooms']:
        return 200, arena_new_room(body)
    if not get and parts == ['arena', 'unusual']:
        return 200, arena_sample(body)
    if not get and n == 4 and parts[1] == 'rooms' and parts[3] == 'log':
        return arena_log(parts[2], body)
    if not get and parts == ['arena', 'games']:
        return 200, arena_games(body)
    if get and parts == ['arena', 'ping']:
        return 200, {'ok': True}
    raise Bad(404, 'no such endpoint')


def wilson(wins, n):
    """the 95 % interval of a win rate (Wilson)"""
    if not n:
        return None, None
    z, p = 1.96, wins / n
    mid, half = (p + z * z / (2 * n)) / (1 + z * z / n), z * ((p * (1 - p) / n + z * z / (4 * n * n)) ** 0.5) / (1 + z * z / n)
    return round(max(0.0, mid - half), 4), round(min(1.0, mid + half), 4)


def writable():
    if db_used() > MAX_DB_BYTES:
        raise Bad(507, 'the database is full')


def qmap(q, col='map'):
    """a request's ?map= as a condition and its values; 'zufall' means every world drawn by chance"""
    if not WORD_RE.match(q['map']):
        raise Bad(400, 'bad map')
    if q['map'] == worlds.WILD:
        return " AND (%s = ? OR (%s > 'zufall-' AND %s < 'zufall.'))" % (col, col, col), [worlds.WILD]
    return ' AND %s = ?' % col, [q['map']]


def maps_played():
    return sorted({worlds.kindred(r[0]) for r in _db.execute('SELECT DISTINCT map FROM rooms')})[:60]


GONE_NAME = 'Ehemaliger Spieler'                        # the seats of somebody who was deleted (the same word as in plugins/accounts.py): in the old games, in no ranking


def api_rank(q):
    where, args = '', []
    if q.get('map'):
        where, args = qmap(q, 'r.map')
    sql = '''SELECT %s AS who, SUM(r.state = 'finished') AS games, SUM(r.state = 'finished' AND won(r.winner, s.seat, r.config)) AS wins,
                    SUM(r.state = 'paused' AND r.kind = 'live') AS gone, MAX(r.created) AS last
             FROM seats s JOIN rooms r ON r.id = s.room_id WHERE r.started IS NOT NULL AND %s GROUP BY 1 ORDER BY wins DESC, games DESC, who LIMIT 200'''
    with _lock:
        if q.get('map'):
            bots = rows('SELECT s.label, SUM(s.seats) AS seats, SUM(s.wins) AS wins, r.elo FROM bot_stats s JOIN bot_ratings r ON r.label = s.label '
                        'WHERE s.map = ? GROUP BY s.label ORDER BY r.elo DESC LIMIT 100', [worlds.kindred(q['map'])])
        else:
            bots = rows('SELECT label, seats, wins, elo FROM bot_ratings ORDER BY elo DESC LIMIT 100')
        for b in bots:
            b['elo'] = round(b['elo'])
            b['lo'], b['hi'] = wilson(b['wins'], b['seats'])
        out = {'humans': rows(sql % ('s.name', "s.kind = 'human' AND s.name <> '%s' AND r.kind <> 'bots'" % GONE_NAME + where), args),
                'kinds': rows(sql % ("CASE WHEN s.version <> '' THEN s.kind || ':' || s.version ELSE s.kind END", "s.kind <> 'human' AND r.kind <> 'bots'" + where), args),
                'bots': bots,
                'maps': maps_played()}
        hook('rank', out, q)
        return out


_core = [None, None]


def versions():
    """the site's revision (data/version.json, written at deploy by tools/site_version.py) and the rules core's
    (core.wasm's SHA-256, since the file itself carries no number)"""
    site = None
    try:
        site = json.loads(read_small(os.path.join(DATA, 'version.json'), 2000) or 'null')
    except ValueError:
        pass
    core = None
    try:
        path = os.path.join(STATIC, 'core.wasm')
        st = os.stat(path)
        if _core[0] != st.st_mtime_ns:
            with open(path, 'rb') as f:
                _core[0], _core[1] = st.st_mtime_ns, hashlib.sha256(f.read()).hexdigest()[:12]
        core = {'sha': _core[1], 'bytes': st.st_size, 'built': int(st.st_mtime)}
    except OSError:
        pass
    return {'site': site if isinstance(site, dict) else None, 'core': core}


TABLES_SECONDS = 300
_tables = {'at': 0, 'list': []}                        # when they were counted (unix), what came out
_counting = threading.Lock()


def count_tables():
    """every table of the database: its rows and bytes (its indexes counted in), the largest first. It reads every page: a
    second, twelve with a cold disk cache. So: a connection and a thread of its own, one at a time, and nobody waits for it"""
    if not _counting.acquire(blocking=False):
        return
    try:
        db = sqlite3.connect('file:%s?mode=ro' % DB_PATH, uri=True, timeout=5)
        try:
            of = dict(db.execute("SELECT name, tbl_name FROM sqlite_master WHERE type IN ('table', 'index')").fetchall())
            size = {}
            names = [t for (t,) in db.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").fetchall()]
            rows_of = {t: db.execute('SELECT COUNT(*) FROM "%s"' % t.replace('"', '""')).fetchone()[0] for t in names}
            if _sample['rows'] is None:
                _sample['rows'] = rows_of.get('arena_games')
            try:
                for name, n in db.execute('SELECT name, SUM(pgsize) FROM dbstat GROUP BY name'):
                    size[of.get(name, name)] = size.get(of.get(name, name), 0) + n
            except sqlite3.Error:
                pass                                       # an SQLite without dbstat: the rows alone
        finally:
            db.close()
        out = [{'name': t, 'rows': rows_of[t], 'bytes': size.get(t)} for t in names]
        _tables.update(at=int(time.time()), list=sorted(out, key=lambda t: (-(t['bytes'] or 0), -t['rows'], t['name'])))
    except sqlite3.Error as e:
        note_error('tables: %s' % type(e).__name__)
    finally:
        _counting.release()


def table_sizes():
    """the latest count, at once; an old one is made anew behind it, only while somebody looks at the page"""
    if (time.time() - _tables['at'] > TABLES_SECONDS or _sample['rows'] is None) and not _counting.locked():
        threading.Thread(target=count_tables, daemon=True).start()
    return _tables['list']


def backup_file():
    """data/backup.json (tools/backup.py writes it after a copy has passed its check): the latest nightly backup, or None"""
    raw = json.loads(read_small(os.path.join(DATA, 'backup.json'), 4096) or 'null')
    return {k: number(raw.get(k)) for k in ('t', 'bytes', 'games', 'moves', 'accounts')} if isinstance(raw, dict) else None


def part(name, fn, *args):
    """a piece of the System page: one that fails is missing (None) and named among the errors, the others still come"""
    try:
        return fn(*args)
    except Exception as e:                                                                  # noqa: BLE001
        text = 'status: %s: %s' % (name, type(e).__name__)
        if not any(x['text'] == text for x in list(_errors)):
            note_error(text)
        return None


def referee_figures():
    with _lock:
        free = _db.execute("SELECT COUNT(*) FROM referee f JOIN rooms r ON r.id = f.room_id WHERE f.note IS NOT NULL AND r.state <> 'finished'").fetchone()[0]
    if not _judge:
        return {'on': False, 'unchecked_rooms': free}
    quick, slow = _judge.quick.stats, _judge.thinker.stats
    return {'on': True, 'down': bool(_judge.down), 'commands': _judge.commands, 'ms': round(quick['ms'] / max(1, quick['questions']), 2), 'max_ms': round(quick['max_ms']),
            'thinking': slow['questions'], 'thinking_ms': round(slow['ms'] / max(1, slow['questions'])), 'unchecked_rooms': free}


def referee_status():
    if not _judge:
        return {'name': 'Schiedsrichter', 'state': 'idle', 'since': None, 'detail': 'ausgeschaltet: Befehle werden nicht geprüft'}
    with _lock:
        open_rooms = _db.execute("SELECT COUNT(*) FROM referee f JOIN rooms r ON r.id = f.room_id WHERE f.note IS NOT NULL AND r.state <> 'finished'").fetchone()[0]
    quick, slow, more = _judge.quick.stats, _judge.thinker.stats, ' · %d Räume laufen ungeprüft' % open_rooms if open_rooms else ''
    gone = _judge.down
    if gone:
        return {'name': 'Schiedsrichter', 'state': 'down', 'since': gone.since, 'detail': 'antwortet nicht (%s): Befehle werden nachgeprüft, sobald er wieder da ist%s' % (gone.why[:120], more)}
    return {'name': 'Schiedsrichter', 'state': 'ok', 'since': int(STARTED), 'detail': '%d Befehle geprüft, im Mittel %.1f ms je Anfrage, %d Züge von Vordenkern, im Mittel %d ms%s' %
            (_judge.commands, quick['ms'] / max(1, quick['questions']), slow['questions'], slow['ms'] / max(1, slow['questions']), more)}


def api_status():
    now = int(time.time())
    with _lock:
        by = dict(_db.execute('SELECT state, COUNT(*) FROM rooms GROUP BY state').fetchall())
        kinds = [{'kind': k, 'state': st, 'n': n} for k, st, n in _db.execute('SELECT kind, state, COUNT(*) FROM rooms GROUP BY kind, state ORDER BY kind, state')]
        tot = _db.execute('SELECT COALESCE(SUM(n_log), 0), COALESCE(SUM(n_events), 0) FROM rooms').fetchone()
        today, today_people = _db.execute("SELECT COUNT(*), COALESCE(SUM(kind <> 'bots'), 0) FROM rooms WHERE started > ?", (now - 86400,)).fetchone()
        chat = _db.execute('SELECT COALESCE(SUM(n_chat), 0), COALESCE(SUM(n_hidden), 0), COALESCE(SUM(CASE WHEN updated > ? THEN n_chat ELSE 0 END), 0) FROM rooms', (now - 86400,)).fetchone()
        last_event = _db.execute("SELECT MAX(updated) FROM rooms WHERE n_events > 0").fetchone()[0]
        schema = _db.execute('PRAGMA user_version').fetchone()[0]
        _used[0] = 0.0
        logs = dict(_db.execute("SELECT kind = 'bots', COALESCE(SUM(n_bytes), 0) FROM rooms GROUP BY 1").fetchall())
        budget = {'max_bytes': MAX_DB_BYTES, 'used_bytes': db_used(), 'file_bytes': db_bytes(DB_PATH), 'human_log_bytes': logs.get(0, 0), 'showcase_log_bytes': logs.get(1, 0),
                  'mass_rows': _db.execute('SELECT COUNT(*) FROM bot_games WHERE room_id IS NULL').fetchone()[0],
                  'mass_today': _db.execute('SELECT COUNT(*) FROM bot_games WHERE room_id IS NULL AND t > ?', (now - 86400,)).fetchone()[0],
                  'mass_per_day': MASS_PER_DAY, 'mass_keep_days': MASS_KEEP_DAYS, 'showcase_days': SHOWCASE_DAYS,
                  'sample_rows': sample_rows(), 'sample_bytes': sample_rows() * SAMPLE_ROW_BYTES, 'sample_keep_days': SAMPLE_KEEP_DAYS,
                  'sample_thin_days': SAMPLE_THIN_DAYS, 'sample_per_day': SAMPLE_PER_DAY, 'fair_days': _db.execute('SELECT COUNT(DISTINCT day) FROM arena_days').fetchone()[0],
                  'stat_days': _db.execute('SELECT COUNT(DISTINCT day) FROM bot_stats').fetchone()[0],
                  'games_counted': _db.execute('SELECT COALESCE(SUM(wins), 0) FROM bot_stats').fetchone()[0]}
        bots_running = _db.execute("SELECT COUNT(*) FROM rooms WHERE kind = 'bots' AND state = 'running'").fetchone()[0] - sum(bots_ended().values())
    with _wake:
        waits = _waits['total']
        watching = sum(len(v) for v in _watch.values())
    cg = '/sys/fs/cgroup/'
    load = (read_first('/proc/loadavg') or '').split()
    mem, space = host_memory(), disk()
    cup = part('cup', api_cup) or {'t': None, 'games': 0, 'rows': []}
    used = budget['used_bytes'] / max(1, MAX_DB_BYTES)
    tunnel = _seen['tunnel']
    arena = _seen['arena']
    services = [
        {'name': 'Webserver', 'state': 'ok', 'since': int(STARTED), 'detail': 'Python %s, %d Threads, %d wartende Leser' % (sys.version.split()[0], threading.active_count(), waits)},
        {'name': 'Datenbank', 'state': 'ok' if used < 0.9 else 'warn' if used < 1 else 'down', 'since': int(STARTED),
         'detail': 'SQLite %s, Schema %d, %d %% des Budgets belegt' % (sqlite3.sqlite_version, schema, round(used * 100))},
        {'name': 'Tunnel (von innen gesehen)', 'state': 'ok' if tunnel and now - tunnel < 600 else 'warn', 'since': _seen['tunnel_first'],
         'detail': 'letzte Anfrage über den Tunnel vor %d s' % (now - tunnel) if tunnel else 'seit dem Start keine Anfrage über den Tunnel gesehen'},
        {'name': 'Aufzeichnung', 'state': 'ok' if by.get('running') else 'idle', 'since': last_event,
         'detail': '%d Räume laufen, %d Ereignisse insgesamt' % (by.get('running', 0), tot[1])},
        part('referee', referee_status) or {'name': 'Schiedsrichter', 'state': 'warn', 'since': None, 'detail': 'Zustand nicht lesbar'},
        {'name': 'Turnier', 'state': 'idle' if not cup['t'] else 'ok' if now - cup['t'] < 900 else 'warn', 'since': None,
         'detail': 'keine Meldung seit %d min' % ((now - cup['t']) // 60) if cup['t'] and now - cup['t'] >= 900 else '%d Partien der Computergegner' % cup['games']},
        {'name': 'Arena (Computergegner im Dauerbetrieb)', 'state': 'idle' if not arena else 'ok' if now - arena < 300 else 'warn', 'since': arena,
         'detail': 'noch nicht gestartet' if not arena else '%d Schauspiele laufen, %d Massenspiele heute' % (bots_running, budget['mass_today'])},
    ]
    out = {
        'now': now, 'uptime_s': int(time.time() - STARTED), 'tables': table_sizes(), 'tables_at': _tables['at'] or None, 'history': part('history', history), 'backup': part('backup', backup_file),
        'referee': part('referee', referee_figures), 'cup': {'t': cup['t'], 'games': cup['games'], 'four': [[r[1], r[3], r[4]] for r in cup['rows'] if r[0] == '4']}, 'services': services, 'tiles': [], 'rates': rates(), 'versions': part('versions', versions) or {'site': None, 'core': None},
        'host': {'load': [float(x) for x in load[:3]] if len(load) >= 3 else None, 'cores': os.cpu_count(),
                 'memory_total': mem[0], 'memory_available': mem[1], 'disk_total': space[0], 'disk_free': space[1]},
        'db': {'engine': 'SQLite ' + sqlite3.sqlite_version, 'bytes': budget['used_bytes'], 'max_bytes': MAX_DB_BYTES, 'schema': schema},
        'rooms': dict({k: by.get(k, 0) for k in STATES}, total=sum(by.values()), entries=tot[0], events=tot[1], waiting_readers=waits,
                      today=today, today_people=today_people, watchers=watching, by_kind=kinds, calls={'now': len(_calls), 'today': _call_stats['today'] if _call_stats['day'] == time.strftime('%Y-%m-%d') else 0}, chat={'total': chat[0], 'hidden': chat[1], 'in_rooms_played_today': chat[2]}),
        'budget': budget,
        'arena': dict(_arena_status, last=arena, rooms_running=bots_running),
        'container': {'python': sys.version.split()[0], 'threads': threading.active_count(), 'uid': os.getuid(),
                      'root_read_only': not os.access('/', os.W_OK),
                      'memory_bytes': own_memory(), 'memory_max': read_first(cg + 'memory.max'),
                      'cpu_max': read_first(cg + 'cpu.max'), 'pids': read_first(cg + 'pids.current')},
        'limits': {'batch': MAX_BATCH, 'log_entries': MAX_LOG, 'log_bytes': MAX_LOG_BYTES, 'body': MAX_BODY, 'blob': MAX_BLOB},
        'errors': list(_errors)[-10:],
    }
    with _lock:
        hour = [h for h in _flush['hist'] if time.time() - h[0] < 3600]
        wal = os.path.getsize(DB_PATH + '-wal') if os.path.exists(DB_PATH + '-wal') else 0
        out['flush'] = {'human_s': FLUSH_HUMAN_S, 'bots_s': FLUSH_BOTS_S, 'human_last': _flush['human_last'], 'bots_last': _flush['bots_last'],
                        'last_rows': _flush['last_rows'], 'last_bytes': _flush['last_bytes'],
                        'hour_commits': len(hour), 'hour_rows': sum(h[1] for h in hour), 'hour_bytes': sum(h[2] for h in hour),
                        'pending_rows': _db.total_changes - _pend['changes0'] if _pend['open'] else 0, 'pending_bytes': _pend['bytes'],
                        'pending_for_s': round(time.monotonic() - _pend['since']) if _pend['open'] else None,
                        'bots_pending_entries': sum(len(b['entries']) for b in _bots.values()), 'bots_pending_bytes': bots_bytes(), 'mass_pending': len(_mass),
                        'present_seats': len(_beats), 'db_file_bytes': os.path.getsize(DB_PATH), 'wal_bytes': wal, 'disk_free_bytes': space[1],
                        'caps': {'human_bytes': BUFFER_MAX_BYTES, 'room_bytes': BUFFER_ROOM_BYTES, 'bots_bytes': BOTS_MAX_BYTES, 'mass': MASS_MAX}}
    out['bots'] = part('arena', arena_file)
    out['fairness'] = part('fairness', fairness)
    out['unusual'] = part('unusual', api_arena_unusual, {'limit': '8'})
    if out['bots']:
        ar = out['bots']
        out['services'][-1] = {'name': 'Arena (Computergegner im Dauerbetrieb)', 'state': 'warn' if ar['stale'] else 'ok' if ar['state'] == 'running' else 'idle', 'since': ar['started'],
                               'detail': ('keine Meldung' + (' seit %d min' % ((now - ar['updated']) // 60) if ar['updated'] else '') if ar['stale'] else '%s Spiele/s, %s Spiele heute' % (ar['rate'], ar['today']))
                               + (' · Schauspiele: noch keine' if not arena else ' · %d Schauspiele laufen' % bots_running)}
    part('plug-in', hook, 'status', out)                                    # a plug-in's services and tiles
    return out


def read_small(path, limit=64 * 1024):
    try:
        if os.path.getsize(path) > limit:
            return None
        with open(path, 'rb') as f:
            return f.read(limit).decode('utf-8', 'replace')
    except OSError:
        return None


def soft(value, limit):
    """a text from a file for the page: a string, no control characters, cut at `limit` (never refused)"""
    if not isinstance(value, (str, int, float)) or isinstance(value, bool):
        return ''
    return ''.join(ch for ch in unicodedata.normalize('NFC', str(value)[:limit * 2]) if unicodedata.category(ch)[0] != 'C')[:limit].strip()


def number(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v or v in (float('inf'), float('-inf')):
        return None
    return v


_arena_file = [0.0, None]


def arena_file():
    """data/arena/status.json (the arena service writes it every 30 s), as the pages may show it; read at most every
    5 s; missing or broken: None"""
    if time.monotonic() - _arena_file[0] < 5:
        return _arena_file[1]
    _arena_file[0], out = time.monotonic(), None
    try:
        raw = json.loads(read_small(os.path.join(DATA, 'arena', 'status.json'), 64 * 1024) or 'null')
    except (ValueError, RecursionError):
        raw = None
    if isinstance(raw, dict):
        now = time.time()
        out = {k: number(raw.get(k)) for k in ('updated', 'started', 'target_rate', 'rate', 'cpu_share', 'behind_ticks', 'games', 'today', 'next_seed')}
        out.update(state=raw.get('state') if raw.get('state') in ('running', 'stopped', 'paused') else 'unknown', build=soft(raw.get('build'), 24), note=soft(raw.get('note'), 300),
                   mix=[number(x) for x in raw.get('mix', [])[:8]] if isinstance(raw.get('mix'), list) else [], by_players=[])
        out['stale'] = out['updated'] is None or now - out['updated'] > 120
        by = raw.get('by_players') if isinstance(raw.get('by_players'), dict) else {}
        for n in sorted(by, key=str)[:8]:
            v = by[n]
            if isinstance(v, dict) and re.match(r'^\d$', str(n)):
                wins = [number(x) or 0 for x in v.get('wins', [])[:8]] if isinstance(v.get('wins'), list) else []
                out['by_players'].append({'players': int(n), 'games': number(v.get('games')), 'avg_turns': number(v.get('avg_turns')), 'longest': number(v.get('longest')),
                                          'trades': number(v.get('trades')), 'wins': wins})
    _arena_file[1] = out
    return out


# How the computer players did against people, from the finished rooms with a human seat: worked out once per room, in the
# background, and kept in memory (such rooms are never removed: after a restart the same comes out). Nobody's name is in it.
PASSING = 5
_met = {'rooms': {}, 'at': 0.0, 'busy': False}


def met_in(r, seats, log):
    """one finished room -> ({player: has he won}, [the people's turns, the lands they took in them, their turns without any attack]),
    the players only when it was played to its winner: an enemy of his who still holds land on the last board tells that somebody gave up
    or the turn limit ended it. Not counted as people's turns: what the computer played for somebody away, and PASSING or
    more turns in a row without any attack (he only lets the game run out)"""
    conf, held = json.loads(r['config'] or '{}'), set(json.loads(r['owners'] or '[]'))
    kinds = {s['seat']: s['kind'] for s in seats}
    over = r['winner'] is not None and held and not any(kinds.get(o, 'neutral') != 'neutral' and not won(r['winner'], o, r['config']) for o in held)
    people, chairs, who = [n for n, k in kinds.items() if k == 'human'], conf.get('seats') or [], {}
    for s in seats:
        chair = chairs[s['seat']] if s['seat'] < len(chairs) else {}
        name = re.sub(r'-\d+$', '', str(chair.get('bot') or s['version'] or chair.get('net') or ''))
        if over and s['kind'] == 'net' and WORD_RE.match(name) and any(not won(s['seat'], p, r['config']) for p in people):      # on the people's side he met nobody
            who[name] = who.get(name) or bool(won(r['winner'], s['seat'], r['config']))
    turns, cur = {p: [] for p in people}, None              # a person's turns: [seat, lands taken, attacked?]
    for kind, seat, text in log:
        e = json.loads(text)
        if kind == 'cmd':
            if e.get('k') == 'bot' and seat in people:      # he was away, the computer plays this turn
                if cur:
                    turns[seat].pop()
                cur = None
        elif e.get('k') == 'turn':
            cur = [e.get('p'), 0, False] if e.get('p') in people else None
            if cur:
                turns[cur[0]].append(cur)
        elif e.get('k') == 'attack' and cur:
            cur[1:] = cur[1] + bool(e.get('conq')), True
    pace = [0, 0, 0]
    for mine in turns.values():
        for fought, run in itertools.groupby(mine, key=lambda t: t[2]):
            run = list(run)
            if fought or len(run) < PASSING:
                pace = [pace[0] + len(run), pace[1] + sum(t[1] for t in run), pace[2] + (0 if fought else len(run))]
    return who, pace


def meet():
    try:
        with _lock:
            done = [r['id'] for r in rows("SELECT id FROM rooms WHERE state = 'finished' AND kind <> 'bots'")]
        for rid in done:
            if rid in _met['rooms']:
                continue
            with _lock:
                r = rows('SELECT config, owners, winner FROM rooms WHERE id = ?', (rid,))
                events = _db.execute("SELECT kind, seat, data FROM log WHERE room_id = ? AND kind IN ('event', 'cmd') ORDER BY seq", (rid,)).fetchall()
                seats = rows('SELECT seat, kind, version FROM seats WHERE room_id = ?', (rid,)) if r else []
            if r:
                try:
                    _met['rooms'][rid] = met_in(r[0], seats, events)
                except (ValueError, TypeError, AttributeError):          # a room from the first days: it tells nothing
                    _met['rooms'][rid] = {}, [0, 0, 0]
    finally:
        _met['busy'] = False


def met():
    """-> {people: [[player, games to the end against people, won], …], human: [their turns, lands taken, turns without any attack]}; a
    finished room is in it a minute later at the latest"""
    if time.monotonic() - _met['at'] > 60 and not _met['busy']:
        _met['at'], _met['busy'] = time.monotonic(), True
        threading.Thread(target=meet, daemon=True).start()
    seen, pace = {}, [0, 0, 0]
    for who, p in list(_met['rooms'].values()):
        pace = [a + b for a, b in zip(pace, p)]
        for name, has in who.items():
            n = seen.setdefault(name, [0, 0])
            n[0] += 1
            n[1] += has
    return {'people': [[name, *n] for name, n in sorted(seen.items())], 'human': pace}


def api_cup():
    """data/arena/cup.json (the cup, core/src/bin/cup.rs, replaces it every 20 s): the computer players against each other at
    every kind of table. rows: [kind, player, how many on his side, games, wins of his side]; pairs: the duels, [first,
    second, games, wins of the first]; maps: dealt games by map, [map, player, games, wins]; sides: wars from their start, [map,
    's<side>', games, wins]; learn: [player, games he has learnt from, lessons, his wins in % against himself on the site, examination
    after examination]; play: [player, his turns in all these games, the lands he took in them, his turns without any attack]. And from the
    rooms, people and human: met()"""
    out = {'t': None, 'games': 0, 'rows': [], 'pairs': [], 'maps': [], 'sides': [], 'play': [], 'learn': [], **met()}
    try:
        raw = json.loads(read_small(os.path.join(DATA, 'arena', 'cup.json'), 64 * 1024) or 'null')
    except (ValueError, RecursionError):
        raw = None
    if isinstance(raw, dict):
        def some(v, words):
            return [x for x in (v if isinstance(v, list) else [])[:500] if isinstance(x, list) and len(x) >= words + 2 and all(isinstance(w, str) and WORD_RE.match(w) for w in x[:words])
                    and all(type(k) is int and 0 <= k < 2 ** 53 for k in x[words:])]
        out.update(t=number(raw.get('t')), games=number(raw.get('games')) or 0, **{k: some(raw.get(k), 2) for k in ('rows', 'pairs', 'maps', 'sides')}, play=some(raw.get('play'), 1),
                   learn=[x for x in (raw['learn'] if isinstance(raw.get('learn'), list) else [])[:12] if isinstance(x, list) and 3 <= len(x) <= 60 and isinstance(x[0], str) and WORD_RE.match(x[0])
                          and all(type(k) is int and 0 <= k < 2 ** 53 for k in x[1:3]) and all(type(k) in (int, float) and 0 <= k <= 100 for k in x[3:])])
    return out


_arena_recent = [0.0, b'']


def arena_recent():
    """data/arena/recent.json (the arena service replaces it every 2 s): the games of its latest tick, one row each
    [seed, players, winner seat, turns, trades, the end state's hash], rebuilt from the known fields; read at most once a
    second; missing or broken: no games"""
    if _arena_recent[1] and time.monotonic() - _arena_recent[0] < 1:
        return _arena_recent[1]
    out = {'t': None, 'build': '', 'map': 'welt', 'rate': 0, 'games_total': 0, 'games': []}
    try:
        raw = json.loads(read_small(os.path.join(DATA, 'arena', 'recent.json'), 256 * 1024) or 'null')
    except (ValueError, RecursionError):
        raw = None
    if isinstance(raw, dict):
        whole = lambda v: isinstance(v, int) and not isinstance(v, bool) and -1 <= v < 2 ** 53      # noqa: E731
        games = raw.get('games') if isinstance(raw.get('games'), list) else []
        out.update(t=number(raw.get('t')), build=soft(raw.get('build'), 24), map=raw['map'] if isinstance(raw.get('map'), str) and WORD_RE.match(raw['map']) else 'welt',
                   rate=number(raw.get('rate')) or 0, games_total=number(raw.get('games_total')) or 0,
                   games=[g for g in games[:1000] if isinstance(g, list) and len(g) == 6 and all(whole(v) for v in g[:5])
                          and isinstance(g[5], str) and re.match(r'^[0-9a-f]{1,32}$', g[5])])
    _arena_recent[0], _arena_recent[1] = time.monotonic(), json.dumps(out, separators=(',', ':')).encode('utf-8')
    return _arena_recent[1]


# === gallery ===
# Pictures put in front of the owner (data/gallery/<group>/<file> with a sidecar <file>.json, written by tools/gallery.py).
# For the owner alone: every request needs the admin key (or an admin account).
GALLERY_BYTES = 500 * 1024 * 1024
GALLERY_FILE_RE = re.compile(r'^[A-Za-z0-9][A-Za-z0-9._-]{0,99}\.(png|jpg|jpeg|webp|svg|mp4|webm)$')
GROUP_RE = re.compile(r'^[a-z0-9][a-z0-9-]{0,31}$')
_gallery = [0.0, None]


def api_gallery():
    """every item, newest first: {group, file, title, caption, by, t, bytes, video, compare, choices};
    read from the folder at most every 5 s"""
    if _gallery[1] is not None and time.monotonic() - _gallery[0] < 5:
        return _gallery[1]
    root, items, total = os.path.realpath(os.path.join(DATA, 'gallery')), [], 0
    try:
        groups = sorted(g for g in os.listdir(root) if GROUP_RE.match(g) and os.path.isdir(os.path.join(root, g)))
    except OSError:
        groups = []
    for g in groups:
        folder = os.path.join(root, g)
        names = set(os.listdir(folder))
        for fn in sorted(names)[:2000]:
            if not GALLERY_FILE_RE.match(fn):
                continue
            try:
                st = os.stat(os.path.join(folder, fn))
            except OSError:
                continue
            total += st.st_size
            side = {}
            if fn + '.json' in names:
                try:
                    side = json.loads(read_small(os.path.join(folder, fn + '.json'), 8192) or '{}')
                except ValueError:
                    side = {}
            if not isinstance(side, dict):
                side = {}
            if side.get('hidden'):                         # the second picture of a comparison: shown with its first
                continue
            item = {'group': g, 'file': fn, 'title': soft(side.get('title'), 120) or fn, 'caption': soft(side.get('caption'), 400), 'by': soft(side.get('by'), 40),
                    't': int(side['t']) if number(side.get('t')) else int(st.st_mtime), 'bytes': st.st_size, 'video': fn.endswith(('.mp4', '.webm'))}
            if isinstance(side.get('compare'), str) and GALLERY_FILE_RE.match(side['compare']) and side['compare'] in names:
                item['compare'] = side['compare']
            if isinstance(side.get('choices'), list):
                item['choices'] = [{'file': c['file'], 'label': soft(c.get('label'), 80)} for c in side['choices'][:6] if isinstance(c, dict) and isinstance(c.get('file'), str) and GALLERY_FILE_RE.match(c['file']) and c['file'] in names]
            items.append(item)
    items.sort(key=lambda x: -x['t'])
    _gallery[0], _gallery[1] = time.monotonic(), {'now': int(time.time()), 'items': items[:1000], 'groups': groups, 'bytes': total, 'max_bytes': GALLERY_BYTES}
    return _gallery[1]


def api_gallery_file(group, name):
    if not GROUP_RE.match(group) or not GALLERY_FILE_RE.match(name):
        raise Bad(404, 'no such picture')
    root = os.path.realpath(os.path.join(DATA, 'gallery', group))
    full = os.path.realpath(os.path.join(root, name))
    try:
        if os.path.dirname(full) != root or os.path.getsize(full) > 21 * 1024 * 1024:
            raise Bad(404, 'no such picture')
        with open(full, 'rb') as f:
            return Raw(TYPES[name.rpartition('.')[2].lower()], f.read())
    except OSError:
        raise Bad(404, 'no such picture')


def api_pulse():
    """the header's light: somebody plays"""
    with _lock:
        live = _db.execute("SELECT COUNT(*) FROM rooms WHERE state = 'running'").fetchone()[0]
    return {'live': live, 'header': app.header_files, 'imprint': bool(IMPRINT)}


class Raw:
    """an answer that is not JSON (a picture of the gallery)"""
    def __init__(self, ctype, body):
        self.ctype, self.body = ctype, body


def is_admin(handler, key):
    """the X-Admin-Key header against the stored SHA-256, in constant time; wrong tries are limited per client"""
    given = handler.headers.get('X-Admin-Key', '')
    with _lock:
        r = _db.execute("SELECT value FROM meta WHERE key = 'admin_key_sha256'").fetchone()
    ok = bool(r) and 0 < len(given) <= 200 and hmac.compare_digest(sha(given), r[0])
    if not ok and not given and (current_account() or {}).get('admin'):
        return True                                        # a logged-in admin account (a plug-in's), no key needed
    if not ok and not allow('admin', key):
        raise Bad(429, 'too many tries')
    return ok


def need_admin_locked(handler, key):
    """need_admin for a caller that already holds the lock"""
    given = handler.headers.get('X-Admin-Key', '')
    r = _db.execute("SELECT value FROM meta WHERE key = 'admin_key_sha256'").fetchone()
    if not ((r and 0 < len(given) <= 200 and hmac.compare_digest(sha(given), r[0])) or (not given and (current_account() or {}).get('admin'))):
        if not allow('admin', key):
            raise Bad(429, 'too many tries')
        raise Bad(403, 'the admin key is needed')


def need_admin(handler, key):
    if not is_admin(handler, key):
        raise Bad(403, 'the admin key is needed')


def qint(q, key, lo, hi, default):
    v = q.get(key)
    if v is None:
        return default
    if not re.match(r'^\d{1,15}$', v) or not lo <= int(v) <= hi:
        raise Bad(400, 'bad number: ' + key)
    return int(v)


def route(handler, method, path, q, key):
    """-> (status, dict | bytes)"""
    parts = path.strip('/').split('/')[1:]             # after 'api'
    body = handler.read_json() if method == 'POST' else None
    n, get = len(parts), method == 'GET'
    if parts[:1] and parts[0] not in CORE_PATHS:           # a plug-in's
        rest = '/'.join(parts)
        for m_, pattern, fn in app.routes:
            m = pattern.fullmatch(rest) if m_ == method else None
            if m:
                return fn(Req(handler, method, path, q, body, key, m))
        raise Bad(404, 'no such endpoint')
    if parts[:1] == ['rooms']:
        if n == 1:
            return 200, (api_rooms(q) if get else api_new_room(body, key))
        rid = parts[1]
        if n == 2 and rid == 'mine' and not get:
            return 200, api_mine(body, key)
        if n == 2 and get:
            with _lock:
                return 200, with_seats([room_row(rid)])[0]
        if n == 3:
            what = parts[2]
            if what == 'log':
                return (200, api_log_get(rid, q, key)) if get else api_log_post(rid, body, key)
            if what == 'act' and not get:
                return api_act(rid, body, key)
            if what == 'snapshot':
                return 200, (api_snapshot_get(rid) if get else api_snapshot_post(rid, body, key))
            if what == 'join' and not get:
                return 200, api_join(rid, body, key)
            if what == 'setup' and not get:
                return 200, api_setup(rid, body, key)
            if what == 'again' and not get:
                return 200, api_again(rid, body, key)
            if what == 'start' and not get:
                return 200, api_start(rid, body, key)
            if what == 'rest' and not get:
                return 200, api_rest(rid, body, key)
            if what == 'giveup' and not get:
                return 200, api_giveup(rid, body, key)
            if what == 'presence' and not get:
                return 200, api_presence(rid, body, key)
        if n == 3 and parts[2] == 'call' and not get:
            return 200, api_call(rid, body, key)
        if n == 4 and parts[2] == 'chat' and parts[3] == 'hide' and not get:
            return 200, api_chat_hide(rid, body, key, handler)
        if n == 3:
            if what == 'delete' and not get:
                need_admin(handler, key)
                with Tx(now=True):
                    r = room_row(rid)
                    _db.execute('DELETE FROM rooms WHERE id = ?', (r['id'],))
                    _bots.pop(r['id'], None)
                    for k in [k for k in _beats if k[0] == r['id']]:
                        del _beats[k]
                woke(r['id'])
                return 200, {'ok': True}
    elif parts[:1] == ['gallery'] and get:
        need_admin(handler, key)
        if n == 1:
            return 200, api_gallery()
        if n == 4 and parts[1] == 'file':
            return 200, api_gallery_file(parts[2], parts[3])
    elif parts == ['arena', 'cup'] and get:
        return 200, api_cup()
    elif parts == ['arena', 'recent'] and get:
        return 200, arena_recent()                         # the mass games just played (public; the war room)
    elif parts == ['arena', 'unusual'] and get:
        return 200, api_arena_unusual(q)                   # the stored unusual games of the mass arena (public; the war room)
    elif parts == ['arena'] and get:
        need_admin(handler, key)
        return 200, {'arena': arena_file(), 'fairness': fairness()}
    elif parts[:1] == ['arena']:
        return arena_route(handler, parts, body, get)
    elif get and n == 1:
        if parts[0] == 'lobby':
            return 200, api_lobby()
        if parts[0] == 'rank':
            return 200, api_rank(q)
        if parts[0] == 'status':
            need_admin(handler, key)
            return 200, api_status()
        if parts[0] == 'pulse':
            return 200, api_pulse()
        if parts[0] == 'clock':
            return 200, {'t': round(time.time() * 1000, 2)}

        if parts[0] == 'ice':
            return 200, api_ice()
    elif TEST_HOOKS and not get and parts == ['test', 'crash']:
        # the tests' switch: what a kill does to the server's state (the open transaction and all memory are gone)
        with _lock:
            if _pend['open']:
                _db.execute('ROLLBACK')
            _pend.update(open=False, bytes=0, rooms={}, room_bytes={})
            BOOT[0] = secrets.token_hex(4)
            boot()
        return 200, {'boot': BOOT[0]}
    elif not get and parts == ['admin', 'flush']:
        need_admin(handler, key)                           # the command line asks for this before it writes itself
        flush_all()
        return 200, {'ok': True}
    elif get and parts == ['admin', 'check']:
        need_admin(handler, key)
        return 200, {'ok': True}
    raise Bad(404, 'no such endpoint')


# === static ===
TYPES = {
    'html': 'text/html; charset=utf-8', 'js': 'text/javascript; charset=utf-8', 'mjs': 'text/javascript; charset=utf-8',
    'css': 'text/css; charset=utf-8', 'json': 'application/json', 'txt': 'text/plain; charset=utf-8', 'svg': 'image/svg+xml',
    'png': 'image/png', 'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'webp': 'image/webp', 'gif': 'image/gif', 'ico': 'image/x-icon',
    'mp4': 'video/mp4', 'webm': 'video/webm', 'wasm': 'application/wasm', 'woff2': 'font/woff2', 'mp3': 'audio/mpeg', 'ogg': 'audio/ogg', 'wav': 'audio/wav',
    'glb': 'model/gltf-binary', 'bin': 'application/octet-stream', 'map': 'application/json', '': 'text/plain; charset=utf-8',
}
# the site's own pages take a strict policy (no inline script); the game page and others' pages keep theirs
SITE_DIRS = ('live', 'replay', 'rank', 'squad', 'training', 'system', 'warroom')
# 'wasm-unsafe-eval' lets WebAssembly be compiled (the films' land, web/static/gfx/land.wasm) and nothing else: no eval of scripts
CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'"
# accounts start: the profile page (web/static/profil/, the accounts plug-in's) is a site page too
SITE_DIRS += ('profil',)
# accounts end


# One version for every script and style we serve: a stamp of what is on disk now. Every reference to one in a page or
# script gets ?v=<stamp> (whatever ?v= the source says), so a changed file is fetched anew at once and nobody bumps
# numbers by hand. A page keeps the stamp it was opened with: what it loads later refers to the same one, so no module
# is ever there twice. vendor/ stays as it is. The stamp is looked up at most every 2 s.
STAMP_RE = re.compile(rb'(?<=[\'"])((?:/|\.{1,2}/)(?!vendor/)[A-Za-z0-9/_.-]+\.(?:js|css)|(?!(?:\./|/)?vendor/)[A-Za-z0-9/_.-]+\.(?:js|css)(?=\?v=))(\?v=[\w.-]+)?(?=[\'"])')
_stamp = [0.0, b'', {}]                 # when it was looked up, the stamp, and the files as they were then
_stamping = threading.Lock()
_ready = {}                              # (file, etag) -> our scripts and styles as they go out


def site_stamp():
    """looked up every two seconds by whoever comes first; the others meanwhile take the last one"""
    if time.monotonic() - _stamp[0] > 2 and _stamping.acquire(blocking=not _stamp[1]):
        try:
            if time.monotonic() - _stamp[0] > 2:
                _stamp[1], _stamp[2] = site_hash()
                _stamp[0] = time.monotonic()
        finally:
            _stamping.release()
    return _stamp[1]


def site_hash():
    h, seen = hashlib.sha256(), {}
    root = os.path.realpath(STATIC)
    for folder, dirs, files in os.walk(root, followlinks=True):           # the links into content/ too (tools/content.py)
        dirs[:] = sorted(d for d in dirs if d != 'vendor')
        for fn in sorted(files):
            if fn.endswith(('.js', '.css', '.wasm')) or (fn.endswith('.json') and os.path.basename(folder) == 'lang'):
                try:
                    st = os.stat(os.path.join(folder, fn))
                except OSError:
                    continue
                h.update(('%s/%s:%d:%d;' % (folder, fn, st.st_mtime_ns, st.st_size)).encode())
                seen[os.path.realpath(os.path.join(folder, fn))] = (st.st_mtime_ns, st.st_size)
    return h.hexdigest()[:10].encode(), seen


def stamped(body, v=None):
    v = v or site_stamp()
    return STAMP_RE.sub(lambda m: m.group(1) + b'?v=' + v, body)


# === languages ===
#   /lang.js                          the visitor's words as the first script of every page: lang/runtime.js, then the
#                                     dictionaries {key: [English, Japanese, German?]} cut down to his one language
#   <script src="/lang.js[?d=admin]"> in a page we serve gets &l=<language>&v=<stamp>: one address per language and
#                                     version, so browsers and the CDN may keep it; without l= the cookie decides
#   data-t, data-t-attr="title,alt"   on an element of a page: its content, these attributes are translated here, so a
#                                     page never shows the wrong language, not even for a moment or without scripts
LANGS = ('en', 'de', 'ja')
LANG_COOKIE = 'bw_lang'
LANG_FILES = {'': ('ui', 'maps'), 'admin': ('ui', 'maps', 'admin')}
_dicts = {}
TAG_T = re.compile(r'(<([a-z][a-z0-9]*)\b[^>]*\sdata-t(?=[\s>])[^>]*>)(.*?)(</\2>)', re.S)
ATTR_T = re.compile(r'<[a-z][^>]*\sdata-t-attr="([a-z,-]+)"[^>]*>', re.S)
LANG_JS = re.compile(r'(<script src=")/lang\.js(?:\?d=([a-z]+))?"')


def visitor_lang(handler):
    v = read_cookies(handler).get(LANG_COOKIE, '')
    return v if v in LANGS else LANGS[0]


def lang_words(lang, files):
    """{key: text} of these dictionaries in one language; what Japanese lacks is English"""
    out = {}
    for name in files:
        path = os.path.join(os.path.realpath(STATIC), 'lang', name + '.json')
        try:
            mtime = os.stat(path).st_mtime_ns
            if _dicts.get(name, (0,))[0] != mtime:
                with open(path, encoding='utf-8') as f:
                    _dicts[name] = (mtime, json.load(f))
        except (OSError, ValueError) as e:             # a page without words speaks German; it is never an error page
            note_error('lang/%s.json: %s' % (name, type(e).__name__))
            continue
        for k, v in _dicts[name][1].items():
            text = (v[2] if len(v) > 2 else None) if lang == 'de' else v[LANGS.index(lang) and 1] or v[0]
            if text and text != '=':                   # '=': the German word is this language's too
                out[k] = text
    return out


def lang_js(lang, d):
    with open(os.path.join(os.path.realpath(STATIC), 'lang', 'runtime.js'), encoding='utf-8') as f:
        run = f.read()
    return (run + 'bollwerkLang.add(%s, %s);\n' % (json.dumps(lang), json.dumps(lang_words(lang, LANG_FILES.get(d, LANG_FILES[''])), ensure_ascii=False, separators=(',', ':')))).encode('utf-8')


GAME_NAME = re.compile(r"^  var GAME = '([^']+)';", re.M)


def game_name():
    """what the game is called, from its one place (lang/runtime.js)"""
    with open(os.path.join(os.path.realpath(STATIC), 'lang', 'runtime.js'), encoding='utf-8') as f:
        return GAME_NAME.search(f.read()).group(1)


def localized(body, lang):
    """a page of ours in the visitor's language"""
    game = game_name()
    page = body.decode('utf-8').replace('<html lang="de">', '<html lang="%s">' % lang, 1)
    page = LANG_JS.sub(lambda m: '%s/lang.js?%sl=%s&amp;v=%s"' % (m.group(1), 'd=%s&amp;' % m.group(2) if m.group(2) else '', lang, site_stamp().decode()), page)
    words = lang_words(lang, ('ui', 'maps', 'rules', 'admin'))

    def said(text):
        return (words.get(re.sub(r'\s+', ' ', text).strip()) or text.partition('§')[0]).replace('Kaiserfall', game)

    def attrs(m):
        tag = m.group(0)
        for a in m.group(1).split(','):
            tag = re.sub(r'(\s%s=")([^"]*)"' % a, lambda x: x.group(1) + said(x.group(2)).replace('"', '&quot;') + '"', tag)
        return tag
    page = TAG_T.sub(lambda m: m.group(1) + said(m.group(3)) + m.group(4), page)
    page = ATTR_T.sub(attrs, page)
    return page.encode('utf-8')


def resolve(url_path):
    """the file under STATIC for a URL path, else None (a directory: its index.html; -> 'slash' when it needs one)"""
    path = unquote(url_path)
    # Nicknames share the profile shell with legacy IDs. A leading @ escapes
    # names that look like IDs or collide with the shell's static files.
    if path not in ('/profil/index.html', '/profil/profil.css', '/profil/profil.js') and re.fullmatch(
            r"/profil/@?[^\W_][\w .'-]{2,19}/?", path):
        path = '/profil/'
    # accounts end
    if '\0' in path or '\\' in path:
        return None
    segs = [s for s in path.split('/') if s]
    if any(s.startswith('.') for s in segs) or len(path) > 300:
        return None
    root, content = os.path.realpath(STATIC), os.path.realpath(CONTENT)
    full = os.path.realpath(os.path.join(root, *segs))
    if full != root and not full.startswith(root + os.sep) and not full.startswith(content + os.sep):
        return None
    if os.path.isdir(full):
        if not path.endswith('/'):
            return 'slash'
        full = os.path.join(full, 'index.html')
    elif path.endswith('/'):
        return None
    return full if os.path.isfile(full) else None


# === server ===
class Handler(BaseHTTPRequestHandler):
    server_version = 'bollwerk'
    sys_version = ''
    timeout = 20
    extra = ()                                             # a plug-in's response headers (cookies) for this request

    def setup(self):
        super().setup()
        self.extra = []

    def log_message(self, fmt, *args):                 # no client address in the log
        pass

    def log_line(self, status):
        _seen['requests'] += 1
        if self.headers.get('CF-Ray'):
            _seen['tunnel'] = int(time.time())
            _seen['tunnel_first'] = _seen['tunnel_first'] or _seen['tunnel']
        if status >= 500:
            _errors.append({'t': int(time.time()), 'text': '%s %s -> %d' % (self.command, urlsplit(self.path).path[:80], status)})
        quiet = self.command == 'GET' or re.search(r'/(presence|log|act|join|mine|snapshot)$', urlsplit(self.path).path)
        if status >= 400 or not quiet:
            sys.stdout.write('%s %s %s %d%s\n' % (time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), self.command,
                                                   urlsplit(self.path).path[:120], status, ' (%s)' % self.why if getattr(self, 'why', None) else ''))

    def send(self, status, body=b'', ctype='application/json', headers=()):
        self.send_response(status)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'same-origin')
        self.send_header('X-Frame-Options', 'SAMEORIGIN')
        for k, v in list(headers) + self.extra:
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)
        self.log_line(status)

    def send_json(self, status, obj):
        body = obj if isinstance(obj, bytes) else json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
        self.send(status, body, 'application/json', [('Cache-Control', 'no-store')])

    def read_json(self):
        try:
            length = int(self.headers.get('Content-Length', ''))
        except ValueError:
            raise Bad(411, 'Content-Length is needed')
        if length < 0 or length > MAX_BODY:
            raise Bad(413, 'the request is too large')
        raw = self.rfile.read(length)
        if len(raw) != length:
            raise Bad(400, 'short body')
        try:
            body = json.loads(raw.decode('utf-8'))
        except (ValueError, RecursionError):
            raise Bad(400, 'JSON expected')
        if not isinstance(body, dict):
            raise Bad(400, 'a JSON object is expected')
        return body

    def api(self, method, u):
        key = client_key(self.client_address[0], self.headers.get('CF-Connecting-IP'))
        _req.handler = self
        if hasattr(_req, 'account'):
            del _req.account
        try:
            # the arena's ingest is not a client of the internet: its key is its limit (need_arena), not the per-address rate
            if not (getattr(self.server, 'internal', False) and u.path.startswith('/api/arena/')) and not allow('act' if u.path.endswith('/act') else 'log' if u.path.endswith('/log') else 'api', key):
                raise Bad(429, 'too many requests')
            q = {k: v[0] for k, v in parse_qs(u.query, max_num_fields=8).items()}
            status, out = route(self, method, u.path, q, key)
            if isinstance(out, Raw) and status == 200:
                self.send(status, out.body, out.ctype, [('Cache-Control', 'private, no-store')])
            else:
                self.send_json(status, out)
        except Bad as e:
            self.why = e.message                           # the server's own words, for the log line
            self.send_json(e.status, {'error': e.message})
        except sqlite3.Error as e:
            note_error('db error: %s' % type(e).__name__)
            self.send_json(503, {'error': 'the database is busy'})
        except ValueError:
            self.send_json(400, {'error': 'bad request'})
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            raise
        except Exception as e:                             # never a dropped connection: an answer, and a line for System
            note_error('error in %s %s: %s' % (method, u.path[:80], type(e).__name__))
            self.send_json(500, {'error': 'the server failed here'})
        finally:
            _req.handler = None

    def static(self, u):
        path = re.sub(r'/{2,}', '/', u.path)
        # the addresses people see are English; the files keep their names, and the old addresses still work
        path = {'/play': '/spiel.html', '/rules': '/regeln.html'}.get(path.rstrip('/'), '/profil' + path[8:] if path == '/profile' or path.startswith('/profile/') else path)
        lang = visitor_lang(self)
        # '/' is the main page since 2026-10-02; the game moved to /spiel.html: old links to a room, a map or a seed follow it
        q = {k: v[0] for k, v in parse_qs(u.query, max_num_fields=8).items()} if u.query else {}
        if path.rstrip('/') == '/imprint' and IMPRINT:
            return self.send(302, b'', 'text/plain', [('Location', IMPRINT), ('Cache-Control', 'no-store')])
        if path == '/favicon.ico':
            path = '/assets/favicon-32.png'
        if path == '/lang.js':
            known = q.get('l') in LANGS
            body = lang_js(q['l'] if known else lang, q.get('d', ''))
            etag = '"%s"' % hashlib.sha256(body).hexdigest()[:20]
            cache = 'public, max-age=%d' % VERSIONED_MAX_AGE if known and q.get('v') == site_stamp().decode() else 'private, no-cache'
            headers = [('Cache-Control', cache), ('ETag', etag)] + ([] if known else [('Vary', 'Cookie')])
            if self.headers.get('If-None-Match') == etag:
                return self.send(304, b'', TYPES['js'], headers)
            return self.send(200, body, TYPES['js'], headers)
        m = re.match(r'^/maps/(zufall-[0-9a-z]{1,13})\.js$', path)
        if m:                                              # a world drawn by chance: it never changes
            body = _shelf.file(m.group(1))
            if not body:
                return self.send(404, b'not found\n', 'text/plain; charset=utf-8', [('Cache-Control', 'no-store')])
            return self.send(200, body, TYPES['js'], [('Cache-Control', 'public, max-age=31536000, immutable')])
        m = re.match(r'^/([a-z]{2,24}-[a-z]{2,24}-\d{3})(/replay)?/?$', path)
        if m:                                              # a room's address: only this exact pattern, so it shadows nothing
            with _lock:
                known = rows('SELECT state, config FROM rooms WHERE id = ?', (m.group(1),))
                now_at = m.group(1) if m.group(2) or u.query else latest_round(m.group(1))
            if not known:
                with open(os.path.join(os.path.realpath(STATIC), 'site', 'raum-fehlt.html'), 'rb') as f:
                    return self.send(404, stamped(localized(f.read(), lang)), 'text/html; charset=utf-8', [('Cache-Control', 'no-store'), ('Content-Security-Policy', CSP)])
            if now_at != m.group(1):                       # one link for all rounds: the invitation of the first leads to the newest
                return self.send(302, b'', 'text/plain', [('Location', '/' + now_at), ('Cache-Control', 'no-store')])
            if m.group(2):                                 # its recording: the game's page too, on the same board
                t = q.get('t', '')
                return self.send(302, b'', 'text/plain', [('Location', '/' + m.group(1) + '?film' + ('&t=' + t if re.match(r'^\d{1,9}$', t) else '')), ('Cache-Control', 'no-store')])
            # the table while it is set up, then the game, under the room's one address
            path = TABLE_PAGE if in_lobby(known[0]) else GAME_PAGE
        full = resolve(path)
        # Check the resolved file, including encoded paths and versioned assets.
        private = (full not in (None, 'slash') and
                   os.path.relpath(full, os.path.realpath(STATIC)).split(os.sep)[0] in ('system', 'warroom'))
        if private or (full and full.endswith('/profil/index.html') and 'konten' in q):
            with _lock:
                admin = (hook('account', self) or {}).get('admin')
            if not admin:
                return self.send(404, b'not found\n', 'text/plain', [('Cache-Control', 'no-store')])
        if full == 'slash':
            return self.send(301, b'', 'text/plain', [('Location', u.path + '/' + ('?' + u.query if u.query else '')), ('Cache-Control', 'no-store')])
        if not full:
            return self.send(404, b'not found\n', 'text/plain; charset=utf-8', [('Cache-Control', 'no-store')])
        ext = os.path.basename(full).rpartition('.')[2].lower() if '.' in os.path.basename(full) else ''
        ctype = TYPES.get(ext, 'application/octet-stream')
        st = os.stat(full)
        mine = re.fullmatch(r'[0-9a-f]{10}', q.get('v', ''))
        stamp, scripts = site_stamp(), ext in ('js', 'css')
        # new files have just been put in their places and the stamp does not know it yet: what goes out now must not be kept under it
        if scripts and _stamp[2].get(full, (st.st_mtime_ns, st.st_size)) != (st.st_mtime_ns, st.st_size):
            _stamp[0] = 0.0
            stamp = site_stamp()
        foreign = scripts and mine and mine.group(0).encode() != stamp      # asked for by a page of another version
        mine = mine.group(0).encode() if mine and scripts else stamp        # the stamp of the page that asks
        etag = '"%x-%x-%s"' % (st.st_mtime_ns, st.st_size, mine.decode())
        if private or ext == 'html' or foreign:
            cache = 'private, no-store' if foreign else 'no-store'      # (the CDN keeps 'no-cache' for hours all the same)
        elif re.search(r'(^|&)[vb]=[\w.-]{1,40}(&|$)', u.query):       # v: the site's stamp, b: the core's build (game.js)
            cache = 'public, max-age=%d' % VERSIONED_MAX_AGE
        else:
            cache = 'no-cache'
        headers = [('Cache-Control', cache), ('ETag', etag)]
        if ext == 'html' and (path.strip('/').split('/')[0] in SITE_DIRS or path in ('/', '/index.html', TABLE_PAGE)):
            headers.append(('Content-Security-Policy', CSP))
        if self.headers.get('If-None-Match') == etag and ext != 'html':
            return self.send(304, b'', ctype, headers)
        ours = ext in ('js', 'css') and path.strip('/').split('/')[0] != 'vendor'
        body = _ready.get((full, etag)) if ours else None
        if body is None:
            with open(full, 'rb') as f:
                body = f.read()
            if ext == 'html':
                body = localized(body, lang)
            if ext == 'html' or ours:
                body = stamped(body, mine)                 # its references to our scripts and styles, at one version
            if ours and mine == stamp:              # the same for everybody until the file changes (the etag): kept
                if len(_ready) > 600:
                    _ready.clear()
                _ready[(full, etag)] = body
        self.send(200, body, ctype, headers)

    def handle_any(self, method):
        try:
            if len(self.path) > 2000:
                return self.send(414, b'', 'text/plain')
            u = urlsplit(self.path)
            if u.path == '/api' or u.path.startswith('/api/'):
                return self.api(method, u)
            if method == 'POST':
                return self.send(405, b'', 'text/plain', [('Allow', 'GET, HEAD')])
            self.static(u)
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            pass

    def do_GET(self):
        self.handle_any('GET')

    def do_HEAD(self):
        self.handle_any('GET')

    def do_POST(self):
        self.handle_any('POST')


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 256
    slots = threading.BoundedSemaphore(MAX_THREADS)

    def process_request(self, request, client_address):
        if not self.slots.acquire(timeout=3):          # full: the next ones queue at the door for a moment (request_queue_size), then the connection is dropped
            return self.shutdown_request(request)
        super().process_request(request, client_address)

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()

    def handle_error(self, request, client_address):
        note_error('error: %s' % (sys.exc_info()[0].__name__ if sys.exc_info()[0] else '?'))


DB_PATH = os.path.join(DATA, 'bollwerk.db')


def boot():
    """what memory must know at a start: the seats the database calls present (their heartbeat counts from now), the
    bots rooms it calls running (fed from now, or the arena never comes back and they pause)"""
    now = time.time()
    _unjudged[0] = True
    _beats.clear()
    _bots.clear()
    del _mass[:]
    for rid, seat in _db.execute("SELECT s.room_id, s.seat FROM seats s JOIN rooms r ON r.id = s.room_id WHERE s.present = 1 AND r.state <> 'finished'"):
        _beats[(rid, seat)] = now
    for (rid,) in _db.execute("SELECT id FROM rooms WHERE kind = 'bots' AND state = 'running'"):
        _bots[rid] = {'row': {}, 'entries': [], 'bytes': 0, 'fed': now, 'result': None}
    for (rid,) in _db.execute("SELECT r.id FROM rooms r JOIN referee f ON f.room_id = r.id WHERE f.strict = 2 AND r.state <> 'finished'").fetchall():
        drive(rid)


def main():
    global _db, DB_PATH
    DB_PATH = os.path.join(DATA, 'bollwerk.db')
    _db = open_db(DB_PATH)
    app.Raw = Raw
    load_plugins()
    apply_plugin_schemas()
    boot()
    load_history()
    worlds.refill()
    threading.Timer(min(5.0, SWEEP_SECONDS), count_tables).start()
    if _judge and _judge.ready():
        sys.stdout.write('referee: %s, %s\n' % (os.path.realpath(REFEREE), _judge.rules))
    threading.Thread(target=sweeper, daemon=True).start()
    threading.Thread(target=judge_later, daemon=True).start()
    threading.Thread(target=watch_clocks, daemon=True).start()
    for _ in range(DRIVERS):
        threading.Thread(target=driver, daemon=True).start()
    srv = Server((BIND, PORT), Handler)
    srv.internal = False
    if INTERNAL_PORT:                                      # the arena's door: the same API plus /api/arena/…
        inner = Server((BIND, INTERNAL_PORT), Handler)
        inner.internal = True
        threading.Thread(target=inner.serve_forever, daemon=True).start()
    # a clean stop (docker stop: SIGTERM) writes what waits before the process ends
    signal.signal(signal.SIGTERM, lambda *a: threading.Thread(target=srv.shutdown, daemon=True).start())
    sys.stdout.write('bollwerk site on %s:%d, static %s, db %s, flush %g s / %g s\n' % (BIND, PORT, os.path.realpath(STATIC), DB_PATH, FLUSH_HUMAN_S, FLUSH_BOTS_S))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    flush_all()
    keep_history()
    sys.stdout.write('stopped: everything written\n')


if __name__ == '__main__':
    main()
