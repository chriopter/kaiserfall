#!/usr/bin/env python3
"""The rules core's Python reference: the same rules, cards and computer players as core/src/lib.rs, written a
second time. A game is a pure function of (map, seed, players); both versions must reach the same state hash for
every seed (core/compare.sh). Any change here is made there too, in the same order of random draws.

  python3 core/reference/engine.py <map> <first seed> <games> [players]     players 0 or absent: 3 to 6, by the seed
  -> stdout: `<seed> <players> <winner> <turns> <trades> <hash>` per game; stderr: the time and the totals

=== random === map === cards === game === computer player === turn === result ===
"""
import sys, time

M64 = 0xFFFFFFFFFFFFFFFF


# === random ===
class Rng:
    """splitmix64"""
    __slots__ = ("s",)

    def __init__(self, seed): self.s = seed & M64

    def next(self):
        self.s = (self.s + 0x9E3779B97F4A7C15) & M64
        z = self.s
        z = ((z ^ (z >> 30)) * 0xBF58476D1CE4E5B9) & M64
        z = ((z ^ (z >> 27)) * 0x94D049BB133111EB) & M64
        return z ^ (z >> 31)

    def below(self, n): return (self.next() >> 33) % n

    def shuffle(self, v):
        for i in range(len(v) - 1, 0, -1):
            j = self.below(i + 1)
            v[i], v[j] = v[j], v[i]


# === map ===
class Map:
    def __init__(self, text):
        self.names, self.cont, self.adj, self.cont_names, self.bonus, self.cont_terr = [], [], [], [], [], []
        for line in text.splitlines():
            if not line or line.startswith("#"): continue
            if line[0] in "SH": continue    # a start position (core/src/play.rs): not part of the reference
            kind, a, b, *rest = line.split(" ", 3)
            a, b = int(a), int(b)
            if kind == "C": self.cont_names.append(rest[0]); self.bonus.append(b); self.cont_terr.append([])
            elif kind == "T": self.names.append(rest[0]); self.cont.append(b); self.adj.append([]); self.cont_terr[b].append(a)
            elif kind == "A": self.adj[a].append(b); self.adj[b].append(a)
            else: raise ValueError(line)
        for a in self.adj: a.sort()


# === cards ===
WILD = 3
SET_VALUES = (4, 6, 8, 10)


def is_set(a, b, c):
    return a == WILD or b == WILD or c == WILD or (a == b == c) or (a != b and b != c and a != c)


def set_value(trades):
    return SET_VALUES[trades] if trades < len(SET_VALUES) else 15 + 5 * (trades - 4)


def seat_bonus(seat, players, territories):
    step = max(1, territories // 30)
    if players == 2: return 8 * step if seat == 1 else 0
    return step * max(0, seat - 1)


# === game ===
MAX_TURNS = 5000
START_ARMIES = (0, 0, 40, 35, 30, 25, 20)
NONE = 255


class Game:
    def __init__(self, m, seed, players):
        assert 2 <= players <= 6
        n = len(m.names)
        self.map, self.players, self.n = m, players, n
        self.owner, self.armies = [0] * n, [1] * n
        self.alive, self.hands = [True] * players, [[] for _ in range(players)]
        self.trades, self.cur, self.turns, self.winner = 0, 0, 0, NONE
        self.rng = Rng(seed)
        order = list(range(n))
        self.rng.shuffle(order)
        for i, t in enumerate(order): self.owner[t] = i % players
        left = [START_ARMIES[players] + seat_bonus(p, players, n) - self.count(p) for p in range(players)]
        while any(left):
            for p in range(players):
                if not left[p]: continue
                own = self.owned(p)
                self.armies[own[self.rng.below(len(own))]] += 1
                left[p] -= 1
        # the three kinds in equal numbers (a remainder goes to the first kinds), dealt to the territories by a shuffle
        self.kinds = [i % 3 for i in range(n)]
        self.rng.shuffle(self.kinds)
        self.cards = n + (n + 14) // 15
        self.deck = list(range(self.cards))
        self.rng.shuffle(self.deck)

    def owned(self, p): return [t for t in range(self.n) if self.owner[t] == p]

    def count(self, p): return self.owner.count(p)

    def owns_continent(self, p, c):
        owner = self.owner
        for t in self.map.cont_terr[c]:
            if owner[t] != p: return False
        return True

    def reinforcements(self, p):
        n = max(3, self.count(p) // 3)
        for c in range(len(self.map.bonus)):
            if self.owns_continent(p, c): n += self.map.bonus[c]
        return n

    def has_enemy(self, t):
        owner, me = self.owner, self.owner[t]
        for o in self.map.adj[t]:
            if owner[o] != me: return True
        return False

    # --- cards ---
    def kind(self, card): return WILD if card >= self.n else self.kinds[card]

    def find_set(self, p):
        h, owner, n = self.hands[p], self.owner, self.n
        best, bs = None, -1
        for i in range(len(h)):
            for j in range(i + 1, len(h)):
                for k in range(j + 1, len(h)):
                    a, b, c = self.kind(h[i]), self.kind(h[j]), self.kind(h[k])
                    if not is_set(a, b, c): continue
                    score = 10 if a != WILD and b != WILD and c != WILD else 0
                    for card in (h[i], h[j], h[k]):
                        if card < n and owner[card] == p: score += 1
                    if score > bs: bs, best = score, (i, j, k)
        return best

    def trade(self, p, s):
        h = self.hands[p]
        cards = [h[s[0]], h[s[1]], h[s[2]]]
        del h[s[2]]; del h[s[1]]; del h[s[0]]
        value = set_value(self.trades)
        self.trades += 1
        for c in cards:
            if c < self.n and self.owner[c] == p: self.armies[c] += 2
            self.deck.insert(0, c)
        return value

    def draw(self, p):
        if self.deck: self.hands[p].append(self.deck.pop())
        else:
            self.hands[p].append(self.cards)
            self.cards += 1

    # === computer player ===
    def target(self, p):
        best, bs = 0, -1
        for c in range(len(self.map.bonus)):
            terr = self.map.cont_terr[c]
            own = sum(1 for t in terr if self.owner[t] == p)
            if own == len(terr): continue
            score = (own * 1000 + 150 * self.map.bonus[c]) // len(terr)
            if score > bs: bs, best = score, c
        return best

    def place(self, p, n, target):
        if n == 0: return
        owner, armies, cont, adj = self.owner, self.armies, self.map.cont, self.map.adj
        best, bs, second, ss = -1, -1, -1, -1
        for t in range(self.n):
            if owner[t] != p or not self.has_enemy(t): continue
            threat, weakest, in_target = 0, 1 << 62, cont[t] == target
            for o in adj[t]:
                if owner[o] == p: continue
                threat += armies[o]
                if armies[o] < weakest: weakest = armies[o]
                if cont[o] == target: in_target = True
            score = ((3000 if in_target else 0) + min(3000, threat * 1000 // armies[t])
                     + (1000 if weakest < armies[t] else 0) + self.rng.below(500))
            if score > bs: second, ss, best, bs = best, bs, t, score
            elif score > ss: second, ss = t, score
        if best < 0:
            for t in range(self.n):
                if owner[t] == p:
                    armies[t] += n
                    break
            return
        first = (n * 7 + 9) // 10
        armies[best] += first
        armies[best if second < 0 else second] += n - first

    def roll(self, frm, to, keep):
        armies, rng = self.armies, self.rng
        na, nd = min(3, armies[frm] - 1), min(2, armies[to])
        a = sorted((1 + rng.below(6) for _ in range(na)), reverse=True)
        d = sorted((1 + rng.below(6) for _ in range(nd)), reverse=True)
        for i in range(min(na, nd)):
            if a[i] > d[i]: armies[to] -= 1
            else: armies[frm] -= 1
        if armies[to] > 0: return False
        left = armies[frm]
        moved = max(min(na, left - 1), max(0, left - max(1, keep)))
        self.owner[to] = self.owner[frm]
        armies[to] = moved
        armies[frm] -= moved
        return True

    # === turn ===
    def step(self):
        if self.winner != NONE: return
        p = self.cur
        owner, armies, cont, adj = self.owner, self.armies, self.map.cont, self.map.adj
        target = self.target(p)
        n = self.reinforcements(p)
        while True:
            s = self.find_set(p)
            if s is None: break
            n += self.trade(p, s)
        self.place(p, n, target)

        conquered = False
        for _ in range(200):
            if self.winner != NONE: break
            frm, to, bs = -1, -1, -1
            for a in range(self.n):
                if owner[a] != p or armies[a] < 3: continue
                for d in adj[a]:
                    if owner[d] == p or armies[a] <= armies[d] + 1: continue
                    foe = owner[d]
                    score = ((armies[a] - armies[d]) * 1000 + (3000 if cont[d] == target else 0)
                             + (4000 if self.owns_continent(foe, cont[d]) else 0)
                             + (5000 if self.count(foe) == 1 else 0) + self.rng.below(1000))
                    if score > bs: bs, frm, to = score, a, d
            if frm < 0: break
            while owner[to] != p and armies[frm] >= 2 and armies[frm] > armies[to]:
                others = False
                for o in adj[frm]:
                    if o != to and owner[o] != p:
                        others = True
                        break
                keep = max(1, armies[frm] // 3) if others else 1
                foe = owner[to]
                if not self.roll(frm, to, keep): continue
                conquered = True
                if self.count(foe) > 0: continue
                self.alive[foe] = False
                self.hands[p].extend(self.hands[foe])
                self.hands[foe] = []
                if sum(self.alive) == 1:
                    self.winner = p
                    break
                while len(self.hands[p]) >= 5:
                    s = self.find_set(p)
                    if s is None: break
                    self.place(p, self.trade(p, s), target)
        if self.winner != NONE:
            self.turns += 1
            return

        n = self.n
        dist = [-1] * n
        queue = [t for t in range(n) if owner[t] == p and self.has_enemy(t)]
        for t in queue: dist[t] = 0
        i = 0
        while i < len(queue):
            t = queue[i]
            for o in adj[t]:
                if owner[o] == p and dist[o] < 0:
                    dist[o] = dist[t] + 1
                    queue.append(o)
            i += 1
        movable = [armies[t] - 1 if owner[t] == p and dist[t] > 0 else 0 for t in range(n)]
        for t in range(n):
            if movable[t] == 0: continue
            for o in adj[t]:
                if owner[o] == p and dist[o] + 1 == dist[t]:
                    armies[t] -= movable[t]
                    armies[o] += movable[t]
                    break
        if conquered: self.draw(p)

        self.turns += 1
        if self.turns >= MAX_TURNS:
            best, key = 0, (0, 0)
            for q in range(self.players):
                if not self.alive[q]: continue
                k = (self.count(q), sum(armies[t] for t in range(self.n) if owner[t] == q))
                if k > key: key, best = k, q
            self.winner = best
            return
        while True:
            self.cur = (self.cur + 1) % self.players
            if self.alive[self.cur]: break

    # === result ===
    def play(self):
        while self.winner == NONE: self.step()
        return self.winner

    def hash(self):
        h = 0xCBF29CE484222325
        data = bytearray()
        for t in range(self.n):
            data.append(self.owner[t])
            data += self.armies[t].to_bytes(4, "little")
        data += self.turns.to_bytes(4, "little")
        data.append(self.winner)
        data += self.trades.to_bytes(4, "little")
        data += self.rng.s.to_bytes(8, "little")
        for b in data: h = ((h ^ b) * 0x100000001B3) & M64
        return h


def players_for(seed): return 3 + seed % 4


def main(argv):
    if len(argv) < 4:
        print("usage: engine.py <map> <first seed> <games> [players]", file=sys.stderr)
        return 2
    m = Map(open(argv[1], encoding="utf-8").read())
    first, games, fixed = int(argv[2]), int(argv[3]), int(argv[4]) if len(argv) > 4 else 0
    start, turns, capped, out = time.time(), 0, 0, []
    for seed in range(first, first + games):
        players = fixed or players_for(seed)
        g = Game(m, seed, players)
        winner = g.play()
        turns += g.turns
        capped += g.turns >= MAX_TURNS
        out.append(f"{seed} {players} {winner} {g.turns} {g.trades} {g.hash():016x}\n")
        if len(out) >= 1000: sys.stdout.write("".join(out)); out.clear()
    sys.stdout.write("".join(out))
    s = time.time() - start
    print(f"{games} games, {turns} turns, {capped} hit the turn limit, {s:.2f} s, {games / s:.0f} games/s", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
