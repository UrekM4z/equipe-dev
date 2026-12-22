# Le dragon d'alerte du village (low-poly, même style que les bâtiments).
#   calme  : il vole tranquillement dans le ciel (bande de 8 images, battement d'ailes lent)
#   alerte : bug ou prod en panne -> il se pose sur la place vide au-dessus de l'arène et crache des flammes
#            (bande de 8 images rendue avec la caméra du village, calée par vallee.json)
# Usage : python dragon.py <sortie> [essai|vol|alerte|tout] [largeur_rendu]
import sys, os, math, random, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import bpy
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

OUT = sys.argv[1]; QUOI = sys.argv[2] if len(sys.argv) > 2 else 'essai'; RES = int(sys.argv[3]) if len(sys.argv) > 3 else 1350
NB = 8
W, H = 1080, 780; ORTHO = 66.0; CIBLE = (0.0, 6.0)          # mêmes réglages que vallee.py
PERCHE = (8.0, 5.5)                                           # (u, v) : place vide au-dessus de l'arène
ECHELLE = 1.15

def monde(u, v, z=0.0):
    return Vector(((u - v) / math.sqrt(2), (u + v) / math.sqrt(2), z))

def mats():
    base_mats()
    mat('ecaille', '#5a1218', rough=.45, metal=.15); mat('ecaille2', '#2c080c', rough=.5, metal=.1)
    mat('ventre', '#c0782c', rough=.6); mat('membrane', '#8a1f1d', rough=.75); mat('corne', '#e8dcc0', rough=.4)
    mat('griffe', '#1a1416', rough=.3)
    mat('oeil_d', '#ffd84a', emit='#ffb000', strength=8)
    mat('feu1', '#3a1a00', emit='#ffb400', strength=1.3); mat('feu2', '#3a1000', emit='#ff4a00', strength=1.2)
    mat('feu3', '#2a0500', emit='#e01400', strength=1.1); mat('fumee', '#2b2629', rough=1)

def seg(a, b, r1, r2, m, v=6):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
    return obj(o, m, 0)
def boule(p, r, m, sub=1, sc=(1, 1, 1), rot=(0, 0, 0)):
    o = sphere(p, r, m, sub, scale=sc); o.rotation_euler = rot; return o
def chaine(pts, r0, r1, m, v=6):
    n = len(pts) - 1
    for i in range(n):
        ra = r0 + (r1 - r0) * i / n; rb = r0 + (r1 - r0) * (i + 1) / n
        seg(pts[i], pts[i + 1], ra, rb, m, v)
        if i: boule(pts[i], ra * .98, m, 1)
def lisse(pts, n=4):
    P = [pts[0]] + list(pts) + [pts[-1]]; res = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = (Vector(P[i - 1]), Vector(P[i]), Vector(P[i + 1]), Vector(P[i + 2]))
        for k in range(n):
            t = k / n; t2 = t * t; t3 = t2 * t
            res.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    res.append(Vector(pts[-1])); return res
def membrane(tris, m):
    verts = []; faces = []
    for tri in tris:
        b = len(verts); verts += [tuple(p) for p in tri]; faces.append((b, b + 1, b + 2))
    me = bpy.data.meshes.new('aile'); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new('aile', me); bpy.context.collection.objects.link(o)
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .05; o.data.materials.append(M[m]); return o

def aile(s, base, flap, recul=0.0):
    """Aile côté s (+1 droite, -1 gauche). flap > 0 : aile levée. Renvoie la liste des objets."""
    W0 = Vector(base)
    pts = {'W1': Vector((s * 1.8, .45 + recul, .15)), 'F1': Vector((s * 3.6, .2 + recul, .35)), 'F2': Vector((s * 3.8, 1.5 + recul, 0)),
           'F3': Vector((s * 3.0, 2.5 + recul, -.15)), 'F4': Vector((s * 1.7, 2.6 + recul, -.2)), 'A': Vector((s * .25, 2.0, -.25))}
    R = Matrix.Rotation(-s * flap, 3, 'Y')
    P = {k: W0 + R @ v for k, v in pts.items()}
    # plier un peu le bout (le doigt F1 retombe quand l'aile descend)
    seg(W0, P['W1'], .14, .1, 'ecaille'); boule(P['W1'], .12, 'ecaille')
    for f in ('F1', 'F2', 'F3', 'F4'): seg(P['W1'], P[f], .07, .02, 'ecaille2', 5)
    cone(P['W1'], .06, .35, 'corne', 4)                                    # ergot du poignet
    membrane([(W0, P['W1'], P['A']), (P['W1'], P['F1'], P['F2']), (P['W1'], P['F2'], P['F3']), (P['W1'], P['F3'], P['F4']),
              (P['W1'], P['F4'], P['A'])], 'membrane')

def dents(p, d, n, m='corne'):
    for k in range(n): cone(p + d * k, .03, .09, m, 4, rot=(math.pi, 0, 0))

def tete(H, regard, gueule=0.0, feu=False, t=0.0):
    """H = centre du crâne ; regard = direction (unitaire) ; gueule = ouverture de la mâchoire (rad)."""
    fw = Vector(regard).normalized(); up = Vector((0, 0, 1)); cote = fw.cross(up).normalized(); up = cote.cross(fw).normalized()
    boule(H, .42, 'ecaille', 1, (.85, .85, .75))
    bout = H + fw * .95 - up * .05
    seg(H + fw * .15 + up * .05, bout, .3, .15, 'ecaille', 6)                                    # museau
    jaw_dir = (fw * math.cos(gueule) - up * math.sin(gueule)).normalized()
    seg(H + fw * .1 - up * .2, H + fw * .1 - up * .2 + jaw_dir * .85, .22, .08, 'ecaille2', 6)   # mâchoire
    for s in (-1, 1):
        cone(bout + cote * s * .08 + up * .12, .04, .12, 'ecaille2', 4)                          # naseaux
        seg(H + cote * s * .22 + up * .2 - fw * .05, H + cote * s * .45 + up * .55 - fw * .65, .09, .01, 'corne', 5)   # cornes
        seg(H + cote * s * .3 - fw * .05, H + cote * s * .55 - up * .05 - fw * .5, .05, .005, 'corne', 4)
        e = boule(H + cote * s * .25 + fw * .22 + up * .12, .07, 'oeil_d', 1, (1.4, .6, .5))
        seg(H + cote * s * .18 + fw * .32 + up * .24, H + cote * s * .32 + fw * .05 + up * .3, .04, .02, 'ecaille2', 4)   # arcade
    for k in range(4): cone(H - fw * (.25 + k * .1) + up * (.32 - .03 * k), .06, .18, 'corne', 4)
    if feu:
        bouche = H + fw * .75 - up * .25
        flammes(bouche, (fw * .8 - up * .6 + jaw_dir * .2).normalized(), t)
    return bout

def flammes(p, d, t, longueur=7.0, n=34):
    """Souffle de feu : boules lumineuses qui avancent le long du jet (boucle parfaite sur NB images)."""
    rnd = random.Random(9)
    for k in range(n):
        ph = rnd.random(); s = (ph + t) % 1.0; L = s * longueur
        off = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * (.15 + .5 * s)
        r = .26 + .75 * s
        m = 'feu1' if s < .3 else ('feu2' if s < .7 else 'feu3')
        boule(p + d * L + off, r * rnd.uniform(.7, 1.1), m, 1, (1, 1, 1), (rnd.random() * 3, rnd.random() * 3, rnd.random() * 3))
    # flaque de feu au sol au bout du jet
    sol = p + d * longueur; sol.z = max(sol.z, .1)
    for k in range(10):
        a = k / 10 * 6.28 + t * 6.28; rr = .6 + .4 * math.sin(a * 3 + t * 12)
        cone(sol + Vector((math.cos(a) * rr, math.sin(a) * rr, -.1)), .22, .6 + .4 * abs(math.sin(a * 2 + t * 6.28)), 'feu2' if k % 2 else 'feu1', 5)
    bpy.ops.object.light_add(type='POINT', location=p + d * 1.5); L = bpy.context.object; L.data.energy = 120; L.data.color = (1, .55, .2); L.data.shadow_soft_size = 1
    bpy.ops.object.light_add(type='POINT', location=sol + Vector((0, 0, 1))); L = bpy.context.object; L.data.energy = 110; L.data.color = (1, .45, .15); L.data.use_shadow = False

def corps(pose, t):
    """Construit tout le dragon pour la pose et la phase t (0..1). Origine au sol sous le ventre, regard vers -y."""
    ang = 2 * math.pi * t
    if pose == 'vol':
        B = Vector((0, 0, 0)); tangage = 0.0
        flap = .15 + .85 * math.sin(ang)
        cou = [B + Vector((0, -1.3, .25)), B + Vector((0, -2.0, .6)), B + Vector((0, -2.7, .75 + .1 * math.sin(ang + 1)))]
        H = B + Vector((0, -3.3, .75 + .12 * math.sin(ang + 1.3))); regard = (0, -1, -.1); gueule = .1; feu = False
        queue = [B + Vector((0, 1.4, 0)), B + Vector((.15 * math.sin(ang), 2.6, -.05)), B + Vector((.4 * math.sin(ang - 1), 3.8, -.1)),
                 B + Vector((.6 * math.sin(ang - 2), 5.0, -.05)), B + Vector((.7 * math.sin(ang - 3), 6.0, 0))]
        pattes = 'repliees'
    else:
        B = Vector((0, 0, 1.75)); tangage = -.35
        flap = .55 + .2 * math.sin(ang)
        cou = [B + Vector((0, -1.25, .55)), B + Vector((0, -1.7, 1.4)), B + Vector((0, -2.05, 1.95))]
        H = B + Vector((0, -2.55, 1.85)); regard = (0, -.75, -.65); gueule = .55 + .08 * math.sin(ang * 2); feu = True
        queue = [B + Vector((0, 1.4, -.4)), B + Vector((0, 2.5, -1.2)), B + Vector((.9, 3.5, -1.5)), B + Vector((2.0, 3.9, -1.55)),
                 B + Vector((2.9 + .2 * math.sin(ang), 3.4, -1.5)), B + Vector((3.4 + .25 * math.sin(ang), 2.6, -1.45))]
        pattes = 'debout'
    # corps
    boule(B, 1.0, 'ecaille', 2, (.95, 1.75, .9), (tangage, 0, 0))
    boule(B + Vector((0, -.25, -.35)), .9, 'ventre', 1, (.75, 1.45, .55), (tangage, 0, 0))
    for k in range(7):                                                                          # crête dorsale
        y = -1.0 + k * .4; cone(B + Vector((0, y, .78 - .25 * tangage * y)), .1, .35 - .03 * k, 'corne', 4)
    # cou et tête
    pc = lisse([B + Vector((0, -.9, .3))] + cou + [H], 3)
    chaine(pc, .55, .3, 'ecaille', 7)
    for k, p in enumerate(pc[1:-1:2]): cone(p + Vector((0, .05, .28)), .07, .22, 'corne', 4)
    tete(H, regard, gueule, feu, t)
    # queue
    pq = lisse(queue, 3); chaine(pq, .55, .08, 'ecaille', 6)
    for p in pq[1:-1:2]: cone(p + Vector((0, 0, .1)), .06, .2, 'corne', 4)
    fin = pq[-1]; d = (pq[-1] - pq[-2]).normalized()
    membrane([(fin, fin + d * .6 + Vector((0, 0, .35)), fin + d * .6 - Vector((0, 0, .35)))], 'ecaille2')   # pointe en fer de lance
    # ailes
    for s in (-1, 1): aile(s, B + Vector((s * .55, -.55, .55)), flap)
    # pattes
    if pattes == 'debout':
        for s in (-1, 1):
            ep = B + Vector((s * .6, -.95, -.25)); co = Vector((s * .85, -1.35, .75)); pi = Vector((s * .8, -1.65, .1))
            chaine([ep, co, pi], .32, .16, 'ecaille'); patte(pi, s, (0, -1, 0))
            ha = B + Vector((s * .7, .85, -.2)); ge = Vector((s * 1.05, .2, .95)); ch = Vector((s * .95, 1.1, .45)); pi2 = Vector((s * .95, .85, .1))
            chaine([ha, ge, ch, pi2], .42, .16, 'ecaille'); patte(pi2, s, (0, -1, 0))
    else:
        for s in (-1, 1):
            chaine([B + Vector((s * .55, -.8, -.4)), B + Vector((s * .7, -.5, -.95)), B + Vector((s * .65, -.1, -1.0))], .25, .12, 'ecaille')
            chaine([B + Vector((s * .6, .9, -.35)), B + Vector((s * .75, 1.5, -.8)), B + Vector((s * .7, 2.2, -.75))], .32, .12, 'ecaille')

def patte(p, s, avant):
    bloc = box(p + Vector((0, -.08, -.04)), (.3, .38, .14), 'ecaille2', .02)
    for k in (-1, 0, 1): cone(p + Vector((k * .1, -.3, -.05)), .04, .16, 'griffe', 4, rot=(-math.pi / 2, 0, 0))

# ---------- scène ----------
def scene_vide():
    bpy.ops.wm.read_factory_settings(use_empty=True); mats()
def eclairage(sc):
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), math.radians(12), math.radians(-35)))
    s = bpy.context.object; s.data.energy = 3.0; s.data.angle = math.radians(6); s.data.color = (1, .9, .78)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (.32, .4, .62, 1); bg.inputs[1].default_value = .55
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = True
    sc.render.film_transparent = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
def camera_village(sc):
    bpy.ops.object.camera_add(rotation=(math.radians(58), 0, math.radians(45)))
    cam = bpy.context.object; cam.data.type = 'ORTHO'; cam.data.ortho_scale = ORTHO; sc.camera = cam; bpy.context.view_layer.update()
    fwd = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1)); cam.location = monde(*CIBLE, 0) - fwd * 120; cam.data.clip_end = 500
    sc.render.resolution_x = RES; sc.render.resolution_y = round(RES * H / W); return cam
def camera_proche(sc, cible, ortho, res):
    bpy.ops.object.camera_add(rotation=(math.radians(58), 0, math.radians(45)))
    cam = bpy.context.object; cam.data.type = 'ORTHO'; cam.data.ortho_scale = ortho; sc.camera = cam; bpy.context.view_layer.update()
    fwd = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1)); cam.location = Vector(cible) - fwd * 60
    sc.render.resolution_x = sc.render.resolution_y = res; return cam

def poser(pose, t, loc, rotz, ech):
    avant = set(bpy.data.objects); corps(pose, t)
    racine = bpy.data.objects.new('dragon', None); bpy.context.collection.objects.link(racine)
    for o in set(bpy.data.objects) - avant - {racine}:
        if o.parent is None: o.parent = racine
    racine.location = loc; racine.rotation_euler[2] = rotz; racine.scale = (ech,) * 3
    return racine

def vider_dragon():
    for o in list(bpy.data.objects):
        if o.type in ('MESH', 'EMPTY', 'CURVE') or (o.type == 'LIGHT' and o.data.type == 'POINT'):
            bpy.data.objects.remove(o)

def boite(sc, cam, objs_filtre):
    """Boîte écran (px 1080x780) de tous les objets du dragon."""
    dg = bpy.context.evaluated_depsgraph_get(); x0 = y0 = 1e9; x1 = y1 = -1e9
    for o in bpy.data.objects:
        if o.type != 'MESH' or not objs_filtre(o): continue
        e = o.evaluated_get(dg); me = e.to_mesh()
        for v in me.vertices:
            c = world_to_camera_view(sc, cam, e.matrix_world @ v.co); x, y = c.x * W, (1 - c.y) * H
            x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y)
        e.to_mesh_clear()
    return x0, y0, x1, y1

os.makedirs(OUT, exist_ok=True)
REG = math.radians(45)                       # rotation pour faire face à la caméra (comme les bâtiments)
BANK_SIGNE = float(os.environ.get("BANK_SIGNE", "1"))

if QUOI in ("essai", "tout"):
    # planche de design : vol (2 poses) + posé crachant du feu, caméra rapprochée
    for nom, pose, t in [('essai_vol_haut', 'vol', .25), ('essai_vol_bas', 'vol', .75), ('essai_alerte', 'alerte', .3)]:
        scene_vide(); sc = bpy.context.scene; eclairage(sc); sc.cycles.samples = 48
        bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0)); bpy.context.object.is_shadow_catcher = True
        z = 3.5 if pose == 'vol' else 0
        poser(pose, t, Vector((0, 0, z)), REG + math.radians(-25 if pose == 'vol' else -55), 1.0)
        camera_proche(sc, (0, 0, 2.5), 14, 900)
        sc.render.filepath = os.path.join(OUT, nom + '.png'); bpy.ops.render.render(write_still=True)

if QUOI in ('vol', 'tout'):
    # bande de vol : caméra rapprochée, le dragon vu de 3/4, regard vers la gauche de l'écran
    for f in range(NB):
        scene_vide(); sc = bpy.context.scene; eclairage(sc); sc.cycles.samples = 32
        poser('vol', f / NB, Vector((0, 0, 0)), REG + math.radians(-70), 1.0)
        camera_proche(sc, (0, 0, -.5), 11, 400)
        sc.render.filepath = os.path.join(OUT, 'vol', f'vol_{f:02d}.png'); bpy.ops.render.render(write_still=True)

if QUOI in ('alerte', 'tout'):
    # bande d'alerte : caméra du village, dragon posé sur la place au-dessus de l'arène, ombre portée au sol
    x0 = y0 = 1e9; x1 = y1 = -1e9
    scene_vide(); sc = bpy.context.scene; eclairage(sc); cam = camera_village(sc)
    bpy.ops.mesh.primitive_plane_add(size=60, location=monde(*PERCHE, 0)); sol = bpy.context.object; sol.is_shadow_catcher = True
    for f in range(NB):
        poser('alerte', f / NB, monde(*PERCHE, .02), REG + math.radians(-55), ECHELLE); bpy.context.view_layer.update()
        a, b, c, d = boite(sc, cam, lambda o: o is not sol); x0 = min(x0, a); y0 = min(y0, b); x1 = max(x1, c); y1 = max(y1, d)
        vider_dragon()
        bpy.ops.mesh.primitive_plane_add(size=60, location=monde(*PERCHE, 0)); sol = bpy.context.object; sol.is_shadow_catcher = True
    x0 = max(0, math.floor(x0 - 10)); y0 = max(0, math.floor(y0 - 10)); x1 = min(W, math.ceil(x1 + 10)); y1 = min(H, math.ceil(y1 + 10))
    sc.render.use_border = True; sc.render.use_crop_to_border = True; sc.cycles.samples = 32
    sc.render.border_min_x = x0 / W; sc.render.border_max_x = x1 / W; sc.render.border_min_y = 1 - y1 / H; sc.render.border_max_y = 1 - y0 / H
    for f in range(NB):
        poser('alerte', f / NB, monde(*PERCHE, .02), REG + math.radians(-55), ECHELLE)
        sc.render.filepath = os.path.join(OUT, 'alerte', f'alerte_{f:02d}.png'); bpy.ops.render.render(write_still=True)
        vider_dragon()
        bpy.ops.mesh.primitive_plane_add(size=60, location=monde(*PERCHE, 0)); bpy.context.object.is_shadow_catcher = True
    json.dump({'calque': [x0, y0, x1 - x0, y1 - y0], 'images': NB, 'perche': PERCHE}, open(os.path.join(OUT, 'dragon_alerte.json'), 'w'))
    print('calque', x0, y0, x1 - x0, y1 - y0)

if QUOI in ('brasier', 'tout'):
    # petit brasier en boucle (8 images) à poser sur les bâtiments quand le village est en feu
    rnd0 = random.Random(4)
    langues = [(rnd0.uniform(-.9, .9), rnd0.uniform(-.9, .9), rnd0.uniform(.7, 1.6), rnd0.random()) for _ in range(11)]
    for f in range(NB):
        t = f / NB
        scene_vide(); sc = bpy.context.scene; eclairage(sc); sc.cycles.samples = 24
        for k, (x, y, h, ph) in enumerate(sorted(langues, key=lambda l: -l[2])):
            hh = h * (.75 + .35 * math.sin((t + ph) * 6.28))
            m = 'feu3' if h > 1.3 else ('feu2' if h > .95 else 'feu1')
            cone(Vector((x * .8, y * .8, 0)), .32 + .12 * (h > 1.2), hh * 1.6, m, 5,
                 rot=(.15 * math.sin((t + ph) * 6.28), .15 * math.cos((t + ph) * 6.28), ph * 6))
        for k in range(7):                          # étincelles qui montent
            s = (t + k / 7) % 1.0
            boule(Vector((math.sin(k * 2.3) * .7, math.cos(k * 1.7) * .7, .6 + s * 3.2)), .09 * (1 - s) + .03, 'feu1', 0)
        bpy.ops.object.light_add(type='POINT', location=(0, 0, 1.2)); bpy.context.object.data.energy = 60; bpy.context.object.data.color = (1, .5, .15)
        camera_proche(sc, (0, 0, 1.4), 6, 160)
        sc.render.filepath = os.path.join(OUT, 'brasier', f'brasier_{f:02d}.png'); bpy.ops.render.render(write_still=True)

if QUOI in ('virage', 'tout'):
    # demi-tour incliné : de « vers la gauche » (REG-70°) à « vers la droite » (REG+70°) en passant face caméra,
    # le corps penché dans le virage ; la fin est le miroir exact de la bande de vol (rotation symétrique autour de l'axe caméra)
    NV = 16
    for f in range(NV):
        u = f / (NV - 1); e = .5 - .5 * math.cos(math.pi * u)          # départ et arrivée en douceur
        ang = math.radians(-70 + 140 * e); bank = math.radians(38) * math.sin(math.pi * u)
        scene_vide(); sc = bpy.context.scene; eclairage(sc); sc.cycles.samples = 32
        r = poser('vol', (f * 2 / NV) % 1.0, Vector((0, 0, 0)), REG + ang, 1.0)
        r.rotation_euler[1] = BANK_SIGNE * bank
        camera_proche(sc, (0, 0, -.5), 11, 400)
        sc.render.filepath = os.path.join(OUT, 'virage', f'virage_{f:02d}.png'); bpy.ops.render.render(write_still=True)
