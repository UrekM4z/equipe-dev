import sys,math; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from lib import *
import bpy
from mathutils import Matrix, Vector
OUT=sys.argv[-1]; NF=8
def eye_face(z=1.55,y=-.36):
    for x in (-.12,.12): sphere((x,y,z),.05,'dark',1)
    sphere((0,y-.02,z-.1),.045,'skin2',1)
def body(col,col2,legs='dark'):
    for x in (-.14,.14): cyl((x,0,0),.1,.45,legs,8,.02)
    cone((0,0,.4),.42,.85,col,12,r2=.26); cyl((0,0,.78),.3,.12,col2,12,.02)
def arm(s,col,hand='skin',out=.34):
    cyl((s*out,0,.55),.08,.55,col,8,.02,rot=(0,math.radians(-18*s),0)); sphere((s*(out+.1),0,.5),.09,hand,1)
def head(z=1.5): sphere((0,0,z),.38,'skin',2)
def new(seed):
    reset(seed); base_mats(); mat('skin2','#d9967a'); mat('white','#f4f1ea'); mat('purple','#6d3fd6'); mat('purple2','#4b2a9e'); mat('orb','#7de3ff',emit='#38d6ff',strength=10)
    mat('red','#c8372d'); mat('green','#2e8b57'); mat('green2','#1f6b42'); mat('brown','#7a4b2a'); mat('orange','#e0912f'); mat('leather','#8a5a2b'); mat('blue','#2f5fd0'); mat('crimson','#a3243a')
    bpy.ops.mesh.primitive_plane_add(size=6,location=(0,0,0)); bpy.context.object.is_shadow_catcher=True
def snap(): return set(bpy.data.objects)
def group(objs,pivot):
    bpy.ops.object.empty_add(location=pivot); e=bpy.context.object; bpy.context.view_layer.update()
    for o in objs:
        o.parent=e; o.matrix_parent_inverse=e.matrix_world.inverted()
    return e
def root_all():
    bpy.ops.object.empty_add(location=(0,0,0)); r=bpy.context.object; bpy.context.view_layer.update()
    for o in list(bpy.data.objects):
        if o is r or o.parent is not None: continue
        if o.type in ('MESH','EMPTY','LIGHT') and not getattr(o,'is_shadow_catcher',False):
            o.parent=r; o.matrix_parent_inverse=r.matrix_world.inverted()
    r.rotation_euler.z=math.radians(45); return r
def setup_cam():
    sc=bpy.context.scene
    bpy.ops.object.camera_add(rotation=(math.radians(58),0,math.radians(45))); cam=bpy.context.object; cam.data.type='ORTHO'; cam.data.ortho_scale=3.4; sc.camera=cam
    cam.location=Vector((0,0,1.0))+Vector((1,-1,0)).normalized()*16*math.sin(math.radians(58))+Vector((0,0,16*math.cos(math.radians(58))))
    bpy.ops.object.light_add(type='SUN',rotation=(math.radians(50),math.radians(10),math.radians(-30))); s=bpy.context.object; s.data.energy=3.2; s.data.angle=math.radians(8)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(.55,.62,.8,1); bg.inputs[1].default_value=.6
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=20; sc.cycles.use_denoising=True
    sc.render.film_transparent=True; sc.render.resolution_x=320; sc.render.resolution_y=320
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
def frames(name,fn):
    root=root_all(); setup_cam(); sc=bpy.context.scene
    for f in range(NF):
        t=f/NF; fn(t,root)
        sc.render.filepath=f'{OUT}/{name}_{f}.png'; bpy.ops.render.render(write_still=True)
which=sys.argv[-2]
if which=='forgeron':
    new(2); body('red','leather'); box((0,-.3,.62),(.42,.1,.6),'brown',.03); arm(-1,'skin',out=.36)
    head(); eye_face(); sphere((0,-.16,1.3),.27,'brown',2,scale=(1.1,.8,1.1))
    s0=snap(); arm(1,'skin',out=.36)
    box((.55,-.05,.9),(.06,.06,.9),'wood',.01,rot=(0,math.radians(25),0)); box((.74,-.05,1.31),(.34,.22,.22),'iron',.02,rot=(0,math.radians(25),0))
    box((.62,-.38,.12),(.5,.3,.22),'iron',.02)  # petite enclume devant
    g=group([o for o in snap()-s0 if o.location.z>.3],(.36,0,.85))
    def fn(t,r):
        a=math.sin(t*2*math.pi); g.rotation_euler.y=math.radians(-10+40*a); r.location.z=.02*abs(a)
    frames('forgeron',fn)
if which=='sorcier':
    new(3); body('purple','purple2'); cone((0,0,0),.48,.5,'purple',12,r2=.4); arm(1,'purple')
    head(); eye_face(); sphere((0,-.2,1.2),.25,'white',2,scale=(1,.8,1.6))
    cyl((0,0,1.78),.5,.06,'purple2',16,.01); cone((0,0,1.84),.32,.9,'purple2',12); sphere((.1,-.2,2.2),.05,'gold',1)
    s0=snap(); arm(-1,'purple'); cyl((-.52,-.05,0),.035,1.6,'wood',8,0); orb=sphere((-.52,-.05,1.7),.13,'orb',2)
    bpy.ops.object.light_add(type='POINT',location=(-.52,-.3,1.7)); L=bpy.context.object; L.data.energy=15; L.data.color=(.4,.85,1)
    g=group(list(snap()-s0),(-.34,0,.8))
    em=M['orb'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
    def fn(t,r):
        a=math.sin(t*2*math.pi); g.location.z=.8+.18*max(a,0); em.default_value=8+10*(a+1)/2; L.data.energy=10+25*(a+1)/2; orb.scale=(1+.25*(a+1)/2,)*3
    frames('sorcier',fn)
if which=='aventurier':
    new(4); body('brown','leather','leather'); arm(-1,'green'); box((0,.28,.8),(.75,.1,1.1),'green2',.03)
    head(); eye_face(); sphere((0,.06,1.6),.42,'green',2); sphere((0,-.36,1.45),.3,'skin',2,scale=(1,.4,1))
    for x in (-.12,.12): sphere((x,-.47,1.52),.05,'dark',1)
    cyl((-.5,-.1,.55),.3,.07,'wood2',16,.02,rot=(0,math.radians(90),math.radians(20))); sphere((-.54,-.12,.7),.07,'gold',1)
    s0=snap(); arm(1,'green'); box((.55,-.05,.9),(.05,.05,.8),'iron',.01); box((.55,-.05,.55),(.22,.06,.05),'gold',.01)
    g=group(list(snap()-s0),(.34,0,.85))
    def fn(t,r):
        a=math.sin(t*2*math.pi); g.rotation_euler.x=math.radians(-50*max(a,0)+15*min(a,0)); g.rotation_euler.y=math.radians(20*max(a,0)); r.location.z=.03*abs(a)
    frames('aventurier',fn)
if which=='chef':
    new(1); body('blue','gold'); arm(-1,'blue'); box((0,.28,.75),(.9,.1,1.2),'crimson',.03)
    head(); eye_face(); sphere((0,-.18,1.3),.26,'white',2,scale=(1.1,.8,1.2))
    cyl((0,0,1.78),.3,.22,'gold',12,.02)
    for i in range(6): a=2*math.pi*i/6; cone((.26*math.cos(a),.26*math.sin(a),1.98),.07,.16,'gold',6)
    sphere((0,-.29,1.9),.05,'red',1)
    s0=snap(); arm(1,'blue'); cyl((.5,-.05,.1),.035,1.2,'gold',8,0); sphere((.5,-.05,1.35),.09,'gold',1)
    g=group(list(snap()-s0),(.34,0,.85))
    def fn(t,r):
        a=math.sin(t*2*math.pi); g.rotation_euler.x=math.radians(-35*(a+1)/2); r.rotation_euler.z=math.radians(45+8*a)
    frames('chef',fn)
if which=='marchand':
    new(5)
    for x in (-.14,.14): cyl((x,0,0),.1,.4,'dark',8,.02)
    sphere((0,0,.75),.5,'orange',2); cyl((0,0,.7),.5,.1,'red',16,.02)
    arm(1,'orange',out=.46); arm(-1,'orange',out=.46)
    head(1.45); eye_face(1.5); sphere((0,-.18,1.27),.2,'brown',2,scale=(1.2,.7,.6))
    bpy.ops.mesh.primitive_torus_add(major_radius=.3,minor_radius=.12,location=(0,0,1.75)); obj(bpy.context.object,'red',0)
    sphere((0,0,1.83),.26,'red',2,scale=(1,1,.8)); sphere((0,-.36,1.78),.06,'gold',1)
    sphere((.62,-.05,.45),.2,'leather',2,scale=(1,1,1.2)); cyl((.62,-.05,.66),.06,.1,'gold',8,0)
    coin=cyl((-.56,-.05,.55),.1,.03,'gold',14,0,rot=(math.radians(90),0,0)); coin.data.materials[0]=M['gold']
    b=M['gold'].node_tree.nodes['Principled BSDF']; b.inputs['Metallic'].default_value=.8; b.inputs['Roughness'].default_value=.3
    def fn(t,r):
        h=math.sin(t*math.pi); coin.location.z=.6+.9*h; coin.rotation_euler.x=math.radians(90+360*t*2); r.location.z=.02*h
    frames('marchand',fn)
