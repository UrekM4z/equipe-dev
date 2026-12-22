# La forge : un grand four sombre, sa coulée de lave, et une galerie de rails de chaque côté.
import sys,math; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from lib import *
import gares
from mathutils import Matrix
reset(5); base_mats(); gares.mats_portes()
mat('basalte','#514e5a',rough=.9); mat('basalte2','#3b3944',rough=.9); mat('ardoise','#262a36',rough=.75); mat('cuivre','#a2602f',rough=.4,metal=.6)
mat('lave','#ff7a1a',emit='#ff3c00',strength=1.1); mat('lave2','#ffc04a',emit='#ff7a08',strength=1.6); mat('acier','#7d8290',rough=.5,metal=.3); mat('porte_f','#8a4b24',rough=.5,metal=.3)
plateau()
D=-math.pi/4                                      # la bouche du four regarde la caméra, entre les deux galeries
def Q(a,b,z): return (a*math.cos(D)-b*math.sin(D), a*math.sin(D)+b*math.cos(D), z)
# corps du four : fût qui se resserre, cerclé de cuivre
for (z,h,r,r2,m) in [(.05,.6,3.1,3.0,'basalte2'),(.65,2.6,2.75,2.45,'basalte'),(3.25,.35,2.7,2.7,'basalte2'),(3.6,1.5,2.4,1.5,'basalte'),(5.1,.3,1.7,1.7,'cuivre'),(5.4,1.9,1.35,1.05,'basalte2'),(7.3,.35,1.35,1.35,'basalte')]:
    cone((-.3,.3,z),r,h,m,12,r2=r2,rot=(0,0,math.pi/12))
cyl((-.3,.3,7.62),.95,.06,'lave',12,0)
for z in (1.6,2.7): cone((-.3,.3,z),2.75-.115*(z-.65)+.06,.14,'cuivre',12,r2=2.75-.115*(z-.65)+.05,rot=(0,0,math.pi/12))
for i in range(12):                               # créneaux
    a=2*math.pi*i/12; box((-.3+2.55*math.cos(a),.3+2.55*math.sin(a),3.75),(.42,.5,.4),'basalte2',.04,rot=(0,0,a))
for i in range(8):                                # fentes où l'on voit le feu
    a=2*math.pi*i/8+.2; r=2.03
    if abs((a-D+math.pi)%(2*math.pi)-math.pi)>.5: box((-.3+r*math.cos(a),.3+r*math.sin(a),4.25),(.12,.2,.6),'lave2',0,rot=(0,-.5,a))
# la grande bouche
def arc(a,ep,r,h,m):
    prof=[(-r,.3),(r,.3)]+[(r*math.cos(t),h+r*math.sin(t)) for t in [math.pi*i/12 for i in range(13)]]
    n=len(prof); v=[Q(a,b,z) for b,z in prof]+[Q(a+ep,b,z) for b,z in prof]
    f=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    me=bpy.data.meshes.new('arc'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('arc',me); bpy.context.collection.objects.link(o); o.data.materials.append(M[m]); return o
arc(1.9,1.0,1.75,1.45,'basalte2'); arc(2.55,.42,1.3,1.4,'lave'); arc(2.9,.1,.85,1.2,'lave2')
for i in range(11):
    t=math.pi*(i+.5)/11; o=box(Q(2.95,1.55*math.cos(t),1.4+1.55*math.sin(t)),(.5,.42,.5),'acier' if i%2 else 'basalte',.04)
    o.rotation_mode='QUATERNION'; o.rotation_quaternion=(Matrix.Rotation(D,3,'Z')@Matrix.Rotation(t-math.pi/2,3,'X')).to_quaternion()
for b in (-1.55,1.55): box(Q(2.95,b,.75),(.6,.5,1.35),'basalte',.05,rot=(0,0,D))
# la coulée puis le bassin
box(Q(3.35,0,.34),(1.1,1.1,.12),'lave',0,rot=(0,0,D))
for b in (-.7,.7): box(Q(3.5,b,.34),(1.0,.24,.5),'basalte2',.04,rot=(0,0,D))
cyl(Q(4.75,0,.02),1.35,.36,'basalte2',14,.05); cyl(Q(4.75,0,.3),1.08,.12,'lave',14,0)
for i in range(10):
    a=2*math.pi*i/10+.3; p=Q(4.75,0,0); box((p[0]+1.25*math.cos(a),p[1]+1.25*math.sin(a),.4),(.34,.5,.26),'basalte',.05,rot=(0,0,a))
for (q,e) in [(Q(4.3,0,1.6),150),(Q(3.2,0,1.6),110)]:
    bpy.ops.object.light_add(type='POINT',location=q); l=bpy.context.object; l.data.energy=e; l.data.color=(1,.42,.1)
# les deux galeries de rails, toit d'ardoise
for nom in ('forge_e','forge_s'):
    P,ang=gares.repere(nom)
    box(P(-1.6,0,1.35),(2.7,3.3,2.6),'basalte',.05,rot=(0,0,ang))
    v=[P(a,b,z) for a in (-3.0,.12) for b,z in ((-1.95,2.55),(1.95,2.55),(0,4.0))]
    me=bpy.data.meshes.new('toit'); me.from_pydata(v,[],[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)]); me.update()
    o=bpy.data.objects.new('toit',me); bpy.context.collection.objects.link(o); o.data.materials.append(M['ardoise'])
    box(P(-1.45,0,4.0),(3.2,.2,.18),'cuivre',.02,rot=(0,0,ang))
    gares.entree(nom,'acier','porte_f',lueur='#ff5a00')
    for b in (-1.95,1.95): sphere(P(.35,b,2.2),.17,'lave2',1); box(P(.2,b,1.95),(.3,.08,.3),'acier',0,rot=(0,0,ang))
# enclume et lingots, à l'écart des rails
box((3.4,2.9,.4),(.5,.5,.7),'acier',.03); box((3.4,2.9,.86),(1.1,.45,.28),'acier',.04)
for i in range(3): box((-3.4,-2.6+i*.0,.2+.22*i),(1.1-.2*i,.35,.2),'cuivre',.03)
for (x,y) in [(-4.0,3.9),(3.9,4.2),(-4.6,1.2)]: pine(x,y)
render(sys.argv[-1],'forge',target_z=2.8,ortho=16)
