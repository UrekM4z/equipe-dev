# Essai n° 2 : la grotte « Livré » avec des mains d'ombre animées et des yeux démoniaques magenta.
# Usage : python grotte2.py <dossier_sortie> [images_anim]   -> grotte2.png (fixe) et anim/grotte2_XX.png (boucle)
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import bpy
from mathutils import Vector

NB = 8                                   # images de la boucle d'animation

def mat_ombre(nom, alpha=.92):
    """Ombre fumée : presque noire, bord magenta (Fresnel), un peu transparente."""
    m = bpy.data.materials.new(nom); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (*hx('#17131f'), 1); b.inputs['Roughness'].default_value = 1
    b.inputs['Alpha'].default_value = alpha
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .35
    r = N.new('ShaderNodeValToRGB'); L.new(lw.outputs['Facing'], r.inputs[0])
    r.color_ramp.elements[0].position = .55; r.color_ramp.elements[0].color = (0, 0, 0, 1)
    r.color_ramp.elements[1].position = 1.0; r.color_ramp.elements[1].color = (*hx('#d23cff'), 1)
    L.new(r.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 2.2
    M[nom] = m; return m

def mat_volute(nom):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*hx('#0b0910'), 1); b.inputs['Roughness'].default_value = 1; b.inputs['Alpha'].default_value = .7
    b.inputs['Emission Strength'].default_value = 0
    M[nom] = m; return m

def griffe(pts, rayon, m, nom='griffe_ombre'):
    """Une griffe d'ombre : courbe effilée (rayon qui diminue jusqu'à 0), facettes low-poly."""
    cu = bpy.data.curves.new(nom, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = rayon; cu.bevel_resolution = 1
    cu.resolution_u = 4; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for i, (q, p) in enumerate(zip(sp.bezier_points, pts)):
        q.co = p; q.handle_left_type = q.handle_right_type = 'AUTO'; q.radius = (1 - i / (len(pts) - 1)) ** 1.3 + .02
    o = bpy.data.objects.new(nom, cu); bpy.context.collection.objects.link(o); o.data.materials.append(m); return o

def main_ombre(base, sens, taille, m, phase, amp=.22, penche=-.12, fumee=True):
    """Bras d'ombre qui sort du sol puis s'ouvre en 4 griffes crochues. Balance en boucle (NB images)."""
    pivot = bpy.data.objects.new('main_ombre', None); bpy.context.collection.objects.link(pivot); pivot.location = base
    pivot.rotation_euler[2] = math.atan2(sens[1], sens[0]) - math.pi / 2
    t = taille; objs = []
    bras = [(0, 0, -.1), (.04 * t, .05 * t, .5 * t), (-.03 * t, .15 * t, 1.0 * t), (0, .25 * t, 1.4 * t)]
    objs.append(griffe([Vector(p) for p in bras], .16 * t, m))
    for k in range(3 if fumee else 0):    # fumée sombre au pied du bras
        o = sphere((random.uniform(-.25, .25) * t, random.uniform(-.25, .25) * t, .08), 1, 'fumee', 1, scale=(.35 * t, .35 * t, .14 * t)); objs.append(o)
    paume = Vector(bras[-1])
    for k, a in enumerate((-.55, -.18, .2, .55)):
        lg = (.55 if k in (1, 2) else .42) * t
        pts = [paume + Vector((a * .2 * t, 0, 0)),
               paume + Vector((a * .5 * t, .1 * lg, .55 * lg)),
               paume + Vector((a * .75 * t, .35 * lg, .95 * lg)),
               paume + Vector((a * .8 * t, .7 * lg, 1.05 * lg)),
               paume + Vector((a * .7 * t, .95 * lg, .8 * lg))]            # griffe crochue qui se referme vers l'avant
        objs.append(griffe(pts, .06 * t, m))
    for o in objs: o.parent = pivot
    # balancement : penche vers l'avant / l'arrière et tourne un peu, boucle parfaite sur NB images
    for f in range(NB + 1):
        ang = 2 * math.pi * f / NB + phase
        pivot.rotation_euler[0] = amp * math.sin(ang) + penche
        pivot.rotation_euler[1] = amp * .6 * math.cos(ang)
        s = 1 + .05 * math.sin(ang * 2)
        pivot.scale = (s, s, s); pivot.keyframe_insert('rotation_euler', frame=f + 1); pivot.keyframe_insert('scale', frame=f + 1)
    for fc in pivot.animation_data.action.fcurves if hasattr(pivot.animation_data.action, 'fcurves') else []:
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
    return pivot

def volute(cx, cy, r0, tours, z, phase, m):
    """Volute blanche qui tourne au sol autour des ombres."""
    pts = []
    for i in range(25):
        a = phase + tours * 2 * math.pi * i / 24; r = r0 * (1 - .35 * i / 24)
        pts.append(Vector((cx + r * math.cos(a), cy + r * math.sin(a), z + .15 * math.sin(i * .7))))
    o = griffe(pts, .045, m, 'volute'); return o

MAINS = []                               # objets des mains et volutes (animés), remplis par construire()

def construire(seed=11, sol=True, mains=True, sapins=True):
    random.seed(seed)
    avant = set(bpy.data.objects)
    mat('roche', '#7d7468', rough=.95); mat('roche2', '#5e574e', rough=.95); mat('mousse', '#6f9452', rough=1)
    mat('vide', '#050307', rough=1); mat('dent', '#d9cfe0', rough=.5)
    mat('oeil', '#ff4fe0', emit='#ff1fc8', strength=40); mat('pupille', '#ffffff', emit='#ffd9fb', strength=12)
    mat('parchemin', '#f1e2b5', rough=.8); mat('herbe', '#7fa05f', rough=1); mat('terre', '#8d7f6b', rough=1)
    ombre = mat_ombre('ombre'); ombre2 = mat_ombre('ombre2', .85); mat_ombre('fumee', .5); vol = mat_volute('volute')

    def rocher(loc, sc, m='roche', sub=2):
        o = sphere(loc, 1, m, sub, scale=sc)
        o.rotation_euler = (random.uniform(-.3, .3), random.uniform(-.3, .3), random.uniform(0, 6.28))
        d = o.modifiers.new('d', 'DISPLACE'); t = bpy.data.textures.new('t', 'CLOUDS'); t.noise_scale = .6
        d.texture = t; d.strength = .35
        return o

    if sol:
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=7.5, depth=.2, location=(0, -1, -.1)); obj(bpy.context.object, 'herbe', 0)
        box((0, -4.2, .02), (1.9, 6.5, .06), 'terre', .02)
    for (x, y, z, sx, sy, sz) in [(-3.6, .6, 1.6, 2.6, 2.6, 2.4), (3.6, .6, 1.6, 2.6, 2.6, 2.4), (0, 2.6, 2.6, 4.6, 2.6, 3.0),
                                  (-2.2, 2.2, 3.6, 2.4, 2.2, 2.0), (2.3, 2.0, 3.5, 2.4, 2.2, 2.0), (0, 1.2, 4.6, 3.0, 2.0, 1.4),
                                  (-5.4, 2.4, 1.0, 2.0, 2.4, 1.8), (5.4, 2.4, 1.0, 2.0, 2.4, 1.8), (0, 4.6, 3.4, 5.0, 2.4, 3.2)]:
        rocher((x, y, z), (sx, sy, sz), random.choice(['roche', 'roche2']))
    for s in (-1, 1):
        rocher((s * 1.9, -.6, 1.1), (.9, .9, 1.4), 'roche2')
        rocher((s * 2.1, -.9, .35), (.8, .7, .5), 'roche')
    rocher((0, -.6, 2.85), (2.6, 1.3, 1.0), 'roche')
    for (x, y, z) in [(-2.4, .9, 4.3), (2.2, .8, 4.2), (0, 1.5, 5.6), (-4.2, 1.3, 3.2), (4.1, 1.2, 3.0)]:
        sphere((x, y, z), 1, 'mousse', 2, scale=(1.2, 1.0, .35))
    sphere((0, -.2, 1.25), 1, 'vide', 3, scale=(1.65, 1.6, 1.55))
    box((0, -.15, .05), (2.6, 1.6, .1), 'vide', 0)
    for i, x in enumerate([-1.3, -.8, -.25, .3, .85, 1.35]):
        h = .55 if i % 2 else .38
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=.16, depth=h, location=(x, -1.25, 2.38 - h / 2), rotation=(math.pi, 0, 0))
        obj(bpy.context.object, 'dent', 0)

    # yeux démoniaques : fentes anguleuses, coin intérieur plus bas (regard furieux), pupille fendue blanche
    def fente(x, z, r, s, m, ep=.05, y=-1.86):
        forme = [(0, 0), (.55, .22), (1.05, .5), (1.2, .58), (.95, .2), (.6, -.05), (.25, -.12)]
        v = [(x + s * px * r, y - ep / 2, z + pz * r) for px, pz in forme] + [(x + s * px * r, y + ep / 2, z + pz * r) for px, pz in forme]
        n = len(forme); f = [tuple(range(n)), tuple(range(n, 2 * n))[::-1]]
        f += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        me = bpy.data.meshes.new('oeil'); me.from_pydata(v, [], f); me.update(); me.validate(); me.normals_make_consistent if False else None
        o = bpy.data.objects.new('oeil', me); bpy.context.collection.objects.link(o); o.data.materials.append(M[m]); return o
    for (x, z, r) in [(0, 1.32, .5), (-1.0, .95, .2), (1.0, 1.85, .17), (.95, .8, .18)]:
        for s in (-1, 1):
            fente(x + s * r * .45, z + r * .07, r * .62, s, 'oeil', .03, -1.87)
            fente(x + s * r * .55, z + r * .12, r * .42, s, 'pupille', .04, -1.9)
    halo = mat('halo', '#ff40e0', emit='#ff40e0', strength=1.5)
    halo.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .06
    bpy.ops.object.light_add(type='POINT', location=(0, -2.3, .9)); l = bpy.context.object; l.data.energy = 45; l.data.color = (1, .25, .9)

    # mains d'ombre : deux qui s'agrippent aux bords de l'entrée, d'autres qui sortent du sol devant la grotte
    avant_mains = set(bpy.data.objects)
    # les bras d'ombre sortent du trou de la grotte (leur base est cachée dans le noir) et se tendent vers le chemin
    for (x, z, dx, t, pen, ph, m) in [(-1.05, .6, -.55, 1.9, -.95, 0, ombre), (1.1, .7, .55, 1.8, -.95, 2.1, ombre),
                                      (-1.0, 1.75, -.8, 1.5, -.85, 3.9, ombre2), (1.05, 1.5, .85, 1.4, -.9, 1.2, ombre2),
                                      (-.25, .45, -.15, 1.4, -1.05, 5.0, ombre), (.45, .45, .35, 1.2, -1.05, 4.4, ombre2)]:
        main_ombre(Vector((x, -1.0, z)), (dx, -1), t, m, ph, .18, pen, False)
    # volutes blanches au sol (comme dans l'exemple), qui tournent
    vs = [volute(0, 0, 3.4, .55, .35 + .25 * i, a, vol) for i, a in enumerate((0, 2.1, 4.2))]
    piv = bpy.data.objects.new('volutes', None); bpy.context.collection.objects.link(piv)
    for v in vs: v.parent = piv
    for f in range(NB + 1):
        piv.rotation_euler[2] = -2 * math.pi / 3 * f / NB; piv.keyframe_insert('rotation_euler', frame=f + 1)
    # (les volutes sont centrées sur l'origine pour tourner ; on les décale ensuite)
    piv.location = (0, -2.4, 0)
    MAINS[:] = list(set(bpy.data.objects) - avant_mains)
    if not mains:
        for o in MAINS: bpy.data.objects.remove(o)
        MAINS.clear()
    mat('feu', '#ff9be8', emit='#ff4fd8', strength=10)
    for s in (-1, 1):
        cyl((s * 3.1, -2.0, 0), .07, 1.5, 'wood', 6, 0); sphere((s * 3.1, -2.0, 1.62), 1, 'feu', 1, scale=(.16, .16, .24))
    if sapins:
        pine(-5.6, -2.8, 1.1); pine(5.4, -3.2, 1.0); pine(-6.2, 1.0, 1.2); pine(6.3, .4, 1.1)
    nouveaux = [o for o in set(bpy.data.objects) - avant]
    for o in list(nouveaux):
        if o.material_slots and all(sl.material and sl.material.name.startswith('snow') for sl in o.material_slots):
            nouveaux.remove(o); bpy.data.objects.remove(o)
    return nouveaux

if __name__ == '__main__':
    out = sys.argv[1]; nb = int(sys.argv[2]) if len(sys.argv) > 2 else NB
    reset(11); base_mats()
    objs = construire()
    vide = bpy.data.objects.new('grotte', None); bpy.context.collection.objects.link(vide)
    for o in objs:
        if o.parent is None: o.parent = vide
    vide.rotation_euler[2] = math.radians(45)
    sc = bpy.context.scene; sc.frame_set(1)
    render(out, 'grotte2', target_z=2.0, ortho=14, res=1000, samples=64, glb=False)
    if nb:
        os.makedirs(os.path.join(out, 'anim'), exist_ok=True)
        sc.render.resolution_x = sc.render.resolution_y = 420; sc.cycles.samples = 24
        for f in range(1, nb + 1):
            sc.frame_set(f); sc.render.filepath = os.path.join(out, 'anim', f'grotte2_{f:02d}.png'); bpy.ops.render.render(write_still=True)
