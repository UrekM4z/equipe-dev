import sys,math; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from lib import *
import bpy
OUT=sys.argv[-1]
def eye_face(z=1.55,y=-.36):
    for x in (-.12,.12): sphere((x,y,z),.05,'dark',1)
    sphere((0,y-.02,z-.1),.045,'skin2',1)
def body(col,col2,legs='dark'):
    for x in (-.14,.14): cyl((x,0,0),.1,.45,legs,8,.02)
    cone((0,0,.4),.42,.85,col,12,r2=.26)
    cyl((0,0,.78),.3,.12,col2,12,.02)
def arms(col,hand='skin',out=.34):
    for s in (-1,1):
        cyl((s*out,0,.55),.08,.55,col,8,.02,rot=(0,math.radians(-18*s),0))
        sphere((s*(out+.1),0,.5),.09,hand,1)
def head(z=1.5): sphere((0,0,z),.38,'skin',2)
def new(seed):
    reset(seed); base_mats(); mat('skin2','#d9967a'); mat('white','#f4f1ea'); mat('purple','#6d3fd6'); mat('purple2','#4b2a9e'); mat('orb','#7de3ff',emit='#38d6ff',strength=10)
    mat('red','#c8372d'); mat('green','#2e8b57'); mat('green2','#1f6b42'); mat('brown','#7a4b2a'); mat('orange','#e0912f'); mat('leather','#8a5a2b'); mat('blue','#2f5fd0'); mat('blue2','#1e3f99'); mat('crimson','#a3243a')
    bpy.ops.mesh.primitive_plane_add(size=6,location=(0,0,0)); p=bpy.context.object; p.is_shadow_catcher=True
def go(name):
    from mathutils import Matrix
    R=Matrix.Rotation(math.radians(45),3,'Z')
    for o in bpy.data.objects:
        if o.type in ('MESH','LIGHT') and not o.is_shadow_catcher:
            o.location=R@o.location; o.rotation_euler.z+=math.radians(45)
    render(OUT,name,ortho=3.4,target_z=1.0,res=600,samples=48)
# Chef
new(1); body('blue','gold'); arms('blue')
box((0,.28,.75),(.9,.1,1.2),'crimson',.03)   # cape
head(); eye_face(); sphere((0,-.18,1.3),.26,'white',2,scale=(1.1,.8,1.2))
cyl((0,0,1.78),.3,.22,'gold',12,.02)
for i in range(6): a=2*math.pi*i/6; cone((.26*math.cos(a),.26*math.sin(a),1.98),.07,.16,'gold',6)
sphere((0,-.29,1.9),.05,'red',1)
cyl((.5,-.05,.1),.035,1.2,'gold',8,0); sphere((.5,-.05,1.35),.09,'gold',1)
go('chef')
# Forgeron
new(2); body('red','leather'); box((0,-.3,.62),(.42,.1,.6),'brown',.03); arms('skin',out=.36)
head(); eye_face(); sphere((0,-.16,1.3),.27,'brown',2,scale=(1.1,.8,1.1))
box((.55,-.05,.9),(.06,.06,.9),'wood',.01,rot=(0,math.radians(25),0)); box((.74,-.05,1.31),(.34,.22,.22),'iron',.02,rot=(0,math.radians(25),0))
go('forgeron')
# Sorcier
new(3); body('purple','purple2'); cone((0,0,0),.48,.5,'purple',12,r2=.4)
arms('purple')
head(); eye_face(); sphere((0,-.2,1.2),.25,'white',2,scale=(1,.8,1.6))
cyl((0,0,1.78),.5,.06,'purple2',16,.01); cone((0,0,1.84),.32,.9,'purple2',12)
sphere((.1,-.2,2.2),.05,'gold',1)
cyl((-.52,-.05,0),.035,1.6,'wood',8,0); sphere((-.52,-.05,1.7),.13,'orb',2)
bpy.ops.object.light_add(type='POINT',location=(-.52,-.3,1.7)); bpy.context.object.data.energy=15; bpy.context.object.data.color=(.4,.85,1)
go('sorcier')
# Aventurier
new(4); body('brown','leather','leather'); arms('green')
box((0,.28,.8),(.75,.1,1.1),'green2',.03)
head(); eye_face()
sphere((0,.06,1.6),.42,'green',2,scale=(1,1,1.05)); sphere((0,-.36,1.45),.3,'skin',2,scale=(1,.4,1))
for x in (-.12,.12): sphere((x,-.47,1.52),.05,'dark',1)
box((.55,-.05,.9),(.05,.05,.8),'iron',.01); box((.55,-.05,.55),(.22,.06,.05),'gold',.01)
cyl((-.5,-.1,.55),.3,.07,'wood2',16,.02,rot=(0,math.radians(90),math.radians(20))); sphere((-.54,-.12,.7),.07,'gold',1)
go('aventurier')
# Marchand
new(5); for_x=None
for x in (-.14,.14): cyl((x,0,0),.1,.4,'dark',8,.02)
sphere((0,0,.75),.5,'orange',2,scale=(1,1,1.05)); cyl((0,0,.7),.5,.1,'red',16,.02)
arms('orange',out=.46)
head(1.45); eye_face(1.5); sphere((0,-.18,1.27),.2,'brown',2,scale=(1.2,.7,.6))
bpy.ops.mesh.primitive_torus_add(major_radius=.3,minor_radius=.12,location=(0,0,1.75)); obj(bpy.context.object,'red',0)
sphere((0,0,1.83),.26,'red',2,scale=(1,1,.8)); sphere((0,-.36,1.78),.06,'gold',1)
sphere((.62,-.05,.45),.2,'leather',2,scale=(1,1,1.2)); cyl((.62,-.05,.66),.06,.1,'gold',8,0)
for i in range(3): cyl((-.6,-.1,.05+i*.05),.12,.04,'gold',12,0)
go('marchand')
