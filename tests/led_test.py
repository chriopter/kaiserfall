#!/usr/bin/env python3
"""led_test.py -- rooms the server leads (server.py "led rooms"), from outside: what a player may not know is in no answer, what he may not
do is refused, what he has seen survives a kill, and every game can be played again from its record.

  docker run --rm --network none -v "$PWD":/app:ro bollwerk-web:1 python -B /app/tests/led_test.py      (the referee: core/wasm/referee.sh)
"""
import base64
import itertools
import json
import os
import shutil
import signal
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'server'))
import referee                                                      # noqa: E402
import led_craft                                                    # noqa: E402

BIN, PORT = os.path.join(ROOT, 'core/target/release/bollwerk-referee'), 18478
ref = referee.Referee(BIN, os.path.join(ROOT, 'web', 'static'), print)
checks, SRV, ips, HEARD = 0, {}, itertools.count(1), []           # HEARD: every answer of the server: (who asked, path, text)


def ok(cond, what):
    global checks
    checks += 1
    if not cond:
        raise SystemExit('FAILED: ' + what)


def call(path, body=None, who='nobody', code=None, timeout=60):
    ip = next(ips)
    h = {'Content-Type': 'application/json', 'CF-Connecting-IP': '10.%d.%d.%d' % (1 + ip // 62500, ip // 250 % 250, ip % 250), **({'X-Seat-Code': code} if code else {})}
    req = urllib.request.Request('http://127.0.0.1:%d%s' % (PORT, path), data=None if body is None else json.dumps(body).encode(), headers=h)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            st, text = r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        st, text = e.code, e.read().decode()
    HEARD.append((who, path, text))
    return st, json.loads(text)


def start(tmp, binary=BIN, led='on', **more):
    env = dict(os.environ, BOLLWERK_DATA=tmp, BOLLWERK_PORT=str(PORT), BOLLWERK_BIND='127.0.0.1', BOLLWERK_PLUGINS=tmp + '/none', BOLLWERK_REFEREE=binary, BOLLWERK_LED=led, BOLLWERK_SWEEP_S='0.3', BOLLWERK_PRESENT_S='2',
               BOLLWERK_AWAY_S='3', BOLLWERK_CLOCK_TEST='1', PYTHONUNBUFFERED='1', **more)
    SRV['p'] = subprocess.Popen([sys.executable, '-B', os.path.join(ROOT, 'server', 'server.py')], env=env, stdout=open(tmp + '/server.log', 'a'), stderr=subprocess.STDOUT)
    for _ in range(100):
        try:
            return call('/api/pulse')
        except OSError:
            time.sleep(0.05)
    raise SystemExit('the server did not start')


def stop(sig=signal.SIGTERM):
    SRV['p'].send_signal(sig)
    SRV['p'].wait(20)


def until(fn, what, seconds=30):
    t0 = time.time()
    while not fn():
        ok(time.time() - t0 < seconds, 'in time: ' + what)
        time.sleep(0.05)
    ok(True, what)


OPENED = []                                                            # who was drawn for the first turn, room by room


class Room:
    def __init__(self, *a, **more):
        """who begins is the server's draw: these games are written for seat 0, so tables are dealt until it is his"""
        for _ in range(60):
            self.deal(*a, **more)
            log = call('/api/rooms/%s/log?after=-1' % self.id, None, 0, self.codes[0])[1]
            OPENED.append((len(self.conf['seats']), base64.b64decode(next(e['data']['core'] for e in log['entries'] if e['kind'] == 'cmd'))[22]))
            if OPENED[-1][1] == 0:
                return
            for s in self.codes:
                call('/api/rooms/%s/leave' % self.id, {'code': self.codes[s]}, s)

    def deal(self, seats=('human', 'human', 'nova'), map_id='welt', mode='random', **more):
        conf = {'kind': 'live', 'map': map_id, 'mode': mode, 'name': 'Test', 'growth': 3, 'cards': 1, 'seed': 987654321987,
                'seats': [{'kind': 'net', 'net': k} if k in ref.site.slots() else {'kind': k} for k in seats], **more}
        st, d = call('/api/rooms', conf, 'creator')
        ok(st == 200, 'a room: %s' % d)
        self.made, self.id, self.codes = d, d['room']['id'], {c['seat']: c['code'] for c in d['codes']}
        self.batch, self.base, self.n, self.step, self.hand, self.conf = {s: 0 for s in self.codes}, 0, 0, None, {s: [] for s in self.codes}, conf
        self.read = {}                                              # who has read how far: a step may come between two readers
        for s in self.codes:
            self.join(s)
        self.see()
        until(lambda: self.see() and self.n > 0, 'the server deals')

    def join(self, seat):
        return call('/api/rooms/%s/join' % self.id, {'code': self.codes[seat]}, seat)[1]

    def here(self, *seats):
        for s in seats or self.codes:
            call('/api/rooms/%s/presence' % self.id, {'code': self.codes[s], 'state': 'here'}, s)

    def see(self):
        """every seat and a spectator read what is new"""
        for s in list(self.codes) + [None]:
            d = call('/api/rooms/%s/log?after=%d' % (self.id, self.read.get(s, 0) - 1), None, 'spectator' if s is None else s, self.codes.get(s))[1]
            steps = [e['data'] for e in d['entries'] if e['kind'] == 'cmd']
            self.read[s] = max(self.read.get(s, 0), d['end'])
            if s is not None and steps:
                self.hand[s] = steps[-1].get('hand', [])
        self.base = max(self.base, d['end'])
        if steps:
            self.step, self.n = steps[-1], steps[-1]['n']
        return True

    @property
    def cur(self):
        return base64.b64decode(self.step['core'])[22]

    @property
    def over(self):
        return base64.b64decode(self.step['core'])[23] != 255

    def lands(self):
        b = base64.b64decode(self.step['core'])
        n = b[20]
        return list(b[52:52 + n]), [int.from_bytes(b[52 + n + 4 * i:][:4], 'little') for i in range(n)], int.from_bytes(b[40:44], 'little'), b[25]

    def act(self, seat, *wishes, n=None, batch=None, **more):
        if batch is None:
            self.batch[seat] += 1
        body = {'code': self.codes[seat], 'batch': batch or self.batch[seat], 'n': self.n if n is None else n, 'base': self.base, 'list': [{'k': w[0], 'a': list(w[1:])} for w in wishes], **more}
        return call('/api/rooms/%s/act' % self.id, body, seat)

    def do(self, seat, *wishes):
        st, d = self.act(seat, *wishes)
        ok(st == 200, 'done: %s -> %s' % (wishes, {k: v for k, v in d.items() if k != 'entries'}))
        self.see()
        return d

    def borders(self):
        game = {'map': self.conf['map'], 'edition': 7}
        return [p for ln in ref.site.rules(game['map'], 2).split('\n') if ln.startswith('A ') for p in [tuple(map(int, ln.split()[1:]))] for p in (p, p[::-1])]

    def turn(self, seat):
        """a whole turn of a person, greedy"""
        o, a, left, phase = self.lands()
        kinds = base64.b64decode(self.step['core'])[52 + 5 * len(o):][:len(o)]
        kind = lambda c: 3 if c >= len(o) else kinds[c]                      # noqa: E731
        h = self.hand[seat]
        sets = [c for c in itertools.combinations(h, 3) if 3 in map(kind, c) or len(set(map(kind, c))) in (1, 3)]
        if sets and phase == 0:
            self.do(seat, ('trade',) + sets[0])
            return self.turn(seat) if len(self.hand[seat]) >= 5 else self.rest_of_turn(seat)
        return self.rest_of_turn(seat)

    def rest_of_turn(self, seat):
        o, a, _, _ = self.lands()
        front = [x for x, y in self.borders() if o[x] == seat != o[y]] or [x for x in range(len(o)) if o[x] == seat]
        self.do(seat, ('place', max(front, key=lambda t: a[t]), -1))
        for _ in range(30):
            if self.over:
                return
            o, a, left, _ = self.lands()
            if len(self.hand[seat]) >= 5 or left:
                break
            can = [(a[x] - a[y], x, y) for x, y in self.borders() if o[x] == seat != o[y] and a[x] >= 4 and a[x] > a[y] + 1]
            if not can:
                break
            self.do(seat, ('attack',) + max(can)[1:] + (2, 0, 0, -1))
        if not self.over and len(self.hand[seat]) >= 5:
            return self.turn5(seat)
        if not self.over:
            self.do(seat, ('turn',))

    def turn5(self, seat):
        """five cards after a victory over somebody: trade, place, and let it be"""
        while len(self.hand[seat]) >= 5:
            o = self.lands()[0]
            kinds = base64.b64decode(self.step['core'])[52 + 5 * len(o):][:len(o)]
            kind = lambda c: 3 if c >= len(o) else kinds[c]                  # noqa: E731
            self.do(seat, ('trade',) + next(c for c in itertools.combinations(self.hand[seat], 3) if 3 in map(kind, c) or len(set(map(kind, c))) in (1, 3)))
        self.do(seat, ('place', self.lands()[0].index(seat), -1))
        self.do(seat, ('turn',))

    def wait_for_person(self):
        until(lambda: self.see() and (self.over or self.cur in self.codes), 'the computers have moved', 60)


def secrets_of(tmp, rid):
    """what the server alone knows of a room now"""
    db = sqlite3.connect('file:%s/bollwerk.db?mode=ro' % tmp, uri=True)
    seed, = db.execute('SELECT seed FROM games WHERE room_id = ?', (rid,)).fetchone()
    state, real = db.execute('SELECT state, hash FROM referee WHERE room_id = ?', (rid,)).fetchone()
    chances = [c for c, in db.execute('SELECT chance FROM deeds WHERE room_id = ?', (rid,))]
    hands = db.execute('SELECT seat, seq, cards FROM hands WHERE room_id = ?', (rid,)).fetchall()
    db.close()
    return seed, state, chances, hands


def blank(core):
    """a step's state: every hand and the deck blanked, no random state -> the sizes of the hands"""
    b = base64.b64decode(core)
    n, players = b[20], b[21]
    ok(b[44:52] == bytes(8), 'the random state is not in it')
    at, sizes = 52 + n + 4 * n + n + 4 * n, []
    for _ in range(players):
        size = b[at + 3]
        ok(set(b[at + 4:at + 4 + size]) <= {255}, 'a hand is blank')
        sizes.append(size)
        at += 4 + size
    deck = int.from_bytes(b[at:at + 4], 'little')
    ok(set(b[at + 4:at + 4 + deck]) <= {255}, 'the deck is blank')
    return sizes


def leaks(tmp, g):
    """every answer to everybody, searched for what he may not know"""
    seed, state, chances, hands = secrets_of(tmp, g.id)
    rng, real = state[44:52], '%016x' % 0
    h = 0xCBF29CE484222325
    for x in state:
        h = ((h ^ x) * 0x100000001B3) % 2 ** 64
    real = '%016x' % h
    # the state's pieces reach past its eight bytes of chance (44 to 52): what stands before them everybody may see
    words = [seed, '%x' % int(seed), state.hex()[:120], base64.b64encode(state).decode()[:88], real, str(int.from_bytes(rng, 'little'))] + chances
    of = lambda seat: {(q, c) for s, q, c in hands if s == seat}                         # noqa: E731
    n = steps = 0
    for who, path, text in HEARD:
        if g.id not in path and g.id not in text:
            continue
        n += 1
        for w in words:
            ok(w not in text, '%s was told a secret (%s…) at %s' % (who, w[:12], path))
        ok('987654321987' not in text, 'nor the seed he named')
        d = json.loads(text)
        for e in d.get('entries', []) if isinstance(d, dict) else []:
            x = e['data']
            if e['kind'] != 'cmd':
                ok('hand' not in json.dumps(x) and x.get('k') != 'card' or set(x) <= {'k', 'at', 'p'}, 'an event names no card that was drawn: %s' % x)
                continue
            steps += 1
            sizes = blank(x['core'])
            ok(all(set(v) <= {'t', 'p'} for v in x['ev'] if v['t'] == 'card'), 'a step neither')
            ok(set(x) <= {'n', 'k', 'q', 'ev', 'core', 'f', 'hand'}, 'a step holds nothing else: %s' % set(x))
            if who in g.codes:
                mine = [json.loads(c) for q, c in sorted(of(who)) if q <= e['seq']]
                ok(x.get('hand', []) == (mine[-1] if mine else []) and len(x.get('hand', [])) == sizes[who], 'seat %s is given its own hand, as it was then' % who)
            else:
                ok('hand' not in x, '%s is given no hand' % who)
    ok(steps > 50, 'there was something to search')
    print('    %d answers about the room searched, %d steps in them, %d secrets' % (n, steps, len(words)))


def play(tmp):
    """a whole game of two people and a computer player, everything heard is searched"""
    g = Room()
    ok(g.made['room']['seed'] == '' and g.made['room']['config']['led'] is True and 'seed' not in g.made['room']['config'], 'the creator names no seed')
    for t in range(400):
        g.wait_for_person()
        if g.over:
            break
        g.here()
        g.turn(g.cur)
        if t % 5 == 0:
            for path in ('/api/rooms/' + g.id, '/api/rooms', '/api/lobby', '/api/rank', '/api/rooms/%s/snapshot' % g.id, '/api/rooms/%s/log?after=-1&kinds=event' % g.id, '/api/rooms/%s/log?after=-1&kinds=cmd' % g.id):
                call(path, None, 'spectator')
            call('/api/rooms/%s/join' % g.id, {}, 'spectator')
            for s in g.codes:
                g.join(s)
                call('/api/rooms/mine', {'rooms': [{'id': g.id, 'code': g.codes[s]}]}, s)
            leaks(tmp, g) if t % 25 == 0 and t else None
    ok(g.over, 'the game ends')
    r = call('/api/rooms/' + g.id)[1]
    ok(r['state'] == 'finished' and r['winner'] is not None, 'with a winner')
    leaks(tmp, g)
    db = sqlite3.connect('file:%s/bollwerk.db?mode=ro' % tmp, uri=True)
    ok(db.execute("SELECT COUNT(*) FROM hands WHERE room_id = ?", (g.id,)).fetchone()[0] > 4, 'cards were in it')
    db.close()


def forged(tmp):
    g = Room(seats=('human', 'human', 'builtin'))
    o, a, left, _ = g.lands()
    mine, foe = [t for t in range(42) if o[t] == 0], [t for t in range(42) if o[t] == 1]

    def no(what, seat, *wishes, code=None, error='refused', **more):
        n, end = g.n, call('/api/rooms/' + g.id)[1]['end']
        st, d = g.act(seat, *wishes, **more)
        g.see()
        ok(st in (400, 409) and d['error'] == error and (code is None or d.get('code') == code), '%s: %s %s' % (what, st, {k: v for k, v in d.items() if k != 'entries'}))
        ok(g.n == n and call('/api/rooms/' + g.id)[1]['end'] == end, 'nothing of it happened: ' + what)
        print('    refused  %-52s %s' % (what, d.get('reason') or d['error']))
    g.see()
    no('one army too many', 0, ('place', mine[0], left + 1), code=16)
    no('onto another\'s land', 0, ('place', foe[0], 1), code=12)
    no('an attack before the armies stand', 0, ('attack', mine[0], foe[0], 2, 0, 0, -1), code=4)
    no('the other one moves in my turn', 1, ('place', foe[0], 1), code=2)
    no('a computer player\'s turn', 0, ('bot', 2), code=4)
    no('a deputy for the other', 0, ('deputy', 3), code=4)
    no('the deal once more', 0, ('begin',), code=4)
    no('cards he does not have', 0, ('trade', 1, 2, 3), code=9)
    no('blank cards', 0, ('trade', 255, 255, 255), code=9)
    no('from a moment that is gone', 0, ('place', mine[0], 1), n=g.n - 1, error='stale')
    for junk in ([], 'x', [1], [{'k': ['place'], 'a': []}], [{'k': 'place', 'a': [{}, []]}], [{'k': 'place'}], [{'k': 'place', 'a': [1e300, 1]}]):
        st, d = call('/api/rooms/%s/act' % g.id, {'code': g.codes[0], 'batch': 900, 'n': g.n, 'base': g.base, 'list': junk}, 0)
        ok(st in (400, 409), 'junk: %s -> %s' % (junk, st))
    ok(call('/api/rooms/%s/act' % g.id, {'batch': 900, 'n': g.n, 'base': 0, 'list': [{'k': 'phase', 'a': []}]})[0] == 403, 'a spectator moves nothing')
    # the older ways into the log
    for body in ({'base': g.base, 'entries': [{'kind': 'cmd', 'data': {'k': 'place', 'a': [mine[0], 1], 's': 0, 'n': g.n, 'h': '0' * 16}}]}, {'base': g.base, 'entries': [{'kind': 'event', 'data': {'k': 'over', 'winner': 0}}]},
                 {'restore': True, 'base': g.base, 'entries': [{'seq': g.base, 'seat': 1, 'kind': 'cmd', 'data': {'k': 'turn'}}]}):
        st, d = call('/api/rooms/%s/log' % g.id, {'code': g.codes[0], **body}, 0)
        ok(st == 409 and d['error'] == 'refused', 'no command, no event, no restore by the log: %s' % d)
    ok(call('/api/rooms/%s/snapshot' % g.id, {'code': g.codes[0], 'seq': g.base, 'hash': 'x', 'blob': 'y'}, 0)[1]['stored'] is False, 'no snapshot either')
    ok(call('/api/rooms/%s/log' % g.id, {'code': g.codes[0], 'base': 0, 'entries': [{'kind': 'chat', 'data': {'text': 'Hallo'}}]}, 0)[0] == 200, 'but words')
    # a throw cannot be tried: the same request again brings the same throw
    g.see()
    g.do(0, ('place', mine[0], -1))
    o, a, _, _ = g.lands()
    x, y = max((a[x] - a[y], x, y) for x, y in g.borders() if o[x] == 0 != o[y] and a[x] > 1)[1:]
    g.batch[0] += 1
    n, base, batch = g.n, g.base, g.batch[0]
    body = {'code': g.codes[0], 'batch': batch, 'n': n, 'base': base, 'list': [{'k': 'attack', 'a': [x, y, 0, 0, 0, -1]}]}
    first = call('/api/rooms/%s/act' % g.id, body, 0)[1]
    again = call('/api/rooms/%s/act' % g.id, body, 0)[1]
    cmds = lambda d: [e for e in d['entries'] if e['kind'] == 'cmd']                     # noqa: E731
    ok(len(cmds(first)) == 1 and cmds(again) == cmds(first) and again['dup'], 'one throw, however often it is asked for')
    # a break
    g.see()
    call('/api/rooms/%s/rest' % g.id, {'code': g.codes[0], 'do': 'ask'}, 0)
    call('/api/rooms/%s/rest' % g.id, {'code': g.codes[1], 'do': 'yes'}, 1)
    g.see()
    no('a move in the break', 0, ('turn',), code=19)
    call('/api/rooms/%s/rest' % g.id, {'code': g.codes[1], 'do': 'go'}, 1)
    g.see()
    # games nobody can play
    for conf in ({'seats': [{'kind': 'human'}]}, {'map': 'nirgends'}, {'mode': 'scenario'}, {'growth': 900}, {'growth': 104}, {'cards': 6}, {'cards': 119}, {'seats': [{'kind': 'human'}] * 8}, {'start': 'late'}):
        ok(call('/api/rooms', {'map': 'welt', 'mode': 'random', 'growth': 3, 'cards': 1, 'seats': [{'kind': 'human'}, {'kind': 'builtin'}], **conf})[0] == 400, 'refused at the door: %s' % conf)
    g.here()
    g.do(0, ('turn',))
    g.here()
    g.turn(1)
    call('/api/rooms/%s/rest' % g.id, {'code': g.codes[0], 'do': 'ask'}, 0)


def absent(tmp):
    """who leaves is stood in for, only while others are there; with nobody there the game waits at a person's turn"""
    g = Room(seats=('human', 'human', 'nova'))
    g.here()
    g.do(0, ('place', g.lands()[0].index(0), 1))
    call('/api/rooms/%s/presence' % g.id, {'code': g.codes[0], 'state': 'left'}, 0)
    for _ in range(8):
        g.here(1)
        time.sleep(0.25)
    g.see()
    ok(g.cur == 0, 'two seconds: the others wait')
    until(lambda: g.here(1) or g.see() and g.cur == 1, 'then his deputy plays the turn to its end')
    for _ in range(12):
        g.here(1)
        time.sleep(0.25)
    g.see()
    ok(g.cur == 1, 'the one who is here is not played for')
    g.turn(1)
    call('/api/rooms/%s/presence' % g.id, {'code': g.codes[1], 'state': 'left'}, 1)
    until(lambda: g.see() and g.cur == 0, 'the computer moves with nobody there')
    n = g.n
    time.sleep(5)
    g.see()
    ok(g.n == n and call('/api/rooms/' + g.id)[1]['state'] == 'paused', 'a person\'s turn waits while nobody is there')
    ok(g.join(0)['seat'] == 0 and g.join(1)['seat'] == 1, 'both come back')
    g.see()
    g.turn(0)
    db = sqlite3.connect('file:%s/bollwerk.db?mode=ro' % tmp, uri=True)
    who = db.execute('SELECT who, seat, kind FROM deeds WHERE room_id = ? ORDER BY n', (g.id,)).fetchall()
    db.close()
    ok(who[0][0] == 'server' and who[1] == ('human', 0, 'place') and ('deputy:nova', 0, 'deputy') in who and ('net:nova', 2, 'bot') in who and {w for w, s, _ in who if s == 1} == {'human'}, 'the record tells person, deputy and computer apart: %s' % who[:6])


def gave_up(tmp):
    """who gives up is played for at once, in a game by letters too, and moves nothing any more"""
    for kind in ('live', 'turn'):
        g = Room(seats=('human', 'human', 'builtin'), kind=kind, cards=0)
        g.here()
        ok(call('/api/rooms/%s/giveup' % g.id, {'code': g.codes[0]}, 0)[1] == {'over': False}, 'one of two people gives up')
        until(lambda: g.see() and g.cur == 1, 'his turn is played at once', 3)
        g.join(0)
        g.turn(1)
        until(lambda: g.see() and (g.over or g.cur == 1), 'and the next ones', 5)
        ok(g.act(0, ('turn',))[1]['error'] == 'refused', 'he is back and moves nothing')
        call('/api/rooms/%s/presence' % g.id, {'code': g.codes[1], 'state': 'left'}, 1)
        ok(call('/api/rooms/%s/giveup' % g.id, {'code': g.codes[1]}, 1)[1] == {'over': True}, 'the last person gives up: over')
        r, n = call('/api/rooms/' + g.id)[1], g.n
        time.sleep(0.6)
        g.see()
        ok(r['state'] == 'finished' and r['winner'] == 2 and g.n == n, 'the computer has won, nobody moves on')


def in_time(tmp):
    """a game with a clock: the server ends a turn whose time is up, by the rules; twice, and the deputy plays until the person does something;
    nobody there but he: no clock runs"""
    g = Room(seats=('human', 'human', 'nova'), clock=3)
    ready = lambda s: call('/api/rooms/%s/presence' % g.id, {'code': g.codes[s], 'state': 'here', 'ready': call('/api/rooms/' + g.id)[1]['turns']}, s)      # noqa: E731
    ticks = lambda: call('/api/rooms/%s/log?after=%d' % (g.id, g.base - 1))[1]['clock']                                                              # noqa: E731
    g.here()
    ready(0)
    t0 = time.time()
    ok(ticks()['of'] == 3 and ticks()['runs'] and 2000 < ticks()['left'] <= 3000, 'his three seconds run: %s' % ticks())
    g.do(0, ('place', g.lands()[0].index(0), 1))
    until(lambda: g.here() or g.see() and g.cur == 1, 'the server ends his turn', 12)
    ok(4.5 < time.time() - t0 < 7, 'after his time and the grace: %.1f s' % (time.time() - t0))
    g.turn(1)
    g.wait_for_person()
    ready(0)
    until(lambda: g.here() or g.see() and g.cur == 1, 'the second time', 12)
    g.turn(1)
    t0 = time.time()
    until(lambda: g.here() or g.see() and g.cur == 1 and g.n and ticks()['idle'] == [0], 'now the deputy plays for him, at once', 4)
    ok(time.time() - t0 < 3, 'nobody waits for him: %.1f s' % (time.time() - t0))
    db = sqlite3.connect('file:%s/bollwerk.db?mode=ro' % tmp, uri=True)
    who = [w for w, in db.execute('SELECT who FROM deeds WHERE room_id = ? AND seat = 0 ORDER BY n', (g.id,))]
    db.close()
    ok(who == ['human', 'clock', 'clock', 'deputy:nova'], 'the record tells his own order, the clock and the deputy apart: %s' % who)
    call('/api/rooms/%s/presence' % g.id, {'code': g.codes[0], 'state': 'here', 'awake': True}, 0)
    ok(ticks()['idle'] == [], 'he does something')
    g.here()
    g.turn(1)
    g.wait_for_person()
    n = g.n
    ready(0)
    time.sleep(1)
    g.see()
    ok(g.cur == 0 and g.n == n, 'and it is his turn again')
    call('/api/rooms/%s/presence' % g.id, {'code': g.codes[1], 'state': 'left'}, 1)
    ok(not ticks()['runs'], 'the other one has gone: the clock stands still')
    for _ in range(12):
        g.here(0)
        time.sleep(0.5)
    g.see()
    ok(g.n == n, 'nobody ends his turn')
    ok(g.act(0, ('place', g.lands()[0].index(0), 1))[0] == 200, 'he plays when he likes')
    for conf in ({'clock': 7}, {'teams': [0, 0, 0]}, {'teams': [0, 9, 1]}, {'teams': [0, 1]}, {'teams': 'x'}):
        ok(call('/api/rooms', dict(g.conf, **conf))[0] == 400, 'refused at the door: %s' % conf)
    # allies: one gives up, the side plays on; both: the others have won
    g = Room(seats=('human', 'human', 'nova', 'builtin'), teams=[0, 0, 2, 2])
    g.here()
    ok(call('/api/rooms/%s/giveup' % g.id, {'code': g.codes[0]}, 0)[1] == {'over': False}, 'one of a side gives up')
    until(lambda: g.see() and g.cur == 1, 'his turn is played at once', 3)
    o = g.lands()[0]
    g.do(1, ('place', o.index(1), -1))
    pair = [(x, y) for x, y in g.borders() if g.lands()[0][x] == 1 and g.lands()[0][y] == 0 and g.lands()[1][x] > 1]
    ok(not pair or g.act(1, ('attack',) + pair[0] + (2, 0, 0, -1))[1].get('code') == 13, 'the one who gave up stays an ally')
    ok(call('/api/rooms/%s/giveup' % g.id, {'code': g.codes[1]}, 1)[1] == {'over': True} and call('/api/rooms/' + g.id)[1]['winner'] in (2, 3), 'the whole side: the other one has won')


def two_pages(tmp):
    """one seat on two devices whose clocks disagree, and talk that overtakes a wish: a wish counts by what was done, not by its number"""
    g = Room(seats=('human', 'human', 'nova'))
    g.here()
    mine = g.lands()[0].index(0)
    n = g.n
    st, d = g.act(0, ('place', mine, 1), batch=2000)                            # the telephone, its clock ahead
    g.see()
    ok(st == 200 and g.n == n + 1, 'the first page: done')
    st, d = g.act(0, ('place', mine, 1), batch=1000)                            # the other page has the smaller numbers
    g.see()
    ok(st == 200 and not d.get('dup') and g.n == n + 2, 'the second page, its clock behind: done as well (%s, %d steps)' % (d.get('dup'), g.n - n))
    for at in (n, n + 1, n + 2):                                                # the answer got lost, the page asks again: what it has seen meanwhile varies
        st, d = g.act(0, ('place', mine, 1), batch=1000, n=at - (at == n + 2))
        g.see()
        ok(g.n == n + 2, 'the same request again is done once (%d, %s)' % (st, d.get('error') or d.get('dup')))
    # a line of chat is sent after the wish and arrives before it
    st, _ = call('/api/rooms/%s/log' % g.id, {'code': g.codes[0], 'base': g.base, 'batch': 9000, 'entries': [{'kind': 'chat', 'data': {'text': 'he'}}]}, 0)
    g.see()
    st, d = g.act(0, ('turn',) if g.lands()[2] == 0 else ('place', mine, 1), batch=8999)
    g.see()
    ok(st == 200 and g.n == n + 3, 'the wish the chat overtook is done: %s' % {k: v for k, v in d.items() if k != 'entries'})
    # and the other way round: the line of the page with the smaller numbers is not lost either, the page is told which number comes next
    say = lambda b: call('/api/rooms/%s/log' % g.id, {'code': g.codes[0], 'base': g.base, 'batch': b, 'entries': [{'kind': 'chat', 'data': {'text': 'ho'}}]}, 0)[1]      # noqa: E731
    d = say(100)
    ok(d.get('dup') and d.get('last') == 9000, 'told: %s' % d)
    ok(not say(d['last'] + 1).get('dup'), 'and said again')
    # a page that closes sends its last wishes side by side: the second waits for the first, whichever arrives first, each is done once
    g = Room(seats=('human', 'human', 'nova'))
    g.here()
    mine, n = g.lands()[0].index(0), g.n
    url, head = '/api/rooms/%s/act' % g.id, {'code': g.codes[0], 'base': g.base, 'n': n}
    late = []
    second = threading.Thread(target=lambda: late.append(call(url, dict(head, batch=51, after=50, list=[{'k': 'place', 'a': [mine, 1]}]), 0)))
    second.start()
    time.sleep(0.6)
    ok(not late, 'it waits')
    first = call(url, dict(head, batch=50, list=[{'k': 'place', 'a': [mine, 1]}]), 0)
    again = call(url, dict(head, batch=50, list=[{'k': 'place', 'a': [mine, 1]}]), 0)
    second.join(10)
    g.see()
    ok(first[0] == 200 and again[1].get('dup') and late[0][0] == 200 and g.n == n + 2, 'both done, once each (%s, %s, %d steps)' % (first[0], late[0][0], g.n - n))
    st, d = call(url, dict(head, batch=53, after=52, list=[{'k': 'place', 'a': [mine, 1]}]), 0)
    g.see()
    ok(st == 409 and g.n == n + 2, 'what it stands on never came: not done')


def huge(tmp):
    """a game that goes on for hundreds of rounds: armies of millions (a room once had 3,549,165 on one land). Nothing that is told, stored or
    asked may have a smaller limit than the rules have: the game would stand still for ever"""
    g = Room(seats=('human', 'human', 'nova'))
    stop()
    db = sqlite3.connect(tmp + '/bollwerk.db')
    b = bytearray(db.execute('SELECT state FROM referee WHERE room_id = ?', (g.id,)).fetchone()[0])
    n = b[20]
    for t in range(n):
        b[52 + n + 4 * t:52 + n + 4 * t + 4] = (3000000 + t).to_bytes(4, 'little')
    b[40:44] = (2500000).to_bytes(4, 'little')                                  # and as many still to place
    db.execute('UPDATE referee SET state = ? WHERE room_id = ?', (bytes(b), g.id))
    db.commit()
    db.close()
    start(tmp)
    g.join(0), g.join(1)
    g.here()
    g.see()
    st, d = g.act(0, ('place', g.lands()[0].index(0), 1200000))
    g.see()
    ok(st == 200 and max(g.lands()[1]) > 4000000, 'placed by the million: %s' % {k: v for k, v in d.items() if k != 'entries'})
    g.turn(0)
    g.turn(1)
    until(lambda: g.see() and g.cur == 0, 'the computer\'s turn is played as well', 8)
    ok(max(max(e['data'].get('a', [0])) for e in call('/api/rooms/%s/log?kinds=event' % g.id)[1]['entries'] if e['data']['k'] == 'snap') > 3000000, 'and the recording has it')
    db = sqlite3.connect(tmp + '/bollwerk.db', timeout=30)                      # changed by hand: its record cannot lead to the same game
    for table in ('deeds', 'games'):
        db.execute('DELETE FROM %s WHERE room_id = ?' % table, (g.id,))
    db.commit()
    db.close()


def spoils(tmp):
    """the rules since 2026-12-17: one army moves in, more follow one by one, also from two pages at once; who has driven somebody out may trade at
    once, with fewer than five cards, in the middle of the attack, and places what he got"""
    g = Room(seats=('human', 'human', 'nova'))
    g.here()
    with sqlite3.connect(tmp + '/bollwerk.db', timeout=20) as db:
        state = db.execute('SELECT state FROM referee WHERE room_id = ?', (g.id,)).fetchone()[0]
        state, frm, to = led_craft.spoils(state, ref.site.map('welt')['adj'])
        db.execute('UPDATE referee SET state = ? WHERE room_id = ?', (state, g.id))
    db.close()
    st, d = g.act(0, ('trade', *led_craft.read(state)[2][0][1], 0))
    ok(st == 409, 'no set, no trade')
    g.see()
    g.do(0, ('attack', frm, to, 2, 0, 0, -3))
    owner, armies = g.lands()[:2]
    ok(owner[to] == 0 and armies[to] == 1, 'taken, one army has moved in: %d' % armies[to])
    ok(len(g.hand[0]) == 3, 'his cards are mine: %s' % g.hand[0])
    n, stood, tag = g.n, armies[frm], (frm + 1, to + 1)
    g.do(0, ('adjust', 2, *tag, 2))
    # two pages ask for "one more" at the same time, both have seen two there: two more follow
    ok(g.act(0, ('adjust', 3, *tag, 3), n=n + 1, batch=7001)[0] == 200 and g.act(0, ('adjust', 3, *tag, 3), n=n + 1, batch=6001)[0] == 200, 'both are taken')
    g.see()
    ok(g.lands()[1][to] == 4 and g.lands()[1][frm] == stood - 3 and g.n == n + 3, 'one by one, none lost: %d' % g.lands()[1][to])
    st, d = g.act(0, ('adjust', 3, *tag, 3), n=n + 3)
    g.see()
    ok(st == 200 and g.lands()[1][to] == 5, 'a late click brings nobody back: %d' % g.lands()[1][to])
    ok(g.act(0, ('adjust', 2, to + 1, frm + 1, 2))[0] == 409, 'another conquest is meant: no')
    everything = stood + 1 - 1
    g.do(0, ('adjust', everything, *tag, 6))
    ok(g.lands()[1][frm] == 1, 'all but one')
    ok(g.act(0, ('adjust', everything + 1, *tag, everything + 1))[0] == 409, 'and no more')
    # the trade, in two pages at once as well: one counts, the other one is told
    hand, n = list(g.hand[0]), g.n
    first, second = g.act(0, ('trade', *hand), n=n, batch=7101), g.act(0, ('trade', *hand), n=n, batch=6101)
    g.see()
    ok(first[0] == 200 and second[0] == 409 and second[1]['error'] == 'refused' and second[1]['code'] not in (2, 20) and g.n == n + 1 and g.hand[0] == [], 'three cards traded in the middle of the attack, once (%s, %s)' % (first[0], second[0]))
    left = g.lands()[2]
    ok(left > 0 and base64.b64decode(g.step['core'])[25] == 1, 'armies to place (%d), still the attack' % left)
    ok(g.act(0, ('attack', to, frm, 1, 0, 0, -3))[0] == 409, 'first they are placed')
    g.do(0, ('place', to, 1))
    g.do(0, ('place', to, -1))
    ok(g.lands()[2] == 0 and base64.b64decode(g.step['core'])[25] == 1, 'placed, and the attack goes on')
    g.do(0, ('phase', 2))
    ok(g.act(0, ('phase', 2))[0] == 409, 'the same phase is ended once')
    g.do(0, ('turn',))
    with sqlite3.connect(tmp + '/bollwerk.db', timeout=20) as db:               # changed by hand: its record cannot lead to the same game
        for table in ('deeds', 'games'):
            db.execute('DELETE FROM %s WHERE room_id = ?' % table, (g.id,))
    db.close()


def everywhere(tmp):
    """every other door of the server, asked by the wrong one, by the right one and by nobody: no secret behind any"""
    g = Room(seats=('human', 'human', 'nova'))
    for _ in range(4):
        g.wait_for_person()
        g.here()
        g.turn(g.cur)
    at = '/api/rooms/%s/' % g.id
    n = len(HEARD)
    for who, code in (('spectator', None), ('stranger', 'x' * 24), (0, g.codes[0]), (1, g.codes[1])):
        mine = {'code': code} if code else {}
        for path, body in ((at + 'presence', {'state': 'here'}), (at + 'presence', {'state': 'here', 'ready': 1, 'awake': True}), (at + 'rest', {'do': 'ask'}), (at + 'rest', {'do': 'no'}), (at + 'setup', {'map': 'welt'}),
                           (at + 'start', {'seats': []}), (at + 'again', {}), (at + 'call', {'action': 'join'}), (at + 'call', {'action': 'leave'}), (at + 'snapshot', {'seq': 3, 'hash': '0' * 16}), (at + 'snapshot', {'seq': 3, 'hash': '0' * 16, 'blob': '{}'}),
                           (at + 'chat/hide', {'seq': 1}), (at + 'log', {'base': 0, 'batch': 5, 'tell': True, 'entries': [{'kind': 'chat', 'data': {'text': 'x'}}]}), (at + 'log', {'base': 0, 'batch': 6, 'restore': True, 'entries': []}),
                           (at + 'log', {'base': 0, 'batch': 7, 'entries': [{'kind': 'cmd', 'seat': 1, 'data': {'k': 'turn', 'a': []}}]}), (at + 'act', {'batch': 8, 'n': 0, 'base': 0, 'list': [{'k': 'turn', 'a': []}]}), (at + 'act', {'batch': 9, 'n': g.n, 'base': 0, 'list': [{'k': 'attack', 'a': [0, 0, 0, 0, 0, 0]}]}),
                           (at + 'join', {'seat': 1}), (at + 'join', {'join': True, 'name': 'y'}), (at + 'join', {'account': True}), ('/api/rooms/mine', {'rooms': [{'id': g.id, 'seat': 1}], 'account': True})):
            call(path, {**body, **mine}, who)
        for path in ('', 'log', 'log?after=-1&limit=5000', 'log?after=0&kinds=cmd', 'log?after=-1&kinds=system', 'snapshot', 'hands', 'deeds', 'games', 'referee', 'state', 'seed'):
            call((at + path).rstrip('/'), None, who, code)
    for path in ('/api/rooms', '/api/rooms?state=running', '/api/rooms?q=' + g.id, '/api/lobby', '/api/rank', '/api/pulse', '/api/status', '/api/arena/recent', '/api/arena/cup', '/api/arena/unusual', '/api/ice', '/api/admin/check'):
        call(path, None, 'spectator')
    leaks(tmp, g)
    print('    %d doors tried' % (len(HEARD) - n))


def killed(tmp):
    """kill -9 at any moment: what anybody has seen is there, the game goes on by itself"""
    g = Room(seats=('human', 'nova', 'zero-2', 'nova'))
    for k in range(6):
        g.wait_for_person()
        if g.over:
            break
        g.here()
        o = g.lands()[0]
        g.do(0, ('place', o.index(0), 1))
        if k % 2:
            g.do(0, ('place', o.index(0), -1), ('turn',)) if len(g.hand[0]) < 5 else g.turn(0)       # killed while the computers think
        seen = g.n
        stop(signal.SIGKILL)
        start(tmp)
        st, d = call('/api/rooms/%s/log?after=-1' % g.id)
        steps = [e['data']['n'] for e in d['entries'] if e['kind'] == 'cmd']
        ok(steps[:seen] == list(range(1, seen + 1)), 'kill %d: all %d steps he has seen are there' % (k + 1, seen))
        g.join(0)
        g.wait_for_person()
        if g.cur == 0 and not g.over and k % 2 == 0:
            g.do(0, ('place', g.lands()[0].index(0), 1)) if g.lands()[2] else None
            if not g.over and g.lands()[3] == 0:
                g.turn(0)
    print('    six kills, %d steps' % g.n)


def away(tmp):
    """no referee for a while: nothing is lost, nothing is guessed, then it goes on"""
    stop()
    binary = tmp + '/referee'
    start(tmp, binary)
    st, d = call('/api/rooms', {'kind': 'live', 'map': 'welt', 'mode': 'random', 'name': 'x', 'seats': [{'kind': 'human'}, {'kind': 'nova'}, {'kind': 'builtin'}]}, 'creator')
    ok(st == 200 and [e for e in call('/api/rooms/%s/log?after=-1' % d['room']['id'])[1]['entries'] if e['kind'] == 'cmd'] == [], 'a room can be made, its game has not begun')
    shutil.copy(BIN, binary + '.new')
    os.chmod(binary + '.new', 0o755)
    os.rename(binary + '.new', binary)
    until(lambda: any(e['kind'] == 'cmd' for e in call('/api/rooms/%s/log?after=-1' % d['room']['id'])[1]['entries']), 'it begins when he is there', 40)
    stop()
    start(tmp)


def switched(tmp):
    """the switch is turned off: new rooms begin the older way, the games the server leads go on with him"""
    g = Room(seats=('human', 'nova', 'builtin'))
    g.here()
    g.turn(0)
    stop()
    start(tmp, led='off')
    st, d = call('/api/rooms', g.conf, 'creator')
    ok(st == 200 and 'led' not in d['room']['config'] and d['room']['seed'] == '987654321987', 'a new room is begun the older way')
    g.join(0)
    for _ in range(3):
        g.wait_for_person()
        if not g.over:
            g.here()
            g.turn(0)
    ok(g.n > 8, 'a led game goes on: dice, computers and all')
    stop()
    start(tmp)


def resumed(tmp):
    """a game is taken up again after a break: its computer players have their current nets from there on, and the record knows it"""
    static, today = tmp + '/static', {}
    os.makedirs(static + '/bots')                                   # the site, with players whose nets this test changes
    for name in os.listdir(ref.site.static):
        if name != 'bots':
            os.symlink(os.path.join(ref.site.static, name), static + '/' + name)

    def plays(**nets):
        for who, net in nets.items():
            os.makedirs(static + '/bots/' + who, exist_ok=True)
            with open(static + '/bots/%s/bot.new' % who, 'w') as f:
                f.write("export const BOT = {\n  id: '%s', net: '%s', plain: 50,\n};\n" % (who, net))
            os.replace(static + '/bots/%s/bot.new' % who, static + '/bots/%s/bot.js' % who)
            today[who] = net

    def ask(sql, *args):
        db = sqlite3.connect('file:%s/bollwerk.db?mode=ro' % tmp, uri=True)
        try:
            return db.execute(sql, args).fetchall()
        finally:
            db.close()

    def begin(wait, sig=None):
        if sig:
            stop(sig)
        start(tmp, BOLLWERK_STATIC=static, BOLLWERK_RESUME_S=str(wait), BOLLWERK_TEST_HOOKS='1', BOLLWERK_FLUSH_HUMAN_S='0.2')

    def leave(g, *seats):
        for s in seats or g.codes:
            ok(call('/api/rooms/%s/presence' % g.id, {'code': g.codes[s], 'state': 'left'}, s)[0] == 200, 'he leaves')

    room = lambda g: call('/api/rooms/' + g.id)[1]                                          # noqa: E731
    nets = lambda g: [x.get('net') for x in room(g)['config']['seats']]                    # noqa: E731

    def swaps(g):
        time.sleep(0.8)                                             # who comes back is written with the next flush (or his first move)
        return ask('SELECT n, seats, nets FROM swaps WHERE room_id = ? ORDER BY n', g.id)
    # who has moved (whoever fell before his turn is missing)
    whos = lambda g, frm=0: {w for w, in ask("SELECT who FROM deeds WHERE room_id = ? AND n > ? AND kind = 'bot'", g.id, frm)}      # noqa: E731
    same = lambda g: '0 not the same' in subprocess.run([sys.executable, '-B', os.path.join(ROOT, 'tools', 'games.py'), tmp + '/bollwerk.db', 'check', g.id], stdout=subprocess.PIPE).stdout.decode()      # noqa: E731

    def turns(g, k=1):
        for _ in range(k):
            g.wait_for_person()
            if not g.over:
                g.here()
                g.turn(g.cur)
        g.wait_for_person()

    plays(rook='rook-7', nova='nova-4', zero='zero-2')
    begin(1.5, signal.SIGTERM)
    g = Room(seats=('human', 'rook-6', 'nova-4', 'builtin'), map_id='imjin')
    rules = {k: v for k, v in room(g)['config'].items() if k != 'seats'}
    turns(g, 2)
    leave(g)
    g.here()                                                        # the page loaded anew
    ok(nets(g) == [None, 'rook-6', 'nova-4', None] and not swaps(g), 'gone for a moment: the same nets')
    turns(g)
    ok(set() < whos(g) <= {'net:rook-6', 'net:nova-4', 'builtin'}, 'they play with the nets of the deal: %s' % whos(g))
    # half a turn, then a break
    half = g.lands()[2] > 1 and len(g.hand[0]) < 5
    if half:
        g.do(0, ('place', g.lands()[0].index(0), 1))
    leave(g)
    before, board = g.n, g.lands()
    time.sleep(1.7)
    ok(not swaps(g), 'nothing changes while nobody is there')
    d = g.join(0)
    ok([x.get('net') for x in d['room']['config']['seats']] == [None, 'rook-7', 'nova-4', None], 'who comes back is told whom he plays against now')
    g.see()
    ok(g.n == before and g.lands() == board, 'the board stands as it stood')
    ok([(n, json.loads(s)) for n, s, _ in swaps(g)] == [(before, [-1, ref.site.slots().index('rook-7') + 1, ref.site.slots().index('nova-4') + 1, 0])], 'the change is written down')
    if half:
        g.rest_of_turn(0)                                           # no set can be traded any more in this turn
    turns(g)
    ok(set() < whos(g, before) <= {'net:rook-7', 'net:nova-4', 'builtin'}, 'from there on the newer one plays: %s' % whos(g, before))
    # a newer net while somebody is there: not now. Then a break with a restart in it: two nets at once
    plays(rook='rook-8', nova='nova-6')
    turns(g)
    ok(nets(g)[1] == 'rook-7' and len(swaps(g)) == 1, 'nobody changes under the player\'s eyes')
    leave(g)
    begin(1.5, signal.SIGTERM)
    time.sleep(1.7)
    ok(call('/api/rooms/%s/presence' % g.id, {'code': g.codes[0], 'state': 'here'}, 0)[1]['room']['config']['seats'][1]['net'] == 'rook-8', 'after a restart in the break too')
    second = swaps(g)
    ok(len(second) == 2 and sorted(v[0] for v in json.loads(second[1][2]).values()) == ['nova-6', 'rook-8'] and all(len(v[1]) == 64 for v in json.loads(second[1][2]).values()), 'the second change, its nets by name and SHA-256')
    # the third before anybody has moved: it takes the second one's place. And a kill
    leave(g)
    plays(rook='rook-6')
    time.sleep(1.7)
    g.here()
    ok(len(swaps(g)) == 2 and nets(g)[1] == 'rook-6', 'twice at the same place: the later one counts')
    turns(g)
    ok(set() < whos(g, second[1][0]) <= {'net:rook-6', 'net:nova-6', 'builtin'}, 'and plays: %s' % whos(g, second[1][0]))
    begin(1.5, signal.SIGKILL)
    g.join(0)
    turns(g)
    ok(same(g), 'played again with every net in its time')
    ok({k: v for k, v in room(g)['config'].items() if k != 'seats'} == rules and len({m for m, in ask("SELECT json_extract(game, '$.bonus') || json_extract(game, '$.edition') FROM referee WHERE room_id = ? UNION SELECT json_extract(game, '$.bonus') || json_extract(game, '$.edition') FROM games WHERE room_id = ?", g.id, g.id)}) == 1, 'rules, bonuses and edition as they were')
    leaks(tmp, g)
    # two people: one stays, nothing changes; both gone, one comes back, his deputy plays for the other
    plays(rook='rook-8')
    h = Room(seats=('human', 'rook-6', 'human'))
    h.here()
    h.turn(0) if h.cur == 0 else h.turn(2)
    leave(h, 2)
    time.sleep(1.7)
    h.here(0, 2)
    ok(not swaps(h), 'somebody was there all the time')
    leave(h)
    time.sleep(1.7)
    h.here(0)
    at = h.see() and h.n
    ok(nets(h) == [None, 'rook-8', None] and len(swaps(h)) == 1, 'both were away')

    def alone():
        h.here(0)
        h.see()
        if h.cur == 0 and not h.over:
            h.turn(0)
        return h.over or ask("SELECT 1 FROM deeds WHERE room_id = ? AND kind = 'deputy'", h.id) and whos(h, at)
    until(alone, 'the other one\'s turn is played for him', 40)
    ok(whos(h, at) <= {'net:rook-8'} and {w for w, in ask("SELECT who FROM deeds WHERE room_id = ? AND kind = 'deputy'", h.id)} <= {'deputy:nova'} and same(h), 'and the record holds that too')
    # while he thinks (Zero of older days: a council, he takes his time): that turn never happened, the current one plays it
    begin(0, signal.SIGTERM)
    plays(zero='zero-5')
    z = Room(seats=('human', 'zero-2', 'human'))
    z.wait_for_person()
    if z.cur == 2:
        z.turn(2)
    z.here()
    z.turn(0)
    leave(z)
    z.here(0)
    at = swaps(z)[0][0]
    z.wait_for_person()
    ok(all(w == ('net:zero-2' if n <= at else 'net:zero-5') for n, w in ask("SELECT n, who FROM deeds WHERE room_id = ? AND kind = 'bot'", z.id)) and whos(z, 0) and same(z), 'no turn is half the one\'s, half the other\'s')
    # a table: the seat's row says it too. A net of nobody stays
    d = call('/api/rooms', {'lobby': True, 'kind': 'turn', 'map': 'welt', 'mode': 'random', 'bots': [], 'max': 4, 'name': 'x'}, 'creator')[1]
    rid, code = d['room']['id'], d['you']['code']
    st, d = call('/api/rooms/%s/start' % rid, {'code': code, 'seats': [{'kind': 'human', 'from': 0}, {'kind': 'net', 'net': 'rook-6', 'bot': 'rook', 'name': 'Rook'}, {'kind': 'net', 'net': 'rat-1', 'name': 'R'}, {'kind': 'net', 'net': 'juno-4', 'name': 'J'}]}, 'creator')
    ok(st == 200, 'the table begins: %s' % d)
    until(lambda: ask('SELECT 1 FROM games WHERE room_id = ?', rid), 'it is dealt')
    for state in ('here', 'left', 'here'):
        d = call('/api/rooms/%s/presence' % rid, {'code': code, 'state': state}, 'creator')[1]
    ok([(x['version'], c.get('net'), x['name']) for x, c in zip(d['room']['seats'], d['room']['config']['seats'])][1:] == [('rook-8', 'rook-8', 'Rook'), ('rat-1', 'rat-1', 'R'), ('juno-4', 'juno-4', 'J')], 'the seat, the description, the name: %s' % d['room']['seats'])
    # a net that is named but not there yet: he stays who he is
    plays(rook='rook-99')
    call('/api/rooms/%s/presence' % rid, {'code': code, 'state': 'left'}, 'creator')
    ok(call('/api/rooms/%s/presence' % rid, {'code': code, 'state': 'here'}, 'creator')[1]['room']['seats'][1]['version'] == 'rook-8', 'no net that is not there')
    stop()
    start(tmp)


def record(tmp):
    """every game, the broken off ones too, again from its record"""
    stop()
    out = subprocess.run([sys.executable, '-B', os.path.join(ROOT, 'tools', 'games.py'), tmp + '/bollwerk.db', 'check'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT).stdout.decode()
    print('    ' + out.strip().replace('\n', '\n    '))
    ok('0 not the same' in out and ' 0 played' not in out, 'the record leads to the same games')
    lines = subprocess.run([sys.executable, '-B', os.path.join(ROOT, 'tools', 'games.py'), tmp + '/bollwerk.db', 'export'], stdout=subprocess.PIPE).stdout.decode().strip().split('\n')
    swapped = [d for d in map(json.loads, lines) if 'swaps' in d] + [json.loads(x) for x in subprocess.run([sys.executable, '-B', os.path.join(ROOT, 'tools', 'games.py'), tmp + '/bollwerk.db', 'export', '--all'], stdout=subprocess.PIPE).stdout.decode().strip().split('\n') if '"swaps"' in x]
    ok(len(swapped) >= 4 and all(set(s) == {'n', 't', 'seats', 'nets'} for d in swapped for s in d['swaps']), 'the changes of nets are written out')
    d = json.loads(lines[0])
    ok(d['state'] == 'finished' and d['deeds'][0]['kind'] == 'begin' and d['deeds'][0]['core'] and 'name' not in json.dumps(d) and d['rules'] == 'bollwerk-rules-2', 'and can be written out, without a name')
    start(tmp)


def main():
    tmp = tempfile.mkdtemp(prefix='bollwerk-led-')
    start(tmp)
    try:
        for part in (play, forged, absent, gave_up, in_time, two_pages, spoils, huge, everywhere, killed, away, switched, resumed, record):
            t0 = time.time()
            part(tmp)
            print('  %-8s ok (%d checks so far, %.1f s)' % (part.__name__, checks, time.time() - t0))
        log = open(tmp + '/server.log').read()
        ok('Traceback' not in log and 'error in' not in log and 'led room' not in log, 'the server logged an error:\n' + log[-3000:])
        print('led_test: all %d checks passed' % checks)
    except BaseException:
        print(open(tmp + '/server.log').read()[-2500:])
        raise
    finally:
        stop()
        ref.stop()
        shutil.rmtree(tmp, ignore_errors=True)


main()
