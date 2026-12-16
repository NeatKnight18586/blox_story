import sys, math
ns=[int(a) for a in sys.argv[1:]]; sys.argv=[sys.argv[0]]
import board3 as B, layout as L
from clear3 import hit, sub, dot
P={p['n']:p for p in L.PANELS}
for n in ns:
    p=P[n]; tris=[t for t,c,g in L.SCENE[p['scene']](p) if g=='kit' and len(t)==3]
    tgt=p['cam']['look']; d0=math.dist(p['cam']['pos'],tgt); best=[]
    heads=[(a[1][0],a[1][1]+4.5*a[3],a[1][2]) for a in p['cast'] if a[0]!='town']
    for az in range(0,360,10):
        for el in (0,8,16,24):
            a,e=math.radians(az),math.radians(el)
            cam=(tgt[0]+d0*math.sin(a)*math.cos(e),tgt[1]+d0*math.sin(e),tgt[2]+d0*math.cos(a)*math.cos(e))
            ok=True
            for h in heads:
                dv=sub(h,cam); D=math.sqrt(dot(dv,dv)); dn=tuple(x/D for x in dv)
                if any((lambda tt: tt and 0.2<tt<D-1.0)(hit(cam,dn,t)) for t in tris): ok=False; break
            # clearance: no kit vertex within 1.5
            if ok and min(math.dist(cam,v) for t in tris for v in t) > 1.5: best.append((az,el,tuple(round(c,1) for c in cam)))
    print(n, best[:40])
