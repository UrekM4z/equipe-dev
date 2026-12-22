# Ce qui transporte un ticket : wagonnet (16 directions) chargé de parchemins (Chef), de potions (Sorcier, back) ou d'armes (Forgeron, front).
# Variante « _retour » : lanterne rouge, pour un ticket renvoyé. Essais non retenus gardés ici : parchemin seul, faucon messager.
# Usage : python transports.py <dossier_sortie> [wagonnets|parchemin|faucon|tout] [charge]
# Sorties : une bande horizontale par objet, cases carrées de 160 px, fond transparent.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import bpy
from mathutils import Vector
OUT = sys.argv[1]; QUOI = sys.argv[2] if len(sys.argv) > 2 else 'tout'; C = 160
os.makedirs(OUT, exist_ok=True)

def scene(ortho, cible):
    reset(); base_mats()
    mat('papier', '#fbdc93', rough=.9); mat('papier2', '#d9b877', rough=.9); mat('cire', '#c8202a', rough=.4); mat('encre', '#7a5a34')
    mat('caisse', '#7b4a24', rough=.8); mat('fer2', '#3a4150', rough=.45, metal=.5); mat('laiton', '#f0b63a', rough=.35, metal=.4)
    mat('lampe', '#ffe2a0', emit='#ffb84a', strength=3)
    mat('plume', '#8a5a34', rough=.9); mat('plume2', '#4f3120', rough=.9); mat('ventre', '#efe1c4', rough=.9); mat('oeil', '#14100c')
    sc = bpy.context.scene
    bpy.ops.object.camera_add(rotation=(math.radians(58), 0, math.radians(45))); cam = bpy.context.object
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = ortho; sc.camera = cam; bpy.context.view_layer.update()
    cam.location = Vector(cible) - (cam.rotation_euler.to_matrix() @ Vector((0, 0, -1))) * 40
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), math.radians(12), math.radians(-35)))
    s = bpy.context.object; s.data.energy = 3.4; s.data.angle = math.radians(6); s.data.color = (1, .93, .82)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (.5, .58, .75, 1); bg.inputs[1].default_value = .75
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.use_denoising = True; sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = C
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    r = bpy.data.objects.new('racine', None); bpy.context.collection.objects.link(r); return sc, r
def grouper(avant, r):
    for o in set(bpy.data.objects) - avant:
        if o.parent is None and o is not r: o.parent = r
def image(sc, nom): sc.render.filepath = os.path.join(OUT, nom + '.png'); bpy.ops.render.render(write_still=True)

def rouleau(c, l=1.5, r=.27, incl=0.0):       # parchemin roulé, axe x, sceau de cire
    x, y, z = c; rot = (0, math.pi / 2 + incl, 0)
    def cy(dx, rr, ll, m, v=10):
        bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=rr, depth=ll, location=(x + dx * math.cos(incl), y, z - dx * math.sin(incl)), rotation=rot); return obj(bpy.context.object, m, .02)
    cy(0, r, l, 'papier')
    for s in (-1, 1): cy(s * l / 2, r * .62, .1, 'papier2'); cy(s * (l / 2 + .05), r * .3, .14, 'encre', 6)
    cy(0, r * 1.06, .2, 'cire')
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.2, depth=.1, location=(x, y - r * .95, z + .06), rotation=(math.radians(70), 0, 0)); obj(bpy.context.object, 'cire', .02)

if QUOI in ('parchemin', 'tout'):
    sc, r = scene(2.4, (0, 0, 0)); av = set(bpy.data.objects); rouleau((0, 0, 0), 1.6, .32); grouper(av, r)
    r.rotation_euler = (0, 0, math.radians(45 + 18)); image(sc, 'parchemin')

def potion(x, y, z, r, coul, forme=0, incl=(0, 0)):       # fiole ronde (0) ou conique (1), bouchon en liège
    av = set(bpy.data.objects)
    if forme == 0: sphere((0, 0, 0), r, coul, 2); cyl((0, 0, r * .75), r * .34, r * .75, 'verre_p', 10, 0)
    else: cone((0, 0, -r), r * 1.05, r * 1.75, coul, 10, r2=r * .3); cyl((0, 0, r * .7), r * .32, r * .7, 'verre_p', 10, 0)
    cyl((0, 0, r * .72), r * .42, r * .13, 'laiton', 10, 0); cyl((0, 0, r * 1.42), r * .38, r * .36, 'liege', 8, .01)
    e = bpy.data.objects.new('fiole', None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects) - av - {e}: o.parent = e
    e.location = (x, y, z); e.rotation_euler = (incl[0], incl[1], 0)
def groupe(f, loc, rot):
    av = set(bpy.data.objects); f(); e = bpy.data.objects.new('g', None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects) - av - {e}:
        if o.parent is None: o.parent = e
    e.location = loc; e.rotation_euler = rot
def bouclier():
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.62, depth=.12); obj(bpy.context.object, 'acier', .02)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.5, depth=.17); obj(bpy.context.object, 'bleu', .02)
    box((0, 0, .02), (.16, .98, .18), 'laiton', .01); box((0, 0, .02), (.98, .16, .18), 'laiton', .01); sphere((0, 0, .1), .17, 'acier', 2)
def epee():
    box((0, 0, .75), (.17, .06, 1.1), 'acier', .01); cone((0, 0, 1.3), .1, .22, 'acier', 4); box((0, 0, .18), (.5, .12, .1), 'laiton', .01)
    cyl((0, 0, -.16), .05, .32, 'cuir', 8, 0); sphere((0, 0, -.2), .09, 'laiton', 1)
def hache():
    cyl((0, 0, -.2), .055, 1.5, 'cuir', 8, 0)
    for s in (-1, 1): box((s * .24, 0, 1.08), (.3, .08, .5), 'acier', .01); box((s * .42, 0, 1.08), (.08, .06, .7), 'acier', .01)
def armure():                          # plastron et casque
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=.3, radius2=.46, depth=.62, location=(0, 0, .1)); o = bpy.context.object; o.scale = (1, .72, 1); obj(o, 'acier', .03)
    box((0, -.3, .12), (.09, .08, .5), 'laiton', .01)
    for s in (-1, 1): sphere((s * .46, 0, .36), .2, 'acier', 1)
    sphere((0, 0, .66), .25, 'acier', 2); box((0, -.2, .64), (.3, .14, .07), 'encre', 0); box((0, .02, .92), (.07, .42, .16), 'cire', .02)
def charge(q):
    if q == 'parchemins': rouleau((-.05, .2, 1.32), 1.5, .26); rouleau((.05, -.22, 1.36), 1.45, .25); rouleau((0, 0, 1.66), 1.4, .25)
    if q == 'potions':
        for i, (x, y, z, r, c, f, inc) in enumerate([(-.68, -.24, 1.34, .33, 'p_violet', 0, (.12, -.15)), (.02, -.3, 1.36, .34, 'p_vert', 1, (.1, .05)), (.7, -.22, 1.34, .32, 'p_cyan', 0, (.1, .2)),
              (-.34, .3, 1.42, .33, 'p_rose', 1, (-.1, -.1)), (.36, .3, 1.42, .34, 'p_violet', 0, (-.1, .1)), (0, .02, 1.86, .33, 'p_cyan', 0, (.05, .12))]): potion(x, y, z, r, c, f, inc)
    if q == 'armes':
        groupe(armure, (-.5, .02, 1.42), (0, 0, -.15)); groupe(bouclier, (.38, -.34, 1.5), (math.radians(68), 0, math.radians(6)))
        groupe(epee, (.25, .28, 1.28), (math.radians(-8), math.radians(22), 0)); groupe(hache, (.72, .22, 1.2), (math.radians(-6), math.radians(34), .3))
def wagon(q, retour):
    global M
    mat('lampe', '#ff3a30' if retour else '#ffe2a0', emit='#ff1a10' if retour else '#ffb84a', strength=2.2 if retour else 3)
    mat('verre_p', '#dcefff', rough=.15); mat('liege', '#b98a55', rough=.9); mat('acier', '#c3ccd8', rough=.3, metal=.55); mat('bleu', '#2f5fd0', rough=.5); mat('cuir', '#5b3a22', rough=.8)
    for n, c, e in (('violet', '#8a3df0', '#7a22ff'), ('cyan', '#22c8f0', '#00b4ff'), ('vert', '#3fdc5a', '#10d040'), ('rose', '#ff4fa8', '#ff2090')): mat('p_' + n, c, rough=.15, emit=e, strength=.55)
    box((0, 0, .42), (1.9, .95, .16), 'fer2', .02)
    b = [(-.8, -.42, .5), (.8, -.42, .5), (.8, .42, .5), (-.8, .42, .5)]; t = [(-1.1, -.66, 1.25), (1.1, -.66, 1.25), (1.1, .66, 1.25), (-1.1, .66, 1.25)]
    me = bpy.data.meshes.new('cuve'); me.from_pydata(b + t, [], [(0, 3, 2, 1), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); me.update()
    o = bpy.data.objects.new('cuve', me); bpy.context.collection.objects.link(o); o.data.materials.append(M['caisse'])
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .1; s.offset = 0
    for sy in (-1, 1): box((0, sy * .68, 1.24), (2.3, .1, .13), 'laiton', .01)
    for sx in (-1, 1): box((sx * 1.12, 0, 1.24), (.1, 1.42, .13), 'laiton', .01)
    for sx in (-.55, .55):
        for sy in (-.55, .55):
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.3, depth=.13, location=(sx, sy, .3), rotation=(math.pi / 2, 0, 0)); obj(bpy.context.object, 'fer2', .02)
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.1, depth=.17, location=(sx, sy, .3), rotation=(math.pi / 2, 0, 0)); obj(bpy.context.object, 'laiton', 0)
    if retour: cyl((-1.0, .5, 1.2), .05, 1.0, 'fer2', 6, 0); box((-.72, .5, 2.0), (.56, .05, .36), 'cire', 0)     # fanion rouge
    box((1.22, 0, .95), (.2, .32, .32), 'lampe', .02); charge(q)

if QUOI in ('wagonnets', 'tout'):             # avant du wagonnet = +x ; image k = cap de k*22,5 degrés dans le plan du sol
    seuls = sys.argv[3:] or ['parchemins', 'potions', 'armes', 'potions_retour', 'armes_retour']
    for nom in seuls:
        q = nom.replace('_retour', ''); sc, r = scene(4.0, (0, 0, 1.05)); av = set(bpy.data.objects); wagon(q, nom.endswith('_retour')); grouper(av, r)
        for k in range(16): r.rotation_euler = (0, 0, math.radians(k * 22.5)); image(sc, f'wagon_{nom}_{k:02d}')

if QUOI in ('faucon', 'tout'):                # avant = +x ; vole vers la droite de l'écran (miroir CSS pour la gauche)
    for f in range(8):
        sc, r = scene(4.6, (0, 0, -.15)); av = set(bpy.data.objects); a = math.sin(f / 8 * 2 * math.pi); lev = math.radians(10 + 42 * a)
        o = sphere((0, 0, 0), .42, 'plume', 2, scale=(1.95, .85, .8)); o = sphere((.12, 0, -.09), .4, 'ventre', 2, scale=(1.7, .75, .72))
        sphere((.88, 0, .16), .27, 'plume', 1); sphere((.96, 0, .08), .2, 'ventre', 1)
        cone((1.16, 0, .0), .09, .26, 'laiton', 5, rot=(0, math.radians(105), 0))
        for sy in (-1, 1): sphere((1.05, sy * .17, .22), .06, 'oeil', 1)
        def pl(pts, m, ep=.06):
            me = bpy.data.meshes.new('p'); me.from_pydata(pts, [], [tuple(range(len(pts)))]); me.update()
            o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o); o.data.materials.append(M[m])
            s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = ep; s.offset = 0
        pl([(-.6, -.16, .02), (-.6, .16, .02), (-1.35, .42, .05), (-1.42, 0, .05), (-1.35, -.42, .05)], 'plume2')
        for sy in (-1, 1):
            def P(x, d, coude=0): 
                l2 = lev - .5 * max(0, d - .9) * (1 if a < 0 else -.3)
                return (x, sy * (.2 + d * math.cos(l2)), .12 + d * math.sin(l2))
            pl([P(.55, 0), P(.72, .85), P(-.12, .85), P(-.5, 0)], 'plume')
            pl([P(.72, .85), P(.5, 1.45), P(.1, 1.95), P(-.35, 1.75), P(-.42, 1.3), P(-.12, .85)], 'plume2')
        for sy in (-.12, .12): cyl((.05, sy, -.62), .04, .36, 'laiton', 6, 0)
        rouleau((.05, 0, -.78), 1.3, .24)
        grouper(av, r); r.location = (0, 0, .1 * -a); r.rotation_euler = (0, 0, math.radians(45 - 20)); image(sc, f'faucon_{f:02d}')
