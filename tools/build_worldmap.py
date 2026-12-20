#!/usr/bin/env python3
"""Builds web/static/worldmap.js: the real world on the game's hex grid, cut into the 42 classic territories.

  ne_110m_countries.geojson (Natural Earth, public domain)
      │  every hex centre (+ 6 points around it) -> the country under it
      ▼
  land cells ── continent (the country's, with overrides) ── territory: the country's own (COUNTRY), a rule
      │                                                        (RULES: big countries cut by lon/lat), else the
      ▼                                                        nearest seed of the continent
  worldmap.js: {cols, rows, lon0, latTop, lonStep, latStep, terr: [{name, cont, cells}], adj: [[a, b]]}
  core/data/worldmap.txt: the same continents, territories and borders for the rules core (no cells)

Run: python3 tools/build_worldmap.py   (prints an ASCII map and the cell count of every territory)
"""
import json, math, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "web" / "static" / "worldmap.js"
CORE = HERE.parent / "core" / "data" / "worldmap.txt"

# === grid ===
COLS, ROWS = 110, 48
LON0, LAT_TOP = -169.0, 78.0                  # the left edge: Alaska's west tip; Chukotka's east tip ends up on the right
LON_STEP = 360.0 / COLS
LAT_STEP = LON_STEP * 1.5 / math.sqrt(3)      # square degrees: a hex row is 1.5 high, a column sqrt(3) wide


def cell_lonlat(c, r):
    lon = LON0 + (c + 0.5 * (r & 1) + 0.5) * LON_STEP
    return (lon - 360 if lon > 180 else lon), LAT_TOP - (r + 0.5) * LAT_STEP


# === territories ===  (name, continent, seeds [(lon, lat)])
CONTINENTS = ["Nordamerika", "Südamerika", "Europa", "Afrika", "Asien", "Australien"]
NA, SA, EU, AF, AS, AU = range(6)
TERR = [
    ("Alaska", NA, [(-152, 64)]), ("Nordwest-Territorium", NA, [(-115, 66), (-90, 70)]), ("Grönland", NA, [(-42, 72)]),
    ("Alberta", NA, [(-118, 55)]), ("Ontario", NA, [(-90, 52)]), ("Québec", NA, [(-70, 52)]),
    ("Weststaaten", NA, [(-113, 40)]), ("Oststaaten", NA, [(-84, 37)]), ("Mittelamerika", NA, [(-100, 22), (-85, 13)]),
    ("Venezuela", SA, [(-67, 6)]), ("Peru", SA, [(-74, -10)]), ("Brasilien", SA, [(-50, -10)]), ("Argentinien", SA, [(-66, -36)]),
    ("Island", EU, [(-19, 65)]), ("Skandinavien", EU, [(16, 63)]), ("Großbritannien", EU, [(-3, 54)]),
    ("Nordeuropa", EU, [(13, 51)]), ("Westeuropa", EU, [(-2, 43)]), ("Südeuropa", EU, [(18, 42)]), ("Ukraine", EU, [(38, 54)]),
    ("Nordafrika", AF, [(0, 22)]), ("Ägypten", AF, [(26, 27)]), ("Ostafrika", AF, [(38, 6)]), ("Kongo", AF, [(20, -3)]),
    ("Südafrika", AF, [(24, -24)]), ("Madagaskar", AF, [(47, -19)]),
    ("Ural", AS, [(66, 60)]), ("Sibirien", AS, [(90, 66)]), ("Jakutien", AS, [(125, 67)]), ("Kamtschatka", AS, [(160, 63), (138, 52)]),
    ("Irkutsk", AS, [(108, 55)]), ("Mongolei", AS, [(104, 46)]), ("Japan", AS, [(138, 37)]), ("Afghanistan", AS, [(66, 42)]),
    ("China", AS, [(105, 33)]), ("Naher Osten", AS, [(45, 30)]), ("Indien", AS, [(78, 22)]), ("Siam", AS, [(102, 16)]),
    ("Indonesien", AU, [(113, -2)]), ("Neuguinea", AU, [(142, -6)]), ("Westaustralien", AU, [(122, -25)]), ("Ostaustralien", AU, [(146, -27)]),
]
ID = {name: i for i, (name, _, _) in enumerate(TERR)}

# a country that is one territory (or part of one) as a whole: ADM0_A3 -> territory
COUNTRY = {}
for name, codes in {
    "Grönland": "GRL", "Island": "ISL", "Großbritannien": "GBR IRL", "Japan": "JPN", "Madagaskar": "MDG",
    "Mittelamerika": "MEX GTM BLZ SLV HND NIC CRI PAN CUB HTI DOM JAM BHS PRI TTO",
    "Venezuela": "VEN COL GUY SUR", "Peru": "PER ECU BOL", "Brasilien": "BRA", "Argentinien": "ARG CHL URY PRY FLK",
    "Skandinavien": "NOR SWE FIN", "Nordeuropa": "DEU POL DNK NLD BEL LUX CZE SVK AUT HUN CHE",
    "Westeuropa": "FRA ESP PRT", "Südeuropa": "ITA GRC SVN HRV BIH SRB MNE KOS ALB MKD BGR ROU",
    "Ukraine": "UKR BLR EST LVA LTU MDA",
    "Nordafrika": "MAR SAH DZA TUN MRT MLI NER TCD SEN GMB GNB GIN SLE LBR CIV GHA TGO BEN BFA NGA",
    "Ägypten": "EGY LBY", "Ostafrika": "SDN SDS ETH ERI DJI SOM SOL KEN UGA TZA RWA BDI",
    "Kongo": "COD COG GAB GNQ CMR CAF", "Südafrika": "ZAF NAM BWA ZWE MOZ ZMB MWI LSO SWZ AGO",
    "Mongolei": "MNG PRK KOR", "China": "CHN TWN", "Indien": "IND PAK BGD NPL BTN LKA",
    "Siam": "THA VNM LAO KHM MMR", "Afghanistan": "AFG KAZ UZB TKM KGZ TJK",
    "Naher Osten": "TUR SYR IRQ IRN SAU YEM OMN ARE QAT KWT JOR ISR PSX LBN GEO ARM AZE CYP CYN",
    "Indonesien": "IDN MYS BRN PHL TLS", "Neuguinea": "PNG SLB", "Ostaustralien": "NZL NCL VUT FJI",
}.items():
    for code in codes.split(): COUNTRY[code] = ID[name]


def rule(code, lon, lat):
    """the big countries, cut by longitude / latitude -> territory id, or None (the nearest seed decides)"""
    if code == "USA":
        if lat > 50 and lon < -129: return ID["Alaska"]
        if lat < 30 and lon < -150: return None                       # Hawaii: no territory
        return ID["Weststaaten"] if lon < -98 else ID["Oststaaten"]
    if code == "CAN":
        if lat > 60 and lon < -78 or lat > 63: return ID["Nordwest-Territorium"]
        return ID["Alberta"] if lon < -102 else ID["Ontario"] if lon < -79 else ID["Québec"]
    if code == "AUS": return ID["Westaustralien"] if lon < 134 else ID["Ostaustralien"]
    if code == "RUS":
        if 0 < lon < 58: return ID["Ukraine"]
        if 58 <= lon < 80: return ID["Ural"]
        if lon >= 140 or lon < 0: return ID["Kamtschatka"]
        if lat >= 62: return ID["Sibirien"] if lon < 105 else ID["Jakutien"]
        return ID["Sibirien"] if lon < 98 else ID["Irkutsk"] if lon < 120 else ID["Kamtschatka"]
    if code == "KAZ" and lon > 70 and lat > 45: return ID["Ural"]     # the Ural reaches China, as on the board
    if code == "CHN" and lon > 119 and lat > 40: return ID["Mongolei"]  # Manchuria: the board's Mongolia reaches the sea
    if code == "FRA" and lon < -40: return ID["Venezuela"]            # French Guiana
    return None


CONT_OF = {"North America": NA, "South America": SA, "Europe": EU, "Africa": AF, "Asia": AS, "Oceania": AU}

# === the classic board's borders ===
ADJ = """
Alaska: Nordwest-Territorium, Alberta, Kamtschatka
Nordwest-Territorium: Alberta, Ontario, Grönland
Grönland: Ontario, Québec, Island
Alberta: Ontario, Weststaaten
Ontario: Québec, Weststaaten, Oststaaten
Québec: Oststaaten
Weststaaten: Oststaaten, Mittelamerika
Oststaaten: Mittelamerika
Mittelamerika: Venezuela
Venezuela: Peru, Brasilien
Peru: Brasilien, Argentinien
Brasilien: Argentinien, Nordafrika
Island: Großbritannien, Skandinavien
Skandinavien: Großbritannien, Nordeuropa, Ukraine
Großbritannien: Nordeuropa, Westeuropa
Nordeuropa: Ukraine, Südeuropa, Westeuropa
Westeuropa: Südeuropa, Nordafrika
Südeuropa: Ukraine, Naher Osten, Ägypten, Nordafrika
Ukraine: Ural, Afghanistan, Naher Osten
Nordafrika: Ägypten, Ostafrika, Kongo
Ägypten: Ostafrika, Naher Osten
Ostafrika: Kongo, Südafrika, Madagaskar, Naher Osten
Kongo: Südafrika
Südafrika: Madagaskar
Ural: Sibirien, China, Afghanistan
Sibirien: Jakutien, Irkutsk, Mongolei, China
Jakutien: Irkutsk, Kamtschatka
Kamtschatka: Irkutsk, Mongolei, Japan
Irkutsk: Mongolei
Mongolei: Japan, China
Afghanistan: China, Indien, Naher Osten
China: Indien, Siam
Naher Osten: Indien
Indien: Siam
Siam: Indonesien
Indonesien: Neuguinea, Westaustralien
Neuguinea: Westaustralien, Ostaustralien
Westaustralien: Ostaustralien
"""


# === rasterising ===
def load_countries():
    out = []
    for f in json.load(open(HERE / "ne_110m_countries.geojson"))["features"]:
        p, g = f["properties"], f["geometry"]
        if p["CONTINENT"] not in CONT_OF: continue
        polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        for poly in polys:
            ring = poly[0]
            xs, ys = [q[0] for q in ring], [q[1] for q in ring]
            out.append((p["ADM0_A3"], CONT_OF[p["CONTINENT"]], (min(xs), min(ys), max(xs), max(ys)), poly))
    return out


def inside(ring, x, y):
    hit = False
    for i in range(len(ring) - 1):
        (x1, y1), (x2, y2) = ring[i][:2], ring[i + 1][:2]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: hit = not hit
    return hit


def country_at(countries, lon, lat):
    for code, cont, (x0, y0, x1, y1), poly in countries:
        if x0 <= lon <= x1 and y0 <= lat <= y1 and inside(poly[0], lon, lat) and not any(inside(h, lon, lat) for h in poly[1:]):
            return code, cont
    return None


def nearest(cont, lon, lat):
    best, bd = None, 1e9
    for i, (_, c, seeds) in enumerate(TERR):
        if c != cont: continue
        for sx, sy in seeds:
            dx = (lon - sx + 180) % 360 - 180
            d = (dx * math.cos(math.radians((lat + sy) / 2))) ** 2 + (lat - sy) ** 2
            if d < bd: best, bd = i, d
    return best


def build():
    countries = load_countries()
    cells = {}
    for r in range(ROWS):
        for c in range(COLS):
            lon, lat = cell_lonlat(c, r)
            # the centre and six points around it: a cell is land when the centre or three of the others are
            pts = [(lon, lat)] + [(lon + 0.38 * LON_STEP * math.cos(a * math.pi / 3), lat + 0.38 * LAT_STEP * 1.15 * math.sin(a * math.pi / 3)) for a in range(6)]
            hits = [h for h in (country_at(countries, x, y) for x, y in pts) if h]
            centre = country_at(countries, lon, lat)
            if not centre and len(hits) < 3: continue
            code, cont = centre or max(set(hits), key=hits.count)
            if code == "RUS": cont = EU if 0 < lon < 58 else AS
            if code in ("IDN", "MYS", "BRN", "PHL", "TLS"): cont = AU
            if code == "FRA" and lon < -40: cont = SA
            t = rule(code, lon, lat)
            if t is None: t = COUNTRY.get(code)
            if t is None and code == "USA": continue
            if t is None: t = nearest(cont, lon, lat)
            cells[(c, r)] = t
    # a territory the grid missed (a small island) gets the cell under its first seed
    for i, (name, _, seeds) in enumerate(TERR):
        if i in cells.values(): continue
        sx, sy = seeds[0]
        c, r = min(((c, r) for r in range(ROWS) for c in range(COLS)),
                   key=lambda cr: (cell_lonlat(*cr)[0] - sx) ** 2 + (cell_lonlat(*cr)[1] - sy) ** 2)
        cells[(c, r)] = i
        print(f"forced a cell for {name}", file=sys.stderr)
    return cells


def main():
    cells = build()
    by = [[] for _ in TERR]
    for (c, r), t in sorted(cells.items(), key=lambda kv: (kv[0][1], kv[0][0])): by[t] += [c, r]
    adj = set()
    for line in ADJ.strip().splitlines():
        a, bs = line.split(": ")
        for b in bs.split(", "): adj.add(tuple(sorted((ID[a], ID[b]))))
    world = {"cols": COLS, "rows": ROWS, "lon0": LON0, "latTop": LAT_TOP, "lonStep": round(LON_STEP, 6), "latStep": round(LAT_STEP, 6),
             "continents": CONTINENTS,
             "terr": [{"name": n, "cont": c, "cells": by[i]} for i, (n, c, _) in enumerate(TERR)],
             "adj": sorted(adj)}
    OUT.write_text("// Generated by tools/build_worldmap.py from Natural Earth (public domain): do not edit by hand.\n"
                   "// cells: flat [col, row, col, row, …]; adj: the classic board's borders as pairs of territory ids.\n"
                   "export const WORLD = " + json.dumps(world, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    # the rules core's view of the map (core/, Rust and Python): no cells, only continents, territories and borders
    bonus = [5, 2, 5, 3, 7, 2]
    CORE.parent.mkdir(parents=True, exist_ok=True)
    CORE.write_text("# Generated by tools/build_worldmap.py: do not edit by hand.\n"
                    "# C <id> <bonus> <name> | T <id> <continent> <name> | A <a> <b>\n"
                    + "".join(f"C {i} {bonus[i]} {n}\n" for i, n in enumerate(CONTINENTS))
                    + "".join(f"T {i} {c} {n}\n" for i, (n, c, _) in enumerate(TERR))
                    + "".join(f"A {x} {y}\n" for x, y in sorted(adj)), encoding="utf-8")
    sym = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOP"
    for r in range(ROWS):
        print((" " if r & 1 else "") + "".join(sym[cells[(c, r)]] if (c, r) in cells else "·" for c in range(COLS)))
    print(len(cells), "land cells,", len(adj), "borders")
    for i, (n, _, _) in enumerate(TERR): print(f"  {sym[i]} {n}: {len(by[i]) // 2}")


if __name__ == "__main__":
    main()
