# Rails et wagonnets du village (HTML + CSS seuls).
# Chaque ticket en route = un wagonnet. Chargement : parchemins au départ du Chef, puis potions (back, Sorcier) ou armes (front, Forgeron).
# Renvoi = même chargement, wagonnet à lanterne et fanion rouges, qui repart en arrière.
import math
W_IMG={'parchemins':'','potions':'','armes':'','potions_retour':'','armes_retour':''}   # bandes de 16 directions, remplies par charger()
K=1080/66; COS=math.cos(math.radians(58)); Z=84
OR='#ffc83d'; ROUGE='#ff5148'
# parties du décor qui passent devant les rails : feuillage de l'arbre, arène, étals
CACHE=[(391,535,52,50),(581,450,76,58),(812,452,64,46)]
CSS=[]; _n=[0]
def charger(d): W_IMG.update(d)
def _long(p):
    c=[0]
    for a,b in zip(p,p[1:]): c.append(c[-1]+math.dist(a,b))
    return c
def _pt(p,c,f):
    d=f*c[-1]
    for i in range(len(p)-1):
        if c[i+1]>=d and c[i+1]>c[i]:
            t=(d-c[i])/(c[i+1]-c[i]); return (p[i][0]+(p[i+1][0]-p[i][0])*t,p[i][1]+(p[i+1][1]-p[i][1])*t)
    return tuple(p[-1])
def ease(x): return x*x*(3-2*x)*.5+x*.5
def _dp(p): return 'M'+' L'.join(f'{x:.1f},{y:.1f}' for x,y in p)
def _bord(p,d):          # un des deux rails : tracé décalé de d unités au sol, remonté à la hauteur du rail
    q=[]
    for i,(x,y) in enumerate(p):
        a=p[max(0,i-1)]; b=p[min(len(p)-1,i+1)]; du=b[0]-a[0]; dv=-(b[1]-a[1])/COS; n=math.hypot(du,dv) or 1
        q.append((x-dv/n*d*K, y-du/n*d*K*COS-5))
    return q
def troncons(J):         # partie visible de chaque chemin, sans les bouts cachés par les bâtiments
    R={}
    for k,v in J['routes'].items():
        if k=='entree': continue
        v=[p for i,p in enumerate(v) if i==0 or p!=v[i-1]]; c=_long(v); a,b={'m-d':(.2,.96),'c-f':(.2,.82),'f-r':(.2,.8)}.get(k,(.17,.83))
        R[k]=[_pt(v,c,a+(b-a)*i/40) for i in range(41)]
    return R
def anim(style,T,frames,rythme='linear'):
    _n[0]+=1; n=f'rl{_n[0]}'; CSS.append('@keyframes '+n+'{'+''.join(f'{max(0,min(100,t/T*100)):.2f}%{{{s}}}' for t,s in sorted(frames,key=lambda z:z[0]))+'}')
    return f'{style};animation:{n} {T}s {rythme} infinite'
def visible(T,a,b,f=.3): return ([(0,'opacity:0')] if a>0 else [])+[(a,'opacity:0' if a>0 else 'opacity:1'),(min(a+f,b),'opacity:1'),(max(b-f,a+f),'opacity:1'),(b,'opacity:0'),(T,'opacity:0')]
def _ell(l): return ' '.join(f'M{a-c} {b}a{c} {d} 0 1 0 {2*c} 0a{c} {d} 0 1 0 {-2*c} 0Z' for a,b,c,d in l)
def voie(J,T=0,legs=(),dores=()):
    """Rails colorés du ticket suivi. dores : chemins dorés en permanence. legs : (chemin, retour, début, fin) animés sur T secondes."""
    R=troncons(J); o=[]
    def trait(p,col,st): o.append(f'<path mask="url(#rl-cache)" d="{_dp(p)}" fill="none" stroke="{col}" stroke-width="2.6" stroke-linecap="round" {st}/>')
    for k in dores:
        for s in (-1,1): trait(_bord(R[k],s*.62),OR,'')
    for k in dict.fromkeys(l[0] for l in legs):
        fr=[(0,'stroke-dashoffset:100.5')]; ro=[]; N=8
        for (r,ret,a,b) in legs:
            if r!=k: continue
            if ret: ro.append((a,b))
            if ret or fr[-1][1]!='stroke-dashoffset:0':
                fr+=[(a+(b-a)*i/N,f'stroke-dashoffset:{100.5*(ease(i/N) if ret else 1-ease(i/N)):.2f}'.replace(':0.00',':0')) for i in range(N+1)]
        fr+=[(T-.2,fr[-1][1]),(T,'stroke-dashoffset:100.5')]
        for s in (-1,1):
            p=_bord(R[k],s*.62); trait(p,OR,'pathLength="100" stroke-dasharray="100 101" style="'+anim('',T,fr)+'"')
            for a,b in ro:
                fin=max(y for r,ret,x,y in legs if ret)+1.4
                f2=[(0,'stroke-dashoffset:-100.5;opacity:1')]+[(a+(b-a)*i/N,f'stroke-dashoffset:{-100.5*(1-ease(i/N)):.2f};opacity:1') for i in range(N+1)]+[(fin,'stroke-dashoffset:0;opacity:1'),(fin+.8,'stroke-dashoffset:0;opacity:0'),(T,'stroke-dashoffset:0;opacity:0')]
                trait(p,ROUGE,'pathLength="100" stroke-dasharray="100 101" style="'+anim('',T,f2)+'"')
    m='<mask id="rl-cache" maskUnits="userSpaceOnUse" x="0" y="0" width="1080" height="780"><rect width="1080" height="780" fill="#fff"/>'+''.join(f'<ellipse cx="{a}" cy="{b}" rx="{c}" ry="{d}"/>' for a,b,c,d in CACHE)+'</mask>'
    return f'<svg aria-hidden="true" width="1080" height="780" style="position:absolute;left:0;top:0;pointer-events:none"><defs>{m}</defs>{"".join(o)}</svg>'
NOMS={'parchemins':'parchemins','potions':'potions magiques','armes':'armes et armures'}
def wagons(J,T,tickets,verre=''):
    """tickets : [(clé, 'back'|'front', suivi, [(chemin, retour, début, fin), ...])]"""
    R=troncons(J); o=[]; N=20
    for cle,metier,suivi,legs in tickets:
        for (k,ret,a,b) in legs:
            q='parchemins' if k[0]=='c' else {'back':'potions','front':'armes'}[metier]; img=W_IMG[q+('_retour' if ret and q!='parchemins' else '')]
            p=R[k][::-1] if ret else R[k]; c=_long(p); P=[_pt(p,c,ease(i/N)) for i in range(N+1)]
            mv=[];cap=[];der=None
            for i,(x,y) in enumerate(P):
                t=a+(b-a)*i/N; mv.append((t,f'transform:translate({x:.1f}px,{y:.1f}px)')); u=min(i,N-1); (x1,y1),(x2,y2)=P[u],P[u+1]
                h=round(((math.degrees(math.atan2(-(y2-y1)/COS,x2-x1))+45)%360)/22.5)%16
                if h!=der: cap.append((t,h)); der=h
            mv=[(0,mv[0][1])]+mv+[(T,mv[-1][1])]; cap=[(0,cap[0][1])]+cap+[(T,cap[-1][1])]
            dep=anim('position:absolute;left:0;top:0',T,mv); op=anim('position:absolute;inset:0;opacity:0',T,visible(T,a,b))
            devant=[(391,528,45,44)]+([(581,450,76,58)] if k in ('r-m','f-r') else [])
            sp=anim(f'position:absolute;left:{-Z//2}px;top:{-Z*.723-4:.0f}px;width:{Z}px;height:{Z}px;background:url({img}) 0 0 / {Z*16}px {Z}px no-repeat',T,[(t,f'background-position:{-h*Z}px 0') for t,h in cap],'steps(1,end)')
            puce=(verre+(';background:rgba(60,40,4,.8);border-color:#fbbf24;color:#ffe08a' if suivi else ';color:#fff')) if not ret else 'background:rgba(110,16,16,.88);border:1px solid #ff8a80;color:#fff'
            o.append(f'<div class="wagon" style="{op}"><div style="position:absolute;inset:0;clip-path:path(evenodd,\'M0 0H1080V780H0Z {_ell(devant)}\')"><div style="{dep}"><div role="img" aria-label="Wagonnet du ticket {cle} : {NOMS[q]}{", renvoyé" if ret else ""}" style="{sp}"></div></div></div>'
                     f'<div style="{dep}"><div style="position:absolute;left:-40px;top:-82px;width:80px;text-align:center"><span style="{puce};border-radius:999px;padding:2px 8px;font-size:11px;font-weight:700;white-space:nowrap">{"↩ " if ret else ""}{cle}</span></div></div></div>')
    return f'<div style="position:absolute;inset:0;pointer-events:none">{"".join(o)}</div>'
def css():
    s='<style>'+''.join(CSS)+'@media (prefers-reduced-motion:reduce){.wagon{display:none}}</style>'; CSS.clear(); return s
