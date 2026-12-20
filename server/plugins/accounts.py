"""accounts.py -- accounts with passkeys only (WebAuthn), sessions, seats that belong to accounts, profiles

   A plug-in of server.py (its "plug-ins" section): register(app) adds the routes, the schema, the limits, the header
   files and the hooks. No e-mail, no password, nothing else: a display name and one or more passkeys.

   register   POST register/options ─▶ a free name, a challenge (5 min, single use, tied to this browser by the
                   bollwerk_auth cookie) + the creation options: discoverable credential required, user
                   verification preferred, attestation none, ES256 then RS256
              browser: navigator.credentials.create()
              POST register/verify {credential, rooms?} ─▶ checks ─▶ the account, its first passkey, a session
   login      POST login/options ─▶ a challenge + request options with an empty allowCredentials
              browser: navigator.credentials.get()   (also as passkey autofill: mediation "conditional")
              POST login/verify {credential, rooms?} ─▶ checks ─▶ a session
   checks     client data: type, challenge (constant time), origin, not cross-origin · authenticator data: RP ID
              hash, user present, user verified when required · the signature / attestation: the webauthn
              library (cryptography) · the sign counter: one that does not grow is refused and counted on the
              passkey (a copy?); a synced passkey's counter stays 0 and is never compared
   session    cookie bollwerk_session: a random token (HttpOnly, Secure, SameSite=Lax, Path=/, 60 days, renewed
              while used, a year at most); the database holds its SHA-256
   CSRF       every POST here: the cookie is SameSite=Lax, the Origin header must be ours, and the custom header
              X-Bollwerk: 1 must be there (a foreign page cannot send it without a preflight nobody answers).
              For the core's requests (the 'account' hook): a request that is not a GET counts as the account's
              only with our Origin
   seats      POST claim {rooms: [{id, code}]}: each code is checked like a join, the seat becomes the account's
              (a seat of another account stays there); the seat's name follows the account's name. A seat taken
              or created while logged in is linked at once (the 'claimed' hook). The account's session enters
              its seats without the code on every device (the core's 'seat' and 'my_rooms' hooks)

   endpoint (all under /api/account)        who       what
   ───────────────────────────────────────┼─────────┼────────────────────────────────────────────────────────
   GET  me                                  anyone    {available, user | null, fresh}
   POST register/options, register/verify   anyone    a new account
   POST login/options, login/verify         anyone    a session
   POST logout, logout-all                  session   this session / every session of the account
   GET  profile?name=<nickname>             anyone    the public profile by nickname
   POST language {lang: en | de | ja}       session   the language kept with the account (me and a login tell it)
   GET  passkeys                            session   the passkeys and the sessions
   POST passkeys/options, passkeys/verify   fresh     one more passkey ("fresh": the passkey shown < 10 min ago)
   POST passkeys/<id>/delete                fresh     remove one, never the last
   POST sessions/<id>/delete                session   end another session
   POST name {name}                         session   another name, any free one
   POST claim {rooms}                       session   the seats (above)
   POST delete {name}                       fresh     the own account: its seats become guest seats, anonymised
   GET  profile/<public id>                 anyone    the public profile
   GET  rounds                              admin     the last rounds and tutorials people began (the System page)
   POST lesson {id, name, step, steps, state}   anyone   a tutorial: how far it came
   GET  system                              admin     private counts; admin sessions also see the user list

   hooks      account (who the request is; admin: the core's admin checks pass), seat, my_rooms, claimed, rooms
              (seat.profile, the account's name), rank (humans per account / per guest name), status (a tile, a service)
   Never logged: cookies, tokens, challenges. No client address is stored. Messages do not tell whether a passkey
   or an account exists (a display name is public: "taken" is said).
   Switched off (BOLLWERK_ACCOUNTS, the default) every ceremony answers 503 "Anmeldung kommt bald"; without the
   webauthn library (the plain python image) 503 "accounts unavailable". The site runs either way, and reading
   (profiles, rank, sessions that exist) still works.

Sections (search for `=== <name> ===`): config, helpers, names, sessions, ceremonies, seats, profile, system, register
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
import unicodedata

try:
    import webauthn
    from webauthn.helpers import (options_to_json, parse_attestation_object, parse_authentication_credential_json,
                                  parse_authenticator_data, parse_client_data_json, parse_registration_credential_json)
    from webauthn.helpers import structs as wa
    from webauthn.helpers.cose import COSEAlgorithmIdentifier
    from webauthn.helpers.decode_credential_public_key import decode_credential_public_key
    AVAILABLE, LIBRARY = True, 'webauthn ' + webauthn.__version__
except ImportError as _e:                              # the plain python image: the site runs, accounts say so
    AVAILABLE, LIBRARY = False, 'missing (%s)' % (getattr(_e, 'name', None) or 'webauthn')

# === config ===
# One place for where the site lives. A passkey belongs to its RP ID (the host name): another domain cannot use it.
#   BOLLWERK_ACCOUNTS  on | off (default off): off, nobody can register or log in ("Anmeldung kommt bald"), everything
#                      that reads still works. Switched on only when the site's final domain is decided.
#   BOLLWERK_RP_ID     the relying-party ID: the site's host name (or a registrable parent of it)
#   BOLLWERK_ORIGIN    the allowed origins, comma-separated (during a move: the old and the new host, when both are the
#                      RP ID or a subdomain of it)
# The browser code names no host: it takes the options the server hands out.
ENABLED = os.environ.get('BOLLWERK_ACCOUNTS', 'off') == 'on'
RP_ID = os.environ.get('BOLLWERK_RP_ID', 'kaiserfall.com')
ORIGINS = [o.strip() for o in os.environ.get('BOLLWERK_ORIGIN', 'https://kaiserfall.com').split(',') if o.strip()]
RP_NAME = 'Kaiserfall'
REQUIRE_UV = os.environ.get('BOLLWERK_REQUIRE_UV', '0') == '1'      # user verification: preferred, or required
COOKIE_SECURE = os.environ.get('BOLLWERK_COOKIE_SECURE', '1') != '0'
COOKIE, CEREMONY = 'bollwerk_session', 'bollwerk_auth'
SESSION_S = 60 * 86400           # a session lives this long after its last use …
SESSION_MAX_S = 365 * 86400      # … and at most this long in all
SEEN_S = 600                     # last_seen is written at most this often
RENEW_S = 86400                  # the cookie is sent anew when it gained this much
CHALLENGE_S = 300
FRESH_S = 600                    # adding or removing a passkey, deleting the account: the passkey shown this recently
MAX_CHALLENGES = 5000
MAX_PASSKEYS = 10
MAX_SESSIONS = 20
MAX_CLAIM = 30
NAME_MIN, NAME_MAX = 3, 20
LANGS = ('en', 'de', 'ja')
GONE_NAME = 'Ehemaliger Spieler'                        # a deleted account's seats
# per client address: (burst, refill per second)
LIMITS = {'auth': (30, 1 / 10), 'register': (5, 1 / 600), 'acct': (30, 1 / 5), 'claim': (12, 1 / 20), 'claimcode': (20, 1 / 10), 'lesson': (40, 1 / 2)}
UNAVAILABLE = 'Konten sind auf diesem Server noch nicht eingeschaltet (accounts unavailable).'
SOON = 'Anmeldung kommt bald.'
LOGIN_FAILED = 'Die Anmeldung hat nicht geklappt. Bitte versuche es noch einmal.'
REGISTER_FAILED = 'Der Passkey konnte nicht angelegt werden. Bitte versuche es noch einmal.'
HERE = os.path.dirname(os.path.abspath(__file__))
SCHEMA = os.path.join(HERE, '..', 'schema', 'accounts')

S = None                          # the server's app object (register)
_fails = {}                       # why ceremonies were refused, since the start: {reason: n} (System › Konten)
STARTED = int(time.time())


# === helpers ===
TOKEN_RE = re.compile(r'^[A-Za-z0-9_-]{20,100}$')
PUBLIC_RE = re.compile(r'^[a-z0-9]{12}$')
PUBLIC_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'       # a public id: 12 of these, random (62 bits), never a number in a row


class Fail(Exception):
    """a ceremony is refused; the reason is counted, the client gets the one generic message"""
    def __init__(self, reason):
        super().__init__(reason)
        self.reason = reason


def note_fail(reason):
    if reason in _fails or len(_fails) < 60:
        _fails[reason] = _fails.get(reason, 0) + 1


def cookie(handler, name):
    v = S.cookies(handler).get(name, '')
    return v if TOKEN_RE.match(v) else None


def set_cookie(req, name, value, max_age, path='/', same_site='Lax'):
    """on this request's answer; max_age 0 removes the cookie"""
    req.set_cookie(name, value, max_age=max_age, path=path, http_only=True, same_site=same_site, secure=COOKIE_SECURE)


def csrf_ok(req):
    return req.headers.get('X-Bollwerk') == '1' and req.headers.get('Origin', '') in ORIGINS


def need_csrf(req):
    if not csrf_ok(req):
        raise S.Bad(403, 'Diese Anfrage kam nicht von der Kaiserfall-Seite.')


def need_lib():
    if not ENABLED:
        raise S.Bad(503, SOON)
    if not AVAILABLE:
        raise S.Bad(503, UNAVAILABLE)


def limit(kind, key):
    if not S.allow(kind, key):
        raise S.Bad(429, 'Zu viele Versuche. Bitte warte einen Moment.')


def device_label(handler):
    """"Firefox · Linux" from the User-Agent: enough to tell two devices apart, not the header itself"""
    ua = handler.headers.get('User-Agent', '')[:400]
    browser = next((name for mark, name in (('Edg', 'Edge'), ('OPR', 'Opera'), ('Firefox', 'Firefox'), ('FxiOS', 'Firefox'), ('CriOS', 'Chrome'),
                                             ('Chrome', 'Chrome'), ('Safari', 'Safari')) if mark in ua), '')
    system = next((name for mark, name in (('Android', 'Android'), ('iPhone', 'iOS'), ('iPad', 'iOS'), ('Windows', 'Windows'), ('CrOS', 'ChromeOS'),
                                            ('Mac OS X', 'macOS'), ('Linux', 'Linux')) if mark in ua), '')
    return ' · '.join(x for x in (browser, system) if x) or 'Unbekanntes Gerät'


def count_day(db, column, now):
    day = time.strftime('%Y-%m-%d', time.gmtime(now))
    db.execute('INSERT INTO account_days (day, %s) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET %s = %s + 1' % (column, column, column), (day,))


# === names ===
NAME_RE = re.compile(r"^[^\W_](?:[^\W]|[ .'-])*$")       # letters and digits of any script, then also _ . ' - and spaces
BLOCKED = ('admin', 'administrator', 'system', 'bollwerk', 'kaiserfall', 'server', 'moderator', 'mod', 'support', 'betreiber', 'owner', 'operator', 'offiziell',
           'official', 'team', 'gast', 'guest', 'niemand', 'mensch', 'netz', 'eingebautergegner', 'ehemaligerspieler', 'geloescht', 'gelöscht')
BLOCKED_PART = ('admin', 'bollwerk', 'kaiserfall', 'moderator', 'betreiber', 'support')
BLOCKED_RE = re.compile(r'^(computer|spieler|player|gast|guest|bot|netz|net)\d*$')    # the seats' default names


# the names given away, in the visitor's language: one word of each row
NAMES = {
    'de': (('Kühner', 'Stiller', 'Kluger', 'Wilder', 'Alter', 'Junger', 'Listiger', 'Tapferer', 'Goldener', 'Eiserner', 'Roter', 'Grauer', 'Schneller', 'Stolzer',
             'Wacher', 'Freier', 'Zäher', 'Heiterer', 'Weiser', 'Flinker', 'Nordischer', 'Später', 'Kalter', 'Heller'),
           ('Falke', 'Wolf', 'Bär', 'Löwe', 'Adler', 'Rabe', 'Fuchs', 'Luchs', 'Dachs', 'Hirsch', 'Keiler', 'Reiter', 'Ritter', 'Späher', 'Schmied', 'Wächter',
                  'Lotse', 'Herold', 'Kapitän', 'Marschall', 'Knappe', 'Bote', 'Turm', 'Sturm', 'Drache', 'Greif', 'Marder', 'Habicht', 'Steinbock', 'Kranich')),
    'en': (('Bold', 'Silent', 'Clever', 'Wild', 'Old', 'Young', 'Cunning', 'Brave', 'Golden', 'Iron', 'Red', 'Grey', 'Swift', 'Proud', 'Watchful', 'Free', 'Tough',
            'Merry', 'Wise', 'Nimble', 'Northern', 'Late', 'Cold', 'Bright'),
           ('Falcon', 'Wolf', 'Bear', 'Lion', 'Eagle', 'Raven', 'Fox', 'Lynx', 'Badger', 'Stag', 'Boar', 'Rider', 'Knight', 'Scout', 'Smith', 'Warden', 'Pilot',
            'Herald', 'Captain', 'Marshal', 'Squire', 'Courier', 'Tower', 'Storm', 'Dragon', 'Griffin', 'Marten', 'Hawk', 'Ibex', 'Crane')),
    'ja': (('勇敢な', '静かな', '賢い', '野生の', '古びた', '若き', '抜け目ない', '不屈の', '黄金の', '鋼鉄の', '真紅の', '灰色の', '素早い', '誇り高き', '用心深い', '自由な', '陽気な',
            '北国の', '夜明けの', '冷静な', '輝く'),
           ('ハヤブサ', 'オオカミ', 'クマ', 'ライオン', 'ワシ', 'カラス', 'キツネ', 'ヤマネコ', 'アナグマ', 'シカ', 'イノシシ', '騎手', '騎士', '斥候', '鍛冶屋', '番人', '水先案内人',
            '伝令', '船長', '元帥', '従者', '使者', '塔', '嵐', 'ドラゴン', 'グリフォン', 'テン', 'タカ', 'ツル')),
}


def name_key(name):
    """what makes two names the same: case, width and compatibility forms folded, separators dropped"""
    return re.sub(r"[\s._'-]+", '', unicodedata.normalize('NFKC', name).casefold())


def valid_name(value):
    """a display name -> (name, key): 3 to 20 characters, letters, digits, spaces and . _ ' - only (so no HTML),
    not a name that passes for the system's"""
    name = S.clean(value, NAME_MAX)
    if len(name) < NAME_MIN:
        raise S.Bad(400, 'Der Name braucht mindestens %d Zeichen.' % NAME_MIN)
    if not NAME_RE.match(name):
        raise S.Bad(400, 'Im Namen gehen Buchstaben, Ziffern, Leerzeichen und . _ \' - (er beginnt mit einem Buchstaben oder einer Ziffer).')
    key = name_key(name)
    if len(key) < NAME_MIN or key in BLOCKED or BLOCKED_RE.match(key) or any(p in key for p in BLOCKED_PART):
        raise S.Bad(400, 'Dieser Name ist nicht erlaubt.')
    return name, key


def name_free(db, key):
    return not db.execute('SELECT 1 FROM accounts WHERE name_key = ?', (key,)).fetchone()


def free_name(db, lang):
    """a name for a new account: nobody is asked for one, everybody may change it (api_name)"""
    first, second = NAMES[lang]
    for i in range(200):
        name = secrets.choice(first) + ('' if lang == 'ja' else ' ') + secrets.choice(second) + (' %d' % (2 + secrets.randbelow(97)) if i > 20 else '')
        if NAME_MIN <= len(name) <= NAME_MAX and name_free(db, name_key(name)):
            return name
    raise S.Bad(503, REGISTER_FAILED)


# === sessions ===
def session_of(req, touch=True):
    """the valid session of this request's cookie, with its account, or None"""
    token = cookie(req.handler, COOKIE)
    if not token:
        return None
    now = int(time.time())
    digest = S.sha(token)
    with S.lock:
        got = S.rows('SELECT s.id AS sid, s.token_hash, s.account_id, s.credential_id, s.created AS opened, s.auth_at, s.last_seen, s.expires, '
                     'a.public_id, a.name, a.admin, a.created, a.lang FROM account_sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ?', (digest,))
    if not got or not hmac.compare_digest(got[0]['token_hash'], digest) or got[0]['expires'] <= now:
        return None
    ses = got[0]
    if touch and now - ses['last_seen'] > SEEN_S:          # a write, at most every ten minutes per session
        expires = max(ses['expires'], min(now + SESSION_S, ses['opened'] + SESSION_MAX_S))
        with S.tx() as db:
            db.execute('UPDATE account_sessions SET last_seen = ?, expires = ? WHERE id = ?', (now, expires, ses['sid']))
        if expires - ses['expires'] > RENEW_S:
            set_cookie(req, COOKIE, token, expires - now)
        ses['expires'] = expires
    ses['token'] = token
    ses['fresh'] = now - ses['auth_at'] <= FRESH_S
    return ses


def need_session(req, fresh=False):
    ses = session_of(req)
    if not ses:
        raise S.Bad(401, 'Dafür musst du angemeldet sein.')
    if fresh and not ses['fresh']:
        raise S.Bad(401, 'Bitte bestätige das mit deinem Passkey (erneut anmelden).')
    return ses


def account_of(handler):
    """the core's 'account' hook: who this request is -> {id, name, public_id, admin} | None. Read only (the core may
    hold the lock, and may not). A request that changes something (not GET) counts only with our Origin, so no
    foreign page acts with the cookie; an admin account passes the core's admin checks this way."""
    token = cookie(handler, COOKIE)
    if not token or (handler.command not in ('GET', 'HEAD') and handler.headers.get('Origin', '') not in ORIGINS):
        return None
    row = S.db().execute('SELECT a.id, a.name, a.public_id, a.admin, s.token_hash FROM account_sessions s JOIN accounts a ON a.id = s.account_id '
                         'WHERE s.token_hash = ? AND s.expires > ?', (S.sha(token), int(time.time()))).fetchone()
    if not row or not hmac.compare_digest(row[4], S.sha(token)):
        return None
    return {'id': row[0], 'name': row[1], 'public_id': row[2], 'admin': bool(row[3])}


def is_admin(handler):
    """is this request from an admin account's session (the same answer the core's admin checks use)"""
    return bool((account_of(handler) or {}).get('admin'))


def open_session(db, req, account_id, credential_row, now):
    """a new session for the account (the request's old one ends); inside a Tx -> the user"""
    old = cookie(req.handler, COOKIE)
    if old:
        db.execute('DELETE FROM account_sessions WHERE token_hash = ?', (S.sha(old),))
    db.execute('DELETE FROM account_sessions WHERE expires <= ?', (now,))
    db.execute('DELETE FROM account_sessions WHERE account_id = ? AND id NOT IN (SELECT id FROM account_sessions WHERE account_id = ? ORDER BY last_seen DESC LIMIT ?)',
               (account_id, account_id, MAX_SESSIONS - 1))
    token = secrets.token_urlsafe(32)
    db.execute('INSERT INTO account_sessions (token_hash, account_id, credential_id, created, auth_at, last_seen, expires, label) VALUES (?,?,?,?,?,?,?,?)',
               (S.sha(token), account_id, credential_row, now, now, now, now + SESSION_S, device_label(req.handler)))
    db.execute('UPDATE accounts SET last_login = ? WHERE id = ?', (now, account_id))
    set_cookie(req, COOKIE, token, SESSION_S)
    a = db.execute('SELECT public_id, name, admin, created, lang FROM accounts WHERE id = ?', (account_id,)).fetchone()
    return {'id': a[0], 'name': a[1], 'admin': bool(a[2]), 'since': a[3], 'lang': a[4]}


def api_me(req):
    ses = session_of(req)
    return {'available': ENABLED and AVAILABLE, 'note': SOON if not ENABLED else None if AVAILABLE else UNAVAILABLE, 'fresh': bool(ses and ses['fresh']),
            'user': {'id': ses['public_id'], 'name': ses['name'], 'admin': bool(ses['admin']), 'since': ses['created'], 'lang': ses['lang']} if ses else None}


def api_language(req, body, key):
    """the language the account's owner chose: every browser he logs in with follows it (site/account.js)"""
    limit('acct', key)
    ses = need_session(req)
    if body.get('lang') not in LANGS:
        raise S.Bad(400, 'bad language')
    with S.tx() as db:
        db.execute('UPDATE accounts SET lang = ? WHERE id = ?', (body['lang'], ses['account_id']))
    return {'lang': body['lang']}


def api_logout(req, everywhere):
    ses = session_of(req, touch=False)
    if ses:
        with S.tx() as db:
            if everywhere:
                db.execute('DELETE FROM account_sessions WHERE account_id = ?', (ses['account_id'],))
            else:
                db.execute('DELETE FROM account_sessions WHERE id = ?', (ses['sid'],))
    set_cookie(req, COOKIE, '', 0)
    return {'ok': True}


# === ceremonies ===
def new_challenge(req, kind, account_id=None, user_handle=None, name=None):
    """a fresh challenge for this browser: stored under the hash of a new ceremony cookie (the browser's older one goes)"""
    cid, challenge, now = secrets.token_urlsafe(24), secrets.token_bytes(32), int(time.time())
    old = cookie(req.handler, CEREMONY)
    with S.tx() as db:
        db.execute('DELETE FROM account_challenges WHERE expires < ?', (now,))
        if old:
            db.execute('DELETE FROM account_challenges WHERE id_hash = ?', (S.sha(old),))
        if db.execute('SELECT COUNT(*) FROM account_challenges').fetchone()[0] >= MAX_CHALLENGES:
            raise S.Bad(503, 'Gerade melden sich zu viele an. Bitte versuche es gleich noch einmal.')
        db.execute('INSERT INTO account_challenges (id_hash, kind, challenge, account_id, user_handle, name, expires) VALUES (?,?,?,?,?,?,?)',
                   (S.sha(cid), kind, challenge, account_id, user_handle, name, now + CHALLENGE_S))
    set_cookie(req, CEREMONY, cid, CHALLENGE_S, path='/api/account', same_site='Strict')
    return challenge


def take_challenge(req, kinds):
    """this browser's challenge, used up by this call whatever follows (single use)"""
    cid = cookie(req.handler, CEREMONY)
    set_cookie(req, CEREMONY, '', 0, path='/api/account', same_site='Strict')
    if not cid:
        raise Fail('no_challenge')
    with S.tx() as db:
        got = S.rows('SELECT kind, challenge, account_id, user_handle, name, expires FROM account_challenges WHERE id_hash = ?', (S.sha(cid),))
        db.execute('DELETE FROM account_challenges WHERE id_hash = ?', (S.sha(cid),))
    if not got:
        raise Fail('no_challenge')
    if got[0]['expires'] < time.time():
        raise Fail('expired_challenge')
    if got[0]['kind'] not in kinds:
        raise Fail('wrong_ceremony')
    return got[0]


def check_client_data(raw, kind, challenge):
    try:
        cd = parse_client_data_json(raw)
    except Exception:
        raise Fail('malformed')
    if cd.type != kind:
        raise Fail('type')
    if not hmac.compare_digest(cd.challenge, challenge):
        raise Fail('challenge')
    if cd.origin not in ORIGINS:
        raise Fail('origin')
    if cd.cross_origin:
        raise Fail('cross_origin')


def check_authenticator_data(ad):
    if not hmac.compare_digest(ad.rp_id_hash, hashlib.sha256(RP_ID.encode('utf-8')).digest()):
        raise Fail('rp_id')
    if not ad.flags.up:
        raise Fail('user_presence')
    if REQUIRE_UV and not ad.flags.uv:
        raise Fail('user_verification')


def creation_options(name, user_handle, challenge, exclude):
    known = {t.value for t in wa.AuthenticatorTransport}
    opts = webauthn.generate_registration_options(
        rp_id=RP_ID, rp_name=RP_NAME, user_name=name, user_id=user_handle, user_display_name=name, challenge=challenge, timeout=CHALLENGE_S * 1000,
        attestation=wa.AttestationConveyancePreference.NONE,
        authenticator_selection=wa.AuthenticatorSelectionCriteria(
            resident_key=wa.ResidentKeyRequirement.REQUIRED,
            user_verification=wa.UserVerificationRequirement.REQUIRED if REQUIRE_UV else wa.UserVerificationRequirement.PREFERRED),
        exclude_credentials=[wa.PublicKeyCredentialDescriptor(id=cid, transports=[wa.AuthenticatorTransport(t) for t in json.loads(tr) if t in known] or None)
                             for cid, tr in exclude],
        supported_pub_key_algs=[COSEAlgorithmIdentifier.ECDSA_SHA_256, COSEAlgorithmIdentifier.RSASSA_PKCS1_v1_5_SHA_256])
    return {'publicKey': json.loads(options_to_json(opts))}


def api_register_options(req, body, key):
    need_lib()
    limit('auth', key)
    if session_of(req):
        raise S.Bad(409, 'Du bist schon angemeldet.')
    with S.lock:
        if body.get('name'):                               # the page asks for none
            name, nkey = valid_name(body['name'])
            if not name_free(S.db(), nkey):
                raise S.Bad(409, 'Diesen Namen gibt es schon. Bitte wähle einen anderen.')
        else:
            name = free_name(S.db(), S.lang(req.handler))
    handle = secrets.token_bytes(32)
    return creation_options(name, handle, new_challenge(req, 'register', user_handle=handle, name=name), [])


def api_add_options(req, key):
    need_lib()
    limit('auth', key)
    ses = need_session(req, fresh=True)
    with S.lock:
        handle = S.db().execute('SELECT user_handle FROM accounts WHERE id = ?', (ses['account_id'],)).fetchone()[0]
        have = S.db().execute('SELECT credential_id, transports FROM account_credentials WHERE account_id = ?', (ses['account_id'],)).fetchall()
    if len(have) >= MAX_PASSKEYS:
        raise S.Bad(409, 'Mehr als %d Passkeys je Konto gehen nicht.' % MAX_PASSKEYS)
    return creation_options(ses['name'], handle, new_challenge(req, 'add', account_id=ses['account_id']), have)


def verified_registration(req, body, kinds):
    """the challenge of this browser and the checked new credential -> (challenge row, credential, verification)"""
    ch = take_challenge(req, kinds)
    try:
        cred = parse_registration_credential_json(body.get('credential'))
        att = parse_attestation_object(cred.response.attestation_object)
    except Exception:
        raise Fail('malformed')
    check_client_data(cred.response.client_data_json, wa.ClientDataType.WEBAUTHN_CREATE, ch['challenge'])
    check_authenticator_data(att.auth_data)
    try:
        v = webauthn.verify_registration_response(
            credential=cred, expected_challenge=ch['challenge'], expected_rp_id=RP_ID, expected_origin=list(ORIGINS), require_user_verification=REQUIRE_UV,
            supported_pub_key_algs=[COSEAlgorithmIdentifier.ECDSA_SHA_256, COSEAlgorithmIdentifier.RSASSA_PKCS1_v1_5_SHA_256])
        alg = int(decode_credential_public_key(v.credential_public_key).alg)
    except Exception:
        raise Fail('attestation')
    if not 16 <= len(v.credential_id) <= 1023:
        raise Fail('credential_id')
    return ch, cred, v, alg


def store_credential(db, req, account_id, cred, v, alg, now):
    if db.execute('SELECT 1 FROM account_credentials WHERE credential_id = ?', (v.credential_id,)).fetchone():
        raise Fail('duplicate_credential')
    cur = db.execute('INSERT INTO account_credentials (account_id, credential_id, public_key, alg, sign_count, transports, synced, backed_up, user_verified, label, created) '
                     'VALUES (?,?,?,?,?,?,?,?,?,?,?)',
                     (account_id, v.credential_id, v.credential_public_key, alg, v.sign_count, json.dumps([t.value for t in cred.response.transports or []]),
                      int(v.credential_device_type == wa.CredentialDeviceType.MULTI_DEVICE), int(v.credential_backed_up), int(v.user_verified), device_label(req.handler), now))
    return cur.lastrowid


def api_register_verify(req, body, key):
    need_lib()
    limit('auth', key)
    now = int(time.time())
    try:
        ch, cred, v, alg = verified_registration(req, body, ('register',))
        if not S.allow('register', key):
            raise S.Bad(429, 'Von hier wurden gerade zu viele Konten angelegt. Bitte später noch einmal.')
        with S.tx() as db:
            if not name_free(db, name_key(ch['name'])):
                raise S.Bad(409, 'Diesen Namen gibt es schon. Bitte wähle einen anderen.')
            for _ in range(20):
                public_id = ''.join(secrets.choice(PUBLIC_ALPHABET) for _ in range(12))
                if not db.execute('SELECT 1 FROM accounts WHERE public_id = ?', (public_id,)).fetchone():
                    break
            account_id = db.execute('INSERT INTO accounts (public_id, user_handle, name, name_key, created) VALUES (?,?,?,?,?)',
                                    (public_id, ch['user_handle'], ch['name'], name_key(ch['name']), now)).lastrowid
            row = store_credential(db, req, account_id, cred, v, alg, now)
            user = open_session(db, req, account_id, row, now)
            count_day(db, 'registrations', now)
    except Fail as e:
        note_fail('register:' + e.reason)
        raise S.Bad(400, REGISTER_FAILED)
    return {'user': user, 'claimed': claim(account_id, body.get('rooms'), key) if body.get('rooms') else []}


def api_add_verify(req, body, key):
    need_lib()
    limit('auth', key)
    ses = need_session(req, fresh=True)
    now = int(time.time())
    try:
        ch, cred, v, alg = verified_registration(req, body, ('add',))
        if ch['account_id'] != ses['account_id']:
            raise Fail('wrong_account')
        with S.tx() as db:
            if db.execute('SELECT COUNT(*) FROM account_credentials WHERE account_id = ?', (ses['account_id'],)).fetchone()[0] >= MAX_PASSKEYS:
                raise S.Bad(409, 'Mehr als %d Passkeys je Konto gehen nicht.' % MAX_PASSKEYS)
            store_credential(db, req, ses['account_id'], cred, v, alg, now)
    except Fail as e:
        note_fail('add:' + e.reason)
        raise S.Bad(400, REGISTER_FAILED)
    return api_passkeys(req)


def api_login_options(req, key):
    need_lib()
    limit('auth', key)
    opts = webauthn.generate_authentication_options(
        rp_id=RP_ID, challenge=new_challenge(req, 'login', name=valid_name(req.body['name'])[0] if req.body.get('name') else None),
        timeout=CHALLENGE_S * 1000, allow_credentials=[],
        user_verification=wa.UserVerificationRequirement.REQUIRED if REQUIRE_UV else wa.UserVerificationRequirement.PREFERRED)
    return {'publicKey': json.loads(options_to_json(opts))}


def api_login_verify(req, body, key):
    need_lib()
    limit('auth', key)
    now = int(time.time())
    try:
        ch = take_challenge(req, ('login',))
        try:
            cred = parse_authentication_credential_json(body.get('credential'))
            ad = parse_authenticator_data(cred.response.authenticator_data)
        except Exception:
            raise Fail('malformed')
        with S.lock:
            known = S.rows('SELECT c.id, c.account_id, c.public_key, c.sign_count, a.user_handle, a.name_key FROM account_credentials c JOIN accounts a ON a.id = c.account_id '
                           'WHERE c.credential_id = ?', (cred.raw_id,))
        if not known:
            raise Fail('unknown_credential')
        known = known[0]
        if ch['name'] and name_key(ch['name']) != known['name_key']:
            raise Fail('unknown_credential')
        if cred.response.user_handle is not None and not hmac.compare_digest(cred.response.user_handle, known['user_handle']):
            raise Fail('user_handle')
        check_client_data(cred.response.client_data_json, wa.ClientDataType.WEBAUTHN_GET, ch['challenge'])
        check_authenticator_data(ad)
        try:
            # the counter is compared below, after the signature holds (0 here: the library's own comparison passes)
            v = webauthn.verify_authentication_response(
                credential=cred, expected_challenge=ch['challenge'], expected_rp_id=RP_ID, expected_origin=list(ORIGINS),
                credential_public_key=known['public_key'], credential_current_sign_count=0, require_user_verification=REQUIRE_UV)
        except Exception:
            raise Fail('signature')
        with S.tx() as db:
            stored = db.execute('SELECT sign_count FROM account_credentials WHERE id = ?', (known['id'],)).fetchone()
            if not stored:
                raise Fail('unknown_credential')
            rollback = (v.new_sign_count or stored[0]) and v.new_sign_count <= stored[0]
            if rollback:
                db.execute('UPDATE account_credentials SET rollbacks = rollbacks + 1, rollback_at = ? WHERE id = ?', (now, known['id']))
            else:
                db.execute('UPDATE account_credentials SET sign_count = ?, last_used = ?, backed_up = ?, user_verified = ? WHERE id = ?',
                           (v.new_sign_count, now, int(v.credential_backed_up), int(v.user_verified), known['id']))
                user = open_session(db, req, known['account_id'], known['id'], now)
                count_day(db, 'logins', now)
        if rollback:                                       # after the Tx: the count on the passkey is kept
            raise Fail('counter')
    except Fail as e:
        note_fail('login:' + e.reason)
        raise S.Bad(400, LOGIN_FAILED)
    return {'user': user, 'claimed': claim(known['account_id'], body.get('rooms'), key) if body.get('rooms') else []}


def api_name(req, body, key):
    """another name, any free one, at any time; the old one is free again. The seats follow, in old games too"""
    limit('acct', key)
    ses = need_session(req)
    name, nkey = valid_name(body.get('name'))
    with S.tx() as db:
        if db.execute('SELECT 1 FROM accounts WHERE name_key = ? AND id <> ?', (nkey, ses['account_id'])).fetchone():
            raise S.Bad(409, 'Diesen Namen gibt es schon. Bitte wähle einen anderen.')
        db.execute('UPDATE accounts SET name = ?, name_key = ?, name_changed = ? WHERE id = ?', (name, nkey, int(time.time()), ses['account_id']))
        db.execute('UPDATE seats SET name = ? WHERE EXISTS (SELECT 1 FROM account_seats l WHERE l.room_id = seats.room_id AND l.seat = seats.seat AND l.account_id = ?)',
                   (name, ses['account_id']))
        handle = db.execute('SELECT user_handle FROM accounts WHERE id = ?', (ses['account_id'],)).fetchone()[0]
    return {'user': api_me(req)['user'], 'passkey': {'rpId': RP_ID, 'userId': base64.urlsafe_b64encode(handle).decode().rstrip('='), 'name': name, 'displayName': name}}


def api_passkeys(req):
    ses = need_session(req)
    with S.lock:
        keys = S.rows('SELECT id, label, created, last_used, synced, backed_up, user_verified, alg, rollbacks, rollback_at FROM account_credentials WHERE account_id = ? ORDER BY id',
                      (ses['account_id'],))
        sessions = S.rows('SELECT id, label, created, last_seen, expires, credential_id FROM account_sessions WHERE account_id = ? AND expires > ? ORDER BY last_seen DESC',
                          (ses['account_id'], int(time.time())))
    for k in keys:
        k.update(synced=bool(k['synced']), backed_up=bool(k['backed_up']), user_verified=bool(k['user_verified']), current=k['id'] == ses['credential_id'],
                 alg={-7: 'ES256', -257: 'RS256'}.get(k['alg'], str(k['alg'])))
    for s in sessions:
        s['current'] = s['id'] == ses['sid']
        s['passkey'] = s.pop('credential_id')
    return {'passkeys': keys, 'sessions': sessions, 'fresh': ses['fresh'], 'max_passkeys': MAX_PASSKEYS}


def api_passkey_delete(req, cid, key):
    limit('acct', key)
    ses = need_session(req, fresh=True)
    with S.tx() as db:
        if not db.execute('SELECT 1 FROM account_credentials WHERE id = ? AND account_id = ?', (cid, ses['account_id'])).fetchone():
            raise S.Bad(404, 'Diesen Passkey gibt es nicht.')
        if db.execute('SELECT COUNT(*) FROM account_credentials WHERE account_id = ?', (ses['account_id'],)).fetchone()[0] <= 1:
            raise S.Bad(409, 'Der letzte Passkey bleibt: Ohne ihn käme niemand mehr in dieses Konto.')
        db.execute('DELETE FROM account_credentials WHERE id = ?', (cid,))       # its sessions go with it
    if cid == ses['credential_id']:
        set_cookie(req, COOKIE, '', 0)
        return {'passkeys': [], 'sessions': [], 'logged_out': True}
    return api_passkeys(req)


def api_session_delete(req, sid, key):
    limit('acct', key)
    ses = need_session(req)
    with S.tx() as db:
        if db.execute('DELETE FROM account_sessions WHERE id = ? AND account_id = ?', (sid, ses['account_id'])).rowcount != 1:
            raise S.Bad(404, 'Diese Sitzung gibt es nicht.')
    if sid == ses['sid']:
        set_cookie(req, COOKIE, '', 0)
        return {'logged_out': True}
    return api_passkeys(req)


def delete_account(db, account_id):
    """an account goes: its seats stay in their rooms as guest seats (the others' games stay whole), anonymised:
    the seat's name and the name in the rooms' join / leave entries become GONE_NAME. Passkeys, sessions and
    links go with the row. Inside a transaction of the caller. -> the number of seats"""
    seats = db.execute('SELECT room_id, seat FROM account_seats WHERE account_id = ?', (account_id,)).fetchall()
    for rid, seat in seats:
        db.execute('UPDATE seats SET name = ? WHERE room_id = ? AND seat = ?', (GONE_NAME, rid, seat))
        db.execute("UPDATE log SET data = json_set(data, '$.name', ?) WHERE room_id = ? AND kind = 'system' "
                   "AND json_extract(data, '$.seat') = ? AND json_extract(data, '$.name') IS NOT NULL", (GONE_NAME, rid, seat))
    db.execute('DELETE FROM accounts WHERE id = ?', (account_id,))
    count_day(db, 'deletions', int(time.time()))
    return len(seats)


def api_delete(req, body, key):
    limit('acct', key)
    ses = need_session(req, fresh=True)
    if body.get('name') != ses['name']:
        raise S.Bad(400, 'Zur Bestätigung gib deinen Namen genau so ein, wie er im Konto steht.')
    with S.tx() as db:
        n = delete_account(db, ses['account_id'])
    set_cookie(req, COOKIE, '', 0)
    return {'ok': True, 'seats': n}


# === seats ===
def link_seat(db, account_id, name, rid, seat, now):
    """inside a transaction: the seat becomes the account's and takes its name -> False when it has an owner already"""
    if db.execute('SELECT 1 FROM account_seats WHERE room_id = ? AND seat = ?', (rid, seat)).fetchone():
        return False
    db.execute('INSERT INTO account_seats (room_id, seat, account_id, linked) VALUES (?,?,?,?)', (rid, seat, account_id, now))
    db.execute('UPDATE seats SET name = ? WHERE room_id = ? AND seat = ?', (name, rid, seat))
    return True


def claim(account_id, asked, key):
    """the seats whose codes a browser holds become the account's. Each code is checked like a join (every human
    seat's hash, each in constant time; wrong codes are limited per client). -> per room
    {id, status: linked (now) | own (already) | taken (another account's: left there) | invalid | gone, seat}"""
    if not isinstance(asked, list) or len(asked) > MAX_CLAIM:
        raise S.Bad(400, 'rooms expected, at most %d' % MAX_CLAIM)
    out, now = [], int(time.time())
    with S.tx() as db:
        name = db.execute('SELECT name FROM accounts WHERE id = ?', (account_id,)).fetchone()[0]
        for a in asked:
            asked_id = a.get('id') if isinstance(a, dict) else None
            if not isinstance(asked_id, str) or not 1 <= len(asked_id) <= 64:
                raise S.Bad(400, 'bad room')
            # the id as the site stores it (its format is the site's business: old ones upper case, names lower case)
            row = db.execute('SELECT id FROM rooms WHERE id IN (?, ?, ?)', (asked_id, asked_id.upper(), asked_id.lower())).fetchone()
            if not row:
                out.append({'id': asked_id, 'status': 'gone'})
                continue
            rid = row[0]
            code, seat = a.get('code'), None
            if isinstance(code, str) and 8 <= len(code) <= 100:
                digest = S.sha(code)
                for n, code_hash in db.execute("SELECT seat, code_hash FROM seats WHERE room_id = ? AND kind = 'human' AND code_hash IS NOT NULL", (rid,)).fetchall():
                    if hmac.compare_digest(digest, code_hash):
                        seat = n
            if seat is None:
                if not S.allow('claimcode', key):
                    raise S.Bad(429, 'Zu viele falsche Codes. Bitte warte einen Moment.')
                out.append({'id': rid, 'status': 'invalid'})
                continue
            if link_seat(db, account_id, name, rid, seat, now):
                out.append({'id': rid, 'seat': seat, 'status': 'linked'})
            else:
                owner = db.execute('SELECT account_id FROM account_seats WHERE room_id = ? AND seat = ?', (rid, seat)).fetchone()[0]
                out.append({'id': rid, 'seat': seat, 'status': 'own' if owner == account_id else 'taken'})
    return out


def api_claim(req, body, key):
    limit('claim', key)
    ses = need_session(req)
    return {'claimed': claim(ses['account_id'], body.get('rooms'), key)}


def hook_claimed(account, rid, seat):
    """the core: this request took or created a human seat (inside its transaction): a logged-in account gets it"""
    if account:
        link_seat(S.db(), account['id'], account['name'], rid, seat, int(time.time()))


def hook_unseated(rid, seat):
    """the core: the seat left a table before its game began"""
    S.db().execute('DELETE FROM account_seats WHERE room_id = ? AND seat = ?', (rid, seat))


def hook_reseated(rid, moves):
    """the core: a table starts, its seats got their final numbers {old: new}"""
    S.db().execute('UPDATE account_seats SET seat = seat + 100 WHERE room_id = ?', (rid,))
    for old, new in moves.items():
        S.db().execute('UPDATE account_seats SET seat = ? WHERE room_id = ? AND seat = ?', (new, rid, old + 100))


def hook_seat(account, rid):
    """the core: the seat this account holds in the room, entered by its session without the join code"""
    row = S.db().execute('SELECT seat FROM account_seats WHERE room_id = ? AND account_id = ? ORDER BY seat LIMIT 1', (rid, account['id'])).fetchone()
    return row[0] if row else None


def hook_my_rooms(account):
    """the core: the account's rooms that are not over, newest first ("Meine Räume" on every device)"""
    return S.db().execute("SELECT r.id, l.seat FROM account_seats l JOIN rooms r ON r.id = l.room_id WHERE l.account_id = ? AND r.state <> 'finished' "
                          'ORDER BY r.updated DESC LIMIT ?', (account['id'], MAX_CLAIM)).fetchall()


def hook_rooms(found):
    """the core: public room facts on their way out: a seat of an account carries `profile` (the public id) and the
    account's name (a guest's seat keeps the name he typed, profile None)"""
    ids = [r['id'] for r in found if isinstance(r, dict) and 'seats' in r][:400]
    links = {}
    if ids:
        for rid, seat, pid, name in S.db().execute('SELECT l.room_id, l.seat, a.public_id, a.name FROM account_seats l JOIN accounts a ON a.id = l.account_id '
                                                   'WHERE l.room_id IN (%s)' % ','.join('?' * len(ids)), ids):
            links[(rid, seat)] = (pid, name)
    for r in found:
        for s in r.get('seats', []) if isinstance(r, dict) else []:
            link = links.get((r['id'], s['seat']))
            s['profile'] = link[0] if link else None
            if link:
                s['name'] = link[1]


def hook_rank(out, q):
    out['humans'] = rank_humans(q.get('map'))
    out['accounts'] = True


# === profile ===
def rank_humans(map_id=None):
    """the humans' leaderboard rows: one per account (profile: its public id) and one per guest name (guest: true);
    the same numbers as the site's own rank. The caller holds the lock."""
    where, args = ("AND (r.map = ? OR (r.map > 'zufall-' AND r.map < 'zufall.'))" if map_id == 'zufall' else 'AND r.map = ?', [map_id]) if map_id else ('', [])      # server.py qmap
    out = S.rows('''SELECT COALESCE(a.name, s.name) AS who, a.public_id AS profile,
                           SUM(r.state = 'finished') AS games, SUM(r.state = 'finished' AND won(r.winner, s.seat, r.config)) AS wins,
                           SUM(r.state = 'paused' AND r.kind = 'live') AS gone, MAX(r.created) AS last
                    FROM seats s JOIN rooms r ON r.id = s.room_id
                    LEFT JOIN account_seats l ON l.room_id = s.room_id AND l.seat = s.seat LEFT JOIN accounts a ON a.id = l.account_id
                    WHERE r.started IS NOT NULL AND s.kind = 'human' AND s.name <> '%s' AND r.kind <> 'bots' %s
                    GROUP BY COALESCE('a' || a.id, 'g' || s.name) ORDER BY wins DESC, games DESC, who LIMIT 200''' % (GONE_NAME, where), args)
    for r in out:
        r['guest'] = r['profile'] is None
    return out


def api_profile(public_id=None, *, nickname=''):
    """what everyone may see of an account: name, since when, the games (finished ones count), by map, by kind of
    opponent, the current and the best run of wins, the rooms with their replays"""
    if public_id is None:
        if not NAME_MIN <= len(nickname) <= NAME_MAX or not NAME_RE.fullmatch(nickname):
            raise S.Bad(404, 'Dieses Profil gibt es nicht.')
        column, value = 'name_key', name_key(nickname)
    else:
        if not PUBLIC_RE.fullmatch(public_id):
            raise S.Bad(404, 'Dieses Profil gibt es nicht.')
        column, value = 'public_id', public_id
    with S.lock:
        a = S.rows('SELECT id, public_id, name, created, admin FROM accounts WHERE ' + column + ' = ?', (value,))
        if not a:
            raise S.Bad(404, 'Dieses Profil gibt es nicht.')
        a = a[0]
        mine = S.rows('SELECT r.id, r.num, r.kind, r.map, r.state, r.created, r.started, r.ended, r.winner, r.turns, r.turn_seat, r.owners, r.config, r.duration_ms, l.seat FROM account_seats l '
                      "JOIN rooms r ON r.id = l.room_id WHERE l.account_id = ? AND r.kind <> 'bots' AND r.started IS NOT NULL ORDER BY r.num DESC LIMIT 2000", (a['id'],))
        seats = {}
        for i in range(0, len(mine), 400):
            ids = [r['id'] for r in mine[i:i + 400]]
            for rid, seat, kind, name, color in S.db().execute('SELECT room_id, seat, kind, name, color FROM seats WHERE room_id IN (%s) ORDER BY seat' % ','.join('?' * len(ids)), ids):
                seats.setdefault(rid, []).append({'seat': seat, 'kind': kind, 'name': name, 'color': color})
        links = {(rid, seat): (pid, name) for rid, seat, pid, name in S.db().execute(
            'SELECT l.room_id, l.seat, b.public_id, b.name FROM account_seats l JOIN accounts b ON b.id = l.account_id '
            'WHERE l.room_id IN (SELECT room_id FROM account_seats WHERE account_id = ?)', (a['id'],))}
    games = wins = 0
    by_map, by_opp, results, rooms = {}, {}, [], []
    for r in mine:
        table = seats.get(r['id'], [])
        for s in table:
            link = links.get((r['id'], s['seat']))
            s['profile'] = link[0] if link else None
            if link:
                s['name'] = link[1]
        gave = r['seat'] in (json.loads(r['config'] or '{}').get('gave') or [])                # given up: lost, whatever becomes of the seat
        done, won = r['state'] == 'finished' or gave, r['state'] == 'finished' and bool(S.won(r['winner'], r['seat'], r['config'])) and not gave
        if done:
            games += 1
            wins += won
            results.append(won)
            on = 'zufall' if r['map'].startswith('zufall-') else r['map']                            # the worlds drawn by chance are one scenario
            m = by_map.setdefault(on, {'map': on, 'games': 0, 'wins': 0})
            m['games'] += 1
            m['wins'] += won
            for kind in sorted({s['kind'] for s in table if s['seat'] != r['seat']}):
                o = by_opp.setdefault(kind, {'kind': kind, 'games': 0, 'wins': 0})
                o['games'] += 1
                o['wins'] += won
        if len(rooms) < 100:
            going = {} if done else {'my_turn': r['turn_seat'] == r['seat'], 'o': json.loads(r['owners']) if r['owners'] else None}      # an open game: whose turn, the board as it stands
            rooms.append({**going, 'id': r['id'], 'num': r['num'], 'kind': r['kind'], 'map': r['map'], 'state': r['state'], 'created': r['created'], 'ended': r['ended'],
                          'turns': r['turns'], 'duration_ms': r['duration_ms'], 'seat': r['seat'], 'winner': r['winner'], 'won': won if done else None,
                          'seats': table, 'replay': '/replay/?s=' + r['id']})
    run = 0                                                  # results: newest first
    for w in results:
        if w != results[0]:
            break
        run += 1
    best = cur = 0
    for w in results:
        cur = cur + 1 if w else 0
        best = max(best, cur)
    return {'id': a['public_id'], 'name': a['name'], 'since': a['created'], 'admin': bool(a['admin']),
            'games': games, 'wins': wins, 'running': sum(r['state'] in ('running', 'paused') for r in mine),
            'streak': {'kind': 'win' if results and results[0] else 'loss' if results else None, 'n': run, 'best_wins': best},
            'by_map': sorted(by_map.values(), key=lambda m: -m['games']), 'by_opponent': sorted(by_opp.values(), key=lambda o: -o['games']),
            'rooms': rooms, 'rooms_total': len(mine)}


# === system ===
def api_system(req):
    """System › Konten: private statistics and user directory."""
    req.need_admin()
    now = int(time.time())
    one = lambda sql, args=(): S.db().execute(sql, args).fetchone()[0]      # noqa: E731
    admin = bool((req.account or {}).get('admin'))
    with S.lock:
        out = {'available': ENABLED and AVAILABLE, 'enabled': ENABLED, 'library': LIBRARY, 'rp_id': RP_ID, 'origins': ORIGINS, 'user_verification': 'required' if REQUIRE_UV else 'preferred',
               'accounts': one('SELECT COUNT(*) FROM accounts'), 'admins': one('SELECT COUNT(*) FROM accounts WHERE admin = 1'),
               'passkeys': one('SELECT COUNT(*) FROM account_credentials'), 'passkeys_synced': one('SELECT COUNT(*) FROM account_credentials WHERE synced = 1'),
               'accounts_one_passkey': one('SELECT COUNT(*) FROM (SELECT 1 FROM account_credentials GROUP BY account_id HAVING COUNT(*) = 1)'),
               'sessions': one('SELECT COUNT(*) FROM account_sessions WHERE expires > ?', (now,)),
               'sessions_day': one('SELECT COUNT(*) FROM account_sessions WHERE expires > ? AND last_seen > ?', (now, now - 86400)),
               'seats_linked': one('SELECT COUNT(*) FROM account_seats'), 'counter_rollbacks': one('SELECT COALESCE(SUM(rollbacks), 0) FROM account_credentials'),
               'ceremonies_open': one('SELECT COUNT(*) FROM account_challenges WHERE expires > ?', (now,)),
               'days': S.rows('SELECT day, registrations, logins, deletions FROM account_days ORDER BY day DESC LIMIT 30'),
               'refused': dict(sorted(_fails.items())), 'admin': admin, 'list': None}
        if admin:
            out['list'] = S.rows('''SELECT a.public_id AS id, a.name, a.created AS since, a.admin, a.last_login,
                                           (SELECT COUNT(*) FROM account_credentials c WHERE c.account_id = a.id) AS passkeys,
                                           (SELECT COUNT(*) FROM account_sessions s WHERE s.account_id = a.id AND s.expires > ?) AS sessions,
                                           (SELECT COUNT(*) FROM account_seats l WHERE l.account_id = a.id) AS seats
                                    FROM accounts a ORDER BY a.id DESC LIMIT 500''', (now,))
    return out


def hook_status(out):
    """the core's System page: the service "Anmeldung" and the tile "Konten" (it leads to the accounts' own page)"""
    db = S.db()
    n = db.execute('SELECT COUNT(*) FROM accounts').fetchone()[0]
    keys = db.execute('SELECT COUNT(*) FROM account_credentials').fetchone()[0]
    live = db.execute('SELECT COUNT(*) FROM account_sessions WHERE expires > ?', (int(time.time()),)).fetchone()[0]
    seats = db.execute('SELECT COUNT(*) FROM account_seats').fetchone()[0]
    out['services'].append({'name': 'Anmeldung (Passkeys)', 'state': 'idle' if not ENABLED else 'ok' if AVAILABLE else 'down', 'since': STARTED,
                            'detail': 'ausgeschaltet (BOLLWERK_ACCOUNTS=off): „Anmeldung kommt bald“' if not ENABLED else '%s, Seite %s, %d Konten' % (LIBRARY, RP_ID, n) if AVAILABLE
                            else 'die WebAuthn-Bibliothek fehlt in diesem Image: niemand kann sich anmelden'})
    out['tiles'].append({'k': 'Konten', 'v': str(n), 's': '%d Passkeys · %d aktive Sitzungen · %d Plätze gehören zu Konten' % (keys, live, seats), 'link': '/profile/?konten=1'})


def api_rounds(req):
    """the last rounds and tutorials that people began, newest first: where, how it stands, who sits there"""
    if not (req.account or {}).get('admin'):
        raise S.Bad(404, 'not found')
    with S.lock:
        found = S.rows("SELECT r.id, r.kind, r.map, r.state, r.started, r.updated, r.ended, r.turns, r.winner, r.config FROM rooms r WHERE r.kind <> 'bots' AND r.started IS NOT NULL "
                       "AND EXISTS (SELECT 1 FROM seats s WHERE s.room_id = r.id AND s.kind = 'human') ORDER BY r.started DESC LIMIT 10")
        for r in found:
            r['public'] = bool(json.loads(r.pop('config') or '{}').get('public'))
            r['seats'] = [{'seat': n, 'kind': kind, 'name': own or name, 'color': color, 'present': bool(there)} for n, kind, name, color, there, own in S.db().execute(
                'SELECT s.seat, s.kind, s.name, s.color, s.present, a.name FROM seats s LEFT JOIN account_seats l ON l.room_id = s.room_id AND l.seat = s.seat LEFT JOIN accounts a ON a.id = l.account_id '
                'WHERE s.room_id = ? ORDER BY s.seat', (r['id'],))]
        found += [{**x, 'map': 'tutorial'} for x in S.rows('SELECT id, name, started, updated, step, steps, state FROM lessons ORDER BY started DESC LIMIT 10')]
    return {'rounds': sorted(found, key=lambda x: -x['started'])[:12]}


LESSON_STATES = ('running', 'done', 'skipped')


def api_lesson(req, body, client):
    """a tutorial tells how far it came: {id, name, step, steps, state}. It has no room, this line is all that is kept of it"""
    limit('lesson', client)
    lid, step, steps, state = (body.get(k) for k in ('id', 'step', 'steps', 'state'))
    if not re.fullmatch(r'[0-9a-f]{16}', str(lid or '')) or state not in LESSON_STATES or not all(type(x) is int for x in (step, steps)) or not 1 <= step <= steps <= 50:
        raise S.Bad(400, 'bad lesson')
    now, me, wanted = time.time(), req.account, body.get('name')
    with S.tx(now=False) as c:
        c.execute("INSERT INTO lessons (id, name, account, started, updated, step, steps, state) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET "
                  "updated = excluded.updated, step = max(step, excluded.step), state = excluded.state WHERE state = 'running'",
                  (lid, hook_person(me, wanted if isinstance(wanted, str) else ''), me['id'] if me else None, now, now, step, steps, state))
        c.execute('DELETE FROM lessons WHERE started < ? OR id IN (SELECT id FROM lessons ORDER BY started DESC LIMIT -1 OFFSET 500)', (now - 90 * 86400,))
    return {'ok': 1}


GUEST_RE = re.compile(r'Gast#\d{4}')


def hook_person(account, wanted):
    """the name at a seat: the account's; a guest is Gast#1234 (the number his browser keeps, or a new one), never a name he chose"""
    if account:
        return account['name']
    return wanted if GUEST_RE.fullmatch(wanted or '') else 'Gast#%d' % (1000 + secrets.randbelow(9000))


# === register ===
def register(app):
    global S
    S = app
    app.schema('accounts', SCHEMA)
    for kind, (burst, rate) in LIMITS.items():
        app.limit(kind, burst, rate)
    app.header('/site/account.js', '/site/account.css')
    app.hooks.update(account=account_of, person=hook_person, seat=hook_seat, my_rooms=hook_my_rooms, claimed=hook_claimed, unseated=hook_unseated, reseated=hook_reseated, rooms=hook_rooms, rank=hook_rank, status=hook_status)

    def get(pattern, fn):
        app.route('GET', pattern, lambda req: (200, fn(req)))

    def post(pattern, fn):
        def run(req):
            need_csrf(req)
            return 200, fn(req)
        app.route('POST', pattern, run)

    get(r'account/me', api_me)
    get(r'account/passkeys', api_passkeys)
    get(r'account/system', api_system)
    get(r'account/rounds', api_rounds)
    get(r'account/profile', lambda req: api_profile(nickname=req.query.get('name', '')))
    get(r'account/profile/([A-Za-z0-9_-]{1,40})', lambda req: api_profile(req.match.group(1)))
    post(r'account/register/options', lambda req: api_register_options(req, req.body, req.client))
    post(r'account/register/verify', lambda req: api_register_verify(req, req.body, req.client))
    post(r'account/login/options', lambda req: api_login_options(req, req.client))
    post(r'account/login/verify', lambda req: api_login_verify(req, req.body, req.client))
    post(r'account/logout', lambda req: api_logout(req, False))
    post(r'account/logout-all', lambda req: api_logout(req, True))
    post(r'account/passkeys/options', lambda req: api_add_options(req, req.client))
    post(r'account/passkeys/verify', lambda req: api_add_verify(req, req.body, req.client))
    post(r'account/passkeys/(\d{1,12})/delete', lambda req: api_passkey_delete(req, int(req.match.group(1)), req.client))
    post(r'account/sessions/(\d{1,12})/delete', lambda req: api_session_delete(req, int(req.match.group(1)), req.client))
    post(r'account/language', lambda req: api_language(req, req.body, req.client))
    post(r'account/lesson', lambda req: api_lesson(req, req.body, req.client))
    post(r'account/claim', lambda req: api_claim(req, req.body, req.client))
    post(r'account/name', lambda req: api_name(req, req.body, req.client))
    post(r'account/delete', lambda req: api_delete(req, req.body, req.client))
