"""friends.py -- friends between accounts: requests, who is online, invitations to a table

   A plug-in of server.py; it needs accounts.py (the 'account' hook says who a request is; its tables). Guests have no list.

   ask      by nickname or from "last played with" ─▶ the other one sees a request ─▶ accept: friends, for both
            decline: the one who asked is not told (it still says "asked" there) and can knock again after DECLINED_S;
            asking somebody whose request is open (or was declined) accepts it
   online   GET state is the heartbeat: the pages ask every 15 s while they are visible. Kept in memory only (_seen),
            never written. Whoever is present on a seat of a running room is online too: 'playing', at a table: 'table'.
            Only friends see it, and never in which room
   invite   a letter to a friend: come to the table (server.py "tables") I sit at. It counts for INVITE_S and only while the
            table is open, the sender sits there, both are friends and the guest is not there yet: all read from the
            tables when asked. Who leaves the table again has used the letter up (the core's 'unseated' hook). Joining is the core's own POST /api/rooms/<id>/join

   endpoint (under /api/friends; every POST: csrf_ok, a session, limits; it answers with the new state)
   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
   GET  state[?at=<room>]        everything the header shows, in one answer (at: the table this page belongs to):
                                 {user: {id, name} | null, online,
                                  friends: [{id, name, state: online | table | playing | null, invited: open | declined | null, here}],
                                  requests: [{id, name}], asked: [{id, name}], recent: [{id, name}], guests: [name] (last played with, together at most 3),
                                  invites: [{room, from: {id, name}, map, seats, max}], table: {room, seats, max} | null}
   POST ask     {name} | {id}    answer {id, accept}    remove {id} (a friend, or the own request)
   POST invite  {id, room}       decline {room}         each with an optional at

   id is always an account's public id; internal numbers never leave this file.
"""
import os
import re
import time
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
SCHEMA = os.path.join(HERE, '..', 'schema', 'friends')
ONLINE_S = 60                    # seen this recently: online
PRESENT_S = 3                    # who sits where is looked up at most this often, for everybody at once
INVITE_S = 30 * 60
DECLINED_S = 30 * 86400          # a declined request can be made again after this
MAX_FRIENDS = 100                # friends and own open requests
MAX_REQUESTS = 50                # open requests to one account
RECENT, RECENT_ROOMS = 3, 60     # "last played with": so many people, out of the account's newest rooms
# (burst, refill per second): per client address, then per account
LIMITS = {'friends': (40, 1 / 3), 'friendask': (20, 1 / 60), 'friendinvite': (20, 1 / 30)}
PUBLIC_RE = re.compile(r'^[a-z0-9]{12}$')
ROOM_RE = re.compile(r'^[a-z]{2,24}-[a-z]{2,24}-\d{3}$')
LOBBY = "r.state = 'waiting' AND json_extract(r.config, '$.lobby') = 1"
NOT_FRIENDS = 'Ihr seid nicht befreundet.'
NO_TABLE = 'An diesem Tisch kannst du gerade niemanden einladen.'

S = None                         # the server's app object (register)
_seen = {}                       # account id -> when one of its pages last asked (monotonic)
_present = [-1e9, {}]            # when looked up, {account id: 'table' | 'playing'}


# === helpers ===
def name_key(name):
    """accounts.py name_key: what makes two names the same"""
    return re.sub(r"[\s._'-]+", '', unicodedata.normalize('NFKC', name).casefold())


def one(sql, args=()):
    return S.db().execute(sql, args).fetchone()


def pair(a, b):
    return (a, b) if a < b else (b, a)


def between(a, b):
    got = S.rows('SELECT asked_by, state, hidden, since FROM friends WHERE low = ? AND high = ?', pair(a, b))
    return got[0] if got else None


def befriended(a, b):
    return (between(a, b) or {}).get('state') == 'friends'


def person(value):
    """the internal id behind a public one, else None"""
    row = one('SELECT id FROM accounts WHERE public_id = ?', (value,)) if isinstance(value, str) and PUBLIC_RE.match(value) else None
    return row[0] if row else None


def table_of(me, room):
    """{room, seats, max} when this is an open table where the account sits, else None"""
    if not isinstance(room, str) or not ROOM_RE.match(room):
        return None
    got = S.rows("SELECT r.id AS room, (SELECT COUNT(*) FROM seats s WHERE s.room_id = r.id AND s.kind = 'human') AS seats, json_extract(r.config, '$.max') AS max "
                 'FROM rooms r JOIN account_seats l ON l.room_id = r.id WHERE r.id = ? AND l.account_id = ? AND ' + LOBBY, (room, me))
    return got[0] if got else None


def present():
    now = time.monotonic()
    if now - _present[0] > PRESENT_S:
        who = {}
        for account, lobby in S.db().execute("SELECT l.account_id, r.state = 'waiting' FROM rooms r JOIN seats s ON s.room_id = r.id JOIN account_seats l ON l.room_id = s.room_id AND l.seat = s.seat "
                                             "WHERE r.state IN ('waiting', 'running', 'paused') AND s.present = 1"):
            if who.get(account) != 'playing':
                who[account] = 'table' if lobby else 'playing'
        _present[:] = [now, who]
    return _present[1]


def seen(me):
    now = time.monotonic()
    if len(_seen) > 5000:
        for k in [k for k, t in _seen.items() if now - t > ONLINE_S]:
            del _seen[k]
    _seen[me] = now


# === the state ===
def state(account, at=None):
    """everything for the header; the caller holds the lock (a POST: its transaction)"""
    me, now = account['id'], int(time.time())
    table = table_of(me, at)
    if not table:                                          # not on a table's page: the newest one that has room
        for (rid,) in S.db().execute('SELECT r.id FROM account_seats l JOIN rooms r ON r.id = l.room_id WHERE l.account_id = ? AND ' + LOBBY + ' ORDER BY r.created DESC LIMIT 3', (me,)).fetchall():
            t = table_of(me, rid)
            if t['seats'] < t['max']:
                table = t
                break
    here = {r[0] for r in S.db().execute('SELECT account_id FROM account_seats WHERE room_id = ?', (table['room'],))} if table else set()
    sent = dict(S.db().execute('SELECT to_id, declined FROM friend_invites WHERE room_id = ? AND from_id = ? AND expires > ?', (table['room'], me, now)).fetchall()) if table else {}
    sitting, tick = present(), time.monotonic()
    out = {'user': {'id': account['public_id'], 'name': account['name']}, 'online': 0, 'friends': [], 'requests': [], 'asked': [], 'recent': [], 'guests': [], 'invites': [], 'table': table}
    known = {me}
    for f in S.rows('SELECT a.id, a.public_id, a.name, f.asked_by, f.state, f.hidden FROM (SELECT high AS other, asked_by, state, hidden FROM friends WHERE low = ? '
                    'UNION ALL SELECT low, asked_by, state, hidden FROM friends WHERE high = ?) f JOIN accounts a ON a.id = f.other ORDER BY a.name_key', (me, me)):
        who = {'id': f['public_id'], 'name': f['name']}
        if f['state'] == 'friends':
            doing = sitting.get(f['id']) or ('online' if tick - _seen.get(f['id'], -1e9) < ONLINE_S else None)
            out['online'] += doing is not None
            out['friends'].append(dict(who, state=doing, here=f['id'] in here, invited={0: 'open', 1: 'declined'}.get(sent.get(f['id']))))
        elif f['asked_by'] == me and not f['hidden']:
            out['asked'].append(who)
        elif f['asked_by'] != me and f['state'] == 'asked':
            out['requests'].append(who)
        else:
            continue                                       # declined: nothing is shown, "last played with" may offer them again
        known.add(f['id'])
    out['friends'].sort(key=lambda f: f['state'] is None)
    for aid, pid, name in S.db().execute('SELECT a.id, a.public_id, a.name FROM (SELECT r.id, r.created FROM account_seats m JOIN rooms r ON r.id = m.room_id WHERE m.account_id = ? ORDER BY r.created DESC LIMIT ?) r '
                                         'JOIN account_seats l ON l.room_id = r.id JOIN accounts a ON a.id = l.account_id GROUP BY a.id ORDER BY MAX(r.created) DESC, a.id', (me, RECENT_ROOMS)):
        if aid not in known and len(out['recent']) < RECENT:
            out['recent'].append({'id': pid, 'name': name})
    # who played along without an account: the name as everybody at the table saw it; there is nobody to ask yet, only to tell
    for (name,) in S.db().execute("SELECT s.name FROM (SELECT r.id, r.created, m.seat FROM account_seats m JOIN rooms r ON r.id = m.room_id WHERE m.account_id = ? ORDER BY r.created DESC LIMIT ?) r "
                                  "JOIN seats s ON s.room_id = r.id AND s.kind = 'human' AND s.seat <> r.seat AND s.name NOT IN ('', 'Gast', 'Guest') LEFT JOIN account_seats l ON l.room_id = s.room_id AND l.seat = s.seat "
                                  "WHERE l.account_id IS NULL GROUP BY s.name ORDER BY MAX(r.created) DESC LIMIT ?", (me, RECENT_ROOMS, RECENT - len(out['recent']))).fetchall():
        out['guests'].append(name)
    for i in S.rows('SELECT i.room_id AS room, i.from_id, a.public_id, a.name, r.map FROM friend_invites i JOIN rooms r ON r.id = i.room_id JOIN accounts a ON a.id = i.from_id '
                    'WHERE i.to_id = ? AND i.expires > ? AND i.declined = 0 AND ' + LOBBY + ' ORDER BY i.expires DESC', (me, now)):
        t = table_of(i['from_id'], i['room'])
        if t and befriended(me, i['from_id']) and not table_of(me, i['room']) and all(x['room'] != i['room'] for x in out['invites']):
            out['invites'].append(dict(t, map=i['map'], **{'from': {'id': i['public_id'], 'name': i['name']}}))
    return out


def api_state(req):
    if not req.account:
        return {'user': None}
    with S.lock:
        seen(req.account['id'])
        return state(req.account, req.query.get('at'))


# === the changes: fn(db, me, body, now), inside a transaction ===
def ask(db, me, body, now):
    if isinstance(body.get('name'), str):
        key = name_key(S.clean(body['name'], 20))
        row = one('SELECT id FROM accounts WHERE name_key = ?', (key,)) if key else None
        other = row[0] if row else None
    else:
        other = person(body.get('id'))
    if other is None:
        raise S.Bad(404, 'Diesen Namen gibt es nicht.')
    if other == me:
        raise S.Bad(400, 'Das bist du selbst.')
    had = between(me, other)
    if had and had['state'] == 'friends':
        raise S.Bad(409, 'Ihr seid schon befreundet.')
    if had and had['asked_by'] == other:
        return befriend(db, me, other, now)
    if one("SELECT COUNT(*) FROM friends WHERE (low = ? OR high = ?) AND (state = 'friends' OR asked_by = ?)", (me, me, me))[0] >= MAX_FRIENDS:
        raise S.Bad(409, 'Mehr als %d Freunde gehen nicht.' % MAX_FRIENDS)
    if had and (had['state'] == 'asked' or now - had['since'] < DECLINED_S):
        db.execute('UPDATE friends SET hidden = 0 WHERE low = ? AND high = ?', pair(me, other))
        return
    if one("SELECT COUNT(*) FROM friends WHERE (low = ? OR high = ?) AND state = 'asked' AND asked_by <> ?", (other, other, other))[0] >= MAX_REQUESTS:
        raise S.Bad(409, 'Hier warten schon zu viele Anfragen.')
    db.execute("INSERT INTO friends (low, high, asked_by, state, since) VALUES (?,?,?,'asked',?) ON CONFLICT (low, high) DO UPDATE SET state = 'asked', hidden = 0, since = excluded.since",
               pair(me, other) + (me, now))


def befriend(db, me, other, now):
    for who in (me, other):
        if one("SELECT COUNT(*) FROM friends WHERE (low = ? OR high = ?) AND state = 'friends'", (who, who))[0] >= MAX_FRIENDS:
            raise S.Bad(409, 'Mehr als %d Freunde gehen nicht.' % MAX_FRIENDS)
    db.execute("UPDATE friends SET state = 'friends', hidden = 0, since = ? WHERE low = ? AND high = ?", (now,) + pair(me, other))


def answer(db, me, body, now):
    other = person(body.get('id'))
    had = between(me, other) if other else None
    if not had or had['state'] != 'asked' or had['asked_by'] != other:
        raise S.Bad(404, 'Diese Anfrage gibt es nicht mehr.')
    if body.get('accept') is True:
        befriend(db, me, other, now)
    else:
        db.execute("UPDATE friends SET state = 'declined', since = ? WHERE low = ? AND high = ?", (now,) + pair(me, other))


def remove(db, me, body, now):
    other = person(body.get('id'))
    had = between(me, other) if other else None
    if not had or (had['state'] != 'friends' and had['asked_by'] != me):
        raise S.Bad(404, NOT_FRIENDS)
    if had['state'] == 'declined':
        db.execute('UPDATE friends SET hidden = 1 WHERE low = ? AND high = ?', pair(me, other))     # kept: asking again reaches nobody before DECLINED_S
        return
    db.execute('DELETE FROM friends WHERE low = ? AND high = ?', pair(me, other))
    db.execute('DELETE FROM friend_invites WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)', (me, other, other, me))


def invite(db, me, body, now):
    other = person(body.get('id'))
    if not other or not befriended(me, other):
        raise S.Bad(403, NOT_FRIENDS)
    table = table_of(me, body.get('room'))
    if not table:
        raise S.Bad(409, NO_TABLE)
    if table_of(other, table['room']):
        raise S.Bad(409, 'Sitzt schon am Tisch.')
    if table['seats'] >= table['max']:
        raise S.Bad(409, 'Der Tisch ist voll.')
    db.execute('DELETE FROM friend_invites WHERE expires <= ?', (now,))
    if one('SELECT 1 FROM friend_invites WHERE room_id = ? AND to_id = ? AND from_id = ? AND declined = 1', (table['room'], other, me)):
        raise S.Bad(409, 'Diese Einladung wurde schon abgelehnt.')
    db.execute('INSERT INTO friend_invites (room_id, to_id, from_id, expires) VALUES (?,?,?,?) ON CONFLICT (room_id, to_id, from_id) DO UPDATE SET expires = excluded.expires',
               (table['room'], other, me, now + INVITE_S))


def decline(db, me, body, now):
    db.execute('UPDATE friend_invites SET declined = 1 WHERE room_id = ? AND to_id = ?', (str(body.get('room')), me))


def unseated(rid, seat):
    """the core, inside its transaction: a seat left a table. Its letters are used up: they do not come back"""
    S.db().execute('DELETE FROM friend_invites WHERE room_id = ? AND to_id = (SELECT account_id FROM account_seats WHERE room_id = ? AND seat = ?)', (rid, rid, seat))


# === register ===
def register(app):
    global S
    S = app
    app.schema('friends', SCHEMA)
    for kind, (burst, rate) in LIMITS.items():
        app.limit(kind, burst, rate)
    app.header('/site/friends.js', '/site/friends.css')
    before = app.hooks.get('unseated')                     # a hook has one function: accounts.py's runs after ours

    def left(rid, seat):
        unseated(rid, seat)
        if before:
            before(rid, seat)
    app.hooks['unseated'] = left
    app.route('GET', r'friends/state', lambda req: (200, api_state(req)))

    def post(name, fn, limit=None):
        def run(req):
            if not app.csrf_ok(req.handler):
                raise app.Bad(403, 'Diese Anfrage kam nicht von der Kaiserfall-Seite.')
            account = req.account                          # also refuses a foreign Origin, or none (accounts.py account_of)
            if not account:
                raise app.Bad(401, 'Dafür musst du angemeldet sein.')
            if not app.allow('friends', req.client) or (limit and not app.allow(limit, 'account %d' % account['id'])):
                raise app.Bad(429, 'Das war zu oft. Bitte warte einen Moment.')
            with app.tx() as db:
                fn(db, account['id'], req.body, int(time.time()))
                return 200, state(account, req.body.get('at'))
        app.route('POST', 'friends/' + name, run)

    post('ask', ask, 'friendask')
    post('answer', answer)
    post('remove', remove)
    post('invite', invite, 'friendinvite')
    post('decline', decline)
