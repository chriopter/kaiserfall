#!/usr/bin/env python3
"""referee_test.py -- the server judges: forged commands, events, snapshots and restores are refused and change nothing; the
server's own word decides who has won; nothing hangs when the referee is away.

  python3 tests/referee_test.py        in the web image, with the referee built (core/wasm/referee.sh):
  docker run --rm --network none -v "$PWD":/app:ro bollwerk-web:1 python -B /app/tests/referee_test.py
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

BIN, PORT = os.path.join(ROOT, 'core/target/release/bollwerk-referee'), 18477
ref = referee.Referee(BIN, os.path.join(ROOT, 'web', 'static'), print)
checks, SRV, ips = 0, {}, itertools.count(1)


def ok(cond, what):
    global checks
    checks += 1
    if not cond:
        raise SystemExit('FAILED: ' + what)


def call(path, body=None):
    req = urllib.request.Request('http://127.0.0.1:%d%s' % (PORT, path), data=None if body is None else json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'CF-Connecting-IP': '10.1.%d.%d' % divmod(next(ips) % 65000, 250)})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


def start(tmp, binary):
    env = dict(os.environ, BOLLWERK_DATA=tmp, BOLLWERK_PORT=str(PORT), BOLLWERK_BIND='127.0.0.1', BOLLWERK_PLUGINS=tmp + '/none', BOLLWERK_REFEREE=binary, BOLLWERK_LED='off', BOLLWERK_TEST_HOOKS='1',
               BOLLWERK_SWEEP_S='0.5', BOLLWERK_PRESENT_S='600', BOLLWERK_FLUSH_HUMAN_S='600', PYTHONUNBUFFERED='1')
    SRV['log'] = open(tmp + '/server.log', 'a')
    SRV['p'] = subprocess.Popen([sys.executable, '-B', os.path.join(ROOT, 'server', 'server.py')], env=env, stdout=SRV['log'], stderr=subprocess.STDOUT)
    for _ in range(100):
        try:
            return call('/api/pulse')
        except OSError:
            time.sleep(0.05)
    raise SystemExit('the server did not start')


def stop(sig=signal.SIGTERM):
    SRV['p'].send_signal(sig)
    SRV['p'].wait(15)


def until(fn, what, seconds=40):
    t0 = time.time()
    while not fn():
        ok(time.time() - t0 < seconds, 'in time: ' + what)
        time.sleep(0.2)
    ok(True, what)


class Game:
    """a room, and an honest client of it: the same core computes every command's hash beforehand"""
    def __init__(self, seats=('human', 'human', 'builtin'), map_id='welt', mode='random', seed=7, **more):
        conf = {'kind': 'live', 'map': map_id, 'mode': mode, 'rules': 'bollwerk-rules-2', 'seed': seed, 'name': 'Test', 'growth': 3, 'cards': 1, 'relief': 1, 'edition': 7, 'start': 'normal',
                'seats': [{'kind': 'net', 'net': k} if k in ref.site.slots() else {'kind': k} for k in seats], **more}
        st, d = call('/api/rooms', conf)
        ok(st == 200, 'a room: %s' % d)
        self.conf, self.id, self.codes = conf, d['room']['id'], {c['seat']: c['code'] for c in d['codes']}
        self.game = referee.describe(ref.site, conf, {'map': map_id})
        self.board, self.state, self.hash, self.n, self.batch = None, None, None, 0, 0
        self.see([])
        for seat in self.codes:
            self.end = call('/api/rooms/%s/join' % self.id, {'code': self.codes[seat]})[1]['end']

    def see(self, lines):
        v = ref.play(self.game, self.state, lines)
        if not v.bad:
            self.state, self.hash, self.board = v.state, v.hash, v.now
        return v

    def make(self, k, *a, seat=None, h=None, n=None):
        """a command as a client sends it; a legal one is done here too"""
        seat = self.board['cur'] if seat is None else seat
        v = self.see(['cmd %s %d - %s' % (k, seat, ' '.join(map(str, a)))]) if h is None else None
        c = {'k': k, 'a': list(a), 's': seat, 'h': h or (v.hash if not v.bad else self.hash), 'n': self.n if n is None else n}
        self.n += bool(v and not v.bad)
        return c

    def post(self, cmds, by=None, events=(), **more):
        by = by if by is not None else cmds[0]['s'] if cmds and cmds[0]['s'] in self.codes else 0
        self.batch += 1
        st, d = call('/api/rooms/%s/log' % self.id, {'code': self.codes[by], 'base': self.end, 'batch': self.batch, 'entries': [{'kind': 'cmd', 'seat': c.get('s', 0) if isinstance(c, dict) else 0, 'data': c} for c in cmds]
                     + [{'kind': 'event', 'data': e} for e in events], **more})
        if st == 200:
            self.end = d['end']
        return st, d

    def do(self, k, *a):
        st, d = self.post([self.make(k, *a)])
        ok(st == 200, 'an honest command: %s %s -> %s' % (k, a, d))

    def own(self, seat=None, foe=False):
        return [t for t, o in enumerate(self.board['o']) if (o == (self.board['cur'] if seat is None else seat)) != foe]

    def fight(self):
        """the best attack there is: (from, to) or None"""
        o, a, best = self.board['o'], self.board['a'], None
        for x, y in ((p, q) for e in self.borders() for p, q in (e, e[::-1])):
            if o[x] == self.board['cur'] != o[y] and a[x] >= 4 and (best is None or a[x] - a[y] > best[0]):
                best = (a[x] - a[y], x, y)
        return best[1:] if best and best[0] > 1 else None

    def borders(self):
        return [tuple(map(int, ln.split()[1:])) for ln in ref.site.rules(self.game['map'], self.game['edition']).split('\n') if ln.startswith('A ')]

    def left(self):
        """armies in hand: the state's field (core/src/play.rs save)"""
        return int.from_bytes(self.state[8 + 4 + 8 + 8 + 12:][:4], 'little')

    def turn(self):
        """a whole turn of whoever is to move -> its commands"""
        cur, out = self.board['cur'], []
        if self.conf['seats'][cur]['kind'] != 'human':
            return [self.make('bot', cur)]

        def trade():
            for c in itertools.combinations(range(len(self.board['o']) + 3), 3):
                if not ref.play(self.game, self.state, ['cmd trade %d - %d %d %d' % ((cur,) + c)]).bad:
                    out.append(self.make('trade', *c))
                    return True
        if self.board['c'][cur] >= 5:
            while self.board['c'][cur] >= 5:
                trade()
        near = [t for t in self.own() if any(t in e and self.board['o'][sum(e) - t] != cur for e in self.borders())]
        place = lambda: out.append(self.make('place', max(near, key=lambda t: (self.board['a'][t], t)) if near else self.own()[0], self.left()))      # noqa: E731
        place()
        out.append(self.make('phase'))
        for _ in range(60):
            f = self.fight()
            if not f or 'winner' in self.board:
                break
            out.append(self.make('fight', *f, 2, 0, 0))
            v = ref.play(self.game, self.state, ['cmd move %d - %d' % (cur, self.board['a'][f[0]] + self.board['a'][f[1]] - 1)])
            if not v.bad:
                out.append(self.make('move', self.board['a'][f[0]] + self.board['a'][f[1]] - 1))
            while 'winner' not in self.board and self.board['c'][cur] >= 5:
                trade()
                near = [f[1]]
            if self.left():
                near = [t for t in self.own()]
                place()
        if 'winner' not in self.board:
            out.append(self.make('turn'))
        return out

    def room(self):
        return call('/api/rooms/' + self.id)[1]

    def log(self, after=-1):
        return call('/api/rooms/%s/log?after=%d' % (self.id, after))[1]['entries']


def no(g, what, cmds, code=None, status=409, **more):
    """refused, and nothing of it is in the room"""
    before = g.log()
    st, d = g.post(cmds, **more)
    ok(st == status and (status != 409 or d['error'] == 'refused') and (code is None or d.get('code') == code), 'refused: %s -> %s %s' % (what, st, d))
    ok(g.log() == before, 'nothing of it is in the room: ' + what)
    print('    refused  %-62s %s' % (what, d.get('reason') or d['error']))


def forged(tmp):
    g = Game()
    ok([e['data'].get('k') for e in g.log()[-1:]] and g.post([], by=0, events=[{'t': 'turn', 'p': 0, 'turnNo': 1}])[0] == 200, 'the host begins the game')
    ok([e['data']['k'] for e in g.log() if e['kind'] == 'event'] == ['turn', 'phase', 'snap'] and g.log()[-1]['data']['o'] == g.board['o'], 'the start is told by the core')
    mine, foe = g.own(), g.own(foe=True)
    front = next((x, y) for e in g.borders() for x, y in (e, e[::-1]) if g.board['o'][x] == 0 != g.board['o'][y] and g.board['a'][x] > 1)
    far = next((x, y) for x in mine for y in foe if g.board['a'][x] > 1 and (x, y) not in g.borders() and (y, x) not in g.borders())
    H, left = g.hash, g.left()
    no(g, 'one army too many', [g.make('place', mine[0], left + 1, h=H)], 16)
    no(g, 'a negative number of armies', [g.make('place', mine[0], -1, h=H)], 16)
    no(g, 'onto another\'s land', [g.make('place', foe[0], 1, h=H)], 12)
    no(g, 'onto land that does not exist', [g.make('place', 99, 1, h=H)], 11)
    no(g, 'a number beyond 32 bits', [g.make('place', mine[0], 2 ** 32 + 1, h=H)], 16)
    no(g, 'the attack before the armies stand', [g.make('fight', *front, 0, 0, 0, h=H)], 4)
    no(g, 'the turn\'s end at its start', [g.make('turn', h=H)], 4)
    no(g, 'a trade without cards', [g.make('trade', 1, 2, 3, h=H)], 9)
    no(g, 'a computer turn in a human\'s place', [g.make('bot', 0, h=H)], 3)
    no(g, 'a seat taken in the middle of the game', [g.make('seat', 2, h=H)], 18)
    no(g, 'the other human moves out of turn', [g.make('place', g.own(1)[0], 1, seat=1, h=H)], 18, by=1)
    no(g, 'the other human moves in my name', [g.make('place', mine[0], 1, h=H)], status=403, by=1)
    no(g, 'my entry, his seat in the command', [g.make('place', mine[0], 1, seat=1, h=H)], status=403, by=0)
    no(g, 'no hash', [{'k': 'place', 'a': [mine[0], 1], 's': 0, 'n': 0}], 0)
    no(g, 'not a command', [{'k': 'win', 'a': [], 's': 0, 'n': 0, 'h': H}], 4)
    for junk in ('x', 7, None, [], {'k': ['place']}, {'k': 'place', 'a': [[], {}], 's': 0, 'n': 0, 'h': H}, {'k': 'place', 'a': [True, True], 's': 0, 'n': 0, 'h': H}):
        no(g, 'junk: ' + json.dumps(junk), [junk], by=0)
    keep = (g.state, g.hash, g.board, g.n)
    good = g.make('place', mine[0], 1)
    g.state, g.hash, g.board, g.n = keep
    no(g, 'a legal command with another hash', [dict(good, h='0123456789abcdef')], 0)
    no(g, 'a legal command with another number', [dict(good, n=1)], 4)
    no(g, 'one good command, then a bad one: neither', [good, g.make('place', foe[0], 1, h=H, n=1)], 12)
    ok(g.post([good], extra=1)[0] == 200 and g.log()[-2]['data'] == good and g.log()[-1]['data'] == dict(g.log()[-1]['data'], k='place', p=0, tid=mine[0], n=1), 'the good one alone is taken, the core tells its event')
    g.make('place', mine[0], 1)
    g.batch -= 1
    end = g.end
    ok(g.post([good])[1].get('dup') and g.room()['end'] == end, 'the same batch twice: once in the room')
    st, d = call('/api/rooms/%s/log' % g.id, {'code': g.codes[0], 'base': 0, 'batch': 99, 'entries': [{'kind': 'cmd', 'seat': 0, 'data': g.make('place', mine[0], 1, h=H)}]})
    ok(st == 409 and d['error'] == 'stale base', 'a stale base is told first')
    g.batch = 100
    # events: what a client says has happened does not count
    before = g.room()
    st, d = g.post([], by=0, events=[{'t': 'over', 'winner': 0, 'turnNo': 9}, {'k': 'snap', 'o': [0] * 42, 'a': [9] * 42, 'cur': 0, 'phase': 'over', 'turn': 500, 'alive': [1, 0, 0], 'winner': 0}, {'k': 'turn', 'p': 1, 'turn': 400}])
    after = g.room()
    ok(st == 200 and after['state'] == 'running' and after['winner'] is None and [after[k] for k in ('end', 'turns', 'o', 'turn')] == [before[k] for k in ('end', 'turns', 'o', 'turn')], 'an invented victory: nothing in the room changes')
    c = g.make('place', g.own()[0], g.left())
    st, d = g.post([c, g.make('phase')], events=[{'t': 'over', 'winner': 0, 'turnNo': 1}, {'t': 'eliminated', 'p': 1, 'by': 0}])
    ok(st == 200 and g.room()['state'] == 'running' and [e['data']['k'] for e in g.log()[-4:]] == ['place', 'place', 'phase', 'phase'], 'invented events beside honest commands are left out')
    no(g, 'an attack across the map', [g.make('fight', *far, 0, 0, 0, h=g.hash)], 14)
    no(g, 'an attack on my own land', [g.make('fight', *next((x, y) for e in g.borders() for x, y in (e, e[::-1]) if g.board['o'][x] == g.board['o'][y] == 0 and g.board['a'][x] > 1), 0, 0, 0, h=g.hash)], 13)
    no(g, 'armies into a conquest there was not', [g.make('move', 3, h=g.hash)], 17)
    # a break: nobody moves
    ok(call('/api/rooms/%s/rest' % g.id, {'code': g.codes[0], 'do': 'ask'})[0] == 200 and call('/api/rooms/%s/rest' % g.id, {'code': g.codes[1], 'do': 'yes'})[1]['rest']['on'], 'the game rests')
    keep = (g.state, g.hash, g.board, g.n)
    c = g.make('phase')
    no(g, 'a legal command in the break', [c], 19)
    ok(call('/api/rooms/%s/rest' % g.id, {'code': g.codes[1], 'do': 'go'})[0] == 200, 'it goes on')
    g.end = g.room()['end']
    ok(g.post([c])[0] == 200, 'and then the same command is taken')
    # snapshots: who joins begins with them
    snap = lambda h, state, conf: call('/api/rooms/%s/snapshot' % g.id, {'code': g.codes[0], 'seq': g.room()['end'], 'hash': h, 'blob': json.dumps({'v': 1, 'n': g.n, 'core': base64.b64encode(state).decode(), 'config': conf})})      # noqa: E731
    rich = bytearray(g.state)
    rich[60] ^= 7
    ok(snap('0123456789abcdef', bytes(rich), g.conf)[1] == {'seq': g.end, 'match': False, 'stored': False}, 'a forged snapshot is not stored')
    ok(snap(g.hash, g.state, dict(g.conf, growth=90))[1]['stored'] is False and snap(g.hash, g.state, dict(g.conf, map='mittelmeer'))[1]['stored'] is False and snap(g.hash, g.state, 'x')[1]['stored'] is False, 'nor one that describes another game')
    ok(snap(g.hash, bytes(rich), g.conf)[1]['stored'] is True and base64.b64decode(json.loads(call('/api/rooms/%s/snapshot' % g.id)[1]['snapshot']['blob'])['core']) == g.state, 'what is stored is the referee\'s own state')
    g.do('turn')
    # the computer's turn: the host's to send, the core's to play
    g.see([])
    for c in g.turn(), :
        ok(g.post(c)[0] == 200, 'the other human\'s turn')
    H = g.hash
    ok(g.conf['seats'][g.board['cur']]['kind'] == 'builtin', 'the computer is to move')
    no(g, 'orders of mine for the computer player', [g.make('place', g.own()[0], 1, h=H)], 2, by=0)
    no(g, 'the computer\'s turn by who is not the host', [g.make('bot', 2, h=H)], status=403, by=1)
    no(g, 'a computer turn that came out otherwise', [g.make('bot', 2, h='0123456789abcdef')], 0, by=0)
    g.do('bot', 2)


def hand(state, seat):
    """a seat's cards in the core's saved state (core/src/play.rs save, after the eight seats)"""
    n, at = state[20], 8 + 4 + 8 + 8 + 16 + 8
    at += n + 4 * n + n + 4 * n
    for _ in range(seat):
        at += 4 + state[at + 3]
    return list(state[at + 4:at + 4 + state[at + 3]])


def spoils(tmp):
    """a game of the old rules beside one of the new: how many must move in, and a trade in the middle of an attack"""
    for new in (0, 1):
        taken, traded, seed = 0, 0, 0
        while seed < 3:
            seed += 1
            g = Game(('human',) * 6, seed=seed, spoils=new)
            for _ in range(60):
                if 'winner' in g.board or (taken and traded):
                    break
                cur = g.board['cur']
                trade = lambda: next((c for c in itertools.combinations(hand(g.state, cur), 3) if not ref.play(g.game, g.state, ['cmd trade %d - %d %d %d' % ((cur,) + c)]).bad), None)      # noqa: E731
                while g.board['c'][cur] >= 5:
                    g.do('trade', *trade())
                g.do('place', max(g.own(), key=lambda t: (any(t in e and g.board['o'][sum(e) - t] != cur for e in g.borders()), g.board['a'][t])), g.left())
                g.do('phase')
                for _ in range(40):
                    f = g.fight()
                    if not f or 'winner' in g.board:
                        break
                    alive = len(set(g.board['o']))
                    g.do('fight', *f, 2, 0, 0)
                    if g.board['o'][f[1]] != cur:
                        continue
                    rest = g.board['a'][f[0]] + g.board['a'][f[1]] - 1
                    one = ref.play(g.game, g.state, ['cmd move %d - 1' % cur])
                    if rest > 3 and g.board['a'][f[1]] == (1 if new else 3):
                        ok(bool(one.bad) != bool(new), 'one army is enough: only by the new rule')
                        if not new and not taken:
                            no(g, 'one army into a conquest of the old rule', [g.make('move', 1, h=g.hash)], 16)
                        taken += 1
                    if not ref.play(g.game, g.state, ['cmd move %d - %d' % (cur, rest)]).bad:
                        g.do('move', rest)
                    if 'winner' not in g.board and len(set(g.board['o'])) < alive and g.board['c'][cur] < 5 and g.board['c'][cur] >= 3:
                        c = trade()
                        ok(new or not c, 'no trade that is not forced by the old rule')
                        if c:
                            ok(not ref.play(g.game, g.state, ['cmd phase %d - ' % cur]).bad, 'he need not')
                            g.do('trade', *c)
                            traded += 1
                    while 'winner' not in g.board and g.board['c'][cur] >= 5:
                        g.do('trade', *trade())
                    if 'winner' not in g.board and g.left():
                        g.do('place', f[1], g.left())
                if 'winner' not in g.board:
                    g.do('turn')
        ok(taken > 0, 'both rules were played: %s' % [new, taken, traded])        # the trades at once: core/src/play.rs and tests/game_check.mjs make sure of some
        print('    %s rule: %d conquests, %d sets of the beaten traded at once, %d games' % ('new' if new else 'old', taken, traded, seed))


def whole_games(tmp):
    """to the end, and the winner is the core's"""
    for map_id, mode, seats in (('welt', 'random', ('human', 'zero-2', 'human')), ('mittelmeer', 'scenario', None), ('weltkrieg', 'scenario', None), ('mesopotamien', 'random', ('human', 'builtin', 'nova', 'human'))):
        if seats is None:
            seats = ['human', 'human'] + ['neutral' if s.get('neutral') else 'builtin' for s in ref.site.map(map_id)['sides'][2:]]
        g, turns, t0 = Game(seats, map_id, mode, seed=11), 0, time.time()
        while 'winner' not in g.board:
            cmds = g.turn()
            last = 'winner' in g.board
            st, d = g.post(cmds, events=[{'t': 'over', 'winner': (g.board['winner'] + 1) % 3, 'turnNo': 1}] if last else ())
            ok(st == 200, 'turn %d on %s: %s %s' % (turns, map_id, d, cmds))
            turns += 1
            ok(turns < 4000, 'it ends')
            if not last:
                r = g.room() if turns % 25 == 0 else None
                ok(r is None or (r['o'] == g.board['o'] and r['turn']['seat'] == g.board['cur'] and r['turns'] == g.board['turn']), 'the room\'s facts are the core\'s')
        r = g.room()
        ok(r['state'] == 'finished' and r['winner'] == g.board['winner'] and r['o'] == g.board['o'], 'the winner is the core\'s, whatever the last sender says')
        ok(call('/api/rooms/%s/log' % g.id, {'code': g.codes[0], 'restore': True, 'base': g.end, 'entries': [{'seq': g.end, 'seat': 0, 'kind': 'event', 'data': {'k': 'over', 'winner': 1}}]})[0] == 409 and g.room()['winner'] == r['winner'], 'and stays')
        print('    whole game on %-13s %4d turns, %5d commands, winner seat %d, %.1f s' % (map_id, turns, g.n, r['winner'], time.time() - t0))


def thinking(tmp):
    """a computer player that thinks ahead takes a second; nobody else waits for it"""
    z, g, took, seen = Game(('zero-2', 'human', 'zero-2', 'zero-2')), Game(), [], []
    ok(z.conf['seats'][z.board['cur']]['kind'] == 'net', 'Zero begins')
    cmds = z.turn()
    t = threading.Thread(target=lambda: took.append((z.post(cmds, by=1)[0], time.time())))
    t0 = time.time()
    t.start()
    while t.is_alive():
        t1 = time.time()
        if g.left():
            g.do('place', g.own()[0], 1)
        call('/api/rooms/' + z.id)
        call('/api/pulse')
        seen.append((time.time() - t1) * 1000)
    t.join()
    ok(took[0][0] == 200, 'Zero\'s turn is taken')
    seen.sort()
    ok(len(seen) > 3 and seen[len(seen) // 2] < 100, 'others are served meanwhile: %s' % seen)
    print('    Zero\'s turn %d ms; meanwhile %d rounds of a command, a room and a pulse: median %.1f, longest %.1f ms' % ((took[0][1] - t0) * 1000, len(seen), seen[len(seen) // 2], seen[-1]))


def restored(tmp):
    """a kill loses the last seconds; what the clients hand back is judged like everything else"""
    g = Game()
    for _ in range(4):
        ok(g.post(g.turn())[0] == 200, 'a turn')
    db = lambda: [e for e in g.log()]                                        # noqa: E731
    before, room0 = db(), g.room()
    call('/api/test/crash', {})
    safe = g.room()['end']
    ok(safe < len(before), 'the kill lost %d entries' % (len(before) - safe))
    back = lambda entries: call('/api/rooms/%s/log' % g.id, {'code': g.codes[1], 'restore': True, 'base': safe, 'entries': entries})      # noqa: E731
    lost = before[safe:]
    i = next(i for i, e in enumerate(lost) if e['kind'] == 'cmd')
    bad = json.loads(json.dumps(lost))
    bad[i]['data']['a'][1] += 50
    ok(back(bad)[1]['error'] == 'refused' and g.room()['end'] == safe, 'a forged command in what is handed back: refused')
    lies = json.loads(json.dumps(lost))
    for e in lies:
        if e['kind'] == 'event':
            e['data'] = {'k': 'over', 'winner': 1, 'at': e['data']['at']}
    cut = i + 1                                             # a piece that ends between a command and its events
    ok(back(lies[:cut])[0] == 200 and back(lies)[0] == 200, 'handed back in two pieces, with lies for events')
    now = db()
    ok([(e['seq'], e['seat'], e['kind']) for e in now] == [(e['seq'], e['seat'], e['kind']) for e in before], 'the log is whole again')
    ok([{**e['data'], 'at': 0} for e in now if e['kind'] != 'system'] == [{**e['data'], 'at': 0} for e in before if e['kind'] != 'system'], 'with the commands and the core\'s own events')
    r = g.room()
    ok(all(r[k] == room0[k] for k in ('end', 'state', 'winner', 'turns', 'o')), 'and the room stands where it stood')
    ok(g.post(g.turn())[0] == 200, 'play goes on')
    stop(signal.SIGTERM)
    start(tmp, BIN)
    ok(g.post(g.turn())[0] == 200, 'and after a clean restart, without a word to the clients')


def away(tmp):
    """no referee: no game waits for him, nobody wins meanwhile, and he looks at everything afterwards"""
    stop()
    binary = tmp + '/referee'
    start(tmp, binary)                                     # there is none
    g, cheat = Game(seed=5), Game(seed=6)
    t0 = time.time()
    for _ in range(5):
        c = g.turn()
        ok(g.post(c, events=[{'t': 'over', 'winner': 0, 'turnNo': 1}])[0] == 200, 'the game goes on without him')
    ok(time.time() - t0 < 5 and g.room()['state'] == 'running' and g.room()['winner'] is None, 'at once, and an end told by a player is not believed')
    ok(cheat.post([cheat.make('place', cheat.own()[0], 1), cheat.make('place', cheat.own()[0], 500, h=cheat.hash, n=1)])[0] == 200, 'a cheat gets through meanwhile')
    ok('DOWN' in open(tmp + '/server.log').read(), 'the log says that he is away')
    shutil.copy(BIN, binary + '.new')
    os.chmod(binary + '.new', 0o755)
    os.rename(binary + '.new', binary)
    log = lambda: open(tmp + '/server.log').read()         # noqa: E731
    until(lambda: 'referee: back' in log() and 'room %s goes on unchecked' % cheat.id in log(), 'he is back by himself, and the cheat is found')
    ok('room %s' % g.id not in log(), 'the honest room is not')
    no(g, 'and judged again: too many armies', [g.make('place', g.own()[0], 99, h=g.hash)], 16 if g.conf['seats'][g.board['cur']]['kind'] == 'human' else 2, by=0)
    ok(cheat.post([], by=0, events=[{'t': 'over', 'winner': 0, 'turnNo': 1}])[0] == 200 and cheat.room()['state'] == 'finished' and cheat.room()['winner'] is None, 'the unchecked room can end, but nobody has won it')
    # he dies in the middle of his work: started again, nobody notices
    pid = lambda: subprocess.run(['sh', '-c', 'for p in /proc/[0-9]*; do [ "$(readlink $p/exe)" = "%s" ] && basename $p; done' % binary], stdout=subprocess.PIPE).stdout.split()      # noqa: E731
    for _ in range(3):
        first = pid()
        ok(len(first) == 1, 'one child: %s' % first)
        os.kill(int(first[0]), signal.SIGKILL)
        ok(g.post(g.turn())[0] == 200, 'killed, and the next command is judged')
        ok(pid() and pid() != first and log().count('DOWN') == 1, 'by a new one')
    # he hangs
    os.kill(int(pid()[0]), signal.SIGSTOP)
    t0 = time.time()
    c = g.turn()
    ok(g.post(c)[0] == 200 and 15 < time.time() - t0 < 40, 'he does not answer: the command is taken after %.0f s' % (time.time() - t0))
    ok(g.post(g.turn())[0] == 200, 'and the next one')
    until(lambda: log().count('referee: back') >= 2, 'he is started again')
    until(lambda: sqlite3.connect('file:%s/bollwerk.db?mode=ro' % tmp, uri=True) and g.post([], by=0)[0] == 200, 'the room lives')
    st, d = g.post(g.turn())
    ok(st == 200 and 'room %s goes on' % g.id not in log(), 'and is judged to its last command: %s %s' % (st, d))


def main():
    tmp = tempfile.mkdtemp(prefix='bollwerk-referee-')
    start(tmp, BIN)
    try:
        for part in (forged, spoils, thinking, whole_games, restored, away):
            t0 = time.time()
            part(tmp)
            print('  %-12s ok (%d checks so far, %.1f s)' % (part.__name__, checks, time.time() - t0))
        log = open(tmp + '/server.log').read()
        ok('Traceback' not in log and 'error in' not in log, 'the server logged an error:\n' + log[-3000:])
        print('referee_test: all %d checks passed' % checks)
    except BaseException:
        print(open(tmp + '/server.log').read()[-2500:])
        raise
    finally:
        stop()
        ref.stop()
        shutil.rmtree(tmp, ignore_errors=True)


main()
