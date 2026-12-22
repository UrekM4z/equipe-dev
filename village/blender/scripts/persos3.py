# Persos v3 : d'après les skins de référence (image de référence du 21/12) — style cubique low-poly,
# têtes en bloc, yeux en fente lumineux, robes évasées à 8 pans.
# Usage : python persos3.py <dossier_sortie> [nom|tous] [portrait|anim|tout]
#   portrait -> <nom>.png (600 x 600)   anim -> anim/<nom>_<f>.png (8 images, 320 x 320) + <nom>_anim.png (bande)
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import bpy
from mathutils import Vector, Matrix

OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/persos3'
QUI = sys.argv[2] if len(sys.argv) > 2 else 'tous'
MODE = sys.argv[3] if len(sys.argv) > 3 else 'tout'
NF = 8

def mats():
    base_mats()
    for n, c in dict(peau='#c99572', peau2='#a8785a', rouge='#a3242d', rouge2='#6e1520', blanc='#eeeae2', gris='#a7adb6',
                     or_='#c9952a', brun='#6a3d1f', brun2='#4a2a14', cuir='#7a4a28', orange='#b8561c', noir='#1c1d22',
                     noir2='#2b2c33', bleu='#2a2f8a', bleu2='#1e2163', bois='#3b2a1c', acier='#b8bec8', bordeaux='#6b1f24',
                     ocre='#d08a1e', beige='#a48a66', barbe='#d9dde2', rougevif='#b0161e').items():
        mat(n, c, rough=.75)
    M['acier'].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .7
    M['or_'].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .6
    for n, c, e, s in [('oeil_or', '#ffd23a', '#ffb000', 3), ('oeil_blanc', '#ffffff', '#e8f4ff', 3), ('oeil_rouge', '#ff3030', '#ff0a0a', 4),
                       ('oeil_braise', '#ffb050', '#ff7a10', 3), ('cristal', '#bff6ff', '#3fe0ff', 6), ('eclat', '#ffffff', '#cfeaff', 6)]:
        mat(n, c, emit=e, strength=s)

def bloc(p, s, m, rot=(0, 0, 0), bev=.015): return box(p, s, m, bev, rot)
def seg(a, b, r1, r2, m, v=4):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d) @ Matrix.Rotation(math.pi / 4, 4, 'Z').to_quaternion()
    return obj(o, m, 0)
def robe(z0, z1, r0, r1, m, v=8, sy=.8):
    o = seg((0, 0, z0), (0, 0, z1), r0, r1, m, v); o.scale.y = sy; return o
def tete(z, m='peau', t=.3):
    return bloc((0, 0, z), (t, t * .95, t * 1.05), m, bev=.02)
def yeux(z, m, y=-.152, ecart=.065, w=.06, h=.022):
    for s in (-1, 1): bloc((s * ecart, y, z), (w, .01, h), m, bev=0)
def bras(s, epaule, coude, main, manche, gant='peau', r=.075):
    seg(epaule, coude, r, r * .9, manche); seg(coude, main, r * .9, r * .8, manche)
    return bloc(Vector(main), (r * 1.6, r * 1.6, r * 1.6), gant, bev=.01)
def jambes(m, botte='noir', ecart=.11, h=.75):
    for s in (-1, 1):
        bloc((s * ecart, 0, h / 2 + .08), (.15, .16, h - .1), m)
        bloc((s * ecart, -.03, .07), (.17, .24, .14), botte)

def snap(): return set(bpy.data.objects)
def groupe(objs, pivot):
    bpy.ops.object.empty_add(location=pivot); e = bpy.context.object; bpy.context.view_layer.update()
    for o in objs:
        if o.parent is None: o.parent = e; o.matrix_parent_inverse = e.matrix_world.inverted()
    return e

def nouveau(seed):
    reset(seed); mats()
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0)); bpy.context.object.is_shadow_catcher = True

# ---------------- Roi (Chef) ----------------
def chef():
    nouveau(1); A = {}
    bloc((0, .2, .95), (.62, .06, 1.75), 'gris', rot=(-.12, 0, 0))                             # longue cape grise
    robe(0, 1.15, .5, .27, 'rouge'); robe(0, .05, .52, .5, 'or_')                              # robe évasée + ourlet doré
    bloc((0, -.31, .55), (.11, .04, 1.05), 'or_', rot=(.22, 0, 0), bev=0)                       # bande dorée devant
    bloc((0, 0, 1.38), (.5, .34, .5), 'rouge')                                                  # buste
    bloc((0, 0, 1.13), (.52, .36, .06), 'rouge2')
    robe(1.5, 1.68, .42, .24, 'blanc', 8, .85)                                                  # col d'hermine
    for k in range(6):
        a = k / 6 * 2 * math.pi; cone((.33 * math.cos(a), .28 * math.sin(a), 1.56), .03, .05, 'rouge2', 3)
    bloc((0, -.17, 1.38), (.12, .02, .2), 'blanc', bev=0)
    # bras gauche (viewer droite) : orbe d'or
    bras(1, (.3, 0, 1.55), (.36, -.05, 1.3), (.34, -.12, 1.08), 'rouge'); bloc((.34, -.05, 1.12), (.17, .17, .12), 'blanc')
    boule = sphere((.36, -.2, 1.0), .07, 'or_', 1)
    # bras droit + sceptre (animé)
    s0 = snap()
    bras(-1, (-.3, 0, 1.55), (-.42, -.1, 1.32), (-.44, -.2, 1.15), 'rouge'); bloc((-.42, -.13, 1.2), (.17, .17, .12), 'blanc')
    seg((-.44, -.22, .55), (-.44, -.22, 1.95), .022, .022, 'or_', 6)
    sphere((-.44, -.22, 1.98), .06, 'or_', 1); sphere((-.44, -.27, 1.98), .025, 'rouge2', 1)
    bloc((-.44, -.22, 2.1), (.02, .02, .14), 'or_', bev=0); bloc((-.44, -.22, 2.12), (.08, .02, .02), 'or_', bev=0)
    A['bras'] = groupe(snap() - s0, (-.3, 0, 1.55))
    # tête : cube, barbe blanche, yeux or, couronne à pointes
    tete(1.88); bloc((0, -.1, 1.76), (.28, .12, .12), 'barbe'); yeux(1.9, 'oeil_or')
    cyl((0, 0, 2.02), .19, .06, 'or_', 8, 0)
    for i in range(8):
        a = 2 * math.pi * i / 8; cone((.18 * math.cos(a), .18 * math.sin(a), 2.07), .035, .11, 'or_', 4)
        if i % 2: sphere((.19 * math.cos(a), .19 * math.sin(a), 2.05), .02, 'rouge2', 1)
    def anim(t, r):
        a = math.sin(t * 2 * math.pi); u = (1 - math.cos(t * 2 * math.pi)) / 2; A['bras'].rotation_euler.y = math.radians(38 * u); A['bras'].location.z += .03 * u
        r.location.z = .01 * abs(a)
    return anim

# ---------------- Forgeron ----------------
def forgeron():
    nouveau(2); A = {}
    jambes('gris', 'noir', .13, .7)
    bloc((0, 0, 1.12), (.6, .38, .62), 'peau')                                                 # torse massif
    bloc((0, -.2, .85), (.5, .04, 1.0), 'brun', bev=.01)                                       # tablier long
    bloc((0, 0, .84), (.56, .36, .08), 'brun2')
    for s in (-1, 1): bloc((s * .4, 0, 1.36), (.22, .3, .2), 'peau')                           # épaules
    # pince (main gauche, viewer droite)
    bras(1, (.42, 0, 1.3), (.5, -.04, 1.05), (.5, -.08, .82), 'peau', 'cuir', .09)
    bloc((.5, -.06, .95), (.2, .2, .16), 'cuir')
    seg((.52, -.1, .8), (.56, -.12, .3), .012, .012, 'noir2', 4); seg((.48, -.1, .8), (.53, -.12, .3), .012, .012, 'noir2', 4)
    # bras droit + marteau (animé)
    s0 = snap()
    bras(-1, (-.42, 0, 1.3), (-.5, -.06, 1.05), (-.5, -.14, .86), 'peau', 'cuir', .09)
    bloc((-.5, -.1, .98), (.2, .2, .16), 'cuir')
    seg((-.5, -.14, .7), (-.5, -.14, 1.5), .025, .025, 'bois', 6)
    bloc((-.5, -.14, 1.55), (.18, .34, .2), 'noir2')
    A['bras'] = groupe(snap() - s0, (-.42, 0, 1.3))
    # tête : bandeau + lunettes, grosse barbe rousse tressée
    tete(1.58, 'peau', .28); yeux(1.6, 'oeil_braise', y=-.142)
    bloc((0, 0, 1.69), (.3, .29, .06), 'brun2'); [cyl((s * .07, -.15, 1.67), .04, .03, 'or_', 8, 0, rot=(math.pi / 2, 0, 0)) for s in (-1, 1)]
    bloc((0, -.1, 1.47), (.3, .14, .16), 'orange'); bloc((0, -.2, 1.2), (.22, .06, .4), 'orange')
    for s in (-1, 1): bloc((s * .06, -.22, .98), (.06, .05, .18), 'orange'); bloc((s * .06, -.22, .93), (.07, .06, .04), 'or_', bev=0)
    def anim(t, r):
        a = math.sin(t * 2 * math.pi); u = (1 - math.cos(t * 2 * math.pi)) / 2; A['bras'].rotation_euler.x = math.radians(-105 * u ** .7); A['bras'].rotation_euler.y = math.radians(10 * u); r.location.z = .015 * (1 - u)
    return anim

# ---------------- Sorcier ----------------
def sorcier():
    nouveau(3); A = {}
    bloc((0, .22, .95), (.7, .06, 1.8), 'bleu2', rot=(-.18, 0, 0))                             # cape dans le dos
    robe(0, 1.35, .48, .25, 'bleu'); robe(0, .05, .5, .48, 'or_')
    bloc((.08, -.3, .6), (.06, .04, 1.15), 'or_', rot=(.2, 0, 0), bev=0)
    bloc((0, 0, 1.45), (.46, .32, .4), 'bleu'); bloc((0, 0, 1.2), (.48, .34, .06), 'or_')       # buste + ceinture
    bloc((0, -.17, 1.38), (.16, .03, .38), 'barbe')                                            # longue barbe
    # main tendue (viewer droite) avec éclat lumineux (animé)
    s0 = snap()
    bras(1, (.27, 0, 1.58), (.45, -.18, 1.48), (.58, -.34, 1.48), 'bleu')
    bloc((.5, -.27, 1.48), (.16, .2, .16), 'bleu2')
    A['eclat'] = sphere((.62, -.42, 1.48), .045, 'eclat', 0)
    A['bras'] = groupe(snap() - s0, (.27, 0, 1.58))
    # bâton + cristal
    bras(-1, (-.27, 0, 1.58), (-.35, -.1, 1.3), (-.3, -.2, 1.15), 'bleu'); bloc((-.3, -.15, 1.22), (.16, .18, .14), 'bleu2')
    seg((-.3, -.22, .05), (-.3, -.22, 2.2), .025, .02, 'bois', 6); bloc((-.3, -.22, 2.2), (.08, .08, .03), 'or_', bev=0)
    s1 = snap()
    for k in range(5):
        a = k / 5 * 2 * math.pi; seg((-.3 + .03 * math.cos(a), -.22 + .03 * math.sin(a), 2.21), (-.3 + .07 * math.cos(a), -.22 + .07 * math.sin(a), 2.36 + .04 * (k % 2)), .03, .005, 'cristal', 4)
    seg((-.3, -.22, 2.21), (-.3, -.22, 2.45), .04, .005, 'cristal', 4)
    A['cristal'] = groupe(snap() - s1, (-.3, -.22, 2.3))
    bpy.ops.object.light_add(type='POINT', location=(-.3, -.4, 2.35)); L = bpy.context.object; L.data.energy = 8; L.data.color = (.4, .9, 1); A['lum'] = L
    # tête sombre, yeux blancs, chapeau pointu à large bord
    tete(1.82, 'peau2', .26); yeux(1.84, 'oeil_blanc', y=-.132, ecart=.06)
    bloc((0, -.11, 1.68), (.24, .1, .2), 'barbe')
    cyl((0, 0, 1.94), .36, .03, 'bleu', 10, 0); cyl((0, 0, 1.96), .17, .05, 'or_', 8, 0)
    seg((0, 0, 1.97), (.02, .05, 2.25), .17, .1, 'bleu', 8); seg((.02, .05, 2.25), (.08, .14, 2.55), .1, .005, 'bleu', 8)
    def anim(t, r):
        a = math.sin(t * 2 * math.pi)
        A['bras'].rotation_euler.y = math.radians(-18 * a); A['eclat'].scale = (1 + .5 * (a + 1),) * 3
        A['cristal'].location.z += 0; A['cristal'].rotation_euler.z = t * 2 * math.pi / 5
        A['lum'].data.energy = 6 + 5 * (a + 1); r.location.z = .02 * (a + 1) / 2
    return anim

# ---------------- Aventurier (l'ombre) ----------------
def aventurier():
    nouveau(4); A = {}
    jambes('noir', 'noir2', .1, .78)
    bloc((0, 0, 1.12), (.42, .28, .6), 'noir'); bloc((0, 0, .9), (.44, .3, .08), 'rougevif')   # torse + écharpe rouge
    seg((-.18, -.05, .9), (-.28, -.12, .3), .03, .03, 'rougevif', 4)                         # fourreau rouge à la hanche
    seg((-.2, -.16, 1.36), (.2, -.16, .92), .025, .025, 'brun2', 4)                           # bandoulière
    for k in range(4): bloc((-.14 + .09 * k, -.19, 1.3 - .1 * k), (.02, .01, .1), 'acier', rot=(0, -.8, 0), bev=0)
    # cape sur l'épaule (viewer droite), doublure rouge
    bloc((.3, .05, 1.05), (.32, .08, .8), 'noir2', rot=(0, -.15, 0)); bloc((.27, .1, 1.42), (.3, .3, .1), 'rougevif', bev=0)
    bras(-1, (-.24, 0, 1.36), (-.3, -.02, 1.1), (-.3, -.04, .86), 'noir'); seg((-.3, -.06, .84), (-.3, -.1, .55), .02, .003, 'acier', 4)
    # bras armé, dague levée (animé)
    s0 = snap()
    bras(1, (.24, 0, 1.36), (.42, -.16, 1.22), (.5, -.3, 1.3), 'noir', 'noir2')
    seg((.5, -.32, 1.32), (.55, -.42, 1.6), .025, .003, 'acier', 4)
    A['bras'] = groupe(snap() - s0, (.24, 0, 1.36))
    # capuche pointue, visage dans l'ombre, yeux rouges
    tete(1.6, 'noir', .3); bloc((0, -.13, 1.58), (.2, .06, .18), 'noir2', bev=0); yeux(1.62, 'oeil_rouge', y=-.165, ecart=.05, w=.04, h=.02)
    seg((0, .02, 1.72), (-.04, .05, 1.92), .17, .02, 'noir', 4); bloc((0, 0, 1.43), (.36, .32, .08), 'noir2')
    def anim(t, r):
        a = math.sin(t * 2 * math.pi)
        u = (1 - math.cos(t * 2 * math.pi)) / 2; A['bras'].rotation_euler.x = math.radians(-75 * u); A['bras'].rotation_euler.y = math.radians(-30 * u)
        r.rotation_euler.z += 0; r.location.z = .01 * abs(a)
    return anim

# ---------------- Marchand ----------------
def marchand():
    nouveau(5); A = {}
    jambes('noir', 'noir', .1, .6)
    robe(.1, 1.45, .44, .28, 'bordeaux', 8, .85)                                               # long manteau
    bloc((0, -.24, .8), (.22, .04, 1.1), 'ocre', bev=.01)                                      # gilet ocre devant
    bloc((0, 0, 1.5), (.46, .32, .3), 'bordeaux'); robe(1.5, 1.66, .38, .22, 'beige', 8, .85)   # épaules + mantelet
    for k in range(7):
        a = math.pi * (1.15 + .7 * k / 6); sphere((.2 * math.cos(a), .17 * math.sin(a) - .05, 1.5 - .04 * math.sin(k / 6 * math.pi)), .018, 'or_', 1)
    bloc((0, -.27, 1.25), (.1, .03, .14), 'or_', bev=0)                                         # médaillon
    seg((-.28, -.18, .05), (-.28, -.18, 1.3), .025, .02, 'beige', 6)                           # canne
    bras(-1, (-.27, 0, 1.5), (-.34, -.1, 1.25), (-.3, -.18, 1.12), 'bordeaux', 'beige')
    # livre ouvert (viewer droite) + main qui tourne les pages (animé)
    bras(1, (.27, 0, 1.5), (.42, -.15, 1.35), (.5, -.3, 1.38), 'bordeaux')
    bloc((.52, -.34, 1.42), (.06, .24, .2), 'rougevif', rot=(0, .3, -.4))
    s0 = snap(); A['page'] = bloc((.5, -.36, 1.44), (.01, .2, .16), 'blanc', rot=(0, .3, -.4), bev=0); A['page'] = groupe(snap() - s0, (.53, -.34, 1.42))
    # tête : bouc, moustache, yeux or, chapeau bordeaux à plume rouge
    tete(1.84, 'peau', .28); yeux(1.86, 'oeil_or', y=-.142)
    bloc((0, -.14, 1.78), (.16, .03, .03), 'brun2', bev=0); bloc((0, -.13, 1.71), (.08, .04, .08), 'brun2')
    bloc((0, 0, 2.02), (.36, .36, .08), 'bordeaux'); bloc((0, 0, 2.08), (.3, .3, .06), 'or_', bev=0)
    seg((.05, .05, 2.1), (.2, .1, 2.4), .05, .005, 'rougevif', 4)
    def anim(t, r):
        a = math.sin(t * 2 * math.pi); A['page'].rotation_euler.z = math.radians(-70 * (a + 1) / 2); r.location.z = .008 * abs(a)
    return anim

# ---------------- rendu ----------------
def racine():
    bpy.ops.object.empty_add(location=(0, 0, 0)); r = bpy.context.object; bpy.context.view_layer.update()
    for o in list(bpy.data.objects):
        if o is r or o.parent is not None or o.type == 'CAMERA': continue
        if o.type in ('MESH', 'EMPTY', 'LIGHT') and not getattr(o, 'is_shadow_catcher', False):
            o.parent = r; o.matrix_parent_inverse = r.matrix_world.inverted()
    r.rotation_euler.z = math.radians(45); return r

def camera(ortho, cz, res, samples):
    sc = bpy.context.scene
    bpy.ops.object.camera_add(rotation=(math.radians(58), 0, math.radians(45))); cam = bpy.context.object
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = ortho; sc.camera = cam
    cam.location = Vector((0, 0, cz)) + Vector((1, -1, 0)).normalized() * 16 * math.sin(math.radians(58)) + Vector((0, 0, 16 * math.cos(math.radians(58))))
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), math.radians(10), math.radians(-30))); s = bpy.context.object
    s.data.energy = 3.2; s.data.angle = math.radians(8); s.data.color = (1, .95, .88)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (.55, .62, .8, 1); bg.inputs[1].default_value = .6
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = res
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'

PERSOS = [('chef', chef), ('forgeron', forgeron), ('sorcier', sorcier), ('aventurier', aventurier), ('marchand', marchand)]
os.makedirs(os.path.join(OUT, 'anim'), exist_ok=True)
for nom, f in PERSOS:
    if QUI not in ('tous', nom): continue
    if MODE in ('portrait', 'tout'):
        f(); racine(); camera(3.0, 1.25, 600, 48)
        bpy.context.scene.render.filepath = os.path.join(OUT, nom + '.png'); bpy.ops.render.render(write_still=True)
    if MODE in ('anim', 'tout'):
        anim = f(); r = racine(); camera(3.0, 1.25, 320, 20); base = {o: (o.location.copy(), o.rotation_euler.copy(), o.scale.copy()) for o in bpy.data.objects}
        for k in range(NF):
            for o, (l, ro, s) in base.items(): o.location, o.rotation_euler, o.scale = l.copy(), ro.copy(), s.copy()
            anim(k / NF, r); bpy.context.view_layer.update()
            bpy.context.scene.render.filepath = os.path.join(OUT, 'anim', f'{nom}_{k}.png'); bpy.ops.render.render(write_still=True)
