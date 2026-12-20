#!/usr/bin/env python3
"""Measures the contrast of every text style against the surface it stands on (WCAG 2 contrast ratio), from the
tokens of web/static/theme.css, and fails when one is below its floor: 7:1 for text, 4.5:1 for large headings,
big numbers and state colours. Text carries no shadow or outline: every figure is the plain colour on the plain surface.

    python3 tools/check_contrast.py [theme.css]     (standard library only; exit 1 when a pair is too low)

  a surface = what its token says, at its lightest and its darkest spot:
    a picture with a gradient over it   the picture's lightest and darkest pixel under each end of the gradient
    a gradient of plain colours         its lightest and darkest stop
    a translucent colour                laid over what is under it (a panel over the map: anything from black to snow)
    a plain colour                      itself

=== png ===  === tokens ===  === surfaces ===  === pairs ===
"""
import os, re, struct, sys, zlib
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'static')

# === png ===
def pixels(name):
    d = open(os.path.join(ROOT, 'assets', name), 'rb').read(); o = 8; idat = b''
    while o < len(d):
        n, t = struct.unpack('>I4s', d[o:o + 8])
        if t == b'IHDR': w, h = struct.unpack('>II', d[o + 8:o + 16])
        if t == b'IDAT': idat += d[o + 8:o + 8 + n]
        o += 12 + n
    raw = zlib.decompress(idat)                       # the generator writes filter 0 rows of RGBA
    return [tuple(raw[y * (w * 4 + 1) + 1 + x * 4 + c] for c in range(3)) for y in range(h) for x in range(w)]
def lum(c):
    f = lambda v: (v / 255 / 12.92) if v / 255 <= 0.03928 else ((v / 255 + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
def ratio(a, b):
    la, lb = lum(a), lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
def over(base, top, alpha): return tuple(base[i] * (1 - alpha) + top[i] * alpha for i in range(3))
def hexc(s): s = s.lstrip('#'); return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
_ends = {}
def ends(name):
    if name not in _ends: px = sorted(set(pixels(name)), key=lum); _ends[name] = (px[0], px[-1])
    return _ends[name]

# === tokens ===
css = open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'theme.css')).read()
THEMES = {}
m = re.search(r'^:root \{\n(.*?)\n\}', css, re.S | re.M)
assert m, 'theme.css must define its tokens in one :root block'
THEMES['a'] = dict((k, v.strip()) for k, v in re.findall(r'(--[\w-]+):\s*([^;]+);', re.sub(r'/\*.*?\*/', '', m.group(1), flags=re.S)))
def tok(t, name, depth=0):
    """a token's value in theme t (a theme inherits what it does not set from a), var() resolved"""
    v = THEMES[t].get(name, THEMES['a'].get(name))
    assert v is not None and depth < 8, 'theme %s: no token %s' % (t, name)
    return re.sub(r'var\((--[\w-]+)\)', lambda m: tok(t, m.group(1), depth + 1), v)

# === surfaces ===
RGBA = r'rgba\(\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)\s*\)'
HEX = r'#[0-9a-fA-F]{6}\b'
MAP = (hexc('#000000'), hexc('#e9eff1'))                # what a translucent panel can stand over: night sea to snow
def spread(colours): c = sorted(colours, key=lum); return (c[0], c[-1])
def surface(v, under):
    pic = re.search(r'url\(\./assets/([\w-]+\.png)', v)
    if pic:
        stops = [((float(r), float(g), float(b)), float(a)) for r, g, b, a in re.findall(RGBA, v[:pic.start()])]
        return spread([over(base, c, a) for base in ends(pic.group(1)) for c, a in stops] or ends(pic.group(1)))
    veil = re.fullmatch(RGBA, v)
    if veil: r, g, b, a = map(float, veil.groups()); return spread([over(u, (r, g, b), a) for u in under])
    cols = re.findall(HEX, v)
    assert cols, 'a surface this check cannot read: ' + v
    return spread([hexc(c) for c in cols])
def surfaces(t):
    S = {}
    S['bar'] = surface(tok(t, '--bw-stone'), MAP); S['panel'] = surface(tok(t, '--bw-stone-text'), MAP)
    S['dark panel'] = surface(tok(t, '--bw-stone-dark'), MAP); S['paper'] = surface(tok(t, '--bw-paper'), MAP)
    S['well'] = surface(tok(t, '--bw-well'), S['bar'] + S['panel'])
    S['button'] = surface(tok(t, '--bw-btn-face'), S['bar'] + S['panel']); S['main button'] = surface(tok(t, '--bw-btn-gold'), S['bar'])
    S['key cap'] = surface(tok(t, '--bw-key-bg'), S['button']); S['notice, tooltip'] = surface(tok(t, '--bw-pop'), MAP)
    S['input'] = surface(tok(t, '--bw-input-bg'), S['panel'] + S['paper']); S['page (sea)'] = spread([hexc(tok(t, '--bw-sea')), hexc(tok(t, '--bw-sea-top'))])
    return S

# === pairs ===
PAIRS = [   # (what, token, surface, floor)
    ('brand, headings (large)', '--gold', 'bar', 4.5), ('headings (large)', '--gold', 'panel', 4.5), ('numbers (large)', '--bw-num-color', 'panel', 4.5),
    ('text', '--text', 'panel', 7), ('quiet text', '--dim', 'panel', 7), ('text', '--text', 'dark panel', 7),
    ('text', '--text', 'well', 7), ('quiet text', '--dim', 'well', 7), ('emphasis, the action line', '--bw-accent', 'well', 7),
    ('button label', '--bw-btn-text', 'button', 7), ('chosen button', '--bw-btn-on', 'button', 7), ('held key button', '--bw-held', 'button', 7),
    ('main button label', '--bw-btn-gold-text', 'main button', 7), ('key cap', '--bw-key-ink', 'key cap', 7),
    ('reading text', '--bw-ink', 'paper', 7), ('quiet reading text', '--bw-ink-quiet', 'paper', 7), ('headings (large)', '--bw-ink-head', 'paper', 4.5), ('losses (large)', '--bw-ink-bad', 'paper', 4.5),
    ('text', '--text', 'notice, tooltip', 7), ('typed text', '--bw-input-ink', 'input', 7), ('placeholder', '--bw-input-hint', 'input', 4.5),
    ('state: ok', '--bw-status-ok', 'panel', 4.5), ('state: waiting', '--bw-status-warn', 'panel', 4.5), ('state: bad', '--bw-status-bad', 'panel', 4.5),
    ('state: ok', '--bw-status-ok', 'well', 4.5), ('state: waiting', '--bw-status-warn', 'well', 4.5), ('state: bad', '--bw-status-bad', 'well', 4.5),
    ('text', '--bw-on-page', 'page (sea)', 7), ('quiet text', '--bw-on-page-quiet', 'page (sea)', 7), ('headings (large)', '--bw-on-page-head', 'page (sea)', 4.5),
]
bad = 0; rows = []
for t in sorted(THEMES):
    S = surfaces(t); worst = 99
    print('%.0s%-28s %-18s %8s %8s %6s' % (t, 'text', 'on', 'worst', 'best', 'floor'))
    for what, name, on, floor in PAIRS:
        col = hexc(re.search(HEX, tok(t, name)).group(0)); r = [ratio(col, e) for e in S[on]]; ok = min(r) >= floor; bad += not ok; worst = min(worst, min(r) / floor)
        rows.append({'theme': t, 'text': what, 'on': on, 'worst': round(min(r), 1), 'best': round(max(r), 1), 'floor': floor, 'ok': ok, 'color': '#%02x%02x%02x' % col})
        print('%-28s %-18s %7.1f:1 %7.1f:1 %5.1f  %s' % (what, on, min(r), max(r), floor, 'ok' if ok else 'TOO LOW'))
print('\n%d pairs, %d too low' % (len(rows), bad))
sys.exit(1 if bad else 0)
