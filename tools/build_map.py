#!/usr/bin/env python3
"""Builds a playable map from a historical spec: content/scenarios/<id>/map.js (/maps/<id>.js) and core/data/<id>.txt.

  content/scenarios/<id>/spec.json          ne_50m_land / lakes / rivers (Natural Earth, public domain)
      │  window, regions, groups,               │  scanlines: every hex centre + 6 points around it
      │  borders, sides, features               ▼
      │                                     land cells (land and not lake), grid sized for ~1700 playable ones
      ▼                                         │
  seeds: every region's point -> its nearest land cell (a point in the sea far from land: one forced cell)
      │
      ▼
  growth: all regions grow at once over land only, the nearer seed first (straight distance, never less than
      │   the way round over land: a sea or a lake is a barrier; a step across one of the spec's mountain ranges
      │   or rivers counts as a detour, so borders follow them); land no seed reaches (an island) goes to the
      ▼   nearest region or, far away, stays inert; a tiny island is drawn a few cells larger than life
  fitting: single border cells change sides until the cells agree with the spec's list of borders as far as
      │    they can (a listed border touches, an unlisted pair does not)
      ▼
  borders: a spec that lists land borders lists them all: its borders and sea crossings − its blocked ones;
      │    a spec with crossings only: touching cells + crossings − blocked  (+ a repair border when a region
      │    would be unreachable: reported)
      ▼
  checks: every region has cells, the graph is connected, sizes, groups in one piece
      │
      ▼
  map.js         {id, title, cols, rows, lon0, latTop, lonStep, latStep, continents, bonus, colors,
                  terr: [{key, name, cont, cells, seed}], adj, sea, blocked, closed, inert, lakes, sides, start, features}
                  + rules (the text below, for the WebAssembly core) and player (the human's side)
  core/data/<id>.txt   C / T / A as worldmap.txt, plus  S <side> <name>  and  H <territory> <side> <armies>
  maps/list.js         the list of maps: id, title, war, dates, the map file's version
  maps/status.json     per map what this build made of it (the site's System page): sizes, build time, checks, warnings

Run: python3 tools/build_map.py [welt | <id> | <path to spec.json> …]   (no argument: welt + every spec under
     content/scenarios/). `--out <dir>` writes both files there instead (a test spec outside the repo).
     Prints an ASCII picture, the size of every region and the checks; exit code 1 when a check fails.

=== spec === grid === rasterising === regions === fitting === borders === checks === features === writing === welt === main ===
"""
import bisect, datetime, hashlib, heapq, json, math, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
MAPS = ROOT / "web" / "static" / "maps"
CORE = ROOT / "core" / "data"
SCENARIOS = ROOT / "content" / "scenarios"    # a scenario's folder: its spec.json, film/story.json, and the map.js built here (tools/content.py)
TUNING = HERE / "map_tuning.json"
SQ3 = math.sqrt(3)

TARGET_LAND = 1700            # land cells aimed at; the accepted band is LAND_MIN..LAND_MAX
LAND_MIN, LAND_MAX = 1200, 2200
MIN_CELLS = 7                 # a region smaller than this is topped up: an island by water cells around it, else from its neighbours
# lakes that did not exist in the wars' time (reservoirs and modern flood basins): never rasterised
MODERN_LAKES = {"Lake Tharthar", "Lake Habbaniyah", "Razzaza Lake", "Lake Nasser", "Salton Sea", "Lake Volta",
                "Lake Mead", "Lake Powell", "Lake Havasu", "Lake Oahe", "Lake Sakakawea", "Fort Peck Lake",
                "Ft. Peck Lake", "Lake Francis Case", "Kentucky Lake", "Wheeler Lake", "J. Strom Thurmond Lake",
                "Amistad Reservoir", "Falcon Lake", "Williston Lake", "Kinbasket Lake", "Smallwood Reservoir",
                "Shasta Lake", "Millerton Lake", "Lake Kariba", "Kakhovka Reservoir", "Kremenchuk Reservoir",
                "Lake Assad", "Atatürk Reservoir", "Keban Reservoir"}
# distinct group colours (the first six are the world map's)
COLOURS = ["#c9a227", "#c2553f", "#4f7fd1", "#b9773a", "#5fa35a", "#9a5fb5", "#3fa7a0", "#d98aa6", "#8c9a3e",
           "#6f86a8", "#c77b2a", "#7a6bd1", "#a0522d", "#4c9a6a"]


# === spec ===
def first(d, *keys, default=None):
    for k in keys:
        if isinstance(d, dict) and d.get(k) is not None: return d[k]
    return default


def read_window(w):
    """-> (west, south, east, north) from the spellings a spec may use"""
    if isinstance(w, (list, tuple)) and len(w) == 4:
        a, b, c, d = map(float, w)
        return (a, b, c, d) if b < d else (a, d, c, b)
    west = first(w, "west", "lonMin", "lon_min", "lon0", "minLon", "w")
    east = first(w, "east", "lonMax", "lon_max", "lon1", "maxLon", "e")
    south = first(w, "south", "latMin", "lat_min", "lat0", "minLat", "s")
    north = first(w, "north", "latMax", "lat_max", "lat1", "maxLat", "n")
    if None in (west, east, south, north):
        if isinstance(w, dict) and "lon" in w and "lat" in w:
            (west, east), (south, north) = sorted(w["lon"]), sorted(w["lat"])
        else:
            raise SystemExit(f"spec: cannot read the window {w!r}")
    south, north = sorted((float(south), float(north)))
    return float(west), south, float(east), north


def hex_colour(text):
    m = re.search(r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b", str(text or ""))
    return m.group(0).lower() if m else None


class Spec:
    def __init__(self, path):
        raw, path = (path, f"{path['id']}.json") if isinstance(path, dict) else (json.load(open(path, encoding="utf-8")), path)
        self.raw, self.path = raw, pathlib.Path(path)
        self.id = first(raw, "id", default=self.path.parent.name)
        self.title = first(raw, "title", "name", default=self.id)
        war = first(raw, "war", "subtitle", default="")
        if isinstance(war, dict):
            self.subtitle = first(war, "name", default="")
            self.dates = first(war, "dates", default=None) or " – ".join(str(x) for x in (war.get("from"), war.get("to")) if x)
        else:
            self.subtitle, self.dates = str(war), str(first(raw, "dates", "date", "years", default=""))
        self.window = read_window(raw["window"])
        # the generator's own tuning of a map (tools/map_tuning.json: {<id>: {option: value, "regions": {<id>: {weight, points}}}})
        tuning = json.load(open(TUNING, encoding="utf-8")).get(self.id, {}) if TUNING.exists() else {}
        self.options = {**(first(raw, "options", "generator", default={}) or {}), **{k: v for k, v in tuning.items() if k != "regions"}}
        tuned = tuning.get("regions", {})
        self.notes = []                                    # what the tolerant reading changed: printed and reported
        self.groups = [{"id": g["id"], "name": first(g, "name", default=str(g["id"])), "bonus": int(first(g, "bonus", default=2)),
                        "split": bool(first(g, "split", "scattered", default=False))} for g in raw.get("groups", [])]
        gid = {g["id"]: i for i, g in enumerate(self.groups)}
        self.regions = []
        for r in raw["regions"]:
            g = first(r, "group", "continent")
            if g not in gid:
                self.notes.append(f"region {r['id']}: unknown group {g!r}: a group of its own name was added")
                gid[g] = len(self.groups)
                self.groups.append({"id": g, "name": str(g), "bonus": 1, "split": False})
            pts = [(float(r["lon"]), float(r["lat"]))]
            t = tuned.get(str(r["id"]), {})
            for p in (first(r, "points", "seeds", "also", default=[]) or []) + t.get("points", []):
                pts.append((float(p["lon"]), float(p["lat"])) if isinstance(p, dict) else (float(p[0]), float(p[1])))
            self.regions.append({"key": str(r["id"]), "name": first(r, "name", default=str(r["id"])), "pts": pts, "cont": gid[g],
                                 "holder": first(r, "holder", "owner", "side"), "strength": first(r, "strength", "armies"),
                                 "weight": float(t.get("weight") or first(r, "weight", "size", default=1.0) or 1.0), "outline": first(r, "outline"), "city": first(r, "city"), "cityRadius": first(r, "cityRadius")})
        # the states' borders of the time, painted over each other in this order: {id, countries: [Natural Earth's codes], points:
        # [[lon, lat]]} (or a ready `scan`). A region with an `outline` grows inside it only; land of an outline without a region stays inert
        self.outlines = [(o["id"], o["scan"] if "scan" in o else Scan(rings_in([f for f in geo("ne_110m_countries") if f["properties"]["ADM0_A3"] in o.get("countries", [])], (-180, -90, 180, 90))
                                        + ([o["points"] + o["points"][:1]] if o.get("points") else []), True)) for o in raw.get("outlines", [])]
        self.rid = {r["key"]: i for i, r in enumerate(self.regions)}
        if len(self.rid) != len(self.regions): raise SystemExit("spec: region ids are not unique")
        self.sea, self.blocked, self.land = set(), set(), set()
        for b in raw.get("borders", []):
            if isinstance(b, dict):
                a, c = first(b, "a", "from"), first(b, "b", "to")
                if a is None and "between" in b: a, c = b["between"]
            else:
                a, c, b = b[0], b[1], {}
            if a not in self.rid or c not in self.rid:
                self.notes.append(f"border {a}–{c}: unknown region, ignored"); continue
            pair = tuple(sorted((self.rid[a], self.rid[c])))
            if pair[0] == pair[1]: continue
            (self.blocked if b.get("blocked") else self.sea if b.get("sea") else self.land).add(pair)
        # a spec that lists land borders lists all of them: what is not listed is no border, though the cells touch
        self.listed = bool(self.land) and self.options.get("borders", "listed") == "listed"
        for pair in sorted(self.sea & self.blocked):
            self.notes.append(f"border {self.pair_name(pair)}: both a sea crossing and blocked: blocked wins")
        self.sea -= self.blocked; self.land -= self.blocked
        self.sides = []
        for s in raw.get("sides", []):
            self.sides.append({"id": str(s["id"]), "name": first(s, "name", default=str(s["id"])),
                               "color": hex_colour(first(s, "colour", "color", "colour_hint", "colourHint")),
                               "leader": first(s, "leader", default=""), "human": bool(first(s, "human", "player", default=False)),
                               "minor": bool(first(s, "minor", default=False)), "neutral": bool(first(s, "neutral", default=False)),
                               "ally": first(s, "ally", default=None)})      # 1 to 3: who is allied with whom, the table's first choice of teams
        # a side's name in play is its short name (story/<id>/story.json, briefing.sides[].short: the player list and the top bar
        # have no room for "Nationen des Ohiolandes und der Großen Seen"); the historical name stays as `long`
        story = SCENARIOS / self.id / "film" / "story.json"
        told = json.load(open(story, encoding="utf-8"))["briefing"]["sides"] if story.exists() else []
        short = {s["id"]: s["short"] for s in told}
        for s in self.sides: s["long"] = s["name"]; s["name"] = short.get(s["id"], s["name"])
        self.sid = {s["id"]: i for i, s in enumerate(self.sides)}
        if self.sides and any(r["holder"] is None for r in self.regions) and not any(s["neutral"] for s in self.sides):
            self.sid[None] = len(self.sides)                 # the regions nobody holds: one neutral side, the last
            self.sides.append({"id": "neutral", "name": "Unabhängige", "color": "#8a8478", "leader": "", "human": False, "minor": False, "neutral": True})
        elif self.sides and any(s["neutral"] for s in self.sides):
            self.sid[None] = next(i for i, s in enumerate(self.sides) if s["neutral"])
        # features: a flat list [{type, name, lon, lat | points}] or {rivers: [], cities: [], …}
        f = raw.get("features") or []
        if isinstance(f, dict):
            f = [{"type": {"rivers": "river", "cities": "city"}.get(k, k), **(m if isinstance(m, dict) else {"name": m})}
                 for k, items in f.items() if isinstance(items, list) for m in items]
        self.features = [m for m in f if isinstance(m, dict)]
        self.barriers = []                                   # (the cost of crossing in cells, polyline): ranges and rivers
        for m in self.features:
            pts = first(m, "points", "path")
            if not pts: continue
            kind = str(m.get("type", ""))
            cost = float(self.options.get("mountainCost", 4)) if kind.startswith(("mountain", "gebirge", "range")) else \
                float(self.options.get("riverCost", 1.5)) if kind.startswith(("river", "fluss")) else 0
            if cost: self.barriers.append((cost, [(float(p[0]), float(p[1])) for p in pts]))

    def pair_name(self, pair):
        return f"{self.regions[pair[0]]['name']}–{self.regions[pair[1]]['name']}"


# === grid ===
class Grid:
    """pointy-top hexes, odd rows shifted right; a column is lonStep wide, a row latStep high: square on the
    ground at the window's middle latitude"""

    def __init__(self, window, cols):
        west, south, east, north = window
        self.cols = cols
        self.lon0, self.lat_top = west, north
        self.lon_step = (east - west) / (cols + 0.5)
        self.k = math.cos(math.radians((south + north) / 2))
        self.lat_step = self.lon_step * self.k * 1.5 / SQ3
        self.rows = max(4, round((north - south) / self.lat_step))

    def lonlat(self, c, r):
        return self.lon0 + (c + 0.5 * (r & 1) + 0.5) * self.lon_step, self.lat_top - (r + 0.5) * self.lat_step

    def pos(self, c, r):
        return SQ3 * (c + 0.5 * (r & 1)), 1.5 * r

    def cell_at(self, lon, lat):
        """the hex whose centre is nearest to a place (may lie outside the grid)"""
        r0 = (self.lat_top - lat) / self.lat_step - 0.5
        best, bd = None, 1e18
        for r in (math.floor(r0), math.floor(r0) + 1):
            c0 = (lon - self.lon0) / self.lon_step - 0.5 - 0.5 * (r & 1)
            for c in (math.floor(c0), math.floor(c0) + 1):
                x, y = self.lonlat(c, r)
                d = ((x - lon) * self.k) ** 2 + (y - lat) ** 2
                if d < bd: best, bd = (c, r), d
        return best

    def inside(self, c, r):
        return 0 <= c < self.cols and 0 <= r < self.rows

    def neighbours(self, c, r):
        d = ((1, 0), (-1, 0), (1, -1), (0, -1), (1, 1), (0, 1)) if r & 1 else ((1, 0), (-1, 0), (0, -1), (-1, -1), (0, 1), (-1, 1))
        return [(c + dc, r + dr) for dc, dr in d if self.inside(c + dc, r + dr)]

    def dist(self, a, b):
        (ax, az), (bx, bz) = self.pos(*a), self.pos(*b)
        return math.hypot(ax - bx, az - bz)


# === rasterising ===
_GEO = {}


def geo(name):
    if name not in _GEO: _GEO[name] = json.load(open(HERE / f"{name}.geojson", encoding="utf-8"))["features"]
    return _GEO[name]


def rings_in(features, window, skip=lambda p: False):
    west, south, east, north = window
    out = []
    for f in features:
        if skip(f["properties"]): continue
        g = f["geometry"]
        for poly in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
            xs, ys = [p[0] for p in poly[0]], [p[1] for p in poly[0]]
            if max(xs) < west - 1 or min(xs) > east + 1 or max(ys) < south - 1 or min(ys) > north + 1: continue
            out.extend(poly)
    return out


class Scan:
    """point-in-polygon for many points on few latitudes: the crossings of every ring with a latitude, sorted once"""

    def __init__(self, rings, any=False):
        self.rings, self.cache, self.any = rings, {}, any          # any: inside one of the rings is inside, they may overlap
        self.each = [Scan([r]) for r in rings] if any else []

    def crossings(self, lat):
        xs = self.cache.get(lat)
        if xs is None:
            xs = []
            for ring in self.rings:
                x1, y1 = ring[0][0], ring[0][1]
                for p in ring[1:]:
                    x2, y2 = p[0], p[1]
                    if (y1 > lat) != (y2 > lat): xs.append((x2 - x1) * (lat - y1) / (y2 - y1) + x1)
                    x1, y1 = x2, y2
            xs.sort()
            self.cache[lat] = xs
        return xs

    def hit(self, lon, lat):
        if self.any: return any(s.hit(lon, lat) for s in self.each)
        return bisect.bisect_left(self.crossings(lat), lon) & 1 == 1


def rasterise(grid, land, lakes):
    """-> (land cells, lake cells): a cell is land when its centre or three of the six points around it are"""
    cells, lake = set(), set()
    dy = round(0.38 * 1.15 * math.sin(math.pi / 3) * grid.lat_step, 9)
    for r in range(grid.rows):
        for c in range(grid.cols):
            lon, lat = grid.lonlat(c, r)
            lat = round(lat, 9)
            pts = [(lon, lat)] + [(lon + sx * 0.38 * grid.lon_step, round(lat + sy * dy, 9))
                                  for sx, sy in ((1, 0), (0.5, 1), (-0.5, 1), (-1, 0), (-0.5, -1), (0.5, -1))]
            dry = [land.hit(x, y) for x, y in pts]
            wet = [lakes.hit(x, y) for x, y in pts]
            ok = [d and not w for d, w in zip(dry, wet)]
            if ok[0] or sum(ok[1:]) >= 3: cells.add((c, r))
            elif wet[0] or sum(wet) >= 3: lake.add((c, r))
    return cells, lake


def size_grid(spec, land, lakes, on_land):
    """the grid whose count of playable cells is nearest to the target: a first guess, the window cut down to the
    regions' reach (the spec's window is generous), then refinements. -> (grid, land cells, lake cells, assignment)"""
    target = int(spec.options.get("landCells", TARGET_LAND))
    cols = int(spec.options.get("cols", 0)) or 96
    best = None
    cropped = bool(spec.options.get("cols")) or spec.options.get("crop") is False
    for _ in range(7):
        grid = Grid(spec.window, cols)
        cells, lake = rasterise(grid, land, lakes)
        land.cache.clear(); lakes.cache.clear()
        notes = list(spec.notes)
        got = assign(spec, grid, cells, on_land)
        count = len(got[0])
        if not cropped:
            # the window: the regions' cells and three cells of margin, never beyond the spec's
            cropped = True
            spec.notes[:] = notes
            xs = [grid.lonlat(*c)[0] for c in got[0]]; ys = [grid.lonlat(*c)[1] for c in got[0]]
            m = 3
            west, south, east, north = spec.window
            new = (max(west, min(xs) - m * grid.lon_step), max(south, min(ys) - m * grid.lat_step),
                   min(east, max(xs) + m * grid.lon_step), min(north, max(ys) + m * grid.lat_step))
            if new != spec.window:
                spec.cropped = tuple(round(v, 2) for v in new)
                spec.window = new
            continue
        if best is None or abs(count - target) < abs(best[4] - target): best = (grid, cells, lake, got, count, spec.notes[len(notes):])
        spec.notes[:] = notes
        if spec.options.get("cols") or abs(count - target) < 0.04 * target or not count: break
        new = max(40, min(170, round(cols * math.sqrt(target / count))))
        if new == cols: break
        cols = new
    spec.notes.extend(best[5])
    if getattr(spec, "cropped", None): spec.notes.append(f"the window was cut down to the regions' reach: west, south, east, north = {spec.cropped}")
    return best[:4]


# === regions ===
def components(grid, cells):
    seen, out = set(), []
    for start in sorted(cells):
        if start in seen: continue
        comp, queue = [start], [start]
        seen.add(start)
        for cell in queue:
            for nb in grid.neighbours(*cell):
                if nb in cells and nb not in seen: seen.add(nb); comp.append(nb); queue.append(nb)
        out.append(comp)
    return out


def crosses(p, q, a, b):
    """do the segments p–q and a–b cross"""
    def side(u, v, w): return (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])
    return (side(p, q, a) > 0) != (side(p, q, b) > 0) and (side(a, b, p) > 0) != (side(a, b, q) > 0)


class Barriers:
    """the extra way (in cells) a step between two neighbouring cells costs: a mountain range or a river between them"""

    def __init__(self, spec, grid):
        self.grid, self.cache = grid, {}
        self.lines = []
        for cost, pts in spec.barriers:
            for u, v in zip(pts, pts[1:]):
                self.lines.append((cost, u, v, min(u[0], v[0]), max(u[0], v[0]), min(u[1], v[1]), max(u[1], v[1])))

    def cost(self, a, b):
        if not self.lines: return 0.0
        key = (a, b) if a < b else (b, a)
        got = self.cache.get(key)
        if got is None:
            p, q = self.grid.lonlat(*a), self.grid.lonlat(*b)
            x0, x1, y0, y1 = min(p[0], q[0]), max(p[0], q[0]), min(p[1], q[1]), max(p[1], q[1])
            got = 0.0
            for cost, u, v, ux0, ux1, uy0, uy1 in self.lines:
                if ux1 < x0 or ux0 > x1 or uy1 < y0 or uy0 > y1: continue
                if crosses(p, q, u, v): got = max(got, cost)
            self.cache[key] = got
        return got


def outlined(spec, grid, land):
    """-> {cell: outline}: whose land it was; a coast cell outside every outline belongs to the nearest"""
    of, todo = {}, []
    for cell in sorted(land):
        lon, lat = grid.lonlat(*cell)
        for name, scan in reversed(spec.outlines):
            if scan.hit(lon, lat):
                of[cell] = name
                if isinstance(scan, Scan) and spec.options.get("spill", True): todo.append(cell)      # (a drawing's country claims nothing beside it)
                break
    for cell in todo:
        for nb in grid.neighbours(*cell):
            if nb in land and nb not in of: of[nb] = of[cell]; todo.append(nb)
    return of


CITY, TWIN = 4.4, 6.1                 # how far a round city reaches (world units): one region, and one of two halves
def rounds(spec, grid, land):
    """the regions with a `city` (its style: tools/city.py) as circles. A group of two such regions is one great city, cut in
    halves. -> {cell: its region's outline}; spec.rounds = [{at, r, style, terr, dir}] for the walls and houses"""
    of, spec.rounds, seen = {}, [], set()
    for i, reg in enumerate(spec.regions):
        if not reg["city"] or i in seen: continue
        twin = [j for j, o in enumerate(spec.regions) if o["cont"] == reg["cont"] and o["city"]] if sum(o["cont"] == reg["cont"] for o in spec.regions) == 2 else [i]
        seen.update(twin); r = float(reg["cityRadius"] or (TWIN if len(twin) == 2 else CITY))
        home = [spec.regions[j].setdefault("home", spec.regions[j]["pts"][0]) for j in twin]
        x, z = grid.pos(*grid.cell_at(sum(h[0] for h in home) / len(home), sum(h[1] for h in home) / len(home)))
        dx, dz = (home[-1][0] - home[0][0]) * grid.k, home[0][1] - home[-1][1]; d = math.hypot(dx, dz) or 1; dx, dz = (dx / d, dz / d) if len(twin) == 2 else (1, 0)
        for o in spec.rounds:
            if math.dist(o["at"], (x, z)) < o["r"] + r: spec.notes.append(f"cities {spec.regions[o['terr'][0]]['name']} and {reg['name']} overlap: move them apart")
        own = [c for c in land if math.dist(grid.pos(*c), (x, z)) <= r and c not in of]
        for c in own: px, pz = grid.pos(*c); of[c] = "@" + spec.regions[twin[(px - x) * dx + (pz - z) * dz > 0 if len(twin) == 2 else 0]]["key"]
        for k, j in enumerate(twin):
            s = (2 * k - 1) * r * 0.46 if len(twin) == 2 else 0; mine = [c for c in own if of[c] == "@" + spec.regions[j]["key"]]
            spec.regions[j]["outline"] = "@" + spec.regions[j]["key"]
            if mine: spec.regions[j]["pts"] = [grid.lonlat(*min(mine, key=lambda c: (math.dist(grid.pos(*c), (x + dx * s, z + dz * s)), c)))]
        spec.rounds.append({"at": (x, z), "r": r, "style": reg["city"], "terr": twin, "dir": (dx, dz)})
    return of


def assign(spec, grid, land, on_land):
    """-> {cell: region}, the regions' seed cells and the inert land (in no region)"""
    owner, seeds, taken = {}, [], set()
    snap = float(spec.options.get("snap", 1.5)) * SQ3          # a seed in the water takes land this near (world units)
    forced = set()
    state = spec.state = {**(outlined(spec, grid, land) if spec.outlines else {}), **rounds(spec, grid, land)}
    if spec.rounds: snap = max(snap, 5 * SQ3)                 # a neighbour whose point the city took steps aside
    # `tight`: a round city ends at its wall, the open land around it is its neighbours'
    tight = spec.options.get("tight"); mine_too = lambda cell, i: not state or state.get(cell, None if tight and spec.regions[i]["city"] else spec.regions[i]["outline"]) == spec.regions[i]["outline"]
    for i, reg in enumerate(spec.regions):
        mine = []
        for lon, lat in reg["pts"]:
            want = grid.cell_at(lon, lat)
            if not grid.inside(*want):
                spec.notes.append(f"region {reg['name']}: its point {lon}, {lat} lies outside the window: moved to the edge")
                want = (min(grid.cols - 1, max(0, want[0])), min(grid.rows - 1, max(0, want[1])))
            cell = want
            if cell not in land or cell in taken or not mine_too(cell, i):
                free = [q for q in land if q not in taken and mine_too(q, i) and grid.dist(q, want) <= snap]
                if cell not in land and (on_land(lon, lat) or not free):
                    land.add(want); forced.add(want)             # an island (or a cape) below the grid: its own cell
                    spec.notes.append(f"region {reg['name']}: its point is land the grid missed: one cell forced" if on_land(lon, lat) else
                                      f"region {reg['name']}: its point lies in open water, no land near: an island was made for it (check the spec)")
                elif free:
                    cell = min(free, key=lambda q: (grid.dist(q, want), q))
                    spec.notes.append(f"region {reg['name']}: its point's cell is taken or water, seeded {grid.dist(cell, want) / SQ3:.1f} cells away")
                else:
                    spec.notes.append(f"region {reg['name']}: an extra point has no free cell: dropped")
                    continue
            taken.add(cell); mine.append(cell)
        if not mine: raise SystemExit(f"region {reg['name']}: no cell for its seed")
        seeds.append(mine)
    # growth: the nearer seed first; the key never falls below 0.8 of the way over land (a bay is a barrier), and a
    # step across a mountain range or a river makes the way longer
    barriers = Barriers(spec, grid)
    heap = []
    for i, mine in enumerate(seeds):
        for s in mine: heapq.heappush(heap, (0.0, i, s, s, 0.0, 0.0))
    # land farther from every seed than `reach` stays inert (no region: the hinterland beyond the theatre). The
    # default: 3 times the radius of an average region (a disc of R cells holds about 3.63 R² cells); 0: no limit
    radius = math.sqrt(int(spec.options.get("landCells", TARGET_LAND)) / len(spec.regions) / 3.63)
    reach = float(spec.options.get("reach", 3.0 * radius)) * SQ3
    if spec.options.get("reachKm"): reach = float(spec.options["reachKm"]) / (grid.lon_step * grid.k * 111.3) * SQ3
    late = []                                                   # the steps `reach` stopped: taken up again for enclosed land
    def grow(limit, allowed=None):
        while heap:
            key, i, cell, seed, way, extra = heapq.heappop(heap)
            if cell in owner: continue
            owner[cell] = i
            w = spec.regions[i]["weight"]
            for nb in grid.neighbours(*cell):
                if nb in land and nb not in owner and (allowed is None or nb in allowed) and mine_too(nb, i):
                    e = extra + barriers.cost(cell, nb) * SQ3
                    k = max(key, (grid.dist(nb, seed) + e) / w, (0.8 * (way + SQ3) + e) / w)
                    item = (k, i, nb, seed, way + SQ3, e)
                    if limit and k * w > limit: late.append(item)
                    else: heapq.heappush(heap, item)
    grow(reach)
    # unreached land enclosed by regions (not at the window's edge), or a small patch: no hole in the map, it is shared out
    fill = set()
    for comp in components(grid, land - set(owner)):
        edge = any(c in (0, grid.cols - 1) or r in (0, grid.rows - 1) for c, r in comp)
        if not edge or len(comp) < 2 * radius * radius: fill.update(comp)
    if fill:
        for item in late:
            if item[2] in fill: heapq.heappush(heap, item)
        grow(0, fill)
    # land no region reached: an island joins the region nearest to it, a far one stays inert
    island = float(spec.options.get("island", 4.0)) * SQ3
    inert = set()
    base = dict(owner)
    for comp in components(grid, land - set(owner)):
        if any(nb in base for cell in comp for nb in grid.neighbours(*cell)):
            inert.update(comp); continue                        # touches a region: cut off by `reach`, not an island
        best, bd = None, 1e18
        for cell in comp:
            for other, i in base.items():
                d = grid.dist(cell, other)
                if d < bd and mine_too(cell, i): best, bd = i, d
        if best is not None and bd <= island:
            for cell in comp: owner[cell] = best
        else:
            inert.update(comp)
    # a region left too small is topped up: by the water around it when that touches no other region (an island
    # drawn a little larger than life, so it can be seen and clicked), else by cells of its bigger neighbours
    least = int(spec.options.get("minCells", MIN_CELLS))
    for i, mine in enumerate(seeds):
        have = [c for c, o in owner.items() if o == i]
        before = len(have)
        while len(have) < least:
            sizes = {}
            for o in owner.values(): sizes[o] = sizes.get(o, 0) + 1
            ring = {nb for c in have for nb in grid.neighbours(*c) if nb not in have}
            water = [q for q in ring if q not in owner and q not in inert
                     and all(owner.get(n, i) == i for n in grid.neighbours(*q))]
            cand = [q for q in ring if q in inert] or water or \
                   [q for q in ring if q in owner and sizes[owner[q]] > 3 * least and q not in taken]
            if not cand: break
            pick = min(cand, key=lambda q: (grid.dist(q, mine[0]), q))
            inert.discard(pick); land.add(pick); owner[pick] = i; have.append(pick)
        if len(have) > before: spec.notes.append(f"region {spec.regions[i]['name']}: topped up from {before} to {len(have)} cells")
    return owner, seeds, inert


# === fitting ===
def fit(spec, grid, owner, seeds):
    """moves single border cells between regions until the cells agree with the spec's list of borders as far as
    they can: a listed land border should touch, an unlisted pair should not. A greedy search: a move is taken
    when it lowers  10 × (the gaps of listed borders, in cells) + (the shared cell edges of unlisted pairs);
    a region stays in one piece, keeps its seeds and at least 60 % of its cells. -> (moves, score before, after)"""
    if not spec.listed or spec.options.get("fit") is False: return 0, 0, 0
    want = spec.land - spec.blocked                         # must touch
    fine = spec.land | spec.sea | spec.blocked              # may touch
    fixed = {c for mine in seeds for c in mine}
    cells = [set() for _ in spec.regions]
    for c, i in owner.items(): cells[i].add(c)
    floor = [max(MIN_CELLS, int(0.6 * len(c))) for c in cells]

    def gap(pair):
        a, b = (cells[pair[0]], cells[pair[1]]) if len(cells[pair[0]]) < len(cells[pair[1]]) else (cells[pair[1]], cells[pair[0]])
        best = 1e9
        for p in a:
            for nb in grid.neighbours(*p):
                if nb in b: return 0.0
        for p in a:
            px, pz = grid.pos(*p)
            for q in b:
                qx, qz = grid.pos(*q)
                d = (px - qx) ** 2 + (pz - qz) ** 2
                if d < best: best = d
        return math.sqrt(best) / SQ3 - 1

    gaps = {pair: gap(pair) for pair in want}

    def closed_edges(cell, i):
        """the edges of `cell`, were it region i's, shared with regions i has no border with"""
        n = 0
        for nb in grid.neighbours(*cell):
            j = owner.get(nb)
            if j is not None and j != i and ((i, j) if i < j else (j, i)) not in fine: n += 1
        return n

    def whole(i, without):
        rest = cells[i] - {without}
        start = next(iter(rest))
        seen, queue = {start}, [start]
        for c in queue:
            for nb in grid.neighbours(*c):
                if nb in rest and nb not in seen: seen.add(nb); queue.append(nb)
        return len(seen) == len(rest)

    def total():
        return 10 * sum(gaps.values()) + sum(closed_edges(c, i) for c, i in owner.items()) / 2

    before, moves = total(), 0
    for sweep in range(int(spec.options.get("fitSweeps", 14))):
        changed = 0
        for cell in sorted(owner):
            a = owner[cell]
            if cell in fixed or len(cells[a]) <= floor[a]: continue
            others = sorted({owner[nb] for nb in grid.neighbours(*cell) if nb in owner and owner[nb] != a})
            if spec.outlines or spec.rounds: others = [b for b in others if spec.regions[b]["outline"] == spec.regions[a]["outline"]]
            best = None
            for b in others:
                gain = closed_edges(cell, a) - closed_edges(cell, b)
                touched = [pair for pair in want if a in pair or b in pair]
                if gain <= 0 and not any(gaps[pair] > 0 for pair in touched): continue
                if not whole(a, cell): break
                owner[cell] = b; cells[a].discard(cell); cells[b].add(cell)
                new = {pair: gap(pair) for pair in touched}
                gain += 10 * sum(gaps[pair] - new[pair] for pair in touched)
                owner[cell] = a; cells[b].discard(cell); cells[a].add(cell)
                if gain > 1e-9 and (best is None or gain > best[0]): best = (gain, b, new)
            if best:
                _, b, new = best
                owner[cell] = b; cells[a].discard(cell); cells[b].add(cell); gaps.update(new)
                changed += 1
        moves += changed
        if not changed: break
    return moves, before, total()


# === borders ===
def borders(spec, grid, owner):
    """-> (adj, touching {pair: shared cell edges}).
    listed (the spec lists its land borders, so it lists all): adj = the listed borders and crossings − blocked;
    derived (a spec with sea crossings only): adj = touching + crossings − blocked"""
    touching = {}
    for cell, i in owner.items():
        for nb in grid.neighbours(*cell):
            j = owner.get(nb)
            if j is not None and j > i: touching[(i, j)] = touching.get((i, j), 0) + 1
    if spec.listed: adj = (spec.sea | spec.land) - spec.blocked
    else: adj = (set(touching) | spec.sea | spec.land) - spec.blocked
    for pair in sorted(spec.blocked - set(touching)):
        spec.notes.append(f"blocked border {spec.pair_name(pair)}: the regions do not touch anyway")
    for pair in sorted(spec.land - set(touching)):
        spec.notes.append(f"border {spec.pair_name(pair)}: listed as a land border but the cells do not touch: kept, shown as a crossing")
    return adj, touching


def reachable(n, adj, start=0):
    near = [[] for _ in range(n)]
    for a, b in adj: near[a].append(b); near[b].append(a)
    seen, queue = {start}, [start]
    for a in queue:
        for b in near[a]:
            if b not in seen: seen.add(b); queue.append(b)
    return seen


def repair(spec, grid, owner, adj, touching):
    """an unreachable part of the map gets one border: a touching pair first, else its nearest pair of coasts
    (never a blocked border)"""
    n = len(spec.regions)
    by = [[] for _ in range(n)]
    for cell, i in owner.items(): by[i].append(cell)
    while True:
        seen = reachable(n, adj)
        if len(seen) == n: break
        best = None
        for a in seen:
            for b in set(range(n)) - seen:
                pair = tuple(sorted((a, b)))
                if pair in spec.blocked or not by[a] or not by[b]: continue
                d = -touching[pair] if pair in touching else min(grid.dist(p, q) for p in by[a] for q in by[b])
                if best is None or d < best[0]: best = (d, pair)
        if best is None: break
        adj.add(best[1])
        spec.notes.append(f"REPAIR: {spec.pair_name(best[1])} was added as a border "
                          + (f"({-best[0]} shared cell edges)" if best[0] < 0 else f"({best[0] / SQ3:.1f} cells of water)")
                          + ": without it part of the map was unreachable")


# === checks ===
def check(spec, grid, owner, adj, touching, land_count):
    """-> the failed checks (errors) and the remarks (warnings)"""
    n = len(spec.regions)
    errors, warnings = [], []
    sizes = [0] * n
    for i in owner.values(): sizes[i] += 1
    for i, s in enumerate(sizes):
        if s == 0: errors.append(f"region {spec.regions[i]['name']} has no cells")
    if len(reachable(n, adj)) != n: errors.append("the border graph is not connected")
    most = 3600 if len(spec.regions) > 60 else LAND_MAX                 # a great map needs more ground
    if not LAND_MIN <= land_count <= most: warnings.append(f"{land_count} land cells: outside {LAND_MIN}–{most}")
    med = sorted(sizes)[n // 2]
    for i, s in enumerate(sizes):
        if 0 < s < max(MIN_CELLS, med / 6): warnings.append(f"region {spec.regions[i]['name']} is small: {s} cells (median {med})")
        if s > 4 * med: warnings.append(f"region {spec.regions[i]['name']} is large: {s} cells (median {med})")
    deg = [0] * n
    for a, b in adj: deg[a] += 1; deg[b] += 1
    for i, d in enumerate(deg):
        if d == 1: warnings.append(f"region {spec.regions[i]['name']} has one border only")
        if d > 8: warnings.append(f"region {spec.regions[i]['name']} has {d} borders")
    for gi, g in enumerate(spec.groups):
        members = [i for i, r in enumerate(spec.regions) if r["cont"] == gi]
        if not members: errors.append(f"group {g['name']} has no regions"); continue
        inner = {p for p in adj if p[0] in members and p[1] in members}
        near = {m: [] for m in members}
        for a, b in inner: near[a].append(b); near[b].append(a)
        seen, queue = {members[0]}, [members[0]]
        for a in queue:
            for b in near[a]:
                if b not in seen: seen.add(b); queue.append(b)
        if len(seen) != len(members) and not g["split"]:
            warnings.append(f"group {g['name']} is not in one piece: " + ", ".join(spec.regions[m]["name"] for m in members if m not in seen) + " apart")
    # each region's own cells in one piece (an island part is fine, a far part is worth a look)
    for i in range(n):
        parts = components(grid, {c for c, o in owner.items() if o == i})
        if len(parts) > 1 and sum(len(p) for p in sorted(parts, key=len)[:-1]) > 0.4 * sizes[i]:
            warnings.append(f"region {spec.regions[i]['name']} lies in {len(parts)} pieces")
    if spec.sides:
        for r in spec.regions:
            if r["holder"] is not None and str(r["holder"]) not in spec.sid:
                errors.append(f"region {r['name']}: holder {r['holder']!r} is no side")
        if sum(1 for s in spec.sides if s["human"]) != 1: warnings.append("the sides do not name exactly one human side")
    return errors, warnings, sizes


# === features ===
def clip_lines(lines, window, step):
    """the parts of polylines inside the window, thinned to one point per `step` degrees"""
    west, south, east, north = window
    out = []
    for line in lines:
        cur = []
        for p in line:
            x, y = p[0], p[1]
            if west <= x <= east and south <= y <= north:
                if not cur or math.hypot(x - cur[-1][0], y - cur[-1][1]) >= step: cur.append([round(x, 3), round(y, 3)])
            else:
                if len(cur) > 1: out.append(cur)
                cur = []
        if len(cur) > 1: out.append(cur)
    return out


def features(spec, grid, owner):
    """what the view draws on top of the terrain, in the shape its drawer reads (world units as game.js cellPos):
      rivers:    [{name, points: [[x, z]], lonlat: [[lon, lat]]}]   one entry per stretch of a river
      mountains: [{name, points, lonlat}]
      cities:    [{name, x, z, lon, lat, terr, kind: 'city' | 'fort'}]
      marks:     [{kind, name, x, z, lon, lat, terr}]               battles and whatever else the spec places
    A river is the spec's own course; with no points given, Natural Earth's river of that name (or `ne: [names]`)."""
    out = {"rivers": [], "mountains": [], "cities": [], "marks": []}

    def world(lon, lat):
        return [round(SQ3 * ((lon - grid.lon0) / grid.lon_step - 0.5), 2), round(1.5 * ((grid.lat_top - lat) / grid.lat_step - 0.5), 2)]

    def line(pts, extra, name):
        ll = [[round(float(p[0]), 3), round(float(p[1]), 3)] for p in pts]
        return {"name": name, "points": [world(*p) for p in ll], "lonlat": ll, **extra}

    def terr_at(lon, lat):
        cell = grid.cell_at(lon, lat)
        if cell in owner: return owner[cell]
        near = [(grid.dist(cell, q), i) for q, i in owner.items() if grid.dist(cell, q) <= 2.1 * SQ3]
        return min(near)[1] if near else None

    for m in spec.features:
        kind, name = str(m.get("type", "mark")), str(m.get("name", ""))
        extra = {k: v for k, v in m.items() if k not in ("type", "name", "lon", "lat", "points", "path", "ne", "x", "z", "kind") and isinstance(v, (str, int, float, bool))}
        pts = first(m, "points", "path")
        if kind.startswith(("river", "fluss")):
            lines = [pts] if pts else []
            if not lines:
                names = {n.lower() for n in [name, name.split(" (")[0]] + list(m.get("ne", []))}
                for feat in geo("ne_50m_rivers_lake_centerlines"):
                    p, g = feat["properties"], feat["geometry"]
                    if not g or not ({str(p.get("name") or "").lower(), str(p.get("name_en") or "").lower()} & names): continue
                    lines += clip_lines([g["coordinates"]] if g["type"] == "LineString" else g["coordinates"], spec.window, 0.45 * grid.lon_step)
            out["rivers"] += [line(l, extra, name) for l in lines]
            if not lines: spec.notes.append(f"river {name}: no course in the spec and none of that name in Natural Earth 50m: not drawn")
        elif pts:
            (out["mountains"] if kind.startswith(("mountain", "gebirge", "range")) else out["marks"]).append(
                line(pts, extra if kind.startswith("mountain") else {"kind": kind, **extra}, name))
        elif "lon" in m and "lat" in m:
            lon, lat = float(m["lon"]), float(m["lat"])
            x, z = world(lon, lat)
            place = kind.startswith(("city", "stadt", "fort", "town", "capital"))
            item = {"name": name, "x": x, "z": z, "lon": lon, "lat": lat, "terr": terr_at(lon, lat), "kind": kind, **extra}
            (out["cities"] if place else out["marks"]).append(item)
            if item["terr"] is None: spec.notes.append(f"{kind} {name}: lies in the water, far from every region")
    return out


# === writing ===
SYMBOLS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*+=?!<>"


def ascii_map(cols, rows, owner, lake=(), inert=()):
    lines = []
    for r in range(rows):
        lines.append((" " if r & 1 else "") + "".join(
            SYMBOLS[owner[(c, r)] % len(SYMBOLS)] if (c, r) in owner else "~" if (c, r) in lake else "," if (c, r) in inert else "·"
            for c in range(cols)))
    return "\n".join(lines)


def flat(cells):
    return [v for c, r in sorted(cells, key=lambda q: (q[1], q[0])) for v in (c, r)]


def core_text(data):
    """the rules core's view of a map (core/src/lib.rs Map::parse): continents, territories, borders, and for a
    start position the sides and who holds what"""
    lines = ["# Generated by tools/build_map.py: do not edit by hand.",
             "# C <id> <bonus> <name> | T <id> <continent> <name> | A <a> <b>"]
    if data["sides"]: lines.append("# start position (optional): S <side> <name> | H <territory> <side> <armies>")
    lines += [f"C {i} {data['bonus'][i]} {n}" for i, n in enumerate(data["continents"])]
    lines += [f"T {i} {t['cont']} {t['name']}" for i, t in enumerate(data["terr"])]
    lines += [f"A {a} {b}" for a, b in data["adj"]]
    lines += [f"O {a} {b}" for a, b in data.get("oneway", [])] + [f"V {t} {n}" for t, n in data.get("toll", [])]
    lines += [f"S {i} {s['name']}" for i, s in enumerate(data["sides"])]
    lines += [f"H {h[0]} {h[1]} {h[2]}" for h in data["start"]]
    return "\n".join(lines) + "\n"


def write_status(result, out=None):
    """maps/status.json: per map what the last build made of it (for the site's System page): id, title, regions,
    borders, land cells, build time, checks passed, warnings"""
    path = (pathlib.Path(out) if out else MAPS) / "status.json"
    have = {m["id"]: m for m in json.load(open(path, encoding="utf-8"))["maps"]} if path.exists() else {}
    d = result["data"]
    have[d["id"]] = {
        "id": d["id"], "title": d["title"], "war": d["subtitle"], "dates": d["dates"], "grid": [d["cols"], d["rows"]],
        "landCells": sum(len(t["cells"]) // 2 for t in d["terr"]), "inertCells": len(d["inert"]) // 2, "regions": len(d["terr"]), "groups": len(d["continents"]),
        "borders": len(d["adj"]), "landBorders": len(d["adj"]) - len(d["sea"]), "seaBorders": len(d["sea"]), "sides": len(d["sides"]),
        "built": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "checksPassed": not result["errors"], "errors": result["errors"], "warnings": result["warnings"], "notes": result["notes"],
    }
    # what truly happened first, then the saga, then the invented wars
    order = ["weltkrieg", "mittelmeer", "mesopotamien", "nordamerika"]
    kind = lambda m: 2 if m["war"].startswith(("Ein erfunden", "Eine erfunden")) else 1 if "(Sage)" in m["war"] else 0
    # the world before all others, though its war never was: it is what most look for
    items = sorted(have.values(), key=lambda m: (m["id"] != "welt", kind(m), order.index(m["id"]) if m["id"] in order else 99, m["id"]))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"generator": "tools/build_map.py", "maps": items}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def write(data, source, out=None, rules=True):
    """content/scenarios/<id>/map.js (with the core's text as `rules`), core/data/<id>.txt, and the map's line in maps/list.js"""
    js = pathlib.Path(out) / f"{data['id']}.js" if out else SCENARIOS / data["id"] / "map.js"
    js.parent.mkdir(parents=True, exist_ok=True)
    text = core_text(data)
    if rules:
        data = {**data, "rules": text}
        txt = (pathlib.Path(out) if out else CORE) / f"{data['id']}.txt"
        txt.parent.mkdir(parents=True, exist_ok=True)
        txt.write_text(text, encoding="utf-8")
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    js.write_text(f"// Generated by tools/build_map.py from {source}: do not edit by hand.\n"
                  "// cells: flat [col, row, col, row, …]; adj: borders as pairs of territory ids (web/static/maps/README.md).\n"
                  "export const MAP = " + body + ";\n", encoding="utf-8")
    # list.js: every map built so far, in the order they are offered
    path = (pathlib.Path(out) if out else MAPS) / "list.js"
    have = {}
    if path.exists():
        t = path.read_text(encoding="utf-8")
        have = {m["id"]: m for m in json.loads(t[t.index("["):t.rindex("]") + 1])}
    have[data["id"]] = {"id": data["id"], "title": data["title"], "war": data["subtitle"], "dates": data["dates"],
                        "regions": len(data["terr"]), "sides": len([s for s in data["sides"] if not s.get("neutral")]),
                        **({"allies": [n for n in (sum(s.get("ally") == a for s in data["sides"]) for a in (1, 2, 3)) if n]} if any(s.get("ally") for s in data["sides"]) else {}),
                        "v": hashlib.sha1(body.encode()).hexdigest()[:8]}
    # what truly happened first, then the saga, then the invented wars
    order = ["weltkrieg", "mittelmeer", "mesopotamien", "nordamerika"]
    kind = lambda m: 2 if m["war"].startswith(("Ein erfunden", "Eine erfunden")) else 1 if "(Sage)" in m["war"] else 0
    items = sorted(have.values(), key=lambda m: (m["id"] != "welt", kind(m), order.index(m["id"]) if m["id"] in order else 99, m["id"]))
    path.write_text("// Generated by tools/build_map.py: the maps that exist, in the order they are offered (v: the map file's version).\n"
                    "export const LIST = [\n" + ",\n".join("  " + json.dumps(m, ensure_ascii=False) for m in items) + "\n];\n", encoding="utf-8")
    return js


def build(spec_path, out=None, quiet=False, drawn=None):
    """drawn (tools/build_fiction.py): {land: hit(lon, lat), source, more(grid, data): what else the map's file says}
    instead of the real earth"""
    spec = Spec(spec_path)
    say = (lambda *a: None) if quiet else print
    modern = set(MODERN_LAKES) | set(spec.options.get("skipLakes", []))
    keep = set(spec.options.get("keepLakes", []))
    land = drawn["land"] if drawn else Scan(rings_in(geo("ne_50m_land"), spec.window))
    lakes = Scan([], True) if drawn else Scan(rings_in(geo("ne_50m_lakes"), spec.window,
                          skip=lambda p: (p.get("name") in modern or "Reservoir" in (p.get("featurecla") or "")) and p.get("name") not in keep))
    grid, cells, lake, (owner, seeds, inert) = size_grid(spec, land, lakes, lambda lon, lat: land.hit(lon, lat) and not lakes.hit(lon, lat))
    fitted = fit(spec, grid, owner, seeds)
    adj, touching = borders(spec, grid, owner)
    repair(spec, grid, owner, adj, touching)
    errors, warnings, sizes = check(spec, grid, owner, adj, touching, len(owner))
    sea = sorted(p for p in adj if p not in touching)
    by = [[] for _ in spec.regions]
    for cell, i in owner.items(): by[i].append(cell)
    start = []
    if spec.sides:
        for i, r in enumerate(spec.regions):
            h = r["holder"] if r["holder"] is None else str(r["holder"])
            if h in spec.sid: start.append([i, spec.sid[h], max(1, int(r["strength"] or 1))])
    data = {
        "id": spec.id, "title": spec.title, "subtitle": spec.subtitle, "dates": spec.dates,
        "cols": grid.cols, "rows": grid.rows, "lon0": round(grid.lon0, 6), "latTop": round(grid.lat_top, 6),
        "lonStep": round(grid.lon_step, 6), "latStep": round(grid.lat_step, 6),
        "continents": [g["name"] for g in spec.groups], "bonus": [g["bonus"] for g in spec.groups],
        "colors": [COLOURS[i % len(COLOURS)] for i in range(len(spec.groups))],
        "terr": [{"key": r["key"], "name": r["name"], "cont": r["cont"], "cells": flat(by[i]), "seed": list(seeds[i][0])}
                 for i, r in enumerate(spec.regions)],
        "adj": [list(p) for p in sorted(adj)], "sea": [list(p) for p in sea],
        # touching cells with no border between them: blocked (the spec names the obstacle), closed (the spec lists no border)
        "blocked": [list(p) for p in sorted(spec.blocked & set(touching))],
        "closed": [list(p) for p in sorted(set(touching) - adj - spec.blocked)],
        "inert": flat(inert), "lakes": flat(lake),
        "sides": [{k: v for k, v in s.items() if v not in (None, "", False) or k == "human"} for s in spec.sides], "start": start,
        "player": next((i for i, s in enumerate(spec.sides) if s["human"]), 0),
        "features": features(spec, grid, owner),
    }
    if spec.rounds: import city; data["features"]["scenery"] = city.standing(spec, grid, owner, adj)
    js = None
    if drawn: data.update(drawn["more"](grid, data))
    if not errors:
        js = write(data, drawn["source"] if drawn else "the spec " + str(spec.path.relative_to(ROOT) if ROOT in spec.path.parents else spec.path.name)
                   + " and Natural Earth 50m (public domain)", out)
    say(ascii_map(grid.cols, grid.rows, owner, lake, inert))
    say(f"{spec.id}: grid {grid.cols} x {grid.rows}, {len(owner)} land cells in {len(spec.regions)} regions, {len(inert)} inert, {len(lake)} lake cells; "
        f"{len(adj)} borders ({len(adj) - len(sea)} land, {len(sea)} sea), {len(data['blocked'])} blocked; "
        f"{len(data['features']['rivers'])} river stretches, {len(data['features']['mountains'])} ranges, {len(data['features']['cities'])} cities and forts, {len(data['features']['marks'])} marks")
    for i, r in enumerate(spec.regions):
        near = sorted({b if a == i else a for a, b in adj if i in (a, b)})
        say(f"  {SYMBOLS[i % len(SYMBOLS)]} {r['name']} [{spec.groups[r['cont']]['name']}] {sizes[i]} cells"
            + (f", {r['holder']} {r['strength']}" if r["holder"] is not None else "")
            + " -> " + ", ".join(spec.regions[j]["name"] + ("~" if tuple(sorted((i, j))) not in touching else "") for j in near))
    extra = sorted(p for p in touching if p not in (spec.sea | spec.land | spec.blocked))
    if extra:
        say(("touching cells with no border, the spec lists none (" if spec.listed else "borders from touching cells that the spec does not list (")
            + str(len(extra)) + "; shared cell edges): " + "; ".join(f"{spec.pair_name(p)} ({touching[p]})" for p in extra))
    if fitted[0]: say(f"fitting: {fitted[0]} border cells moved, the mismatch score {fitted[1]:.0f} -> {fitted[2]:.0f}")
    for n in spec.notes: say("note:", n)
    for w in warnings: say("warning:", w)
    for e in errors: say("ERROR:", e)
    say(f"{spec.id}: " + ("FAILED, nothing written" if errors else f"ok ({len(warnings)} warnings) -> {js}"))
    result = {"id": spec.id, "errors": errors, "warnings": warnings, "notes": spec.notes, "data": data}
    write_status(result, out)
    return result


# === welt ===
def build_welt(out=None, quiet=False):
    """the world map as it is played (web/static/worldmap.js, tools/build_worldmap.py's output) in the shape of the
    others: the same cells and classic borders, no sides: a fictional war, its countries are dealt. It is read, not rasterised again: the old generator
    breaks ties between countries by Python's set order, so two runs differ by a few coast cells."""
    t = (ROOT / "web" / "static" / "worldmap.js").read_text(encoding="utf-8")
    W = json.loads(t[t.index("{"):t.rindex("}") + 1])
    grid = Grid((0, 0, 1, 1), W["cols"]); grid.rows = W["rows"]
    cells = {}
    for i, terr in enumerate(W["terr"]):
        for k in range(0, len(terr["cells"]), 2): cells[(terr["cells"][k], terr["cells"][k + 1])] = i
    adj = {tuple(sorted(p)) for p in W["adj"]}
    touching = set()
    for cell, i in cells.items():
        for nb in grid.neighbours(*cell):
            j = cells.get(nb)
            if j is not None and j != i: touching.add(tuple(sorted((i, j))))
    seeds = []
    for terr in W["terr"]:                                    # the cell nearest to the territory's middle
        own = [(terr["cells"][k], terr["cells"][k + 1]) for k in range(0, len(terr["cells"]), 2)]
        mx, mz = (sum(grid.pos(*c)[a] for c in own) / len(own) for a in (0, 1))
        seeds.append(min(own, key=lambda c: (grid.pos(*c)[0] - mx) ** 2 + (grid.pos(*c)[1] - mz) ** 2))
    data = {
        "id": "welt", "title": "Schlacht um die Kontinente", "subtitle": "Ein erfundener Krieg um die ganze Erde", "dates": "",
        "cols": W["cols"], "rows": W["rows"], "lon0": W["lon0"], "latTop": W["latTop"], "lonStep": W["lonStep"], "latStep": W["latStep"],
        "continents": W["continents"], "bonus": [5, 2, 5, 3, 7, 2], "colors": COLOURS[:6],
        "terr": [{"key": t["name"], "name": t["name"], "cont": t["cont"], "cells": t["cells"], "seed": list(seeds[i])} for i, t in enumerate(W["terr"])],
        "adj": [list(p) for p in sorted(adj)], "sea": [list(p) for p in sorted(adj - touching)],
        "blocked": [], "closed": [list(p) for p in sorted(touching - adj)],
        "inert": [], "lakes": [], "sides": [], "start": [], "player": 0, "features": {"rivers": [], "mountains": [], "cities": [], "marks": []},
    }
    js = write(data, "web/static/worldmap.js (tools/build_worldmap.py, Natural Earth 110m, public domain)", out, rules=False)
    if not quiet:
        print(ascii_map(W["cols"], W["rows"], cells))
        print(f"welt: grid {W['cols']} x {W['rows']}, {len(cells)} land cells in {len(W['terr'])} regions; {len(adj)} borders "
              f"({len(adj & touching)} land, {len(adj - touching)} sea) -> {js}")
    result = {"id": "welt", "errors": [], "warnings": [], "notes": [], "data": data}
    write_status(result, out)
    return result


# === main ===
def main(argv):
    out = None
    if "--out" in argv:
        i = argv.index("--out"); out = argv[i + 1]; argv = argv[:i] + argv[i + 2:]
    what = argv or ["welt"] + sorted(p.parent.name for p in SCENARIOS.glob("*/spec.json"))
    failed = False
    for w in what:
        if w == "welt": build_welt(out); continue
        path = pathlib.Path(w) if w.endswith(".json") else SCENARIOS / w / "spec.json"
        if not path.exists(): print(f"{w}: no spec at {path}"); failed = True; continue
        failed |= bool(build(path, out)["errors"])
    if not out: links()
    return 1 if failed else 0


def links():
    """a new scenario's map: its address /maps/<id>.js (tools/content.py)"""
    import subprocess
    subprocess.run([sys.executable, str(HERE / "content.py")], check=True)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
