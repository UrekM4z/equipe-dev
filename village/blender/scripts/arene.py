import sys,math; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from lib import *
reset(9); base_mats()
mat('wall','#cbbfa8'); mat('wall2','#a8997e'); mat('vert','#2fa66a'); mat('torch','#ffb347',emit='#ff8a00',strength=10)
plateau(path=True)
N=28; R=4.0
# mur circulaire en segments avec arcades
for i in range(N):
    a=2*math.pi*i/N
    x,y=R*math.cos(a),R*math.sin(a)
    box((x,y,.14+1.1),(.7,.95,2.2),'wall',.03,rot=(0,0,a))
    box((x*1.09,y*1.09,.14+.65),(.12,.42,.9),'dark',0,rot=(0,0,a))
    box((x,y,2.42),(.72,.5,.3),'wall2',.02,rot=(0,0,a)) if i%2==0 else None
# gradins
for (r,z,h) in [(3.4,.14,1.7),(2.95,.14,1.25),(2.5,.14,.8)]:
    n=int(2*math.pi*r/.6)
    for i in range(n):
        t=2*math.pi*i/n; box((r*math.cos(t),r*math.sin(t),z+h/2),(.5,.64,h),'wall2',.02,rot=(0,0,t))
bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=2.3,depth=.2,location=(0,0,.2)); obj(bpy.context.object,'sand',.02)
# entrée
box((R*math.cos(-math.pi/2),R*math.sin(-math.pi/2)-.1,.14+1.3),(1.6,1.0,2.6),'wall2',.04)
box((0,-R-.62,.14+.8),(.9,.1,1.4),'dark',0)
# mannequins d'entraînement + épées croisées
for (x,y) in [(-.8,.3),(.9,-.4)]:
    cyl((x,y,.3),.08,1.0,'wood',8,0); box((x,y,1.1),(.7,.12,.12),'wood',.02); sphere((x,y,1.4),.22,'wood2',2)
for s in (-1,1):
    box((0,.9,.75),(.08,.08,1.6),'iron',.01,rot=(0,math.radians(30*s),0))
# fanions + torches
for i in range(6):
    a=2*math.pi*i/6+.3; x,y=(R+.1)*math.cos(a),(R+.1)*math.sin(a)
    cyl((x,y,2.4),.04,1.2,'wood',6,0); box((x+.25,y,3.35),(.5,.03,.32),'vert',0)
for (x,y) in [(-.9,-R-.7),(.9,-R-.7)]:
    cyl((x,y,.14),.07,1.4,'wood',6,0); sphere((x,y,1.65),.16,'torch',1)
for (x,y) in [(-4.8,-2.4),(4.9,-1.8),(-4.2,3.6),(4.3,3.8)]: pine(x,y)
render(sys.argv[-1],'arene',target_z=1.6,ortho=15.5)
