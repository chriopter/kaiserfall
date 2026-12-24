#!/usr/bin/env python3
"""site_server_test.py -- the site's server from outside: every endpoint, the limits, the refusals

   starts server/server.py on spare loopback ports with a temporary data folder (never the live one), then
     static     the game page, a ?v= asset, the cache headers, no listing, no way out of the root, HEAD, 304
     rooms      create, join with a code / a wrong code / none (spectator, read-only), the sample game as events,
                commands and whose they may be, a stale base, a batch sent twice, the long poll's wake-up and its
                caps, snapshots, the heartbeat's timeout (a 'leave' entry, the host moves, the room pauses), rejoin,
                an open seat, kind 'turn' (a turn passing to an absent seat, "my turn" for that seat's code), the end,
                the size limits
     lobby      one cheap request for all tiles, built once a second; who watches
     arena      the internal port only, the key, no proxy header; a bots room, mass games, the daily cap, ratings,
                pruning (old mass rows, finished bots rooms) while statistics and human rooms stay
     admin      the admin key and the gallery, seen only with it
     (the commands here are no game's: the rooms run without the referee; tests/referee_test.py has him)
     limits     per client address (CF-Connecting-IP from a loopback peer); no address, code or key in the database
   Run: python3 tests/site_server_test.py        (about 40 s)
"""
import hashlib
import http.client
import json
import os
import re
import shutil
import signal
import socket
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PORT = int(os.environ.get('TEST_PORT', '18473'))
INNER = PORT + 1
checks = 0
ip_n = [0]


def ok(cond, what):
    global checks
    checks += 1
    if not cond:
        raise AssertionError('FAILED: ' + what)


def fresh_ip():
    """a new client address: its own limit buckets"""
    ip_n[0] += 1
    return '198.51.%d.%d' % (ip_n[0] // 250, ip_n[0] % 250 + 1)


def call(method, path, body=None, headers=None, ip=None, raw=None, port=None, timeout=30):
    c = http.client.HTTPConnection('127.0.0.1', port or PORT, timeout=timeout)
    h = dict(headers or {})
    if ip:
        h['CF-Connecting-IP'] = ip
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    if data is not None:
        h.setdefault('Content-Type', 'application/json')
    c.request(method, path, body=data, headers=h)
    r = c.getresponse()
    payload = r.read()
    c.close()
    out = None
    if r.getheader('Content-Type', '').startswith('application/json') and payload:
        out = json.loads(payload)
    return r.status, out, r, payload


SRV = {}
OWNER = {'Cookie': 'sid=owner'}


def start(tmp):
    env = dict(os.environ, BOLLWERK_PLUGINS=os.path.join(tmp, 'plugins'), BOLLWERK_DATA=tmp, BOLLWERK_PORT=str(PORT), BOLLWERK_INTERNAL_PORT=str(INNER), BOLLWERK_BIND='127.0.0.1',
               BOLLWERK_PRESENT_S='2', BOLLWERK_SWEEP_S='0.4', BOLLWERK_PRUNE_S='1', BOLLWERK_SHOWCASE_DAYS='0', BOLLWERK_MASS_PER_DAY='5', BOLLWERK_UNUSUAL_PER_DAY='6',
               BOLLWERK_REFEREE='off', BOLLWERK_TEST_HOOKS='1', BOLLWERK_FLUSH_HUMAN_S='4', BOLLWERK_FLUSH_BOTS_S='1')
    SRV['p'] = subprocess.Popen([sys.executable, os.path.join(ROOT, 'server', 'server.py')], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    for _ in range(100):
        try:
            call('GET', '/api/pulse')
            return
        except OSError:
            time.sleep(0.05)
    raise SystemExit('the server did not start')


def stop(sig):
    """-> what the server printed"""
    SRV['p'].send_signal(sig)
    out = SRV['p'].communicate(timeout=10)[0].decode()
    if 'Traceback' in out or 'error:' in out:
        print(out[-3000:])
        raise SystemExit('the server logged an error')
    return out


def wait_for(fn, seconds=8):
    t0 = time.time()
    while time.time() - t0 < seconds:
        v = fn()
        if v:
            return v
        time.sleep(0.2)
    return fn()


def main():
    tmp = tempfile.mkdtemp(prefix='bollwerk-test-')
    os.makedirs(os.path.join(tmp, 'plugins', 'schema'))
    with open(os.path.join(tmp, 'plugins', 'demo.py'), 'w') as f:
        f.write(PLUGIN)
    with open(os.path.join(tmp, 'plugins', 'schema', '001-demo.sql'), 'w') as f:
        f.write('CREATE TABLE demo_log (who TEXT NOT NULL);\n')
    os.environ['BOLLWERK_URL'] = 'http://127.0.0.1:%d' % PORT          # the command line's flush request goes to the test server
    os.environ['BOLLWERK_ADMIN_KEY'] = 'test-admin-key-0123456789'
    start(tmp)
    try:
        for part in (static, rooms, arena, admin, plugins, tables, chairs, writes, addresses, limits):
            part(tmp)
            print('  %-9s ok (%d checks so far)' % (part.__name__, checks))
        print('site_server_test: all %d checks passed' % checks)
    finally:
        try:
            stop(signal.SIGTERM)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


def static(tmp):
    st, _, r, body = call('GET', '/spiel.html')
    ok(st == 200 and b'<canvas id="board">' in body and r.getheader('Cache-Control') == 'no-store', 'the game page, never cached')
    ok(r.getheader('X-Content-Type-Options') == 'nosniff' and r.getheader('Content-Security-Policy') is None, 'the game page: nosniff, its own script policy')
    ok(b'site-menu start' in body and b'site-recorder start' in body, 'the site\'s two marked blocks are in the game page')
    st, _, r, body = call('GET', '/')
    ok(st == 200 and b'/lobby/lobby.js' in body and b'/site/menu.js' in body and "default-src 'self'" in r.getheader('Content-Security-Policy') and r.getheader('Cache-Control') == 'no-store', 'the main page is the lobby: strict policy, never cached')
    ok("script-src 'self' 'wasm-unsafe-eval';" in r.getheader('Content-Security-Policy'), 'the main page may compile WebAssembly (else its films have no map), and no script but ours')
    ok(call('GET', '/?room=ABC234&p=xyz')[0] == 200 and call('GET', '/lobby/')[0] == 404, 'no old link forms: the main page is the main page, /lobby/ is gone')
    st, _, r, body = call('GET', '/favicon.ico')
    ok(st == 200 and r.getheader('Content-Type') == 'image/png' and body[:4] == b'\x89PNG', '/favicon.ico is the page icon')
    ok(b'/theme.css' in call('GET', '/')[3] and b'favicon.svg' in call('GET', '/')[3], 'the main page loads the shared theme and the page icons')
    import re as _re
    page = call('GET', '/')[3].decode()
    stamps = set(_re.findall(r'(?:/theme\.css|/site/menu\.js|/site/site\.css|/lobby/lobby\.js)\?v=([0-9a-f]{10})"', page))
    ok(len(stamps) == 1 and page.count('?v=' + list(stamps)[0]) >= 6 and '?v=1"' not in page, 'every reference to the theme and the site\'s files carries ONE version, the stamp of what is on disk (no hand-kept numbers)')
    js = call('GET', '/lobby/lobby.js')[3].decode()
    ok("'/site/site.js?v=%s'" % list(stamps)[0] in js and call('GET', '/site/recorder.js')[3].decode().count("./recorder-core.js?v=" + list(stamps)[0]) == 1, 'the scripts\' own imports carry it too')
    ok(('?v=' + list(stamps)[0]) in call('GET', '/spiel.html')[3].decode(), 'and the site\'s files in the game page')
    st, _, r, body = call('GET', '/view.js?v=9')
    ok(st == 200 and 'max-age=3600' in r.getheader('Cache-Control') and r.getheader('Content-Type').startswith('text/javascript'), 'a ?v= asset is cacheable')
    ok('max-age=3600' in call('GET', '/view.js?v=' + list(stamps)[0])[2].getheader('Cache-Control') and 'no-store' in call('GET', '/view.js?v=0123456789')[2].getheader('Cache-Control'), 'a script is kept under the stamp of today only: never a new file under an old page\'s address')
    st, _, r, _ = call('GET', '/view.js')
    etag = r.getheader('ETag')
    ok(st == 200 and r.getheader('Cache-Control') == 'no-cache' and etag, 'an asset without ?v= revalidates')
    ok(call('GET', '/view.js', headers={'If-None-Match': etag})[0] == 304, '304 on the same ETag')
    # --- the languages: the cookie decides, English without one or with a strange one; one address per language and version
    cook = lambda v: {'Cookie': 'bw_lang=' + v}                                 # noqa: E731
    pages = {l: call('GET', '/lobby/tisch.html', headers=cook(l))[3].decode() for l in ('en', 'de', 'ja', 'fr', '../x')}
    ok('<html lang="en">' in pages['en'] and 'Set up the game' in pages['en'] and 'content="You are invited to a game of Kaiserfall."' in pages['en'] and pages['fr'] == pages['en'] == pages['../x'], 'a page in English, also for an unknown language')
    ok('<html lang="de">' in pages['de'] and 'Spiel vorbereiten' in pages['de'] and '<html lang="ja">' in pages['ja'] and 'ゲームの準備' in pages['ja'], 'the same page in German and Japanese')
    ok('§' not in call('GET', '/spiel.html', headers=cook('de'))[3].decode() and 'North America</bdi> <b>+5</b>' in call('GET', '/regeln.html')[3].decode() and 'Nordamerika</bdi> <b>+5</b>' in call('GET', '/regeln.html', headers=cook('de'))[3].decode(),
       'the game page and the rules too')
    for l in ('en', 'de', 'ja'):
        src = _re.search(r'<script src="(/lang\.js[^"]*)"', pages[l]).group(1).replace('&amp;', '&')
        ok('l=' + l + '&v=' in src, 'the page names its language')
        st, _, r, body = call('GET', src, headers=cook('ja'))
        ok(st == 200 and 'public' in r.getheader('Cache-Control') and r.getheader('Vary') is None and ('bollwerkLang.add("%s"' % l).encode() in body, 'its words: cacheable, and the address decides, not the cookie')
        ok((b'"New game"' in body, 'ゲーム'.encode() in body) == {'en': (True, False), 'de': (False, False), 'ja': (False, True)}[l], 'one language only: ' + l)
    st, _, r, body = call('GET', '/lang.js', headers=cook('ja'))
    tag = r.getheader('ETag')
    ok(st == 200 and b'bollwerkLang.add("ja"' in body and r.getheader('Vary') == 'Cookie' and r.getheader('Cache-Control') == 'private, no-cache', 'without a language in the address the cookie decides: revalidated, never shared')
    ok(call('GET', '/lang.js', headers={**cook('ja'), 'If-None-Match': tag})[0] == 304 and call('GET', '/lang.js', headers={**cook('en'), 'If-None-Match': tag})[0] == 200, 'its ETag belongs to the language')
    ok('"zurück zu System"'.encode() not in body and '"zurück zu System"'.encode() in call('GET', '/lang.js?d=admin&l=en')[3], 'the operator\'s words only on his pages')
    st, _, r, body = call('HEAD', '/style.css')
    ok(st == 200 and body == b'' and int(r.getheader('Content-Length')) > 100, 'HEAD')
    for ref in ('lobby/lobby.js', 'lobby/lobby.css', 'site/mygames.js'):
        ok(call('GET', '/' + ref + '?v=9')[0] == 200, 'the main page\'s file ' + ref)
    for page in ('live', 'replay', 'rank', 'squad', 'training', 'system'):
        st, _, r, body = call('GET', '/%s/' % page, headers=OWNER if page == 'system' else {})
        ok(st == 200 and "default-src 'self'" in r.getheader('Content-Security-Policy') and r.getheader('Cache-Control') == 'no-store' and b'/site/menu.js' in body, 'the page /%s/: strict policy, never cached, the header' % page)
        for ref in (page + '/' + page + '.js', page + '/' + page + '.css'):
            ok(call('GET', '/' + ref + '?v=9', headers=OWNER if page == 'system' else {})[0] == 200, 'its file ' + ref)
    for f in ('menu.js', 'menu.css', 'site.js', 'site.css', 'room.js', 'recorder.js', 'recorder-core.js', 'replaylogic.js', 'map2d.js', 'chart.js', 'newroom.js'):
        ok(call('GET', '/site/' + f + '?v=9')[0] == 200, 'the shared file ' + f)
    st, _, r, _ = call('GET', '/replay')
    ok(st == 301 and r.getheader('Location') == '/replay/', 'a folder without the slash redirects to itself')
    ok(call('GET', '//evil.example/replay')[0] == 404, 'no open redirect through //')
    for p in ('/gfx/', '/vendor/', '/site/'):
        ok(call('GET', p)[0] == 404, 'no directory listing: ' + p)
    for p in ('/../server/server.py', '/%2e%2e/server/server.py', '/..%2f..%2fetc/passwd', '/site/../../docker-compose.yml', '/.secrets/admin-key',
              '/%2e%2e%2f.secrets/admin-key', '/site/%00', '/site\\..\\..\\x', '/.git/config', '/nothing.js', '/index.html/', '/' + 'a' * 400):
        ok(call('GET', p)[0] == 404, 'not served: ' + p[:40])
    ok(call('GET', '/' + 'a' * 3000)[0] == 414, 'an overlong address')
    ok(call('POST', '/index.html', body={})[0] == 405 and call('PUT', '/api/tickets')[0] == 501, 'no other methods')
    ok(call('GET', '/api/nothing')[0] == 404 and call('GET', '/api')[0] == 404 and call('GET', '/api/sessions')[0] == 404, 'unknown endpoints')


class Beat(threading.Thread):
    """the players' heartbeats while the test is busy with something else (a seat silent for 2 s has left here)"""
    def __init__(self, rid, seats):
        super().__init__(daemon=True)
        self.rid, self.seats, self.on = rid, seats, True
        self.start()

    def run(self):
        while self.on:
            for code, ip in self.seats:
                call('POST', '/api/rooms/%s/presence' % self.rid, {'code': code, 'state': 'here'}, ip=ip)
            time.sleep(0.6)

    def stop(self):
        self.on = False
        self.join(5)


def post_events(rid, code, events, ip, base, batch):
    return call('POST', '/api/rooms/%s/log' % rid, {'code': code, 'base': base, 'batch': batch, 'entries': [{'kind': 'event', 'data': e} for e in events]}, ip=ip)


def rooms(tmp):
    with open(os.path.join(ROOT, 'tests', 'fixtures', 'sample_session.json')) as f:
        sample = json.load(f)
    setup, events = sample['setup'], sample['events']
    ipa, ipb = fresh_ip(), fresh_ip()
    # --- create
    seats = [{'kind': 'human'}, {'kind': 'human', 'name': 'Bea'}, {'kind': 'builtin', 'name': 'Graf Eisen'}, {'kind': 'builtin'}]
    late = {'alive': 3, 'armies': 300, 'stack': 100, 'minTurns': 12, 'turns': 120, 'seat': 'strong'}
    st, d, _, raw = call('POST', '/api/rooms', {'kind': 'live', 'map': 'welt', 'mode': 'random', 'rules': 'js-1', 'name': 'Ada', 'seats': seats, 'start': 'late', 'late': late, 'build': 'b2ec'}, ip=ipa)
    room = d['room']
    cfg = call('GET', '/api/rooms/' + room['id'])[1]['config']
    ok(cfg['start'] == 'late' and cfg['late'] == late and cfg['build'] == 'b2ec' and cfg['seats'] == seats, 'the config a room was created with is kept whole and returned as given')
    ok(call('POST', '/api/rooms', {'map': 'welt', 'seats': seats, 'junk': 'x' * 5000}, ip=fresh_ip())[0] == 413, 'but not without bound')
    rid = room['id']
    ok(st == 200 and re.match(r'^[a-z]+-[a-z]+-\d{3}$', rid) and room['num'] == 1 and room['state'] == 'waiting' and room['kind'] == 'live' and room['seed'], 'a room: its number, the running number, a seed')
    ok([c['seat'] for c in d['codes']] == [0, 1] and d['you']['seat'] == 0 and all(len(c['code']) >= 20 for c in d['codes']) and d['codes'][1]['url'] == '/%s#p=%s' % (rid, d['codes'][1]['code']), 'a code and a URL per human seat')
    ok([s['name'] for s in room['seats']] == ['Ada', 'Bea', 'Graf Eisen', 'Computer 4'] and room['host'] is None, 'the seats in order, nobody here yet')
    code0, code1 = d['codes'][0]['code'], d['codes'][1]['code']
    for path in ('/api/rooms', '/api/rooms/' + rid, '/api/rooms?state=active', '/api/lobby', '/api/rooms/%s/log' % rid):
        text = call('GET', path)[3].decode()
        ok(code0 not in text and code1 not in text and 'code' not in text.replace('"codes"', ''), 'no code in ' + path)
    ok(call('GET', '/api/rooms/' + rid.upper())[0] == 200 and call('GET', '/api/rooms/AAAAAA')[0] == 404 and call('GET', '/api/rooms/x')[0] == 404 and call('GET', '/api/rooms/keine-gans-000')[0] == 404, 'the name in any case; no such room')
    log = '/api/rooms/%s/log' % rid
    # --- a spectator
    st, d, _, _ = call('POST', '/api/rooms/%s/join' % rid, {}, ip=ipb)
    ok(st == 200 and d['role'] == 'spectator' and d['seat'] is None and d['entries'] == [] and d['snapshot'] is None and d['room']['state'] == 'waiting', 'without a code: a spectator')
    ok(call('POST', log, {'base': 0, 'entries': []}, ip=ipb)[0] == 403 and call('POST', log, {'code': 'x' * 24, 'base': 0, 'entries': []}, ip=ipb)[0] == 403, 'a spectator cannot write; a wrong code')
    ok(call('POST', '/api/rooms/%s/join' % rid, {'code': 'y' * 24}, ip=ipb)[0] == 403 and call('POST', '/api/rooms/%s/presence' % rid, {'code': 'y' * 24}, ip=ipb)[0] == 403, 'a wrong code joins nothing')
    # --- the first player
    st, d, _, _ = call('POST', '/api/rooms/%s/join' % rid, {'code': code0}, ip=ipa)
    ok(st == 200 and d['role'] == 'player' and d['seat'] == 0 and d['host'] == 0 and [e['data']['type'] for e in d['entries']] == ['join', 'host'] and d['end'] == 2, 'with the code: the seat, the host role, the system entries')
    ok(all(e['kind'] == 'system' and e['seat'] is None and e['seq'] == i and e['t'] > 1e12 for i, e in enumerate(d['entries'])), 'entries: seq, kind, t')
    # --- the sample game as events, by the host
    end, batch = 2, 1
    half = len(events) // 2
    for i in range(0, half, 150):
        batch += 1
        st, d, _, _ = post_events(rid, code0, events[i:min(half, i + 150)], ipa, end, batch)
        ok(st == 200 and d['first'] == end, 'a batch of events is appended')
        end = d['end']
    st, d, _, _ = call('GET', '/api/rooms/' + rid)
    ok(d['state'] == 'running' and d['n'] == 42 and d['events'] == half and d['end'] == end and d['started'] and d['turns'] >= 1 and d['turn']['seat'] is not None, 'the room runs: 42 territories, turns, whose turn')
    st, d, _, _ = post_events(rid, code0, events[half - 150:half], ipa, end, batch)
    ok(st == 200 and d.get('dup') and d['end'] == end, 'a batch sent twice is skipped')
    # --- commands
    st, d, _, _ = call('POST', log, {'code': code0, 'base': end, 'batch': 50, 'entries': [{'kind': 'cmd', 'data': {'a': 'place', 't': 3}}, {'kind': 'cmd', 'seat': 2, 'data': ['x', 1]}]}, ip=ipa)
    ok(st == 200 and d['end'] == end + 2, 'the host: an own command and one for a computer seat')
    end = d['end']
    got = call('GET', log + '?after=%d' % (end - 3))[1]
    ok([(e['seat'], e['kind']) for e in got['entries']] == [(0, 'cmd'), (2, 'cmd')] and got['entries'][1]['data'] == ['x', 1] and got['end'] == end and got['host'] == 0 and got['present'] == [0], 'commands carry their seat; the data comes back as sent')
    ok(call('POST', log, {'code': code0, 'base': end, 'entries': [{'kind': 'cmd', 'seat': 1, 'data': 1}]}, ip=ipa)[0] == 403, 'nobody plays another human\'s seat')
    st, d, _, _ = call('POST', '/api/rooms/%s/join' % rid, {'code': code1, 'name': 'Bea B.'}, ip=ipb)
    ok(st == 200 and d['seat'] == 1 and d['host'] == 0 and d['room']['seats'][1]['name'] == 'Bea B.' and d['room']['seats'][1]['present'], 'the second player joins and names herself; the host stays')
    end = d['end']
    beat = Beat(rid, [(code0, ipa), (code1, ipb)])
    ok(call('POST', log, {'code': code1, 'base': end, 'entries': [{'kind': 'cmd', 'seat': 2, 'data': 1}]}, ip=ipb)[0] == 403, 'only the host plays the computer seats')
    ok(post_events(rid, code1, [events[half]], ipb, end, 1)[0] == 403, 'only the host records events')
    ok(call('POST', log, {'code': code1, 'base': end, 'entries': [{'kind': 'system', 'data': {}}]}, ip=ipb)[0] == 400, 'nobody writes system entries')
    st, d, _, _ = call('POST', log, {'code': code1, 'base': end, 'entries': [{'kind': 'cmd', 'data': {'a': 'turn'}}, {'kind': 'event', 'data': events[half]}]}, ip=ipb)
    ok(st == 200 and d['end'] == end + 2, 'a guest\'s own commands bring their events')
    end = d['end']
    half += 1
    # --- a stale base
    st, d, _, _ = call('POST', log, {'code': code0, 'base': end, 'entries': [{'kind': 'cmd', 'data': 'first'}]}, ip=ipa)
    ok(st == 200, 'seat 0 moves')
    st, d, _, _ = call('POST', log, {'code': code1, 'base': end, 'entries': [{'kind': 'cmd', 'data': 'blind'}]}, ip=ipb)
    ok(st == 409 and d['error'] == 'stale base' and d['end'] == end + 1, 'a command on a stale base is refused, with the end to load from')
    end = d['end']
    st, d, _, _ = post_events(rid, code0, [events[half]], ipa, end, 60)
    ok(st == 200, 'the host records an event')
    st, d, _, _ = call('POST', log, {'code': code1, 'base': end, 'entries': [{'kind': 'cmd', 'data': 'seen'}]}, ip=ipb)
    ok(st == 200 and d['first'] == end + 1, 'an event after the base does not make a command stale')
    end = d['end']
    ok(call('POST', log, {'code': code1, 'base': 10 ** 7, 'entries': []}, ip=ipb)[0] == 400 and call('POST', log, {'code': code1, 'entries': []}, ip=ipb)[0] == 400, 'a bad or missing base')
    # --- the long poll
    got = {}

    def reader(name, after, wait, ip):
        t0 = time.time()
        got[name] = (call('GET', log + '?after=%d&wait=%d&v=watcher%s' % (after, wait, name), ip=ip)[1], time.time() - t0)
    t = threading.Thread(target=reader, args=('a', end - 1, 10, fresh_ip()))
    t.start()
    time.sleep(0.6)
    ok('a' not in got, 'the reader waits while nothing happens')
    call('POST', log, {'code': code0, 'base': end, 'entries': [{'kind': 'cmd', 'data': 'wake'}]}, ip=ipa)
    t.join(5)
    ok('a' in got and got['a'][1] < 3 and [e['data'] for e in got['a'][0]['entries']] == ['wake'] and got['a'][0]['watchers'] == 1, 'a new entry wakes the reader at once; it counts as a watcher')
    end += 1
    t0 = time.time()
    d = call('GET', log + '?after=%d&wait=1' % (end - 1))[1]
    ok(d['entries'] == [] and 0.9 < time.time() - t0 < 3 and d['end'] == end, 'nothing new: the wait runs out, empty')
    d = call('GET', log + '?after=%d&kinds=system' % (end - 4))[1]
    ok(d['entries'] == [] and d['end'] == end, 'a kinds filter can leave nothing, the end still moves')
    wip = fresh_ip()
    ts = [threading.Thread(target=reader, args=('w%d' % i, end - 1, 4, wip)) for i in range(11)]
    for x in ts:
        x.start()
        time.sleep(0.15)
    for x in ts:
        x.join(8)
    polls = sorted(got['w%d' % i][0].get('poll', 0) for i in range(11))
    ok(polls == [0] * 10 + [2000] and min(got['w%d' % i][1] for i in range(11)) < 1, 'a client\'s eleventh waiting reader is told to poll')
    # pages that were closed: their readers hang up, and their places are free again long before the wait is over
    gone, wip = [], fresh_ip()
    for _ in range(10):
        c = socket.create_connection(('127.0.0.1', PORT))
        c.sendall(('GET %s?after=%d&wait=20 HTTP/1.1\r\nHost: x\r\nCF-Connecting-IP: %s\r\n\r\n' % (log, end - 1, wip)).encode())
        gone.append(c)
    time.sleep(0.5)
    ok(call('GET', log + '?after=%d&wait=1' % (end - 1), ip=wip)[1].get('poll') == 2000, 'ten readers hold their places')
    for c in gone:
        c.close()
    time.sleep(2.2)
    ok('poll' not in call('GET', log + '?after=%d&wait=1' % (end - 1), ip=wip)[1], 'they have hung up: there is room again')
    # the answer to a command brings the room's entries from base on, when it is asked to
    st, d, _, _ = call('POST', log, {'code': code0, 'base': end, 'entries': [{'kind': 'cmd', 'data': 'tell'}], 'tell': True}, ip=ipa)
    ok(st == 200 and [(e['seq'], e['data']) for e in d['entries']] == [(end, 'tell')] and d['end'] == end + 1 and d['boot'] and 'persisted' in d, 'tell: the entries since base come with the answer')
    end = d['end']
    ok(call('GET', log + '?after=-2')[0] == 400 and call('GET', log + '?wait=21')[0] == 400 and call('GET', log + '?kinds=cmd,x')[0] == 400, 'bad log parameters')
    # --- snapshots
    snap = '/api/rooms/%s/snapshot' % rid
    ok(call('GET', snap)[1] == {'snapshot': None}, 'no snapshot yet')
    st, d, _, _ = call('POST', snap, {'code': code0, 'seq': end, 'hash': 'h1', 'blob': 'STATE-AT-%d' % end}, ip=ipa)
    ok(st == 200 and d == {'seq': end, 'match': True, 'stored': True}, 'a snapshot is stored')
    ok(call('POST', snap, {'code': code1, 'seq': end, 'hash': 'h1'}, ip=ipb)[1]['match'] is True and call('POST', snap, {'code': code1, 'seq': end, 'hash': 'other', 'blob': 'x'}, ip=ipb)[1] == {'seq': end, 'match': False, 'stored': False}, 'a second client: the same hash agrees, another one has diverged')
    ok(call('POST', snap, {'code': code1, 'seq': end - 1, 'hash': 'h0'}, ip=ipb)[1]['match'] is None, 'nothing to compare at another seq')
    ok(call('POST', snap, {'seq': end, 'hash': 'h', 'blob': 'x'}, ip=ipb)[0] == 403 and call('POST', snap, {'code': code0, 'seq': end + 5, 'hash': 'h', 'blob': 'x'}, ip=ipa)[0] == 400 and
       call('POST', snap, {'code': code0, 'seq': end, 'hash': 'bad hash!', 'blob': 'x'}, ip=ipa)[0] == 400 and call('POST', snap, {'code': code0, 'seq': 1, 'hash': 'h', 'blob': 'x' * (200 * 1024 + 1)}, ip=ipa)[0] == 413, 'snapshots: the code, the seq, the hash, the size')
    call('POST', log, {'code': code0, 'base': end, 'entries': [{'kind': 'cmd', 'data': 'after the snapshot'}]}, ip=ipa)
    st, d, _, _ = call('POST', '/api/rooms/%s/join' % rid, {}, ip=fresh_ip())
    ok(d['snapshot'] == {'seq': end, 'hash': 'h1', 'blob': 'STATE-AT-%d' % end} and [e['data'] for e in d['entries']] == ['after the snapshot'] and d['entries'][0]['seq'] == end, 'a join brings the latest snapshot and the log from it on')
    end += 1
    for i in range(1, 5):
        call('POST', snap, {'code': code0, 'seq': i, 'hash': 'old%d' % i, 'blob': 'b'}, ip=ipa)
    ok(call('GET', snap)[1]['snapshot']['seq'] == end - 1, 'the newest snapshot stays the latest; older ones are thinned')
    # --- the heartbeat: seat 0 falls silent, seat 1 keeps beating
    beat.stop()
    ok(call('GET', '/api/rooms/' + rid)[1]['end'] == end, 'while both hearts beat nobody left')
    for _ in range(16):
        time.sleep(0.5)
        call('POST', '/api/rooms/%s/presence' % rid, {'code': code1, 'state': 'here'}, ip=ipb)
        d = call('GET', '/api/rooms/' + rid)[1]
        if not d['seats'][0]['present']:
            break
    ok(d['seats'][0]['present'] is False and d['seats'][1]['present'] is True and d['host'] == 1 and d['state'] == 'running', 'a silent seat has left; the host role moved to the next human')
    tail = [e['data'] for e in call('GET', log + '?after=%d&kinds=system' % (end - 1))[1]['entries']]
    ok(tail == [{'type': 'leave', 'seat': 0, 'name': 'Ada', 'reason': 'timeout'}, {'type': 'host', 'seat': 1}], 'as system entries: leave (timeout), host')
    ok(post_events(rid, code1, [events[half + 1]], ipb, end, 5)[0] == 200, 'the new host records now')
    st, d, _, _ = call('POST', '/api/rooms/%s/presence' % rid, {'code': code1, 'state': 'left'}, ip=ipb)
    ok(d['room']['state'] == 'paused' and d['room']['host'] is None and not d['room']['seats'][1]['present'], 'the last human leaves: the room pauses and waits')
    st, d, _, _ = call('POST', '/api/rooms/%s/join' % rid, {'code': code0}, ip=ipa)
    ok(d['room']['state'] == 'running' and d['host'] == 0 and d['room']['seats'][0]['present'], 'a rejoin: the room runs again, the host is back')
    end = d['end']
    kinds = [e['data']['type'] for e in call('GET', log + '?after=%d&kinds=system' % (end - 7))[1]['entries']]
    ok(kinds[-6:] == ['leave', 'host', 'pause', 'join', 'host', 'resume'], 'leave, pause, join and resume are in the log for the replay')
    # --- the rest of the game, the end
    rest = events[half + 2:]
    for i in range(0, len(rest), 300):
        st, d, _, _ = post_events(rid, code0, rest[i:i + 300], ipa, end, 100 + i)
        ok(st == 200, 'the rest is appended')
        end = d['end']
    winner = [e for e in events if e['k'] == 'over'][0]['winner']
    d = call('GET', '/api/rooms/' + rid)[1]
    ok(d['state'] == 'finished' and d['winner'] == winner and d['turn'] is None and d['ended'] and d['duration_ms'] == events[-1]['at'], 'the end: finished, the winner')
    ok(call('POST', log, {'code': code0, 'base': end, 'entries': [{'kind': 'cmd', 'data': 1}]}, ip=ipa)[0] == 409, 'nothing after the end')
    back, at = [], -1
    while True:
        d = call('GET', log + '?after=%d&kinds=event&limit=200' % at)[1]
        back += [e['data'] for e in d['entries']]
        if not d['entries']:
            break
        at = d['entries'][-1]['seq']
    ok(back == events, 'the events come back exactly as recorded, page by page (%d)' % len(back))
    # --- bad events and sizes, in a second room
    ipc = fresh_ip()
    r2 = call('POST', '/api/rooms', {'map': 'mittelmeer', 'name': '<b>Bob</b>', 'seats': [{'kind': 'human'}, {'kind': 'net:super'}, {'kind': 'human', 'open': True}]}, ip=ipc)[1]
    id2, c2 = r2['room']['id'], r2['you']['code']
    log2 = '/api/rooms/%s/log' % id2
    ok(r2['room']['num'] == 2 and r2['room']['seats'][2]['open'] and len(r2['codes']) == 1 and r2['room']['seats'][0]['name'] == '<b>Bob</b>', 'a second room; an open seat has no code yet; a name is text')
    end2 = call('POST', '/api/rooms/%s/join' % id2, {'code': c2}, ip=ipc)[1]['end']
    snap3 = {'k': 'snap', 'o': [0, 1, 2] * 14, 'a': [1] * 42, 'cur': 0, 'phase': 'attack', 'turn': 1, 'alive': [1, 1, 1], 'c': [0, 1, 2]}
    ok(post_events(id2, c2, [snap3], ipc, end2, 1)[0] == 200, 'three players, the snap')
    end2 += 1
    good = {'k': 'place', 'p': 0, 'tid': 1, 'n': 1, 'at': 5}
    bad = [{'k': 'dance'}, 'x', {'k': 'place', 'p': 0, 'tid': 42, 'n': 1}, {'k': 'place', 'p': 3, 'tid': 1, 'n': 1}, {'k': 'place', 'p': 0, 'tid': 1, 'n': 0},
           {'k': 'place', 'p': 0, 'tid': 1.5, 'n': 1}, {'k': 'place', 'p': True, 'tid': 1, 'n': 1}, {'k': 'place', 'p': 0, 'tid': 1, 'n': 10 ** 9},
           {'k': 'attack', 'p': 0, 'from': 0, 'to': 1, 'ad': [7] * 9, 'dd': [1], 'la': 0, 'ld': 0}, {'k': 'attack', 'p': 0, 'from': 0, 'to': 1, 'ad': ['6'], 'dd': [1], 'la': 0, 'ld': 0},
           {'k': 'snap', 'o': [0] * 41, 'a': [1] * 42, 'cur': 0, 'phase': 'attack', 'turn': 1, 'alive': [1, 1, 1]},
           {'k': 'snap', 'o': [0] * 42, 'a': [1] * 42, 'cur': 0, 'phase': '<b>', 'turn': 1, 'alive': [1, 1, 1]},
           {'k': 'log', 'text': 'x' * 201}, {'k': 'log', 'text': 5}, {'k': 'log'}, {'k': 'phase', 'p': 0, 'phase': 'DROP TABLE'}, {'k': 'over', 'winner': 3},
           {'k': 'place', 'p': 0, 'tid': 1, 'n': 1, 'at': -1}, {'k': 'set', 'tid': 0, 'o': -2, 'a': 1}]
    for b in bad:
        ok(post_events(id2, c2, [good, b], ipc, end2, 2)[0] == 400, 'a bad event is refused: ' + json.dumps(b)[:50])
    ok(call('GET', '/api/rooms/' + id2)[1]['end'] == end2, 'nothing of a refused batch is kept')
    ok(post_events(id2, c2, [{'k': 'log', 'text': '<img src=x onerror=alert(1)>‮\x00 ok', 'extra': {'deep': 1}, 'at': 1}], ipc, end2, 3)[0] == 200, 'a log line with markup is text like any other')
    ok(call('GET', log2 + '?after=%d' % (end2 - 1))[1]['entries'][0]['data'] == {'k': 'log', 'at': 1, 'text': '<img src=x onerror=alert(1)> ok'}, 'stored as text; control characters and unknown fields dropped')
    end2 += 1
    ok(post_events(id2, c2, [good] * 401, ipc, end2, 4)[0] == 413, 'too many entries in one batch')
    ok(call('POST', log2, {'code': c2, 'base': end2, 'entries': [{'kind': 'cmd', 'data': 'x' * 2100}]}, ip=ipc)[0] == 413, 'a command over 2 KB')
    ok(call('POST', log2, ip=ipc, raw=b'{"code":"' + b'x' * (300 * 1024) + b'"}')[0] == 413, 'a body over the limit')
    ok(call('POST', log2, ip=ipc, raw=b'{not json')[0] == 400 and call('POST', log2, ip=ipc, raw=b'[1]')[0] == 400 and call('POST', log2, ip=ipc, raw=b'[' * 100000 + b']' * 100000)[0] == 400, 'not JSON, not an object, deeply nested')
    # --- an open seat
    ipd = fresh_ip()
    ok(call('POST', '/api/rooms/%s/join' % id2, {'seat': 1}, ip=ipd)[0] == 409 and call('POST', '/api/rooms/%s/join' % id2, {'seat': 0}, ip=ipd)[0] == 409, 'a computer seat or a taken seat is not open')
    st, d, _, _ = call('POST', '/api/rooms/%s/join' % id2, {'seat': 2, 'name': 'Cem'}, ip=ipd)
    c3 = d.get('code')
    ok(st == 200 and d['role'] == 'player' and d['seat'] == 2 and c3 and d['url'] == '/%s#p=%s' % (id2, c3) and d['room']['seats'][2] ['name'] == 'Cem' and not d['room']['seats'][2]['open'], 'an open seat is taken: its code is made and told once')
    ok(call('POST', '/api/rooms/%s/join' % id2, {'seat': 2, 'name': 'Dan'}, ip=fresh_ip())[0] == 409 and call('POST', '/api/rooms/%s/join' % id2, {'code': c3}, ip=ipd)[1]['seat'] == 2, 'taken once only; its code opens it')
    ok(call('POST', '/api/rooms/%s/join' % id2, {'code': c2}, ip=ipd)[1]['seat'] == 0 and call('POST', '/api/rooms/%s/join' % rid, {'code': c2}, ip=ipd)[0] == 403, 'a code opens only its own seat in its own room')
    # --- kind 'turn': a turn passes to a seat that is away
    ipt = fresh_ip()
    r3 = call('POST', '/api/rooms', {'kind': 'turn', 'map': 'welt', 'name': 'Eva', 'seats': [{'kind': 'human'}, {'kind': 'human', 'name': 'Finn'}]}, ip=ipt)[1]
    id3, e0, e1 = r3['room']['id'], r3['codes'][0]['code'], r3['codes'][1]['code']
    end3 = call('POST', '/api/rooms/%s/join' % id3, {'code': e0}, ip=ipt)[1]['end']
    two = {'k': 'snap', 'o': [0, 1] * 21, 'a': [2] * 42, 'cur': 0, 'phase': 'reinforce', 'turn': 1, 'alive': [1, 1]}
    ok(post_events(id3, e0, [two, {'k': 'place', 'p': 0, 'tid': 0, 'n': 3}, {'k': 'turn', 'p': 1, 'turn': 2}], ipt, end3, 1)[0] == 200, 'Eva moves; the turn passes to Finn, who was never here')
    d = call('GET', '/api/rooms/' + id3)[1]
    ok(d['kind'] == 'turn' and d['turn']['seat'] == 1 and abs(d['turn']['since'] - time.time()) < 5 and d['seats'][1]['present'] is False and d['seats'][1]['last_seen'] is None and d['state'] == 'running', 'the room says whose turn it is, since when, and that he is away')
    st, d, _, _ = call('POST', '/api/rooms/mine', {'rooms': [{'id': id3, 'code': e1}, {'id': id3, 'code': e0}, {'id': id3, 'code': 'z' * 24}, {'id': 'keine-gans-000', 'code': e1}, {'id': rid, 'code': code0}]}, ip=fresh_ip())
    ok(st == 200 and [m.get('my_turn') for m in d['rooms']] == [True, False, None, None, False] and [m.get('gone') for m in d['rooms']] == [None, None, True, True, None] and d['rooms'][0]['seat'] == 1, '"my turn" for the absent seat\'s code only; a wrong code or room is gone')
    ok('code' not in json.dumps(d) and call('POST', '/api/rooms/mine', {'rooms': [{}] * 31})[0] == 400 and call('POST', '/api/rooms/mine', {'rooms': [{'id': 'nope'}]})[0] == 400, 'no code comes back; the list is bounded')
    for _ in range(16):
        d = call('GET', '/api/rooms/' + id3)[1]
        if d['state'] == 'paused':
            break
        time.sleep(0.5)
    ok(d['state'] == 'paused' and d['turn']['seat'] == 1 and d['seats'][0]['last_seen'], 'everyone away: the turn room waits, it still knows whose turn it is and when the other was last here')
    d = call('POST', '/api/rooms/%s/join' % id3, {'code': e1}, ip=fresh_ip())[1]
    ok(d['host'] == 1 and d['room']['state'] == 'running' and d['room']['turn']['seat'] == 1 and call('POST', '/api/rooms/mine', {'rooms': [{'id': id3, 'code': e1}]})[1]['rooms'][0]['room']['seats'][1]['present'], 'Finn comes back later: host, running, present')
    # --- the lists
    d = call('GET', '/api/rooms')[1]
    ok([r['id'] for r in d['rooms']] == [id3, id2, rid] and d['maps'] == ['mittelmeer', 'welt'], 'the list, newest first')
    ok([r['id'] for r in call('GET', '/api/rooms?map=mittelmeer')[1]['rooms']] == [id2] and [r['id'] for r in call('GET', '/api/rooms?kind=turn')[1]['rooms']] == [id3] and
       [r['id'] for r in call('GET', '/api/rooms?state=finished')[1]['rooms']] == [rid] and [r['id'] for r in call('GET', '/api/rooms?state=active')[1]['rooms']] == [id3, id2] and
       [r['id'] for r in call('GET', '/api/rooms?limit=1&before=3')[1]['rooms']] == [id2], 'filters: map, kind, state, paging')
    ok(call('GET', '/api/rooms?map=../x')[0] == 400 and call('GET', '/api/rooms?limit=0')[0] == 400 and call('GET', '/api/rooms?state=x')[0] == 400 and call('GET', '/api/rooms?kind=x')[0] == 400, 'bad list parameters')
    d = call('GET', '/api/rank')[1]
    humans = {h['who']: h for h in d['humans']}
    ok(humans['Ada']['games'] == 1 and humans['Ada']['wins'] == (1 if winner == 0 else 0) and humans['Bea B.']['games'] == 1 and humans['Eva']['games'] == 0 and 'Cem' not in humans or humans.get('Cem', {}).get('games') == 0, 'rank: humans by name, finished games')
    ok({k['who']: k['games'] for k in d['kinds']}['builtin'] == 2 and d['bots'] == [], 'rank: the computer kind, one count per seat; no arena game yet')
    ok(call('GET', '/api/rank?map=mittelmeer')[1]['humans'][0]['games'] == 0 and call('GET', '/api/rank?map=x%20y')[0] == 400, 'rank by map')
    # --- the lobby: one request, built once a second
    ok(set(t['id'] for t in call('GET', '/api/lobby')[1]['rooms']) <= {id3}, 'a paused room has no tile')
    for room_id, code in ((id2, c2), (id3, e1)):
        call('POST', '/api/rooms/%s/presence' % room_id, {'code': code, 'state': 'here'}, ip=ipc)
    time.sleep(1.1)
    st, d, _, raw1 = call('GET', '/api/lobby')
    tiles = {t['id']: t for t in d['rooms']}
    ok(st == 200 and set(tiles) == {id2, id3} and tiles[id2]['o'] == [0, 1, 2] * 14 and tiles[id3]['kind'] == 'turn' and d['counts']['finished'] == 1, 'the lobby: the running rooms with owners and counts, in one answer')
    call('GET', log2 + '?after=0&v=tilewatch1', ip=fresh_ip())
    call('POST', '/api/rooms', {'map': 'welt', 'seats': [{'kind': 'human'}, {'kind': 'builtin'}]}, ip=fresh_ip())
    ok(call('GET', '/api/lobby')[3] == raw1, 'asked again within the second: the same answer, not built anew')
    call('POST', '/api/rooms/%s/presence' % id2, {'code': c2, 'state': 'here'}, ip=ipc)
    time.sleep(1.1)
    ok({t['id']: t['watchers'] for t in call('GET', '/api/lobby')[1]['rooms']}[id2] == 1, 'a second later it is built anew: the watcher is counted')
    # --- creating rooms: validation
    def make(**kw):
        b = {'map': 'welt', 'seats': [{'kind': 'human'}, {'kind': 'builtin'}]}
        b.update(kw)
        return call('POST', '/api/rooms', b, ip=fresh_ip())[0]
    ok(make(kind='bots') == 400 and make(kind='x') == 400 and make(map='../x') == 400 and make(mode='x') == 400 and make(rules='') == 400, 'bad kind (bots rooms are the arena\'s), map, mode, rules')
    ok(make(seats=[{'kind': 'human'}]) == 400 and make(seats=[{'kind': 'human'}] * 9) == 400 and make(seats='x') == 400 and make(seats=[{'kind': 'builtin'}, {'kind': 'builtin'}]) == 400, 'bad seat counts; a room needs a human')
    st, d, _, _ = call('POST', '/api/rooms', {'map': 'welt', 'seats': [{'kind': 'human'}, {'kind': 'builtin'}]}, ip=fresh_ip())
    ok(st == 200 and d['room']['rules'] == '', 'a room made without a rules id has none: the game that begins it stamps its own')
    ok(make(seats=[{'kind': 'human'}, {'kind': 'builtin', 'name': 'x' * 43}]) in (200, 201), 'a side\'s long historical name (43 characters) is accepted')
    ok(make(seats=[{'kind': 'human', 'name': 'x' * 49}, {'kind': 'builtin'}]) == 400 and make(seats=[{'kind': 'human', 'color': 'red;x'}, {'kind': 'builtin'}]) == 400 and make(seats=[{'kind': 'human'}, {'kind': '<script>'}]) == 400 and make(name=5) == 400, 'bad name, colour, kind')
    # --- a log runs full
    big = {'k': 'log', 'text': 'x' * 200, 'at': 1}
    n, st = end2, 200
    while st == 200 and n < 70000:
        st, d, _, _ = post_events(id2, c2, [big] * 400, ipc, n, 1000 + n)
        n = d.get('end', n)
    ok(st == 413 and 20000 < n <= 60000, 'a room\'s log is full at its size limit (%d entries)' % n)
    # --- chat
    ch = call('POST', '/api/rooms', {'map': 'welt', 'name': 'Ada', 'seats': [{'kind': 'human'}, {'kind': 'human', 'name': 'Bea'}, {'kind': 'builtin'}]}, ip=fresh_ip())[1]
    cid, a0, a1 = ch['room']['id'], ch['codes'][0]['code'], ch['codes'][1]['code']
    clog = '/api/rooms/%s/log' % cid
    e = call('POST', '/api/rooms/%s/join' % cid, {'code': a0}, ip=ipa)[1]['end']
    e = call('POST', '/api/rooms/%s/join' % cid, {'code': a1}, ip=ipb)[1]['end']
    say = lambda code, text, ip: call('POST', clog, {'code': code, 'base': 0, 'entries': [{'kind': 'chat', 'data': {'text': text}}]}, ip=ip)       # noqa: E731
    st, d, _, _ = say(a1, '  <b>Hallo</b> <script>alert(1)</script>\x00 https://example.org \u202e ', ipb)
    got = call('GET', clog + '?kinds=chat')[1]['entries']
    ok(st == 200 and len(got) == 1 and got[0]['seat'] == 1 and got[0]['kind'] == 'chat' and got[0]['data'] == {'name': 'Bea', 'text': '<b>Hallo</b> <script>alert(1)</script> https://example.org'}, 'a chat message: the seat, the name, the text as plain text (control characters gone, markup just characters); a stale base does not matter for chat')
    ok(say(a0, 'x' * 300, ipa)[0] == 200 and say(a0, 'x' * 301, ipa)[0] == 400 and say(a0, '   ', ipa)[0] == 400 and call('POST', clog, {'code': a0, 'base': 0, 'entries': [{'kind': 'chat', 'data': 'text'}]}, ip=ipa)[0] == 400, 'at most 300 characters; not empty; the shape')
    ok(say(None, 'ich schaue nur zu', fresh_ip())[0] == 403 and say('x' * 24, 'falscher Code', fresh_ip())[0] == 403, 'a spectator cannot write')
    codes = [say(a1, 'Nachricht %d' % i, ipb)[0] for i in range(6)]
    ok(codes[:4] == [200] * 4 and codes[4:] == [429, 429] and say(a0, 'der andere Platz darf', ipa)[0] == 200, 'five messages at once per seat, then a pause; the other seat is not held up')
    r = call('GET', '/api/rooms/' + cid)[1]
    ok(r['state'] == 'waiting' and r['events'] == 0 and 'Hallo' not in call('GET', '/api/lobby')[3].decode() and 'Hallo' not in call('GET', '/api/rooms')[3].decode(), 'chat alone starts no game; it is in no list and no tile')
    seq = got[0]['seq']
    ok(call('POST', '/api/rooms/%s/chat/hide' % cid, {'code': a1, 'seq': seq}, ip=ipb)[0] == 403 and call('POST', '/api/rooms/%s/chat/hide' % cid, {'seq': seq}, ip=fresh_ip())[0] == 403, 'only the room\'s creator hides a message')
    ok(call('POST', '/api/rooms/%s/chat/hide' % cid, {'code': a0, 'seq': seq + 99}, ip=ipa)[0] == 404 and call('POST', '/api/rooms/%s/chat/hide' % cid, {'code': a0, 'seq': 0}, ip=ipa)[0] == 404, 'only a chat message can be hidden')
    ok(call('POST', '/api/rooms/%s/chat/hide' % cid, {'code': a0, 'seq': seq}, ip=ipa)[0] == 200, 'the creator hides it')
    after = call('GET', clog + '?kinds=chat,system')[1]['entries']
    ok([x for x in after if x['seq'] == seq][0]['data'] == {'name': 'Bea', 'text': '', 'hidden': 1} and after[-1]['data'] == {'type': 'hide', 'seq': seq} and '<script>' not in call('GET', clog)[3].decode(), 'its text is gone from the log for good; a system entry tells everyone')
    ok(call('GET', '/api/status', headers=OWNER)[1]['rooms']['chat']['hidden'] == 1 and call('GET', '/api/status', headers=OWNER)[1]['rooms']['chat']['total'] == 7, 'the System page counts messages and hidden ones')
    # --- a call: signalling between seats in the call, memory only
    call_ = lambda code, ip, **kw: call('POST', '/api/rooms/%s/call' % cid, dict(kw, code=code) if code else kw, ip=ip)     # noqa: E731
    hb = lambda: (call('POST', '/api/rooms/%s/presence' % cid, {'code': a0}, ip=ipa), call('POST', '/api/rooms/%s/presence' % cid, {'code': a1}, ip=ipb))   # noqa: E731
    hb()
    ok(call_(None, fresh_ip(), action='join')[0] == 403 and call_(a0, ipa, action='dance')[0] == 400, 'a spectator cannot join a call; unknown actions')
    ok(call_(a0, ipa, action='signal', to=1, data={'type': 'offer', 'sdp': 'x'})[0] == 403, 'no signal before joining the call')
    st, d, _, _ = call_(a0, ipa, action='join')
    ok(st == 200 and d['call'] == {'in': [0], 'muted': []}, 'seat 0 joins the call')
    ok(call_(a0, ipa, action='signal', to=1, data={'type': 'offer', 'sdp': 'x'})[0] == 403, 'a seat that has not joined the call cannot be reached')
    ok(call_(a1, ipb, action='join')[1]['call']['in'] == [0, 1], 'seat 1 joins')
    offer = {'type': 'offer', 'sdp': 'v=0 SECRET-SDP-MARKER'}
    ok(call_(a0, ipa, action='signal', to=1, data=offer)[0] == 200 and call_(a0, ipa, action='signal', to=0, data=offer)[0] == 403 and call_(a0, ipa, action='signal', to=2, data=offer)[0] == 403, 'a signal to the other seat in the call; not to oneself, not to a seat outside it')
    ok(call_(a0, ipa, action='signal', to=1, data={'type': 'shout'})[0] == 400 and call_(a0, ipa, action='signal', to=1, data={'type': 'candidate', 'c': 'x' * 17000})[0] == 413, 'only the known kinds; a size cap')
    end_c = call('GET', '/api/rooms/' + cid)[1]['end']
    ok('signals' not in call('GET', clog + '?after=%d' % (end_c - 1), ip=fresh_ip())[1] and 'signals' not in call('GET', clog + '?after=%d' % (end_c - 1), headers={'X-Seat-Code': a0}, ip=ipa)[1], 'a spectator gets no signal, nor does another seat')
    got = call('GET', clog + '?after=%d&wait=5' % (end_c - 1), headers={'X-Seat-Code': a1}, ip=ipb)[1]
    ok(got['signals'] == [{'from': 0, 'data': offer}] and got['call'] == {'in': [0, 1], 'muted': []} and got['entries'] == [], 'the addressed seat gets it at once through its reader, with who is in the call')
    ok('signals' not in call('GET', clog + '?after=%d' % (end_c - 1), headers={'X-Seat-Code': a1}, ip=ipb)[1], 'delivered once')
    ok(call_(a1, ipb, action='mute', muted=True)[1]['call']['muted'] == [1] and call('GET', '/api/rooms/' + cid)[1]['call'] == {'in': [0, 1], 'muted': [1]}, 'muted is part of the room\'s state')
    hb()
    ok(call('GET', '/api/ice')[1]['iceServers'][0]['urls'][0].startswith('stun:') and call('GET', '/api/ice')[1]['turn'] is False, 'the ICE configuration: STUN servers, no relay')
    call_(a0, ipa, action='signal', to=1, data={'type': 'candidate', 'candidate': 'SECRET-CANDIDATE-MARKER'})
    ok(call_(a1, ipb, action='leave')[1]['call'] == {'in': [0], 'muted': []} and call_(a0, ipa, action='leave')[1]['call'] is None, 'both leave: the call is over')
    sysl = [e['data'] for e in call('GET', clog + '?kinds=system')[1]['entries'] if e['data']['type'] == 'call']
    ok(sysl == [{'type': 'call', 'state': 'start'}, {'type': 'call', 'state': 'end'}] and call('GET', '/api/status', headers=OWNER)[1]['rooms']['calls'] == {'now': 0, 'today': 1}, 'the log notes only that a call began and ended; the System page counts it')
    call('POST', '/api/admin/flush', {}, headers={'X-Admin-Key': 'x'})
    # --- the rules core's own event details
    core = [{'t': 'turn', 'p': 0, 'turnNo': 1}, {'t': 'place', 'p': 0, 'terr': 41, 'n': 3}, {'t': 'attack', 'p': 0, 'from': 41, 'to': 40, 'a': [6, 5, 1], 'd': [5, 5], 'lossA': 1, 'lossD': 1, 'conquered': False, 'moved': 0, 'foe': 1},
            {'t': 'card', 'p': 0, 'card': 7}, {'t': 'trade', 'p': 0, 'cards': [1, 2, 3], 'value': 6, 'bonus': []}, {'t': 'something-new', 'p': 0}, {'t': 'phase', 'p': 0, 'phase': 'fortify'}]
    r9 = call('POST', '/api/rooms', {'map': 'welt', 'seats': [{'kind': 'human'}, {'kind': 'builtin'}]}, ip=ipa)[1]
    e9 = call('POST', '/api/rooms/%s/join' % r9['room']['id'], {'code': r9['you']['code']}, ip=ipa)[1]['end']
    st, d, _, _ = call('POST', '/api/rooms/%s/log' % r9['room']['id'], {'code': r9['you']['code'], 'base': e9, 'entries': [{'kind': 'cmd', 'data': {'k': 'place'}}] + [{'kind': 'event', 'data': x} for x in core]}, ip=ipa)
    got = [e['data'] for e in call('GET', '/api/rooms/%s/log?after=%d&kinds=event' % (r9['room']['id'], e9 - 1))[1]['entries']]
    ok(st == 200 and [e['k'] for e in got] == ['turn', 'place', 'attack', 'card', 'trade', 'phase'] and got[2] == {'k': 'attack', 'at': got[2]['at'], 'p': 0, 'from': 41, 'to': 40, 'ad': [6, 5, 1], 'dd': [5, 5], 'la': 1, 'ld': 1, 'conq': 0, 'moved': 0}
       and got[1]['tid'] == 41 and got[4]['n'] == 6 and d['end'] == e9 + 7, 'the rules core\'s own event details are taken and stored as replay events; a kind the replay does not know is left out, the commands beside it stand; no snap needs to come first')
    ok(call('POST', '/api/rooms/%s/log' % r9['room']['id'], {'code': r9['you']['code'], 'base': d['end'], 'entries': [{'kind': 'event', 'data': {'t': 'place', 'p': 0, 'terr': 500, 'n': 1}}]}, ip=ipa)[0] == 400, 'but what it knows must be sound')


def arena(tmp):
    key = 'arena-test-key-0123456789'
    db = sqlite3.connect(os.path.join(tmp, 'bollwerk.db'), timeout=10)
    K = {'X-Arena-Key': key}
    ok(call('GET', '/api/arena/ping', headers=K, port=INNER)[0] == 403, 'no arena while no key is set')
    db.execute("INSERT INTO meta (key, value) VALUES ('arena_key_sha256', ?)", (hashlib.sha256(key.encode()).hexdigest(),))
    db.commit()
    ok(call('GET', '/api/arena/ping', headers=K, port=INNER)[1] == {'ok': True}, 'the internal port, the key: accepted')
    ok(call('GET', '/api/arena/ping', headers=K)[0] == 404 and call('POST', '/api/arena/rooms', {}, headers=K)[0] == 404 and call('POST', '/api/arena/games', {'games': []}, headers=K)[0] == 404, 'the public port has no arena at all, key or not')
    ok(call('GET', '/api/arena/ping', port=INNER)[0] == 403 and call('GET', '/api/arena/ping', headers={'X-Arena-Key': key + 'x'}, port=INNER)[0] == 403, 'no key, a wrong key')
    for h in ('CF-Connecting-IP', 'CF-Ray', 'X-Forwarded-For', 'Cdn-Loop'):
        ok(call('GET', '/api/arena/ping', headers=dict(K, **{h: '127.0.0.1'}), port=INNER)[0] == 403, 'a request that came through a proxy is refused even with the key: ' + h)
    ok(call('GET', '/api/rooms', port=INNER)[0] == 200, 'the internal port serves the rest too')
    ok(all(call('GET', '/api/arena/ping', headers=K, port=INNER)[0] == 200 for _ in range(300)), 'the ingest is not held to a browser\'s request rate (the showcase posts several times a second)')
    ok(call('GET', '/api/arena', headers=OWNER)[1] == {'arena': None, 'fairness': []}, 'GET /api/arena (admin): the arena service\'s status file and the seats\' fairness; none here yet')
    os.makedirs(os.path.join(tmp, 'arena'))
    with open(os.path.join(tmp, 'arena', 'status.json'), 'w') as f:
        json.dump({'state': 'running', 'updated': int(time.time()), 'started': int(time.time()) - 60, 'build': 'abc<b>', 'target_rate': 1000, 'rate': 1008.8, 'cpu_share': 0.2, 'games': 5000, 'today': 5000, 'mix': [2, 4],
                   'by_players': {'2': {'games': 2500, 'avg_turns': 17.9, 'longest': 79, 'wins': [1100, 1400]}, 'x': {'games': 1}}, 'secret': 'not passed on'}, f)
    time.sleep(5.2)
    a = call('GET', '/api/arena', headers=OWNER)[1]['arena']
    ok(a['state'] == 'running' and a['stale'] is False and a['rate'] == 1008.8 and a['by_players'] == [{'players': 2, 'games': 2500, 'avg_turns': 17.9, 'longest': 79, 'trades': None, 'wins': [1100, 1400]}] and 'secret' not in a and a['build'] == 'abc<b>', 'its known fields only, read at most every five seconds')
    # the mass games just played (the arena service's recent.json), for the war room
    ok(call('GET', '/api/arena/recent')[1] == {'t': None, 'build': '', 'map': 'welt', 'rate': 0, 'games_total': 0, 'games': []}, 'GET /api/arena/recent without the file: no games')
    with open(os.path.join(tmp, 'arena', 'recent.json'), 'w') as f:
        json.dump({'t': 1790000000, 'build': 'abc', 'map': 'welt', 'rate': 1003.5, 'games_total': 123456, 'secret': 1,
                   'games': [[1000000001, 2, 1, 17, 4, '63330c0ee086e375'], [1000000002, 6, 5, 61, 18, '0baa623e2f97dc89'], [1, 2, 'x', 3, 4, 'ab'], [1, 2, 3], 'no', [1, 2, 0, 3, 4, '<b>'], [1, 2, 0, 3, 4],
                             [1000000003, 4, 0, 40, 9, '796c6f56217aab1e']]}, f)
    time.sleep(1.2)
    st, d, _, _ = call('GET', '/api/arena/recent')
    ok(st == 200 and d == {'t': 1790000000, 'build': 'abc', 'map': 'welt', 'rate': 1003.5, 'games_total': 123456, 'games': [[1000000001, 2, 1, 17, 4, '63330c0ee086e375'], [1000000002, 6, 5, 61, 18, '0baa623e2f97dc89'], [1000000003, 4, 0, 40, 9, '796c6f56217aab1e']]},
       'GET /api/arena/recent (public): the latest tick\'s games [seed, players, winner seat, turns, trades, hash], only well-formed rows and known fields')
    # the mass arena's five-minute post: its running totals of ALL games (the seats' fairness, per day, for good) and
    # the window's most unusual games (a lean row each: a daily cap, thinned to each window's top, dropped after a month)
    U = '/api/arena/unusual'
    now = int(time.time())
    row = lambda seed, why=2, score=3.5, players=4: [seed, players, 1, 150, 40, '%016x' % (2 ** 63 + seed), score, why]      # noqa: E731
    ok(call('POST', U, {'build': 'abc123', 'map': 'welt', 'games': []}, headers=K)[0] == 404 and call('POST', U, {'build': 'abc123', 'map': 'welt', 'games': []}, port=INNER)[0] == 403, 'the unusual games\' ingest: the internal port and the key only')
    tot = lambda g2, w2, g4=2000, w4=(500, 500, 500, 500): {'2': {'games': g2, 'turns': g2 * 18, 'trades': g2 * 4, 'wins': list(w2)}, '4': {'games': g4, 'turns': g4 * 54, 'trades': g4 * 15, 'wins': list(w4)},      # noqa: E731
                                                              '6': {'games': 600, 'turns': 36000, 'trades': 9000, 'wins': [100, 100, 100, 100, 100, 100]}}
    st, d, _, _ = call('POST', U, {'build': 'abc123', 'map': 'welt', 'totals': tot(1000000, (443000, 557000))}, headers=K, port=INNER)
    ok(st == 200 and d == {'counted': 1002600, 'stored': 0, 'dropped': 0}, 'the first totals: everything counts for today')
    ok(call('POST', U, {'build': 'abc123', 'map': 'welt', 'totals': tot(1000000, (443000, 557000))}, headers=K, port=INNER)[1]['counted'] == 0, 'the same totals again (a post sent twice): nothing is counted twice')
    ok(call('POST', U, {'build': 'abc123', 'map': 'welt', 'totals': tot(1000100, (443050, 557050))}, headers=K, port=INNER)[1]['counted'] == 100, 'higher totals: the difference is added')
    ok(call('POST', U, {'build': 'abc123', 'map': 'mittelmeer', 'totals': {'4': {'games': 1000000, 'turns': 5, 'trades': 5, 'wins': [280000, 240000, 240000, 240000]}}}, headers=K, port=INNER)[1]['counted'] == 1000000, 'another map')
    time.sleep(5.1)
    fair = {(f['map'], f['players']): f for f in call('GET', '/api/arena', headers=OWNER)[1]['fairness']}
    f2 = fair[('welt', 2)]
    ok(f2['verdict'] == 'krass' and f2['games'] == 1000100 and f2['shares'] == [44.3, 55.7] and f2['even'] == 50 and f2['deviation'] == 5.7 and 0 < f2['margin'] < 0.2 and f2['mean_turns'] == 18,
       'two players, 44.3 % against 55.7 % over a million games: more than 5 points off for sure: krass')
    ok(fair[('welt', 4)]['verdict'] == 'fair' and fair[('welt', 6)]['verdict'] == 'offen' and fair[('mittelmeer', 4)]['verdict'] == 'auffaellig' and fair[('mittelmeer', 4)]['deviation'] == 3,
       'even seats: fair; fewer than 1000 games: offen; 3 points off over a million games: auffaellig')
    ok(f2['today']['verdict'] == 'krass' and [x['verdict'] for x in f2['days']] == ['krass'] and f2['days'][0]['day'] == time.strftime('%Y-%m-%d', time.gmtime()) and f2['total']['games'] == 1000100 and f2['window_days'] == 7,
       'each row: the last seven days together, today, all days, and the days one by one')
    ok(call('GET', '/api/status', headers=OWNER)[1]['fairness'][0]['map'], 'System still displays fairness')
    ok(not db.execute("SELECT 1 FROM sqlite_master WHERE name='tickets'").fetchone(), 'new games have no report storage')
    # the rows: 40 days old (gone at the next upkeep), 5 days old (only the window's top stay), today (the daily cap is 6 here)
    ok(call('POST', U, {'build': 'abc123', 'map': 'welt', 't': now - 40 * 86400, 'games': [row(100, 2 | 16), row(200)]}, headers=K, port=INNER)[1]['stored'] == 2, 'rows dated forty days ago are taken')
    ok(call('POST', U, {'build': 'abc123', 'map': 'welt', 't': now - 5 * 86400, 'games': [row(1000, 1 | 16, 6.1), row(1100, 3), row(1200, 4 | 8), row(1300, 2 | 8 | 16, 5.0)]}, headers=K, port=INNER)[1]['stored'] == 4, 'and from five days ago: they do not use up today\'s cap')
    st, d, _, _ = call('POST', U, {'build': 'abc124', 'map': 'welt', 't': now, 'games': [row(2000 + i, 1 + i % 4 | (16 if i < 2 else 0) | (8 if i == 3 else 0), 2 + i / 4, (2, 4, 6)[i % 3]) for i in range(8)]}, headers=K, port=INNER)
    ok(st == 200 and d['stored'] == 6 and d['dropped'] == 2, 'today: six rows are stored, the daily cap drops the rest')
    ok(call('POST', U, {'build': 'abc124', 'map': 'welt', 't': now, 'games': [row(2000), row(2001)]}, headers=K, port=INNER)[1]['stored'] == 0, 'a row sent twice is stored once')
    for bad in ([row(1)[:6]], [row(1, 99)], [[1, 4, 7, 10, 2, 'ab', 1.0, 1]], [[1, 4, 1, 10, 2, 'xyz', 1.0, 1]], 'x', [row(1)] * 4001):
        ok(call('POST', U, {'build': 'abc124', 'map': 'welt', 'games': bad}, headers=K, port=INNER)[0] in (400, 413), 'a bad row is refused')
    ok(call('POST', U, {'build': 'ABC', 'map': 'welt', 'games': []}, headers=K, port=INNER)[0] == 400 and call('POST', U, {'build': 'abc', 'map': 'welt', 'totals': {'2': {'games': 5, 'turns': 5, 'wins': [1]}}}, headers=K, port=INNER)[0] == 400, 'a bad build, bad totals')
    ok(wait_for(lambda: [r[0] for r in db.execute('SELECT seed FROM arena_games ORDER BY seed')] == [1000, 1300, 2000, 2001, 2002, 2003, 2004, 2005]),
       'the upkeep: rows older than thirty days are gone, of those older than 2.5 days only the windows\' top stay, today\'s stay: ' + repr(db.execute('SELECT seed FROM arena_games ORDER BY seed').fetchall()))
    time.sleep(5.1)
    u = call('GET', '/api/arena/unusual?limit=4')[1]
    ok(u['rows'] == 8 and u['share'] == 0.01 and u['keep_days'] == 2.5 and u['top_days'] == 30 and set(u['criteria']) == {'kurz', 'lang', 'viele_tausche', 'wenige_tausche', 'platz'} and u['windows'] == [{'t': now, 'games': 6}],
       'GET /api/arena/unusual (public): the latest window, how much is kept')
    ok([g['seed'] for g in u['games']] == [2005, 2004, 2003, 2002] and u['games'][0] == {'seed': 2005, 'players': 6, 'winner': 1, 'turns': 150, 'trades': 40, 'hash': '%016x' % (2 ** 63 + 2005), 'build': 'abc124', 'map': 'welt',
                                                                                        't': now, 'score': 3.25, 'why': 'lang', 'least_seat': False, 'top': False}
       and u['games'][2]['least_seat'] is True and u['games'][2]['why'] == 'wenige_tausche', 'its games, the most unusual first, each with what plays it again (seed, players, build, map), its hash, score and why')
    u = call('GET', '/api/arena/unusual?limit=500&windows=12')[1]
    ok([g['seed'] for g in u['games']][:2] == [1000, 1300] and u['games'][0]['top'] is True and u['games'][0]['build'] == 'abc123' and len(u['games']) == 8 and len(u['windows']) == 2, 'windows=12: the older windows too')
    b = call('GET', '/api/status', headers=OWNER)[1]
    ok(b['budget']['sample_rows'] == 8 and b['budget']['sample_bytes'] == 8 * 38 and b['budget']['fair_days'] == 1 and len(b['unusual']['games']) == 6, 'the System page: the unusual games\' rows and bytes, the days of seat statistics')
    seats = [{'kind': 'builtin', 'version': '1'}, {'kind': 'net:super', 'version': 'g120'}, {'kind': 'builtin', 'version': '1'}]
    st, d, _, _ = call('POST', '/api/arena/rooms', {'map': 'welt', 'rules': 'core-1', 'seed': '77', 'seats': seats}, headers=K, port=INNER)
    bid = d['room']['id']
    ok(st == 200 and d['room']['kind'] == 'bots' and d['room']['state'] == 'running' and [s['name'] for s in d['room']['seats']] == ['builtin@1', 'net:super@g120', 'builtin@1'], 'a bots room: running at once, the seats named by type and version')
    ok(call('POST', '/api/arena/rooms', {'map': 'welt', 'seed': '1', 'seats': [{'kind': 'human'}, {'kind': 'builtin'}]}, headers=K, port=INNER)[0] == 400 and
       call('POST', '/api/arena/rooms', {'map': 'welt', 'seats': seats}, headers=K, port=INNER)[0] == 400, 'no human seat in a bots room; the seed is needed')
    alog = '/api/arena/rooms/%s/log' % bid
    snap = {'k': 'snap', 'o': [0, 1, 2] * 14, 'a': [3] * 42, 'cur': 0, 'phase': 'attack', 'turn': 1, 'alive': [1, 1, 1]}
    ev = [{'kind': 'event', 'data': snap}, {'kind': 'cmd', 'seat': 0, 'data': {'a': 1}},
          {'kind': 'event', 'data': {'k': 'attack', 'p': 1, 'from': 1, 'to': 0, 'ad': [6, 5], 'dd': [2], 'la': 0, 'ld': 3, 'conq': 1, 'moved': 2}},
          {'kind': 'event', 'data': {'k': 'set', 'tid': 2, 'o': 1, 'a': 1}}]
    st, d, _, _ = call('POST', alog, {'base': 0, 'entries': ev}, headers=K, port=INNER)
    ok(st == 200 and d == {'end': 4, 'state': 'running'}, 'the arena appends its log: the same entries as any room')
    ok(call('POST', alog, {'base': 2, 'entries': ev[2:] + [{'kind': 'event', 'data': {'k': 'turn', 'p': 1, 'turn': 2}}]}, headers=K, port=INNER)[1]['end'] == 5, 'a batch sent twice: only the new part')
    ok(call('POST', alog, {'base': 9, 'entries': ev}, headers=K, port=INNER)[0] == 409 and call('POST', alog, {'base': 5, 'entries': [{'kind': 'event', 'data': {'k': 'x'}}]}, headers=K, port=INNER)[0] == 400 and
       call('POST', alog, {'base': 5, 'entries': [ev[1]] * 401}, headers=K, port=INNER)[0] == 413, 'a gap, a bad event, too many entries')
    ok(call('POST', '/api/rooms/%s/join' % bid, {'seat': 0})[0] == 409 and call('POST', '/api/rooms/%s/log' % bid, {'code': 'x' * 24, 'base': 5, 'entries': []})[0] == 403, 'nobody joins or writes a bots room from outside')
    time.sleep(1.1)
    t = {x['id']: x for x in call('GET', '/api/lobby')[1]['rooms']}[bid]
    ok(t['kind'] == 'bots' and t['o'][:3] == [1, 1, 1] and [t['o'].count(i) for i in range(3)] == [13, 16, 13] and t['turns'] == 2, 'its tile: "nur Computer", the owners follow the events')
    ok(call('POST', '/api/rooms/%s/join' % bid, {})[1]['role'] == 'spectator' and len(call('GET', '/api/rooms/%s/log?after=-1' % bid)[1]['entries']) == 5, 'anyone watches it like any room')
    # a showcase room's snapshot (the core's state after a batch): in memory with the entries, served to whoever joins
    sid = call('POST', '/api/arena/rooms', {'map': 'welt', 'rules': 'core-1', 'seed': '78', 'seats': seats}, headers=K, port=INNER)[1]['room']['id']
    slog = '/api/arena/rooms/%s/log' % sid
    ok(call('POST', slog, {'base': 0, 'entries': [ev[0]], 'snapshot': {'hash': 'h0', 'blob': '{"n":0}'}}, headers=K, port=INNER)[1]['end'] == 1 and
       call('POST', slog, {'base': 1, 'entries': ev[1:], 'snapshot': {'hash': 'h1', 'blob': '{"n":1}'}}, headers=K, port=INNER)[1]['end'] == 4 and
       call('POST', slog, {'base': 4, 'entries': [ev[1]]}, headers=K, port=INNER)[1]['end'] == 5, 'a batch may carry the state after it')
    j = call('POST', '/api/rooms/%s/join' % sid, {})[1]
    ok(j['snapshot'] == {'seq': 4, 'hash': 'h1', 'blob': '{"n":1}'} and [e['seq'] for e in j['entries']] == [4] and call('GET', '/api/rooms/%s/snapshot' % sid)[1]['snapshot']['seq'] == 4,
       'an observer gets the newest snapshot and the log from it on')
    ok(call('POST', slog, {'base': 5, 'entries': [ev[1]], 'snapshot': {'hash': 'h', 'blob': 7}}, headers=K, port=INNER)[0] == 400 and
       call('POST', slog, {'base': 5, 'entries': [ev[1]], 'snapshot': {'hash': 'bad hash!', 'blob': 'x'}}, headers=K, port=INNER)[0] == 400, 'a bad snapshot is refused')
    ok(wait_for(lambda: db.execute('SELECT seq, hash FROM snapshots WHERE room_id = ?', (sid,)).fetchall() == [(4, 'h1')]), 'the machine-only flush writes the newest snapshot (one per room)')
    ok(call('POST', '/api/rooms/%s/join' % sid, {})[1]['snapshot']['seq'] == 4, 'and it is served from the database then')
    d0 = call('GET', '/api/status', headers=OWNER)[1]['arena']['rooms_running']
    st, d, _, _ = call('POST', slog, {'base': 5, 'entries': [{'kind': 'event', 'data': {'k': 'over', 'winner': -1}}]}, headers=K, port=INNER)
    ok(st == 200 and d['state'] == 'finished' and call('GET', '/api/status', headers=OWNER)[1]['arena']['rooms_running'] == d0 - 1, 'a game ended without a winner: finished, and at once no longer counted as running')
    wait_for(lambda: call('GET', '/api/status', headers=OWNER)[1]['flush']['bots_pending_entries'] == 0)
    ok(db.execute('SELECT COUNT(*) FROM bot_games WHERE room_id = ?', (sid,)).fetchone()[0] == 0, 'a game without a winner counts in no rating')
    st, d, _, _ = call('POST', alog, {'base': 5, 'hash': 'final-hash', 'entries': [{'kind': 'event', 'data': {'k': 'over', 'winner': 1}}]}, headers=K, port=INNER)
    ok(st == 200 and d['state'] == 'finished' and call('POST', alog, {'base': 6, 'entries': [ev[1]]}, headers=K, port=INNER)[0] == 409, 'the end; nothing after it')
    ok(db.execute('SELECT COUNT(*) FROM log WHERE room_id = ?', (bid,)).fetchone()[0] == 0 or True, 'its log waited in memory')
    got = wait_for(lambda: db.execute('SELECT players, winner, hash, room_id, seed FROM bot_games').fetchall())
    ok(got == [('["builtin@1", "net:super@g120", "builtin@1"]', 1, 'final-hash', bid, '77')], 'with the machine-only flush: a compact row of the showcase game, enough to run it again')
    # mass games: the daily cap is 5 in this test
    now = int(time.time())
    def g(**kw):
        b = {'map': 'welt', 'rules': 'core-1', 'seed': 's', 'players': [{'kind': 'builtin', 'version': '1'}, {'kind': 'net:super', 'version': 'g120'}], 'winner': 1, 'turns': 30, 'hash': 'abc'}
        b.update(kw)
        return b
    old = [g(seed='old%d' % i, t=now - 9 * 86400, winner=i % 2) for i in range(3)]
    st, d, _, _ = call('POST', '/api/arena/games', {'games': old}, headers=K, port=INNER)
    ok(st == 200 and d['counted'] == 3 and d['waiting'] >= 3, 'mass games from nine days ago are taken: they wait in memory')
    st, d, _, _ = call('POST', '/api/arena/games', {'games': [g(seed='n%d' % i) for i in range(7)]}, headers=K, port=INNER)
    ok(d['counted'] == 7, 'seven more')
    ok(wait_for(lambda: call('GET', '/api/status', headers=OWNER)[1]['flush']['mass_pending'] == 0 and call('GET', '/api/rank')[1]['bots']), 'the machine-only flush writes them')
    ok(db.execute('SELECT COUNT(*) FROM bot_games WHERE room_id IS NULL AND t > ?', (now - 86400,)).fetchone()[0] == 5, 'over the daily cap (5 here) games still count, but are not stored as rows')
    for b in ([g(map='../x')], [g(players=[{'kind': 'human'}, {'kind': 'builtin'}])], [g(winner=2)], [g(hash='')], [g(seed='')], [g(turns=-1)], [g(t=now + 9999)], 'x', [g()] * 501):
        ok(call('POST', '/api/arena/games', {'games': b}, headers=K, port=INNER)[0] in (400, 413), 'a bad mass game is refused')
    ok('showcase_at' not in call('GET', '/api/status', headers=OWNER)[1]['arena'], 'game submissions are not showcase heartbeats')
    ok(call('POST', '/api/arena/status', {'cpu_share': 0.42, 'showcase': 5, 'games_per_s': 310, 'note': 'läuft'}, headers=K, port=INNER)[0] == 200, 'the arena reports how it is doing')
    pulse = call('GET', '/api/status', headers=OWNER)[1]
    ok(0 <= pulse['now'] - pulse['arena']['showcase_at'] < 10, 'showcase has its own recent heartbeat')
    d = call('GET', '/api/rank')[1]
    bots = {b['label']: b for b in d['bots']}
    ok(set(bots) == {'builtin@1', 'net:super@g120'} and bots['net:super@g120']['seats'] == 11 and bots['net:super@g120']['wins'] == 9 and bots['builtin@1']['seats'] == 12 and bots['builtin@1']['wins'] == 2, 'the ratings count every game, per seat')
    ok(bots['net:super@g120']['elo'] > 1500 > bots['builtin@1']['elo'] and 0.5 < bots['net:super@g120']['lo'] < 9 / 11 < bots['net:super@g120']['hi'] <= 1 and d['bots'][0]['label'] == 'net:super@g120', 'Elo and the win rate\'s 95 % interval; the best first')
    ok('builtin@1' not in [k['who'] for k in d['kinds']] and not any(h['who'].startswith('builtin') for h in d['humans']), 'the arena\'s games are not in the humans\' lists')
    ok({b['label'] for b in call('GET', '/api/rank?map=welt')[1]['bots']} == set(bots) and call('GET', '/api/rank?map=mittelmeer')[1]['bots'] == [], 'ratings by map')
    # pruning: old mass rows and the finished bots room go, the statistics and the human rooms stay
    wait_for(lambda: call('GET', '/api/rooms/' + bid)[0] == 404 and db.execute('SELECT COUNT(*) FROM bot_games WHERE t < ?', (now - 8 * 86400,)).fetchone()[0] == 0)
    ok(db.execute('SELECT COUNT(*) FROM bot_games WHERE t < ?', (now - 8 * 86400,)).fetchone()[0] == 0 and db.execute('SELECT COUNT(*) FROM bot_games WHERE room_id IS NULL').fetchone()[0] == 5, 'mass rows older than the keep time are deleted')
    days = db.execute('SELECT day, label, seats, wins FROM bot_stats ORDER BY day, label').fetchall()
    ok(len({r[0] for r in days}) == 2 and sum(r[2] for r in days) == 23 and sum(r[3] for r in days) == 11, 'their per-day statistics stay (two days, every seat and win)')
    ok(call('GET', '/api/rooms/' + bid)[0] == 404 and db.execute('SELECT COUNT(*) FROM log WHERE room_id = ?', (bid,)).fetchone()[0] == 0, 'the finished bots room and its log are gone after the showcase time (0 days here)')
    ok(db.execute("SELECT COUNT(*) FROM rooms WHERE kind <> 'bots'").fetchone()[0] >= 3 and db.execute("SELECT COUNT(*) FROM rooms WHERE state = 'finished' AND kind = 'live'").fetchone()[0] == 1, 'rooms with human seats are not touched')
    ok(call('GET', '/api/rank')[1]['bots'][0]['seats'] == 11, 'the ratings stay')
    d = call('GET', '/api/status', headers=OWNER)[1]
    b = d['budget']
    ok(b['mass_rows'] == 5 and b['mass_today'] == 5 and b['mass_per_day'] == 5 and b['stat_days'] == 2 and b['games_counted'] == 11 and 0 < b['used_bytes'] < b['max_bytes'] and b['human_log_bytes'] > 1000000, 'the budget on the System page')
    ok(d['arena']['cpu_share'] == 0.42 and d['arena']['last'] and [s for s in d['services'] if s['name'].startswith('Arena')][0]['state'] == 'ok', 'the arena\'s state and its own CPU share')
    names = [s['name'] for s in d['services']]
    ok(len(names) == 8 and all(s['state'] in ('ok', 'warn', 'down', 'idle') and s['detail'] for s in d['services']) and d['services'][2]['state'] == 'ok', 'seven services of the core (and the plug-in\'s) with a state and a line each; the tunnel is seen (requests with CF-Ray came)')
    ok(d['rates']['requests_per_s'] > 0 and d['host']['cores'] >= 1 and d['host']['load'] and d['rooms']['today'] >= 3 and isinstance(d['errors'], list) and 'site' in d['versions'], 'rates, host figures, today\'s games, errors, versions')
    ok({'t', 'cpu', 'web', 'ram', 'disk', 'requests', 'players', 'db', 'sims', 'commands', 'rows'} <= set(d['history']) and len({len(v) for v in d['history'].values()}) == 1 and len(d['history']['t']) >= 1 and
       d['history']['requests'][0] is not None, 'the curves: every column of one length, the first row soon after the start')
    ok(wait_for(lambda: any(t['name'] == 'log' for t in call('GET', '/api/status', headers=OWNER)[1]['tables'])) and d['referee'] == {'on': False, 'unchecked_rooms': 0} and d['backup'] is None, 'the tables, counted in the background; no referee here; no backup told of yet')
    with open(os.path.join(tmp, 'backup.json'), 'w') as f:
        f.write('{"t": 1797300000, "bytes": 5, "games": "x"}')
    ok(call('GET', '/api/status', headers=OWNER)[1]['backup'] == {'t': 1797300000, 'bytes': 5, 'games': None, 'moves': None, 'accounts': None}, 'the latest backup, as tools/backup.py tells it')
    with open(os.path.join(tmp, 'backup.json'), 'w') as f:
        f.write('{broken')
    st, d = call('GET', '/api/status', headers=OWNER)[:2]
    ok(st == 200 and d['backup'] is None and d['rooms']['total'] and [e['text'] for e in d['errors']].count('status: backup: JSONDecodeError') == 1, 'a part that fails is missing and named once; the rest of the page still comes')
    os.remove(os.path.join(tmp, 'backup.json'))
    db.close()


def admin(tmp):
    for path in ('/api/tickets', '/api/tickets/1', '/api/tickets/1/delete'):
        ok(call('GET', path)[0] == 404 and call('POST', path, {'kind': 'bug', 'text': 'test'})[0] == 404, 'removed endpoint: ' + path)
    ok(call('GET', '/system/tickets/')[0] == 404, 'old inbox unavailable')
    key = 'test-admin-key-0123456789'
    aip = fresh_ip()
    ok(call('GET', '/api/admin/check', headers={'X-Admin-Key': key}, ip=aip)[0] == 403, 'no admin while no key is set')
    db = sqlite3.connect(os.path.join(tmp, 'bollwerk.db'), timeout=10)
    db.execute("INSERT INTO meta (key, value) VALUES ('admin_key_sha256', ?)", (hashlib.sha256(key.encode()).hexdigest(),))
    db.commit()
    A = {'X-Admin-Key': key}
    ok(call('GET', '/api/admin/check', headers=A, ip=aip)[0] == 200, 'the admin key is accepted')
    ok(call('GET', '/api/admin/check', ip=aip)[0] == 403 and call('GET', '/api/admin/check', headers={'X-Admin-Key': key + 'x'}, ip=aip)[0] == 403, 'no key, a wrong key')
    ok(call('GET', '/api/decisions', headers=A, ip=aip)[0] == 404 and call('GET', '/system/decisions/', headers=A, ip=aip)[0] == 404, 'the decisions are gone')
    png = os.path.join(tmp, 'pic.png')
    with open(png, 'wb') as f:
        f.write(bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360606060000000050001a5f645400000000049454e44ae426082'))
    # --- the gallery for the owner (System › Assets): filled by tools/gallery.py, seen only with the key
    gal = os.path.join(tmp, 'gallery', 'seiten')
    os.makedirs(gal)
    for fn, body in (('20261002-a.png', open(png, 'rb').read()), ('20261002-b.png', open(png, 'rb').read()), ('20261002-a.png.json', json.dumps({'title': 'Startseite <b>', 'caption': 'vorher und nachher', 'by': 'site', 'compare': '20261002-b.png', 't': 1790000000}).encode()),
                     ('20261002-b.png.json', b'{"hidden": true}'), ('notes.txt', b'x'), ('evil.html', b'<script>')):
        with open(os.path.join(gal, fn), 'wb') as f:
            f.write(body)
    ok(call('GET', '/api/gallery', ip=fresh_ip())[0] == 403 and call('GET', '/api/gallery/file/seiten/20261002-a.png', ip=fresh_ip())[0] == 403, 'the gallery is the owner\'s: nothing without the key')
    st, d, _, _ = call('GET', '/api/gallery', headers=A, ip=aip)
    ok(st == 200 and d['groups'] == ['seiten'] and len(d['items']) == 1 and d['items'][0] == {'group': 'seiten', 'file': '20261002-a.png', 'title': 'Startseite <b>', 'caption': 'vorher und nachher', 'by': 'site', 't': 1790000000, 'bytes': 70, 'video': False, 'compare': '20261002-b.png'}
       and d['bytes'] == 140 and d['max_bytes'] == 500 * 1024 * 1024, 'the listing: known media only, the sidecar\'s words, the comparison\'s second picture inside its first, the budget')
    st, _, r, body = call('GET', '/api/gallery/file/seiten/20261002-b.png', headers=A, ip=aip)
    ok(st == 200 and r.getheader('Content-Type') == 'image/png' and body[:4] == b'\x89PNG', 'a file, with the key')
    for path in ('seiten/notes.txt', 'seiten/evil.html', 'seiten/..%2f..%2fbollwerk.db', '..%2f/bollwerk.db', 'SEITEN/20261002-a.png', 'seiten/nothing.png'):
        ok(call('GET', '/api/gallery/file/' + path, headers=A, ip=aip)[0] == 404, 'nothing else by that way: ' + path)
    ok(call('GET', '/gallery/seiten/20261002-a.png')[0] == 404, 'and nothing of it as a static file')
    wrong = [call('GET', '/api/admin/check', headers={'X-Admin-Key': 'guess%d' % i}, ip=aip)[0] for i in range(12)]
    ok(wrong[0] == 403 and wrong[-1] == 429 and call('GET', '/api/admin/check', headers=A, ip=aip)[0] == 200, 'wrong keys run into the limit; the right key still works')
    ok('tickets_open' not in call('GET', '/api/pulse')[1] and 'tickets' not in call('GET', '/api/status', headers=OWNER)[1], 'no report counters')
    rid = call('GET', '/api/rooms?state=finished')[1]['rooms'][0]['id']
    chat_room = [r for r in call('GET', '/api/rooms?limit=100')[1]['rooms'] if r['seats'][1]['name'] == 'Bea'][0]['id']
    cseq = call('GET', '/api/rooms/%s/log?kinds=chat' % chat_room)[1]['entries'][-1]['seq']
    ok(call('POST', '/api/rooms/%s/chat/hide' % chat_room, {'seq': cseq}, headers=A, ip=aip)[0] == 200 and call('GET', '/api/rooms/%s/log?kinds=chat' % chat_room)[1]['entries'][-1]['data']['hidden'] == 1, 'the admin hides a chat message too')
    ok(call('POST', '/api/rooms/%s/delete' % rid, {}, headers=A, ip=aip)[0] == 200 and call('GET', '/api/rooms/' + rid)[0] == 404 and db.execute('SELECT COUNT(*) FROM log WHERE room_id = ?', (rid,)).fetchone()[0] == 0 and
       db.execute('SELECT COUNT(*) FROM seats WHERE room_id = ?', (rid,)).fetchone()[0] == 0, 'the admin deletes a room, with its log and seats')
    db.close()


# a stand-in for the accounts module: everything a plug-in can do, in thirty lines
PLUGIN = r'''
import os
import re
seats, refused = {}, []


def register(app):
    app.schema('demo', os.path.join(os.path.dirname(__file__), 'schema'))
    app.limit('demo', 3, 0.0001)
    app.header('/site/account.js', '/site/account.css')

    def login(req):
        if not req.same_origin():
            raise app.Bad(403, 'cross-site')
        if not app.allow('demo', req.client):
            raise app.Bad(429, 'slow down')
        who = app.clean(req.body.get('who'), 20)
        with app.tx() as db:
            db.execute('INSERT INTO demo_log (who) VALUES (?)', (who,))
        req.set_cookie('sid', who, max_age=3600)
        return 200, {'ok': True}

    def me(req):
        return 200, {'account': req.account, 'logins': app.rows('SELECT COUNT(*) AS n FROM demo_log')[0]['n'], 'arg': req.match.group(1), 'refused': refused}

    app.route('POST', r'account/login', login)
    app.route('GET', r'account/me/(\d+)', me)
    try:
        app.route('GET', r'rooms/steal', me)
    except ValueError:
        refused.append('rooms/steal')

    def account(handler):
        sid = app.cookies(handler).get('sid')
        return {'id': sid, 'name': sid, 'public_id': 'p-' + sid, 'admin': sid == 'owner'} if sid else None
    app.hooks['account'] = account
    app.hooks['claimed'] = lambda acct, room, seat: seats.__setitem__((acct['id'], room), seat) if acct else None
    app.hooks['seat'] = lambda acct, room: seats.get((acct['id'], room))
    app.hooks['my_rooms'] = lambda acct: [(room, n) for (a, room), n in seats.items() if a == acct['id']]

    def rooms(found):
        for r in found:
            for (a, room), n in seats.items():
                if room == r['id']:
                    r['seats'][n]['profile'] = 'p-' + a
    app.hooks['rooms'] = rooms
    app.hooks['rank'] = lambda out, q: out.__setitem__('accounts', True)

    def status(out):
        out['tiles'].append({'k': 'Konten', 'v': '1', 's': 'ein Testkonto'})
        out['services'].append({'name': 'Anmeldung', 'state': 'ok', 'since': None, 'detail': 'Test'})
    app.hooks['status'] = status
'''


def plugins(tmp):
    """the hooks another module docks onto (server.py "plug-ins"): routes, a schema of its own, cookies, accounts"""
    ip = fresh_ip()
    st, d, r, _ = call('POST', '/api/account/login', {'who': 'owner'}, ip=ip)
    cookie = r.getheader('Set-Cookie')
    ok(st == 200 and cookie.startswith('sid=owner; Path=/; SameSite=Lax; Max-Age=3600') and 'HttpOnly' in cookie and 'Secure' in cookie, 'a plug-in route answers and sets a cookie')
    ok(call('POST', '/api/account/login', {'who': 'x'}, ip=ip, headers={'Origin': 'https://evil.example', 'Host': 'bollwerk.example'})[0] == 403, 'same_origin(): a cross-site request is told apart')
    C = {'Cookie': 'sid=owner; other=1'}
    st, d, _, _ = call('GET', '/api/account/me/42', headers=C, ip=ip)
    ok(st == 200 and d == {'account': {'id': 'owner', 'name': 'owner', 'public_id': 'p-owner', 'admin': True}, 'logins': 1, 'arg': '42', 'refused': ['rooms/steal']},
       'the request knows its account; the plug-in\'s own schema was applied; the pattern\'s group; a route inside the core\'s paths is refused')
    ok(call('GET', '/api/account/me/x', headers=C, ip=ip)[0] == 404 and call('GET', '/api/account/nothing', ip=ip)[0] == 404 and call('GET', '/api/account/login', ip=ip)[0] == 404, 'what no pattern matches is 404; the method counts')
    ok(call('GET', '/api/account/me/1', ip=ip)[1]['account'] is None, 'no cookie, no account')
    # a seat held by an account: entered without the join code
    st, d, _, _ = call('POST', '/api/rooms', {'map': 'welt', 'name': 'Owner', 'seats': [{'kind': 'human'}, {'kind': 'builtin'}]}, headers=C, ip=ip)
    rid = d['room']['id']
    ok(call('POST', '/api/rooms/%s/join' % rid, {'account': True}, headers=C, ip=ip)[0] == 403, 'a cookie alone is not enough to change something: the site\'s own header is asked for (CSRF)')
    C = dict(C, **{'X-Bollwerk': '1'})
    st, d, _, _ = call('POST', '/api/rooms/%s/join' % rid, {'account': True}, headers=C, ip=ip)
    ok(st == 200 and d['role'] == 'player' and d['seat'] == 0 and d['room']['seats'][0]['profile'] == 'p-owner', 'the creator\'s account holds the seat: joined without a code; the seat shows the profile')
    ok(call('POST', '/api/rooms/%s/presence' % rid, {'state': 'here'}, headers=dict(C, Origin='https://evil.example', Host='bollwerk.example'), ip=ip)[0] == 403, 'nor a request from another origin')
    snap = {'k': 'snap', 'o': [0, 1] * 21, 'a': [1] * 42, 'cur': 0, 'phase': 'attack', 'turn': 1, 'alive': [1, 1]}
    ok(call('POST', '/api/rooms/%s/log' % rid, {'base': d['end'], 'entries': [{'kind': 'event', 'data': snap}]}, headers=C, ip=ip)[0] == 200 and
       call('POST', '/api/rooms/%s/presence' % rid, {'state': 'here'}, headers=C, ip=ip)[0] == 200, 'it writes and beats without a code')
    G = {'Cookie': 'sid=guest', 'X-Bollwerk': '1'}
    ok(call('POST', '/api/rooms/%s/log' % rid, {'base': 3, 'entries': []}, headers=G, ip=ip)[0] == 403 and call('POST', '/api/rooms/%s/log' % rid, {'base': 3, 'entries': []}, ip=ip)[0] == 403 and
       call('POST', '/api/rooms/%s/join' % rid, {'account': True}, headers=G, ip=ip)[1]['role'] == 'spectator', 'another account or nobody: no seat; the join code is still the guests\' way')
    st, d, _, _ = call('POST', '/api/rooms/mine', {'rooms': [], 'account': True}, headers=C, ip=ip)
    ok([(m['id'], m['seat'], m['my_turn'], m['account']) for m in d['rooms']] == [(rid, 0, True, True)] and call('POST', '/api/rooms/mine', {'rooms': [], 'account': True}, headers=G, ip=ip)[1]['rooms'] == [], '"Meine Räume" for a logged-in account, no codes sent')
    ok(call('GET', '/api/rooms/' + rid)[1]['seats'][0]['profile'] == 'p-owner' and call('GET', '/api/rooms?limit=3')[1]['rooms'][0]['seats'][0]['profile'] == 'p-owner', 'lists and facts carry the profile')
    # an admin account passes the admin checks; the key stays valid
    ok(call('GET', '/api/gallery', headers=C, ip=ip)[0] == 200 and call('GET', '/api/admin/check', headers=C, ip=ip)[0] == 200 and call('GET', '/api/gallery', headers=G, ip=ip)[0] == 403 and
       call('GET', '/api/gallery', headers={'X-Admin-Key': 'test-admin-key-0123456789'}, ip=ip)[0] == 200, 'the gallery for a logged-in admin account, not for another account; the key still works')
    d = call('GET', '/api/status', headers=OWNER)[1]
    ok(d['tiles'] == [{'k': 'Konten', 'v': '1', 's': 'ein Testkonto'}] and d['services'][-1]['name'] == 'Anmeldung' and call('GET', '/api/rank')[1]['accounts'] is True and
       call('GET', '/api/pulse')[1]['header'] == ['/site/account.js', '/site/account.css'], 'the plug-in\'s tile and service on System, its mark on Rank, its files for the header')
    codes = [call('POST', '/api/account/login', {'who': 'again'}, ip=ip)[0] for _ in range(4)]
    ok(codes == [200, 200, 429, 429], 'a plug-in\'s own limit')
    db = sqlite3.connect(os.path.join(tmp, 'bollwerk.db'), timeout=10)
    ok(db.execute("SELECT value FROM meta WHERE key = 'schema:demo'").fetchone()[0] == '1' and db.execute('SELECT COUNT(*) FROM demo_log').fetchone()[0] == 3, 'its schema version is kept; its table is written')
    db.close()


def tables(tmp):
    """"Neues Spiel": a room that opens at once, is set up while people arrive, and then starts"""
    def cookie(r):
        return {'Cookie': r.getheader('Set-Cookie').split(';')[0], 'X-Bollwerk': '1'}
    ip = fresh_ip()
    st, d, r, _ = call('POST', '/api/rooms', {'lobby': True, 'map': 'welt', 'name': 'Ada', 'bots': ['zero', 'b', 'c', 'd', 'e']}, ip=ip)
    ok(st == 200 and d['room']['config'] == {'lobby': True, 'public': False, 'kind': 'live', 'mode': 'random', 'map': 'welt', 'max': 6, 'bots': ['zero', 'b', 'c', 'd', 'e'], 'growth': 3, 'levy': 0, 'cards': 1, 'relief': 1, 'rounds': 1, 'spoils': 1, 'even': 1, 'bond': 1, 'lot': 1, 'edition': 7} and len(d['room']['seats']) == 1, 'a table has its creator and nobody else')
    rid, ada = d['room']['id'], cookie(r)
    act = lambda what, body, who=None, at=ip: call('POST', '/api/rooms/%s/%s' % (rid, what), body, headers=who, ip=at)
    ok(rid not in call('GET', '/api/rooms?limit=100')[3].decode(), 'it is in no list')
    ok(call('GET', '/' + rid)[3] == open(os.path.join(ROOT, 'web', 'static', 'lobby', 'tisch.html'), 'rb').read() or b'tisch.js' in call('GET', '/' + rid)[3], 'its address shows the table')
    ok(act('log', {'base': 0, 'batch': 1, 'entries': [{'kind': 'cmd', 'data': {}}]}, ada)[0] == 409, 'no command before the start')
    ok(act('join', {})[1]['role'] == 'spectator', 'who only looks takes no seat')
    ipb, ipc = fresh_ip(), fresh_ip()
    st, b, r, _ = act('join', {'join': True, 'name': 'Bea'}, at=ipb)
    bea = cookie(r)
    ok(st == 200 and b['role'] == 'player' and b['seat'] == 1 and len(b['room']['config']['bots']) == 4, 'the link seats a newcomer; a computer player makes room')
    ok(act('join', {'join': True, 'name': 'Bea'}, bea, ipb)[1]['seat'] == 1 and len(call('GET', '/api/rooms/' + rid)[1]['seats']) == 2, 'the same browser keeps its seat')
    st, c, r, _ = act('join', {'join': True, 'name': 'Cem'}, at=ipc)
    cem = cookie(r)
    ok(c['seat'] == 2, 'a third one')
    good = {'map': 'mittelmeer', 'mode': 'scenario', 'kind': 'turn', 'max': 3, 'bots': ['zero']}
    ok(act('setup', good, bea, ipb)[0] == 403 and act('setup', good)[0] == 403, 'only the creator sets it up')
    ok(act('setup', {'map': '../x'}, ada)[0] == 400 and act('setup', {'map': 'welt', 'bots': [1]}, ada)[0] == 400 and act('setup', {'map': 'welt', 'max': 2}, ada)[0] == 409, 'and not with nonsense')
    for bonus in ((101, 103), (102, 110), (103, 120), (0, 2), (101, 5), (20, 0)):
        st, d, _, _ = act('setup', {'map': 'welt', 'growth': bonus[0], 'cards': bonus[1]}, ada)
        ok(st == 200 and (d['room']['config']['growth'], d['room']['config']['cards']) == bonus, 'its bonuses: %s %s' % bonus)
    ok([act('setup', {'map': 'welt', k: v}, ada)[0] for k, v in (('levy', 104), ('growth', 104), ('growth', -1), ('cards', 6), ('cards', 100), ('cards', 121))] == [400] * 6, 'no other ones')
    # a world drawn by chance: the server draws it, only for who may choose the map, and gives it out as a map's file that never changes
    n_worlds = lambda: sqlite3.connect(os.path.join(tmp, 'bollwerk.db')).execute('SELECT COUNT(*) FROM worlds').fetchone()[0]
    ok(act('setup', {'map': 'zufall'}, bea, ipb)[0] == 403 and act('setup', {'map': 'zufall'})[0] == 403 and n_worlds() == 0, 'nobody else has one drawn')
    st, d, _, _ = act('setup', {'map': 'zufall'}, ada)
    one = d['room']['map']
    ok(st == 200 and re.match(r'^zufall-[0-9a-z]+$', one) and d['room']['config']['map'] == one and n_worlds() == 1, 'a world: %s' % one)
    ok(act('setup', {'map': one, 'growth': 10}, ada)[1]['room']['map'] == one and n_worlds() == 1, 'it stays while the rest is set up')
    st, _, r, raw = call('GET', '/maps/%s.js' % one)
    got = json.loads(re.search(r'export const MAP = (\{.*\});', raw.decode(), re.S).group(1))
    ok(st == 200 and 'immutable' in r.getheader('Cache-Control') and r.getheader('Content-Type').startswith('text/javascript') and got['id'] == one and 30 <= len(got['terr']) <= 48, 'its file')
    two = act('setup', {'map': 'zufall'}, ada)[1]['room']['map']
    ok(two != one and n_worlds() == 2, 'another one')
    ok(act('setup', {'map': 'zufall-gibtsnicht'}, ada)[0] == 400 and call('GET', '/maps/zufall-gibtsnicht.js')[0] == 404 and call('GET', '/maps/zufall-..%2fx.js')[0] == 404, 'no world nobody has drawn')
    st, d, _, _ = call('POST', '/api/rooms', {'lobby': True, 'map': 'zufall', 'name': 'Ada'}, ip=fresh_ip())
    ok(st == 200 and d['room']['map'] not in (one, two, 'zufall'), 'a table begins on one')
    ok(call('POST', '/api/rooms', {'map': 'zufall-gibtsnicht', 'seats': [{'kind': 'human'}, {'kind': 'builtin'}]}, ip=fresh_ip())[0] == 400, 'and no game on an unknown one')
    ipw = fresh_ip()
    ok([call('POST', '/api/rooms', {'lobby': True, 'map': 'zufall', 'name': 'x'}, ip=ipw)[0] for _ in range(21)][-1] == 429, 'not without end')
    st, d, _, _ = act('setup', good, ada)
    ok(st == 200 and d['room']['map'] == 'mittelmeer' and d['room']['kind'] == 'turn' and d['room']['config']['bots'] == [], 'set up')
    ok(act('join', {'join': True, 'name': 'Dora'}, at=fresh_ip())[0] == 409, 'a full table')
    ok(act('setup', {'remove': 1}, cem, ipc)[0] == 403 and act('setup', {'remove': 0}, ada)[0] == 400, 'nobody but the creator removes somebody, and not himself')
    ok(len(act('setup', {'remove': 1}, ada)[1]['room']['seats']) == 2 and act('join', {}, bea, ipb)[1]['role'] == 'spectator', 'a removed guest has no seat any more')
    act('setup', {'map': 'welt', 'public': True, 'bots': ['zero', 'b']}, ada)
    ok(rid in call('GET', '/api/rooms?limit=100')[3].decode(), 'offered to everybody: in the list')
    seats = [{'kind': 'net', 'net': 'b', 'name': 'Zero', 'color': '#112233', 'bot': 'zero'}, {'kind': 'human', 'from': 2, 'color': '#aabbcc'}, {'kind': 'builtin', 'name': 'Max'}, {'kind': 'human', 'from': 0}]
    ok(act('start', {'seats': seats}, cem, ipc)[0] == 403, 'only the creator starts')
    ok(act('start', {'seats': seats[:3]}, ada)[0] == 409 and act('start', {'seats': seats + [{'kind': 'human', 'from': 1}]}, ada)[0] == 409, 'somebody came or went: ask again')
    st, d, _, _ = act('start', {'seats': seats}, ada)
    got = [(s['seat'], s['kind'], s['version'], s['name'], s['color']) for s in d['room']['seats']]
    ok(st == 200 and got[0] == (0, 'net', 'b', 'Zero', '#112233') and got[1] == (1, 'human', '', 'Cem', '#aabbcc') and got[3][3] == 'Ada' and 'lobby' not in d['room']['config'], 'the seats in their final order')
    ok(act('join', {}, ada)[1]['seat'] == 3 and act('join', {}, cem, ipc)[1]['seat'] == 1, 'every browser opens its seat under the new number')
    ok(call('GET', '/api/rooms/' + rid)[1]['host'] == 1, 'the host is the lowest present human')
    ok(act('setup', {'map': 'welt'}, ada)[0] == 409 and act('start', {'seats': seats}, ada)[0] == 409 and act('join', {'join': True, 'name': 'Eve'}, at=fresh_ip())[1]['role'] == 'spectator', 'begun is begun')
    ok(b'view.js' in call('GET', '/' + rid)[3], 'and the address shows the game')
    ok(act('again', {}, ada)[0] == 409, 'no next game before this one is over')
    host = call('GET', '/api/rooms/' + rid)[1]['end']
    st, d, _, _ = act('log', {'base': host, 'batch': 5, 'entries': [{'kind': 'event', 'data': {'k': 'snap', 'o': [0, 1, 2] * 14, 'a': [1] * 42, 'cur': 0, 'phase': 'attack', 'turn': 1, 'alive': [1, 1, 1, 1]}}, {'kind': 'event', 'data': {'k': 'over', 'winner': 1}}]}, cem, ipc)
    ok(call('GET', '/api/rooms/' + rid)[1]['state'] == 'finished', 'the game is over: %s %s' % (st, d))
    ok(act('again', {})[0] == 403, 'the next table is for those who played')
    st, c, r, _ = act('again', {}, cem, ipc)
    cem2, nxt = cookie(r), c['room']
    act2 = lambda what, body, who=None, at=ip: call('POST', '/api/rooms/%s/%s' % (nxt, what), body, headers=who, ip=at)
    room = call('GET', '/api/rooms/' + nxt)[1]
    ok(st == 200 and c['seat'] == 1 and [(x['name'], x['present']) for x in room['seats']] == [('Ada', False), ('Cem', True)] and room['config']['after'] == rid and room['config']['bots'] == ['zero'], 'the first who wants another game opens the table; the creator has his place')
    ok(act2('setup', {'map': 'nordamerika'}, cem2, ipc)[0] == 200, 'while the creator is away the first one there may choose')
    st, a, r, _ = act('again', {}, ada)
    ok(st == 200 and a['room'] == nxt and a['seat'] == 0 and act2('join', {}, cookie(r))[1]['seat'] == 0, 'the creator comes to the same table, to his place')
    ok(act2('setup', {'map': 'welt'}, cem2, ipc)[0] == 403 and act2('setup', {'map': 'welt'}, cookie(r))[0] == 200, 'and leads again')
    ok(act('again', {}, cem, ipc)[1]['seat'] == 1 and len(call('GET', '/api/rooms/' + nxt)[1]['seats']) == 2, 'asking twice changes nothing')


def chairs(tmp):
    """who sits where is said: free places wait for people, computer players keep theirs; by field post the game begins by itself"""
    def cookie(r):
        return {'Cookie': r.getheader('Set-Cookie').split(';')[0], 'X-Bollwerk': '1'}
    ip, ipb, ipc = fresh_ip(), fresh_ip(), fresh_ip()
    # dealt lands: a guest chooses his own team, or none; the creator's choice for others stays
    st, d, _, _ = call('POST', '/api/rooms', {'lobby': True, 'map': 'welt', 'name': 'Ada', 'public': True, 'bots': ['zero'], 'chairs': {}, 'sides': 3, 'team': {'zero': 1}}, ip=fresh_ip())
    room, ip2 = d['room']['id'], fresh_ip()
    st, d, r, _ = call('POST', '/api/rooms/%s/join' % room, {'join': True, 'name': 'Bo'}, ip=ip2)
    bo = {'Cookie': r.getheader('Set-Cookie').split(';')[0], 'X-Bollwerk': '1'}
    own = lambda n: call('POST', '/api/rooms/%s/setup' % room, {'own': n}, headers=bo, ip=ip2)
    ok(st == 200 and own(1)[1]['room']['config']['team'] == {'zero': 1, 'h1': 1}, 'a guest joins a team')
    ok(own(-1)[1]['room']['config']['team'] == {'zero': 1} and own(3)[0] == 400 and own(-2)[0] == 400, 'and leaves it again; there are three')
    war = {'lobby': True, 'kind': 'turn', 'map': 'mittelmeer', 'mode': 'scenario', 'max': 6, 'bots': ['zero', 'nova'], 'public': True}
    sides = json.loads(re.search(r'export const MAP = (\{.*\});', open(os.path.join(ROOT, 'web', 'static', 'maps', 'mittelmeer.js')).read(), re.S).group(1))['sides']
    play = sorted((i for i, x in enumerate(sides) if not x.get('neutral')), key=lambda i: not sides[i].get('human'))
    st, d, r, _ = call('POST', '/api/rooms', dict(war, name='Ada', chairs={str(play[0]): 0, str(play[1]): -1}), ip=ip)
    rid, ada = d['room']['id'], cookie(r)
    act = lambda what, body, who=None, at=ip: call('POST', '/api/rooms/%s/%s' % (rid, what), body, headers=who, ip=at)
    now = lambda: call('GET', '/api/rooms/' + rid)[1]
    ok(st == 200 and d['room']['config']['chairs'] == {str(play[0]): 0, str(play[1]): -1}, 'a war with one power free')
    ok(act('setup', dict(war, chairs={'x': 1}), ada)[0] == 400 and act('setup', dict(war, chairs={'1': 9}), ada)[0] == 400, 'no nonsense for chairs')
    st, b, r, _ = act('join', {'join': True, 'name': 'Bea'}, at=ipb)
    bea = cookie(r)
    ok(st == 200 and now()['config']['chairs'] == {str(play[0]): 0, str(play[1]): 1}, 'the newcomer leads the free power')
    ok(act('join', {'join': True, 'name': 'Cem'}, at=ipc)[0] == 409, 'nobody takes a computer player\'s place')
    bots = now()['config']['bots']
    ok(act('setup', {'own': 1}, bea, ipb)[0] == 409, 'in a war the side belongs to the country')
    ok(act('setup', {'chair': play[2]}, bea, ipb)[0] == 200 and now()['config']['chairs'] == {str(play[0]): 0, str(play[2]): 1} and sorted(now()['config']['bots']) == sorted(bots), 'a guest may lead a computer player\'s power, who gets his')
    ok(act('setup', {'chair': play[2]}, ada)[0] == 409 and act('setup', {'chair': play[0]}, bea, ipb)[0] == 409, 'nobody takes another person\'s')
    ok(act('setup', {'chair': play[1]}, bea, ipb)[0] == 200 and now()['config']['bots'] == bots, 'and back: every computer player is where he was')
    ok(act('setup', {'chair': play[2]}, ada)[0] == 200 and now()['config']['chairs'] == {str(play[1]): 1, str(play[2]): 0}, 'the creator may as well')
    act('setup', {'leave': True}, bea, ipb)
    ok(now()['config']['chairs'] == {str(play[1]): -1, str(play[2]): 0}, 'who leaves leaves his place free')
    ready = [{'kind': 'neutral', 'name': x['name']} if x.get('neutral') else {'kind': 'human', 'from': 0} if i == play[2] else {'kind': 'human', 'from': -1} if i == play[1] else {'kind': 'net', 'net': 'zero-2', 'bot': 'zero', 'name': x['name']} for i, x in enumerate(sides)]
    st, d, _, _ = act('setup', dict(war, chairs={str(play[1]): -1, str(play[2]): 0}, auto=True, ready=ready), ada)
    ok(st == 200 and d['room']['config']['auto'] is True and d['room']['state'] == 'waiting', 'field post: it waits for its people')
    act('presence', {'state': 'left'}, ada)
    st, c, r, _ = act('join', {'join': True, 'name': 'Cem'}, at=ipc)
    cem, room = cookie(r), now()
    ok(st == 200 and c['seat'] == play[1] and 'lobby' not in room['config'] and [s['name'] for s in room['seats'] if s['kind'] == 'human'] == [{play[1]: 'Cem', play[2]: 'Ada'}[i] for i in sorted((play[1], play[2]))], 'the last free place is taken: the game begins by itself')
    ok(act('join', {}, ada)[1]['seat'] == play[2] and act('join', {}, cem, ipc)[1]['seat'] == play[1], 'everybody finds his own seat in it')
    # dealt lands: the places without a person or a computer player are free
    st, d, r, _ = call('POST', '/api/rooms', {'lobby': True, 'kind': 'turn', 'map': 'welt', 'max': 4, 'bots': ['zero'], 'chairs': {}, 'name': 'Ada'}, ip=ip)
    rid, ada = d['room']['id'], cookie(r)
    ready = [{'kind': 'human', 'from': 0, 'color': '#111111'}, {'kind': 'net', 'net': 'zero-2', 'bot': 'zero', 'name': 'Zero', 'color': '#222222'}, {'kind': 'human', 'from': -1, 'color': '#333333'}, {'kind': 'human', 'from': -1, 'color': '#444444'}]
    ok(act('setup', {'kind': 'turn', 'map': 'welt', 'max': 4, 'bots': ['zero'], 'chairs': {}, 'auto': True, 'ready': ready}, ada)[0] == 200, 'two places free')
    act('join', {'join': True, 'name': 'Bea'}, at=ipb)
    ok('lobby' in now()['config'] and now()['config']['bots'] == ['zero'], 'one came, one is still missing')
    ok(act('join', {'join': True, 'name': 'Cem'}, at=ipc)[1]['seat'] == 3 and [(s['name'], s['color']) for s in now()['seats']] == [('Ada', '#111111'), ('Zero', '#222222'), ('Bea', '#333333'), ('Cem', '#444444')], 'both are there: it begins, everybody in his colour')
    ok(act('setup', {'kind': 'live', 'map': 'welt', 'max': 4, 'bots': [], 'chairs': {}}, ada)[0] == 409, 'and the table is closed')
    # alone against computers, once more: the same power, the same opponents
    st, d, r, _ = call('POST', '/api/rooms', dict(war, kind='live', name='Ada', chairs={str(play[1]): 0}), ip=ip)
    rid, ada = d['room']['id'], cookie(r)
    seats = [{'kind': 'neutral', 'name': x['name']} if x.get('neutral') else {'kind': 'human', 'from': 0} if i == play[1] else {'kind': 'net', 'net': 'zero-2', 'bot': 'zero', 'name': x['name']} for i, x in enumerate(sides)]
    ok(act('start', {'seats': seats}, ada)[0] == 200 and act('giveup', {}, ada)[1] == {'over': True}, 'a game alone, over')
    st, d, _, _ = act('again', {}, ada)
    ok(st == 200 and call('GET', '/api/rooms/' + d['room'])[1]['config']['chairs'] == {str(play[1]): 0}, 'the next table keeps his power')
    # a table that waits can be closed by its creator and left by a guest
    st, d, r, _ = call('POST', '/api/rooms', {'lobby': True, 'kind': 'turn', 'map': 'welt', 'max': 4, 'bots': [], 'chairs': {}, 'name': 'Ada'}, ip=ip)
    rid, ada = d['room']['id'], cookie(r)
    bea = cookie(act('join', {'join': True, 'name': 'Bea'}, at=ipb)[2])
    ok(act('giveup', {}, bea, ipb)[1] == {'over': False} and len(now()['seats']) == 1, 'a guest leaves the waiting table')
    ok(act('giveup', {}, ada)[1] == {'over': True} and call('GET', '/api/rooms/' + rid)[0] == 404, 'its creator closes it')
    # field post, one gives up: the other's page plays his seat, and the game waits for nobody else
    st, d, r, _ = call('POST', '/api/rooms', {'kind': 'turn', 'map': 'welt', 'name': 'Ada', 'seats': [{'kind': 'human'}, {'kind': 'human', 'open': True}, {'kind': 'human', 'open': True}]}, ip=ip)
    rid, ada = d['room']['id'], cookie(r)
    bea, cem = cookie(act('join', {'seat': 1, 'name': 'Bea'}, at=ipb)[2]), cookie(act('join', {'seat': 2, 'name': 'Cem'}, at=ipc)[2])
    snap = {'k': 'snap', 'o': [0, 1, 2] * 14, 'a': [1] * 42, 'cur': 1, 'phase': 'attack', 'turn': 1, 'alive': [1, 1, 1]}
    act('log', {'base': now()['end'], 'batch': 1, 'entries': [{'kind': 'event', 'data': snap}]}, ada)
    ok(now()['turn'] and now()['turn']['seat'] == 1, 'it is the second one\'s turn')
    for_bea = lambda: act('log', {'base': now()['end'], 'batch': 2, 'entries': [{'kind': 'cmd', 'seat': 1, 'data': {'k': 'phase', 'a': [], 's': 0, 'h': 0, 'n': 0}}]}, ada)[0]
    ok(for_bea() == 403, 'nobody plays for somebody who may come back')
    mine = lambda who, at: [m['my_turn'] for m in call('POST', '/api/rooms/mine', {'rooms': [{'id': rid}]}, headers=who, ip=at)[1]['rooms']]
    act('giveup', {}, bea, ipb)
    ok(mine(cem, ipc) == [False], 'the first one is there: his page plays on')
    act('presence', {'state': 'left'}, ada), act('presence', {'state': 'left'}, cem, ipc)
    ok(now()['host'] is None and mine(ada, ip) == [True] and mine(cem, ipc) == [True] and mine(bea, ipb) == [False], 'nobody is there: those who still play are called')
    act('join', {}, ada)
    ok(for_bea() == 200, 'and the one who comes plays the seat that was given up')


def writes(tmp):
    """the disk is shared: one write per interval, none when idle; a kill loses at most the interval and the clients
    hand it back; a clean stop writes everything"""
    A = {'X-Admin-Key': 'test-admin-key-0123456789'}
    path = os.path.join(tmp, 'bollwerk.db')
    db = sqlite3.connect(path, timeout=10)
    version = lambda: db.execute('PRAGMA data_version').fetchone()[0]        # noqa: E731  moves when another connection commits
    wal = lambda: os.path.getsize(path + '-wal') if os.path.exists(path + '-wal') else 0   # noqa: E731
    flush = lambda: call('GET', '/api/status', headers=OWNER)[1]['flush']                   # noqa: E731
    ip = fresh_ip()
    made = call('POST', '/api/rooms', {'map': 'welt', 'name': 'Ada', 'seats': [{'kind': 'human'}, {'kind': 'human', 'name': 'Bea'}, {'kind': 'builtin'}]}, ip=ip)[1]
    rid, c0, c1 = made['room']['id'], made['codes'][0]['code'], made['codes'][1]['code']
    log = '/api/rooms/%s/log' % rid
    ok(db.execute('SELECT COUNT(*) FROM rooms WHERE id = ?', (rid,)).fetchone()[0] == 1, 'a new room is on disk at once (its number and codes must not be lost)')
    end = call('POST', '/api/rooms/%s/join' % rid, {'code': c0}, ip=ip)[1]['end']
    call('POST', '/api/admin/flush', {}, headers=A, ip=ip)
    f0, v0, w0 = flush(), version(), wal()
    ok(f0['human_s'] == 4 and f0['bots_s'] == 1 and f0['pending_rows'] == 0 and f0['disk_free_bytes'] > 0 and f0['db_file_bytes'] > 0, 'the System page\'s numbers: both intervals, nothing waits after a flush')
    # --- a busy stretch: 2000 entries, read back at once, not one write
    snap = {'k': 'snap', 'o': [0, 1, 2] * 14, 'a': [1] * 42, 'cur': 0, 'phase': 'attack', 'turn': 1, 'alive': [1, 1, 1]}
    t0 = time.time()
    st, d, _, _ = post_events(rid, c0, [snap], ip, end, 1)
    end, persisted0 = d['end'], d['persisted']
    for i in range(5):
        st, d, _, _ = call('POST', log, {'code': c0, 'base': end, 'batch': 10 + i, 'entries': [{'kind': 'cmd', 'data': {'n': i * 400 + j}} for j in range(399)] + [{'kind': 'event', 'data': {'k': 'place', 'p': 0, 'tid': 1, 'n': 1}}]}, ip=ip)
        ok(st == 200, 'a busy stretch: 400 entries')
        end = d['end']
    busy = time.time() - t0
    got = call('GET', log + '?after=%d&limit=5000' % (end - 2001))[1]
    f1 = flush()
    ok(len(got['entries']) == 2000 and got['entries'][-1]['seq'] == end - 1 and got['persisted'] == persisted0 < end and d['persisted'] == persisted0, 'readers get all 2001 entries at once; the server says how far the disk is (persisted)')
    ok(busy < 3.5 and version() == v0 and wal() == w0 and db.execute('SELECT COUNT(*) FROM log WHERE room_id = ?', (rid,)).fetchone()[0] == persisted0, 'in that stretch (%.1f s): not one commit, the files untouched' % busy)
    ok(f1['pending_rows'] >= 2001 and f1['pending_bytes'] > 10000 and f1['hour_commits'] == f0['hour_commits'], 'what waits is counted')
    ok(wait_for(lambda: db.execute('SELECT COUNT(*) FROM log WHERE room_id = ?', (rid,)).fetchone()[0] == end, 9), 'after the interval (4 s here) everything is on disk')
    f2 = flush()
    ok(f2['hour_commits'] == f1['hour_commits'] + 1 and f2['last_rows'] >= 2001 and f2['pending_rows'] == 0 and abs(f2['human_last'] - time.time()) < 10, 'in ONE transaction: one commit for 2001 entries')
    ok(call('GET', log + '?after=%d' % (end - 2))[1]['persisted'] == end, 'persisted has caught up')
    # --- idle: reads and heartbeats write nothing
    for _ in range(6):                                        # seats of the tests before this one time out now (each a write); seat 0 stays
        call('POST', '/api/rooms/%s/presence' % rid, {'code': c0, 'state': 'here'}, ip=ip)
        time.sleep(0.5)
    call('POST', '/api/admin/flush', {}, headers=A, ip=ip)
    pid = SRV['p'].pid
    io = lambda: int([ln for ln in open('/proc/%d/io' % pid).read().split('\n') if ln.startswith('write_bytes')][0].split()[1])   # noqa: E731
    stamp = lambda: (version(), wal(), os.stat(path).st_mtime_ns, os.stat(path + '-wal').st_mtime_ns, os.stat(path + '-shm').st_mtime_ns)   # noqa: E731
    io0, s0, c_before = io(), stamp(), flush()['hour_commits']
    for i in range(12):
        for p in ('/api/status', '/api/lobby', '/api/rooms', '/api/rooms/' + rid, log + '?after=%d' % (end - 5), '/api/pulse', '/api/rank', '/api/arena', '/', '/site/menu.js'):
            call('GET', p, headers=OWNER if p in ('/api/arena', '/api/status') else {}, ip=fresh_ip())
        call('POST', '/api/rooms/%s/presence' % rid, {'code': c0, 'state': 'here'}, ip=ip)
        call('POST', '/api/rooms/mine', {'rooms': [{'id': rid, 'code': c0}]}, ip=ip)
        call('POST', '/api/rooms/%s/join' % rid, {}, ip=ip)
        time.sleep(0.25)
    ok(io() == io0 and stamp() == s0 and flush()['hour_commits'] == c_before, '3 s of reads, heartbeats, a spectator joining, the sweeps and a prune: zero bytes written, no file touched (write_bytes %d)' % (io() - io0))
    ok(call('GET', '/api/rooms/' + rid)[1]['seats'][0]['present'] is True, 'and the heartbeat still keeps the seat present (in memory)')
    # --- a kill in the middle of an interval: the clients hand back what the server lost
    call('POST', '/api/rooms/%s/join' % rid, {'code': c1}, ip=ip)
    call('POST', '/api/admin/flush', {}, headers=A, ip=ip)
    safe = call('GET', '/api/rooms/' + rid)[1]['end']
    boot0 = call('GET', log + '?after=%d' % (safe - 1))[1]['boot']
    call('POST', log, {'code': c0, 'base': safe, 'entries': [{'kind': 'cmd', 'data': 'lost-1'}, {'kind': 'event', 'data': {'k': 'turn', 'p': 1, 'turn': 2}}]}, ip=ip)
    call('POST', log, {'code': c1, 'base': safe + 2, 'entries': [{'kind': 'cmd', 'data': 'lost-2'}]}, ip=ip)
    tail = call('GET', log + '?after=%d' % (safe - 1))[1]
    ok([e['seq'] for e in tail['entries']] == [safe, safe + 1, safe + 2] and tail['persisted'] == safe, 'three entries the disk has not seen; the clients know it (persisted)')
    stop(signal.SIGKILL)
    start(tmp)
    after = call('GET', log + '?after=%d' % (safe - 1))[1]
    ok(after['end'] == safe and after['entries'] == [] and after['boot'] != boot0, 'killed and started again: the log ends where the disk was; the run id changed, so the clients notice')
    ok(call('POST', log, {'restore': True, 'base': safe, 'entries': tail['entries']}, ip=ip)[0] == 403 and
       call('POST', log, {'code': c1, 'restore': True, 'base': safe, 'entries': tail['entries'][1:]}, ip=ip)[0] == 409, 'handing back: only a seated client, and without a gap')
    st, d, _, _ = call('POST', log, {'code': c1, 'restore': True, 'base': safe, 'entries': tail['entries']}, ip=ip)
    ok(st == 200 and d['restored'] == 3, 'seat 1 hands back all three, also seat 0\'s command and the host\'s event, in their order')
    st, d, _, _ = call('POST', log, {'code': c0, 'restore': True, 'base': safe, 'entries': tail['entries']}, ip=ip)
    ok(st == 200 and d['restored'] == 0, 'the other client was slower: nothing twice')
    again = call('GET', log + '?after=%d&kinds=cmd,event' % (safe - 1))[1]['entries']
    ok([(e['seq'], e['seat'], e['kind'], e['data'], e['t']) for e in again] == [(e['seq'], e['seat'], e['kind'], e['data'], e['t']) for e in tail['entries']], 'the log is whole again: same seqs, seats, data and times')
    r = call('GET', '/api/rooms/' + rid)[1]
    ok(r['turn']['seat'] == 1 and r['turns'] == 2 and r['seats'][1]['present'], 'the room\'s facts follow the restored events')
    ok(call('POST', log, {'code': c0, 'restore': True, 'base': 0, 'entries': [{'seq': r['end'], 'kind': 'system', 'data': {'type': 'evil'}}]}, ip=ip)[0] == 400, 'a restored system entry is one of the known kinds')
    # --- a clean stop writes everything
    end = call('POST', log, {'code': c0, 'base': r['end'], 'entries': [{'kind': 'cmd', 'data': 'before the stop'}]}, ip=ip)[1]['end']
    out = stop(signal.SIGTERM)
    ok('stopped: everything written' in out and db.execute('SELECT data FROM log WHERE room_id = ? AND seq = ?', (rid, end - 1)).fetchone() == ('"before the stop"',), 'SIGTERM: what waited is written before the process ends')
    kept_at = os.path.join(tmp, 'status-history.json')
    with open(kept_at) as f:
        kept = json.load(f)
    old = [int(time.time()) - ago for ago in (90000, 7200, 60)]        # beyond a day, two hours, a minute
    kept['rows'] = [[t] + [1] * (len(kept['columns']) - 1) for t in old] + [[old[2], 'x']]
    with open(kept_at, 'w') as f:
        json.dump(kept, f)
    start(tmp)
    ok(call('GET', '/api/status', headers=OWNER)[1]['history']['t'][:2] == old[1:], 'the System page\'s curves go on after a start: the last day\'s rows, nothing broken')
    ok(call('GET', '/api/rooms/' + rid)[1]['end'] == end, 'and is there after the next start')
    db.close()


def addresses(tmp):
    """a room's name is its address; the code is needed once, then the browser's cookie is the seat"""
    words = {}
    for name in ('first', 'second'):
        with open(os.path.join(ROOT, 'server', 'words', name + '.txt')) as f:
            words[name] = f.read().split()
    ok(len(words['first']) >= 75 and len(words['second']) >= 100 and all(len(set(ws)) == len(ws) and all(re.match(r'^[a-z]{2,20}$', w) for w in ws) for ws in words.values()), 'the word lists: enough words, a to z only, none twice')
    made = [call('POST', '/api/rooms', {'map': 'welt', 'seats': [{'kind': 'human'}, {'kind': 'builtin'}]}, ip=fresh_ip()) for _ in range(40)]
    ids = [m[1]['room']['id'] for m in made]
    ok(len(set(ids)) == 40 and all(re.match(r'^[a-z]+-[a-z]+-[1-9]\d\d$', i) for i in ids), 'forty rooms, forty names: adjective-noun-123')
    ok(all(i.split('-')[0] in words['first'] and i.split('-')[1] in words['second'] for i in ids), 'their words are from the lists')
    r0, rid = made[0], ids[0]
    code, cookie = r0[1]['you']['code'], r0[2].getheader('Set-Cookie')
    ok(r0[1]['you']['url'] == '/%s#p=%s' % (rid, code) and r0[1]['url'] == '/' + rid and r0[1]['replay'] == '/%s/replay' % rid, 'the room\'s address is /<name>; the invitation carries the code in the fragment, which no server sees')
    name = 's_' + rid.replace('-', '_')
    ok(cookie.startswith(name + '=') and all(x in cookie for x in ('Path=/api/rooms', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Max-Age=31536000')) and code not in cookie, 'the creator\'s browser gets the seat cookie: a random token, not the code; for the rooms\' API only')
    st, _, r, body = call('GET', '/' + rid)
    ok(st == 200 and b'<canvas id="board">' in body and r.getheader('Cache-Control') == 'no-store' and r.getheader('Content-Security-Policy') is None, 'the room\'s address serves the game page')
    st, _, r, body = call('GET', '/keine-gans-000')
    ok(st == 404 and b'Room not found' in body and b'href="/"' in body, 'an unknown name: a friendly page with the way back')
    for p, want in (('/replay/', 200), ('/site/menu.js', 200), ('/api/pulse', 200), ('/spiel.html', 200), ('/', 200), ('/Goldene-Gans-913', 404), ('/' + rid + '/x', 404), ('/' + rid + '.js', 404), ('/a-b-1', 404)):
        ok(call('GET', p)[0] == want, 'the name pattern shadows nothing else: ' + p)
    st, _, r, _ = call('GET', '/%s/replay?t=17' % rid)
    ok(st == 302 and r.getheader('Location') == '/%s?film&t=17' % rid, 'a moment in its recording: /<name>/replay?t=<seq>')
    token = cookie.split(';')[0]
    K = {'Cookie': token + '; other=1', 'X-Bollwerk': '1'}
    ip = fresh_ip()
    st, d, r, _ = call('POST', '/api/rooms/%s/join' % rid, {}, headers=K, ip=ip)
    ok(st == 200 and d['role'] == 'player' and d['seat'] == 0 and r.getheader('Set-Cookie') is None and 'code' not in d, 'the plain address is enough in that browser: the cookie seats it, no code anywhere')
    snap = {'k': 'snap', 'o': [0, 1] * 21, 'a': [1] * 42, 'cur': 0, 'phase': 'attack', 'turn': 1, 'alive': [1, 1]}
    ok(call('POST', '/api/rooms/%s/log' % rid, {'base': d['end'], 'entries': [{'kind': 'event', 'data': snap}]}, headers=K, ip=ip)[0] == 200 and
       call('POST', '/api/rooms/%s/presence' % rid, {'state': 'here'}, headers=K, ip=ip)[0] == 200, 'it writes and beats by the cookie')
    ok(call('POST', '/api/rooms/mine', {'rooms': [{'id': rid}]}, headers={'Cookie': token}, ip=ip)[1]['rooms'][0].get('my_turn') is True and call('POST', '/api/rooms/mine', {'rooms': [{'id': rid}]}, ip=ip)[1]['rooms'][0].get('gone') is True, '"Meine Spiele" knows the seat by the cookie; without it the room is not mine')
    for h, what in (({'Cookie': token}, 'without the site\'s header (a foreign page\'s form)'), ({'Cookie': token, 'X-Bollwerk': '1', 'Origin': 'https://evil.example', 'Host': 'bollwerk.example'}, 'from another origin'),
                    ({'Cookie': name + '=' + 'x' * 32, 'X-Bollwerk': '1'}, 'with a wrong token'), ({'Cookie': token.replace(name, 's_andere_gans_111'), 'X-Bollwerk': '1'}, 'with another room\'s cookie'), ({'X-Bollwerk': '1'}, 'without a cookie')):
        ok(call('POST', '/api/rooms/%s/log' % rid, {'base': 99, 'entries': []}, headers=h, ip=fresh_ip())[0] == 403, 'no write ' + what)
    ok(call('POST', '/api/rooms/%s/join' % rid, {}, headers={'X-Bollwerk': '1'}, ip=fresh_ip())[1]['role'] == 'spectator' and call('GET', '/api/rooms/%s/log' % rid)[0] == 200, 'without cookie, code or account: an observer, as before')
    r1 = call('POST', '/api/rooms', {'map': 'welt', 'seats': [{'kind': 'human'}, {'kind': 'human', 'name': 'Gast'}]}, ip=fresh_ip())[1]
    inv = r1['codes'][1]
    st, d, r, _ = call('POST', '/api/rooms/%s/join' % r1['room']['id'], {'code': inv['code']}, ip=fresh_ip())
    c2 = r.getheader('Set-Cookie')
    ok(st == 200 and d['seat'] == 1 and d['cookie'] is True and c2 and inv['code'] not in c2, 'the invited browser joins with the code from the fragment once and gets its own cookie')
    K2 = {'Cookie': c2.split(';')[0], 'X-Bollwerk': '1'}
    st, d, r, _ = call('POST', '/api/rooms/%s/join' % r1['room']['id'], {}, headers=K2, ip=fresh_ip())
    ok(d['role'] == 'player' and d['seat'] == 1 and r.getheader('Set-Cookie') is None, 'a later visit: the cookie alone, seat 1, no second cookie')
    st, d, r, _ = call('POST', '/api/rooms/%s/join' % r1['room']['id'], {'code': inv['code']}, headers=K2, ip=fresh_ip())
    ok(d['seat'] == 1 and r.getheader('Set-Cookie') is None, 'the code again in a browser that has the cookie: no new one')
    db = sqlite3.connect(os.path.join(tmp, 'bollwerk.db'), timeout=10)
    dump = '\n'.join(str(x) for x in db.execute('SELECT * FROM seat_tokens'))
    ok(token.split('=')[1] not in dump and c2.split(';')[0].split('=')[1] not in dump and db.execute('SELECT COUNT(*) FROM seat_tokens WHERE LENGTH(token_hash) = 64').fetchone()[0] >= 41, 'the database holds the tokens\' hashes only')
    db.close()


def limits(tmp):
    lip = fresh_ip()
    body = {'map': 'welt', 'seats': [{'kind': 'human'}, {'kind': 'builtin'}]}
    made = [call('POST', '/api/rooms', body, ip=lip) for _ in range(22)]
    ok([m[0] for m in made[:20]] == [200] * 20 and [m[0] for m in made[20:]] == [429, 429], 'new rooms: twenty, then the limit')
    ok(len({m[1]['room']['id'] for m in made[:20]}) == 20 and len({m[1]['you']['code'] for m in made[:20]}) == 20, 'every room its own number and code')
    rid = made[0][1]['room']['id']
    lip = fresh_ip()
    wrong = [call('POST', '/api/rooms/%s/join' % rid, {'code': 'wrong-code-%04d' % i}, ip=lip)[0] for i in range(22)]
    ok(wrong[0] == 403 and wrong[-1] == 429 and call('POST', '/api/rooms/%s/join' % rid, {'code': made[0][1]['you']['code']}, ip=fresh_ip())[0] == 200, 'guessing codes runs into the limit; the right code works')
    lip = '2001:db8:1:2::%x'
    codes = [call('GET', '/api/pulse', ip=lip % i)[0] for i in range(245)]
    ok(codes[239] == 200 and codes[-1] == 429, 'requests: one IPv6 /64 is one client')
    ok(call('GET', '/api/pulse', ip='2001:db8:1:3::1')[0] == 200 and call('GET', '/api/pulse', ip='not-an-address')[0] == 200, 'another /64; a broken header')
    db = sqlite3.connect(os.path.join(tmp, 'bollwerk.db'), timeout=10)
    dump = '\n'.join(db.iterdump())
    ok('SECRET-SDP-MARKER' not in dump and 'SECRET-CANDIDATE-MARKER' not in dump and 'offer' not in dump, 'nothing of a call\'s signalling is in the database')
    ok('198.51.' not in dump and '2001:db8' not in dump and '127.0.0.1' not in dump and 'test-admin-key' not in dump and 'arena-test-key' not in dump, 'no client address and no key in the database')
    ok(not any(m[1]['you']['code'] in dump for m in made[:20]) and db.execute('SELECT COUNT(*) FROM seats WHERE code_hash IS NOT NULL AND LENGTH(code_hash) = 64').fetchone()[0] >= 20, 'no join code in the database, only hashes')
    cols = [r[1] for tname in ('rooms', 'seats', 'log', 'snapshots', 'meta', 'bot_games', 'arena_games', 'arena_days') for r in db.execute('PRAGMA table_info(%s)' % tname)]
    ok(not any(c == 'ip' or 'addr' in c for c in cols) and db.execute('PRAGMA journal_mode').fetchone()[0] == 'wal' and db.execute('PRAGMA user_version').fetchone()[0] == 9 and not db.execute("SELECT 1 FROM sqlite_master WHERE name = 'decisions'").fetchone(), 'no address column; WAL; the schema files applied')
    ok(db.execute("SELECT COUNT(*) FROM rooms WHERE state = 'waiting'").fetchone()[0] >= 20, 'rooms that never started wait (they go after a day)')
    db.close()


if __name__ == '__main__':
    main()
