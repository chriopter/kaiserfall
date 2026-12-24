#!/usr/bin/env python3
"""The real land under and around the game's maps: content/scenarios/<id>/ground*.webp (/maps/ground/<id>*.webp), three small pictures per map. The rules know
nothing of them; the maps' cells stay as they are.

  Natural Earth 50m land and lakes (tools/ne_50m_*.geojson, public domain) ─┐
  NOAA ETOPO1 heights (cut-outs, not in the repo, public domain) ───────────┴─▶ <id>.webp       for gfx/terrain.js to build from
                                                                               <id>-nah.webp   the paint of the board, fine
                                                                               <id>-fern.webp  the world around it, to the haze

  <id>       R texels per world unit, the board's own raster   grey: height, 255 * sqrt(m / TOP)   alpha: how much is land
  <id>-nah   NEAR texels per unit, the same window             grey: light and shade of the relief (128: level ground)
  <id>-fern  FAR texels per unit, AROUND units more on each side alpha: the coast, 128 on the line, 0 / 255 half a unit
                                                                      (-fern: one unit) out at sea / inland
  Where a fort must stand and the real land is too narrow for it (Gibraltar, Panama, small islands), its own cells there
  are added to it. The whole earth has no -fern: nothing lies around it; islands far from every cell are left out.

Run (needs numpy, scipy and Pillow; the cut-outs: see HEIGHTS):
  docker run --rm --network none -v "$PWD":/app -v <dir with the .nc files>:/dem:ro -v <packages>:/py:ro -e PYTHONPATH=/py \\
      python:3.12-slim python /app/tools/build_ground.py /dem

=== heights === land === relief === build ===
"""
import json, math, pathlib, struct, sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

HERE = pathlib.Path(__file__).resolve().parent
SCENARIOS = HERE.parent / "content" / "scenarios"      # <id>/map.js in, <id>/ground.webp, ground-nah.webp, ground-fern.webp out
R, M, AROUND, SQ3 = 4, 14, 110, math.sqrt(3)
FAR = 6                              # texels per unit of the world around; 2 looked like blocks from close by
NEAR = {"welt": 12, "weltkrieg": 16, "mittelmeer": 16, "mesopotamien": 16, "nordamerika": 16, "kosovo": 16, "europa1939": 16, "vietnam": 16, "odyssee": 16, "polo": 16, "zhenghe": 16, "bauernkrieg": 16, "napoleon": 16, "dreissig": 16, "ibnbattuta": 16, "xuanzang": 16, "sezession": 16, "imjin": 16, "peloponnes": 16, "mongolen": 16, "emukrieg": 16, "kreuzzug": 16, "hammurabi": 16, "alexander": 16, "kadesch": 16, "streitende": 16, "reichskrise": 16, "maurya": 16, "heraclius": 16}

# whose cut-out of the heights a newer map reads (erde: the whole earth, coarser)
FROM = {"kosovo": "weltkrieg", "europa1939": "weltkrieg", "bauernkrieg": "weltkrieg", "dreissig": "weltkrieg", "napoleon": "weltkrieg", "odyssee": "mittelmeer", "peloponnes": "mittelmeer", "polo": "erde", "zhenghe": "erde", "ibnbattuta": "erde", "xuanzang": "erde", "sezession": "erde", "imjin": "erde", "mongolen": "erde", "emukrieg": "erde", "kreuzzug": "mesopotamien", "hammurabi": "mesopotamien", "alexander": "erde", "kadesch": "mesopotamien", "streitende": "erde", "reichskrise": "weltkrieg", "maurya": "erde", "heraclius": "erde"}

# === heights ===  https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.nc?altitude[(south):step:(north)][(west):step:(east)]
#   erde-west.nc -75 90 -180 0 step 3 · erde-ost.nc -75 90 0 180 step 3 · mittelmeer.nc 24 53 -18 34 step 1 ·
#   mesopotamien.nc 18 47 20 66 step 1 · nordamerika.nc 10 60 -104 -40 step 2 ·
#   weltkrieg.nc 22 68 -18 58 step 1
# the height that fills the scale (what is higher is cut), the smallest lake in square degrees
TOP = {"welt": 4600, "weltkrieg": 2600, "mittelmeer": 2600, "mesopotamien": 3000, "nordamerika": 1200, "kosovo": 2600, "europa1939": 2600, "vietnam": 2000, "odyssee": 2200, "polo": 4600, "zhenghe": 3000, "bauernkrieg": 2200, "napoleon": 2600, "dreissig": 2200, "ibnbattuta": 3600, "xuanzang": 5200, "sezession": 2600, "imjin": 2200, "peloponnes": 2200, "mongolen": 4600, "emukrieg": 700, "kreuzzug": 2600, "hammurabi": 3000, "alexander": 4600, "kadesch": 2600, "streitende": 3000, "reichskrise": 2600, "maurya": 4600, "heraclius": 4600}
LAKE = {"welt": 5, "weltkrieg": .3, "mittelmeer": .25, "mesopotamien": .25, "nordamerika": .4}
DAMMED = {"Lake Tharthar", "Razzaza Lake"}        # lakes of the 20th century that Natural Earth does not call reservoirs


def netcdf(path):
    """the little of NetCDF 3 that a griddap answer needs -> {name: array}"""
    b = path.read_bytes(); at = 4
    def word():
        nonlocal at
        at += 4; return struct.unpack(">i", b[at - 4:at])[0]
    def name():
        nonlocal at
        n = word(); s = b[at:at + n].decode(); at += -(-n // 4) * 4; return s
    size = {1: 1, 2: 1, 3: 2, 4: 4, 5: 4, 6: 8}
    def attrs():
        nonlocal at
        word()
        for _ in range(word()):
            name(); t = word(); n = word(); at += -(-n * size[t] // 4) * 4
    word(); word()
    dims = [(name(), word()) for _ in range(word())]
    attrs(); word()
    out = {}
    for _ in range(word()):
        v = name(); ids = [word() for _ in range(word())]; attrs(); t = word(); word(); start = word()
        shape = [dims[i][1] for i in ids]
        out[v] = np.frombuffer(b, {3: ">i2", 4: ">i4", 5: ">f4", 6: ">f8"}[t], int(np.prod(shape)), start).reshape(shape)
    return out


class Heights:
    def __init__(self, dem, name):
        parts = [netcdf(dem / f"{n}.nc") for n in (["erde-west", "erde-ost"] if name == "erde" else [name])]
        self.h = np.concatenate([np.maximum(0, p["altitude"].astype(np.float32)) for p in parts], 1)
        self.la, self.lo = parts[0]["latitude"], np.concatenate([p["longitude"] for p in parts]); self.turn = name == "erde"
        if self.turn and len(self.lo) > 1 and abs(self.lo[len(parts[0]["longitude"])] - self.lo[len(parts[0]["longitude"]) - 1]) < 1e-6:     # 0 degrees stands in both halves
            k = len(parts[0]["longitude"]); self.h = np.delete(self.h, k, 1); self.lo = np.delete(self.lo, k)

    def at(self, lon, lat):
        """smoothed to the texels' size, then read between the points"""
        step = self.la[1] - self.la[0]; blur = [abs(lat[1] - lat[0]) / step * .4, abs(lon[1] - lon[0]) / step * .4]
        h = nd.gaussian_filter(self.h, blur, mode=("nearest", "wrap" if self.turn else "nearest"))
        if self.turn: lon = (lon + 180) % 360 - 180
        y, x = np.meshgrid((lat - self.la[0]) / step, (lon - self.lo[0]) / step, indexing="ij")
        return nd.map_coordinates(h, [y, x], order=1, mode="nearest")


# === land ===
def polygons(name, keep=lambda p: True):
    for f in json.loads((HERE / name).read_text(encoding="utf-8"))["features"]:
        if not keep(f["properties"]): continue
        g = f["geometry"]
        yield from [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]


def area(ring): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))) / 2


class Window:
    """a piece of the board's plane: `margin` units around the grid, k texels per unit"""
    def __init__(self, m, margin, k):
        self.m, self.k, self.margin = m, k, margin
        self.w, self.h = (math.ceil((s + 2 * margin) * R) * k // R for s in (SQ3 * m["cols"], 1.5 * m["rows"]))
        self.x, self.z = (np.arange(self.w) + .5) / k - margin, (np.arange(self.h) + .5) / k - margin
        self.lon = m["lon0"] + (self.x / SQ3 + .5) * m["lonStep"]; self.lat = m["latTop"] - (self.z / 1.5 + .5) * m["latStep"]

    def land(self, layers=None, fine=2):
        """how much of each texel is land; layers: [(polygons, land or water)] painted one over the other, none: the real earth"""
        m, k = self.m, self.k * fine
        px = lambda q, t: ((((q[0] + t - m["lon0"]) / m["lonStep"] - .5) * SQ3 + self.margin) * k, (((m["latTop"] - q[1]) / m["latStep"] - .5) * 1.5 + self.margin) * k)
        im = Image.new("L", (self.w * fine, self.h * fine), 0); draw = ImageDraw.Draw(im)
        def fill(polys, on):
            for p in polys:
                for i, ring in enumerate(p):
                    for t in (-360, 0, 360): draw.polygon([px(q, t) for q in ring], fill=255 - on if i else on)
        for polys, on in layers if layers is not None else [(polygons("ne_50m_land.geojson"), 255), ([p for p in polygons("ne_50m_lakes.geojson", lambda p: p.get("featurecla") != "Reservoir" and p.get("name") not in DAMMED) if area(p[0]) >= LAKE.get(m["id"], .05)], 0)]: fill(polys, on)
        return np.asarray(im, np.float32).reshape(self.h, fine, self.w, fine).mean((1, 3)) / 255


def widen(win, land):
    """a little ground for every fort, and nothing that is too far from every cell of the whole earth"""
    m, k = win.m, win.k
    pos = lambda c, r: (SQ3 * (c + .5 * (r & 1)), 1.5 * r)
    of = [[pos(*t["cells"][i:i + 2]) for i in range(0, len(t["cells"]), 2)] for t in m["terr"]]
    S = min(2.3, max(1.1, math.sqrt(sum(map(len, of)) / len(of)) / 2.6))
    noise = nd.zoom(np.random.default_rng(7).random((win.h * 4 // k // 3 + 2, win.w * 4 // k // 3 + 2)).astype(np.float32), 3 * k / 4, order=3)[:win.h, :win.w] - .5
    out, poor = land.copy(), []
    for t, cells in zip(m["terr"], of):
        # the fort's place as terrain.js knows it: the cell nearest to the middle of all
        cx, cz = (sum(c[i] for c in cells) / len(cells) for i in (0, 1))
        x, z = min(cells, key=lambda c: (c[0] - cx) ** 2 + (c[1] - cz) ** 2); reach = int((S * 2 + 2) * k)
        a, b = int((z + win.margin) * k), int((x + win.margin) * k); box = np.s_[max(0, a - reach):a + reach, max(0, b - reach):b + reach]
        xs, zs = win.x[box[1]][None], win.z[box[0]][:, None]; d = np.hypot(xs - x, zs - z)
        part = land[box][d < S * .8].mean()
        if part > .9: continue
        poor.append(f"{t['name']} {part:.2f}")
        mine = np.zeros(d.shape, np.float32)
        for c in cells: mine = np.maximum(mine, np.hypot(xs - c[0], zs - c[1]) < 1.02)
        blob = nd.gaussian_filter(mine, .45 * k)
        out[box] = np.maximum(out[box], np.clip(np.minimum(blob - .45 + noise[box] * .3, (S * .95 - d) * .5 + noise[box] * .3) * 12 / k * 3 + .5, 0, 1))
    if m["id"] == "welt":
        seed = np.ones(land.shape, bool)
        for c in sum(of, []): seed[min(win.h - 1, int((c[1] + win.margin) * k)), min(win.w - 1, int((c[0] + win.margin) * k))] = False
        out[nd.distance_transform_edt(seed) > 3.2 * k] = 0
    # a strait or a bay that is closed now, or was too narrow for the raster, leaves a pool that looks like a hole: land
    pools, n = nd.label(out < .5); size = np.bincount(pools.ravel()); small = size < (1.5 if m["id"] == "welt" else .25) * k * k
    touched = np.zeros(n + 1, bool); touched[np.unique(pools[nd.binary_dilation(out > land + .3, iterations=2)])] = True
    fill = small | (touched & (size < 5 * k * k)); fill[0] = False; out[fill[pools]] = 1
    specks, n = nd.label(out >= .5); tiny = np.bincount(specks.ravel()) < (.16 if m["id"] == "welt" else .03) * k * k; tiny[0] = False
    out[nd.binary_dilation(tiny[specks], iterations=2) & ((specks == 0) | tiny[specks])] = 0                    # islets that would only be a speck of surf
    print("  widened for a fort (part of its ground that is real land):", ", ".join(poor))
    return out


def coast(land, k, band):
    """the signed distance to the shore, 128 on the line, `band` units to 0 and 255"""
    on = land >= .5
    d = np.where(on, nd.distance_transform_edt(on) - .5, .5 - nd.distance_transform_edt(~on))
    near = np.abs(d) < 1; d[near] = land[near] - .5                      # a texel on the line knows from its share of land where it runs
    return np.clip(127.5 + 127.5 * nd.gaussian_filter(d, .6) / k / band, 0, 255)


# === relief ===
def shade(h, land):
    """light from the north-west on the heights, the great forms and the small ones; the strength fits itself to the map"""
    out = np.zeros(h.shape, np.float32)
    for size, part in ((.5, .5), (2, .3), (6, .2)):
        g = nd.gaussian_filter(h, size); gz, gx = np.gradient(g); s = (gx + gz) * .7071        # rises to the south-east: turned to the light
        s /= np.percentile(np.abs(s[land > .5]), 90) + 1e-6
        out += part * s / np.sqrt(1 + .55 * s * s)
    return np.clip(128 + 84 * out, 8, 250)


def blend(light, wide, near):
    """towards the board's rim its light becomes the far picture's: nothing shows where the one ends"""
    y, x = np.meshgrid((near.z + M + AROUND) * FAR - .5, (near.x + M + AROUND) * FAR - .5, indexing="ij")
    rim = np.minimum(np.minimum(near.x - near.x[0], near.x[-1] - near.x)[None], np.minimum(near.z - near.z[0], near.z[-1] - near.z)[:, None])
    t = np.clip((rim - 5) / 8, 0, 1); t = t * t * (3 - 2 * t)
    return light * t + nd.map_coordinates(wide, [y, x], order=1) * (1 - t)


# === build ===
def save(name, grey, alpha, q):
    mid, _, part = name.partition("-"); f = SCENARIOS / mid / f"ground{'-' + part if part else ''}.webp"
    g, a = (Image.fromarray(np.round(v).astype(np.uint8)) for v in (grey, alpha))
    Image.merge("LA", [g, a]).convert("RGBA").save(f, "WEBP", quality=q, method=6, exact=True, alpha_quality=100)
    print("  ", f.relative_to(SCENARIOS), g.size, f.stat().st_size, "bytes")


def build(mid, dem):
    text = (SCENARIOS / mid / "map.js").read_text(encoding="utf-8")
    m = json.loads(text[text.index("export const MAP = ") + 19:].strip().rstrip(";")); print(mid)
    earth = Heights(dem, "erde"); own = earth if FROM.get(mid, mid) in ("welt", "erde") else Heights(dem, FROM.get(mid, mid))
    near = Window(m, M, NEAR[mid]); land = near_land = widen(near, near.land()); high = own.at(near.lon, near.lat); f = near.k // R
    small = lambda a: a.reshape(near.h // f, f, near.w // f, f).mean((1, 3))
    save(mid, np.sqrt(np.clip(small(high) / TOP[mid], 0, 1)) * 255, small(land) * 255, 70)
    light, line = shade(high * (land > 0), land), coast(land, near.k, .5)
    paint = lambda: save(mid + "-nah", np.where(nd.maximum_filter(land, 5) > 0, light, 128), line, 84)
    if mid == "welt": return paint()
    far = Window(m, M + AROUND, FAR); land = far.land(); high = earth.at(far.lon, np.clip(far.lat, -74, 89.9)); land[np.abs(far.lat) > 89.5] = 0
    wide = np.where(nd.maximum_filter(land, 5) > 0, shade(high * (land > 0), land), 128)
    save(mid + "-fern", wide, coast(land, FAR, 1), 82)
    light = blend(light, wide, near); land = near_land; paint()


if __name__ == "__main__":
    for mid in sys.argv[2:] or NEAR: build(mid, pathlib.Path(sys.argv[1]))
    import build_map; build_map.links()                  # a new map's pictures: their addresses (tools/content.py)
