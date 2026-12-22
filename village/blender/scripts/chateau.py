import bpy, math, sys, random
from mathutils import Vector
random.seed(3)
OUT=sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def mat(name,col,rough=.8,emit=None,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=3
    return m
def hx(h): h=h.lstrip('#'); return tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))
M={k:mat(k,hx(v)) for k,v in dict(stone='#b8bfc9',stone2='#8e96a3',roof='#2f5fd0',wood='#6b4423',grass='#3c7a4a',dirt='#6b5a45',snow='#f4f7fb',gold='#f5c542',dark='#1d2233',leaf='#2f6b45',banner='#2a4fb8').items()}
M['win']=mat('win',hx('#ffcf6b'),emit=hx('#ffb347'))
def obj(o,m,bev=0.04):
    o.data.materials.append(M[m])
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2
    bpy.ops.object.shade_smooth() if False else None
    return o
def box(loc,size,m,bev=0.04,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(location=loc,rotation=rot); o=bpy.context.object; o.scale=(size[0]/2,size[1]/2,size[2]/2); return obj(o,m,bev)
def cyl(loc,r,h,m,v=16,bev=0.03):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=h,location=(loc[0],loc[1],loc[2]+h/2)); return obj(bpy.context.object,m,bev)
def cone(loc,r,h,m,v=16):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,depth=h,location=(loc[0],loc[1],loc[2]+h/2)); return obj(bpy.context.object,m,0)
def merlons_ring(c,r,z,n,m='stone'):
    for i in range(n):
        a=2*math.pi*i/n; box((c[0]+r*math.cos(a),c[1]+r*math.sin(a),z+.18),(.28,.28,.36),m,.02,rot=(0,0,a))
def flag(loc,h,col='gold'):
    cyl(loc,.03,h,'wood',8,0)
    box((loc[0]+.28,loc[1],loc[2]+h-.2),(.55,.03,.35),col,0)
# terrain: plateau with cliff
bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=6.2,depth=1.2,location=(0,0,-.6),rotation=(0,0,math.pi/8)); o=obj(bpy.context.object,'stone2',.15)
bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=6.0,depth=.18,location=(0,0,.05),rotation=(0,0,math.pi/8)); obj(bpy.context.object,'grass',.08)
for i in range(14):
    a=random.uniform(0,2*math.pi); r=random.uniform(4.2,5.6)
    bpy.ops.mesh.primitive_cylinder_add(vertices=7,radius=random.uniform(.4,.8),depth=.06,location=(r*math.cos(a),r*math.sin(a),.16)); obj(bpy.context.object,'snow',.02)
# path
box((0,-4.3,.15),(1.3,3.2,.06),'dirt',.02)
# curtain walls
S=3.0; H=1.8
for (x,y,sx,sy) in [(0,S,2*S,.5),(0,-S,2*S,.5),(S,0,.5,2*S),(-S,0,.5,2*S)]:
    box((x,y,.14+H/2),(sx,sy,H),'stone')
    n=9
    for i in range(n):
        t=-S+.35+i*(2*S-.7)/(n-1)
        p=(t,y,.14+H+.18) if sx>sy else (x,t,.14+H+.18)
        box(p,(.3,.6,.36) if sx>sy else (.6,.3,.36),'stone',.02)
# gate
box((0,-S-.05,.14+.65),(1.1,.6,1.3),'dark',.02)
bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.55,depth=.6,location=(0,-S-.05,.14+1.3),rotation=(math.pi/2,0,0)); obj(bpy.context.object,'dark',0)
box((0,-S-.38,.14+.6),(.9,.06,1.2),'wood',.01)
# corner towers
for (x,y) in [(S,S),(-S,S),(S,-S),(-S,-S)]:
    cyl((x,y,.14),.85,3.0,'stone',20)
    cyl((x,y,3.14),.98,.25,'stone2',20)
    merlons_ring((x,y),.88,3.39,10)
    cone((x,y,3.4),1.05,1.9,'roof',20)
    flag((x,y,5.25),.9,'gold')
    for a in (0,math.pi/2,math.pi,3*math.pi/2):
        box((x+.84*math.cos(a-math.pi/4),y+.84*math.sin(a-math.pi/4),2.2),(.18,.18,.38),'win',0,rot=(0,0,a-math.pi/4))
# châtelet des rails : la sortie des wagonnets, face à la caméra
import lib, gares
lib.M.update(M); gares.mats_portes()
_P,_a=gares.repere('chateau')
lib.box(_P(-1.02,0,1.85),(1.7,3.7,3.7),'stone',.06,rot=(0,0,_a)); lib.box(_P(-.95,0,3.75),(1.9,3.9,.22),'stone2',.04,rot=(0,0,_a))
for _b in (-1.6,-.8,0,.8,1.6): lib.box(_P(-.3,_b,4.05),(.36,.44,.42),'stone',.03,rot=(0,0,_a))
gares.entree('chateau','stone2','planche')
for _b in (-1.75,1.75): lib.box(_P(.0,_b,2.75),(.05,.4,1.0),'banner',0,rot=(0,0,_a)); lib.box(_P(.03,_b,2.5),(.05,.18,.18),'gold',0,rot=(0,0,_a))
# keep
box((0,.4,.14+2.3),(2.6,2.6,4.6),'stone')
box((0,.4,.14+4.75),(2.9,2.9,.3),'stone2')
for i in range(6):
    t=-1.25+i*.5
    for p in [(t,.4+1.3),(t,.4-1.3),(1.3,.4+t),(-1.3,.4+t)]:
        box((p[0],p[1],5.4),(.26,.26,.34),'stone',.02)
bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=2.05,depth=2.4,location=(0,.4,5.25+1.2),rotation=(0,0,math.pi/4)); obj(bpy.context.object,'roof',0)
flag((0,.4,7.6),1.3,'gold')
for z in (1.6,3.2):
    for (px,py,rz) in [(0,.4-1.31,0),(1.31,.4,math.pi/2),(-.6,.4-1.31,0),(.6,.4-1.31,0)]:
        box((px,py,z),(.3,.08,.55),'win',0,rot=(0,0,rz))
# banners on keep front
for x in (-.85,.85):
    box((x,.4-1.33,3.5),(.42,.04,1.1),'banner',0)
    box((x,.4-1.35,3.2),(.18,.04,.18),'gold',0)
# trees
for (x,y) in [(-4.6,-1.8),(-3.8,3.9),(4.2,3.6),(-2.4,-4.6)]:
    cyl((x,y,.14),.12,.4,'wood',6,0)
    for k,(r,h,z) in enumerate([(.7,1.0,.45),(.55,.9,.95),(.38,.8,1.4)]):
        cone((x,y,z),r,h,'leaf',8); 
    cone((x,y,1.75),.22,.5,'snow',8)
# camera iso ortho
bpy.ops.object.camera_add(location=(14,-14,13.2),rotation=(math.radians(58),0,math.radians(45)))
cam=bpy.context.object; cam.data.type='ORTHO'; cam.data.ortho_scale=15.5; sc.camera=cam
cam.location=Vector((0,0,2.4))+Vector((1,-1,0)).normalized()*16*math.sin(math.radians(58))+Vector((0,0,16*math.cos(math.radians(58))))
# light
bpy.ops.object.light_add(type='SUN',rotation=(math.radians(50),math.radians(10),math.radians(-30))); s=bpy.context.object; s.data.energy=3.2; s.data.angle=math.radians(8); s.data.color=(1,.95,.88)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(.55,.62,.8,1); bg.inputs[1].default_value=.6
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=48; sc.cycles.use_denoising=True
sc.render.film_transparent=True; sc.render.resolution_x=900; sc.render.resolution_y=900
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
sc.render.filepath=OUT+'/chateau.png'
bpy.ops.render.render(write_still=True)
bpy.ops.export_scene.gltf(filepath=OUT+'/chateau.glb',export_apply=True)
print('DONE')
