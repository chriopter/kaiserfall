#!/usr/bin/env python3
"""friends_test.py -- the friends plug-in from outside: requests, friends, who is online, invitations, and who may not

   starts server/server.py (this repository's) on a spare loopback port with a temporary database (never the live one); the
   accounts and their sessions are written straight into it, so no passkey is needed. Run it in the site's image, capped:
     docker run --rm --network none --cpus=1 --cpu-shares=128 --memory=500m --cgroup-parent=socom-heavy.slice \
       -e PYTHONDONTWRITEBYTECODE=1 -v "$PWD":/repo:ro --tmpfs /tmp:size=64m bollwerk-web:1 python /repo/tests/friends_test.py
"""
import hashlib
import http.client
import importlib.util
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PORT = int(os.environ.get('TEST_PORT', '18143'))
ORIGIN = 'http://localhost:%d' % PORT
checks = 0


def ok(cond, what):
    global checks
    checks += 1
    if not cond:
        raise AssertionError('FAILED: ' + what)


def load(name):
    spec = importlib.util.spec_from_file_location('t_' + name, os.path.join(ROOT, 'server', 'plugins', name + '.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


class Player:
    """a browser; with a name: logged in. Every request comes from a new address unless `ip` is set"""
    n = 0

    def __init__(self, db=None, name=None):
        self.jar, self.ip, self.name = {}, None, name
        if name:
            Player.n += 1
            self.id, token, now = 'konto%07d' % Player.n, 'sitzung-fuer-den-test-%d' % Player.n, int(time.time())
            self.aid = db.write('INSERT INTO accounts (public_id, user_handle, name, name_key, created) VALUES (?,?,?,?,?)', (self.id, os.urandom(32), name, ACC.name_key(name), now))
            db.write('INSERT INTO account_sessions (token_hash, account_id, created, auth_at, last_seen, expires) VALUES (?,?,?,?,?,?)',
                     (hashlib.sha256(token.encode()).hexdigest(), self.aid, now, now, now, now + 86400))
            self.jar['bollwerk_session'] = token

    def call(self, method, path, body=None, headers=None):
        c = http.client.HTTPConnection('127.0.0.1', PORT, timeout=15)
        Player.n += 1
        h = {'Host': 'localhost:%d' % PORT, 'CF-Connecting-IP': self.ip or '198.51.%d.%d' % (Player.n // 250, Player.n % 250 + 1), 'Cookie': '; '.join('%s=%s' % kv for kv in self.jar.items())}
        if method == 'POST':
            h.update({'Content-Type': 'application/json', 'Origin': ORIGIN, 'X-Bollwerk': '1'})
        h.update(headers or {})
        c.request(method, path, json.dumps(body or {}).encode() if method == 'POST' else None, {k: v for k, v in h.items() if v is not None})
        r = c.getresponse()
        data = r.read()
        for sc in r.headers.get_all('Set-Cookie') or []:
            k, _, v = sc.split(';')[0].partition('=')
            self.jar[k] = v
        c.close()
        return r.status, json.loads(data)

    def state(self, at=''):
        return self.call('GET', '/api/friends/state' + ('?at=' + at if at else ''))[1]

    def do(self, what, **body):
        return self.call('POST', '/api/friends/' + what, body)

    def table(self, **more):
        st, d = self.call('POST', '/api/rooms', dict({'lobby': True, 'map': 'welt', 'name': self.name or 'Gast'}, **more))
        assert st == 200, d
        return d['room']['id']

    def join(self, room):
        return self.call('POST', '/api/rooms/%s/join' % room, {'join': True, 'account': True, 'name': self.name or 'Gast'})

    def friend(self, other):
        return next((f for f in self.state()['friends'] if f['id'] == other.id), None)


class Db:
    """the test's own look at (and change of) the database beside the running server"""
    def __init__(self, path):
        self.db = sqlite3.connect(path, timeout=10)
        self.db.execute('PRAGMA foreign_keys=ON')

    def one(self, sql, args=()):
        return self.db.execute(sql, args).fetchone()[0]

    def write(self, sql, args=()):
        for _ in range(200):
            try:
                cur = self.db.execute(sql, args)
                self.db.commit()
                return cur.lastrowid
            except sqlite3.OperationalError:
                self.db.rollback()
                time.sleep(0.05)
        raise SystemExit('the database stays locked')


ids = lambda people: [p['id'] for p in people]      # noqa: E731


def run(db):
    ada, bea, cem, eve = (Player(db, n) for n in ('Ada Groß', 'Bea', 'Cem', 'Eve'))
    guest = Player()

    # --- who may ask at all
    ok(guest.state() == {'user': None} and guest.do('ask', name='Bea')[0] == 401, 'a guest has no list')
    ok(ada.call('POST', '/api/friends/ask', {'name': 'Bea'}, {'X-Bollwerk': None})[0] == 403, 'CSRF: our header is needed')
    ok(ada.call('POST', '/api/friends/ask', {'name': 'Bea'}, {'Origin': 'https://evil.example'})[0] == 403, 'CSRF: a foreign origin is refused')
    ok(ada.call('POST', '/api/friends/ask', {'name': 'Bea'}, {'Origin': None})[0] == 401, 'CSRF: no origin counts as no session')
    ok(db.one('SELECT COUNT(*) FROM friends') == 0, 'nothing of that was written')

    # --- a request and its answers
    ok([FR.name_key(n) == ACC.name_key(n) for n in ('Ada Groß', ' a.D_a', 'ＢＥＡ', "O'Neill-x")] == [True] * 4, 'names are folded as the accounts fold them')
    ok(ada.do('ask', name='Niemand da')[0] == 404 and ada.do('ask', id='x' * 12)[0] == 404 and ada.do('ask')[0] == 404 and ada.do('ask', id=bea.aid)[0] == 404, 'unknown names and internal ids lead nowhere')
    ok(ada.do('ask', name=5)[0] == 404 and ada.do('ask', name='x' * 500)[0] == 400 and ada.do('ask', name='ada gross')[0] == 400, 'bad names, oneself')
    st, d = ada.do('ask', name=' bEa ')
    ok(st == 200 and d['asked'] == [{'id': bea.id, 'name': 'Bea'}] and d['friends'] == [], 'the request stands at the sender, the name is found however it is written')
    ok(ada.do('ask', id=bea.id)[0] == 200 and db.one('SELECT COUNT(*) FROM friends') == 1, 'asking twice is one request')
    ok(bea.state()['requests'] == [{'id': ada.id, 'name': 'Ada Groß'}] and cem.state()['requests'] == [], 'only the other one sees it')
    ok(cem.do('answer', id=ada.id, accept=True)[0] == 404 and ada.do('answer', id=bea.id, accept=True)[0] == 404, 'neither a third nor the sender can accept it')
    ok(cem.do('remove', id=ada.id)[0] == 404 and bea.do('remove', id=ada.id)[0] == 404, 'nor take it back')
    ok(bea.do('answer', id=ada.id)[0] == 200 and bea.state()['requests'] == [] and ids(ada.state()['asked']) == [bea.id], 'declined: gone there, the sender is not told')
    ok(ada.do('ask', id=bea.id)[0] == 200 and bea.state()['requests'] == [], 'asking again reaches nobody')
    ok(ada.do('remove', id=bea.id)[1]['asked'] == [] and ada.do('ask', id=bea.id)[0] == 200 and bea.state()['requests'] == [], 'nor does taking it back first')
    db.write('UPDATE friends SET since = since - ?', (FR.DECLINED_S + 5,))
    ok(ada.do('ask', id=bea.id)[0] == 200 and ids(bea.state()['requests']) == [ada.id], 'a month later it does')
    st, d = bea.do('answer', id=ada.id, accept=True)
    ok(st == 200 and ids(d['friends']) == [ada.id] and ids(ada.state()['friends']) == [bea.id] and ada.state()['asked'] == [], 'accepted: friends on both sides')
    ok(ada.do('ask', id=bea.id)[0] == 409, 'friends need no request')
    cem.do('ask', id=ada.id)
    ok(ids(ada.do('ask', id=cem.id)[1]['friends']) == [bea.id, cem.id], 'asking somebody who asked: friends at once')

    # --- online
    ok(ada.friend(bea)['state'] == 'online' and ada.state()['online'] == 2, 'a page open: online')
    wrote = db.one('PRAGMA data_version')
    for _ in range(5):
        bea.state()
    time.sleep(.5)
    ok(db.one('PRAGMA data_version') == wrote, 'the heartbeat writes nothing')
    off = Player(db, 'Fern')
    db.write("INSERT INTO friends VALUES (?,?,?,'friends',0,1)", (ada.aid, off.aid, ada.aid))
    ok(ada.friend(off)['state'] is None and ada.state()['friends'][-1]['id'] == off.id, 'never here: offline, at the end of the list')
    ok(eve.state()['friends'] == [] and 'online' in eve.state(), 'a stranger sees nobody')

    # --- invitations
    ok(ada.do('invite', id=bea.id, room='goldene-gans-913')[0] == 409 and ada.do('invite', id=bea.id)[0] == 409, 'no table, no invitation')
    room = ada.table()
    ada.join(room)                                         # the page opens it: present
    ok(ada.state()['table'] == {'room': room, 'seats': 1, 'max': 6} and bea.state()['table'] is None, 'the own open table is known')
    ok(eve.do('invite', id=bea.id, room=room)[0] == 403 and ada.do('invite', id=eve.id, room=room)[0] == 403, 'only friends invite each other')
    ok(bea.do('invite', id=ada.id, room=room)[0] == 409, 'nobody invites to a table without sitting there')
    ok(bea.state(room)['table'] is None and bea.state('../../x')['table'] is None, 'at=<a table of others> tells nothing')
    st, d = ada.do('invite', id=bea.id, room=room)
    ok(st == 200 and ada.friend(bea)['invited'] == 'open' and ada.friend(cem)['invited'] is None, 'invited, the sender sees it')
    want = [{'room': room, 'seats': 1, 'max': 6, 'map': 'welt', 'from': {'id': ada.id, 'name': 'Ada Groß'}}]
    ok(bea.state()['invites'] == want and cem.state()['invites'] == [] and eve.state()['invites'] == [], 'the letter is there, for the friend only')
    ok(cem.do('decline', room=room)[0] == 200 and bea.state()['invites'] == want, 'somebody else cannot decline it')
    ok(bea.do('decline', room=room)[1]['invites'] == [] and ada.friend(bea)['invited'] == 'declined' and ada.do('invite', id=bea.id, room=room)[0] == 409, 'declined: gone, and not sent again')
    ada.do('invite', id=cem.id, room=room)
    db.write('UPDATE friend_invites SET expires = ?', (int(time.time()) - 1,))
    ok(cem.state()['invites'] == [] and ada.friend(cem)['invited'] is None, 'expired: gone')
    ok(ada.do('invite', id=bea.id, room=room)[0] == 200 and db.one('SELECT COUNT(*) FROM friend_invites') == 1 and bea.state()['invites'] == want, 'after that it can be sent anew; the old rows went')
    st, d = bea.join(room)
    ok(st == 200 and d['role'] == 'player' and bea.state()['invites'] == [] and bea.state()['table']['room'] == room, 'joined: at the table, the letter is gone')
    bea.call('POST', '/api/rooms/%s/setup' % room, {'leave': True})
    ok(bea.state()['invites'] == [] and ada.friend(bea)['invited'] is None and bea.state()['table'] is None, 'left again: the used letter does not come back')
    bea.join(room)
    time.sleep(FR.PRESENT_S + .2)
    ok(ada.friend(bea)['here'] is True and ada.friend(bea)['state'] == 'table' and ada.do('invite', id=bea.id, room=room)[0] == 409, 'the friend sits here')
    ok(cem.friend(ada)['state'] == 'table' and cem.friend(ada)['at'] == {'room': room, 'map': 'welt', 'seats': 2, 'max': 6, 'go': 'join'}, 'a friend sees at which table Ada sits, and that there is room')
    ok(bea.friend(ada)['at']['go'] == 'back' and ada.friend(cem)['at'] is None and room not in json.dumps(eve.state()), 'who sits there too goes back to it; who is at no table has no place; a stranger learns nothing')
    ada.do('invite', id=cem.id, room=room)
    ok(ids([cem.state()['invites'][0]['from']]) == [ada.id], 'the next one is invited')
    ada.do('remove', id=cem.id)
    ok(cem.state()['invites'] == [] and cem.state()['friends'] == [] and cem.friend(ada) is None and db.one('SELECT COUNT(*) FROM friend_invites WHERE to_id = ?', (cem.aid,)) == 0, 'no friend any more: for both, the letter too')
    ok(ada.do('invite', id=cem.id, room=room)[0] == 403, 'and no new one')
    ada.do('ask', id=cem.id), cem.do('answer', id=ada.id, accept=True), ada.do('invite', id=cem.id, room=room)
    ok(len(cem.state()['invites']) == 1, 'friends again, invited again')
    st, d = ada.call('POST', '/api/rooms/%s/start' % room, {'seats': [{'kind': 'human', 'from': 0}, {'kind': 'human', 'from': 1}]})
    ok(st == 200 and cem.state()['invites'] == [] and ada.state()['table'] is None, 'the game began: the letter is gone')
    ok(ada.do('invite', id=cem.id, room=room)[0] == 409, 'nobody is invited into a running game')
    ok(cem.join(room)[1]['role'] == 'spectator', 'a late click only watches')
    time.sleep(FR.PRESENT_S + .2)
    ok(cem.friend(ada)['state'] == 'playing' and cem.friend(ada)['at']['go'] == 'watch', 'a running game is one to watch')
    bots = ada.table(max=4, bots=['pip', 'juno', 'rook'], chairs={})
    ada.join(bots)
    time.sleep(FR.PRESENT_S + .2)
    ok(cem.friend(ada)['state'] == 'table' and cem.friend(ada)['at']['go'] == 'full' and ada.state(bots)['table'] == {'room': bots, 'seats': 1, 'max': 1}, 'computer players on every other chair: full')
    ok(ada.do('invite', id=cem.id, room=bots)[0] == 409, 'and nobody is invited to it')
    ada.call('POST', '/api/rooms/%s/setup' % bots, {'bots': ['pip', 'juno'], 'chairs': {}, 'max': 4, 'map': 'welt', 'kind': 'live', 'mode': 'random'})
    time.sleep(FR.PRESENT_S + .2)
    ok(cem.friend(ada)['at']['go'] == 'join' and ada.do('invite', id=cem.id, room=bots)[0] == 200 and cem.join(bots)[1]['role'] == 'player', 'a chair set free: joined')
    small = ada.table(max=2)
    ada.do('invite', id=cem.id, room=small)
    guest.join(small)
    ok(cem.state()['invites'][0]['seats'] == 2 and cem.join(small)[0] == 409 and ada.state()['table'] is None and ada.state(small)['table']['seats'] == 2, 'a full table says so')
    other = cem.table()
    cem.do('invite', id=ada.id, room=other)
    ok(len(ada.state()['invites']) == 1, 'an invitation by a friend ...')
    db.write('DELETE FROM rooms WHERE id = ?', (other,))
    ok(ada.state()['invites'] == [] and db.one('SELECT COUNT(*) FROM friend_invites WHERE room_id = ?', (other,)) == 0, '... goes with its room')

    # --- playing (the seats' own heartbeat counts too)
    time.sleep(FR.PRESENT_S + .2)
    ok(bea.friend(ada)['state'] == 'table', 'present on a seat')

    # --- last played with
    ok(ids(bea.state()['recent']) == [] and ids(guest.state().get('recent', [])) == [], 'friends are not offered again')
    crowd = [Player(db, 'Mitspieler %d' % i) for i in range(7)]
    for c in crowd:
        r = eve.table()
        db.write('UPDATE rooms SET created = created + ? WHERE id = ?', (crowd.index(c), r))
        db.write("INSERT INTO seats (room_id, seat, kind, name, color) VALUES (?,1,'human',?,'#3d8bf0')", (r, c.name))
        db.write('INSERT INTO account_seats VALUES (?,1,?,1)', (r, c.aid))
    ok(ids(eve.state()['recent']) == [c.id for c in crowd[:3:-1]], 'the last three, the newest first')
    eve.do('ask', id=crowd[6].id)
    ok(crowd[6].id not in ids(eve.state()['recent']) and crowd[3].id in ids(eve.state()['recent']), 'who was asked makes room for the next')
    solo = Player(db, 'Alleingast')
    r = solo.table()
    db.write("INSERT INTO seats (room_id, seat, kind, name, color) VALUES (?,1,'human','ZigvonZag','#3d8bf0')", (r,))
    ok(solo.state()['guests'] == ['ZigvonZag'] and solo.state()['recent'] == [], 'who played along without an account is told by name')

    # --- nothing internal leaves
    text = json.dumps([ada.state(), bea.state(), eve.state()])
    ok(not any(w in text for w in ('account_id', 'from_id', 'user_handle', 'token', 'asked_by', '"hidden"')) and '"id": %d' % ada.aid not in text, 'no internal field or number in an answer')

    # --- deleting an account takes everything along
    cem.do('ask', name='Eve')
    db.write('DELETE FROM accounts WHERE id = ?', (cem.aid,))
    ok(cem.state() == {'user': None} and ada.friend(cem) is None and eve.state()['requests'] == [] and
       db.one('SELECT (SELECT COUNT(*) FROM friends WHERE low = ? OR high = ?) + (SELECT COUNT(*) FROM friend_invites WHERE from_id = ? OR to_id = ?)', (cem.aid,) * 4) == 0, 'a deleted account leaves no friend, request or letter')

    # --- limits
    fan = Player(db, 'Vielfrager')
    codes = [fan.do('ask', name='Wer %d' % i)[0] for i in range(23)]
    ok(codes[:20] == [404] * 20 and codes[-1] == 429 and eve.do('ask', name='Wer')[0] == 404, 'looking for names is limited per account, not per address')
    fan.ip = '203.0.113.9'
    codes = [fan.do('decline', room='x')[0] for _ in range(50)]
    ok(codes[0] == 200 and codes[-1] == 429, 'every change is limited per address')
    star = Player(db, 'Star')
    for i in range(FR.MAX_REQUESTS):
        p = db.write('INSERT INTO accounts (public_id, user_handle, name, name_key, created) VALUES (?,?,?,?,1)', ('fan%09d' % i, os.urandom(32), 'Fan %d' % i, 'fan%d' % i))
        db.write("INSERT INTO friends VALUES (?,?,?,'asked',0,1)", (star.aid, p, p))
    ok(eve.do('ask', id=star.id)[0] == 409, 'an account holds only so many open requests')
    ok(guest.call('GET', '/api/pulse')[1]['header'][-2:] == ['/site/friends.js', '/site/friends.css'], 'the header loads the files on every page')


ACC, FR = load('accounts'), load('friends')


def main():
    tmp = tempfile.mkdtemp(prefix='bollwerk-friends-')
    env = dict(os.environ, BOLLWERK_DATA=tmp, BOLLWERK_PORT=str(PORT), BOLLWERK_BIND='127.0.0.1', BOLLWERK_RP_ID='localhost', BOLLWERK_ORIGIN=ORIGIN, BOLLWERK_ACCOUNTS='on',
               BOLLWERK_REFEREE='off', BOLLWERK_TEST_HOOKS='1', BOLLWERK_FLUSH_HUMAN_S='0.1', BOLLWERK_SWEEP_S='0.1', PYTHONDONTWRITEBYTECODE='1')
    srv = subprocess.Popen([sys.executable, os.path.join(ROOT, 'server', 'server.py')], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        for _ in range(200):
            try:
                Player().call('GET', '/api/pulse')
                break
            except OSError:
                time.sleep(.05)
        run(Db(os.path.join(tmp, 'bollwerk.db')))
    finally:
        srv.terminate()
        out = srv.communicate(timeout=10)[0].decode()
        shutil.rmtree(tmp, ignore_errors=True)
    if 'Traceback' in out or 'error' in out or 'sitzung-fuer' in out:
        raise SystemExit(out)
    print('friends_test: all %d checks passed' % checks)


if __name__ == '__main__':
    main()
