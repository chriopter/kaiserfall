"""What stands in the round cities of a historical map (build_map.py, a region's `city`): a ring wall with a gate to every
neighbour, towers, houses along it and the one building the city is known by. The middle stays free: the army stands there.

  standing(spec, grid, owner, adj) -> the map's features.scenery (web/static/gfx/scenery.js)
"""
import math, random, zlib

# style: the wall's stone, the towers' roof (None: battlements), the houses (roof None: flat), the landmark
STYLES = {
    "orient": dict(stone="#b99468", roof=None, roofs=[None], plaster=["#c9a77a", "#bd9868", "#d3b48a"], mark="ziggurat"),
    "aegypten": dict(stone="#cbb489", roof=None, roofs=[None], plaster=["#d9c49a", "#cfb587", "#e2d0ab"], mark="pylon"),
    "hatti": dict(stone="#948b7d", roof=None, roofs=[None], plaster=["#b7a78c", "#a89a80"], mark="pylon"),
    "hellas": dict(stone="#c4bba9", roof="#a4553a", roofs=["#a9583c", "#b5653f"], plaster=["#e4dccb", "#dacfb9"], mark="temple"),
    "rom": dict(stone="#b8ab98", roof="#9c4a33", roofs=["#a34f36", "#b0593c"], plaster=["#dfd0b4", "#d6c19c"], mark="temple"),
    "byzanz": dict(stone="#bda98c", roof="#9a5238", roofs=["#a4573c", "#b36343"], plaster=["#ddccaf", "#d2bd98"], mark="dome"),
    "persien": dict(stone="#c0a077", roof=None, roofs=[None, "#7f8f86"], plaster=["#d0b286", "#c5a475"], mark="palace"),
    "islam": dict(stone="#c6ad83", roof=None, roofs=[None], plaster=["#dcc8a2", "#d2ba90"], mark="dome"),
    "china": dict(stone="#9c8f7c", roof="#4d565c", roofs=["#515a60", "#5d6468"], plaster=["#cbb793", "#bca681"], mark="pagoda"),
    "indien": dict(stone="#b58862", roof=None, roofs=["#8c5a3c", "#a0683f"], plaster=["#d3a877", "#c4966a"], mark="stupa"),
    "abendland": dict(stone="#b3aa9a", roof="#56647a", roofs=["#9a4f3a", "#8c4634"], plaster=["#d9cdb4", "#cdbd9c"], mark="church"),
}
R2 = lambda v: round(v, 2)


def standing(spec, grid, owner, adj):
    out = []
    for c in spec.rounds:
        if c["style"] not in STYLES: raise SystemExit(f"city style {c['style']}: one of {', '.join(STYLES)}")
        s, (x, z), r, mine = STYLES[c["style"]], c["at"], c["r"], set(c["terr"]); g = random.Random(zlib.crc32(spec.regions[c["terr"][0]]["key"].encode()))
        def cell(px, pz):
            return min(((q, n) for n in (math.floor(pz / 1.5), math.floor(pz / 1.5) + 1) for q in (math.floor(px / 1.732 - .5 * (n & 1)), math.floor(px / 1.732 - .5 * (n & 1)) + 1)), key=lambda k: math.dist(grid.pos(*k), (px, pz)))
        at = lambda a, d: (x + math.cos(a) * d, z + math.sin(a) * d); home = lambda a, d: owner.get(cell(*at(a, d))) in mine
        # a gate where the road from a neighbour comes in: the middle of the stretch they share
        shared = {}
        for q, i in owner.items():
            if i not in mine: continue
            for nb in grid.neighbours(*q):
                j = owner.get(nb)
                if j is not None and j not in mine and tuple(sorted((i, j))) in adj:
                    (ax, az), (bx, bz) = grid.pos(*q), grid.pos(*nb); shared.setdefault(j, []).append(math.atan2((az + bz) / 2 - z, (ax + bx) / 2 - x))
        wall, gates = r - .62, []
        for j, A in sorted(shared.items(), key=lambda e: (-len(e[1]), e[0])):
            a = math.atan2(sum(map(math.sin, A)), sum(map(math.cos, A)))
            if all(abs(math.remainder(a - b, math.tau)) > 1.05 for b in gates) and home(a, wall): gates.append(a)
        gates = gates[:5 if len(mine) == 2 else 4]; half = 1.75 / wall              # the gatehouse's own width stays open
        for a in gates: px, pz = at(a, wall); out.append({"kind": "gate", "x": R2(px), "z": R2(pz), "yaw": round(math.atan2(math.cos(a), math.sin(a)), 2), "wide": 1.5, "high": 1.35, "stone": s["stone"], "roof": s["roof"]})
        n = 40; free = [home(k * math.tau / n, wall - .1) and home((k + 1) * math.tau / n, wall - .1) and all(abs(math.remainder((k + .5) * math.tau / n - b, math.tau)) > half for b in gates) for k in range(n)]
        k0 = next((k for k in range(n) if not free[k]), 0); run = []
        for k in range(k0, k0 + n + 1):
            if k < k0 + n and free[k % n]: run = run or [k]; run.append(k + 1); continue
            if len(run) > 1: out.append({"kind": "wall", "points": [[R2(v) for v in at(m * math.tau / n, wall)] for m in run], "high": 1.05, "thick": .5, "stone": s["stone"]})
            run = []
        for k in range(0, n, 5):
            a = k * math.tau / n
            if home(a, wall - .1) and all(abs(math.remainder(a - b, math.tau)) > half + .22 for b in gates): px, pz = at(a, wall); out.append({"kind": "tower", "x": R2(px), "z": R2(pz), "r": .52, "high": 1.75, "stone": s["stone"], **({"roof": s["roof"]} if s["roof"] else {})})
        # the landmark at the back, where no army hides it; in a great city beside the line between its halves
        dx, dz = c["dir"]; back = math.atan2(-abs(dx), dz if dx >= 0 else -dz) if len(mine) == 2 else -math.pi / 2; far = r * (.62 if len(mine) == 2 else .6); taken = []
        for a in (back, back + .5, back - .5, back + 1, back - 1, back + math.pi):
            if home(a, far) and home(a, far + .8): px, pz = at(a, far); out.append({"kind": s["mark"], "x": R2(px), "z": R2(pz), "yaw": 0, "size": 1.25 if len(mine) == 2 else 1, "stone": s["stone"]}); taken.append((px, pz, 1.75 if len(mine) == 2 else 1.4)); break
        seeds = [grid.pos(*grid.cell_at(*spec.regions[i]["pts"][0])) for i in c["terr"]]
        for d in (r - 1.62, r - 2.75) if len(mine) == 2 else (r - 1.62,):
            m = int(math.tau * d / 1.32)
            for k in range(m):
                a = k * math.tau / m + g.uniform(-.05, .05); px, pz = at(a, d + g.uniform(-.08, .08))
                if not home(a, d + .3) or any(math.dist((px, pz), t[:2]) < t[2] for t in taken) or any(abs(math.remainder(a - b, math.tau)) * d < .95 for b in gates) or any(math.dist((px, pz), q) < 2.3 for q in seeds): continue
                roof = g.choice(s["roofs"]); taken.append((px, pz, 1)); out.append({"kind": "house", "x": R2(px), "z": R2(pz), "yaw": round(math.atan2(math.cos(a), math.sin(a)), 2), "size": .85, "plaster": g.choice(s["plaster"]), **({"roof": roof} if roof else {"flat": True})})
    return out
