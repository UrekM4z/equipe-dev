# Le marché-gare : la voie le traverse à découvert, les étals bordent deux quais, une barrière à chaque bout.
import sys,math,random; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from lib import *
import gares
reset(11); base_mats(); gares.mats_portes()
for k,v in dict(red='#d9443b',blue='#2f6fd6',green='#2e9e5b',yellow='#e8b23a',white='#f2efe6',water='#4cc3f0',fruitA='#f6c344',fruitB='#e8632b',fruitC='#8bc34a',cloth='#7b4fb3',quai='#a99c86',quai2='#8c806c').items(): mat(k,v)
mat('lampem','#ffe2a0',emit='#ffbf4a',strength=7)
plateau(path=True)
A=math.pi/4                                        # la voie suit la droite de l'écran
def Q(u,v,z): return ((u-v)/math.sqrt(2),(u+v)/math.sqrt(2),z)
def bloc(u,v,z,su,sv,sz,m,bev=.03,rx=0): return box(Q(u,v,z),(su,sv,sz),m,bev,rot=(rx,0,A))
for s in (1,-1):                                   # quais dallés de part et d'autre
    bloc(0,2.75 if s>0 else -4.0,.12,7.6,2.3 if s>0 else 4.7,.26,'quai',.05)      # devant, le quai est profond : aucun toit ne passe devant la voie
    for i in range(9): bloc(-3.4+.85*i,1.68*s,.2,.8,.24,.2,'quai2',.03)
def etal(u,v,l,col,sens,bas=0):                          # sens : -1 ouvert vers la caméra
    z=.25; bloc(u,v,z+.42,l,.95,.84,'wood2'); bloc(u,v+.5*sens,z+.45,l-.1,.05,.6,'wood',0)
    for du in (-l/2+.08,l/2-.08):
        for dv in (-.6,.6): cyl(Q(u+du,v+dv,z),.06,(1.95 if dv*sens<0 else 1.6)-bas,'wood',6,0)
    n=6
    for i in range(n): bloc(u-l/2+l*(i+.5)/n,v+.08*sens,z+1.86-bas,l/n,1.75,.08,col if i%2==0 else 'white',.01,rx=-sens*math.radians(-13))
    bloc(u,v+.02,z+2.0-bas,l*.9,1.3,.07,'snow',.02,rx=-sens*math.radians(-13))
    for j,m in enumerate(['fruitA','fruitB','fruitC']):
        p=u-l/2+l*(j+.5)/3; bloc(p,v+.12*sens,z+.92,l/3-.12,.6,.16,'wood',.01)
        for k in range(5): sphere(Q(p+random.uniform(-.2,.2),v+.12*sens+random.uniform(-.18,.18),z+1.06),.12,m,1)
etal(-2.4,3.0,2.3,'red',-1); etal(2.3,3.0,2.3,'blue',-1); etal(-2.4,-5.3,2.2,'green',-1,.3); etal(2.4,-5.3,2.2,'yellow',-1,.3)
# fontaine au fond, entre les étals
cyl(Q(0,3.4,.2),.95,.42,'stone',14); cyl(Q(0,3.4,.6),.8,.05,'water',14,0); cyl(Q(0,3.4,.3),.16,1.2,'stone',8); cyl(Q(0,3.4,1.45),.42,.12,'stone',12); sphere(Q(0,3.4,1.66),.16,'water',2)
for (u,v) in [(-3.6,1.95),(3.6,1.95),(-.75,-6.0),(.75,-6.0)]:   # lampadaires
    cyl(Q(u,v,.2),.06,1.7,'iron',6,0); box(Q(u,v,2.0),(.26,.26,.32),'lampem',.03); cone(Q(u,v,2.16),.26,.2,'iron',6)
for (u,v) in [(-.35,-3.7),(.35,-3.9)]: cyl(Q(u,v,.22),.3,.7,'wood2',12,.03)
for (u,v) in [(4.0,2.9),(-4.1,3.0),(2.9,-3.3)]: box(Q(u,v,.48),(.5,.5,.5),'wood',.03,rot=(0,0,.4))
for (u,v) in [(-2.7,-3.3),(-2.0,-3.5)]: sphere(Q(u,v,.3),.33,'cloth',2,scale=(1,1,1.2))
gares.barriere('marche_e'); gares.barriere('marche_s')
for (u,v) in [(-4.9,3.8),(4.9,3.9)]: pine(*Q(u,v,0)[:2])
render(sys.argv[-1],'marche',target_z=1.6,ortho=15.5)
