# Own letter construction: every letter is drawn from limbs, nothing is taken from a font.
import sys; sys.path.insert(0,'/l/py')
import numpy as np, math
from shapely.geometry import Polygon, LineString, MultiPolygon, box, Point
from shapely.ops import unary_union as U
from shapely import affinity as af
V=lambda *a:np.array(a,float)
def bez(a,c,b,n=18): return [ (1-t)**2*a+2*t*(1-t)*c+t*t*b for t in np.linspace(0,1,n)]
def limb(a,b,c,d,ea=0,eb=0,ec=0,ed=0,L=160,s=.25,t=0,L2=None,cup0=0,cup1=0):
    """a,b = one end (left,right), c,d = other end (left,right). e* = how far the serif reaches out, L = bracket length,
    s = 0 razor bracket .. .5 straight wedge, t = thickness of the serif tip"""
    a,b,c,d=map(lambda p:V(*p),(a,b,c,d)); L2=L if L2 is None else L2
    def u(p,q): v=q-p; n=np.hypot(*v); return v/n if n else v
    cap0=u(a,b); cap1=u(c,d)
    if not cap0.any(): cap0=cap1
    if not cap1.any(): cap1=cap0
    def corner(p,q,cap,e,L):
        # from the tip to the side p->q
        side=u(p,q)
        if e==0: return [p]
        tip=p+cap*e
        pts=[tip]; st=tip
        if t: st=tip+side*t; pts.append(st)
        base=p+side*t
        return pts+bez(st,base+side*L*s,base+side*L)[1:]
    A=corner(a,c,-cap0,ea,L); C=corner(c,a,-cap1,ec,L2); D=corner(d,b,cap1,ed,L2); B=corner(b,d,cap0,eb,L)
    def capc(p,q,cup,dirn):
        if not cup: return []
        m=(p+q)/2+dirn*cup*2; return bez(p,m,q,12)[1:-1]
    pts=A+C[::-1]+capc(C[0],D[0],cup1,u(c,a))+D+B[::-1]+capc(B[0],A[0],cup0,u(a,c))
    return Polygon(pts).buffer(0)
def ribbon(pts,ws,n=220,ends=None):
    from scipy.interpolate import CubicSpline
    P=np.array(pts,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T)**.5)]
    f=CubicSpline(d,P); g=CubicSpline(d,ws) ; t=np.linspace(0,d[-1],n); c=f(t); v=f(t,1); v/=np.hypot(*v.T)[:,None]; N=np.c_[-v[:,1],v[:,0]]; w=g(t)[:,None]/2
    return Polygon(np.r_[c+N*w,(c-N*w)[::-1]]).buffer(0)
def poly(*p): return Polygon(p).buffer(0)
def ell(cx,cy,rx,ry,p=2.0,n=240):
    a=np.linspace(0,2*np.pi,n,endpoint=False); C,S=np.cos(a),np.sin(a)
    return Polygon(np.c_[cx+rx*np.sign(C)*abs(C)**(2/p),cy+ry*np.sign(S)*abs(S)**(2/p)]).buffer(0)
def geoms(g): return [x for x in getattr(g,'geoms',[g]) if x.geom_type=='Polygon' and x.area>2]
def path(g,k=1,prec=1,tol=.35):
    o=''
    for p in geoms(g.simplify(tol)):
        for r in [p.exterior,*p.interiors]:
            c=list(r.coords)[:-1]; o+='M'+'L'.join(f'{x*k:.{prec}f} {y*k:.{prec}f}' for x,y in c)+'Z'
    return o.replace('.0 ',' ').replace('.0L','L').replace('.0Z','Z')
def flip(g): return af.scale(g,1,-1,origin=(0,0))
class Style:
    def __init__(me,**k):
        me.H=1000; me.w=170; me.h=90; me.e=70; me.L=220; me.s=.3; me.t=0; me.cup=0; me.x=1.0; me.ah=90
        me.__dict__.update(k)
    def stem(s,x,y0=0,y1=None,w=None,l=1,r=1,tl=None,tr=None,**k):
        w=w or s.w; y1=s.H if y1 is None else y1; e=s.e
        tl=l if tl is None else tl; tr=r if tr is None else tr
        a=dict(L=s.L,s=s.s,t=s.t,cup0=s.cup,cup1=s.cup); a.update(k)
        return limb((x,y1),(x+w,y1),(x,y0),(x+w,y0),e*tl,e*tr,e*l,e*r,**a)
    def arm(s,x0,x1,y,up,dn,al=0,h=None,slant=0):
        """horizontal arm; y = centre; al -1: lower edge fixed on y, 1: upper edge fixed on y"""
        h=h or s.h; lo={0:y-h/2,-1:y,1:y-h}[al]; hi=lo+h
        return limb((x0,hi),(x0,lo),(x1+slant*h,hi),(x1,lo),0,0,up,dn,L=s.ah*1.9,s=s.s,L2=s.ah*1.9)
    def I(s): return s.stem(s.e)
    def Lt(s,W=520):
        x=s.e; return U([s.stem(x,r=0,tr=1),s.arm(x+s.w/2,x+W,0,s.ah,0,-1,slant=.35)])
    def Et(s,W=500):
        x=s.e;H=s.H; return U([s.stem(x,r=0),s.arm(x+s.w/2,x+W,0,s.ah,0,-1,slant=.35),s.arm(x+s.w/2,x+W*.93,H,0,s.ah,1),s.arm(x+s.w/2,x+W*.80,H*.515,s.ah*.62,s.ah*.62)])
    def F(s,W=480):
        x=s.e;H=s.H; return U([s.stem(x,tr=0),s.arm(x+s.w/2,x+W,H,0,s.ah,1),s.arm(x+s.w/2,x+W*.84,H*.49,s.ah*.62,s.ah*.62)])
    def A(s,W=800,bar=.30,apex=0,l=1):
        H=s.H;e=s.e;w=s.w;h=s.h; m=W*.47
        T=limb((m-w*.60,H+apex),(m+w*.42,H+apex),(W-w*1.12,0),(W,0),0,0,e*.8,e,L=10,L2=s.L,s=s.s,t=s.t,cup1=s.cup)
        N=limb((m-min(h*.2,w*.3),H+apex),(min(m-min(h*.2,w*.3)+h*1.1,m+w*.42),H+apex),(0,0),(h*1.08,0),0,0,e*l,e,L=10,L2=s.L,s=s.s,t=s.t,cup1=s.cup)
        b=box(m*bar*.9+h*.75,H*bar-h*.42,W-(W-m)*bar-w*.4,H*bar+h*.42)
        return af.translate(U([T,N,b]),e,0)
    def K(s,W=720,leg=True,jy=.40):
        H=s.H;x=s.e;w=s.w;h=s.h;e=s.e
        a=V(x+W*.80,H);b=V(x+W*.80+h*1.35,H);c=V(x+w*.95,H*jy);d=V(x+w*.95+h*1.2,H*jy)
        k=(H*(jy-.3))/H/(1-jy); c2=c+(c-a)*.35; d2=d+(d-b)*.35
        up=limb(a,b,c2,d2,e*.9,e*.8,0,0,L=s.L,L2=1,s=s.s,t=s.t,cup0=s.cup).intersection(box(x+w*.5,0,9e3,9e3))
        s.kj=m=a+(c-a)*.70
        parts=[s.stem(x),up]
        if leg:
            lg=limb(m+V(-w*.50,.16*H),m+V(w*.62,.16*H),(x+W-w*1.1,0),(x+W+w*.1,0),0,0,e*.7,e,L=1,L2=s.L,s=s.s,t=s.t,cup1=s.cup)
            n=(a-c)/np.hypot(*(a-c)); far=4000
            p=a+(b-a)*.5; under=poly(p-n*far,p+n*far,p+n*far+V(far,-far),p-n*far+V(far,-far))
            parts.append(lg.intersection(under))
        return U(parts)
    def R(s,W=640,leg=True):
        H=s.H;x=s.e;w=s.w;h=s.h;e=s.e
        b0=H*.46; cx=x+w*1.25; rx=W*.80-w*1.25+ w*.0
        o=U([ell(cx,(H+b0)/2,rx,(H-b0)/2,2.15).intersection(box(cx,0,9e3,H)),box(x,b0,cx,H)])
        i=U([ell(cx,(H+b0)/2,rx-w*1.02,(H-b0)/2-h,2.1).intersection(box(cx-1,0,9e3,H)),box(x+w,b0+h,cx,H-h)])
        parts=[s.stem(x,tr=0),o.difference(i)]
        if leg: parts.append(limb((x+W*.36,b0+h*.9),(x+W*.36+w*1.05,b0+h*.9),(x+W-w*1.12,0),(x+W,0),0,0,e*.6,e,L=1,L2=s.L,s=s.s,t=s.t,cup1=s.cup))
        return U(parts)
    def St(s,W=540,o=12):
        H=s.H;w=s.w;h=s.h; lw=w*.84; q=lw/2/W
        yt=1-h/2/H+o/H; yb=h/2/H-o/H
        cu,cl=.752,.262; xl=.055+q; xr=.965-q; ru=.53-xl; rl=xr-.47; Ru=yt-cu; Rl=cl-yb
        P=[(.92,yt-.045),(.76,yt-.006),(.56,yt),(.53-.72*ru,cu+.69*Ru),(xl,cu-.01),(.50,.510),
           (xr,cl+.01),(.47+.72*rl,cl-.69*Rl),(.44,yb),(.21,yb+.008),(.03,yb+.052)]
        m=(h+lw)/2
        D=[h*.8,h*.92,h,m*1.0,lw,w*1.10,lw,m*1.0,h,h*.92,h*.8]
        P=[(a*W,b*H) for a,b in P]; g=ribbon(P,D)
        def beak(p,q,sg,k):
            p=V(*p);q=V(*q)
            up=p+V(sg*8,sg*h*.36); dn=p+V(sg*(8+s.ah*.06),-sg*(h*.4+s.ah*k))
            return U([poly(up,*bez(dn,p+(q-p)*.10-V(0,sg*h*.36),q-V(0,sg*h*.30)),q)])
        a,b=P[0],P[-1]
        g=g.intersection(U([box(-99,H*.5,a[0]+7.5,9e3),box(b[0]-7.5,-99,9e3,H*.5)]))
        return U([g,beak(P[0],P[1],1,1.0),beak(P[-1],P[-2],-1,1.1)])
    def set(s,word,gap=40,kern={},**W):
        x=0;out=[]
        for i,c in enumerate(word):
            f={'L':s.Lt,'E':s.Et,'S':s.St}.get(c) or getattr(s,c,None); g=f(**W.get(c,{})) if isinstance(W.get(c),dict) else f()
            b=g.bounds; x+= (gap+kern.get(word[i-1]+c,0)) if i else 0
            out.append(af.translate(g,x-b[0],0)); x+=b[2]-b[0]
        return out
IV,ME,RO,BG='#f7e9ca','#c9a262','#7a1020','#090e14'
def svg(name,body,b,pad=0,defs='',title='Kaiserfall'):
    x0,y0,x1,y1=b; x0-=pad;y0-=pad;x1+=pad;y1+=pad
    s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.0f} {y0:.0f} {x1-x0:.0f} {y1-y0:.0f}" role="img" aria-label="{title}"><title>{title}</title>{defs}{body}</svg>'
    open(f'/l/{name}.svg','w').write(s); print(name,len(s),round((x1-x0)/(y1-y0),2))
