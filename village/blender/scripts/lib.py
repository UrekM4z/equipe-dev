import bpy, math, random
from mathutils import Vector
def reset(seed=3):
    random.seed(seed); bpy.ops.wm.read_factory_settings(use_empty=True)
def hx(h): h=h.lstrip('#'); return tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))
M={}
def mat(name,col,rough=.8,emit=None,metal=0,strength=3):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*hx(col),1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*hx(emit),1); b.inputs['Emission Strength'].default_value=strength
    M[name]=m; return m
def base_mats():
    M.clear()
    for k,v in dict(stone='#b8bfc9',stone2='#8e96a3',roof='#2f5fd0',wood='#6b4423',wood2='#8a5a2b',grass='#3c7a4a',dirt='#6b5a45',snow='#f4f7fb',gold='#f5c542',dark='#1d2233',leaf='#2f6b45',banner='#2a4fb8',skin='#f0c49c',iron='#5b6472',sand='#e2cc95').items(): mat(k,v)
    mat('win','#ffcf6b',emit='#ffb347')
def obj(o,m,bev=0.04):
    o.data.materials.append(M[m])
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2
    return o
def box(loc,size,m,bev=0.04,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(location=loc,rotation=rot); o=bpy.context.object; o.scale=(size[0]/2,size[1]/2,size[2]/2); return obj(o,m,bev)
def cyl(loc,r,h,m,v=16,bev=0.03,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=h,location=(loc[0],loc[1],loc[2]+h/2),rotation=rot); return obj(bpy.context.object,m,bev)
def cone(loc,r,h,m,v=16,r2=0,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r2,depth=h,location=(loc[0],loc[1],loc[2]+h/2),rotation=rot); return obj(bpy.context.object,m,0)
def sphere(loc,r,m,sub=2,scale=(1,1,1)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=r,location=loc); o=bpy.context.object; o.scale=scale; return obj(o,m,0)
def flag(loc,h,col='gold'):
    cyl(loc,.03,h,'wood',8,0); box((loc[0]+.28,loc[1],loc[2]+h-.2),(.55,.03,.35),col,0)
def plateau(top='grass',snow=True,r=6.0,path=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=r+.2,depth=1.2,location=(0,0,-.6),rotation=(0,0,math.pi/8)); obj(bpy.context.object,'stone2',.15)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=r,depth=.18,location=(0,0,.05),rotation=(0,0,math.pi/8)); obj(bpy.context.object,top,.08)
    if snow:
        for i in range(14):
            a=random.uniform(0,2*math.pi); rr=random.uniform(r-2.4,r-1.2)
            rad=random.uniform(.35,.65); sphere((rr*math.cos(a),rr*math.sin(a),.15),1,'snow',1,scale=(rad,rad,.05))
    if path: box((0,-4.3,.15),(1.3,3.2,.06),'dirt',.02)
def pine(x,y,s=1.0):
    cyl((x,y,.14),.12*s,.4*s,'wood',6,0)
    for (r,h,z) in [(.7,1.0,.45),(.55,.9,.95),(.38,.8,1.4)]: cone((x,y,z*s),r*s,h*s,'leaf',8)
    cone((x,y,1.75*s),.22*s,.5*s,'snow',8)
def render(out,name,ortho=15.5,target_z=2.4,res=900,samples=48,glb=True):
    sc=bpy.context.scene
    bpy.ops.object.camera_add(rotation=(math.radians(58),0,math.radians(45)))
    cam=bpy.context.object; cam.data.type='ORTHO'; cam.data.ortho_scale=ortho; sc.camera=cam
    cam.location=Vector((0,0,target_z))+Vector((1,-1,0)).normalized()*16*math.sin(math.radians(58))+Vector((0,0,16*math.cos(math.radians(58))))
    bpy.ops.object.light_add(type='SUN',rotation=(math.radians(50),math.radians(10),math.radians(-30))); s=bpy.context.object; s.data.energy=3.2; s.data.angle=math.radians(8); s.data.color=(1,.95,.88)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(.55,.62,.8,1); bg.inputs[1].default_value=.6
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=samples; sc.cycles.use_denoising=True
    sc.render.film_transparent=True; sc.render.resolution_x=res; sc.render.resolution_y=res
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
    sc.render.filepath=f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)
    if glb:
        for o in list(bpy.data.objects):
            if o.type in ('CAMERA','LIGHT'): bpy.data.objects.remove(o)
        bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb',export_apply=True)
