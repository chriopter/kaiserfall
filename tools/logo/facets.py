from kit import *
from scipy.spatial import Voronoi
from shapely import prepared
def facets(g,step=7,shade=None,levels=12,light=None):
    """wedge cut: every edge of the outline owns the part of the letter that lies nearest to it (its wall of the V cut)"""
    res={}
    for p in geoms(g):
        pts=[];lab=[];nor=[]
        for r in [p.exterior,*p.interiors]:
            c=np.array(r.coords); ccw=r.is_ccw; inner=r is not p.exterior
            for a,b in zip(c[:-1],c[1:]):
                d=b-a; L=np.hypot(*d)
                if L<1e-6: continue
                n=np.array([d[1],-d[0]])/L*(1 if ccw else -1)*(-1 if inner else 1)
                m=max(1,int(L/step)); t=(np.arange(m)+.5)/m
                for q in t: pts.append(a+d*q); nor.append(n)
        pts=np.array(pts); nor=np.array(nor)
        # group by shade directly
        v=np.array([light(n) for n in nor]); lv=np.clip((v*levels).astype(int),0,levels-1)
        x0,y0,x1,y1=p.bounds; far=np.array([[x0-3e3,y0],[x1+3e3,y0],[x0,y0-3e3],[x0,y1+3e3]])
        vo=Voronoi(np.r_[pts,far]); cells={}
        for i in range(len(pts)):
            r=vo.regions[vo.point_region[i]]
            if -1 in r or not r: continue
            cells.setdefault(lv[i],[]).append(Polygon(vo.vertices[r]))
        for k,cs in cells.items():
            u=U([c.buffer(.05) for c in cs]).intersection(p); res.setdefault(k,[]).append(u)
    return {k:U(v) for k,v in res.items()}
def mix(stops,t):
    for (a,ca),(b,cb) in zip(stops,stops[1:]):
        if t<=b:
            f=(t-a)/(b-a); h=lambda c:[int(c[i:i+2],16) for i in (1,3,5)]
            return '#%02x%02x%02x'%tuple(round(p+(q-p)*f) for p,q in zip(h(ca),h(cb)))
    return stops[-1][1]
