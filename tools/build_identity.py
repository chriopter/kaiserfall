#!/usr/bin/env python3
"""The identity of Kaiserfall, drawn by code: the icon set, the emblem, the favicons,
the cursors, the key cap and the empty-state pictures. Everything is made here from polygons defined below; no file is
read, nothing is traced or taken from anywhere. Run it again to rebuild all of it.

    python3 tools/build_identity.py        (standard library only, about ten seconds, one thread)

  shapes: every drawing is a list of polygons on a 20 x 20 grid (icons) or a 64 x 64 grid (emblems), filled even-odd
          (a polygon inside another cuts a hole). Circles are polygons of 24 corners.
  style:  "chiselled gold": the shape three times: a dark copy shifted down-right (the cut's shadow), a light copy
          shifted up-left (its lit edge), the gold body on top. One light direction (top left) for everything.
  output  web/static/assets/
            icons/<name>.svg      every icon as its own file          icons.svg   the same as one sprite (<symbol id=name>)
            logo/emblem-{a,b,c}.svg   three directions for the emblem (b is the one in use: logo/emblem.svg)
            logo/emblem-light.svg, emblem-dark.svg   one colour    
            favicon.svg, favicon-{16,32,48,180,192,512}.png
            cursor-attack.png, cursor-move.png (cursor.png is the default pointer, tools/build_assets.py)
            keycap.svg            empty-rooms.svg, empty-tickets.svg, empty-training.svg, loading.svg
            README.md             the index of the asset folder

=== geometry ===  === raster ===  === icons ===  === emblem ===  === pictures ===  === main ===
"""
import math, os, struct, zlib

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'static', 'assets')
GOLD, LIGHT, DARK = '#e9c25a', '#fff3c4', '#2a1c05'

# === geometry ===
def P(*xy): return [(xy[i], xy[i + 1]) for i in range(0, len(xy), 2)]
def R(x, y, w, h): return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
def C(cx, cy, r, n=24): return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
def ARC(cx, cy, r, w, a0, a1, n=12):
    """a band of width w along a circle from angle a0 to a1 (degrees, clockwise from the right)"""
    a = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]
    return [(cx + (r + w / 2) * math.cos(t), cy + (r + w / 2) * math.sin(t)) for t in a] + [(cx + (r - w / 2) * math.cos(t), cy + (r - w / 2) * math.sin(t)) for t in reversed(a)]
def LINE(x0, y0, x1, y1, w):
    dx, dy = x1 - x0, y1 - y0; l = math.hypot(dx, dy) or 1; nx, ny = -dy / l * w / 2, dx / l * w / 2
    return [(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)]
def move(polys, dx, dy, k=1.0): return [[(x * k + dx, y * k + dy) for x, y in p] for p in polys]
def path(polys): return ' '.join('M' + ' L'.join('%.2f %.2f' % pt for pt in p) + ' Z' for p in polys)

def clockwise(p):
    a = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))
    return p if a > 0 else p[::-1]
def chiselled(polys, size, body=GOLD, light=LIGHT, dark=DARK, extra='', union=False):
    """the three layers of one drawing as SVG markup (its grid is `size` wide); union: overlapping strokes melt into one shape"""
    o = size / 40.0; rule = 'nonzero' if union else 'evenodd'
    if union: polys = [clockwise(p) for p in polys]
    return ('<path fill-rule="%s" fill="%s" d="%s"/><path fill-rule="%s" fill="%s" d="%s"/><path fill-rule="%s" fill="%s" d="%s"/>%s'
            % (rule, dark, path(move(polys, o, o)), rule, light, path(move(polys, -o * 0.7, -o * 0.7)), rule, body, path(polys), extra))
def svg(inner, size, w=None, h=None):
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %g %g" width="%g" height="%g">%s</svg>\n' % (size if w is None else w, size if h is None else h, size if w is None else w, size if h is None else h, inner)
def write(name, text):
    p = os.path.join(OUT, name); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w').write(text)

# === raster ===
def hexrgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
class Canvas:
    """a small software rasteriser: even-odd polygon fills with 4 x 4 samples per pixel, straight alpha"""
    def __init__(self, w, h): self.w, self.h = w, h; self.px = [[0.0, 0.0, 0.0, 0.0] for _ in range(w * h)]
    def fill(self, polys, color, alpha=1.0, k=1.0, dx=0.0, dy=0.0, union=False):
        """even-odd (a polygon inside another cuts a hole) or, with union, everything any polygon covers"""
        r, g, b = hexrgb(color) if isinstance(color, str) else color; SS = 4; cov = {}
        for sy in range(self.h * SS):
            y = (sy + 0.5) / SS; xs = []
            for p in polys:
                n = len(p)
                for i in range(n):
                    x0, y0 = p[i][0] * k + dx, p[i][1] * k + dy; x1, y1 = p[(i + 1) % n][0] * k + dx, p[(i + 1) % n][1] * k + dy
                    if (y0 <= y < y1) or (y1 <= y < y0): xs.append((x0 + (y - y0) * (x1 - x0) / (y1 - y0), 1 if y1 > y0 else -1))
            xs.sort()
            spans = []
            if union:
                wind = 0
                for i, (x, d) in enumerate(xs):
                    if wind == 0: start = x
                    wind += d
                    if wind == 0: spans.append((start, x))
            else: spans = [(xs[i][0], xs[i + 1][0]) for i in range(0, len(xs) - 1, 2)]
            for a, e in spans:
                a, e = max(0.0, a), min(float(self.w), e)
                if e <= a: continue
                row = (sy // SS) * self.w
                for sx in range(int(a * SS + 0.5), int(e * SS + 0.5)):
                    key = row + sx // SS; cov[key] = cov.get(key, 0) + 1
        for key, c in cov.items():
            a = alpha * min(1.0, c / float(SS * SS)); q = self.px[key]; na = a + q[3] * (1 - a)
            if na <= 0: continue
            q[0] = (r * a + q[0] * q[3] * (1 - a)) / na; q[1] = (g * a + q[1] * q[3] * (1 - a)) / na; q[2] = (b * a + q[2] * q[3] * (1 - a)) / na; q[3] = na
    def chisel(self, polys, k, dx, dy, body=GOLD, light=LIGHT, dark=DARK, grid=64, union=False):
        o = grid / 40.0 * k
        self.fill(polys, dark, 1, k, dx + o, dy + o, union); self.fill(polys, light, 1, k, dx - o * 0.7, dy - o * 0.7, union); self.fill(polys, body, 1, k, dx, dy, union)
    def save(self, name):
        raw = bytearray()
        for y in range(self.h):
            raw.append(0)
            for q in self.px[y * self.w:(y + 1) * self.w]: raw.extend(int(max(0.0, min(1.0, c)) * 255 + 0.5) for c in q)
        ch = lambda t, b: struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b) & 0xffffffff)
        data = b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', self.w, self.h, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(bytes(raw), 9)) + ch(b'IEND', b'')
        open(os.path.join(OUT, name), 'wb').write(data)
        print('%-22s %4d x %-4d %7d bytes' % (name, self.w, self.h, len(data)))

# === icons ===
# every icon on a 20 x 20 grid; one stroke weight of about 2; names stable: the site and the game refer to them
def die(n):
    pips = {1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]}[n]
    return [P(4, 2, 16, 2, 18, 4, 18, 16, 16, 18, 4, 18, 2, 16, 2, 4)] + [C(5.5 + 4.5 * (i % 3), 5.5 + 4.5 * (i // 3), 1.5, 12) for i in pips]
SPEAKER = P(2, 7, 6, 7, 11, 3, 11, 17, 6, 13, 2, 13)
CARD = [R(4, 1.5, 12, 17), R(5.8, 3.3, 8.4, 13.4)]
FLAG = [R(4, 1, 2, 18), P(7, 2, 17, 2, 14, 6, 17, 10, 7, 10)]
SWORD = P(10, 1, 11.6, 12, 14, 12, 14, 14, 11, 14, 11, 19, 9, 19, 9, 14, 6, 14, 6, 12, 8.4, 12)
EYE = [P(10, 4, 14.5, 5.5, 18, 10, 14.5, 14.5, 10, 16, 5.5, 14.5, 2, 10, 5.5, 5.5), C(10, 10, 3.4), C(10, 10, 1.5, 12)]
STAR = P(10, 1, 12.6, 7, 19, 7.6, 14.2, 11.8, 15.6, 18.2, 10, 14.8, 4.4, 18.2, 5.8, 11.8, 1, 7.6, 7.4, 7)
SHIELD = P(10, 1, 18, 4, 18, 10, 16, 15, 10, 19, 4, 15, 2, 10, 2, 4)
ICONS = {
    # armies
    'soldier': [C(10, 4.3, 2.7), P(5.5, 8, 14.5, 8, 15.5, 14, 12.6, 14, 12.6, 19, 10.7, 19, 10, 15.5, 9.3, 19, 7.4, 19, 7.4, 14, 4.5, 14), R(16, 5, 1.4, 11)],
    'gun': [C(7, 14, 4.6), C(7, 14, 2.4), P(4.5, 9.5, 18, 5, 18.8, 7.4, 6, 12), P(8, 15, 2, 18.6, 1, 17.2, 6.5, 13.5)],
    'tank': [P(2, 11, 18, 11, 19.5, 14, 17, 17.5, 3, 17.5, 0.5, 14), C(5, 14.3, 1.5, 12), C(10, 14.3, 1.5, 12), C(15, 14.3, 1.5, 12), P(5.5, 6.5, 12.5, 6.5, 13.5, 11, 4.5, 11), R(12.5, 7.6, 7, 1.6)],
    'bomber': [P(10, 1, 11.4, 6, 19, 10.4, 19, 12.2, 11.4, 10.8, 11, 16, 13.6, 17.8, 13.6, 19, 10, 18.2, 6.4, 19, 6.4, 17.8, 9, 16, 8.6, 10.8, 1, 12.2, 1, 10.4, 8.6, 6)],
    'strategic': [P(10, 1, 12.6, 5, 12.6, 12.5, 15.4, 17, 12, 16, 10, 19, 8, 16, 4.6, 17, 7.4, 12.5, 7.4, 5), C(10, 8, 1.6, 12)],
    # dice
    **{'die-%d' % n: die(n) for n in range(1, 7)},
    # cards
    'card': CARD + [R(8, 7, 4, 6)],
    'card-soldier': CARD + move([SWORD], 3.5, 3.4, 0.65),
    'card-rider': CARD + [ARC(10, 10.5, 3, 1.8, 160, 380), R(6.2, 11, 1.8, 3), R(12, 11, 1.8, 3)],
    'card-gun': CARD + [C(8.6, 12, 2.2, 14), LINE(8, 10.5, 13.5, 6.5, 1.8)],
    # the attack modes and the turn's actions
    'mode-once': die(1),
    'mode-5': [P(3, 3, 6.4, 3, 10, 13.5, 13.6, 3, 17, 3, 11.6, 17.5, 8.4, 17.5)],
    'mode-10': [LINE(4, 3, 16, 17, 3), LINE(16, 3, 4, 17, 3)],
    'mode-all': [P(1, 6, 6, 6, 6, 3, 11, 10, 6, 17, 6, 14, 1, 14), P(10, 3, 12.5, 3, 19, 10, 12.5, 17, 10, 17, 16, 10)],
    'mode-weaken': [P(10, 1, 18, 4, 18, 10, 16, 15, 10, 19, 4, 15, 2, 10, 2, 4), P(9, 1.4, 11.5, 7, 8.5, 10, 11.5, 13, 9.4, 18.6, 10.6, 18.6, 13.6, 13, 10.8, 10, 13.6, 7, 11, 1.4)],
    'movein': [P(1, 8, 9, 8, 9, 4.5, 15, 10, 9, 15.5, 9, 12, 1, 12), P(13, 2, 19, 2, 19, 18, 13, 18, 13, 16, 17, 16, 17, 4, 13, 4)],
    'place': [P(8, 1, 12, 1, 12, 8, 15.5, 8, 10, 14, 4.5, 8, 8, 8), R(2, 16, 16, 2.4)],
    'fortify': [P(1, 10, 6, 5, 6, 8.4, 14, 8.4, 14, 5, 19, 10, 14, 15, 14, 11.6, 6, 11.6, 6, 15)],
    'endphase': [P(3, 3, 6, 3, 12, 10, 6, 17, 3, 17, 9, 10), P(10, 3, 13, 3, 19, 10, 13, 17, 10, 17, 16, 10)],
    'turn': [P(5, 2.5, 17, 10, 5, 17.5)],
    'round': [C(10, 10, 8.5), C(10, 10, 6.4), P(9, 5, 11, 5, 11, 9.6, 14.6, 11.8, 13.6, 13.4, 9, 10.8)],
    'bonus': [SHIELD, P(9, 6, 11, 6, 11, 9, 14, 9, 14, 11, 11, 11, 11, 14, 9, 14, 9, 11, 6, 11, 6, 9, 9, 9)],
    'troops': [SWORD], 'terr': FLAG, 'plus': [SHIELD, P(9, 6, 11, 6, 11, 9, 14, 9, 14, 11, 11, 11, 11, 14, 9, 14, 9, 11, 6, 11, 6, 9, 9, 9)],
    'owner': [P(3, 3, 17, 3, 17, 17, 3, 17), R(5.4, 5.4, 9.2, 9.2), R(7.4, 7.4, 5.2, 5.2)],
    'chance': [C(5.5, 5.5, 3.2), C(5.5, 5.5, 1.3, 12), C(14.5, 14.5, 3.2), C(14.5, 14.5, 1.3, 12), LINE(15.5, 3, 4.5, 17, 2.2)],
    # maps and the story
    'map': [P(10, 1, 19, 10, 10, 19, 1, 10), P(10, 5, 15, 10, 10, 15, 5, 10)],
    'map-welt': [C(10, 10, 8.6), C(10, 10, 6.8), ARC(10, 10, 3.2, 1.4, 0, 360, 24), R(3, 9.3, 14, 1.4)],
    'map-weltkrieg': [P(3.5, 12, 4.4, 8.4, 6.8, 5.8, 10, 4.8, 13.2, 5.8, 15.6, 8.4, 16.5, 12), P(.8, 12.8, 19.2, 12.8, 17, 15.4, 3, 15.4)],
    'map-mittelmeer': [P(1, 11, 19, 11, 16, 16, 4, 16), R(9.2, 2, 1.6, 9), P(11, 3, 17, 9.5, 11, 9.5), ARC(4, 18, 1.6, 1, 180, 360, 8), ARC(10, 18, 1.6, 1, 180, 360, 8), ARC(16, 18, 1.6, 1, 180, 360, 8)],
    'map-mesopotamien': [R(1, 15, 18, 3.4), R(4, 11, 12, 4), R(7, 7, 6, 4), R(8.8, 3, 2.4, 4)],
    'map-nordamerika': [P(10, 1, 14.5, 7, 12.5, 7, 16.5, 12.5, 13.5, 12.5, 18, 17.5, 2, 17.5, 6.5, 12.5, 3.5, 12.5, 7.5, 7, 5.5, 7), R(9, 17.5, 2, 2)],
    'story': [P(3, 3, 14, 3, 17, 6, 17, 17, 6, 17, 3, 14), R(5.5, 7, 8, 1.5), R(5.5, 10, 9, 1.5), R(7.5, 13, 7, 1.5)],
    'rules': [P(4, 2, 14, 2, 17, 5, 17, 18, 4, 18), R(6, 7, 9, 1.5), R(6, 10.5, 9, 1.5), R(6, 14, 6, 1.5)],
    # sound
    'sound': [SPEAKER, ARC(11, 10, 4, 1.6, -50, 50, 8), ARC(11, 10, 7, 1.6, -45, 45, 8)],
    'sound-muted': [SPEAKER, LINE(13, 7, 19, 13, 1.8), LINE(19, 7, 13, 13, 1.8)],
    'sound-blocked': [SPEAKER, C(15.5, 10, 4), C(15.5, 10, 2.4), LINE(13.4, 12.2, 17.6, 7.8, 1.6)],
    'music': [C(6, 15, 3), C(15, 13, 3), R(7.4, 3.5, 1.6, 11.5), R(16.4, 2, 1.6, 11), P(7.4, 3.5, 18, 1.5, 18, 4.5, 7.4, 6.5)],
    # the interface
    'gear': [[(10 + (8.6 if i % 4 < 2 else 6.4) * math.cos(math.pi * i / 16 - 0.1), 10 + (8.6 if i % 4 < 2 else 6.4) * math.sin(math.pi * i / 16 - 0.1)) for i in range(32)], C(10, 10, 3)],
    'keys': [R(1, 5, 18, 10), R(3, 7, 2, 2), R(7, 7, 2, 2), R(11, 7, 2, 2), R(15, 7, 2, 2), R(5, 11, 10, 2)],
    'min': [R(3, 14, 14, 3)],
    'newgame': [P(3, 2, 17, 2, 17, 18, 10, 14.5, 3, 18), P(9, 5, 11, 5, 11, 7.5, 13.5, 7.5, 13.5, 9.5, 11, 9.5, 11, 12, 9, 12, 9, 9.5, 6.5, 9.5, 6.5, 7.5, 9, 7.5)],
    'menu': [R(2, 4, 16, 2.6), R(2, 8.7, 16, 2.6), R(2, 13.4, 16, 2.6)],
    'close': [LINE(4, 4, 16, 16, 3), LINE(16, 4, 4, 16, 3)],
    'back': [P(9, 3, 9, 7.5, 18, 7.5, 18, 12.5, 9, 12.5, 9, 17, 1.5, 10)],
    'warning': [P(10, 1, 19, 18, 1, 18), P(9, 7, 11, 7, 10.6, 12.5, 9.4, 12.5), C(10, 15, 1.1, 10)],
    'copy': [R(2, 2, 11, 12), R(3.8, 3.8, 7.4, 8.4), R(7, 6.5, 11, 12)],
    'link': [ARC(6.5, 10, 4, 2, 60, 300, 12), ARC(13.5, 10, 4, 2, 240, 480, 12), R(7, 9, 6, 2)],
    'chat': [P(2, 3, 18, 3, 18, 14, 9, 14, 5, 18, 5, 14, 2, 14)],
    'person': [C(10, 6, 3.7), P(2.5, 18.5, 3.4, 13.6, 6.6, 11.2, 13.4, 11.2, 16.6, 13.6, 17.5, 18.5)],
    'account': [C(6.5, 10, 4.6), C(6.5, 10, 2.2, 12), R(10.5, 9, 8.5, 2), R(15, 11, 1.8, 3), R(17.4, 11, 1.6, 2)],
    'decision': [P(10, 1, 19, 10, 10, 19, 1, 10), P(8, 6.4, 12, 6.4, 13, 8.6, 11, 11, 11, 12, 9, 12, 9, 10.2, 11, 8.2, 9.6, 8.2, 8.6, 9.4, 7.2, 8.4), C(10, 14.4, 1.1, 10)],
    # rooms, watching, the replay
    'room-live': [P(11, 1, 4, 11, 9, 11, 7, 19, 16, 8, 11, 8, 13, 1)],
    'room-turn': [R(1.5, 4, 17, 12), P(3.5, 6, 10, 11, 16.5, 6, 16.5, 7.8, 10, 12.8, 3.5, 7.8)],
    'room-ai': [R(3, 5, 14, 11), C(7, 10, 1.6, 12), C(13, 10, 1.6, 12), R(7, 13, 6, 1.2), R(9.2, 1.5, 1.6, 3.5), R(1, 8.5, 2, 4), R(17, 8.5, 2, 4)],
    'watch': EYE, 'live': EYE,
    'replay': [ARC(10, 10, 6.2, 2.2, -60, 215, 20), P(1.5, 4.5, 8.2, 5.4, 4.6, 11)],
    'play': [P(5, 2.5, 17, 10, 5, 17.5)], 'pause': [R(4, 3, 4.4, 14), R(11.6, 3, 4.4, 14)],
    'speed': [P(2, 3, 10, 10, 2, 17), P(10, 3, 18, 10, 10, 17)],
    'seek': [R(1, 9, 18, 2), C(12, 10, 3.4, 16)],
    # the site's pages
    'rank': [P(2, 16, 3, 6, 7, 10, 10, 4, 13, 10, 17, 6, 18, 16), R(2, 17.2, 16, 1.8)],
    'squad': [C(6, 5.5, 3, 14), C(14, 5.5, 3, 14), P(1, 18, 1.6, 12.5, 4, 10, 8, 10, 10, 12, 12, 10, 16, 10, 18.4, 12.5, 19, 18)],
    'coach': [STAR], 'arena': [LINE(3, 3, 17, 17, 2.4), LINE(17, 3, 3, 17, 2.4), LINE(2, 7, 7, 2, 2), LINE(13, 2, 18, 7, 2)],
    'system': [R(2, 3, 16, 4), R(2, 8.5, 16, 4), R(2, 14, 16, 4), R(4, 4.4, 2, 1.2), R(4, 9.9, 2, 1.2), R(4, 15.4, 2, 1.2)],
    'ticket': [P(2, 5, 18, 5, 18, 8, 16.6, 10, 18, 12, 18, 15, 2, 15, 2, 12, 3.4, 10, 2, 8), R(12, 6.4, 1, 2), R(12, 9.4, 1, 2), R(12, 12.4, 1, 1.4)],
    'cpu': [R(4.5, 4.5, 11, 11), R(7.5, 7.5, 5, 5)] + [R(6 + 3 * i, 1.5, 1.4, 3) for i in range(3)] + [R(6 + 3 * i, 15.5, 1.4, 3) for i in range(3)] + [R(1.5, 6 + 3 * i, 3, 1.4) for i in range(3)] + [R(15.5, 6 + 3 * i, 3, 1.4) for i in range(3)],
    'memory': [R(1, 6, 18, 7), R(3, 8, 3, 3), R(8.5, 8, 3, 3), R(14, 8, 3, 3)] + [R(2 + 3 * i, 13, 1.6, 2.6) for i in range(6)],
    'database': [P(3, 4, 5, 2, 15, 2, 17, 4, 17, 6.5, 3, 6.5), R(3, 8, 14, 3.6), P(3, 13, 17, 13, 17, 16, 15, 18, 5, 18, 3, 16)],
    'online': [ARC(10, 15, 3.2, 1.8, 215, 325, 8), ARC(10, 15, 6.6, 1.8, 215, 325, 10), ARC(10, 15, 10, 1.8, 215, 325, 12), C(10, 15, 1.5, 12)],
    'offline': [ARC(10, 15, 3.2, 1.8, 215, 325, 8), ARC(10, 15, 6.6, 1.8, 215, 325, 10), C(10, 15, 1.5, 12), LINE(3, 3, 17, 17, 2)],
    # notices and states
    'notice-taken': FLAG + [P(12, 12, 15.2, 12, 15.2, 15, 18, 15, 13.6, 19, 9.2, 15, 12, 15)],
    'notice-lost': FLAG + [LINE(8, 13, 18, 18.5, 2)],
    'notice-group': [STAR, C(10, 10.6, 2.2, 14)],
    'notice-out': [P(4, 9, 5.5, 4, 10, 2, 14.5, 4, 16, 9, 14, 13, 14, 17.5, 6, 17.5, 6, 13), C(7.6, 9, 1.7, 12), C(12.4, 9, 1.7, 12), R(9.3, 12.5, 1.4, 5)],
    'notice-turn': [C(10, 10, 8.6), C(10, 10, 6.8), P(8, 6, 14, 10, 8, 14)],
    'ok': [P(3, 10, 5.5, 7.5, 8.5, 10.5, 14.5, 4.5, 17, 7, 8.5, 15.5)], 'warn': [P(10, 1, 19, 18, 1, 18), P(9, 7, 11, 7, 10.6, 12.5, 9.4, 12.5), C(10, 15, 1.1, 10)],
    'bad': [LINE(4, 4, 16, 16, 3), LINE(16, 4, 4, 16, 3)],
}
DOTS = {'dot-ok': '#6fd36a', 'dot-warn': '#f2b23a', 'dot-bad': '#ff6b5a', 'dot-off': '#8d8778'}

def build_icons():
    sprite = ['<svg xmlns="http://www.w3.org/2000/svg">']
    for name, polys in ICONS.items():
        inner = chiselled(polys, 20)
        write('icons/%s.svg' % name, svg(inner, 20, 24, 24).replace('viewBox="0 0 24 24"', 'viewBox="0 0 20 20"'))
        sprite.append('<symbol id="%s" viewBox="0 0 20 20">%s</symbol>' % (name, inner))
    for name, col in DOTS.items():                    # the status dots keep their colour: it is their meaning
        inner = '<circle cx="10.5" cy="10.5" r="6.5" fill="%s"/><circle cx="10" cy="10" r="6.5" fill="%s"/><circle cx="8.2" cy="8" r="2" fill="#ffffff" opacity=".45"/>' % (DARK, col)
        write('icons/%s.svg' % name, svg(inner, 20, 24, 24).replace('viewBox="0 0 24 24"', 'viewBox="0 0 20 20"'))
        sprite.append('<symbol id="%s" viewBox="0 0 20 20">%s</symbol>' % (name, inner))
    write('icons.svg', '\n'.join(sprite) + '\n</svg>\n')
    write('icons.json', '[%s]\n' % ', '.join('"%s"' % n for n in list(ICONS) + list(DOTS)))
    print('icons: %d files, icons.svg, icons.json' % (len(ICONS) + len(DOTS)))

# === emblem ===
# three directions on a 64 x 64 grid
def bastion():                                        # A: a star fort seen from above, a keep in its middle
    pts = []
    for i in range(5):
        a = -math.pi / 2 + i * 2 * math.pi / 5
        pts += [(32 + 28 * math.cos(a), 32 + 28 * math.sin(a)), (32 + 13 * math.cos(a + math.pi / 5), 32 + 13 * math.sin(a + math.pi / 5))]
    inner = [(32 + (20 if i % 2 == 0 else 9.5) * math.cos(-math.pi / 2 + i * math.pi / 5), 32 + (20 if i % 2 == 0 else 9.5) * math.sin(-math.pi / 2 + i * math.pi / 5)) for i in range(10)]
    return [pts, inner, R(27.5, 27.5, 9, 9)]
def shield_wall():                                    # B: a shield whose top edge is a battlement, a gate in it
    top = [(8, 14), (8, 6), (16, 6), (16, 12), (24, 12), (24, 6), (40, 6), (40, 12), (48, 12), (48, 6), (56, 6), (56, 14)]
    body = top + [(56, 34), (50, 47), (32, 59), (14, 47), (8, 34)]
    gate = [(25, 46), (25, 31)] + [(32 + 7 * math.cos(math.pi + i * math.pi / 8), 31 + 7 * math.sin(math.pi + i * math.pi / 8)) for i in range(1, 8)] + [(39, 31), (39, 46), (32, 51)]
    return [body, gate, R(13.5, 19, 37, 3.2)]
def banner_tower():                                   # C: a tower with battlements on a rise, a banner flying from it
    tower = [(22, 56), (24, 26), (20, 26), (20, 16), (25, 16), (25, 20), (29.5, 20), (29.5, 16), (34.5, 16), (34.5, 20), (39, 20), (39, 16), (44, 16), (44, 26), (40, 26), (42, 56)]
    return [tower, R(29, 36, 6, 10), R(31, 3, 2.2, 13), P(33.2, 3.5, 52, 6.5, 44, 9.5, 52, 12.5, 33.2, 12.5), P(6, 60, 14, 55, 50, 55, 58, 60)]
EMBLEMS = {'a': bastion(), 'b': shield_wall(), 'c': banner_tower()}
USE = 'b'                                             # the recommended one: it still reads as "wall and shield" at 16 px

STONE_BG = '<rect width="64" height="64" rx="9" fill="#3b372f"/><rect x="2" y="2" width="60" height="60" rx="7" fill="none" stroke="#b89a4c" stroke-width="1.5"/>'
def build_logo():
    for key, polys in EMBLEMS.items():
        write('logo/emblem-%s.svg' % key, svg(STONE_BG + chiselled(polys, 64), 64, 128, 128).replace('viewBox="0 0 128 128"', 'viewBox="0 0 64 64"'))
    e = EMBLEMS[USE]
    full = STONE_BG + chiselled(e, 64)
    for name, inner in (('logo/emblem.svg', full), ('favicon.svg', full),
                        ('logo/emblem-light.svg', '<path fill-rule="evenodd" fill="#fffaec" d="%s"/>' % path(e)), ('logo/emblem-dark.svg', '<path fill-rule="evenodd" fill="#1e1408" d="%s"/>' % path(e)),
                        ('logo/emblem-gold.svg', chiselled(e, 64))):
        write(name, svg(inner, 64, 128, 128).replace('viewBox="0 0 128 128"', 'viewBox="0 0 64 64"'))
    # the favicons: the emblem on a dark stone tile with a gold hairline
    for n in (16, 32, 48, 180, 192, 512):
        cv = Canvas(n, n); k = n / 64.0
        cv.fill([[(0, 9), (2.6, 2.6), (9, 0), (55, 0), (61.4, 2.6), (64, 9), (64, 55), (61.4, 61.4), (55, 64), (9, 64), (2.6, 61.4), (0, 55)]], '#3b372f', 1, k)
        if n >= 48: cv.fill([[(3, 9), (9, 3), (55, 3), (61, 9), (61, 55), (55, 61), (9, 61), (3, 55)], [(4.5, 9.6), (9.6, 4.5), (54.4, 4.5), (59.5, 9.6), (59.5, 54.4), (54.4, 59.5), (9.6, 59.5), (4.5, 54.4)]], '#b89a4c', 1, k)
        if n >= 32: cv.chisel(e, k * 0.86, 4.5 * k, 4.5 * k)
        else: cv.fill(e, GOLD, 1, k * 0.9, 3.2 * k, 3.2 * k)
        cv.save('favicon-%d.png' % n)
    print('logo: emblem-a/b/c, emblem (= %s), light, dark, gold, favicons' % USE)

# === pictures ===
def build_pictures():
    # two more cursors beside the default pointer: the attack (a sword's point) and the move (an arrow head)
    for name, polys in (('cursor-attack', [P(1, 1, 7, 2.5, 21, 16.5, 24.5, 15, 26, 16.5, 22.5, 20, 27, 24.5, 24.5, 27, 20, 22.5, 16.5, 26, 15, 24.5, 16.5, 21, 2.5, 7)]),
                        ('cursor-move', [P(1, 1, 14, 5, 10, 9, 22, 21, 26, 17, 27, 27, 17, 26, 21, 22, 9, 10, 5, 14)])):
        cv = Canvas(32, 32); cv.fill(move(polys, 1.2, 1.2), DARK, 0.9); cv.fill(move(polys, -0.5, -0.5), LIGHT); cv.fill(polys, GOLD); cv.save(name + '.png')
    write('keycap.svg', svg('<rect x="1" y="1" width="22" height="22" rx="4" fill="#5a4a22"/><rect x="1" y="1" width="22" height="19.5" rx="4" fill="#e8dcb8"/><rect x="3" y="2.6" width="18" height="2" rx="1" fill="#ffffff" opacity=".6"/>', 24))
    stone = lambda inner: svg('<rect width="160" height="120" fill="none"/>' + inner, 160, 320, 240).replace('viewBox="0 0 320 240"', 'viewBox="0 0 160 120"')
    hill = '<path d="M0 104 Q40 86 80 98 T160 92 V120 H0 Z" fill="#3b372f"/>'
    # no rooms yet: an empty camp, a tent and a bare flag pole
    write('empty-rooms.svg', stone(hill + chiselled([P(50, 100, 80, 52, 110, 100), P(73, 100, 80, 80, 87, 100), R(118, 40, 3, 60), P(121, 41, 142, 46, 121, 52)], 160)))
    # no tickets: a blank scroll
    write('empty-tickets.svg', stone(hill + chiselled([P(48, 30, 112, 30, 118, 36, 118, 92, 54, 92, 48, 86), R(58, 44, 50, 4), R(58, 56, 50, 4), R(58, 68, 34, 4), C(48, 30, 6), C(118, 92, 6)], 160)))
    # training not running: a target on its stand, no arrows in it
    write('empty-training.svg', stone(hill + chiselled([C(80, 54, 30), C(80, 54, 22), C(80, 54, 14), C(80, 54, 6), LINE(62, 80, 50, 104, 5), LINE(98, 80, 110, 104, 5)], 160)))
    # loading: a ring of eight stones, one of them lit (the page may turn it with CSS)
    ring = ''.join('<rect x="-3" y="-17" width="6" height="9" rx="1.5" fill="%s" transform="translate(20 20) rotate(%d)"/>' % (LIGHT if i == 0 else GOLD if i < 3 else '#8a7a52', i * 45) for i in range(8))
    write('loading.svg', svg(ring, 40))
    print('pictures: cursors, keycap, empty-rooms, empty-tickets, empty-training, loading')

README = '''# The asset folder

Everything here is generated; nothing is drawn by hand or taken from elsewhere. Rebuild with
`python3 tools/build_assets.py` (the textures) and `python3 tools/build_identity.py` (icons, logo, pictures).

| File | What it is for | Made by |
|---|---|---|
| `units.png` | the eight surfaces the models wear (plate, cloth, masonry, track, planks, roof, skin, leaves) | build_assets |
| `fx.png` | the effect sprites: fire and smoke flip-books, single sprites, cloud puffs | build_assets |
| `shadow.png` | the soft blob under a figure (plain quality) | build_assets |
| `stone.png`, `parchment.png` | the panels' stone and the paper (theme.css) | build_assets |
| `cursor.png`, `cursor-attack.png`, `cursor-move.png` | the pointers (CSS cursor images, hotspot 2 2) | build_assets, build_identity |
| `icons/<name>.svg`, `icons.svg`, `icons.json` | the icon set: single files, the sprite (`<use href="/assets/icons.svg#name">`), the list of names | build_identity |
| `logo/emblem.svg` | the emblem in use (direction b: shield and wall), full colour on a stone tile | build_identity |
| `logo/emblem-a.svg`, `-b.svg`, `-c.svg` | the three directions: star fort, shield and wall, tower with banner | build_identity |
| `logo/emblem-gold.svg`, `-light.svg`, `-dark.svg` | the emblem without a tile: chiselled gold, one colour light, one colour dark | build_identity |
| `favicon.svg`, `favicon-16/32/48/180/192/512.png` | the page icons (180: Apple touch, 192/512: Android) | build_identity |
| `social.jpg` | the preview picture for links (1200 x 630): the title page's scene with the name | a picture of the start page |
| `keycap.svg` | a blank key cap | build_identity |
| `empty-rooms.svg`, `empty-tickets.svg`, `empty-training.svg`, `loading.svg` | pictures for empty states and waiting | build_identity |

Icon names: see `icons.json`.

## Fonts (`fonts/`)

Fetched by `tools/build_fonts.sh` from the Google Fonts repository on GitHub (`https://github.com/google/fonts`, directory
`ofl/<family>`), cut to Latin with the German letters, stored as WOFF2. All are under the SIL Open Font License 1.1; each
family's licence text lies beside it (`<Family>-OFL.txt`). Nothing is loaded from another server.

| Files | Family | Designer / foundry | Source | Used for |
|---|---|---|---|---|
| `Marcellus-400.woff2` | Marcellus | Astigmatic | `ofl/marcellus` | headings, the brand, big numbers |
| `Barlow-400/600.woff2` | Barlow | Jeremy Tribby | `ofl/barlow` | all text, tables, buttons |

'''

# === main ===
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    build_icons(); build_logo(); build_pictures()
    write('README.md', README)
