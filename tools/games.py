#!/usr/bin/env python3
"""games.py -- the games people played in the rooms the server leads, out of its record (server/schema/007-deeds.sql): played again by
the same core and compared, or written out to learn from. On the host, on the live database or a copy: it only reads.

  python3 tools/games.py <bollwerk.db> check              every game again from its seed: does it end in the state the server has?
  python3 tools/games.py <bollwerk.db> export [room …]     one JSON line per game that is over (--all: the others too)

A line: {room, kind, map, rules, seed, game, nets, t, state, winner, turns, deeds: [{n, t, seat, who, kind, a, chance, core?}], swaps?: [{n, t, seats, nets}]}.
swaps: the game was taken up again after a break and its computer players had newer nets since: after deed n these seats (schema/009).
who: human · deputy:<net> (the person was away) · net:<net> · builtin · server · clock (his time was up: the rules ended his turn). A running game's line holds its secrets: --all is for
backups, not for anybody's eyes. The state before a deed: play the ones before it (server/referee.py lead with seed and chances).
"""
import json
import os
import sqlite3
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'server'))
import referee                                                      # noqa: E402


def again(ref, game, deeds, seed, rules, swaps=()):
    """the state a recorded game leads to, or (the deed that did not fit, why)"""
    state = None
    first = next(i for i, k in enumerate(game['seats']) if k != -2)
    turns, at = {s['n']: json.loads(s['seats']) for s in swaps}, 0
    while at < len(deeds):
        end = min([at + 40, len(deeds)] + [n for n in turns if n > at])            # up to the next swap
        part, at = deeds[at:end], end
        done = ref.lead(game, state, [(d['kind'], first if d['seat'] is None else d['seat'], json.loads(d['a'])) for d in part], int(seed), [int(d['chance']) for d in part], rules)
        if done is None:
            raise SystemExit('the referee is not there (core/wasm/referee.sh)')
        if done.bad:
            return None, (part[len(done.steps)]['n'], done.bad[1])
        state = done.state
        if at in turns:
            game, state = referee.reseated(game, state, turns[at])
    return state, None


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) < 2 or args[1] not in ('check', 'export'):
        raise SystemExit(__doc__)
    db = sqlite3.connect('file:%s?mode=ro' % args[0], uri=True)
    db.row_factory = sqlite3.Row
    ref = referee.Referee(os.environ.get('BOLLWERK_REFEREE', os.path.join(ROOT, 'core/target/release/bollwerk-referee')), os.path.join(ROOT, 'web', 'static'), lambda t: print(t, file=sys.stderr))
    has_swaps = db.execute("SELECT 1 FROM sqlite_master WHERE name = 'swaps'").fetchone()      # a copy from before schema/009 has none
    bad = n = 0
    for g in db.execute('SELECT g.*, r.kind, r.state, r.winner, r.turns, f.state AS core_state, f.n AS steps FROM games g JOIN rooms r ON r.id = g.room_id JOIN referee f ON f.room_id = g.room_id ORDER BY g.t').fetchall():
        if args[2:] and g['room_id'] not in args[2:]:
            continue
        deeds = db.execute('SELECT n, t, seat, who, kind, a, chance, core FROM deeds WHERE room_id = ? ORDER BY n', (g['room_id'],)).fetchall()
        swaps = db.execute('SELECT n, t, seats, nets FROM swaps WHERE room_id = ? ORDER BY n', (g['room_id'],)).fetchall() if has_swaps else []
        if args[1] == 'export':
            if g['state'] == 'finished' or '--all' in sys.argv:
                print(json.dumps({'room': g['room_id'], 'kind': g['kind'], 'map': json.loads(g['game'])['map'], 'rules': g['rules'], 'seed': g['seed'], 'game': json.loads(g['game']), 'rules_text': g['map'], 'nets': json.loads(g['nets']), 't': g['t'], 'state': g['state'],
                                  'winner': g['winner'], 'turns': g['turns'], 'deeds': [{**{k: d[k] for k in ('n', 't', 'seat', 'who', 'kind', 'chance')}, 'a': json.loads(d['a']), **({'core': d['core']} if d['core'] else {})} for d in deeds],
                                  **({'swaps': [{'n': s['n'], 't': s['t'], 'seats': json.loads(s['seats']), 'nets': json.loads(s['nets'])} for s in swaps]} if swaps else {})}, separators=(',', ':')))
            continue
        state, why = again(ref, json.loads(g['game']), deeds, g['seed'], g['map'], swaps)
        fine = state == g['core_state'] and [d['n'] for d in deeds] == list(range(1, g['steps'] + 1))
        n, bad = n + 1, bad + (not fine)
        if not fine or '--quiet' not in sys.argv:
            print('%-28s %-9s %4d deeds  %s' % (g['room_id'], g['state'], len(deeds), 'the same game' + (', new nets after deed ' + ', '.join(str(s['n']) for s in swaps) if swaps else '') if fine else 'NOT the same: %s' % (why,)))
    ref.stop()
    if args[1] == 'check':
        print('games: %d played again, %d not the same' % (n, bad))
        sys.exit(1 if bad else 0)


main()
