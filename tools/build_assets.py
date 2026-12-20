#!/usr/bin/env python3
"""The game's graphic assets, painted by code. Every PNG under web/static/assets/ comes from here and from nothing else:
no file is read, every pixel is computed from noise and simple brush strokes below. Run it again to rebuild them all.

    python3 tools/build_assets.py            (standard library only, a few seconds, one thread)

    units.png     256 x 128    eight 64 px surface tiles for the models, near white with painted light (the model's
                               colour multiplies them): plate, cloth, masonry, track, planks, roof, skin, leaves
    fx.png        256 x 128    the effect sprites, 32 px cells: row 0 a fire flip-book (8 frames), row 1 a smoke
                               flip-book (8 frames), row 2 single sprites, row 3 cloud puffs
    shadow.png     64 x 64     the soft blob laid under every figure
    stone.png     256 x 256    the panels: mottled, pitted stone at a middle brightness, no joints (tiles)
    parchment.png 256 x 256    the paper of the dice panel and the end screen (tiles)
    cursor.png     32 x 32     the pointer
    icons.svg                  the shared symbols of game and site (an SVG sprite)

  how a tile is painted: a height field (grain + brush stamps: blades, pebbles, cracks, leaves) is lit from the top
  left into highlights and shadows ("painted light"), then multiplied onto a base colour that drifts a little.

=== tools ===  === ground ===  === model surfaces ===  === effects ===  === hud ===  === icons ===  === main ===
"""
import math, os, random, struct, zlib, colorsys

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'static', 'assets')

# === tools ===
def h2(x, y, seed=0):
    n = (x * 374761393 + y * 668265263 + seed * 2246822519) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffffffff) / 4294967296.0

def vnoise(x, y, period, seed=0):
    """value noise on a lattice that wraps after `period` cells (so the picture tiles)"""
    xi, yi = math.floor(x), math.floor(y); fx, fy = x - xi, y - yi
    u, v = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = h2(xi % period, yi % period, seed); b = h2((xi + 1) % period, yi % period, seed)
    c = h2(xi % period, (yi + 1) % period, seed); d = h2((xi + 1) % period, (yi + 1) % period, seed)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v

def fbm(x, y, period, seed=0, octaves=4):
    s = 0.0; amp = 0.5; tot = 0.0
    for o in range(octaves):
        s += amp * vnoise(x, y, period, seed + o * 17); tot += amp
        x *= 2; y *= 2; period *= 2; amp *= 0.5
    return s / tot

clamp = lambda v, a=0.0, b=1.0: a if v < a else b if v > b else v
lerp = lambda a, b, t: a + (b - a) * t
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(clamp((x - a) / (b - a)))
hsv = lambda h, s, v: colorsys.hsv_to_rgb(h / 360.0, s, v)

class Img:
    def __init__(self, w, h, fill=(0, 0, 0, 0)):
        self.w, self.h = w, h; self.px = [[list(fill) for _ in range(w)] for _ in range(h)]
    def paste(self, other, x0, y0):
        for y in range(other.h):
            for x in range(other.w): self.px[y0 + y][x0 + x] = list(other.px[y][x])
    def save(self, name):
        raw = bytearray()
        for row in self.px:
            raw.append(0)
            for p in row:
                for c in p: raw.append(int(clamp(c) * 255 + 0.5))
        def chunk(t, b): return struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b) & 0xffffffff)
        data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', self.w, self.h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')
        path = os.path.join(OUT, name)
        open(path, 'wb').write(data)
        print('%-14s %4d x %-4d %6d bytes' % (name, self.w, self.h, len(data)))

class Field:
    """a wrapping height field to stamp brush marks into"""
    def __init__(self, n): self.n = n; self.v = [[0.0] * n for _ in range(n)]
    def add(self, x, y, d):
        self.v[int(y) % self.n][int(x) % self.n] += d
    def line(self, x, y, ang, length, d, taper=True):
        for i in range(int(length)):
            self.add(x + math.cos(ang) * i, y + math.sin(ang) * i, d * ((1 - i / length) if taper else 1))
    def dome(self, x, y, r, d):
        for j in range(-int(r) - 1, int(r) + 2):
            for i in range(-int(r) - 1, int(r) + 2):
                q = 1 - (i * i + j * j) / (r * r)
                if q > 0: self.add(x + i, y + j, d * math.sqrt(q))
    def walk(self, x, y, ang, steps, d, wobble=0.6, rnd=random):
        for _ in range(steps):
            self.add(x, y, d); ang += (rnd.random() - 0.5) * wobble; x += math.cos(ang); y += math.sin(ang)
    def light(self, x, y):
        """the slope seen from the top left: > 0 a lit edge, < 0 a shaded one"""
        n = self.n
        return self.v[y][x] - self.v[(y + 1) % n][(x + 1) % n]

# === model surfaces ===
T = 64
def surface(seed, paint):
    """one 64 px tile, near white: paint(x, y, rnd) -> brightness 0..1 (or (r, g, b))"""
    rnd = random.Random(seed); img = Img(T, T)
    for y in range(T):
        for x in range(T):
            v = paint(x, y)
            img.px[y][x] = [v[0], v[1], v[2], 1.0] if isinstance(v, tuple) else [v, v, v, 1.0]
    return img

def build_units():
    rnd = random.Random(5)
    rivets = [(4, 4), (59, 4), (4, 59), (59, 59), (31, 4), (31, 59), (4, 31), (59, 31)]
    scratch = Field(T)
    for _ in range(18): scratch.walk(rnd.random() * T, rnd.random() * T, rnd.random() * 6.3, rnd.randint(4, 14), 1, 0.25, rnd)
    def plate(x, y):
        v = 0.84 + 0.08 * fbm(x / 16.0, y / 16.0, 4, 31, 3)
        e = min(x, y, T - 1 - x, T - 1 - y)
        if e == 0: v = 0.42                                           # the seam between two plates
        elif e == 1: v = 1.0 if (x == 1 or y == 1) else 0.62           # its lit and its shaded lip
        for rx, ry in rivets:
            d = math.hypot(x - rx, y - ry)
            if d < 2.2: v = 1.0 if (x - rx) + (y - ry) < 0 else 0.5
        if 20 < x < 44 and y in (22, 41): v *= 0.72                    # a hatch line
        if scratch.v[y][x]: v = min(1.0, v + 0.1)
        return clamp(v * (0.96 + 0.08 * h2(x, y, 9)))
    def cloth(x, y):
        fold = 0.5 + 0.5 * math.sin(x * 2 * math.pi / 21 + 1.5 * math.sin(y / 14.0))
        v = 0.72 + 0.24 * fold + 0.04 * ((x + y) % 2)                 # folds and a weave
        if y > 55: v *= 0.7 if y < 58 else 0.95                       # a hem
        if 28 < y < 34: v *= 0.62 if y in (29, 33) else 0.8            # a belt
        return clamp(v)
    def masonry(x, y):
        row = y // 11; off = 9 if row % 2 else 0; bx = (x + off) % 18; by = y % 11
        v = 0.78 + 0.14 * h2((x + off) // 18, row, 3) + 0.06 * (h2(x, y, 4) - 0.5)
        if bx == 0 or by == 0: v = 0.45                                # the joint
        elif bx == 1 or by == 1: v = min(1.0, v + 0.14)                # the stone's lit edge
        elif bx == 17 or by == 10: v *= 0.8
        return clamp(v)
    def track(x, y):
        v = 0.5 + 0.35 * (1 if y % 8 < 3 else 0) + 0.1 * (h2(x, y, 6) - 0.5)   # tread bars
        if y % 8 == 0: v = 1.0
        if x < 3 or x > 60: v *= 0.6
        return clamp(v)
    def planks(x, y):
        p = x // 13; v = 0.74 + 0.12 * h2(p, 0, 8) + 0.1 * math.sin((y + 20 * h2(p, 1, 8)) / (3.0 + 2 * h2(p, 2, 8)) + 3 * fbm(x / 8.0, y / 32.0, 8, 12, 2))
        if x % 13 == 0: v = 0.42
        elif x % 13 == 1: v = min(1.0, v + 0.12)
        if (x % 13 in (4, 9)) and y % 32 == 5: v = 0.4                 # nails
        return clamp(v)
    def roof(x, y):
        row = y // 8; bx = (x + (5 if row % 2 else 0)) % 10; by = y % 8
        v = 0.70 + 0.2 * (by / 8.0) + 0.08 * h2((x + (5 if row % 2 else 0)) // 10, row, 2)
        if by == 0: v = 0.5
        if bx == 0: v *= 0.72
        return clamp(v)
    def skin(x, y):
        return clamp(0.86 + 0.1 * fbm(x / 16.0, y / 16.0, 4, 3, 2) - 0.12 * smooth(40, 64, y))
    lf = Field(T); r2 = random.Random(8)
    for _ in range(90): lf.dome(r2.random() * T, r2.random() * T, r2.uniform(2, 4.5), r2.uniform(0.6, 1.4))
    def leaf(x, y):
        return clamp(0.74 + 0.5 * clamp(lf.light(x, y), -0.5, 0.5) + 0.12 * (h2(x, y, 5) - 0.5))
    out = Img(4 * T, 2 * T)
    for i, p in enumerate([plate, cloth, masonry, track, planks, roof, skin, leaf]):
        out.paste(surface(i, p), (i % 4) * T, (i // 4) * T)
    out.save('units.png')

# === effects ===
C = 32
def sprite(paint):
    img = Img(C, C)
    for y in range(C):
        for x in range(C):
            img.px[y][x] = list(paint((x + 0.5) / C * 2 - 1, (y + 0.5) / C * 2 - 1, x, y))
    return img

def fire_ramp(t):                                   # heat 0..1 -> colour: dark red, orange, yellow, white core
    if t < 0.33: return (lerp(0.25, 0.9, t / 0.33), lerp(0.0, 0.2, t / 0.33), 0.0)
    if t < 0.7: return (lerp(0.9, 1.0, (t - 0.33) / 0.37), lerp(0.2, 0.72, (t - 0.33) / 0.37), lerp(0.0, 0.1, (t - 0.33) / 0.37))
    return (1.0, lerp(0.72, 1.0, (t - 0.7) / 0.3), lerp(0.1, 0.85, (t - 0.7) / 0.3))

def build_fx():
    out = Img(8 * C, 4 * C)
    for fr in range(8):                              # row 0: a fireball that swells, tears and dies
        k = fr / 7.0
        def fire(u, v, x, y, k=k, fr=fr):
            n = fbm(x / 8.0 + 3 * fr * 0.11, y / 8.0 - fr * 0.3, 16, 40, 3)
            r = math.hypot(u, v * (1.0 + 0.25 * k) + 0.2 * k)          # it rises a little
            body = (0.55 + 0.4 * math.sin(min(1, k * 1.6) * math.pi / 2)) - r + (n - 0.5) * (0.5 + 0.9 * k)
            heat = clamp(body * 2.6) * (1 - k * k * 0.85)
            holes = smooth(0.25 + 0.5 * (1 - k), 0.0, n) * k               # it tears open as it ages
            heat = clamp(heat - holes)
            c = fire_ramp(heat)
            return (c[0], c[1], c[2], clamp(heat * 1.6))
        out.paste(sprite(fire), fr * C, 0)
    for fr in range(8):                              # row 1: smoke, thin and dark, then thick and pale, then gone
        k = fr / 7.0
        def smoke(u, v, x, y, k=k, fr=fr):
            n = fbm(x / 8.0 + fr * 0.21, y / 8.0 + fr * 0.13, 16, 60, 4)
            r = math.hypot(u, v)
            a = clamp((0.62 + 0.3 * k - r + (n - 0.5) * 0.9) * 2.2) * (0.35 + 0.65 * math.sin(k * math.pi) if k > 0.5 else 0.6 + 0.4 * k)
            shade = 0.45 + 0.4 * k + 0.35 * clamp((n - 0.5) * 2 - v * 0.5, -0.5, 0.5)   # lit from above
            return (shade, shade, shade * 1.02, a)
        out.paste(sprite(smoke), fr * C, C)
    def flash(u, v, x, y):                           # row 2: single sprites
        r = math.hypot(u, v); a = math.atan2(v, u)
        s = clamp(1 - r * (1.5 + 1.0 * math.cos(a * 4) ** 2)) + clamp(1 - r * 3)
        return (1.0, 0.95, 0.75, clamp(s))
    def spark(u, v, x, y):
        s = clamp(1 - abs(u) * 6) * clamp(1 - abs(v) * 1.2) + clamp(1 - math.hypot(u, v) * 3)
        return (1.0, 0.9, 0.6, clamp(s))
    def soft(u, v, x, y):
        return (1.0, 1.0, 1.0, smooth(1.0, 0.2, math.hypot(u, v)))
    def ring(u, v, x, y):
        r = math.hypot(u, v); return (1.0, 1.0, 1.0, clamp(1 - abs(r - 0.78) * 7) * (0.7 + 0.3 * fbm(x / 4.0, y / 4.0, 8, 5, 2)))
    def chunk(u, v, x, y):
        n = fbm(x / 6.0, y / 6.0, 8, 71, 2); a = 1.0 if abs(u) * 1.2 + abs(v) < 0.55 + (n - 0.5) * 0.5 else 0.0
        s = 0.55 + 0.45 * clamp(0.5 - (u + v) * 0.7)
        return (s, s * 0.9, s * 0.8, a)
    def chute(u, v, x, y):
        r = math.hypot(u, (v + 0.15) * 1.5)
        if v < 0.05 and r < 0.9:                                        # the canopy, gored
            gore = 0.78 + 0.22 * (1 if int((u + 1) * 3.5) % 2 else 0)
            return (gore, gore, gore * 0.97, 1.0)
        if 0.05 <= v < 0.75 and abs(abs(u) - (0.75 - v) * 1.05) < 0.07: return (0.25, 0.22, 0.2, 0.9)   # the lines
        if v >= 0.6 and abs(u) < 0.16: return (0.3, 0.26, 0.2, 1.0)    # the load
        return (0, 0, 0, 0)
    def dust(u, v, x, y):
        n = fbm(x / 8.0, y / 8.0, 16, 23, 3); return (1.0, 1.0, 1.0, clamp((0.75 - math.hypot(u, v) + (n - 0.5) * 0.8) * 2.0) * 0.9)
    def glow(u, v, x, y):
        r = math.hypot(u, v); return (1.0, 1.0, 1.0, clamp(1 - r) ** 2)
    for i, p in enumerate([flash, spark, soft, ring, chunk, chute, dust, glow]): out.paste(sprite(p), i * C, 2 * C)
    for i in range(8):                               # row 3: cloud puffs, flat lit from above
        def cloud(u, v, x, y, i=i):
            n = fbm(x / 8.0 + i * 3.7, y / 8.0 + i * 1.3, 16, 80 + i, 4)
            a = clamp((0.7 - math.hypot(u, v * 1.35) + (n - 0.5) * 1.0) * 2.0)
            s = 0.82 + 0.18 * clamp((n - 0.45) * 2.2 - v * 0.4)
            return (s, s, min(1.0, s * 1.03), a)
        out.paste(sprite(cloud), i * C, 3 * C)
    out.save('fx.png')

def build_shadow():
    n = 64; img = Img(n, n)
    for y in range(n):
        for x in range(n):
            r = math.hypot((x + 0.5) / n * 2 - 1, (y + 0.5) / n * 2 - 1)
            img.px[y][x] = [0, 0, 0, 0.46 * smooth(0.95, 0.5, r)]
    img.save('shadow.png')

# === hud ===
def build_stone():
    """the panels' stone: clearly stone (mottled, grained, pitted, lit from the top left) at a middle brightness, but
    without joints or cracks: text stands on it and nothing may cross a letter. Readability comes from the text
    (light colours with a dark edge), measured by tools/check_contrast.py."""
    n = 256; rnd = random.Random(21); f = Field(n)
    for y in range(n):
        for x in range(n): f.v[y][x] = 1.8 * fbm(x / 32.0, y / 32.0, 8, 33, 5) + 0.5 * (h2(x, y, 2) - 0.5)
    for _ in range(700): f.dome(rnd.random() * n, rnd.random() * n, rnd.uniform(0.8, 2.4), -0.45)      # pits
    img = Img(n, n)
    for y in range(n):
        for x in range(n):
            m = fbm(x / 64.0, y / 64.0, 4, 50, 4) - 0.5
            v = 0.36 + 0.11 * m + clamp(f.light(x, y) * 0.10, -0.07, 0.07) + 0.02 * (h2(x, y, 5) - 0.5)
            r, g, b = hsv(42 + 10 * m, 0.14, clamp(v))
            img.px[y][x] = [r, g, b, 1.0]
    img.save('stone.png')

def build_parchment():
    n = 256; img = Img(n, n)
    for y in range(n):
        for x in range(n):
            m = fbm(x / 64.0, y / 64.0, 4, 61, 4); fib = fbm(x / 4.0, y / 16.0, 64, 62, 2)
            v = 0.90 + 0.07 * (m - 0.5) + 0.03 * (fib - 0.5); stain = smooth(0.62, 0.8, fbm(x / 32.0, y / 32.0, 8, 63, 3))
            r, g, b = hsv(40 - 6 * stain, 0.20 + 0.08 * stain, clamp(v - 0.05 * stain))
            img.px[y][x] = [r, g, b, 1.0]
    img.save('parchment.png')

def build_cursor():
    n = 32; img = Img(n, n)
    def inside(x, y):                                # an arrow head with a short shaft, the tip at (2, 2)
        x -= 2; y -= 2
        if x < 0 or y < 0: return False
        if x <= 17 and y <= 17 and y <= x * 2.6 and x <= y * 2.6 and x + y <= 26: return True
        return abs(x - y) <= 3.2 and 9 <= (x + y) / 2 <= 19
    for y in range(n):
        for x in range(n):
            if inside(x, y):
                edge = not all(inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                lit = inside(x, y) and not inside(x - 1, y - 1)
                if edge and not lit: c = (0.16, 0.10, 0.03)
                elif lit: c = (1.0, 0.95, 0.72)
                else: c = hsv(44, 0.62, clamp(0.92 - 0.016 * (x + y)))
                img.px[y][x] = [c[0], c[1], c[2], 1.0]
            elif any(inside(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                img.px[y][x] = [0.08, 0.05, 0.02, 0.9]
    img.save('cursor.png')

# === icons ===
# the shared symbols of game and site, drawn here as paths on a 20 x 20 grid: <svg><use href="/assets/icons.svg#name"></use></svg>
ICONS = {
    'troops': 'M10 1 L11.6 12 H14 V14 H11 V19 H9 V14 H6 V12 H8.4 Z',                                                     # a sword
    'terr': 'M4 1 H6 V19 H4 Z M7 2 H17 L14 6 L17 10 H7 Z',                                                                # a flag
    'plus': 'M10 1 L18 4 V10 C18 15 14 18 10 19 C6 18 2 15 2 10 V4 Z M9 6 V9 H6 V11 H9 V14 H11 V11 H14 V9 H11 V6 Z',      # a shield with a plus
    'round': 'M10 2 A8 8 0 1 0 18 10 H16 A6 6 0 1 1 10 4 Z M10 0 L14 3 L10 6 Z M9 6 H11 V10 L14 12 L13 13.6 L9 11 Z',     # a clock
    'map': 'M10 1 L19 10 L10 19 L1 10 Z M10 5 L5 10 L10 15 L15 10 Z',                                                     # a diamond
    'rules': 'M4 2 H14 L17 5 V18 H4 Z M6 7 H15 V8.5 H6 Z M6 10.5 H15 V12 H6 Z M6 14 H12 V15.5 H6 Z',                       # a page
    'sound': 'M3 7 H7 L12 3 V17 L7 13 H3 Z M14 6 Q17 10 14 14 L13 13 Q15 10 13 7 Z',                                       # a speaker
    'gear': 'M8.6 1 H11.4 L12 3.6 L14.4 4.6 L16.6 3.2 L18.4 5.4 L17 7.6 L17.8 10 L20 10.8 V13 L17.6 13.4 L16.4 15.6 L17.4 17.8 L15 19 L13.2 17.4 L10.8 18 L10 20 L7.6 19.6 L7.4 17.2 L5.2 16 L3 17 L1.6 14.8 L3.2 13 L2.8 10.6 L0.8 9.4 L1.6 7 L4 7 L5.4 5 L4.6 2.8 L6.8 1.8 L8.2 3.4 Z M10 7 A3.5 3.5 0 1 0 10.01 7 Z',
    'keys': 'M1 5 H19 V15 H1 Z M3 7 V9 H5 V7 Z M7 7 V9 H9 V7 Z M11 7 V9 H13 V7 Z M15 7 V9 H17 V7 Z M5 11 V13 H15 V11 Z',   # a keyboard
    'live': 'M10 4 C5 4 2 10 2 10 C2 10 5 16 10 16 C15 16 18 10 18 10 C18 10 15 4 10 4 Z M10 7 A3 3 0 1 0 10.01 7 Z',      # an eye
    'replay': 'M10 3 A7 7 0 1 1 3.4 7.6 L5.2 8.4 A5 5 0 1 0 10 5 V8 L5 4.5 L10 1 Z',                                       # an arrow around
    'rank': 'M2 16 L3 6 L7 10 L10 4 L13 10 L17 6 L18 16 Z M2 17.5 H18 V19 H2 Z',                                           # a crown
    'squad': 'M6 3 A3 3 0 1 0 6.01 3 Z M14 3 A3 3 0 1 0 14.01 3 Z M1 18 C1 12 4 10 6 10 C8 10 10 12 10 14 C10 12 12 10 14 10 C16 10 19 12 19 18 Z',
    'coach': 'M10 1 L12.6 7 L19 7.6 L14.2 11.8 L15.6 18.2 L10 14.8 L4.4 18.2 L5.8 11.8 L1 7.6 L7.4 7 Z',                    # a star
    'system': 'M2 3 H18 V7 H2 Z M2 8.5 H18 V12.5 H2 Z M2 14 H18 V18 H2 Z M4 4.4 V5.6 H6 V4.4 Z M4 9.9 V11.1 H6 V9.9 Z M4 15.4 V16.6 H6 V15.4 Z',
    'ticket': 'M2 5 H18 V8 A2 2 0 0 0 18 12 V15 H2 V12 A2 2 0 0 0 2 8 Z M12 6 V8 H13 V6 Z M12 9 V11 H13 V9 Z M12 12 V14 H13 V12 Z',
    'min': 'M3 14 H17 V17 H3 Z',                                                                                           # minimise
    'chat': 'M2 3 H18 V14 H9 L5 18 V14 H2 Z',
    'card': 'M4 2 H16 V18 H4 Z M6 4 V16 H14 V4 Z M8 7 H12 V13 H8 Z',
    'ok': 'M3 10 L5.5 7.5 L8.5 10.5 L14.5 4.5 L17 7 L8.5 15.5 Z',
    'warn': 'M10 1 L19 18 H1 Z M9 7 H11 V12 H9 Z M9 14 H11 V16 H9 Z',
    'bad': 'M4 2 L10 8 L16 2 L18 4 L12 10 L18 16 L16 18 L10 12 L4 18 L2 16 L8 10 L2 4 Z',
}
def build_icons():
    out = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n' + ''.join(
        '  <symbol id="%s" viewBox="0 0 20 20"><path fill-rule="evenodd" d="%s"/></symbol>\n' % (k, d) for k, d in ICONS.items()) + '</svg>\n'
    open(os.path.join(OUT, 'icons.svg'), 'w').write(out)
    print('%-14s %d symbols %6d bytes' % ('icons.svg', len(ICONS), len(out)))

# === main ===
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    build_units(); build_fx(); build_shadow(); build_stone(); build_parchment(); build_cursor(); build_icons()
