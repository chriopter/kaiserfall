#!/usr/bin/env python3
"""Builds a fictional map from a drawing made by hand: content/scenarios/<id>/drawing.json ─▶ everything a real one has.

  content/scenarios/<id>/drawing.json ─┬─▶ build_map.py     map.js beside it, web/static/maps/list.js, status.json, core/data/<id>.txt
     shapes, lands, walls              └─▶ build_ground.py  ground.webp, ground-nah.webp, ground-fern.webp beside it: its coast, heights and light

The drawing's units are the board's own (gfx/terrain.js: a hexagon is 1.73 wide and 1.5 high), x to the right, y down.
  size      [w, h]; a territory of 45 cells is about 11 units across;  big: [fewest, most] lands of a great map
  theme     the look (web/static/maps/README.md); `ground` is filled in from the groups
  shapes    painted one over the other: {ring: [[x, y], …]} | {disc: [x, y, r]} | {way: [[x, y], …], wide}; `water: true` takes
            land away, `country: true` is land nobody plays in, `islet: true` only a picture, `rough` frays the edge (units), `sharp: true` keeps the corners
  groups    [{name, bonus, ground, lands: {<name>: [x, y, {area, weight, ground}?]}}]; a land grows around its point to where the
            next one begins, or fills its `area` (a ring)
  oneway    ["A > B"] a border of one direction: a catapult's shot, a leap from the wall;  toll  {<name>: armies its owner pays every turn}
  towns     {<name>: bonus} lands that are a group of their own (they stand in a group's `lands` in the drawing)
  sea       ["A - B"] crossings;  closed: ["A - B"] lands that touch without a border
  walls     [{line: [[x, y], …], gates: [[x, y], …], high, thick}]: what a wall divides is no border, unless a gate is in it
  rivers    [[[x, y], …]]
  heights   {ridge: [[x, y], …], high, wide, range: true where borders follow it and marches go round} | {cone: [x, y, r], high, mouth} | {crater | bands: [x, y, r], high} |
            {ball: [x, y, r], high: a world seen from outside, with its dark side} | {terrace: [[x, y], …], high};  hills: how rough the rest is
  scenery   what stands there (web/static/gfx/scenery.js), y for z

Run (numpy, scipy and Pillow as for build_ground.py):
  docker run --rm --network none -v "$PWD":/app -v <packages>:/py:ro -e PYTHONPATH=/py python:3.12-slim python /app/tools/build_fiction.py [<id> …]

=== shapes === lands === walls === heights === build ===
"""
import json, math, pathlib, sys, zlib

import numpy as np
from scipy import ndimage as nd

import build_ground as ground
import build_map as maps

HERE = pathlib.Path(__file__).resolve().parent
SCENARIOS = HERE.parent / "content" / "scenarios"      # a fictional one: its drawing.json
DEG = .05                             # degrees a unit: the rest of the game knows a place by its latitude and longitude
SQ3 = math.sqrt(3)


# === shapes ===
def ring_of(shape, seed):
    """a shape's outline as a closed ring of points, its corners rounded, its edge frayed"""
    if "disc" in shape:
        x, y, r = shape["disc"]
        pts = [(x + math.cos(a) * r, y + math.sin(a) * r) for a in np.linspace(0, 2 * math.pi, 96, endpoint=False)]
    elif "way" in shape:
        line, w = np.array(shape["way"], float), shape.get("wide", 2.6) / 2
        along = np.gradient(line, axis=0); along /= np.hypot(*along.T)[:, None]; side = np.stack([-along[:, 1], along[:, 0]], 1) * w
        pts = [*(line + side), *(line - side)[::-1]]
    else:
        pts = shape["ring"]
        for _ in range(0 if shape.get("sharp") else 3):
            pts = [tuple((np.array(a) * k + np.array(b) * (1 - k)).tolist()) for a, b in zip(pts, pts[1:] + pts[:1]) for k in (.75, .25)]
    pts = np.array([tuple(p) for p in pts], float)
    if shape.get("rough"):
        # the same step everywhere, then every point moves along the normal by a noise that comes round to where it began
        loop = np.vstack([pts, pts[:1]]); far = np.r_[0, np.cumsum(np.hypot(*np.diff(loop, axis=0).T))]; n = max(16, int(far[-1] / .3))
        at = np.linspace(0, far[-1], n, endpoint=False); pts = np.stack([np.interp(at, far, loop[:, i]) for i in (0, 1)], 1)
        rng, out = np.random.default_rng(seed), np.zeros(n)
        for wave, part in ((15, .5), (6, .42), (2.6, .24), (1.1, .1)):
            k = max(3, round(far[-1] / wave)); knots = rng.uniform(-1, 1, k)
            t = np.arange(n) * k / n; i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f); out += part * (knots[i] * (1 - f) + knots[(i + 1) % k] * f)
        along = np.roll(pts, -1, 0) - np.roll(pts, 1, 0); along /= np.hypot(*along.T)[:, None] + 1e-9
        pts = pts + np.stack([-along[:, 1], along[:, 0]], 1) * (out * shape["rough"] * 1.6)[:, None]
    return [tuple(p) for p in pts.tolist()]


def course(points, seed):
    """a river's few points as a winding line"""
    pts = [np.array(p, float) for p in points]
    for _ in range(3): pts = [pts[0], *(a * k + b * (1 - k) for a, b in zip(pts, pts[1:]) for k in (.75, .25)), pts[-1]]
    pts = np.array(pts); n = len(pts); along = np.gradient(pts, axis=0); along /= np.hypot(*along.T)[:, None] + 1e-9
    far = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]; swing = noise(far, np.zeros(1), 2.6, seed)[0] * np.sin(np.linspace(0, math.pi, n)) ** .5 * 1.1
    return (pts + np.stack([-along[:, 1], along[:, 0]], 1) * swing[:, None]).tolist()


def towns(raw):
    """each town becomes a group of its own, after the group it is drawn in"""
    paid, groups = dict(raw.get("towns", {})), []
    for g in raw["groups"]:
        inside = {n: l for n, l in g["lands"].items() if n in paid}
        groups.append({**g, "lands": {n: l for n, l in g["lands"].items() if n not in inside}})
        groups += [{"name": n, "bonus": paid.pop(n), "ground": g["ground"], "lands": {n: l}} for n, l in inside.items()]
    if paid: raise SystemExit(f"no such land: {list(paid)}")
    return {**raw, "groups": [g for g in groups if g["lands"]]}


class Drawing:
    """the file, and its shapes in degrees as build_map.py and build_ground.py read them"""
    def __init__(self, path):
        self.raw = towns(json.loads(path.read_text(encoding="utf-8"))); self.id = path.parent.name; self.path = path
        self.w, self.h = self.raw["size"]; self.cols = round(self.w / SQ3 - .5); self.cache = {}
        self.rings = [ring_of(s, zlib.crc32(f"{self.id}{i}".encode())) for i, s in enumerate(self.raw["shapes"])]
        self.layers = [(self.degrees(ring), not s.get("water")) for s, ring in zip(self.raw["shapes"], self.rings)]
        self.scans = [(maps.Scan([ring]), on) for ring, on in self.layers]

    def degrees(self, ring):
        """units ─▶ [lon, lat], closed"""
        pts = [self.place(x, y) for x, y in ring]
        return pts + pts[:1]

    def place(self, x, y): return (x + SQ3 / 2) * DEG, (self.h / 2 - y - .75) * DEG

    def top(self, lon, lat):
        """the last shape painted there"""
        return next((s for s, (scan, _) in zip(reversed(self.raw["shapes"]), reversed(self.scans)) if not s.get("islet") and scan.hit(lon, lat)), {"water": True})

    def hit(self, lon, lat): return not self.top(lon, lat).get("water")


class Country:
    """the land nobody plays in, as an outline without a region"""
    def __init__(self, d): self.d = d
    def hit(self, lon, lat): return bool(self.d.top(lon, lat).get("country"))


# === lands ===
def spec_of(d):
    """the drawing as the spec build_map.py knows from the real wars"""
    raw, regions = d.raw, []; outlines = [{"id": "country", "scan": Country(d)}] if any(s.get("country") for s in raw["shapes"]) else []
    for g in raw["groups"]:
        for name, (x, y, *more) in g["lands"].items():
            more = more[0] if more else {}; lon, lat = d.place(x, y)
            if "area" in more: outlines.append({"id": name, "points": d.degrees(more["area"])[:-1]})
            regions.append({"id": name, "name": name, "group": g["name"], "lon": lon, "lat": lat, "weight": more.get("weight", 1), "outline": name if "area" in more else None})
    pairs = lambda key, **kind: [{"a": p.split(" - ")[0], "b": p.split(" - ")[1], **kind} for p in raw.get(key, [])]
    names = {r["id"] for r in regions}; lost = [p for k in ("sea", "closed") for p in raw.get(k, []) if not set(p.split(" - ")) <= names]
    lost += [p for p in raw.get("oneway", []) if not set(p.split(" > ")) <= names] + [t for t in raw.get("toll", {}) if t not in names]
    if lost: raise SystemExit(f"{d.id}: no such land: {lost}")
    west, north = 0, d.h / 2 * DEG
    return {"id": d.id, "title": raw["title"], "war": raw["war"], "window": [west, -north, west + (d.cols + .5) * SQ3 * DEG, north],
            "options": {"cols": d.cols, "crop": False, "reach": 0, "fit": False, "snap": 0, "island": 0, "spill": not raw.get("open")}, "outlines": outlines,
            "groups": [{"id": g["name"], "name": g["name"], "bonus": g["bonus"]} for g in raw["groups"]], "regions": regions,
            "features": [{"type": "river", "name": "", "width": 2.4, "points": [d.place(*p) for p in course(line, i)]} for i, line in enumerate(raw.get("rivers", []))]
                        + [{"type": "mountain", "name": "", "points": [d.place(*p) for p in s["ridge"]]} for s in raw.get("heights", []) if "ridge" in s and s.get("range")],
            "borders": pairs("sea", sea=True) + pairs("closed", blocked=True)}


# === walls ===
def segments(walls):
    for w in walls: yield from ((w, a, b) for a, b in zip(w["line"], w["line"][1:]))


def walled(walls, cells, grid, touching):
    """the pairs of lands whose common border a wall closes: every step across it meets the wall, and no gate is in it"""
    owner = {c: i for i, own in enumerate(cells) for c in own}; steps, gated = {p: 0 for p in touching}, set()
    for cell, i in owner.items():
        for nb in grid.neighbours(*cell):
            j = owner.get(nb)
            if j is not None and (i, j) in steps and not any(maps.crosses(grid.pos(*cell), grid.pos(*nb), a, b) for _, a, b in segments(walls)): steps[(i, j)] += 1
    for g in (g for w in walls for g in w.get("gates", [])):
        near = sorted((math.dist(grid.pos(*c), g), i) for c, i in owner.items()); first = near[0][1]
        gated.add(tuple(sorted((first, next(i for _, i in near if i != first)))))
    return {p for p, n in steps.items() if n <= (2 if walls else 1) and p not in gated}                # (two lands that meet in a corner only: nobody sees a border there)


def standing(raw):
    """the walls as scenery: cut open at their gates, a gatehouse in each"""
    out = []
    for w, a, b in segments(raw.get("walls", [])):
        a, b = np.array(a, float), np.array(b, float); long = math.dist(a, b); u = (b - a) / long; look = {k: w[k] for k in ("high", "thick") if k in w}
        cuts = sorted(s for g in np.array(w.get("gates", []), float).reshape(-1, 2) if 0 < (s := float(np.dot(g - a, u))) < long and math.dist(g, a + u * s) < 1)
        edge = 0
        for c in cuts + [None]:
            end = long if c is None else c - 1.9
            if end - edge > .3: out.append({"kind": "wall", "points": [(a + u * t).round(2).tolist() for t in (edge, end)], **look})
            if c is not None: g = a + u * c; out.append({"kind": "gate", "x": round(g[0], 2), "z": round(g[1], 2), "yaw": round(math.atan2(-u[1], u[0]), 3), "high": w.get("high", 1.5) + .6}); edge = c + 1.9
    return out + [{("z" if k == "y" else k): v for k, v in s.items()} for s in raw.get("scenery", [])]


# === heights ===
def noise(x, z, size, seed):
    """-1..1, smooth, the same at a place in every window"""
    lattice = np.random.default_rng(seed).uniform(-1, 1, (256, 256)).astype(np.float32)
    zz, xx = np.meshgrid(z / size + 64, x / size + 64, indexing="ij")
    return nd.map_coordinates(lattice, [zz, xx], order=2, mode="grid-wrap")


def relief(x, z, size, seed):
    """0..1: hills as rain leaves them. Each octave counts less where the ones before it are steep: valleys stay smooth, crests break up"""
    h, gz, gx = (np.zeros((len(z), len(x)), np.float32) for _ in range(3)); turn = .6
    for i, part in enumerate((.5, .27, .14, .07, .035)):
        s = size / 2 ** i; n = noise(x, z, s, seed + i)
        az, ax = np.gradient(n, (z[1] - z[0]) / s); gz += az * turn; gx += ax * turn; h += part * n / (1 + gz * gz + gx * gx)
    return np.clip(h * .9 + .5, 0, 1)


def heights(d, win, land):
    """world units over the sea, for the whole window; towards the shore everything comes down to it"""
    x, z = win.x.astype(np.float32), win.z.astype(np.float32); X, Z = x[None], z[:, None]; seed = zlib.crc32(d.id.encode()) % 9999
    rolling = relief(x, z, d.raw.get("grain", 12), seed); crest = relief(x, z, 6.5, seed + 9); ridged = 1.5 * (1 - np.abs(2 * crest - 1) * 1.1)
    h = .15 + d.raw.get("hills", .2) * 2 * rolling
    def to_line(pts):
        far = np.full(h.shape, 1e6, np.float32)
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            t = np.clip(((X - ax) * (bx - ax) + (Z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1); far = np.minimum(far, np.hypot(X - ax - t * (bx - ax), Z - az - t * (bz - az)))
        return far
    for i, s in enumerate(d.raw.get("heights", [])):
        kind = next(k for k in ("ridge", "cone", "ball", "crater", "bands", "terrace") if k in s); high, at = s.get("high", 1), s[kind]
        if kind == "ridge": h += high * np.exp(-(to_line(at) / s.get("wide", 3)) ** 2) * np.clip(.25 + .6 * ridged, 0, 1.2); continue
        if kind == "terrace":
            inside = np.zeros(h.shape, bool); a = np.array(at + at[:1], float)
            for (ax, az), (bx, bz) in zip(a, a[1:]): inside ^= ((az > Z) != (bz > Z)) & (X < (bx - ax) * (Z - az) / (bz - az + 1e-12) + ax)
            h += high * nd.gaussian_filter(inside.astype(np.float32), .35 * win.k); continue
        r = np.hypot(X - at[0], Z - at[1]) / at[2]; ball = np.sqrt(np.clip(1 - r * r, 0, 1))
        if kind == "ball": h += high * ball
        elif kind == "bands": h += high * np.sin((Z - at[1]) / at[2] * s.get("count", 7) * math.pi + rolling * 1.8) * ball
        elif kind == "crater": h += high * (np.exp(-((r - 1) / .22) ** 2) - .7 * (r < 1) * (1 - r ** 4))
        elif kind == "cone":
            mouth = s.get("mouth", .2); h += high * np.clip(1 - r, 0, 1) ** 1.4 * (.82 + .25 * ridged); rim = high * (1 - mouth) ** 1.4 * .8; h = np.where(r < mouth, np.minimum(h, rim * (.45 + .5 * (r / mouth) ** 2)), h)
    inland = np.clip(nd.distance_transform_edt(land >= .5) / win.k / 2, 0, 1)
    return np.clip(h * inland * inland * (3 - 2 * inland), .02, 3.6)


def dark_side(d, win, light):
    """a world's light falls from the north-west and is gone in the south-east"""
    for x, y, r in (s["ball"] for s in d.raw.get("heights", []) if "ball" in s):
        dx, dz = (win.x[None] - x) / r, (win.z[:, None] - y) / r; up = np.sqrt(np.clip(1 - dx * dx - dz * dz, 0, 1))
        light = np.where(dx * dx + dz * dz < 1.05, light * np.clip(.12 + 1.15 * (.42 * -dx + .42 * -dz + .8 * up), .12, 1.5), light)
    return np.clip(light, 4, 250)


def pictures(d, data):
    """what build_ground.py makes of the real earth, of the drawing"""
    print(d.id); near = ground.Window(data, ground.M, 16); layers = [([[ring]], 255 if on else 0) for ring, on in d.layers]
    land = near.land(layers); high = heights(d, near, land); f = near.k // ground.R; small = lambda a: a.reshape(near.h // f, f, near.w // f, f).mean((1, 3))
    ground.save(d.id, np.clip(small(high) / 3.7, 0, 1) ** (1 / 1.7) * 255, small(land) * 255, 80)      # terrain.js: 3.7 * v ** 1.7
    light = dark_side(d, near, ground.shade(high, land))
    if d.raw["theme"].get("around") is not False:
        far = ground.Window(data, ground.M + ground.AROUND, ground.FAR); wide_land = far.land(layers)
        wide = np.where(nd.maximum_filter(wide_land, 5) > 0, ground.shade(heights(d, far, wide_land), wide_land), 128)
        ground.save(d.id + "-fern", wide, ground.coast(wide_land, ground.FAR, 1), 80); light = ground.blend(light, wide, near)
    ground.save(d.id + "-nah", np.where(nd.maximum_filter(land, 5) > 0, light, 128), ground.coast(land, near.k, .5), 84)


# === build ===
def judge(d, data):
    """what the rules of these maps ask for, beyond build_map.py's own checks"""
    n, wrong = len(data["terr"]), []; names = [t["name"] for t in data["terr"]]; group = [t["cont"] for t in data["terr"]]
    near = [{b if a == i else a for a, b in data["adj"] if i in (a, b)} | {b for a, b in data.get("oneway", []) if a == i} for i in range(n)]; sizes = [len(t["cells"]) // 2 for t in data["terr"]]
    few, many = d.raw.get("big", [28, 42]); small, large = (9, 60) if "big" in d.raw else (12, 60)                    # a great map: more lands, smaller ones
    if not few <= n <= many: wrong.append(f"{n} territories")
    wrong += [f"{names[i]}: {len(near[i])} neighbour" for i in range(n) if len(near[i]) < (1 if data.get("oneway") else 2)] + [f"{names[i]}: {s} cells" for i, s in enumerate(sizes) if not small <= s <= large]
    for c, title in enumerate(data["continents"]):
        ways = {(i, j) for i in range(n) if group[i] == c for j in near[i] if group[j] != c}; gates = {i for i, _ in ways}; doors = {j for _, j in ways}
        print(f"  {title}: {group.count(c)} lands, bonus {data['bonus'][c]}, held at {len(gates)} ({', '.join(names[i] for i in sorted(gates))}), {len(ways)} ways in")
        if len(ways) < 2 or len(doors) < 2: wrong.append(f"{title}: fewer than two ways in")
    if len(maps.reachable(n, data["adj"])) < n: wrong.append("not all lands can be reached")
    print("\n".join(f"  {names[i]} [{data['continents'][group[i]]}] {sizes[i]}: {', '.join(names[j] for j in sorted(near[i]))}" for i in range(n)))
    print(f"  {n} lands of {min(sizes)} to {max(sizes)} cells, {2 * len(data['adj']) / n:.1f} neighbours in the mean")
    return wrong


def build(path, look=True):
    d = Drawing(path); raw = d.raw

    def more(grid, data):
        """the theme and the scenery go into the map's file; what the walls close is no border"""
        cells = [list(zip(t["cells"][::2], t["cells"][1::2])) for t in data["terr"]]; pairs = {tuple(p) for p in data["adj"]}
        shut = walled(raw.get("walls", []), cells, grid, pairs - {tuple(p) for p in data["sea"]})
        name = [t["name"] for t in data["terr"]].index; one = [[name(x) for x in p.split(" > ")] for p in raw.get("oneway", [])]; ways = {tuple(sorted(p)) for p in one}
        extra = {**({"oneway": one} if one else {}), **({"toll": [[name(t), n] for t, n in raw["toll"].items()]} if raw.get("toll") else {})}
        kinds = [g["ground"] if len(l) < 3 else l[2].get("ground", g["ground"]) for g in raw["groups"] for l in g["lands"].values()]
        return {"adj": [p for p in data["adj"] if tuple(p) not in shut and tuple(p) not in ways], "blocked": sorted(data["blocked"] + [list(p) for p in shut - ways]), **extra,
                "theme": {**raw["theme"], "ground": kinds}, "features": {**data["features"], "scenery": standing(raw)}}

    result = maps.build(spec_of(d), quiet=True, drawn={"land": d, "source": f"content/scenarios/{d.id}/drawing.json (tools/build_fiction.py)", "more": more})
    wrong = result["errors"] + judge(d, result["data"])
    for w in wrong: print("WRONG:", w)
    if look: pictures(d, result["data"])
    return not wrong


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--rules"]                     # --rules: without the pictures, to try lands and borders
    good = [build(SCENARIOS / i / "drawing.json", "--rules" not in sys.argv) for i in args or sorted(p.parent.name for p in SCENARIOS.glob("*/drawing.json"))]
    maps.links()                                                           # a new map's files: their addresses (tools/content.py)
    sys.exit(0 if all(good) else 1)
