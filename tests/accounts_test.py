#!/usr/bin/env python3
"""accounts_test.py -- the accounts plug-in from outside: the WebAuthn ceremonies against a software authenticator,
sessions, CSRF, seats, profiles, the admin mark, deletion

   starts server/server.py twice on spare loopback ports with temporary databases (never the live one):
     1. with a stand-in `webauthn` that cannot be imported  ─▶ the site runs, accounts answer "unavailable"
     2. switched off (BOLLWERK_ACCOUNTS=off, the default)    ─▶ the site runs, accounts answer "Anmeldung kommt bald"
     3. switched on, the real library, RP ID localhost       ─▶ everything below
   Authenticator (this file): a P-256 (or RSA) key pair, attestation objects (fmt none) and assertions built by
   hand, with knobs to break one thing at a time: challenge, origin, RP ID, type, flags, signature, counter.

   Needs the site image's packages (webauthn, cryptography, cbor2). Run it in the image, capped:
     docker run --rm --network none --cpus=1 --cpu-shares=128 --memory=500m --cgroup-parent=socom-heavy.slice \
       -e PYTHONDONTWRITEBYTECODE=1 -v "$PWD":/repo:ro --tmpfs /tmp:size=64m bollwerk-web:1 python /repo/tests/accounts_test.py
   On a Python without them only part 1 runs (and says so).
"""
import base64
import hashlib
import http.client
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PORT = int(os.environ.get('TEST_PORT', '18141'))
PLUGINS = os.environ.get('ACCOUNTS_PLUGINS', os.path.join(ROOT, 'server', 'plugins'))
ORIGIN = 'http://localhost:%d' % PORT
RP_ID = 'localhost'
checks = 0
ip_n = [0]

try:
    import cbor2
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import ec, ed25519, padding, rsa
    from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
    import webauthn  # noqa: F401
    FULL = True
except ImportError:
    FULL = False


def ok(cond, what):
    global checks
    checks += 1
    if not cond:
        raise AssertionError('FAILED: ' + what)


def fresh_ip():
    ip_n[0] += 1
    return '203.0.113.%d' % ip_n[0] if ip_n[0] < 250 else '198.51.%d.%d' % (ip_n[0] // 250, ip_n[0] % 250)


def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode()


def unb64(text):
    return base64.urlsafe_b64decode(text + '=' * (-len(text) % 4))


class Browser:
    """one browser: its cookie jar, its client address; POSTs carry what account.js sends (Origin, X-Bollwerk)"""
    def __init__(self, ip=None, agent='Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0'):
        self.jar, self.ip, self.agent, self.set_cookies, self.fixed = {}, ip or fresh_ip(), agent, [], bool(ip)

    def call(self, method, path, body=None, headers=None, plain=False):
        c = http.client.HTTPConnection('127.0.0.1', PORT, timeout=15)
        h = {'CF-Connecting-IP': self.ip, 'User-Agent': self.agent, 'Host': 'localhost:%d' % PORT}
        if self.jar:
            h['Cookie'] = '; '.join('%s=%s' % kv for kv in self.jar.items())
        data = None
        if method == 'POST':
            data = json.dumps(body if body is not None else {}).encode()
            h['Content-Type'] = 'application/json'
            if not plain:
                h.update({'Origin': ORIGIN, 'X-Bollwerk': '1'})
        h.update(headers or {})
        for k in [k for k, v in h.items() if v is None]:
            del h[k]
        c.request(method, path, body=data, headers=h)
        r = c.getresponse()
        payload = r.read()
        c.close()
        self.set_cookies = r.headers.get_all('Set-Cookie') or []
        for sc in self.set_cookies:
            name, _, value = sc.split(';')[0].partition('=')
            if 'Max-Age=0' in sc:
                self.jar.pop(name, None)
            else:
                self.jar[name] = value
        out = json.loads(payload) if r.getheader('Content-Type', '').startswith('application/json') and payload else None
        self.last = r
        return r.status, out

    def roam(self):
        """a new client address (its own limit buckets), the same cookies; not for a browser made with a fixed address"""
        if not self.fixed:
            self.ip = fresh_ip()

    def get(self, path, **kw):
        return self.call('GET', path, **kw)

    def post(self, path, body=None, **kw):
        return self.call('POST', path, body, **kw)


class Authenticator:
    """a software passkey: one key pair per credential, discoverable (it remembers the user handle)"""
    def __init__(self, alg=-7, counting=True, synced=False, uv=True):
        self.alg, self.counting, self.synced, self.uv, self.count = alg, counting, synced, uv, 0
        self.key = self.cred_id = self.user_handle = None

    def cose(self):
        pub = self.key.public_key()
        if self.alg == -7:
            n = pub.public_numbers()
            return cbor2.dumps({1: 2, 3: -7, -1: 1, -2: n.x.to_bytes(32, 'big'), -3: n.y.to_bytes(32, 'big')})
        if self.alg == -257:
            n = pub.public_numbers()
            return cbor2.dumps({1: 3, 3: -257, -1: n.n.to_bytes(256, 'big'), -2: n.e.to_bytes(3, 'big')})
        return cbor2.dumps({1: 1, 3: -8, -1: 6, -2: pub.public_bytes(Encoding.Raw, PublicFormat.Raw)})

    def sign(self, data):
        if self.alg == -7:
            return self.key.sign(data, ec.ECDSA(hashes.SHA256()))
        if self.alg == -257:
            return self.key.sign(data, padding.PKCS1v15(), hashes.SHA256())
        return self.key.sign(data)

    def auth_data(self, rp_id, attested, up=True, count=None):
        flags = (1 if up else 0) | (4 if self.uv else 0) | (0x18 if self.synced else 0) | (0x40 if attested else 0)
        out = hashlib.sha256(rp_id.encode()).digest() + bytes([flags]) + (self.count if count is None else count).to_bytes(4, 'big')
        if attested:
            out += bytes(16) + len(self.cred_id).to_bytes(2, 'big') + self.cred_id + self.cose()
        return out

    @staticmethod
    def client_data(kind, challenge, origin, cross=False):
        return json.dumps({'type': kind, 'challenge': challenge, 'origin': origin, 'crossOrigin': cross}, separators=(',', ':')).encode()

    def create(self, options, origin=ORIGIN, rp_id=None, challenge=None, kind='webauthn.create', up=True, cred_id=None, cross=False):
        pk = options['publicKey']
        self.key = ec.generate_private_key(ec.SECP256R1()) if self.alg == -7 else rsa.generate_private_key(65537, 2048) if self.alg == -257 else ed25519.Ed25519PrivateKey.generate()
        self.cred_id = cred_id or os.urandom(32)
        self.user_handle = unb64(pk['user']['id'])
        self.count = 1 if self.counting else 0
        cd = self.client_data(kind, challenge or pk['challenge'], origin, cross)
        att = cbor2.dumps({'fmt': 'none', 'attStmt': {}, 'authData': self.auth_data(rp_id or pk['rp']['id'], True, up)})
        return {'id': b64(self.cred_id), 'rawId': b64(self.cred_id), 'type': 'public-key', 'authenticatorAttachment': 'platform',
                'response': {'clientDataJSON': b64(cd), 'attestationObject': b64(att), 'transports': ['internal', 'hybrid']}, 'clientExtensionResults': {}}

    def get(self, options, origin=ORIGIN, rp_id=None, challenge=None, kind='webauthn.get', up=True, count=None, bad_signature=False, cred_id=None, user_handle=None, cross=False):
        pk = options['publicKey']
        if self.counting and count is None:
            self.count += 1
        ad = self.auth_data(rp_id or pk['rpId'], False, up, count)
        cd = self.client_data(kind, challenge or pk['challenge'], origin, cross)
        sig = self.sign(ad + hashlib.sha256(cd).digest())
        if bad_signature:
            sig = sig[:-2] + bytes([sig[-2] ^ 0x55, sig[-1]])
        cid = cred_id or self.cred_id
        return {'id': b64(cid), 'rawId': b64(cid), 'type': 'public-key', 'authenticatorAttachment': 'platform',
                'response': {'clientDataJSON': b64(cd), 'authenticatorData': b64(ad), 'signature': b64(sig), 'userHandle': b64(user_handle or self.user_handle)}, 'clientExtensionResults': {}}


ADMIN = {'X-Admin-Key': 'test-only-account-metrics'}


def start(tmp, extra_env=None, path=None):
    env = dict(os.environ)
    env.update(BOLLWERK_PLUGINS=PLUGINS, BOLLWERK_DATA=tmp, BOLLWERK_PORT=str(PORT), BOLLWERK_BIND='127.0.0.1', BOLLWERK_RP_ID=RP_ID, BOLLWERK_ORIGIN=ORIGIN, BOLLWERK_ACCOUNTS='on', BOLLWERK_REFEREE='off', BOLLWERK_TEST_HOOKS='1', BOLLWERK_FLUSH_HUMAN_S='0.2', BOLLWERK_SWEEP_S='0.1',
               PYTHONDONTWRITEBYTECODE='1')
    env.update(extra_env or {})
    if path:
        env['PYTHONPATH'] = path
    srv = subprocess.Popen([sys.executable, os.path.join(ROOT, 'server', 'server.py')], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    for _ in range(200):
        try:
            Browser().get('/api/pulse')
            with sqlite3.connect(os.path.join(tmp, 'bollwerk.db')) as db:
                db.execute("INSERT INTO meta(key,value) VALUES ('admin_key_sha256',?)",
                           (hashlib.sha256(ADMIN['X-Admin-Key'].encode()).hexdigest(),))
            return srv
        except OSError:
            time.sleep(0.05)
    srv.terminate()
    raise SystemExit('the server did not start: ' + srv.communicate()[0].decode())


def stop(srv, secrets_=()):
    srv.terminate()
    out = srv.communicate(timeout=5)[0].decode()
    if 'Traceback' in out or 'error:' in out:
        print(out)
        raise SystemExit('the server logged an error')
    for s in secrets_:
        ok(s not in out, 'no cookie, token or code in the server\'s log')
    return out


def main():
    tmp = tempfile.mkdtemp(prefix='bollwerk-acct-')
    try:
        stub = os.path.join(tmp, 'stub')
        os.makedirs(stub)
        with open(os.path.join(stub, 'webauthn.py'), 'w') as f:
            f.write("raise ImportError('no webauthn here', name='webauthn')\n")
        os.makedirs(os.path.join(tmp, 'a'))
        srv = start(os.path.join(tmp, 'a'), path=stub)
        try:
            unavailable('unavailable', 'down')
        finally:
            stop(srv)
        os.makedirs(os.path.join(tmp, 'off'))
        srv = start(os.path.join(tmp, 'off'), {'BOLLWERK_ACCOUNTS': 'off'})
        try:
            unavailable('kommt bald', 'idle')
        finally:
            stop(srv)
        if not FULL:
            print('accounts_test: %d checks passed (ONLY the "unavailable" and "off" parts: this Python has no webauthn / cryptography / cbor2; run it in the image)' % checks)
            return
        os.makedirs(os.path.join(tmp, 'b'))
        srv = start(os.path.join(tmp, 'b'))
        seen = []
        try:
            run(os.path.join(tmp, 'b'), seen)
        finally:
            stop(srv, seen)
        print('accounts_test: all %d checks passed' % checks)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def unavailable(word, lamp):
    """the library is missing (word 'unavailable'), or the switch BOLLWERK_ACCOUNTS is off ('kommt bald')"""
    b = Browser()
    st, d = b.get('/api/account/me')
    ok(st == 200 and d['available'] is False and d['user'] is None and word in d['note'], '%s: me says so' % word)
    for path in ('register/options', 'register/verify', 'login/options', 'login/verify', 'passkeys/options', 'passkeys/verify'):
        st, d = b.post('/api/account/' + path, {'name': 'Jemand'})
        ok(st == 503 and word in d['error'], '%s: %s answers 503' % (word, path))
    st, d = b.get('/api/status', headers=ADMIN)
    svc = [s for s in d['services'] if s['name'].startswith('Anmeldung')]
    ok(st == 200 and svc and svc[0]['state'] == lamp and [t for t in d['tiles'] if t['k'] == 'Konten'], 'the site runs; System shows the service as down and the tile')
    ok(b.get('/api/rank')[1]['accounts'] is True and b.get('/api/account/system', headers=ADMIN)[1]['available'] is False and b.get('/api/account/profile/abcdefghijkl')[0] == 404, 'reading works without the library')
    st, d = b.post('/api/rooms', {'map': 'welt', 'name': 'Gast', 'seats': [{'kind': 'human'}, {'kind': 'builtin'}]}, plain=True)
    ok(st == 200 and b.get('/api/rooms/' + d['room']['id'])[1]['seats'][0]['profile'] is None, 'rooms work, a guest seat has no profile')


def refused(b, reason):
    return b.get('/api/account/system', headers=ADMIN)[1]['refused'].get(reason, 0)


def register(b, name, auth=None, rooms=None, **tamper):
    auth = auth or Authenticator()
    b.roam()
    st, opts = b.post('/api/account/register/options', {'name': name})
    if st != 200:
        return st, opts, auth
    body = {'credential': auth.create(opts, **tamper)}
    if rooms is not None:
        body['rooms'] = rooms
    st, d = b.post('/api/account/register/verify', body)
    return st, d, auth


def login(b, auth, rooms=None, **tamper):
    b.roam()
    st, opts = b.post('/api/account/login/options')
    if st != 200:
        return st, opts
    body = {'credential': auth.get(opts, **tamper)}
    if rooms is not None:
        body['rooms'] = rooms
    return b.post('/api/account/login/verify', body)


def new_room(b, name='Gast', plain=True, seats=None):
    st, d = b.post('/api/rooms', {'map': 'welt', 'name': name, 'seats': seats or [{'kind': 'human'}, {'kind': 'builtin'}]}, plain=plain)
    assert st == 200, d
    return d['room']['id'], d['you']['code']


SNAP = {'k': 'snap', 'o': [0, 1] * 21, 'a': [1] * 42, 'cur': 0, 'phase': 'attack', 'turn': 1, 'alive': [1, 1]}


def play(b, rid, code, winner, plain=True):
    """the seat joins (it becomes the host), records the first snap and the end"""
    st, d = b.post('/api/rooms/%s/join' % rid, {'code': code} if code else {'account': True}, plain=plain)
    assert st == 200 and d['role'] == 'player', d
    snap = dict(SNAP, alive=[1] * len(d['room']['seats']))
    body = {'base': d['end'], 'batch': int(time.time() * 1000), 'entries': [{'kind': 'event', 'data': snap}, {'kind': 'event', 'data': {'k': 'over', 'winner': winner}}]}
    if code:
        body['code'] = code
    st, d = b.post('/api/rooms/%s/log' % rid, body, plain=plain)
    assert st == 200, d


def run(tmp, seen):
    db = sqlite3.connect(os.path.join(tmp, 'bollwerk.db'), timeout=10)
    one = lambda sql, args=(): db.execute(sql, args).fetchone()      # noqa: E731

    class Write:
        """the test's own change in the database: the server holds its write transaction open between its flushes
        (0.2 s here), so the statement waits for the lock"""
        def execute(self, sql, args=()):
            for _ in range(100):
                try:
                    db.execute(sql, args)
                    return db.commit()
                except sqlite3.OperationalError:
                    db.rollback()
                    time.sleep(0.05)
            raise SystemExit('the database stays locked')

        def commit(self):
            pass
    dbw = Write()

    # --- CSRF: every POST of the accounts needs our Origin and the custom header
    b = Browser()
    ok(b.post('/api/account/login/options', plain=True)[0] == 403, 'CSRF: no Origin, no X-Bollwerk: refused')
    ok(b.post('/api/account/login/options', headers={'X-Bollwerk': None})[0] == 403 and b.post('/api/account/login/options', headers={'Origin': None})[0] == 403, 'CSRF: one of the two is not enough')
    ok(b.post('/api/account/login/options', headers={'Origin': 'https://evil.example'})[0] == 403 and b.post('/api/account/logout', headers={'Origin': 'http://localhost:1'})[0] == 403, 'CSRF: a foreign origin is refused')
    st, d = b.get('/api/account/me')
    ok(st == 200 and d == {'available': True, 'note': None, 'fresh': False, 'user': None}, 'me: nobody')
    ok(b.get('/api/account/passkeys')[0] == 401 and b.post('/api/account/claim', {'rooms': []})[0] == 401 and
       b.post('/api/account/delete', {'name': 'x'})[0] == 401 and b.post('/api/account/passkeys/options')[0] == 401 and b.post('/api/account/passkeys/1/delete')[0] == 401 and
       b.post('/api/account/sessions/1/delete')[0] == 401, 'everything of an account needs a session')

    # --- display names
    for bad in ('ab', 'x' * 21, '<b>Karl</b>', 'Karl&Co', 'a/b', '"Karl"', ' _Karl', 'Admin', 'ADMIN', 'ａｄｍｉｎ', 'System', 'Kaiserfall', 'Kaiserfall-Team', 'The Moderator', 'Spieler 1', 'Computer 3', 'Gast', 'bot',
                'Betreiber', 'Ehemaliger Spieler', 'a.-.', 12):
        st, d = b.post('/api/account/register/options', {'name': bad})
        b.roam()
        ok(st == 400 and 'publicKey' not in d, 'a display name that is refused: %r' % (bad,))
    ok(not b.jar, 'a refused name starts no ceremony')

    # --- registration: the options
    st, opts = b.post('/api/account/register/options', {'name': '  Karl  der   Große '})
    pk = opts['publicKey']
    ok(st == 200 and pk['rp'] == {'name': 'Kaiserfall', 'id': RP_ID} and pk['user']['name'] == 'Karl der Große' and pk['user']['displayName'] == 'Karl der Große', 'creation options: the RP, the cleaned name')
    ok(len(unb64(pk['user']['id'])) == 32 and len(unb64(pk['challenge'])) == 32, 'a random 32-byte user handle and challenge')
    ok(pk['authenticatorSelection'] == {'residentKey': 'required', 'requireResidentKey': True, 'userVerification': 'preferred'} and pk['attestation'] == 'none', 'a discoverable credential is required, user verification preferred, attestation none')
    ok([p['alg'] for p in pk['pubKeyCredParams']] == [-7, -257] and pk['excludeCredentials'] == [] and pk['timeout'] == 300000, 'ES256 first, RS256 second; nothing to exclude yet')
    sc = b.set_cookies[0]
    ok(sc.startswith('bollwerk_auth=') and 'HttpOnly' in sc and 'Secure' in sc and 'SameSite=Strict' in sc and 'Path=/api/account' in sc and 'Max-Age=300' in sc, 'the ceremony cookie: HttpOnly, Secure, SameSite=Strict, 5 minutes')
    ok(one('SELECT COUNT(*) FROM accounts')[0] == 0 and one('SELECT kind, name FROM account_challenges') == ('register', 'Karl der Große'), 'no account before the passkey exists; the challenge waits')
    st2, opts2 = b.post('/api/account/register/options', {'name': 'Karl der Große'})
    ok(st2 == 200 and opts2['publicKey']['challenge'] != pk['challenge'] and opts2['publicKey']['user']['id'] != pk['user']['id'] and one('SELECT COUNT(*) FROM account_challenges')[0] == 1,
       'asking again: a new challenge and handle, the old challenge is gone')

    # --- registration: every refusal, each with the same message
    a = Authenticator()
    n0 = refused(b, 'register:no_challenge')
    st, d = b.post('/api/account/register/verify', {'credential': a.create(opts)})
    ok(st == 400 and refused(b, 'register:challenge') == 1, 'the replaced (old) challenge is refused')
    msg = d['error']
    st, d = b.post('/api/account/register/verify', {'credential': a.create(opts2)})
    ok(st == 400 and d['error'] == msg and refused(b, 'register:no_challenge') == n0 + 1, 'the challenge was used up by the failed try: single use, also the right answer comes too late')
    cases = [('challenge', dict(challenge=b64(os.urandom(32)))), ('origin', dict(origin='https://evil.example')), ('origin', dict(origin='https://localhost:%d' % PORT)),
             ('rp_id', dict(rp_id='evil.example')), ('user_presence', dict(up=False)), ('type', dict(kind='webauthn.get')), ('cross_origin', dict(cross=True))]
    for reason, tamper in cases:
        before = refused(b, 'register:' + reason)
        st, d, _ = register(b, 'Karl der Große', **tamper)
        ok(st == 400 and d['error'] == msg and refused(b, 'register:' + reason) == before + 1 and 'bollwerk_session' not in b.jar, 'registration refused: ' + reason + ' ' + str(tamper))
    st, d, _ = register(b, 'Karl der Große', Authenticator(alg=-8))
    ok(st == 400 and d['error'] == msg and refused(b, 'register:attestation') == 1, 'registration refused: an algorithm that was not offered (EdDSA)')
    st, opts = b.post('/api/account/register/options', {'name': 'Karl der Große'})
    dbw.execute('UPDATE account_challenges SET expires = ?', (int(time.time()) - 1,))
    st, d = b.post('/api/account/register/verify', {'credential': a.create(opts)})
    ok(st == 400 and d['error'] == msg and refused(b, 'register:expired_challenge') == 1, 'registration refused: the challenge expired')
    st, opts = b.post('/api/account/register/options', {'name': 'Karl der Große'})
    other = Browser()
    st, d = other.post('/api/account/register/verify', {'credential': a.create(opts)})
    ok(st == 400 and d['error'] == msg, 'registration refused: another browser (no ceremony cookie) cannot use this browser\'s challenge')
    other.post('/api/account/login/options')
    st, d = other.post('/api/account/register/verify', {'credential': a.create(opts)})
    ok(st == 400 and refused(b, 'register:wrong_ceremony') == 1, 'registration refused: a login challenge does not register')
    st, d = b.post('/api/account/register/verify', {'credential': {'id': 'x', 'rawId': 'x', 'type': 'public-key', 'response': {}}})
    ok(st == 400 and d['error'] == msg and b.post('/api/account/register/verify', {})[0] == 400, 'registration refused: a malformed credential')
    ok(one('SELECT COUNT(*) FROM accounts')[0] == 0 and one('SELECT COUNT(*) FROM account_sessions')[0] == 0, 'after all refusals: no account, no session')

    # --- registration: the good path, from inside a game (the browser holds two join codes)
    guest = Browser()
    rid1, code1 = new_room(b, 'Karlchen')
    rid2, code2 = new_room(b, 'Karlchen')
    ridg, codeg = new_room(guest, 'Gast#4711')
    play(b, rid1, code1, 0)
    seen += [code1, code2]
    st, d, karl = register(b, 'Karl der Große', rooms=[{'id': rid1, 'code': code1}, {'id': rid2.upper(), 'code': code2}, {'id': ridg, 'code': 'wrong-code-0123456789'},
                                                        {'id': 'ZZZZZZ', 'code': code1}])
    ok(st == 200 and d['user']['name'] == 'Karl der Große' and d['user']['admin'] is False and len(d['user']['id']) == 12, 'registered: the user, a public id of 12 random characters')
    ok([(c['id'], c['status']) for c in d['claimed']] == [(rid1, 'linked'), (rid2, 'linked'), (ridg, 'invalid'), ('ZZZZZZ', 'gone')], 'the seats of this browser are claimed: valid codes linked, a wrong code not, a room that is gone')
    pid = d['user']['id']
    sc = [c for c in b.set_cookies if c.startswith('bollwerk_session=')][0]
    token = b.jar['bollwerk_session']
    seen.append(token)
    ok('HttpOnly' in sc and 'Secure' in sc and 'SameSite=Lax' in sc and 'Path=/;' in sc + ';' and 'Max-Age=%d' % (60 * 86400) in sc and len(token) >= 43, 'the session cookie: HttpOnly, Secure, SameSite=Lax, Path=/, 60 days')
    ok('bollwerk_auth' not in b.jar, 'the ceremony cookie is removed')
    row = one('SELECT token_hash, label FROM account_sessions')
    ok(row[0] == hashlib.sha256(token.encode()).hexdigest() and row[1] == 'Firefox · Linux', 'the database holds the token\'s SHA-256 and a coarse device label')
    with open(os.path.join(tmp, 'bollwerk.db'), 'rb') as f:
        raw = f.read()
    wal = os.path.join(tmp, 'bollwerk.db-wal')
    if os.path.exists(wal):
        with open(wal, 'rb') as f:
            raw += f.read()
    ok(token.encode() not in raw and code1.encode() not in raw, 'neither the session token nor a join code is anywhere in the database files')
    cred = one('SELECT credential_id, public_key, alg, sign_count, transports, synced, user_verified, label FROM account_credentials')
    key = cbor2.loads(cred[1])
    ok(cred[0] == karl.cred_id and key[1] == 2 and key[3] == -7 and key[-1] == 1 and len(key[-2]) == 32 and len(key[-3]) == 32 and cred[2] == -7, 'the public key is stored in COSE form (EC2, ES256, P-256)')
    ok(cred[3] == 1 and json.loads(cred[4]) == ['internal', 'hybrid'] and cred[5] == 0 and cred[6] == 1, 'counter, transports and flags are kept')
    acct = one('SELECT user_handle, name, name_key, public_id FROM accounts')
    ok(acct[0] == karl.user_handle and acct[2] == 'karldergrosse' and acct[3] == pid, 'the account: the handle the passkey holds, the folded name')
    st, d = b.get('/api/account/me')
    ok(d['user'] == {'id': pid, 'name': 'Karl der Große', 'admin': False, 'since': d['user']['since'], 'lang': None} and d['fresh'] is True, 'me: logged in, the passkey was just shown')
    ok(Browser().post('/api/account/register/options', {'name': 'karl  der grosse'})[0] == 409 and Browser().post('/api/account/register/options', {'name': 'Karl der Kleine'})[0] == 200 and Browser().post('/api/account/register/options', {'name': 'KARL.DER-GROßE'})[0] == 409 and
       Browser().post('/api/account/register/options', {'name': 'Karl der Große'})[0] == 409, 'a name is taken once, whatever its case, separators and ß / ss')
    ok(b.post('/api/account/register/options', {'name': 'Zweitkonto'})[0] == 409, 'no second account while logged in')
    st, d = Browser().post('/api/account/register/options')
    ok(st == 200 and 3 <= len(d['publicKey']['user']['name']) <= 20, 'nobody is asked for a name: a free one is given: ' + str(d.get('publicKey', d))[:80])
    st, d = b.post('/api/account/name', {'name': 'Karl der Kühne'})
    ok(st == 200 and d['user']['name'] == 'Karl der Kühne' and d['passkey']['userId'] and b.get('/api/account/me')[1]['user']['name'] == 'Karl der Kühne', 'another name, at any time')
    ok(Browser().post('/api/account/register/options', {'name': 'Karl der Große'})[0] == 200 and Browser().post('/api/account/register/options', {'name': 'karl der kühne'})[0] == 409, 'the old name is free again, the new one is taken')
    ok([b.post('/api/account/name', {'name': x})[0] for x in ('ab', 'Kaiserfall', None)] == [400] * 3 and Browser().post('/api/account/name', {'name': 'Jemand'})[0] == 401, 'a name that is refused; nobody renames without a session')
    ok(b.post('/api/account/name', {'name': 'Karl der Große'})[0] == 200, 'and back')
    st, d, _ = register(Browser(), 'Dieb', cred_id=karl.cred_id)
    ok(st == 400 and refused(b, 'register:duplicate_credential') == 1 and one('SELECT COUNT(*) FROM accounts')[0] == 1, 'a credential id that exists is refused, and no account stays behind')

    # --- the seats: names, profiles, access without the code
    room = b.get('/api/rooms/' + rid1)[1]
    ok(room['seats'][0]['profile'] == pid and room['seats'][0]['name'] == 'Karl der Große' and room['seats'][1]['profile'] is None, 'the claimed seat shows the profile and the account\'s name')
    ok(guest.get('/api/rooms/' + ridg)[1]['seats'][0] | {} and guest.get('/api/rooms/' + ridg)[1]['seats'][0]['name'] == 'Gast#4711' and guest.get('/api/rooms/' + ridg)[1]['seats'][0]['profile'] is None, 'a guest keeps his number')
    st, d = b.post('/api/account/claim', {'rooms': [{'id': rid1, 'code': code1}]})
    ok(st == 200 and d['claimed'] == [{'id': rid1, 'seat': 0, 'status': 'own'}], 'claiming again: already mine')
    thief = Browser()
    st, d, eve = register(thief, 'Eve Zweite', rooms=[{'id': rid1, 'code': code1}])
    ok(st == 200 and d['claimed'] == [{'id': rid1, 'seat': 0, 'status': 'taken'}] and b.get('/api/rooms/' + rid1)[1]['seats'][0]['profile'] == pid, 'a seat of another account is not taken over, and it says so')
    eid = d['user']['id']
    ok(thief.post('/api/account/claim', {'rooms': [{'id': rid1, 'code': code1}] * 31})[0] == 400 and thief.post('/api/account/claim', {'rooms': [{'id': 7}]})[0] == 400 and
       thief.post('/api/account/claim', {'rooms': 'x'})[0] == 400, 'claim: at most 30, well-formed')
    wrong = [thief.post('/api/account/claim', {'rooms': [{'id': rid2, 'code': 'guess-%020d' % i}]})[0] for i in range(25)]
    ok(wrong[0] == 200 and 429 in wrong, 'guessing codes through claim runs into a limit')
    rid3, code3 = new_room(b, 'egal', plain=False)
    seen.append(code3)
    room = b.get('/api/rooms/' + rid3)[1]
    ok(room['seats'][0]['profile'] == pid and room['seats'][0]['name'] == 'Karl der Große', 'a room made while logged in is the account\'s at once, under its name')
    rid4 = new_room(guest, 'Offen', seats=[{'kind': 'human'}, {'kind': 'human', 'open': True}])[0]
    st, d = thief.post('/api/rooms/%s/join' % rid4, {'seat': 1, 'name': 'Irgendwer'}, plain=False)
    ok(st == 200 and d['role'] == 'player' and thief.get('/api/rooms/' + rid4)[1]['seats'][1] | {} and thief.get('/api/rooms/' + rid4)[1]['seats'][1]['profile'] == eid and
       thief.get('/api/rooms/' + rid4)[1]['seats'][1]['name'] == 'Eve Zweite', 'an open seat taken while logged in is linked too')
    phone = Browser(agent='Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36')
    st, d = login(phone, karl)
    ok(st == 200 and d['user']['id'] == pid and d['claimed'] == [], 'login on a second device with the same (synced or roaming) passkey')
    seen.append(phone.jar['bollwerk_session'])
    st, d = phone.post('/api/rooms/mine', {'rooms': [], 'account': True}, plain=False)
    ok(st == 200 and sorted(m['id'] for m in d['rooms']) == sorted([rid2, rid3]) and all(m['account'] for m in d['rooms']), 'the second device sees the account\'s rooms that are not over, without any code')
    st, d = phone.post('/api/rooms/%s/join' % rid2, {'account': True}, plain=False)
    ok(st == 200 and d['role'] == 'player' and d['seat'] == 0, 'and enters its seat without the code')
    ok(phone.post('/api/rooms/%s/presence' % rid2, {'state': 'here'}, plain=False)[0] == 200 and thief.post('/api/rooms/%s/presence' % rid2, {'state': 'here'}, plain=False)[0] == 403 and
       guest.post('/api/rooms/%s/presence' % rid2, {'state': 'here'})[0] == 403, 'another account and a guest do not')
    ok(phone.post('/api/rooms/%s/presence' % rid2, {'state': 'here'}, headers={'Origin': 'https://evil.example'})[0] == 403 and phone.post('/api/rooms/%s/presence' % rid2, {'state': 'here'}, plain=True)[0] == 403,
       'a foreign page (or no Origin) does not act as the account, cookie or not')
    ok(guest.post('/api/rooms/%s/join' % rid2, {'code': code2})[1]['role'] == 'player', 'the join code still opens the seat (the first device keeps playing)')

    # the browser's way after login (account.js): POST /api/rooms/mine {claim: true} with what it holds: a code, or the seat cookie
    cg = Browser()
    ridc, codec = new_room(cg, 'Keks')
    ridd, coded = new_room(cg, 'Krümel')
    ok(cg.post('/api/rooms/%s/join' % ridc, {'code': codec})[1]['role'] == 'player' and any(k.startswith('s_') for k in cg.jar), 'a guest joins with the code: from now on the seat cookie opens the room')
    ok(cg.post('/api/rooms/mine', {'rooms': [{'id': ridc, 'code': None}], 'claim': True}, plain=False)[1]['rooms'][0]['room']['seats'][0]['profile'] is None, 'claim without a login links nothing')
    st, d, _ = register(cg, 'Keks Konto')
    cid = d['user']['id']
    st, d = cg.post('/api/rooms/mine', {'rooms': [{'id': ridc, 'code': None}, {'id': ridd, 'code': coded}, {'id': rid1, 'code': code1}], 'claim': True}, headers={'X-Bollwerk': None})
    ok(st == 200 and [m['room']['seats'][0]['profile'] for m in d['rooms'] if not m.get('gone')] == [None, None, pid], 'claim without the site\'s header links nothing')
    st, d = cg.post('/api/rooms/mine', {'rooms': [{'id': ridc, 'code': None}, {'id': ridd, 'code': coded}, {'id': rid1, 'code': code1}], 'claim': True}, plain=False)
    ok(st == 200 and [(m['id'], m['room']['seats'][m['seat']]['profile'], m['room']['seats'][m['seat']]['name']) for m in d['rooms']] == [(ridc, cid, 'Keks Konto'), (ridd, cid, 'Keks Konto'), (rid1, pid, 'Karl der Große')],
       'claim through "my rooms": the seat held by cookie and the one held by code are linked; another account\'s seat stays')
    ok(cg.post('/api/account/delete', {'name': 'Keks Konto'})[0] == 200, 'that account goes again')

    # --- login: the options and the good path
    st, opts = Browser().post('/api/account/login/options')
    pk = opts['publicKey']
    ok(st == 200 and pk['rpId'] == RP_ID and pk['allowCredentials'] == [] and pk['userVerification'] == 'preferred' and len(unb64(pk['challenge'])) == 32, 'request options: empty allowCredentials (the browser offers the passkeys), a fresh challenge')
    ok(one('SELECT sign_count, last_used FROM account_credentials WHERE credential_id = ?', (karl.cred_id,))[0] == 2, 'the counter moved with the login')

    # --- login: every refusal, the same message each time
    lb = Browser()
    st, d = login(lb, karl, challenge=b64(os.urandom(32)))
    ok(st == 400 and refused(b, 'login:challenge') == 1, 'login refused: wrong challenge')
    lmsg = d['error']
    st, opts = lb.post('/api/account/login/options')
    assertion = karl.get(opts)
    ok(lb.post('/api/account/login/verify', {'credential': assertion})[0] == 200, 'a good login')
    seen.append(lb.jar['bollwerk_session'])
    n0 = refused(b, 'login:no_challenge')
    st, d = lb.post('/api/account/login/verify', {'credential': assertion})
    ok(st == 400 and d['error'] == lmsg and refused(b, 'login:no_challenge') == n0 + 1, 'login refused: the same assertion again (the challenge is used up)')
    lb.post('/api/account/login/options')
    st, d = lb.post('/api/account/login/verify', {'credential': assertion})
    ok(st == 400 and refused(b, 'login:challenge') == 2, 'login refused: an old assertion against a new challenge')
    stranger = Authenticator()
    stranger.key, stranger.cred_id, stranger.user_handle = ec.generate_private_key(ec.SECP256R1()), os.urandom(32), os.urandom(32)
    forger = Authenticator()
    forger.key, forger.cred_id, forger.user_handle, forger.count = ec.generate_private_key(ec.SECP256R1()), karl.cred_id, karl.user_handle, 50
    cases = [('origin', karl, dict(origin='https://evil.example')), ('rp_id', karl, dict(rp_id='evil.example')), ('signature', karl, dict(bad_signature=True)), ('user_presence', karl, dict(up=False)),
             ('type', karl, dict(kind='webauthn.create')), ('cross_origin', karl, dict(cross=True)), ('unknown_credential', stranger, {}), ('unknown_credential', karl, dict(cred_id=os.urandom(32))),
             ('user_handle', karl, dict(user_handle=eve.user_handle)), ('signature', forger, {}), ('signature', eve, dict(cred_id=karl.cred_id, user_handle=karl.user_handle))]
    for reason, auth, tamper in cases:
        before, fb = refused(b, 'login:' + reason), Browser()
        st, d = login(fb, auth, **tamper)
        ok(st == 400 and d['error'] == lmsg and refused(b, 'login:' + reason) == before + 1 and 'bollwerk_session' not in fb.jar, 'login refused: %s %s' % (reason, sorted(tamper)))
    fb = Browser()
    st, opts = fb.post('/api/account/login/options')
    dbw.execute('UPDATE account_challenges SET expires = ?', (int(time.time()) - 1,))
    st, d = fb.post('/api/account/login/verify', {'credential': karl.get(opts)})
    ok(st == 400 and d['error'] == lmsg and refused(b, 'login:expired_challenge') == 1, 'login refused: the challenge expired')
    st, opts = fb.post('/api/account/login/options')
    st, d = Browser().post('/api/account/login/verify', {'credential': karl.get(opts)})
    ok(st == 400 and d['error'] == lmsg, 'login refused: the challenge belongs to the browser that asked for it')
    ok(fb.post('/api/account/login/verify', {'credential': {'id': 'x'}})[0] == 400 and fb.post('/api/account/login/verify', {})[0] == 400, 'login refused: a malformed credential')
    # the counter: one that does not grow is refused and counted; the passkey is not locked
    stored = one('SELECT sign_count FROM account_credentials WHERE credential_id = ?', (karl.cred_id,))[0]
    for count in (stored, stored - 1, 0):
        st, d = login(Browser(), karl, count=count)
        ok(st == 400 and d['error'] == lmsg, 'login refused: the counter did not grow (%d after %d)' % (count, stored))
    ok(refused(b, 'login:counter') == 3 and one('SELECT rollbacks, sign_count FROM account_credentials WHERE credential_id = ?', (karl.cred_id,)) == (3, stored), 'counted on the passkey; the stored counter stays')
    st, d = login(Browser(), karl)
    ok(st == 200, 'the real authenticator (its counter goes on) still logs in: not locked out')
    cloud = Authenticator(counting=False, synced=True)
    cb = Browser()
    st, d, _ = register(cb, 'Wolke Sieben', cloud)
    ok(st == 200 and all(login(Browser(), cloud)[0] == 200 for _ in range(3)) and one('SELECT sign_count, synced, rollbacks FROM account_credentials WHERE credential_id = ?', (cloud.cred_id,)) == (0, 1, 0),
       'a synced passkey whose counter stays 0 logs in every time')
    rsa_key = Authenticator(alg=-257)
    st, d, _ = register(Browser(), 'RSA Ritter', rsa_key)
    ok(st == 200 and one('SELECT alg FROM account_credentials WHERE credential_id = ?', (rsa_key.cred_id,))[0] == -257 and login(Browser(), rsa_key)[0] == 200 and
       login(Browser(), rsa_key, bad_signature=True)[0] == 400, 'RS256: registration, login, a bad signature')
    nouv = Authenticator(uv=False)
    ok(register(Browser(), 'Ohne PIN', nouv)[0] == 200 and login(Browser(), nouv)[0] == 200, 'user verification is preferred, not required: a passkey without it works')

    # --- sessions
    ok(Browser().get('/api/account/me', headers={'Cookie': 'bollwerk_session=' + 'A' * 43})[1]['user'] is None and
       Browser().get('/api/account/me', headers={'Cookie': 'bollwerk_session=' + token[:-1] + ('A' if token[-1] != 'A' else 'B')})[1]['user'] is None, 'an unknown or altered token is nobody')
    st, d = phone.get('/api/account/passkeys')
    ok(st == 200 and len(d['passkeys']) == 1 and d['passkeys'][0]['rollbacks'] == 3 and d['passkeys'][0]['alg'] == 'ES256' and d['passkeys'][0]['current'] is True, 'the passkey list: one, with the counter warnings')
    labels = sorted(s['label'] for s in d['sessions'])
    ok(len(d['sessions']) == 4 and 'Chrome · Android' in labels and [s for s in d['sessions'] if s['current']][0]['label'] == 'Chrome · Android', 'the session list: every device, this one marked')
    ok(not any(k in json.dumps(d) for k in ('token', 'public_key', 'credential_id', 'user_handle')), 'no key material or token in the list')
    sid_lb = one('SELECT id FROM account_sessions WHERE token_hash = ?', (hashlib.sha256(lb.jar['bollwerk_session'].encode()).hexdigest(),))[0]
    ok(thief.post('/api/account/sessions/%d/delete' % sid_lb)[0] == 404 and phone.post('/api/account/sessions/%d/delete' % sid_lb)[0] == 200 and lb.get('/api/account/me')[1]['user'] is None,
       'a session is ended from another device; not by another account')
    # the language: the account's own, told to every one of its sessions, to nobody else
    ok(phone.get('/api/account/me')[1]['user']['lang'] is None, 'an account that never chose has no language')
    ok(phone.post('/api/account/language', {'lang': 'ja'}) == (200, {'lang': 'ja'}) and phone.get('/api/account/me')[1]['user']['lang'] == 'ja', 'a choice is kept')
    ok(phone.post('/api/account/language', {'lang': 'fr'})[0] == 400 and phone.post('/api/account/language', {'lang': None})[0] == 400 and phone.get('/api/account/me')[1]['user']['lang'] == 'ja', 'only the three')
    ok(phone.post('/api/account/language', {'lang': 'de'}, plain=True)[0] == 403 and Browser().post('/api/account/language', {'lang': 'de'})[0] == 401, 'nobody without a session')
    ok('lang' not in phone.get('/api/account/profile/' + phone.get('/api/account/me')[1]['user']['id'])[1], 'not in the public profile')
    # renewal: used after a day, the session and its cookie live on
    h = hashlib.sha256(phone.jar['bollwerk_session'].encode()).hexdigest()
    now = int(time.time())
    dbw.execute('UPDATE account_sessions SET last_seen = ?, expires = ? WHERE token_hash = ?', (now - 2 * 86400, now + 58 * 86400, h))
    st, d = phone.get('/api/account/me')
    sc = [c for c in phone.set_cookies if c.startswith('bollwerk_session=')]
    exp = one('SELECT expires, last_seen FROM account_sessions WHERE token_hash = ?', (h,))
    ok(d['user'] and sc and 'Max-Age=' in sc[0] and exp[0] >= now + 60 * 86400 - 5 and exp[1] >= now - 5, 'a session in use is renewed: the expiry moves, the cookie is sent again')
    phone.get('/api/account/me')
    ok(not phone.set_cookies, 'not at every request')
    dbw.execute('UPDATE account_sessions SET created = ?, last_seen = ? WHERE token_hash = ?', (now - 365 * 86400 + 3600, now - 86400, h))
    phone.get('/api/account/me')
    ok(one('SELECT expires FROM account_sessions WHERE token_hash = ?', (h,))[0] == exp[0], 'a year after it was opened a session is not extended any more')
    dbw.execute('UPDATE account_sessions SET created = ?, expires = ? WHERE token_hash = ?', (now, now - 1, h))
    ok(phone.get('/api/account/me')[1]['user'] is None and phone.post('/api/rooms/%s/join' % rid2, {'account': True}, plain=False)[1]['role'] == 'spectator', 'an expired session is nobody, and opens no seat')
    ok(login(phone, karl)[0] == 200, 'login again')
    seen.append(phone.jar['bollwerk_session'])
    # logout, logout everywhere
    tab = Browser()
    login(tab, karl)
    ok(tab.post('/api/account/logout')[0] == 200 and 'bollwerk_session' not in tab.jar and tab.get('/api/account/me')[1]['user'] is None and phone.get('/api/account/me')[1]['user'], 'logout ends this session only')
    ok(b.post('/api/account/logout-all')[0] == 200 and b.get('/api/account/me')[1]['user'] is None and phone.get('/api/account/me')[1]['user'] is None and
       one('SELECT COUNT(*) FROM account_sessions s JOIN accounts a ON a.id = s.account_id WHERE a.public_id = ?', (pid,))[0] == 0, '"auf allen Geräten abmelden" ends every session of the account')
    ok(thief.get('/api/account/me')[1]['user']['id'] == eid, 'and no other account\'s')
    ok(Browser().get('/api/account/me', headers={'Cookie': 'bollwerk_session=' + token})[1]['user'] is None, 'the old token is dead')
    ok(login(b, karl)[0] == 200, 'login again')
    seen.append(b.jar['bollwerk_session'])

    # --- several passkeys
    st, opts = b.post('/api/account/passkeys/options')
    ex = opts['publicKey']['excludeCredentials']
    ok(st == 200 and len(ex) == 1 and unb64(ex[0]['id']) == karl.cred_id and ex[0]['transports'] == ['internal', 'hybrid'] and unb64(opts['publicKey']['user']['id']) == karl.user_handle,
       'one more passkey: the options exclude the registered one and carry the account\'s handle')
    key2 = Authenticator()
    st, d = b.post('/api/account/passkeys/verify', {'credential': key2.create(opts)})
    ok(st == 200 and len(d['passkeys']) == 2, 'the second passkey is stored')
    st, opts = b.post('/api/account/passkeys/options')
    ok(thief.post('/api/account/passkeys/verify', {'credential': Authenticator().create(opts)})[0] == 400, 'a challenge for one account adds no passkey to another')
    st, opts = b.post('/api/account/passkeys/options')
    ok(b.post('/api/account/passkeys/verify', {'credential': Authenticator().create(opts, origin='https://evil.example')})[0] == 400 and refused(b, 'add:origin') == 1, 'adding is checked like registering')
    ok(b.post('/api/account/register/verify', {'credential': Authenticator().create(b.post('/api/account/passkeys/options')[1])})[0] == 400 and one('SELECT COUNT(*) FROM accounts')[0] == 5, 'an add challenge makes no account')
    laptop = Browser()
    ok(login(laptop, key2)[0] == 200 and laptop.get('/api/account/me')[1]['user']['id'] == pid, 'the second passkey logs into the same account')
    hb = hashlib.sha256(b.jar['bollwerk_session'].encode()).hexdigest()
    dbw.execute('UPDATE account_sessions SET auth_at = ? WHERE token_hash = ?', (int(time.time()) - 601, hb))
    ids = [k['id'] for k in b.get('/api/account/passkeys')[1]['passkeys']]
    ok(b.get('/api/account/me')[1]['fresh'] is False and b.post('/api/account/passkeys/options')[0] == 401 and b.post('/api/account/passkeys/%d/delete' % ids[1])[0] == 401 and
       b.post('/api/account/delete', {'name': 'Karl der Große'})[0] == 401, 'ten minutes after the passkey was shown: adding, removing and deleting ask for it again')
    ok(login(b, karl)[0] == 200 and b.get('/api/account/me')[1]['fresh'] is True, 'shown again')
    seen.append(b.jar['bollwerk_session'])
    ok(thief.post('/api/account/passkeys/%d/delete' % ids[1])[0] == 404, 'another account\'s passkey cannot be removed')
    st, d = b.post('/api/account/passkeys/%d/delete' % ids[1])
    ok(st == 200 and len(d['passkeys']) == 1 and laptop.get('/api/account/me')[1]['user'] is None and login(Browser(), key2)[0] == 400, 'a passkey is removed: its sessions end, it logs in no more')
    st, d = b.post('/api/account/passkeys/%d/delete' % ids[0])
    ok(st == 409 and b.get('/api/account/me')[1]['user'], 'the last passkey is never removed')

    # --- a new name reaches the seats, in rooms long begun too
    ok(b.post('/api/account/name', {'name': 'Karl der Kühne'})[0] == 200 and b.get('/api/rooms/' + rid1)[1]['seats'][0]['name'] == 'Karl der Kühne' and
       one('SELECT name FROM seats WHERE room_id = ? AND seat = 0', (rid1,))[0] == 'Karl der Kühne', 'the seats take the new name')
    ok(b.post('/api/account/name', {'name': 'Karl der Große'})[0] == 200 and b.get('/api/rooms/' + rid1)[1]['seats'][0]['name'] == 'Karl der Große', 'and the old one again')
    name = 'Karl der Große'

    # --- profile and rank
    play(b, rid3, None, 1, plain=False)                       # lost against the computer
    rid5 = new_room(b, 'x', plain=False, seats=[{'kind': 'human'}, {'kind': 'human', 'open': True}, {'kind': 'net:alpha'}])[0]
    thief.post('/api/rooms/%s/join' % rid5, {'seat': 1}, plain=False)
    play(b, rid5, None, 0, plain=False)                       # won against Eve and a net
    play(guest, ridg, codeg, 0)                               # a guest's win
    st, p = Browser().get('/api/account/profile/' + pid)
    ok(Browser().get('/api/account/profile?name=Karl%20der%20Gro%C3%9Fe')[1] == p and
       Browser().get('/api/account/profile?name=karl-der-grosse')[1] == p, 'public name lookup matches ID lookup including Unicode and case folding')
    ok(Browser().get('/api/account/profile?name=Unknown')[0] == 404 and Browser().get('/api/account/profile?name=Karl%2Fder')[0] == 404, 'unknown and invalid nicknames do not resolve')
    ok(st == 200 and set(p) == {'id', 'name', 'since', 'admin', 'games', 'wins', 'running', 'streak', 'by_map', 'by_opponent', 'rooms', 'rooms_total'}, 'the profile: public facts only')
    ok((p['name'], p['games'], p['wins'], p['running']) == (name, 3, 2, 0) and p['streak'] == {'kind': 'win', 'n': 1, 'best_wins': 1}, 'games, wins, the current run')
    ok(p['by_map'] == [{'map': 'welt', 'games': 3, 'wins': 2}] and {o['kind']: (o['games'], o['wins']) for o in p['by_opponent']} == {'builtin': (2, 1), 'human': (1, 1), 'net:alpha': (1, 1)}, 'by map, by kind of opponent')
    ok([r['id'] for r in p['rooms']] == [rid5, rid3, rid1] and p['rooms'][0]['replay'] == '/replay/?s=' + rid5 and p['rooms'][0]['won'] is True and p['rooms'][1]['won'] is False and
       p['rooms'][0]['seats'][1]['profile'] == eid and p['rooms'][0]['seats'][0]['name'] == name, 'the rooms, newest first, each with its replay; the others at the table with their profiles')
    ok(not any(k in json.dumps(p) for k in ('code', 'token', 'handle', 'credential', 'session', 'last_login')), 'nothing private in a profile')
    pe = Browser().get('/api/account/profile/' + eid)[1]
    ok((pe['games'], pe['wins'], pe['streak']['kind']) == (1, 0, 'loss') and pe['running'] == 0 and pe['rooms_total'] == 1, 'the other account\'s profile: a loss; a room that never began does not count')
    ok(Browser().get('/api/account/profile/' + 'x' * 12)[0] == 404 and Browser().get('/api/account/profile/1')[0] == 404 and Browser().get('/api/account/profile/' + pid[:11])[0] == 404, 'no such profile')
    rank = Browser().get('/api/rank')[1]
    rows = {h['who']: h for h in rank['humans']}
    ok(rank['accounts'] is True and rows[name]['profile'] == pid and rows[name]['guest'] is False and (rows[name]['games'], rows[name]['wins']) == (3, 2), 'rank: a registered player is one row with his profile, whatever names his seats once had')
    ok(rows['Gast#4711']['guest'] is True and rows['Gast#4711']['profile'] is None and rows['Gast#4711']['wins'] == 1 and 'Karlchen' not in rows, 'rank: a guest by name, marked as guest')
    ok(Browser().get('/api/rank?map=welt')[1]['humans'][0]['who'] == name and Browser().get('/api/rank?map=anders')[1]['humans'] == [], 'rank by map')

    # --- the admin mark (tools/accounts.py) and the server's admin checks
    def cli(*args):
        return subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'accounts.py'), '--db', os.path.join(tmp, 'bollwerk.db')] + list(args), capture_output=True, text=True,
                              env=dict(os.environ, BOLLWERK_PLUGINS=PLUGINS, PYTHONDONTWRITEBYTECODE='1', BOLLWERK_URL='http://127.0.0.1:1'))
    out = cli('list')
    ok(out.returncode == 0 and pid in out.stdout and name in out.stdout and 'Eve Zweite' in out.stdout, 'CLI list')
    out = cli('show', pid)
    ok(out.returncode == 0 and 'passkey' in out.stdout and 'session' in out.stdout and rid5 in out.stdout and 'counter went back 3' in out.stdout, 'CLI show')
    ok(cli('show', 'nobody').returncode != 0 and cli('admin', pid, 'maybe').returncode != 0, 'CLI: no such account, a bad state')
    private = ('/system/', '/%73ystem/assets/', '/system/assets/', '/system/system.js?v=1', '/warroom/', '/profil/?konten=1', '/profile/?konten=1')
    for path in private:
        ok(b.get(path)[0] == Browser().get(path)[0] == 404, 'private page hidden: ' + path)
    for path in ('/api/admin/check', '/api/account/system', '/api/status', '/api/arena', '/api/gallery'):
        ok(b.get(path)[0] == Browser().get(path)[0] == 403, 'admin only: ' + path)
    out = cli('admin', pid, 'on')
    ok(out.returncode == 0 and b.get('/api/account/me')[1]['user']['admin'] is True, 'CLI admin on')
    ok(b.get('/api/gallery')[0] == 200 and b.get('/api/admin/check')[0] == 200 and thief.get('/api/gallery')[0] == 403 and Browser().get('/api/gallery')[0] == 403,
       'the admin account\'s session passes the server\'s admin checks; another account and nobody do not')
    action = '/api/rooms/nie-da-999/delete'
    ok(b.post(action, {'option': 0}, headers={'Origin': 'https://evil.example'})[0] == 403 and b.post(action, {'option': 0}, plain=True)[0] == 403 and
       b.post(action, {'option': 0}, plain=False)[0] == 404, 'only a same-site admin request reaches the room lookup')
    sysd = b.get('/api/account/system')[1]
    ok(sysd['admin'] is True and {a_['id'] for a_ in sysd['list']} >= {pid, eid} and [a_ for a_ in sysd['list'] if a_['id'] == pid][0]['passkeys'] == 1, 'System › Konten: the account list for an admin')
    for path in private:
        ok(b.get(path)[0] == 200 and 'no-store' in b.last.getheader('Cache-Control'), 'admin session: ' + path)
    ok(thief.get('/api/account/system')[0] == 403 and sysd['accounts'] == 5 and sysd['passkeys'] == 5 and sysd['passkeys_synced'] == 1 and sysd['seats_linked'] == 6 and sysd['counter_rollbacks'] == 3 and
       sysd['days'][0]['registrations'] == 6 and sysd['days'][0]['logins'] >= 10 and sysd['library'].startswith('webauthn 3.') and sysd['rp_id'] == RP_ID, 'System › Konten: private metrics')
    st, d = b.get('/api/status')
    tile = [t for t in d['tiles'] if t['k'] == 'Konten'][0]
    ok(tile['v'] == '5' and tile['link'] == '/profile/?konten=1' and [s for s in d['services'] if s['name'].startswith('Anmeldung')][0]['state'] == 'ok', 'the System page\'s tile and service')
    ok(cli('admin', pid, 'off').returncode == 0 and b.get('/api/gallery')[0] == 403, 'CLI admin off')
    ok(b.get('/system/')[0] == 404 and b.get('/api/account/system')[0] == 403, 'demotion takes effect immediately')
    named = Browser()
    opts = named.post('/api/account/login/options', {'name': 'Christopher'})[1]
    ok(named.post('/api/account/login/verify', {'credential': karl.get(opts)})[0] == 400, 'wrong user for named login')

    # --- deleting the own account
    ok(thief.post('/api/account/delete', {'name': 'eve zweite'})[0] in (400, 401), 'deleting needs the exact name (and a fresh passkey)')
    login(thief, eve)
    ok(thief.post('/api/account/delete', {'name': 'falsch'})[0] == 400, 'a wrong name deletes nothing')
    st, d = thief.post('/api/account/delete', {'name': 'Eve Zweite'})
    ok(st == 200 and d['seats'] == 2 and 'bollwerk_session' not in thief.jar and thief.get('/api/account/me')[1]['user'] is None, 'the account is deleted, the session with it')
    ok(Browser().get('/api/account/profile/' + eid)[0] == 404 and login(Browser(), eve)[0] == 400 and one('SELECT COUNT(*) FROM account_credentials c JOIN accounts a ON a.id = c.account_id WHERE a.public_id = ?', (eid,))[0] == 0,
       'no profile, no passkey, no login any more')
    seat = b.get('/api/rooms/' + rid5)[1]['seats'][1]
    ok(seat['name'] == 'Ehemaliger Spieler' and seat['profile'] is None and seat['kind'] == 'human', 'its seats stay in their rooms as guest seats, anonymised')
    ok(one("SELECT COUNT(*) FROM log WHERE kind = 'system' AND data LIKE '%Eve Zweite%'")[0] == 0 and one("SELECT COUNT(*) FROM log WHERE room_id = ? AND kind = 'system' AND data LIKE '%Ehemaliger Spieler%'", (rid5,))[0] >= 1,
       'the name is gone from the rooms\' join entries too')
    ok(Browser().get('/api/account/profile/' + pid)[1]['games'] == 3 and Browser().post('/api/account/register/options', {'name': 'Eve Zweite'})[0] == 200, 'the others\' games stay whole; the name is free again')
    out = cli('delete', pid)
    ok(out.returncode == 0 and b.get('/api/account/me')[1]['user'] is None and Browser().get('/api/account/profile/' + pid)[0] == 404 and b.get('/api/rooms/' + rid1)[1]['seats'][0]['name'] == 'Ehemaliger Spieler', 'CLI delete does the same')
    ok(b.get('/api/account/system', headers=ADMIN)[1]['days'][0]['deletions'] == 3, 'deletions are counted per day')
    cols = {t: [c[1] for c in db.execute('PRAGMA table_info(%s)' % t)] for t in ('accounts', 'account_credentials', 'account_sessions', 'account_seats', 'account_challenges', 'account_days')}
    ok(not any(w in c for cs in cols.values() for c in cs for w in ('mail', 'address', 'ip', 'agent', 'password', 'phone')), 'the tables have no column for an address, an e-mail or a password')

    # --- limits
    lim = Browser()
    codes = [lim.post('/api/account/login/options')[0] for _ in range(34)]
    ok(codes[0] == 200 and codes[-1] == 429 and Browser().post('/api/account/login/options')[0] == 200, 'the ceremonies are limited per client address')
    reg = Browser()
    codes = [register(reg, 'Vielfach %d' % i)[0] for i in range(7)]
    reg.post('/api/account/logout')
    ok(codes[:1] == [200] and 409 in codes, 'one browser: logged in after the first registration, no second account')
    farm = fresh_ip()
    codes = [register(Browser(ip=farm), 'Farm Nummer %d' % i)[0] for i in range(7)]
    ok(codes[:5] == [200] * 5 and codes[5:] == [429, 429], 'new accounts are limited per client address')
    ok(one('SELECT COUNT(*) FROM account_challenges WHERE expires < ?', (int(time.time()),))[0] == 0, 'expired challenges do not pile up')

    # --- the pages
    for path in ('/profile/', '/profile/' + pid, '/profil/', '/profil/' + pid, '/profil/Karl%20der%20Gro%C3%9Fe', '/profil/@abcdefghijkl'):
        r = Browser()
        st, _ = r.get(path)
        ok(st == 200 and "default-src 'self'" in (r.last.getheader('Content-Security-Policy') or '') and r.last.getheader('Cache-Control') == 'no-store', 'the page %s: served, strict policy, never cached' % path)
    ok(Browser().get('/profil/' + pid + '/x')[0] == 404 and Browser().get('/profil/ab')[0] == 404, 'only one valid profile segment is served')
    for path in ('/site/account.js', '/site/account.css', '/profil/profil.js', '/profil/profil.css'):
        ok(Browser().get(path)[0] == 200, 'served: ' + path)
    ok(Browser().get('/api/pulse')[1]['header'] == ['/site/account.js', '/site/account.css', '/site/friends.js', '/site/friends.css'], 'the header loads the account button on every page')
    db.close()


if __name__ == '__main__':
    main()
