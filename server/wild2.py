#!/usr/bin/env python3
"""wild2.py -- version 2 of the worlds drawn by chance, FROZEN: never change what it draws (server/wild.py says how a new version comes;
tests/worlds_frozen.py holds its fingerprints). A seed ─▶ the same MAP object a map's file has (web/static/maps/README.md), the core's
text `rules` with it. Standard library only, about a quarter of a second; server/worlds.py keeps what comes out.

   seed ─▶ shape      one of FACES: blobs of land, bent by noise; the sea stands as high as leaves LAND cells dry
        ─▶ heights    noise for the hills, ridged noise for the ranges; crumbs of land sink, puddles are filled
        ─▶ water      every cell drains to the sea: where much comes together runs a river; what is enclosed is a lake
        ─▶ climate    latitude, height, rain from the sea (a range keeps it off) ─▶ a kind of ground for every cell
        ─▶ lands      all grow at once from their middles, ranges and rivers slow them; who grew too large starts heavier
        ─▶ ways       coasts that face each other over the water: what connects the isles, then what shortens a long way round
        ─▶ groups     the smallest joins the neighbour it shares most with; a bonus by size and by how many gates it has
        ─▶ names      server/tongues2.py
        ─▶ judge()    the rules every map has to keep; a world that breaks one is thrown away and the next one drawn

   python3 server/wild2.py <seed> …        writes nothing: an ASCII picture and the figures of each world
   python3 server/wild2.py --json <seed>   the MAP object

=== board === noise === shape === water === climate === lands === ways === groups === the map === judge === run ===
"""
import base64
import heapq
import json
import math
import random
import sys

import tongues2 as tongues

VERSION = 2                              # 2: choose() asks for a group one can begin with (1, before it, is kept in the database only)
SQ3 = math.sqrt(3)
COLOURS = ['#c9a227', '#c2553f', '#4f7fd1', '#b9773a', '#5fa35a', '#9a5fb5', '#3fa7a0', '#d98aa6', '#8c9a3e']
SCENARIO, TITLE, SUBTITLE = 'zufall', 'Zufallswelt', 'Eine erfundene Welt, jedes Mal eine andere'

# === board ===
# the cells as everywhere: hexagons, odd rows shifted right; the heights on a finer raster over them, STEP units a sample
COLS, ROWS, STEP, EDGE = 84, 50, .75, 1.5
GW, GH = math.ceil((SQ3 * COLS + 2 * EDGE) / STEP), math.ceil((1.5 * ROWS + 2 * EDGE) / STEP)
LAND, FEW = (1430, 1640), (1290, 1400)   # dry cells; where there are only isles
SIZE = 39                                # cells of a land, in the mean
GREED = (.6, 1.38)                       # how much more or less than that one may want
CRUMB, PUDDLE, LAKE = 15, 4, 34          # an island below CRUMB cells sinks; water below PUDDLE is filled, below LAKE a lake, else a sea
LOW, HIGH = -1.2, 3.8                    # what a sample's byte can say (world units over the sea)
SHORE = int(-LOW / (HIGH - LOW) * 255)     # the highest byte that is still sea
NARROW = 4                               # so many lands at most may be the only way to others


def cell_pos(c, r):
    return SQ3 * (c + .5 * (r & 1)), 1.5 * r


def _near(c, r):
    d = ((1, 0), (-1, 0), (1, -1), (0, -1), (1, 1), (0, 1)) if r & 1 else ((1, 0), (-1, 0), (0, -1), (-1, -1), (0, 1), (-1, 1))
    return [(r + y) * COLS + c + x for x, y in d if 0 <= c + x < COLS and 0 <= r + y < ROWS]


CELLS = COLS * ROWS
POS = [cell_pos(i % COLS, i // COLS) for i in range(CELLS)]
NEAR = [_near(i % COLS, i // COLS) for i in range(CELLS)]
RIM = [i for i in range(CELLS) if len(NEAR[i]) < 6]


def _samples():
    """per cell the samples nearest to it, and where its own middle lies between four of them"""
    own, mid = [[] for _ in range(CELLS)], []
    for j in range(GH):
        z = j * STEP - EDGE
        for i in range(GW):
            x, best = i * STEP - EDGE, (1e9, 0)
            for r in (math.floor(z / 1.5), math.floor(z / 1.5) + 1):
                r = min(ROWS - 1, max(0, r))
                c = min(COLS - 1, max(0, round(x / SQ3 - .5 * (r & 1))))
                px, pz = POS[r * COLS + c]
                best = min(best, ((px - x) ** 2 + (pz - z) ** 2, r * COLS + c))
            own[best[1]].append(j * GW + i)
    for x, z in POS:
        u, v = (x + EDGE) / STEP, (z + EDGE) / STEP
        i, j = min(GW - 2, int(u)), min(GH - 2, int(v))
        a, b = u - i, v - j
        mid.append((j * GW + i, (1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b))
    return own, mid


OWN, MID = _samples()


def at_cells(field):
    return [field[k] * a + field[k + 1] * b + field[k + GW] * c + field[k + GW + 1] * d for k, a, b, c, d in MID]


# === noise ===
_weights = {}


def _curve(n, wave):
    """where n samples lie on a lattice of `wave` units, and how its four points around each weigh (cubic B-spline)"""
    if (n, wave) not in _weights:
        out = []
        for k in range(n):
            t = k * STEP / wave
            i = int(t)
            f = t - i
            out.append((i, (1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6))
        _weights[(n, wave)] = out
    return _weights[(n, wave)]


def spread(lattice, wave):
    """lattice rows, `wave` units apart ─▶ the smooth field through them, a value a sample, row after row"""
    across, down, out = _curve(GW, wave), _curve(GH, wave), []
    wide = [[r[i] * a + r[i + 1] * b + r[i + 2] * c + r[i + 3] * d for i, a, b, c, d in across] for r in lattice]
    for j, a, b, c, d in down:
        out += [p * a + q * b + r * c + s * d for p, q, r, s in zip(wide[j], wide[j + 1], wide[j + 2], wide[j + 3])]
    return out


def lattice_size(wave):
    return int(GW * STEP / wave) + 5, int(GH * STEP / wave) + 5


def noise(rng, wave):
    """about -1..1"""
    w, h = lattice_size(wave)
    return spread([[rng.uniform(-2.1, 2.1) for _ in range(w)] for _ in range(h)], wave)


# === shape ===
def faces(rng):
    """the land's great form: [(x, z, rx, rz, how much)], the board as -1..1 both ways; less than nothing: a sea"""
    flip, u = rng.choice((-1, 1)), rng.uniform
    face = rng.choice(FACES)
    if face == 'continent':
        out = [(u(-.12, .12), u(-.12, .12), u(.5, .62), u(.55, .72), 1), (flip * u(.35, .5), u(-.5, .5), .3, .42, .8), (-flip * u(.4, .55), u(-.5, .5), .27, .4, .8)]
        out += [(flip * u(.76, .86), s * u(.35, .7), .11, .2, .75) for s in (-1, 1)] + [(-flip * u(.78, .86), u(-.7, .7), .1, .2, .75)]
    elif face == 'two':
        out = [(-.5, flip * u(0, .25), u(.3, .36), u(.6, .75), 1), (.5, -flip * u(0, .25), u(.3, .36), u(.6, .75), 1), (u(-.06, .06), flip * u(.55, .75), .1, .18, .75), (u(-.06, .06), -flip * u(.1, .5), .1, .18, .7)]
    elif face == 'three':
        out = [(-.58, flip * u(.15, .3), .28, u(.5, .6), 1), (.02, -flip * u(.35, .5), .3, .42, 1), (.6, flip * u(.1, .35), .27, u(.5, .6), 1), (u(-.1, .1), flip * u(.5, .7), .13, .22, .85)]
    elif face == 'isles':
        out = []
        for _ in range(400):
            if len(out) == 14:
                break
            x, z = u(-.82, .82), u(-.74, .74)
            if all(math.hypot((x - a) * 1.9, z - b) > .5 for a, b, *_ in out):
                k = u(.8, 1.25)
                out.append((x, z, .105 * k, .19 * k, 1))
    elif face == 'inland':
        out = [(0, 0, u(.74, .8), u(.82, .88), 1.25), (u(-.15, .15), u(-.1, .1), u(.3, .38), u(.34, .42), -2.2), (flip * u(.35, .5), u(-.15, .15), .3, .13, -1.5)]
        out += [(u(-.12, .12), u(-.1, .1), .1, .17, 2.2)]
    elif face == 'ring':
        n, turn = rng.randint(7, 8), u(0, 6.28)
        out = [(.66 * math.cos(turn + i / n * 6.283) * u(.94, 1.06), .64 * math.sin(turn + i / n * 6.283) * u(.94, 1.06), .19 * u(.85, 1.15), .3 * u(.85, 1.1), 1) for i in range(n)]
        out += [(u(-.08, .08), u(-.08, .08), .15, .25, 1)]
    elif face == 'bridge':
        out = [(-.52, -flip * .25, .34, .55, 1), (.54, flip * .25, .33, .55, 1), (-.12, flip * u(-.05, .05), .2, .17, .95), (.12, flip * u(-.05, .05), .2, .17, .95), (-.5, flip * .75, .12, .18, .75), (.5, -flip * .72, .12, .18, .75)]
    else:                                  # crescent: a long bow around a gulf full of islands
        out = [(.62 * math.cos(a) - .05, flip * (.72 * math.sin(a)) * .95, .24, .34, 1) for a in (1.75, 2.35, 2.9, 3.45, 4.05, 4.6)]
        out += [(u(.1, .25), u(-.15, .15), .13, .2, .85), (u(.48, .62), u(.3, .55), .13, .24, .9), (u(.48, .62), u(-.55, -.3), .13, .24, .9)]
    if face != 'isles':                    # a few isles where the sea is widest
        for _ in range(60):
            x, z, left = u(-.84, .84), u(-.76, .76), sum(b[4] == .9 for b in out)
            if left < 4 and all(math.hypot((x - b[0]) / (b[2] + .17), (z - b[1]) / (b[3] + .3)) > 1 for b in out if b[4] > 0):
                out.append((x, z, u(.1, .14), u(.17, .24), .9))
    return face, out


FACES = ('continent', 'two', 'three', 'isles', 'inland', 'ring', 'bridge', 'crescent')


def coast(rng):
    """-> (the face, a field that is above nothing where there is land)"""
    face, blobs = faces(rng)
    wave = 5
    w, h = lattice_size(wave)
    bend = [[[rng.uniform(-1, 1) for _ in range(w // 3 + 3)] for _ in range(h // 3 + 3)] for _ in 'xz']

    def bent(k, i, j):                                         # the blobs' own coordinates are bent: no ellipse is left
        f, a, b, g = bend[k], i // 3, j // 3, 0
        for q, v in ((0, 1 - j % 3 / 3), (1, j % 3 / 3)):
            g += v * (f[b + q][a] * (1 - i % 3 / 3) + f[b + q][a + 1] * (i % 3 / 3))
        return g
    W, H, rows = SQ3 * COLS / 2, 1.5 * ROWS / 2, []
    for j in range(h):
        row = []
        for i in range(w):
            x, z = ((i - 1) * wave - EDGE - W) / W, ((j - 1) * wave - EDGE - H) / H
            px, pz, add, cut = x + .13 * bent(0, i, j), z + .2 * bent(1, i, j), 0, 0
            for bx, bz, rx, rz, k in blobs:
                d = 1.25 - math.hypot((px - bx) / rx, (pz - bz) / rz)
                if k > 0:
                    add = max(add, k * min(1, d))
                elif d > 0:
                    cut = min(cut, k * d)
            out = max(0, abs(px) - .74) * 4.5 + max(0, abs(pz) - .64) * 3.4 + max(0, abs(x) - .9) * 14 + max(0, abs(z) - .86) * 10      # the sea closes the board on all sides, its line bent as the land is
            row.append((3.4 if face == 'isles' else 1.9) * (add + cut) - out * out - out)
        rows.append(row)
    ways = ((34, .5), (17, .55), (8.5, .46), (4.2, .25), (2.4, .12))
    parts = [noise(rng, w) for w, _ in ways]
    (a, b, c, d, e) = (k for _, k in ways)
    field = [s + a * n + b * o + c * p + d * q + e * r for s, n, o, p, q, r in zip(spread(rows, wave), *parts)]
    want, order = rng.randint(*(FEW if face == 'isles' else LAND)), sorted(at_cells(field), reverse=True)
    level = order[want]
    return face, [v - level for v in field]


def pieces(inside):
    """the connected parts of a set of cells"""
    left, out = set(inside), []
    for start in sorted(left):
        if start not in left:
            continue
        left.discard(start)
        part = [start]
        for k in part:
            for n in NEAR[k]:
                if n in left:
                    left.discard(n)
                    part.append(n)
        out.append(part)
    return out


def tidy(field):
    """crumbs sink, puddles are filled, what only looks like land between the cells goes -> (dry cells, lakes)"""
    mid = at_cells(field)
    dry = {i for i in range(CELLS) if mid[i] > 0} - set(RIM)
    was = set(dry)

    def press(cells, down):
        for c in cells:
            for k in OWN[c]:
                field[k] = min(field[k], -.05) if down else max(field[k], .07)
    for part in pieces(dry):
        if len(part) < CRUMB:
            dry -= set(part)
    lakes = []
    for part in sorted(pieces(i for i in range(CELLS) if i not in dry), key=len):
        if any(len(NEAR[i]) < 6 for i in part):
            continue
        if len(part) < PUDDLE or (len(part) < LAKE and len(lakes) >= 3):
            dry |= set(part)
        elif len(part) < LAKE:
            lakes.append(part)
    press(dry - was, False)
    press([i for i in range(CELLS) if i not in dry and (mid[i] > 0 or not any(n in dry for n in NEAR[i]))], True)
    return dry, lakes


# === heights ===
def heights(rng, field):
    """world units over the sea (below it: less than nothing)"""
    hills, small, belt, crest, spur = noise(rng, 13), noise(rng, 5), noise(rng, 30), noise(rng, 15), noise(rng, 6)
    out = []
    for c, a, b, m, r, s in zip(field, hills, small, belt, crest, spur):
        if c <= 0:
            out.append(max(LOW, c * 1.1))
            continue
        up = min(1, max(0, c - .04) * 2.4)                                             # at the shore the land is as flat as the sea's bed: the coast stays where it is
        ridge = 1 - abs(r * 1.15 + s * .22)                                            # the line where the noise is nothing runs on for a long way
        high = max(0, ridge - .42) * max(0, min(1, (m + .42) * 1.5))
        out.append(min(HIGH, max(min(c, .06), min(c, .25) * 1.1 + up * (.12 + .24 * a + .1 * b + high * (4.6 + 1.5 * s)))))
    return out


def agree(fine, dry):
    """a mountain beside a narrow inlet would lift the water between them: at the middle of every cell the heights say what the cell is"""
    for i, (k, a, b, c, d) in enumerate(MID):
        four = ((k, a), (k + 1, b), (k + GW, c), (k + GW + 1, d))
        up, deep = sum(fine[j] * w for j, w in four if fine[j] > 0), sum(fine[j] * w for j, w in four if fine[j] <= 0)
        if i not in dry and up + deep > -.02:
            less = max(0, (-deep - .02) / up) if up else 1
            for j, _ in four:
                fine[j] = fine[j] * less - .02 if fine[j] > 0 else min(fine[j], -.02)
        elif i in dry and up + deep < .02:
            for j, _ in four:
                fine[j] = max(fine[j], .02)
    return fine


# === water ===
def byte(v):
    """a height as it goes to the page; what is land stays land, however low"""
    b = min(255, max(0, round((v - LOW) / (HIGH - LOW) * 255)))
    return max(b, SHORE + 1) if v > 0 else min(b, SHORE)


def drain(dry, high, lakes):
    """every cell's way to the sea, the lowest saddle first -> (who it flows to, how much comes through it)"""
    wet = {k for part in lakes for k in part}
    heap, down, order = [], {}, []
    for i in sorted(dry):
        if any(n not in dry and n not in wet for n in NEAR[i]):
            heapq.heappush(heap, (high[i], i, -1))
    while heap:
        h, i, to = heapq.heappop(heap)
        if i in down:
            continue
        down[i] = to
        order.append(i)
        for n in NEAR[i]:
            if n not in down and (n in dry or n in wet):
                heapq.heappush(heap, (max(h + .002, high[n]), n, i))
    flow = {i: 1 for i in order}
    for i in reversed(order):
        if down[i] >= 0:
            flow[down[i]] += flow[i]
    return down, flow, wet


def rivers(down, flow, wet, least=22, most=12):
    """from the mouth upwards, always where most comes from -> [cells, the spring first]"""
    up = {}
    for i, to in down.items():
        up.setdefault(to, []).append(i)
    out, taken = [], set()
    mouths = [i for i in flow if flow[i] >= least]
    for m in sorted(mouths, key=lambda i: (-flow[i], i)):
        if m in taken or len(out) == most:
            continue
        way = [m]
        while True:
            more = [i for i in up.get(way[-1], []) if flow[i] >= 5]
            if not more:
                break
            way.append(max(more, key=lambda i: (flow[i], -i)))
        taken |= set(way)
        if len(way) >= 5:
            way = way[::-1]
            if down[way[-1]] >= 0:
                way.append(down[way[-1]])                       # into the larger one
            out.append(way)
    return out


def winding(way, down, dry, rng):
    """a river's cells as a line: it begins between its hills, swings a little, and ends in the sea"""
    pts = [POS[i] for i in way]
    if down[way[-1]] < 0:
        x, z = POS[way[-1]]
        sea = [POS[n] for n in NEAR[way[-1]] if n not in dry]
        if sea:
            mx, mz = sum(p[0] for p in sea) / len(sea), sum(p[1] for p in sea) / len(sea)
            pts.append((x + (mx - x) * .8, z + (mz - z) * .8))
    pts = [pts[0]] + [(x + rng.uniform(-.42, .42), z + rng.uniform(-.42, .42)) for x, z in pts[1:-1]] + [pts[-1]]
    for _ in range(2):
        pts = [pts[0]] + [(a[0] * k + b[0] * (1 - k), a[1] * k + b[1] * (1 - k)) for a, b in zip(pts, pts[1:]) for k in (.75, .25)] + [pts[-1]]
    return [[round(x, 2), round(z, 2)] for x, z in pts]


# === climate ===
KINDS = ('grass', 'wood', 'jungle', 'steppe', 'desert', 'rock', 'snow')               # gfx/ground.js KIND, the same numbers
ZONES = ((66, -62), (66, -62), (70, 4), (44, -46), (4, -70), (62, -24))              # the latitudes of the board's upper and lower rim


def climate(rng, dry, high):
    """-> (the latitudes, per dry cell the number of its ground)"""
    top, low = rng.choice(ZONES)
    warm, damp, patch = (at_cells(noise(rng, w)) for w in (26, 22, 7))
    wind, rain, kind = rng.choice((1, -1)), {}, {}
    for r in range(ROWS):                                                              # the wind brings rain from the sea and loses it on the way, most of it at a range
        wet = 1.0
        for c in range(COLS)[::wind]:
            i = r * COLS + c
            if i in dry:
                wet = max(0, wet - .022 - .16 * max(0, high[i] - .7))
                rain[i] = wet
            else:
                wet = min(1, wet + .16)
    for i in dry:
        lat, h = abs(top + (low - top) * (i // COLS + .5) / ROWS), high[i]
        t = 1.04 - (lat / 68) ** 1.5 * 1.02 - .2 * max(0, h - .4) + .13 * warm[i]
        m = .34 + .3 * rain[i] + .25 * damp[i] + .07 * patch[i] + .16 * math.exp(-(lat / 11) ** 2) - .2 * math.exp(-((lat - 25) / 9) ** 2)
        if h > 1.75:
            k = 6 if t < .42 or h > 2.6 else 5
        elif t < .17:
            k = 6
        elif t < .34:
            k = 1 if m > .42 else 5 if m < .3 else 3
        elif t < .72:
            k = 1 if m > .56 else 0 if m > .37 else 3 if m > .25 else 4
        else:
            k = 2 if m > .53 else 3 if m > .36 else 4
        kind[i] = k
    return top, low, kind


# === lands ===
def grow(seeds, weight, cells, cost):
    """all at once, each step as dear as the ground it crosses -> {cell: land}"""
    owner, heap = {}, [(0.0, s, i) for i, s in enumerate(seeds)]
    heapq.heapify(heap)
    push, pop = heapq.heappush, heapq.heappop
    best = {s: 0.0 for s in seeds}                                                     # a longer way to a cell is not even noted
    while heap:
        d, k, i = pop(heap)
        if k in owner:
            continue
        owner[k] = i
        w, c = weight[i], cost[k]
        for n in NEAR[k]:
            if n in cells and n not in owner:
                far = d + w * (c + cost[n])
                if far < best.get(n, 1e9):
                    best[n] = far
                    push(heap, (far, n, i))
    return owner


def divide(rng, dry, high, flow):
    """the dry cells as lands: their middles lie as chance has it, some want more ground than others, and each grows as easily as the ground
    lets it: slowly through rough country and up to a crest, hardly over a river. So the borders follow what is there -> [cells of each]"""
    out, rough, small = [], at_cells(noise(rng, 8.5)), at_cells(noise(rng, 3.6))
    cost = {}
    for i in dry:
        crest = high[i] > .55 and sum(high[n] < high[i] for n in NEAR[i]) >= 4
        cost[i] = .3 + 1.5 * min(1, max(0, rough[i] + .5)) ** 2 + .9 * max(0, small[i]) + .8 * min(1.6, max(0, high[i] - .4)) + (1.5 if crest else 0) + (2.2 if flow[i] >= 16 else 0) + rng.uniform(0, .2)
    mean = len(dry) / round(len(dry) / SIZE)
    for part in pieces(dry):
        n = max(1, round(len(part) / mean))
        if n == 1:
            out.append(sorted(part))
            continue
        cells, want = set(part), [rng.uniform(*GREED) for _ in range(n)]
        want = [w * len(part) / sum(want) for w in want]
        seeds, apart = [], 1.15 * math.sqrt(len(part) / n * 2.6)                     # (2.6: a cell's ground)
        while len(seeds) < n:
            i = rng.choice(part)
            if all(math.dist(POS[i], POS[s]) > apart for s in seeds):
                seeds.append(i)
            else:
                apart *= .985
        weight, kept = [w ** -.5 * mean ** .5 for w in want], None
        for step in range(9):
            owner = grow(seeds, weight, cells, cost)
            own = [[] for _ in range(n)]
            for k, i in owner.items():
                own[i].append(k)
            worst = max(max(len(o) / w, w / max(1, len(o))) for o, w in zip(own, want))
            if kept is None or worst < kept[0]:
                kept = (worst, own)
            if worst < 1.28:
                break
            for i, o in enumerate(own):
                weight[i] = min(6, max(.2, weight[i] * (len(o) / want[i]) ** .45))
                if step < 3:                                                           # a little towards the middle of what it has, no further: evened out they would be honeycombs
                    x, z = (sum(POS[k][q] for k in o) / len(o) * .4 + POS[seeds[i]][q] * .6 for q in (0, 1))
                    seeds[i] = min(o, key=lambda k: ((POS[k][0] - x) ** 2 + (POS[k][1] - z) ** 2, k))
            if len(set(seeds)) < n:
                break
        out += [sorted(o) for o in trim(kept[1])]
    return out


def trim(lands):
    """a cell that hangs on its land by one side goes to the neighbour who holds it on three; and around its middle every land has a ring of
    its own, where there is ground: there the fort stands"""
    owner = {k: i for i, own in enumerate(lands) for k in own}
    for k in sorted(owner):
        beside = [owner[n] for n in NEAR[k] if n in owner]
        if beside.count(owner[k]) == 1:
            most = max(sorted(set(beside)), key=beside.count)
            if beside.count(most) >= 3:
                owner[k] = most
    for i in range(len(lands)):
        for n in NEAR[middle([k for k in lands[i] if owner[k] == i])]:
            if n in owner:
                owner[n] = i
    out = [[] for _ in lands]
    for k, i in owner.items():
        out[i].append(k)
    return out


def middle(own):
    """the cell nearest to the middle of a land's cells, as the board finds it"""
    x, z = sum(POS[k][0] for k in own) / len(own), sum(POS[k][1] for k in own) / len(own)
    return min(own, key=lambda k: ((POS[k][0] - x) ** 2 + (POS[k][1] - z) ** 2, k))


def room(own):
    """how far the middle of a land lies from its edge, in cells: there the fort and its troops stand, there it is clicked"""
    inside, now, deep = set(own), {middle(own)}, 0
    while deep < 4 and all(len(NEAR[k]) == 6 and all(n in inside for n in NEAR[k]) for k in now):
        now |= {n for k in now for n in NEAR[k]}
        deep += 1
    return deep


# === ways ===
def steps(near, start, goal):
    """how many borders lie between two lands"""
    seen, queue = {start: 0}, [start]
    for a in queue:
        if a == goal:
            return seen[a]
        for b in near[a]:
            if b not in seen:
                seen[b] = seen[a] + 1
                queue.append(b)
    return 99


def narrow(near):
    """how many lands there are without which the world falls apart: a few are a game's salt"""
    n, lone = len(near), 0
    for i in range(n):
        seen, queue = {i, (i + 1) % n}, [(i + 1) % n]
        for a in queue:
            for b in near[a]:
                if b not in seen:
                    seen.add(b)
                    queue.append(b)
        lone += len(seen) < n
    return lone


def ways(rng, lands):
    """-> (borders over land, pairs that touch in a corner only, crossings); None: somebody stays alone"""
    owner, shared = {k: i for i, own in enumerate(lands) for k in own}, {}
    for k, i in owner.items():
        for n in NEAR[k]:
            j = owner.get(n, i)
            if i < j:
                shared[(i, j)] = shared.get((i, j), 0) + 1
    land = {p for p, n in shared.items() if n > 1}
    near = [set() for _ in lands]

    def join(a, b):
        near[a].add(b)
        near[b].add(a)
    for a, b in land:
        join(a, b)
    # whose coast is every piece of water nearest to? where two of them meet, those two face each other
    dist, whose, queue = {}, {}, []
    for k, i in owner.items():
        for n in NEAR[k]:
            if n not in owner and n not in whose:
                dist[n], whose[n] = 1, i
                queue.append(n)
    facing = {}
    for k in queue:
        for n in NEAR[k]:
            if n in owner:
                p, d = tuple(sorted((whose[k], owner[n]))), dist[k]
            elif n not in whose:
                dist[n], whose[n] = dist[k] + 1, whose[k]
                queue.append(n)
                continue
            else:
                p, d = tuple(sorted((whose[k], whose[n]))), dist[k] + dist[n]
            if p[0] != p[1] and p not in shared and d < facing.get(p, 99):
                facing[p] = d

    def clear(a, b):
        """nobody else's land lies under the dashes"""
        _, p, q = min(((POS[p][0] - POS[q][0]) ** 2 + (POS[p][1] - POS[q][1]) ** 2, p, q) for p in lands[a] for q in lands[b])
        (x, z), (u, v) = POS[p], POS[q]
        n = max(2, int(math.hypot(u - x, v - z)))
        for t in range(1, n):
            px, pz = x + (u - x) * t / n, z + (v - z) * t / n
            r = round(pz / 1.5)
            c = round(px / SQ3 - .5 * (r & 1))
            if owner.get(r * COLS + c, a) not in (a, b):
                return False
        return True
    sea, order = set(), sorted(facing, key=lambda p: (facing[p], p))
    group = list(range(len(lands)))

    def root(i):
        while group[i] != i:
            i = group[i]
        return i

    def cross(p):
        sea.add(p)
        join(*p)
        group[root(p[0])] = root(p[1])
    for p in land:
        group[root(p[0])] = root(p[1])
    ships = lambda i: sum(i in p for p in sea)                                         # noqa: E731
    for p in order:                                                                    # first everything together, the shortest way
        if root(p[0]) != root(p[1]) and facing[p] <= 14 and clear(*p):
            cross(p)
    if len({root(i) for i in range(len(lands))}) > 1:
        return None
    for p in order:                                                                    # then nobody in a dead end
        if min(len(near[i]) for i in p) < 2 and facing[p] <= 12 and clear(*p):
            cross(p)
    for p in sorted(set(shared) - land):                                               # (who touches a second land in a corner only: there is his second way)
        if min(len(near[i]) for i in p) < 2:
            land.add(p)
            join(*p)
    for p in order:                                                                    # and what is near over the water but far over land
        if facing[p] <= 9 and max(map(ships, p)) < 3 and steps(near, *p) > (2 if facing[p] < 5 else 3 if facing[p] < 8 else 4) and clear(*p):
            cross(p)
    return land, set(shared) - land, sea, shared, near


# === groups ===
def gather(rng, lands, near, shared, sea):
    """-> the lands' groups [[land, …]], or None"""
    count = min(9, max(6, round(len(lands) / rng.uniform(4.6, 5.8))))
    most = math.ceil(len(lands) / count) + 2
    parts = {i: [i] for i in range(len(lands))}

    def bond(a, b):
        """how much two parts belong together: the border they share, less what they would be large"""
        s = sum(min(9, shared.get((min(i, j), max(i, j)), 0)) if (min(i, j), max(i, j)) not in sea else 2.5 for i in parts[a] for j in parts[b] if j in near[i])
        return s / (len(parts[a]) * len(parts[b])) ** .5
    while len(parts) > count or min(map(len, parts.values())) < 3:
        for a in sorted(parts, key=lambda k: (len(parts[k]), k)):
            ties = [(bond(a, b) * rng.uniform(.8, 1.2), b) for b in parts if b != a and len(parts[a]) + len(parts[b]) <= most]
            ties = [t for t in ties if t[0] > 0]
            if ties:
                parts[max(ties)[1]] += parts.pop(a)
                break
        else:
            return None
    return sorted((sorted(p) for p in parts.values()), key=lambda p: -len(p)) if 6 <= len(parts) <= 9 else None


def gates(group, near):
    """(the lands a group is held at, the lands outside they look at)"""
    own = set(group)
    return {i for i in group if near[i] - own}, {j for i in group for j in near[i] - own}


def sealed(group, near):
    """nobody should hold a group at one single gate, nor one so large with nothing but gates"""
    held, beyond = gates(group, near)
    return len(held) < 2 or len(beyond) < 2 or len(held) == len(group) > 6


def burden(group, near):
    """what speaks against a group: it cannot be entered from two sides, or every land of it is a gate"""
    held, beyond = gates(group, near)
    return (20 if sealed(group, near) else 0) + (3 if len(held) == len(group) > 4 else 0) + len(held) / len(group) + .04 * len(beyond)


def playable(groups, near):
    """one group at least to begin with, held at two gates, and none that half the world looks at"""
    looks = [gates(g, near) for g in groups]
    return not any(sealed(g, near) for g in groups) and min(len(held) for held, _ in looks) < 3 and max(len(beyond) for _, beyond in looks) < 10


def choose(tries, near):
    """of some ways to cut the groups the smoothest, out of those that are playable if there are any; or None"""
    return min([gs for gs in tries if playable(gs, near)] or tries, key=lambda gs: sum(burden(g, near) for g in gs), default=None)


def worth(group, near):
    """the bonus: by size and by how many gates have to be held (the world map's six come out as they are, but for one)"""
    return max(2, round(.3 * len(group) + .75 * len(gates(group, near)[0]) - .3))


# === the map ===
def world(seed, attempt=0):
    """one try -> the map, or None when the pieces do not fit together"""
    rng = random.Random('kaiserfall %d %d' % (seed, attempt))
    face, field = coast(rng)
    dry, lakes = tidy(field)
    fine = agree(heights(rng, field), dry)
    high = at_cells(fine)
    down, flow, wet = drain(dry, high, lakes)
    for _ in range(5):                                                                 # the ground stays, its borders are drawn until all of it is good to play on
        lands = divide(rng, dry, high, flow)
        if not 30 <= len(lands) <= 48 or max(map(len, lands)) > 2.2 * SIZE or min(map(len, lands)) < CRUMB or sum(not room(o) for o in lands) > 3 or any(len(pieces(o)) > 1 for o in lands):
            continue
        got = ways(rng, lands)
        if not got or min(map(len, got[4])) < 2 or narrow(got[4]) > NARROW:
            continue
        land, corners, sea, shared, near = got
        tries = [g for g in (gather(rng, lands, near, shared, sea) for _ in range(8)) if g]
        groups = choose(tries, near)
        if groups and not any(sealed(g, near) for g in groups):
            break
    else:
        return None
    top, low, kind = climate(rng, dry, high)
    # numbered group after group, each from the north-west
    order = [i for g in groups for i in sorted(g, key=lambda i: sum(sum(POS[k]) for k in lands[i]) / len(lands[i]))]
    new = {i: n for n, i in enumerate(order)}
    pairs = lambda s: sorted(sorted((new[a], new[b])) for a, b in s)                  # noqa: E731
    cont = {i: g for g, own in enumerate(groups) for i in own}
    per = (top - low) / ROWS / 1.5                                                     # degrees a unit
    lon_step, lat_step, lon0 = round(per * SQ3, 6), round(per * 1.5, 6), round(-per * SQ3 * COLS / 2, 6)
    said = tongues.Names(rng, [len(g) for g in groups])
    terr, ground, towns, names = [], [], [], iter(said.lands)
    for i in order:
        own = lands[i]
        x, z = sum(POS[k][0] for k in own) / len(own), sum(POS[k][1] for k in own) / len(own)
        mid = min(own, key=lambda k: ((POS[k][0] - x) ** 2 + (POS[k][1] - z) ** 2, k))
        name = next(names)
        terr.append({'key': name.lower().replace(' ', '-'), 'name': name, 'cont': cont[i], 'cells': [v for k in own for v in (k % COLS, k // COLS)], 'seed': [mid % COLS, mid // COLS]})
        many = [0] * len(KINDS)
        for k in own:
            many[kind[k]] += 1
        ground.append(KINDS[max(range(len(KINDS)), key=lambda q: (many[q], -q))])
        # a town by the water, on level ground, where the troops do not stand
        inner = set(own)
        sites = [(min(flow[k], 60) / 60 + (.7 if any(n not in dry for n in NEAR[k]) else 0) - high[k], -k) for k in own
                 if 3.6 < math.dist(POS[k], POS[mid]) < 8 and high[k] < .75 and kind[k] != 6 and sum(n in inner for n in NEAR[k]) >= 4]
        towns.append((max(sites)[0], len(terr) - 1, -max(sites)[1]) if sites else None)
    cities = []
    for _, t, k in sorted((s for s in towns if s), reverse=True):
        if len(cities) < 9 and all(math.dist(POS[k], (c['x'], c['z'])) > 17 for c in cities):
            x, z = POS[k]
            cities.append({'name': said.towns[len(cities)], 'x': round(x, 2), 'z': round(z, 2), 'lon': round(lon0 + (x / SQ3 + .5) * lon_step, 4), 'lat': round(top - (z / 1.5 + .5) * lat_step, 4), 'terr': t, 'kind': 'city'})
    degrees = lambda p: [round(lon0 + (p[0] / SQ3 + .5) * lon_step, 3), round(top - (p[1] / 1.5 + .5) * lat_step, 3)]          # noqa: E731
    lines = [winding(w, down, dry, rng) for w in rivers(down, flow, wet) if not any(k in wet for k in w[:-1])]
    flat = lambda cells: [v for k in sorted(cells) for v in (k % COLS, k // COLS)]    # noqa: E731
    out = {
        'id': SCENARIO, 'title': said.world, 'subtitle': SUBTITLE, 'dates': '', 'cols': COLS, 'rows': ROWS, 'lon0': lon0, 'latTop': top, 'lonStep': lon_step, 'latStep': lat_step,
        'continents': said.groups, 'bonus': [worth(g, near) for g in groups], 'colors': COLOURS[:len(groups)], 'terr': terr,
        'adj': pairs(land | sea), 'sea': pairs(sea), 'blocked': [], 'closed': pairs(corners), 'inert': [], 'lakes': flat(wet), 'sides': [], 'start': [], 'player': 0,
        'features': {'rivers': [{'name': '', 'points': p, 'lonlat': [degrees(q) for q in p]} for p in lines], 'mountains': [], 'cities': cities, 'marks': []},
        'theme': {'ground': ground, 'around': False},
        # seed: what it was drawn from; face: which great form; relief: the heights as bytes (web/static/maps/relief.js), and the ground of every cell
        'seed': seed, 'face': face, 'wild': VERSION,
        'relief': {'w': GW, 'h': GH, 'step': STEP, 'edge': EDGE, 'low': LOW, 'high': HIGH,
                   'data': base64.b64encode(bytes(byte(v) for v in fine)).decode('ascii'),
                   'kinds': ''.join(str(kind[i]) if i in kind else '.' for i in range(CELLS))},
        'kana': said.kana,
    }
    out['rules'] = rules(out)
    return out


def rules(m):
    """the core's text (tools/build_map.py core_text)"""
    return '\n'.join(['# Generated by server/wild.py from a seed.', '# C <id> <bonus> <name> | T <id> <continent> <name> | A <a> <b>']
                     + ['C %d %d %s' % (i, m['bonus'][i], n) for i, n in enumerate(m['continents'])] + ['T %d %d %s' % (i, t['cont'], t['name']) for i, t in enumerate(m['terr'])]
                     + ['A %d %d' % tuple(p) for p in m['adj']]) + '\n'


# === judge ===
def judge(m):
    """what a world has to keep beyond what its making keeps anyway (tests/maps_check.mjs asks the same of every map) -> what is wrong"""
    n, wrong = len(m['terr']), []
    near = [set() for _ in range(n)]
    for a, b in m['adj']:
        near[a].add(b)
        near[b].add(a)
    sizes = [len(t['cells']) // 2 for t in m['terr']]
    if not 1200 <= sum(sizes) <= 2200:
        wrong.append('%d cells' % sum(sizes))
    if min(sizes) < CRUMB or max(sizes) > 2.2 * SIZE:
        wrong.append('lands of %d to %d cells' % (min(sizes), max(sizes)))
    if not 30 <= n <= 48 or not 6 <= len(m['continents']) <= 9:
        wrong.append('%d lands in %d groups' % (n, len(m['continents'])))
    if min(map(len, near)) < 2 or max(map(len, near)) > 9:
        wrong.append('%d to %d neighbours' % (min(map(len, near)), max(map(len, near))))
    for c, name in enumerate(m['continents']):
        own = [i for i in range(n) if m['terr'][i]['cont'] == c]
        held, beyond = gates(own, near)
        if sealed(own, near):
            wrong.append('%s: held at %d of %d, looks at %d' % (name, len(held), len(own), len(beyond)))
    if narrow(near) > NARROW:
        wrong.append('%d lands nobody can go round' % narrow(near))
    names = m['continents'] + [t['name'] for t in m['terr']] + [c['name'] for c in m['features']['cities']] + [m['title']]
    if len({x.lower() for x in names}) < len(names):
        wrong.append('a name twice')
    if not all(tongues.fit(x) for x in names):
        wrong.append('a name that may not be')
    return wrong


TRIES = 40


def make(seed):
    """the world of a seed, always the same one: the first try the judge lets pass"""
    for attempt in range(TRIES):
        m = world(seed, attempt)
        if m and not judge(m):
            m['attempt'] = attempt
            return m
    raise RuntimeError('no world from seed %d' % seed)


# === run ===
def ascii_map(m):
    owner = {}
    for i, t in enumerate(m['terr']):
        for k in range(0, len(t['cells']), 2):
            owner[(t['cells'][k], t['cells'][k + 1])] = chr(65 + i) if i < 26 else chr(71 + i)
    return '\n'.join((' ' if r & 1 else '') + ' '.join(owner.get((c, r), '·') for c in range(COLS)) for r in range(ROWS))


if __name__ == '__main__':
    if sys.argv[1:2] == ['--json']:            # for server/worlds.py
        json.dump(make(int(sys.argv[2])), sys.stdout)
        sys.exit(0)
    import time
    for s in sys.argv[1:]:
        t0 = time.perf_counter()
        m = make(int(s))
        ms = (time.perf_counter() - t0) * 1000
        print(ascii_map(m))
        print('%s: %s (%s), try %d, %.0f ms, %d lands, %d borders, %d crossings, %d KB; %s' % (
            s, m['title'], m['face'], m['attempt'], ms, len(m['terr']), len(m['adj']), len(m['sea']), len(json.dumps(m)) // 1000,
            ', '.join('%s %d (%d)' % (c, b, sum(t['cont'] == i for t in m['terr'])) for i, (c, b) in enumerate(zip(m['continents'], m['bonus'])))))
        print(', '.join(t['name'] for t in m['terr']), '| towns:', ', '.join(c['name'] for c in m['features']['cities']))
