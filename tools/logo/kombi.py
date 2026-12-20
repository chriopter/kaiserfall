# Shape of logo 4 (blades), cut like logo 1. Every stroke is its own wedge cut; where two meet, the deeper cut wins,
# which is how a chisel mitres them. Nothing comes from a font.
from kit import *
import re, contourpy
from shapely import points, distance, contains_xy, STRtree
from shapely.ops import substring
from scipy.spatial import Voronoi
from facets import mix
class P:                       # one stroke: polygon, material, light factor
    def __init__(s,g,m='stone'): s.g=max(geoms(g),key=lambda q:q.area); s.m=m
    def mv(s,x,y=0): return P(af.translate(s.g,x,y),s.m)
def letters(c):
    s=Style(**c['style']); H=1000; w,h,e=s.w,s.h,s.e; hb=c.get('hb',h)
    def E():
        W=c['E']; return [s.stem(e,r=0),s.arm(e+w/2,e+W,0,s.ah,0,-1,slant=.35),s.arm(e+w/2,e+W*.93,H,0,s.ah,1),s.arm(e+w/2,e+W*.80,H*.515,s.ah*.55,s.ah*.55)]
    def Lt(): return [s.stem(e,r=0,tr=1),s.arm(e+w/2,e+c['L'],0,s.ah,0,-1,slant=.35)]
    def A(cut=False):
        W=c['A'];m=W*.47
        T=limb((m-w*.60,H),(m+w*.42,H),(W-w*1.12,0),(W,0),0,0,e*.8,e,L=10,L2=s.L,s=s.s,t=s.t)
        x0=m-min(h*.2,w*.3); x1=min(x0+h*1.12,m+w*.42); q=0 if cut else e
        N=limb((x0,H),(x1,H),(0,0),(h*1.12,0),0,0,q,q,L=10,L2=s.L,s=s.s,t=s.t)
        b=box(x0*(.29+.45*h/H)+3,H*.29-h*.45,W-(W-m)*.30-w*.4,H*.29+h*.45)
        return [T,N,b]
    def R():
        W=c['R'];b0=H*.46;cx=e+w*1.25;rx=W*.80-w*1.25
        o=U([ell(cx,(H+b0)/2,rx,(H-b0)/2,2.15).intersection(box(cx-1,0,9e3,H)),box(e+w*.5,b0,cx,H)])
        i=U([ell(cx,(H+b0)/2,rx-w*1.0,(H-b0)/2-h,2.1).intersection(box(cx-2,0,9e3,H)),box(e+w*.5-5,b0+h,cx,H-h)])
        x=e+W*.36
        leg=limb((x+w*.22,b0+h*.75),(x+w*.86,b0+h*.75),(e+W-w*1.12,0),(e+W,0),0,0,e*.6,e,L=1,L2=s.L,s=s.s,t=s.t)
        return [s.stem(e,tr=0),o.difference(i),leg]
    def S():
        g=s.St(c['S']); g=g.buffer(9,join_style=2).buffer(-9,join_style=2); return [g]
    def K():
        W=c['K'];a=V(e+W*.80,H);b=V(e+W*.80+h*1.35,H);cc=V(e+w*.95,H*.40);d=V(e+w*.95+h*1.2,H*.40)
        up=limb(a,b,cc+(cc-a)*.35,d+(d-b)*.35,e*.9,e*.8,0,0,L=s.L,L2=1,s=s.s,t=s.t).intersection(box(e+w*.5,0,9e3,9e3))
        j=a+(cc-a)*.70; n=(a-cc)/np.hypot(*(a-cc)); p=a+(b-a)*.5
        return [s.stem(e),up],j,n,p
    out=[];x=0;prev=None;info={}
    for i,ch in enumerate('KAISERFALL'):
        if ch=='K': ps,j,n,p=K()
        elif ch=='A': ps=A(i==1)
        elif ch=='I': ps=[s.stem(e)]
        elif ch=='F': ps=[s.stem(e,0,c['FH'],tr=0),s.arm(e+w/2,e+c['F']*.80,490,s.ah*.55,s.ah*.55)]
        else: ps={'S':S,'E':E,'R':R,'L':Lt}[ch]()
        b=U(ps).bounds; x+=(c['gap']+c['kern'].get(prev+ch,0)) if prev else 0; dx=x-b[0]
        out.append([P(af.translate(g,dx,0)) for g in ps]); x+=b[2]-b[0]
        if ch=='K': k=V(dx,0); j=j+k; p=p+k
        info.setdefault(ch,[]).append((dx,x)); prev=ch
    I2=info['I'][0][1]; E2=info['E'][0][1]
    bw=c['blade']; far=4000
    leg=ribbon([j+V(-10,60)-V(.45,.0)*0,j+V(150,-190),j+V(330,-470),j+V(650,-735),(I2-40,c['ky']),((I2+E2)/2,c['ky']+12),(E2-30,c['ky']+44)],bw['K'],n=260)
    leg=leg.intersection(poly(p-n*far,p+n*far,p+n*far+V(far,-far),p-n*far+V(far,-far)))
    mb=c.get('mblade','stone'); mf=c.get('mroof',mb); out[0].append(P(leg,mb))
    gap=leg.buffer(c['cut'])
    out[1]=[P(q.g.difference(gap),q.m) for q in out[1]]
    fx=info['F'][0][0]+e; T=c['FH']; b0=bw['F'][0]
    e2=x; yy=lambda k:T-bw['F'][k]/2
    roof=ribbon([(fx+w*.45,yy(0)),(fx+w+260,yy(1)),(fx+(e2-fx)*.5,yy(2)+6),(fx+(e2-fx)*.80,yy(3)+20),(e2-30,yy(4)+44)],bw['F'],n=200)
    out[6].append(P(roof,mf))
    return out
def sdist(g,X,Y):
    q=points(X,Y); d=distance(g.boundary,q); return np.where(contains_xy(g,X,Y),d,-d)
def deeper(a,b,eps,st=4):
    """where the cut b is deeper than the cut a"""
    i=a.intersection(b)
    if i.area<1: return None
    x0,y0,x1,y1=i.bounds; xs=np.arange(x0-9,x1+9+st,st); ys=np.arange(y0-9,y1+9+st,st); X,Y=np.meshgrid(xs,ys)
    z=sdist(b,X,Y)-sdist(a,X,Y)-eps
    if z.max()<=0: return None
    po=[]
    for o,off in zip(*contourpy.contour_generator(xs,ys,z,fill_type='OuterOffset').filled(0,1e9)):
        if o is None: continue
        r=[o[s:t] for s,t in zip(off[:-1],off[1:])]; po.append(Polygon(r[0],r[1:]).buffer(0))
    return U(po).intersection(i).simplify(.5) if po else None
def walls(p,light,lv,step=4):
    g=p.simplify(.03); pts=[];val=[]
    for r in [g.exterior,*g.interiors]:
        c=np.array(r.coords); sg=(1 if r.is_ccw else -1)*(1 if r is g.exterior or r.equals(g.exterior) else -1)
        for a,b in zip(c[:-1],c[1:]):
            d=b-a;L=np.hypot(*d)
            if L<1e-6: continue
            n=np.array([d[1],-d[0]])/L*sg; m=max(1,int(round(L/step))); t=(np.arange(m)+.5)/m
            for q in t: pts.append(a+d*q); val.append(light(n))
    pts=np.array(pts); k=np.clip((np.array(val)*lv).astype(int),0,lv-1)
    x0,y0,x1,y1=g.bounds; D=9e3; fa=np.array([[x0-D,y0],[x1+D,y0],[x0,y0-D],[x0,y1+D]])
    vo=Voronoi(np.r_[pts,fa]); cell={}
    for i in range(len(pts)):
        r=vo.regions[vo.point_region[i]]
        if r and -1 not in r: cell.setdefault(k[i],[]).append(Polygon(vo.vertices[r]).buffer(.04))
    return {q:U(v).intersection(p) for q,v in cell.items()}
LI=np.array([-.88,.475])/np.hypot(.88,.475)      # from the upper left, flat enough that the spine of the S and the leg of the K keep two sides
def light(n):
    v=float(n@LI); return min(.999,max(0,.5+.5*np.sign(v)*abs(v)**.72))
def cpath(g):                  # whole units, relative: 7000 units wide, so a unit is a sixth of a pixel at most
    o=''
    for p in geoms(g):
        for r in [p.exterior,*p.interiors]:
            c=np.round(np.array(r.coords)[:-1]*[1,-1]).astype(int); k=[c[0]]
            for q in c[1:]:
                if (q!=k[-1]).any(): k.append(q)
            if len(k)<3: continue
            d=np.diff(np.array(k),axis=0); o+=f'M{k[0][0]} {k[0][1]}l'+' '.join(f'{a} {b}' for a,b in d)+'z'
    return o.replace(' -','-')
def build(name,c):
    lv=c.get('levels',22); L=letters(c); lay={}; face=[]; sil={}
    for ps in L:
        F=[walls(p.g,light,lv) for p in ps]
        for i in range(len(ps)):
            for j in range(i+1,len(ps)):
                R=deeper(ps[i].g,ps[j].g,.4)
                I=ps[i].g.intersection(ps[j].g)
                if I.area<1: continue
                if R is None: R=Polygon()
                for k in F[i]: F[i][k]=F[i][k].difference(R)
                for k in F[j]: F[j][k]=F[j][k].difference(I.difference(R))
        for p,f in zip(ps,F):
            vis=U([v.buffer(.1) for v in f.values()])
            if c.get('chamfer') and p.m=='stone':
                fc=p.g.buffer(-c['chamfer'],join_style=2)
                if not fc.is_empty: face.append(fc)
            for k,v in f.items(): lay.setdefault((p.m,k),[]).append(v)
            sil.setdefault(p.m,[]).append(vis)
    whole=U([p.g for ps in L for p in ps]); body=''
    for m in sil:
        body+=f'<path fill="{mix(c["ramp"][m],.5)}" d="{cpath(U(sil[m]).buffer(.3).simplify(.5))}"/>'
        u=U(sil[m]).buffer(.6)
        for (mm,k) in sorted(lay,key=lambda q:q[1]):
            if mm!=m: continue
            g=U(lay[mm,k]).buffer(-.5).buffer(1.9,join_style=2,mitre_limit=2).intersection(u).simplify(.4)
            g=MultiPolygon([q for q in geoms(g) if q.area>60])
            if not g.is_empty: body+=f'<path fill="{mix(c["ramp"][m],(k+.5)/lv)}" d="{cpath(g)}"/>'
    if face: body+=f'<path fill="{c["face"]}" d="{cpath(U(face).simplify(.5))}"/>'
    b=whole.bounds; svg(name,f'<g id="{name}">{body}</g>',(b[0],-b[3],b[2],-b[1]),4)
