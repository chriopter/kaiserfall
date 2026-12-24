"""referee.py -- the rules on the server: is a room's command allowed, and what does it do?

   server.py ── judge(case, commands) ──▶ Referee ── a frame over stdin ──▶ bollwerk-referee (core/src/bin/referee.rs: the same
             ◀── Verdict ───────────────         ◀── a frame from stdout ──  Rust core the browsers run as core.wasm)

   The child keeps nothing: every question carries the game's saved state (about a kilobyte, kept in the table `referee`
   beside the room's log). So there is no session to lose, to evict or to build anew: a child that dies is started again
   and asked the same question. It fails twice, or is not there: judge() says None for RETRY_SECONDS, and the server lets
   the rooms go on unjudged and judges their commands later (server.py catch_up).

   Two children: a command takes a fraction of a millisecond, but the turn of a computer player that thinks ahead (a council of
   nets: Zero) about a second. Those go to a child of their own, at a lower priority, so nobody else waits for them. For the
   same reason the caller must not hold the server's lock.

   Also here: the description a game is built from, read from a room as the browsers read it (web/static/game-core.js
   makeConfig, joinGame, seatKinds; the maps' files, the nets' slots).
"""
import base64
import collections
import hashlib
import json
import os
import re
import secrets
import select
import subprocess
import threading
import time

ANSWER_SECONDS = (20, 60)              # longer for one question: the child hangs; the one who thinks ahead has more time
RETRY_SECONDS = 15                     # a child that cannot be started is tried again after this long
CHUNK = 40                             # commands per question: other rooms get their answers in between
HASH_RE = re.compile(r'^[0-9a-f]{16}$')
# how many numbers a command has (web/static/engine.js exec)
KINDS = {'trade': 3, 'place': 2, 'fight': 5, 'adjust': 1, 'seat': 1, 'move': 1, 'fortify': 3, 'phase': 0, 'turn': 0, 'bot': 1}
PHASES = ('reinforce', 'attack', 'fortify')

# ran: commands done · bad: None or (code, reason) of the one refused · events: [(which command, the event)], -1 the start, as
# the browsers tell them · now: the board after it all, as a recording's snap · game, state, hash: for the table
# what one wish became in a led room: the events as the core tells them and the recording's, the state for everybody's eyes, each
# seat's hand, what a fight came to ([rolls, loss, loss, why it ended] or None); a and chance: what plays it again
Step = collections.namedtuple('Step', 'kind events view hands fight a chance')
Led = collections.namedtuple('Led', 'steps bad game state seed')
Verdict = collections.namedtuple('Verdict', 'ran bad events now game state hash')


class Refused(Exception):
    def __init__(self, code, reason):
        super().__init__(reason)
        self.code, self.reason = code, reason


# === the game's description ===
# as web/static/maps/edition.js has them: EDITION, MOVED (edition, map, the old line of the map text, the new line: a border, a group, a territory's group, a start); game-core.js: GROWS_SINCE; site/bots.js: GROWTH, BONUS, RELIEF
EDITION = 7
MOVED = [
    (2, 'mittelmeer', 'A 3 25', 'A 4 25'),
    (3, 'mesopotamien', 'A 1 9', ''),
    (3, 'mesopotamien', 'A 7 9', ''),
    (3, 'mesopotamien', '', 'A 3 9'),
    (3, 'mesopotamien', 'C 2 4 Babylonien', 'C 2 8 Babylonien'),
    (3, 'mesopotamien', 'H 9 0 5', 'H 9 0 7'),
    (3, 'mesopotamien', 'H 11 0 3', 'H 11 0 4'),
    (3, 'mesopotamien', 'H 13 0 2', 'H 13 0 3'),
    (3, 'mesopotamien', 'H 18 2 5', 'H 18 2 8'),
    (3, 'mesopotamien', 'H 19 2 3', 'H 19 2 4'),
    (3, 'mesopotamien', 'H 28 4 3', 'H 28 4 5'),
    (4, 'europa1939', 'C 3 6 Mitteleuropa', 'C 3 3 Westliches Mitteleuropa'),
    (4, 'europa1939', '', 'C 9 3 Östliches Mitteleuropa'),
    (4, 'europa1939', 'T 15 3 Brandenburg und Pommern', 'T 15 9 Brandenburg und Pommern'),
    (4, 'europa1939', 'T 17 3 Schlesien', 'T 17 9 Schlesien'),
    (4, 'europa1939', 'T 18 3 Ostpreußen', 'T 18 9 Ostpreußen'),
    (4, 'europa1939', 'T 20 3 Böhmen, Mähren und Slowakei', 'T 20 9 Böhmen, Mähren und Slowakei'),
    (4, 'europa1939', 'H 14 1 5', 'H 14 1 4'),
    (4, 'europa1939', 'H 15 1 5', 'H 15 1 3'),
    (4, 'europa1939', 'H 17 1 4', 'H 17 1 3'),
    (4, 'europa1939', 'H 23 3 4', 'H 23 3 5'),
    (4, 'europa1939', 'H 24 3 2', 'H 24 3 3'),
    (4, 'europa1939', 'A 1 13', ''),
    (4, 'dreissig', 'C 6 5 Böhmen und Erblande', 'C 6 3 Österreichische Erblande'),
    (4, 'dreissig', '', 'C 9 2 Böhmische Krone'),
    (4, 'dreissig', 'T 34 6 Königreich Böhmen', 'T 34 9 Königreich Böhmen'),
    (4, 'dreissig', 'T 35 6 Markgrafschaft Mähren', 'T 35 9 Markgrafschaft Mähren'),
    (4, 'dreissig', 'T 36 6 Herzogtum Schlesien', 'T 36 9 Herzogtum Schlesien'),
    (4, 'dreissig', 'H 34 0 4', 'H 34 0 3'),
    (4, 'dreissig', 'H 37 0 4', 'H 37 0 3'),
    (4, 'mongolen', 'C 6 4 Kiptschakische Steppe und Wolga', 'C 6 2 Kiptschakische Steppe und Wolga'),
    (4, 'mongolen', '', 'C 8 2 Kumanien und Alanien'),
    (4, 'mongolen', 'T 42 6 Donsteppe und Alanien', 'T 42 8 Donsteppe und Alanien'),
    (4, 'mongolen', 'T 43 6 Pontische Steppe und Krim', 'T 43 8 Pontische Steppe und Krim'),
    (4, 'sezession', 'C 5 4 Tennessee, Arkansas und Indianerterritorium', 'C 5 2 Tennessee'),
    (4, 'sezession', '', 'C 8 2 Arkansas und Indianerterritorium'),
    (4, 'sezession', 'T 32 5 Arkansas', 'T 32 8 Arkansas'),
    (4, 'sezession', 'T 33 5 Land der Cherokee und Muscogee', 'T 33 8 Land der Cherokee und Muscogee'),
    (4, 'sezession', 'T 34 5 Land der Choctaw und Chickasaw', 'T 34 8 Land der Choctaw und Chickasaw'),
    (4, 'vietnam', 'C 4 4 Saigon und Südostvietnam', 'C 4 2 Saigon und Biên Hòa'),
    (4, 'vietnam', '', 'C 8 2 Kriegszonen C und D'),
    (4, 'vietnam', 'T 19 4 Tây Ninh und Kriegszone C', 'T 19 8 Tây Ninh und Kriegszone C'),
    (4, 'vietnam', 'T 20 4 Kriegszone D und Phước Long', 'T 20 8 Kriegszone D und Phước Long'),
    (5, 'hammurabi', 'H 0 0 11', 'H 0 0 9'),
    (5, 'hammurabi', 'H 1 0 15', 'H 1 0 12'),
    (5, 'hammurabi', 'H 2 3 5', 'H 2 3 10'),
    (5, 'hammurabi', 'H 3 3 3', 'H 3 3 6'),
    (5, 'hammurabi', 'H 4 1 13', 'H 4 1 11'),
    (5, 'hammurabi', 'H 5 2 14', 'H 5 2 10'),
    (5, 'hammurabi', 'H 6 4 8', 'H 6 4 15'),
    (5, 'hammurabi', 'H 7 5 9', 'H 7 5 21'),
    (5, 'hammurabi', 'H 8 3 5', 'H 8 3 10'),
    (5, 'hammurabi', 'H 10 3 3', 'H 10 3 6'),
    (5, 'hammurabi', 'H 12 2 5', 'H 12 2 4'),
    (5, 'hammurabi', 'H 15 0 9', 'H 15 0 7'),
    (5, 'hammurabi', 'H 16 0 6', 'H 16 0 5'),
    (5, 'hammurabi', 'H 17 3 3', 'H 17 3 6'),
    (5, 'hammurabi', 'H 18 0 6', 'H 18 0 5'),
    (5, 'hammurabi', 'H 19 0 6', 'H 19 0 5'),
    (5, 'hammurabi', 'H 20 0 6', 'H 20 0 5'),
    (5, 'hammurabi', 'H 21 5 3', 'H 21 5 7'),
    (5, 'hammurabi', 'H 22 5 4', 'H 22 5 10'),
    (5, 'hammurabi', 'H 23 5 3', 'H 23 5 7'),
    (5, 'hammurabi', 'H 24 5 4', 'H 24 5 10'),
    (5, 'hammurabi', 'H 25 5 3', 'H 25 5 7'),
    (5, 'hammurabi', 'H 28 3 2', 'H 28 3 4'),
    (5, 'hammurabi', 'H 29 3 2', 'H 29 3 4'),
    (5, 'hammurabi', 'H 30 3 2', 'H 30 3 4'),
    (5, 'hammurabi', 'H 31 3 2', 'H 31 3 4'),
    (5, 'hammurabi', 'H 32 3 2', 'H 32 3 4'),
    (5, 'hammurabi', 'H 33 3 2', 'H 33 3 4'),
    (5, 'hammurabi', 'H 34 3 1', 'H 34 3 2'),
    (5, 'hammurabi', 'H 37 3 3', 'H 37 3 6'),
    (5, 'hammurabi', 'H 38 3 2', 'H 38 3 4'),
    (5, 'hammurabi', 'H 48 3 3', 'H 48 3 6'),
    (5, 'hammurabi', 'H 49 1 3', 'H 49 1 2'),
    (5, 'hammurabi', 'H 50 1 5', 'H 50 1 4'),
    (5, 'hammurabi', 'H 51 1 5', 'H 51 1 4'),
    (5, 'hammurabi', 'H 52 3 2', 'H 52 3 4'),
    (5, 'hammurabi', 'H 56 1 5', 'H 56 1 4'),
    (5, 'hammurabi', 'H 57 1 5', 'H 57 1 4'),
    (5, 'hammurabi', 'H 58 1 3', 'H 58 1 2'),
    (5, 'hammurabi', 'H 59 1 3', 'H 59 1 2'),
    (5, 'hammurabi', 'H 60 1 3', 'H 60 1 2'),
    (5, 'hammurabi', 'H 61 1 5', 'H 61 1 4'),
    (5, 'hammurabi', 'H 62 2 7', 'H 62 2 5'),
    (5, 'hammurabi', 'H 64 2 5', 'H 64 2 4'),
    (5, 'hammurabi', 'H 65 2 5', 'H 65 2 4'),
    (5, 'hammurabi', 'H 66 2 5', 'H 66 2 4'),
    (5, 'hammurabi', 'H 76 4 4', 'H 76 4 8'),
    (5, 'hammurabi', 'H 77 4 2', 'H 77 4 4'),
    (5, 'hammurabi', 'H 78 4 2', 'H 78 4 4'),
    (5, 'hammurabi', 'H 79 4 3', 'H 79 4 6'),
    (5, 'kreuzzug', 'H 0 5 2', 'H 0 5 4'),
    (5, 'kreuzzug', 'H 2 1 2', 'H 2 1 3'),
    (5, 'kreuzzug', 'H 5 1 5', 'H 5 1 9'),
    (5, 'kreuzzug', 'H 6 1 2', 'H 6 1 3'),
    (5, 'kreuzzug', 'H 9 1 3', 'H 9 1 5'),
    (5, 'kreuzzug', 'H 10 3 8', 'H 10 3 9'),
    (5, 'kreuzzug', 'H 11 3 5', 'H 11 3 6'),
    (5, 'kreuzzug', 'H 12 3 12', 'H 12 3 14'),
    (5, 'kreuzzug', 'H 13 3 6', 'H 13 3 7'),
    (5, 'kreuzzug', 'H 14 1 2', 'H 14 1 3'),
    (5, 'kreuzzug', 'H 15 1 13', 'H 15 1 22'),
    (5, 'kreuzzug', 'H 18 1 2', 'H 18 1 3'),
    (5, 'kreuzzug', 'H 20 1 3', 'H 20 1 5'),
    (5, 'kreuzzug', 'H 21 1 2', 'H 21 1 3'),
    (5, 'kreuzzug', 'H 22 1 2', 'H 22 1 3'),
    (5, 'kreuzzug', 'H 23 1 3', 'H 23 1 5'),
    (5, 'kreuzzug', 'H 25 1 2', 'H 25 1 3'),
    (5, 'kreuzzug', 'H 26 1 2', 'H 26 1 3'),
    (5, 'kreuzzug', 'H 27 1 3', 'H 27 1 5'),
    (5, 'kreuzzug', 'H 28 1 2', 'H 28 1 3'),
    (5, 'kreuzzug', 'H 29 2 2', 'H 29 2 3'),
    (5, 'kreuzzug', 'H 30 2 2', 'H 30 2 3'),
    (5, 'kreuzzug', 'H 31 2 4', 'H 31 2 6'),
    (5, 'kreuzzug', 'H 33 2 5', 'H 33 2 7'),
    (5, 'kreuzzug', 'H 34 2 6', 'H 34 2 9'),
    (5, 'kreuzzug', 'H 35 2 5', 'H 35 2 7'),
    (5, 'kreuzzug', 'H 36 2 11', 'H 36 2 16'),
    (5, 'kreuzzug', 'H 37 2 4', 'H 37 2 6'),
    (5, 'kreuzzug', 'H 38 2 4', 'H 38 2 6'),
    (5, 'kreuzzug', 'H 39 2 5', 'H 39 2 7'),
    (5, 'kreuzzug', 'H 40 2 4', 'H 40 2 6'),
    (5, 'kreuzzug', 'H 41 2 2', 'H 41 2 3'),
    (5, 'kreuzzug', 'H 46 0 2', 'H 46 0 4'),
    (5, 'kreuzzug', 'H 50 0 3', 'H 50 0 6'),
    (5, 'kreuzzug', 'H 51 4 21', 'H 51 4 22'),
    (5, 'kreuzzug', 'H 52 0 1', 'H 52 0 2'),
    (5, 'kreuzzug', 'H 53 0 2', 'H 53 0 4'),
    (5, 'kreuzzug', 'H 54 4 13', 'H 54 4 14'),
    (5, 'kreuzzug', 'H 55 4 14', 'H 55 4 15'),
    (5, 'kreuzzug', 'H 56 0 1', 'H 56 0 2'),
    (5, 'kreuzzug', 'H 57 5 10', 'H 57 5 18'),
    (5, 'kreuzzug', 'H 58 5 12', 'H 58 5 21'),
    (5, 'kreuzzug', 'H 59 0 4', 'H 59 0 8'),
    (5, 'kreuzzug', 'H 60 0 1', 'H 60 0 2'),
    (5, 'kreuzzug', 'H 61 0 4', 'H 61 0 8'),
    (5, 'kreuzzug', 'H 62 0 3', 'H 62 0 6'),
    (5, 'kreuzzug', 'H 63 0 2', 'H 63 0 4'),
    (5, 'kreuzzug', 'H 64 0 1', 'H 64 0 2'),
    (5, 'kreuzzug', 'H 65 0 1', 'H 65 0 2'),
    (5, 'kreuzzug', 'H 66 0 1', 'H 66 0 2'),
    (5, 'kreuzzug', 'H 67 0 1', 'H 67 0 2'),
    (5, 'kreuzzug', 'H 68 0 4', 'H 68 0 8'),
    (6, 'maurya', 'C 6 2 Tosali', 'C 6 5 Tosali'),
    (6, 'maurya', 'C 7 2 Dhanyakataka', 'C 7 4 Dhanyakataka'),
    (6, 'maurya', 'C 11 2 Baktra', 'C 11 1 Baktra'),
    (6, 'maurya', 'C 12 2 Alexandria in Arachosien', 'C 12 1 Alexandria in Arachosien'),
    (6, 'maurya', 'C 18 2 Kalinga und Waldländer', 'C 18 5 Kalinga und Waldländer'),
    (6, 'maurya', 'C 20 2 Andhra', 'C 20 4 Andhra'),
    (6, 'maurya', 'C 22 3 Ariana', 'C 22 2 Ariana'),
    (6, 'maurya', 'C 23 2 Baktrien und Sogdien', 'C 23 1 Baktrien und Sogdien'),
    (6, 'kreuzzug', 'H 10 3 9', 'H 10 3 8'),
    (6, 'kreuzzug', 'H 11 3 6', 'H 11 3 5'),
    (6, 'kreuzzug', 'H 12 3 14', 'H 12 3 13'),
    (6, 'kreuzzug', 'H 13 3 7', 'H 13 3 6'),
    (6, 'kreuzzug', 'H 51 4 22', 'H 51 4 20'),
    (6, 'kreuzzug', 'H 54 4 14', 'H 54 4 13'),
    (6, 'kreuzzug', 'H 55 4 15', 'H 55 4 14'),
    (6, 'kreuzzug', 'H 57 5 18', 'H 57 5 16'),
    (6, 'kreuzzug', 'H 58 5 21', 'H 58 5 19'),
    (7, 'sternenzitadelle', '', 'A 14 23'),
]
GROWS_SINCE = 1797328000
GROWTH = 5
BONUS = {'growth': 3, 'cards': 1, 'relief': 1}                        # rooms that do not say what they chose: from before `rounds` and `spoils`
GROWTHS, CARDS = range(104), (0, 1, 2, 3, 4, 5, 103, 110, 120)          # what a table may choose (site/bonus.js)


class Site:
    """the site's files the game is made of; read again when they change"""
    def __init__(self, static):
        self.static, self.kept = static, {}
        self.worlds = None                 # id -> a world drawn by chance, or None (worlds.py Shelf.map); set by who has them

    def read(self, rel, parse):
        path = os.path.join(self.static, rel)
        at = os.stat(path).st_mtime_ns
        if self.kept.get(rel, (None,))[0] != at:
            with open(path, encoding='utf-8') as f:
                self.kept[rel] = (at, parse(f.read()))
        return self.kept[rel][1]

    def file(self, path):
        """a file's SHA-256"""
        at = os.stat(path).st_mtime_ns
        if self.kept.get(path, (None,))[0] != at:
            with open(path, 'rb') as f:
                self.kept[path] = (at, hashlib.sha256(f.read()).hexdigest())
        return self.kept[path][1]

    def slots(self):
        return self.read('site/bots.js', lambda t: re.findall(r"'([^']+)'", re.search(r'export const SLOTS = \[([^\]]*)\]', t).group(1)))

    def nets(self):
        return [os.path.join(self.static, 'nets', name + '.net') for name in self.slots()]

    def current(self, slot):
        """the slot of the net the same computer player has today (rook-6 -> rook-8: content/bots/<id>/bot.js); a net of nobody, or a player
        whose new net is not all there yet: the slot itself"""
        slots = self.slots()
        try:
            net = self.read('bots/%s/bot.js' % re.sub(r'-\d+$', '', slots[slot - 1]), lambda t: re.search(r"\bnet: '([\w-]+)'", t).group(1))
        except (OSError, AttributeError):
            return slot
        return slots.index(net) + 1 if net in slots and os.path.isfile(os.path.join(self.static, 'nets', net + '.net')) else slot

    def map(self, map_id):
        if map_id.startswith('zufall-'):
            return self.worlds and self.worlds(map_id)
        if not re.match(r'^[a-z0-9-]{1,32}$', map_id) or not os.path.isfile(os.path.join(self.static, 'maps', map_id + '.js')):
            return None
        return self.read('maps/%s.js' % map_id, lambda t: json.loads(re.search(r'export const MAP = (\{.*\});', t, re.S).group(1)))

    def rules(self, map_id, edition):
        """the core's map text (game-core.js rulesText)"""
        d = self.map(map_id)
        text = d.get('rules')
        if not isinstance(text, str):
            one = lambda v: ' '.join(str(v).split())                                  # noqa: E731
            text = '\n'.join(['C %d %d %s' % (i, d['bonus'][i], one(c['name'] if isinstance(c, dict) else c)) for i, c in enumerate(d['continents'])]
                             + ['T %d %d %s' % (i, t['cont'], one(t['name'])) for i, t in enumerate(d['terr'])] + ['A %d %d' % tuple(p) for p in d['adj']]
                             + ['O %d %d' % tuple(p) for p in d.get('oneway') or []] + ['V %d %d' % tuple(p) for p in d.get('toll') or []]
                             + ['S %d %s' % (i, one(x['name'])) for i, x in enumerate(d.get('sides') or [])] + ['H %d %d %d' % tuple(h) for h in d.get('start') or []]) + '\n'
        for since, where, old, new in MOVED:
            if where == map_id and edition >= since:
                if old:
                    text = text.replace('\n%s\n' % old, '\n%s\n' % new if new else '\n', 1)
                else:                                                                 # a new line goes behind the last one of its kind
                    at = text.index('\n', text.rindex('\n%s ' % new[0]) + 1) + 1
                    text = text[:at] + new + '\n' + text[at:]
        return text


def whole(v):
    """a number as JavaScript hands it to the core (undefined: 0; a fraction is cut off)"""
    if v is None:
        return 0
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not -2 ** 31 <= v < 2 ** 31:
        raise ValueError('bad number')
    return int(v)


def describe(site, conf, room):
    """a game's description from a config as game-core.js makeConfig writes it: what decides how it is built, no more"""
    slots, late = site.slots(), conf.get('start') == 'late'
    slot = lambda net: slots.index(net) + 1 if net in slots else 0                     # noqa: E731
    seats, picked = [], None
    for i, s in enumerate(conf['seats']):
        if s['kind'] == 'human':
            seats.append(slot(s.get('was')) if late else -1)
            picked = i if late else None
        else:
            seats.append(-2 if s['kind'] == 'neutral' else slot(s.get('net')) if s['kind'] == 'net' else 0)
    if not 2 <= len(seats) <= 8:
        raise ValueError('bad seats')
    teams = conf.get('teams') or []
    growth, cards = whole(conf.get('growth')), whole(conf.get('cards'))
    levy = whole(conf.get('levy'))
    if growth not in GROWTHS or levy not in GROWTHS or cards not in CARDS:
        raise ValueError('bad bonus')
    return {'map': room['map'], 'edition': whole(conf.get('edition')) or 1, 'seed': int(float(conf['seed'])) % 2 ** 64, 'scenario': conf.get('mode') == 'scenario',
            'bonus': growth | cards << 8 | (1 << 16 if conf.get('relief') else 0) | (1 << 17 if conf.get('rounds') else 0) | (1 << 18 if conf.get('spoils') else 0) | (1 << 19 if conf.get('even') else 0) | (1 << 20 if conf.get('bond') else 0) | (1 << 28 if conf.get('lot') else 0) | levy << 21, 'seats': seats, 'late': picked,
            'teams': [whole(teams[i]) if i < len(teams) and teams[i] is not None else i for i in range(len(seats))]}


def descriptions(site, room, seats):
    """what a room's game may have been begun with, the likeliest first. One, when the room says what its table chose; an
    older one does not, and the first command's hash has to tell (game-core.js joinGame)"""
    conf, info, slots = json.loads(room['config'] or '{}'), site.map(room['map']), site.slots()
    if not info:
        return []
    kinds = [{'kind': x['kind'] if x['kind'] in ('human', 'builtin', 'net', 'neutral') else 'builtin', 'net': x['version'] if x['version'] in slots else slots[0]} for x in seats]
    chosen = isinstance(conf.get('growth'), int) and not isinstance(conf.get('growth'), bool)
    grows = {'growth': GROWTH if (room['started'] or room['created']) >= GROWS_SINCE else 0}
    facts = {'seed': room['seed'], 'mode': room['mode'] if info.get('sides') else 'random', 'seats': kinds, 'edition': conf.get('edition'),
             **({k: conf.get(k) for k in ('growth', 'levy', 'cards', 'relief', 'rounds', 'spoils', 'even', 'bond', 'lot', 'teams')} if chosen else grows)}
    told = conf if conf.get('seed') is not None and conf.get('seats') else None
    tries = [told or facts] if chosen else [told, facts, {**facts, 'growth': GROWTH}, {**facts, 'growth': 0}, {**facts, **BONUS}]
    out = []
    for c in tries:
        try:
            d = describe(site, c, room) if c else None
        except (KeyError, TypeError, ValueError, AttributeError, OverflowError):
            continue
        if d and d not in out:
            out.append(d)
    return out


def saved(site, room, snap):
    """an older room whose log no longer leads to its state (a computer player's net was replaced meanwhile) goes on from its
    newest snapshot (seq, hash, blob), as the browsers do -> (the description, the state, the commands before it), or None"""
    try:
        blob, conf = json.loads(snap[2]), json.loads(room['config'] or '{}')
        return describe(site, dict(blob['config'], edition=conf.get('edition')), room), base64.b64decode(blob['core']), whole(blob['n'])
    except (KeyError, TypeError, ValueError, AttributeError, OverflowError):
        return None


# === commands ===
def command(data, seat, n):
    """a room's command as one line of a question; Refused when it is not even one. seat: whose entry it is, n: its number"""
    if not isinstance(data, dict) or not isinstance(data.get('k'), str) or data['k'] not in KINDS or not isinstance(data.get('a'), list) or len(data['a']) > 5:
        raise Refused(4, 'not a command')
    if data.get('s') != seat or isinstance(data.get('s'), bool):
        raise Refused(18, 'the command is another seat\'s')
    if data.get('n') != n or isinstance(data.get('n'), bool):
        raise Refused(4, 'command %d is next' % n)
    if not isinstance(data.get('h'), str) or not HASH_RE.match(data['h']):
        raise Refused(0, 'a command carries the hash of the state after it')
    try:
        a = [whole(v) for v in data['a']] + [0] * 5
    except ValueError:
        raise Refused(16, 'bad number')
    return ' '.join(['cmd', data['k'], str(seat), data['h']] + [str(v) for v in a[:KINDS[data['k']]]])


def event(v):
    """16 numbers (core/wasm bw_events) -> the event as web/static/engine.js events() tells it"""
    k, p, a, b, c, d, e, f, g, h, j, l, m, n, won, moved = v
    if k == 1:
        return {'t': 'turn', 'p': p, 'turnNo': a}
    if k == 2:
        return {'t': 'phase', 'p': p, 'phase': PHASES[a]}
    if k == 3:
        return {'t': 'trade', 'p': p, 'cards': [a, b, c], 'value': d, 'bonus': [x for x, own in ((a, e), (b, f), (c, g)) if own]}
    if k == 4:
        return {'t': 'place', 'p': p, 'terr': a, 'n': b}
    if k == 5:
        return {'t': 'attack', 'p': p, 'from': a, 'to': b, 'foe': c, 'a': [e, f, g][:d], 'd': [j, l][:h], 'lossA': m, 'lossD': n, 'conquered': won == 1, 'moved': moved}
    if k == 6:
        return {'t': 'fortify', 'p': p, 'from': a, 'to': b, 'n': c}
    if k == 7:
        return {'t': 'card', 'p': p}
    if k == 8:
        return {'t': 'eliminated', 'p': p, 'by': a}
    return {'t': 'over', 'winner': p, 'turnNo': a}


# what a player may wish for in a led room: how many numbers
WISHES = {'place': 2, 'attack': 6, 'trade': 3, 'adjust': 4, 'fortify': 3, 'phase': 1, 'turn': 1}


def wish(it):
    """a player's wish {k, a: [numbers]} -> (kind, numbers); Refused when it is none"""
    if not isinstance(it, dict) or not isinstance(it.get('k'), str) or it['k'] not in WISHES or not isinstance(it.get('a'), list) or len(it['a']) > 6:
        raise Refused(4, 'not a command')
    try:
        return it['k'], ([whole(v) for v in it['a']] + [0] * 6)[:WISHES[it['k']]]
    except ValueError:
        raise Refused(16, 'bad number')


def reseated(game, state, seats):
    """the same game, its seats played by others from here on: the description, and the state, whose first eight bytes say it too (core/wasm bw_save)"""
    return dict(game, seats=list(seats)), bytes(k & 255 for k in (list(seats) + [0] * 8)[:8]) + state[8:]


def mover(state):
    """the seat to move, None when the game is over (core/src/play.rs save, after the eight seats)"""
    return state[22] if state[23] == 255 else None


# === the child ===
class Child:
    """one process of bollwerk-referee. say(text): a line for the log and the System page"""
    def __init__(self, path, site, say, patience, nice=0):
        self.path, self.site, self.say, self.patience, self.nice = path, site, say, patience, nice
        self.lock = threading.Lock()
        self.process, self.made_of, self.rules = None, None, ''
        self.why, self.since, self.retry = '', None, 0.0        # why it is down, since when (unix), not tried again before (monotonic)
        self.stats = {'questions': 0, 'ms': 0.0, 'max_ms': 0.0}

    def start(self):
        self.made_of = self.stamp()
        self.process = subprocess.Popen([self.path] + self.site.nets(), stdin=subprocess.PIPE, stdout=subprocess.PIPE, bufsize=0)
        if self.nice:
            os.setpriority(os.PRIO_PROCESS, self.process.pid, self.nice)
        self.rules = self.hear().split()[1]

    def stamp(self):
        return [(p, os.stat(p).st_mtime_ns) for p in [self.path] + self.site.nets()]

    def stop(self):
        if self.process:
            self.process.kill()
            self.process.wait()
            self.process.stdin.close()
            self.process.stdout.close()
        self.process = None

    def hear(self):
        """one frame from the child: `<bytes>\\n<text>`"""
        end, got, need = time.monotonic() + self.patience, b'', None
        while need is None or len(got) < need:
            if not select.select([self.process.stdout], [], [], max(0, end - time.monotonic()))[0]:
                raise TimeoutError('no answer in %d s' % self.patience)
            part = os.read(self.process.stdout.fileno(), 65536)
            if not part:
                raise OSError('it ended (%s)' % self.process.poll())
            got += part
            if need is None and b'\n' in got:
                head, got = got.split(b'\n', 1)
                need = int(head)
        return got.decode('utf-8')

    def ask(self, text):
        """-> the answer, or None: there is no referee now"""
        raw = text.encode('utf-8')
        with self.lock:
            if self.process is None and time.monotonic() < self.retry:
                return None
            for _ in (0, 1):
                try:
                    if self.process and self.made_of != self.stamp():      # a net was added, the core was built anew
                        self.stop()
                    if not self.process:
                        self.start()
                    t0 = time.monotonic()
                    self.process.stdin.write(b'%d\n' % len(raw) + raw)
                    out = self.hear()
                    ms, st = (time.monotonic() - t0) * 1000, self.stats
                    st.update(questions=st['questions'] + 1, ms=st['ms'] + ms, max_ms=max(st['max_ms'], ms))
                    if self.since:
                        self.say('referee: back after %d s' % (time.time() - self.since))
                    self.why, self.since = '', None
                    return out
                except (OSError, ValueError, IndexError, AttributeError) as e:        # TimeoutError is an OSError
                    self.stop()
                    self.why = '%s: %s' % (type(e).__name__, e)
                    if isinstance(e, TimeoutError):
                        break
            self.retry = time.monotonic() + RETRY_SECONDS
            if not self.since:
                self.since = int(time.time())
                self.say('referee: DOWN (%s); the rooms go on unjudged, their commands are judged when it is back' % self.why)
            return None


class Referee:
    def __init__(self, path, static, say):
        self.site, self.commands = Site(static), 0
        self.quick, self.thinker = Child(path, self.site, say, ANSWER_SECONDS[0]), Child(path, self.site, say, ANSWER_SECONDS[1], nice=10)

    @property
    def down(self):
        """the child that does not answer, or None"""
        return next((c for c in (self.quick, self.thinker) if c.since), None)

    @property
    def rules(self):
        return self.quick.rules

    def ready(self):
        """is he there? One that was away is tried again"""
        if not self.quick.rules or self.quick.since:
            self.quick.ask('are you there?')
        if self.thinker.since:
            self.thinker.ask('are you there?')
        return not self.down

    def stop(self):
        self.quick.stop()
        self.thinker.stop()

    def thinks(self, game, line):
        """is this the turn of a computer player that thinks ahead?"""
        word = line.split(' ')
        seat = int(word[2])
        slot = game['seats'][seat] if word[1] == 'bot' and seat < len(game['seats']) else 0
        return slot > 0 and self.site.read('nets/%s.net' % self.site.slots()[slot - 1], lambda t: t.startswith('bollwerk-council'))

    def core(self):
        """which core plays: the first digits of the binary's SHA-256"""
        return self.site.file(self.quick.path)[:12]

    def nets(self, game):
        """the nets of a game's seats: {slot: [name, the file's SHA-256]}"""
        slots = self.site.slots()
        return {k: [slots[k - 1], self.site.file(os.path.join(self.site.static, 'nets', slots[k - 1] + '.net'))] for k in sorted(set(game['seats'])) if k > 0}

    def playable(self, conf, room):
        """the description of a led room's game, or None: no such map, seats that do not fit it"""
        info = self.site.map(room['map'])
        try:
            game = describe(self.site, dict(conf, seed=0), room)
        except (KeyError, TypeError, ValueError, AttributeError, OverflowError):
            return None
        fits = len(game['seats']) == len(info.get('sides') or []) if info and game['scenario'] else 2 <= len(game['seats']) <= 6
        return game if info and fits and game['late'] is None and -1 in game['seats'] else None

    def lead(self, game, state, wishes, seed=None, chances=None, rules=None):
        """a led room goes on: wishes [(kind, seat, numbers)], done in order until one is refused -> Led, or None: he is away.
        Without a state the game begins. Every wish gets chance of its own from the operating system; a recorded game is played
        again with the seed, the chances and the map's text it had"""
        if not state and seed is None:
            seed = secrets.randbits(64)
        chances = chances or [secrets.randbits(64) for _ in wishes]
        head, lines = ('load ' + state.hex() if state else 'new %d %d %d %s' % (seed, game['scenario'], game['bonus'], ' '.join(map(str, game['teams'])))), []
        for (kind, seat, a), chance in zip(wishes, chances):
            lines.append(' '.join(['do', kind, str(seat), str(chance)] + [str(v) for v in a]))
        child = self.thinker if any(self.thinks(game, ln.replace('do ', 'cmd ', 1)) for ln in lines) else self.quick
        text = child.ask('\n'.join(['seats ' + ' '.join(map(str, (game['seats'] + [0] * 8)[:8])), head] + lines) + '\nmap\n' + (rules or self.site.rules(game['map'], game['edition'])))
        if text is None:
            return None
        steps, bad, after, snap = [Step(w[0], [], None, {}, None, w[2], chance) for w, chance in zip(wishes, chances)], None, None, None
        for line in text.split('\n'):
            word, _, rest = line.partition(' ')
            if word == 'e':
                at, *v = map(int, rest.split())
                steps[max(0, at)].events.append(event(v))
            elif word == 'snap':
                at, cur, turn, winner = map(int, rest.split())
                snap = {'k': 'snap', 'cur': cur, 'phase': 'over' if winner >= 0 else 'reinforce', 'turn': turn, **({'winner': winner} if winner >= 0 else {})}
                steps[max(0, at)].events.append(snap)
            elif word in ('o', 'a', 'l', 'c'):
                snap['alive' if word == 'l' else word] = [int(x) for x in rest.split()]
            elif word == 'view':
                at, _, blob = rest.partition(' ')
                steps[int(at)] = steps[int(at)]._replace(view=bytes.fromhex(blob))
            elif word == 'hand':
                at, seat, *cards = map(int, rest.split())
                steps[at].hands[seat] = cards
            elif word == 'fight':
                at, *v = map(int, rest.split())
                steps[at] = steps[at]._replace(fight=v)
            elif word == 'state':
                after = bytes.fromhex(rest.split()[1])
            elif word == 'bad':
                code, _, why = rest.partition(' ')
                bad = (int(code), why)
        done = [s for s in steps if s.view]
        self.commands += len(done)
        return Led(done, bad, game, after, seed)

    def question(self, game, state, lines):
        rules = self.site.rules(game['map'], game['edition'])
        head = 'load ' + state.hex() if state else 'new %d %d %d %s' % (game['seed'], game['scenario'], game['bonus'], ' '.join(map(str, game['teams'])))
        child = self.thinker if any(self.thinks(game, ln) for ln in lines) else self.quick
        text = child.ask('\n'.join(['seats ' + ' '.join(map(str, (game['seats'] + [0] * 8)[:8])), head] + lines) + '\nmap\n' + rules)
        if text is None:
            return None
        ran, bad, events, now, state, snap = 0, None, [], None, None, None
        for line in text.split('\n'):
            kind, _, rest = line.partition(' ')
            if kind == 'e':
                at, *v = map(int, rest.split())
                events.append((at, event(v)))
            elif kind == 'snap':
                at, cur, turn, winner = map(int, rest.split())
                snap = {'k': 'snap', 'cur': cur, 'phase': 'over' if winner >= 0 else 'reinforce', 'turn': turn}
                if winner >= 0:
                    snap['winner'] = winner
                if at == -2:
                    now = snap
                else:
                    events.append((at, snap))
            elif kind in ('o', 'a', 'l', 'c'):
                snap['alive' if kind == 'l' else kind] = [int(x) for x in rest.split()]
            elif kind == 'ran':
                ran = int(rest)
            elif kind == 'state':
                state = rest.split()
            elif kind == 'bad':
                code, _, why = rest.partition(' ')
                bad = (int(code), why)
        self.commands += ran
        return Verdict(ran, bad, events, now, game, bytes.fromhex(state[1]) if state else None, state[0] if state else None)

    def play(self, game, state, lines):
        """all the commands, some per question: a turn of one who thinks ahead is a question of its own"""
        ran, events, i = 0, [], 0
        while True:
            end = i
            while end < len(lines) and end < i + CHUNK and not (self.thinks(game, lines[end]) and end > i):
                end += 1
                if self.thinks(game, lines[end - 1]):
                    break
            v = self.question(game, state, lines[i:end])
            if v is None:
                return None
            events += [(at + i if at >= 0 else at, e) for at, e in v.events]
            ran, state, i = ran + v.ran, v.state, end
            if v.bad or i >= len(lines):
                return v._replace(ran=ran, events=events)

    def judge(self, games, state, n, cmds):
        """games: the description, or while there is no state the possible ones; cmds: [(seat, data)], the first one's
        number is n -> Verdict, or None: nobody can say now"""
        lines, bad = [], None
        for i, (seat, data) in enumerate(cmds):
            try:
                lines.append(command(data, seat, n + i))
                if data['k'] == 'seat' and all(whole(data['a'][0] if data['a'] else None) != g['late'] for g in games):
                    raise Refused(18, 'no seat is taken in this game')
            except Refused as e:
                return Verdict(i, (e.code, e.reason), [], None, None, None, None)
        for game in games:
            if not state and len(games) > 1 and lines:          # which one was it? the first command's hash tells
                v = self.question(game, None, lines[:1])
                if v is None:
                    return None
                if v.bad:
                    bad = bad or v
                    continue
            return self.play(game, state, lines)
        return bad or Verdict(0, (-1, 'no game can be built from what the room says'), [], None, None, None, None)
