#!/usr/bin/env python3
"""Paints over the photographs of tools/story_pictures.cjs: brush strokes instead of edges, a little more depth in light and
colour, darker corners.  <dir with <id>-<name>.png> ─▶ content/scenarios/<id>/film/img/<name>.webp

=== brush === light === run ===
"""
import pathlib, sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

SCENARIOS = pathlib.Path(__file__).resolve().parent.parent / "content" / "scenarios"


# === brush ===
def brush(a, r):
    """Kuwahara: every pixel takes the mean of the calmest of the eight fields around it: strokes that follow the forms"""
    grey = a.mean(2); s = r + 1; mean = [nd.uniform_filter(a[..., c], s) for c in range(3)]; g, g2 = nd.uniform_filter(grey, s), nd.uniform_filter(grey * grey, s); var = g2 - g * g
    best, out = np.full(grey.shape, 1e9, np.float32), np.zeros_like(a); d = r / 2; q = int(round(d)); k = int(round(d * 1.35))
    for dy, dx in ((-q, -q), (-q, q), (q, -q), (q, q), (0, -k), (0, k), (-k, 0), (k, 0)):
        v = np.roll(var, (dy, dx), (0, 1)); take = v < best; best = np.where(take, v, best)
        for c in range(3): out[..., c] = np.where(take, np.roll(mean[c], (dy, dx), (0, 1)), out[..., c])
    return out


# === light ===
def paint(im):
    a = np.asarray(im.convert("RGB"), np.float32) / 255; p = brush(brush(a, 5), 3) * .72 + a * .28
    grain = nd.gaussian_filter(np.random.default_rng(7).normal(size=a.shape[:2]).astype(np.float32), (.7, 2.2)); p += (grain / grain.std() * .011)[..., None]      # the canvas
    glow = np.stack([nd.gaussian_filter(np.clip(p[..., c] - .62, 0, 1), 16) for c in range(3)], 2); p = p + glow * .9
    lum = p.mean(2, keepdims=True); p = lum + (p - lum) * 1.12; p = np.clip(p, 0, 1); p = p * p * (3 - 2 * p) * .38 + p * .62
    y, x = np.mgrid[-1:1:a.shape[0] * 1j, -1:1:a.shape[1] * 1j]; p = p ** .86; p *= (1 - .3 * np.clip(x * x * .55 + y * y * .6 - .25, 0, 1))[..., None]
    return Image.fromarray((np.clip(p, 0, 1) * 255).round().astype(np.uint8))


# === run ===
for f in sorted(pathlib.Path(sys.argv[1]).glob("*.png")):
    mid, name = f.stem.split("-", 1); out = SCENARIOS / mid / "film" / "img" / f"{name}.webp"; out.parent.mkdir(parents=True, exist_ok=True)
    im = paint(Image.open(f))
    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
    im.save(out, "WEBP", quality=86, method=6); print(out.relative_to(SCENARIOS), out.stat().st_size, "bytes")
