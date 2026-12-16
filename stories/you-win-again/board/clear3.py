# occlusion + clearance check for board3: for every panel, ray camera->each actor head; report blocking kit triangles; camera min distance to kit
import sys, math, json
sys.argv=[sys.argv[0]]; import board3 as B, layout as L
def sub(a,b): return (a[0]-b[0],a[1]-b[1],a[2]-b[2])
def cross(a,b): return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def dot(a,b): return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
def hit(o,d,t):
    a,b,c=t; e1=sub(b,a); e2=sub(c,a); p=cross(d,e2); det=dot(e1,p)
    if abs(det)<1e-9: return None
    inv=1/det; s=sub(o,a); u=dot(s,p)*inv
    if u<0 or u>1: return None
    q=cross(s,e1); v=dot(d,q)*inv
    if v<0 or u+v>1: return None
    tt=dot(e2,q)*inv; return tt
cache={}
for p in L.PANELS:
    sc=p['scene']; key='theatre' if sc.startswith('TH') else ('agora' if sc=='AG' else 'house')
    tris=[t for t,c,g in B.L.SCENE[sc](p) if g=='kit'] if key not in cache else cache[key]
    cache[key]=tris
    cam=p['cam']['pos']; bad=[]
    for a in p['cast']:
        nm,pos,yaw,sc_=a[0],a[1],a[2],a[3]
        h=(pos[0],pos[1]+4.5*sc_,pos[2]); d=sub(h,cam); D=math.sqrt(dot(d,d)); dn=(d[0]/D,d[1]/D,d[2]/D)
        for t in tris:
            if len(t)!=3: continue
            tt=hit(cam,dn,t)
            if tt and 0.3<tt<D-1.2: bad.append((nm,round(tt,1),round(D,1),tuple(round(v,1) for v in t[0]))); break
    print(p['n'],p['scene'],'BLOCK' if bad else 'ok',bad)
