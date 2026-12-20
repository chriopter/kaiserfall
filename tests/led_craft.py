"""led_craft.py -- a led room's state (core/src/play.rs save, behind the eight seats) changed by hand, for the tests"""


def read(b):
    n, players = b[20], b[21]
    at, hands = 52 + 10 * n, []
    for _ in range(players):
        hands.append((at, list(b[at + 4:at + 4 + b[at + 3]])))
        at += 4 + b[at + 3]
    size = int.from_bytes(b[at:at + 4], 'little')
    return n, players, hands, at, list(b[at + 4:at + 4 + size]), at + 4 + size


def spoils(state, adj, me=0, foe=1, other=2):
    """`me` attacks and holds everything but two lands of one army each: the last one of `foe`, whose only card (a wild one) makes a set of the two
    in my hand, and one of `other`, so that the game goes on -> (state, from, the foe's land)"""
    b = bytearray(state)
    n, players, hands, _, deck, end = read(b)
    tail = b[end:]
    border = {t: {y if x == t else x for x, y in adj if t in (x, y)} for t in range(n)}
    to = next(t for t in range(n) if len(border[t]) > 1)
    start = min(border[to])
    far = next(t for t in range(n) if t != to and t != start and t not in border[to] and t not in border[start])
    for t in range(n):
        b[52 + t] = foe if t == to else other if t == far else me
        b[52 + n + 4 * t:56 + n + 4 * t] = (1 if t in (to, far) else 60).to_bytes(4, 'little')
    b[24 + 1], b[26], b[40:44] = 1, 1, bytes(4)                                  # the attack; nothing left to place
    cards = deck + [c for _, h in hands for c in h]
    wild = next(c for c in cards if c >= n)
    cards.remove(wild)
    new = [[] for _ in range(players)]
    new[me], new[foe] = [cards.pop(), cards.pop()], [wild]
    out = b[:52 + 10 * n]
    for p, (at, _) in enumerate(hands):
        out += bytes([int(p in (me, foe, other)) if not b[at + 2] else b[at], b[at + 1], b[at + 2], len(new[p])]) + bytes(new[p])
    return bytes(out + len(cards).to_bytes(4, 'little') + bytes(cards) + bytes([0, 0]) + tail[last(tail):]), start, to


def last(tail):
    """how long the two conquests are (the pending one, the last one)"""
    at = 12 if tail[0] else 1
    return at + (16 if tail[at] else 1)
