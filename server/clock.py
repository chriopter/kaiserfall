"""The clock of a live game: how long the player to move may think (the table's choice, config.clock: 30, 60 or 120 seconds;
without it there is none). Nothing but arithmetic: no request, no database. server.py asks under its lock.

    his turn begins ─▶ his page shows it (ready) ─▶ the seconds run ─▶ 0 ─▶ GRACE: an order on its way still counts
                       (at the latest after LEAD)                             ─▶ anybody else who is there ends the turn for him, by
                                                                                 the rules (the core's Session::overdue)
    twice in a row without an order of his own: `idle`, the computer plays for him as for somebody who has left, until he
    does anything again (heard)

It runs only while two people are in the game, another one than the player to move is there, and nobody has asked for a
break: what is left is kept meanwhile. Kept in memory: after a restart of the server the turn under way begins anew."""
import json
import os

CHOICES = (30, 60, 120) + ((3,) if os.environ.get('BOLLWERK_CLOCK_TEST') else ())      # the tests do not wait for half a minute
LEAD = 25.0          # so long the page may still show what the others did before his seconds run
GRACE = 2.0          # an order sent in the last moment is on its way
ALONE = 12.0         # none of the others has done it: his own page may, after so long
EARLY = 0.5          # the others' clocks go a little wrong
FRESH = 5.0          # who was almost out of time when the game stopped gets a breath
IDLE_AFTER = 2
KEPT = 3000


class Clocks:
    def __init__(self):
        self.rooms = {}

    def look(self, r, seats, now):
        """room r as it stands: its clock brought up to date, or None: it has none"""
        conf = json.loads(r.get('config') or '{}')
        of = conf.get('clock')
        if of not in CHOICES or r['kind'] != 'live' or r['state'] not in ('running', 'paused') or conf.get('lobby'):
            self.rooms.pop(r['id'], None)
            return None
        c = self.rooms.get(r['id'])
        if c is None:
            if len(self.rooms) >= KEPT:
                self.rooms.clear()
            c = self.rooms[r['id']] = {'key': None, 'seat': None, 'turn': 0, 'of': of, 'ends': None, 'left': None, 'ready': False, 'taken': False, 'missed': {}, 'v': 0, 'led': bool(conf.get('led'))}
        key = (r['turns'], r['turn_seat'])
        if c['key'] != key:
            if c['taken']:                                     # his last turn was ended for him
                c['missed'][c['seat']] = c['missed'].get(c['seat'], 0) + 1
            c.update(key=key, seat=r['turn_seat'], turn=r['turns'], ends=None, left=of + LEAD, ready=False, taken=False, v=c['v'] + 1)
        held = json.loads(r['owners']) if r.get('owners') else None
        gave = conf.get('gave') or []
        people = [s for s in seats if s['kind'] == 'human' and s['seat'] not in gave and (held is None or s['seat'] in held)]
        runs = (r['state'] == 'running' and not (conf.get('rest') or {}).get('on') and len(people) >= 2 and any(s['seat'] == c['seat'] for s in people)
                and any(s['present'] and s['seat'] != c['seat'] for s in seats if s['kind'] == 'human') and not self.idle(c, c['seat']))
        if runs and c['ends'] is None:
            c.update(ends=now + c['left'], left=None, v=c['v'] + 1)
        elif not runs and c['ends'] is not None:
            c.update(left=max(FRESH, c['ends'] - now), ends=None, v=c['v'] + 1)
        return c

    @staticmethod
    def idle(c, seat):
        return c['missed'].get(seat, 0) >= IDLE_AFTER

    def tell(self, r, seats, now):
        """what the pages get: {seat, turn, of, left: milliseconds (below 0: so long over), runs, idle: [seats]}, None: no clock"""
        c = self.look(r, seats, now)
        if not c:
            return None
        left = c['ends'] - now if c['ends'] is not None else c['left']
        return {'seat': c['seat'], 'turn': c['turn'], 'of': c['of'], 'left': int(left * 1000), 'runs': c['ends'] is not None,
                'idle': sorted(s for s in c['missed'] if self.idle(c, s))}

    def late(self, r, seats, seat, now):
        """an order of this seat's own for the turn under way comes after its time (if the others still have not ended
        the turn after ALONE, its own page does)"""
        c = self.look(r, seats, now)
        return bool(c) and c['seat'] == seat and c['ends'] is not None and c['ends'] + GRACE < now < c['ends'] + GRACE + ALONE

    def open(self, r, seats, seat, now):
        """may somebody else play for this seat: its time is up, or it does nothing any more"""
        c = self.look(r, seats, now)
        return bool(c) and c['seat'] == seat and (self.idle(c, seat) or c['ends'] is not None and now > c['ends'] + GRACE - EARLY)

    def played(self, rid, seat, own, now):
        """an order for this seat was written: his own, or somebody's for him, his time being up"""
        c = self.rooms.get(rid)
        if not c:
            return
        if c['seat'] == seat and c['ends'] is not None and now > c['ends'] + GRACE - (0 if own else EARLY):
            c['taken'] = True
        elif own and c['missed'].pop(seat, None):
            c['v'] += 1

    def back(self, rid, seat):
        """he had left and is there again"""
        c = self.rooms.get(rid)
        if c and c['missed'].pop(seat, None):
            c['v'] += 1

    def heard(self, r, seats, seat, now, ready=None, awake=False):
        """his page says: it shows his turn number `ready`, he can play; or: he does something again (awake) -> has that changed anything?"""
        c = self.look(r, seats, now)
        if not c:
            return False
        was = c['v']
        if awake and self.idle(c, seat):
            del c['missed'][seat]
            if c['seat'] == seat:                              # the computer was about to play for him: his turn again, from here
                c.update(left=float(c['of']), ends=None, ready=True, taken=False)
            c['v'] += 1
            self.look(r, seats, now)
        elif awake and c['missed'].get(seat) and c['seat'] != seat:
            del c['missed'][seat]
        if ready is not None and c['seat'] == seat and c['turn'] == ready and not c['ready']:
            c['ready'] = True
            if c['ends'] is not None:
                c['ends'] = min(c['ends'], now + c['of'])
            else:
                c['left'] = min(c['left'], float(c['of']))
            c['v'] += 1
        return c['v'] != was

    def mark(self, rid):
        """changes whenever the pages should hear of it"""
        c = self.rooms.get(rid)
        return c['v'] if c else 0
