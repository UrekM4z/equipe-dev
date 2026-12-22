# L'arène : deux étages d'arcades, plus hauts à l'arrière, des feux de camp sur les tours et au centre.
import sys,math; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from lib import *
import gares
reset(9); base_mats(); gares.mats_portes()
mat('wall','#cdbf9f'); mat('wall2','#a8977a'); mat('vert','#2fa66a'); mat('ombrea','#3a3029'); mat('braise','#ff8a2a',emit='#ff5a00',strength=2.5); mat('bois_feu','#4a2e1a')
plateau(path=True)
N=32; R=4.0; FOND=3*math.pi/4                      # FOND : la direction opposée à la caméra
def haut(a): return 3.15+1.5*max(0,math.cos(a-FOND))**1.0
ENTREES=[gares.GARES[n]['ang'] for n in ('arene_e','arene_f','arene_s')]
ecart=lambda a,b: abs((a-b+math.pi)%(2*math.pi)-math.pi)
for i in range(N):
    a=2*math.pi*i/N; x,y=math.cos(a),math.sin(a); h=haut(a)
    box((R*x,R*y,h/2),(.8,.84,h),'wall' if i%2 else 'wall2',.03,rot=(0,0,a))
    box((R*x,R*y,h+.08),(.98,.84,.16),'wall2',.02,rot=(0,0,a))
    if i%2==0: box((1.03*R*x,1.03*R*y,h+.36),(.42,.52,.42),'wall',.03,rot=(0,0,a))
    if min(ecart(a,e) for e in ENTREES)>.42:
        for z,k in ((.75,1.0),(2.05,.8)) if h>2.6 else ((.75,1.0),):
            box((1.103*R*x,1.103*R*y,z),(.05,.42,.8*k),'ombrea',0,rot=(0,0,a)); cyl((1.09*R*x,1.09*R*y,z+.4*k),.21,.06,'ombrea',10,0,rot=(0,math.pi/2,a))
    box((1.05*R*x,1.05*R*y,1.5),(.9,.84,.14),'wall2',.02,rot=(0,0,a))
for (r,h) in [(3.4,2.5),(2.95,2.1),(2.5,1.75)]:    # gradins, plus hauts au fond
    n=int(2*math.pi*r/.6)
    for i in range(n):
        t=2*math.pi*i/n; hh=h+.9*max(0,math.cos(t-FOND)) ; box((r*math.cos(t),r*math.sin(t),hh/2),(.5,.66,hh),'wall2' if i%2 else 'wall',.02,rot=(0,0,t))
cyl((0,0,0),2.3,1.4,'sand',32,.02)
def feu(x,y,z,s):                                 # bûches en étoile et braises : la flamme est animée par le village
    for k in range(5): box((x+.2*s*math.cos(k*1.257),y+.2*s*math.sin(k*1.257),z+.1*s),(.62*s,.14*s,.14*s),'bois_feu',.02,rot=(0,.35,k*1.257))
    sphere((x,y,z+.12*s),.2*s,'braise',1)
    for k in range(8): sphere((x+.46*s*math.cos(k*.785),y+.46*s*math.sin(k*.785),z+.05*s),.11*s,'stone2',1)
FEUX=[(.5,-.1,1.4,1.5)]
for a in (FOND,FOND+1.05,FOND-1.05,FOND+2.45,FOND-2.45):    # cinq tours coiffées d'un feu
    x,y=(R+.1)*math.cos(a),(R+.1)*math.sin(a); h=haut(a)+.75
    cyl((x,y,0),.72,h,'wall2',10,.03); cyl((x,y,h),.88,.2,'wall',10,.03); FEUX.append((x,y,h+.2,1.0))
for f in FEUX: feu(*f)
for (x,y,z,e) in [(.5,-.1,2.6,55)]+[(f[0],f[1],f[2]+.8,16) for f in FEUX[1:]]:
    bpy.ops.object.light_add(type='POINT',location=(x,y,z)); l=bpy.context.object; l.data.energy=e; l.data.color=(1,.5,.18)
for (x,y) in [(-1.2,.9),(-.5,1.5)]:               # mannequins d'entraînement
    cyl((x,y,1.4),.08,.9,'wood',8,0); box((x,y,2.05),(.6,.12,.12),'wood',.02); sphere((x,y,2.35),.2,'wood2',2)
for nom in ('arene_e','arene_f','arene_s'):
    P,ang=gares.repere(nom)
    box(P(-.75,0,1.75),(1.2,3.6,3.5),'wall',.05,rot=(0,0,ang)); box(P(-.75,0,3.55),(1.4,3.8,.2),'wall2',.03,rot=(0,0,ang))
    for b in (-1.55,-.5,.5,1.55): box(P(-.35,b,3.85),(.4,.5,.42),'wall',.03,rot=(0,0,ang))
    gares.entree(nom,'wall2','iron','grille')
    for b in (-2.05,2.05): cyl(P(-.3,b,3.6),.04,1.3,'wood',6,0); box(P(-.3,b+.28,4.65),(.03,.52,.36),'vert',0,rot=(0,0,ang))
for (x,y) in [(-4.2,4.2),(4.6,3.6)]: pine(x,y)
render(sys.argv[-1],'arene',target_z=1.6,ortho=15.5)
