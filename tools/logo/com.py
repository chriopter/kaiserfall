# ".com" under the name, cut by the same chisel (kit.py, kombi.py): small capitals to the right of the K's blade, ending where the last L does.
# It is put into the finished drawing, whose colours it takes, one for each depth of light:
#   python3 tools/logo/com.py <kaiserfall.svg without it> <out.svg>      needs numpy, scipy, shapely, contourpy
import re, sys
from kombi import *
SRC, OUT = sys.argv[1:3]
CAP, TOP, RIGHT, GAP = 300, -92, 7560, 175          # height of the capitals, where they begin under the line, their right end, the air between them (of 1000)
s = Style(w=205, h=112, e=78, L=170, s=.16, t=20, ah=175)       # sturdier hairlines than the big letters: they are a third as large
def ring(W): return ell(W/2, 500, W/2, 512, 2.1).difference(ell(W/2, 500, W/2-s.w, 512-s.h, 2.05))
def C():                                             # the bow ends at the right in two beaks, as the E's arms do
    W = 900; x = W*.83; bow = ring(W).difference(U([box(x, -99, 2e3, 2e3), box(W/2, 190, 2e3, 810)]))
    beak = poly((x-215, 985), (x-20, 948), (x+18, 1000), (x+18, 655), *bez(V(x-8, 655), V(x-40, 800), V(x-150, 868), 12))
    return [bow, beak, af.scale(beak, 1, -1, origin=(0, 500))]
def O(): return [ring(980)]
def M():
    W, w, h = 1130, s.w, s.h; e = s.e
    return [s.stem(e, w=h, tr=0), s.stem(e+W-w, w=w, tl=0),
            limb((e, 1000), (e+w*1.02, 1000), (e+W*.5-w*.42, 0), (e+W*.5+w*.42, 0), 0, 0, 0, 0, L=1, L2=1),
            limb((e+W-h*1.05, 1000), (e+W, 1000), (e+W*.5-h*.5, 0), (e+W*.5+h*.5, 0), 0, 0, 0, 0, L=1, L2=1)]
def dot(): r = 165; return [poly((0, r), (r, 2*r), (2*r, r), (r, 0))]
x, L = 0, []
for g in (dot, C, O, M):
    ps = g(); b = U(ps).bounds; L.append([af.translate(q, x-b[0], 0) for q in ps]); x += b[2]-b[0]+GAP
k = CAP/1000; end = (x-GAP)*k
L = [[P(af.translate(af.scale(q, k, k, origin=(0, 0)), RIGHT-end, TOP-CAP)) for q in ps] for ps in L]
text = open(SRC).read(); fills = re.findall(r'fill="(#[0-9a-f]{6})"', text)
ramp = sorted(set(fills[1:]), key=lambda c: int(c[1:3], 16)+int(c[3:5], 16)+int(c[5:], 16)); lv = len(ramp); lay = {}; sil = []
for ps in L:
    F = [walls(p.g, light, lv, 2) for p in ps]
    for i in range(len(ps)):
        for j in range(i+1, len(ps)):
            I = ps[i].g.intersection(ps[j].g)
            if I.area < 1: continue
            R = deeper(ps[i].g, ps[j].g, .2, 1.5) or Polygon()
            for q in F[i]: F[i][q] = F[i][q].difference(R)
            for q in F[j]: F[j][q] = F[j][q].difference(I.difference(R))
    sil.append(U([p.g for p in ps]))
    for f in F:
        for q, v in f.items(): lay.setdefault(q, []).append(v)
u = U(sil); body = f'<path fill="{fills[0]}" d="{cpath(u)}"/>'
for q in sorted(lay):
    g = MultiPolygon([z for z in geoms(U(lay[q]).buffer(.6, join_style=2, mitre_limit=2).intersection(u).simplify(.25)) if z.area > 6])
    if not g.is_empty: body += f'<path fill="{ramp[q]}" d="{cpath(g)}"/>'
x0, y0, W, H = map(int, re.search(r'viewBox="([^"]+)"', text).group(1).split()); H = max(H, CAP-TOP-y0+12)
text = re.sub(r'viewBox="[^"]+"', f'viewBox="{x0} {y0} {W} {H}"', text).replace('Kaiserfall', 'Kaiserfall.com').replace('</svg>', f'<g id="com">{body}</g></svg>')
open(OUT, 'w').write(text); print(lv, 'levels', W, H, len(text), 'bytes')
