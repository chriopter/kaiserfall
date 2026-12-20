#!/usr/bin/env python3
"""accounts.py -- the command line for the site's accounts (server/plugins/accounts.py). It works on the database
file itself, also while the server runs (SQLite WAL, short transactions).

   list                          every account: public id, name, since, passkeys, sessions, seats, admin
   show <public id>              one account: its passkeys (label, made, last used, counter), sessions, rooms
   admin <public id> on|off      mark an account as admin: its session passes the site's admin checks (the owner's
                                 inbox) without the admin key
   delete <public id>            remove an account: passkeys and sessions go, its seats stay as anonymised guest seats
   --db <file>                   another database (default data/bollwerk.db)
   --url <address>               the running server (default http://127.0.0.1:8080): it holds its write transaction open
                                 between its flushes, so `admin` and `delete` ask it to write first when the file is busy

No secret is printed: the database holds none of the accounts' (public keys, token hashes).
"""
import argparse
import importlib.util
import os
import sqlite3
import sys
import time
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(ROOT, 'server'))
import server  # noqa: E402


def plugin():
    spec = importlib.util.spec_from_file_location('bollwerk_plugin_accounts', os.path.join(os.environ.get('BOLLWERK_PLUGINS', os.path.join(ROOT, 'server', 'plugins')), 'accounts.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def when(t):
    return time.strftime('%Y-%m-%d %H:%M', time.localtime(t)) if t else '-'


def fix_owner(path):
    """the database's files belong to whoever owns its folder (the container's user), also when root ran this"""
    own = os.stat(os.path.dirname(os.path.abspath(path)))
    for suffix in ('', '-wal', '-shm'):
        try:
            if os.getuid() == 0 and os.stat(path + suffix).st_uid != own.st_uid:
                os.chown(path + suffix, own.st_uid, own.st_gid)
        except OSError:
            pass


def ask_flush(url):
    try:
        key = os.environ.get('BOLLWERK_ADMIN_KEY')
        if not key:
            with open(os.path.join(ROOT, '.secrets', 'admin-key')) as f:
                key = f.read().strip()
        req = urllib.request.Request(url + '/api/admin/flush', data=b'{}', headers={'X-Admin-Key': key, 'Content-Type': 'application/json'})
        urllib.request.urlopen(req, timeout=5).read()
    except (OSError, ValueError):
        time.sleep(0.5)


def write_lock(db, url):
    """the database's write lock, held until COMMIT: the running server is asked to flush when it holds it"""
    for _ in range(30):
        try:
            db.execute('BEGIN IMMEDIATE')
            return
        except sqlite3.OperationalError:
            ask_flush(url)
    sys.exit('the database stays busy: is the server stuck in a long write?')


def find(db, public_id):
    r = db.execute('SELECT id, public_id, name, created, admin, last_login FROM accounts WHERE public_id = ?', (public_id,)).fetchone()
    if not r:
        sys.exit('no account ' + public_id)
    return r


def main():
    ap = argparse.ArgumentParser(description='the site\'s accounts')
    ap.add_argument('--db', default=os.path.join(ROOT, 'data', 'bollwerk.db'))
    ap.add_argument('--url', default=os.environ.get('BOLLWERK_URL', 'http://127.0.0.1:8080'), help='the running server (asked to flush when the database is busy)')
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('list')
    for name in ('show', 'delete'):
        sub.add_parser(name).add_argument('id')
    p = sub.add_parser('admin')
    p.add_argument('id')
    p.add_argument('state', choices=('on', 'off'))
    a = ap.parse_args()
    if not os.path.exists(a.db):
        sys.exit('no database at ' + a.db)
    accounts = plugin()
    db = server.open_db(a.db)
    db.execute('PRAGMA busy_timeout=3000')
    if not db.execute("SELECT 1 FROM meta WHERE key = 'schema:accounts'").fetchone():
        if a.cmd != 'list':
            sys.exit('this database has no accounts yet (the server makes the tables at its first start with the plug-in)')
        print('no accounts: the server has not made the tables yet')
        return
    try:
        if a.cmd == 'list':
            print('%-12s  %-20s  %-16s  %4s  %4s  %5s  %s' % ('public id', 'name', 'since', 'keys', 'sess', 'seats', 'admin'))
            for r in db.execute('''SELECT a.public_id, a.name, a.created, a.admin,
                                          (SELECT COUNT(*) FROM account_credentials c WHERE c.account_id = a.id),
                                          (SELECT COUNT(*) FROM account_sessions s WHERE s.account_id = a.id AND s.expires > ?),
                                          (SELECT COUNT(*) FROM account_seats l WHERE l.account_id = a.id)
                                   FROM accounts a ORDER BY a.id''', (int(time.time()),)):
                print('%-12s  %-20s  %-16s  %4d  %4d  %5d  %s' % (r[0], r[1], when(r[2]), r[4], r[5], r[6], 'admin' if r[3] else ''))
        elif a.cmd == 'show':
            r = find(db, a.id)
            print('%s  %s%s\nsince %s, last login %s, profile /profil/%s' % (r[1], r[2], '  (admin)' if r[4] else '', when(r[3]), when(r[5]), r[1]))
            for c in db.execute('SELECT id, label, alg, created, last_used, sign_count, synced, rollbacks FROM account_credentials WHERE account_id = ? ORDER BY id', (r[0],)):
                print('  passkey %d: %s, alg %d, made %s, last used %s, counter %d%s%s' % (c[0], c[1] or '-', c[2], when(c[3]), when(c[4]), c[5],
                                                                                        ', synced' if c[6] else '', ', counter went back %d time(s)' % c[7] if c[7] else ''))
            for s in db.execute('SELECT id, label, created, last_seen, expires FROM account_sessions WHERE account_id = ? AND expires > ? ORDER BY last_seen DESC', (r[0], int(time.time()))):
                print('  session %d: %s, since %s, last seen %s, until %s' % (s[0], s[1] or '-', when(s[2]), when(s[3]), when(s[4])))
            for m in db.execute('SELECT r.id, r.num, l.seat, r.map, r.state FROM account_seats l JOIN rooms r ON r.id = l.room_id WHERE l.account_id = ? ORDER BY r.num DESC LIMIT 50', (r[0],)):
                print('  room %s #%d: seat %d, %s, %s' % m)
        elif a.cmd == 'admin':
            r = find(db, a.id)
            write_lock(db, a.url)
            db.execute('UPDATE accounts SET admin = ? WHERE id = ?', (int(a.state == 'on'), r[0]))
            db.execute('COMMIT')
            print('%s (%s): admin %s' % (r[2], r[1], a.state))
        elif a.cmd == 'delete':
            r = find(db, a.id)
            write_lock(db, a.url)
            n = accounts.delete_account(db, r[0])
            db.execute('COMMIT')
            print('%s (%s) deleted; %d seat(s) stay as "%s"' % (r[2], r[1], n, accounts.GONE_NAME))
    finally:
        db.close()
        fix_owner(a.db)


if __name__ == '__main__':
    main()
