# Village au creux d'une montagne ronde : un seul décor (prairie, chemins, cirque de montagnes) avec les 5 bâtiments posés dessus.
# Usage : python vallee.py <dossier_sortie> [largeur] [echantillons]
# Sorties : vallee.png (fond du village) et vallee.json (positions écran des bâtiments, chemins et effets, en px).
# L'image fait 1386 x 780 (16:9). Les positions gardent l'origine de l'ancien cadre 1080 x 780, qui en est le centre : x va de -153 à 1233.
import bpy, math, random, sys, os, json
from mathutils import Vector, noise
from bpy_extras.object_utils import world_to_camera_view
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import lib, gares
OUT = sys.argv[1]; RES = int(sys.argv[2]) if len(sys.argv) > 2 else 1620; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 32
W, H = 1386, 780                      # taille de la scène dans le village (px)
DX = 153                              # colonnes ajoutées à gauche du cadre 1080
ORTHO = 66.0 * W / 1080               # largeur vue (unités) -> 1080/66 ≈ 16.4 px par unité
ECH = float(os.environ.get('ECH', .66))      # échelle des bâtiments, des rails et de la grotte face à la montagne
SAPINS = float(os.environ.get('SAPINS', .72))   # échelle des sapins
SAISON = os.environ.get('SAISON', 'ete')       # printemps, ete, automne ou hiver : arbres et sol
CIBLE = (0.0, 6.0)                    # (u, v) visé par la caméra

random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
lib.base_mats()

def monde(u, v, z=0.0):               # u = droite écran, v = vers le fond
    return Vector(((u - v) / math.sqrt(2), (u + v) / math.sqrt(2), z))

# --- Disposition (u, v) : parcours de gauche à droite ---
# Placés pour que chaque voie n'ait qu'une seule grande courbe (rayon d'au moins 4 unités), sans zigzag.
BAT = {'chateau': (-24.5, -1.7), 'forge': (-5.2, 8.3), 'arbre': (-2.8, -13.2), 'arene': (7.6, 4.3), 'marche': (17.2, 2.2)}
PORTE = (25.0, 4.5)                 # bouche de la grotte « Livré »
_rg = math.radians(float(os.environ.get('GROTTE_ROT', 12)))
FACE = ((math.sin(_rg) - math.cos(_rg)) / math.sqrt(2), (-math.sin(_rg) - math.cos(_rg)) / math.sqrt(2))   # direction (u, v) vers laquelle regarde l'entrée
PIC1 = float(os.environ.get('PIC1', 6.9)); PIC2 = float(os.environ.get('PIC2', 5.0))
CENTRE = (1.0, -3.0); RAYON = 28.5     # cuvette ronde                     # sortie « Livré »

# --- Terrain : fond plat enneigé, grande montagne derrière, crêtes sur les côtés ---
def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def ride(x, y, z, f):                  # bruit « en arêtes » (crêtes nettes)
    return 1 - abs(noise.noise(Vector((x * f, y * f, z))))
def hauteur(u, v):
    du, dv = u - CENTRE[0], v - CENTRE[1]; r = math.hypot(du, dv); th = math.atan2(dv, du)
    R = RAYON + 1.5 * noise.noise(Vector((math.cos(th) * 2, math.sin(th) * 2, .7)))
    fond = sstep(-.3, .85, math.sin(th))                                   # 1 au fond, 0 devant
    c, s_ = math.cos(th), math.sin(th)
    arete = .55 * ride(c, s_, 4.2, 3.1) ** 2 + .3 * ride(c, s_, 1.3, 7.0) ** 2 + .15 * ride(c, s_, 8.8, 15.0)
    pics = PIC1 * math.exp(-((th - 1.9) / .17) ** 2) + PIC2 * math.exp(-((th - 1.2) / .15) ** 2) + 2.6 * math.exp(-((th - .75) / .12) ** 2) + 2.2 * math.exp(-((th - 2.45) / .12) ** 2)
    hmax = 1.8 + 1.3 * fond + 2.4 * fond * arete + fond * pics * (.75 + .5 * arete)   # grand pic à gauche, second à droite (comme la photo de référence)
    h = sstep(R - 2, R + 4.5, r) ** 1.2 * hmax
    pente = sstep(R - 1, R + 3, r)
    h += pente * (1.0 * noise.noise(Vector((u * .16, v * .16, 5.0))) + .45 * noise.noise(Vector((u * .45, v * .45, 9.0))) + .2 * noise.noise(Vector((u * 1.1, v * 1.1, 3.0))))
    h += pente * fond * 2.4 * (ride(u, v, 6.0, .2) ** 3 - .3) + pente * .8 * (ride(u, v, 2.0, .55) ** 2 - .4)            # ravines et arêtes sur la face de la montagne
    cote = sstep(RAYON + 1, RAYON + 8, abs(du))                             # sur les côtés : une chaîne lointaine ferme l'horizon
    h += cote * (4.5 + 6.5 * ride(u, v, 3.3, .11) ** 2) * math.exp(-((dv - 13) / 8) ** 2)
    h -= (h + 25) * sstep(R + 5, R + 10, r) * max(fond * (1 - cote), sstep(19, 27, dv))   # derrière la crête : le ciel
    h += .08 * noise.noise(Vector((u * .25, v * .25, 2.0)))
    cl = sstep(4.5, 9.0, math.hypot(u - PORTE[0] - FACE[0] * 3.5, v - PORTE[1] - FACE[1] * 3.5))   # clairière devant la grotte
    return h * cl + min(h, .05) * (1 - cl)

N_U, N_V, PAS = 112, 106, 1.0       # facettes d'environ 1 unité : même style low-poly que les bâtiments
U0, V0 = -55.0, -56.0
verts = []; faces = []; rj = random.Random(11)
for j in range(N_V + 1):
    for i in range(N_U + 1):
        u = U0 + i * PAS; v = V0 + j * PAS
        if 0 < i < N_U and 0 < j < N_V: u += rj.uniform(-.3, .3); v += rj.uniform(-.3, .3)
        verts.append(monde(u, v, hauteur(u, v)))
for j in range(N_V):
    for i in range(N_U):
        a = j * (N_U + 1) + i; b, c, d = a + 1, a + N_U + 2, a + N_U + 1
        if (i + j) % 2: faces += [(a, b, c), (a, c, d)]
        else: faces += [(a, b, d), (b, c, d)]
me = bpy.data.meshes.new('sol'); me.from_pydata(verts, [], faces); me.update()
sol = bpy.data.objects.new('sol', me); bpy.context.collection.objects.link(sol)
for p in me.polygons: p.use_smooth = False

# matériau du sol : herbe sur le plat, roche (nuancée) sur les pentes, neige sur les sommets
m = bpy.data.materials.new('terrain'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
bsdf = N['Principled BSDF']; bsdf.inputs['Roughness'].default_value = .9
geo = N.new('ShaderNodeNewGeometry'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0])
pos = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], pos.inputs[0])
def rampe2(entree, a, ca, b, cb):
    r = N.new('ShaderNodeValToRGB'); L.new(entree, r.inputs[0])
    r.color_ramp.elements[0].position = a; r.color_ramp.elements[0].color = (*lib.hx(ca), 1)
    r.color_ramp.elements[1].position = b; r.color_ramp.elements[1].color = (*lib.hx(cb), 1); return r
tr = N.new('ShaderNodeTexNoise'); tr.inputs['Scale'].default_value = 1.1; tr.inputs['Detail'].default_value = 8
roche0 = rampe2(tr.outputs['Fac'], .3, '#6f675e', .7, '#c4baac')                       # roche nuancée
wv = N.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Z'; wv.inputs['Scale'].default_value = .9
wv.inputs['Distortion'].default_value = 6; wv.inputs['Detail'].default_value = 3
strates = rampe2(wv.outputs['Fac'], .2, '#4a443d', .8, '#ffffff')
roche = N.new('ShaderNodeMix'); roche.data_type = 'RGBA'; roche.blend_type = 'MULTIPLY'; roche.inputs['Factor'].default_value = .3
L.new(roche0.outputs['Color'], roche.inputs[6]); L.new(strates.outputs['Color'], roche.inputs[7])
herbe_t = N.new('ShaderNodeTexNoise'); herbe_t.inputs['Scale'].default_value = .5
HERBE = {'printemps': ('#6fa04c', '#93c062'), 'ete': ('#6f9452', '#8aad63'), 'automne': ('#7f8c4a', '#a59d56'), 'hiver': ('#74906a', '#93a985')}[SAISON]
herbe = rampe2(herbe_t.outputs['Fac'], .35, HERBE[0], .65, HERBE[1])
pente_f = rampe2(sep.outputs['Z'], .66, '#000000', .82, '#ffffff')                       # 0 = pente, 1 = plat
m1 = N.new('ShaderNodeMix'); m1.data_type = 'RGBA'
L.new(pente_f.outputs['Color'], m1.inputs['Factor']); L.new(roche.outputs[2], m1.inputs[6]); L.new(herbe.outputs['Color'], m1.inputs[7])
# neige au-dessus de ~4,6 (bord irrégulier)
bn = N.new('ShaderNodeTexNoise'); bn.inputs['Scale'].default_value = 1.4
add = N.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = .9
L.new(bn.outputs['Fac'], add.inputs[0]); L.new(pos.outputs['Z'], add.inputs[2])
neige_h = N.new('ShaderNodeMapRange'); L.new(add.outputs['Value'], neige_h.inputs['Value'])
neige_h.inputs['From Min'].default_value = 8.0; neige_h.inputs['From Max'].default_value = 8.2
neige_z = N.new('ShaderNodeMapRange'); L.new(add.outputs['Value'], neige_z.inputs['Value'])
neige_z.inputs['From Min'].default_value = 5.2; neige_z.inputs['From Max'].default_value = 5.4
neige_n = N.new('ShaderNodeMapRange'); L.new(sep.outputs['Z'], neige_n.inputs['Value'])
neige_n.inputs['From Min'].default_value = .5; neige_n.inputs['From Max'].default_value = .56
nn = N.new('ShaderNodeMath'); nn.operation = 'MULTIPLY'; L.new(neige_z.outputs['Result'], nn.inputs[0]); L.new(neige_n.outputs['Result'], nn.inputs[1])
neige = N.new('ShaderNodeMath'); neige.operation = 'MAXIMUM'; L.new(nn.outputs[0], neige.inputs[0]); L.new(neige_h.outputs['Result'], neige.inputs[1])
m2 = N.new('ShaderNodeMix'); m2.data_type = 'RGBA'
L.new(neige.outputs[0], m2.inputs['Factor']); L.new(m1.outputs[2], m2.inputs[6]); m2.inputs[7].default_value = (*lib.hx('#f3f6fb'), 1)
L.new(m2.outputs[2], bsdf.inputs['Base Color'])
if SAISON == 'hiver':                                                     # neige au sol : sur le tour de la vallée et en plaques autour des bâtiments
    def enneige(u, v):
        b = 5.5 * noise.noise(Vector((u * .17, v * .17, 3.0))) + 2.2 * noise.noise(Vector((u * .45, v * .45, 8.0)))   # bords irréguliers
        r = math.hypot(u - CENTRE[0], v - CENTRE[1]) + b
        d = min(math.hypot(u - x, v - y) for x, y in list(BAT.values()) + [PORTE]) + .8 * b
        return max(sstep(RAYON - 9, RAYON - 2, r), .95 * (1 - sstep(3.2, 6.6, d)), .8 * sstep(.3, .5, noise.noise(Vector((u * .2, v * .2, 21.0)))))
    att = me.color_attributes.new('neige_sol', 'FLOAT_COLOR', 'POINT')
    for i, p in enumerate(verts):
        u = (p.x + p.y) / math.sqrt(2); v = (p.y - p.x) / math.sqrt(2); k = enneige(u, v); att.data[i].color = (k, k, k, 1)
    ca = N.new('ShaderNodeVertexColor'); ca.layer_name = 'neige_sol'
    bs = N.new('ShaderNodeTexNoise'); bs.inputs['Scale'].default_value = .55; bs.inputs['Detail'].default_value = 4
    so = N.new('ShaderNodeMath'); so.operation = 'MULTIPLY_ADD'; so.inputs[1].default_value = .9; L.new(bs.outputs['Fac'], so.inputs[0]); L.new(ca.outputs['Color'], so.inputs[2])
    sf = N.new('ShaderNodeMapRange'); L.new(so.outputs['Value'], sf.inputs['Value']); sf.inputs['From Min'].default_value = .84; sf.inputs['From Max'].default_value = 1.0
    m3 = N.new('ShaderNodeMix'); m3.data_type = 'RGBA'; L.new(sf.outputs['Result'], m3.inputs['Factor']); L.new(m2.outputs[2], m3.inputs[6]); m3.inputs[7].default_value = (*lib.hx('#eef3fa'), 1)
    L.new(m3.outputs[2], bsdf.inputs['Base Color'])
bump = N.new('ShaderNodeBump'); bt = N.new('ShaderNodeTexNoise'); bt.inputs['Scale'].default_value = 2.5; bt.inputs['Detail'].default_value = 8
bump.inputs['Strength'].default_value = .08; L.new(bt.outputs['Fac'], bump.inputs['Height']); L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
sol.data.materials.append(m)

# --- Chemins : rubans plats (courbes) ---
lib.mat('chemin', '#8d7f6b', rough=.95); lib.mat('pave', '#a59a88', rough=.9)
def via(a, b, pli=1.5):                # chemin doux de a à b
    du, dv = b[0] - a[0], b[1] - a[1]; n = math.hypot(du, dv) or 1; pu, pv = -dv / n * pli, du / n * pli
    return [a, (a[0] + du * .35 + pu, a[1] + dv * .35 + pv), (a[0] + du * .68 + pu, a[1] + dv * .68 + pv), b]
def ech(bat): return ECH * gares.TAILLES.get(bat, 1)
def quai(nom, a):                      # point de la voie à la distance a devant la porte (a < 0 : à l'intérieur)
    g = gares.GARES[nom]; (u, v), (du, dv) = BAT[g['bat']], g['uv']; d = g['d'] * ech(g['bat']) + a
    return (u + du * d, v + dv * d)
def cap(nom): return gares.GARES[nom]['uv'] if nom != 'grotte' else FACE
def relier(a, b):                      # une seule courbe : tout droit hors de la porte a, tout droit vers la porte b
    P, Q = quai(a, .4), quai(b, .4) if b != 'grotte' else (PORTE[0] + FACE[0] * 1.6, PORTE[1] + FACE[1] * 1.6)
    (c0, s0), (c1, s1) = cap(a), cap(b); dx, dy = Q[0] - P[0], Q[1] - P[1]; det = c1 * s0 - c0 * s1
    s, t = (c1 * dy - s1 * dx) / det, (c0 * dy - s0 * dx) / det                          # les deux droites se croisent en X = P + s.cap(a) = Q + t.cap(b)
    assert s > 0 and t > 0, (a, b, s, t); X = (P[0] + c0 * s, P[1] + s0 * s)
    arc = [tuple((1 - k) ** 2 * P[j] + 2 * k * (1 - k) * X[j] + k * k * Q[j] for j in (0, 1)) for k in [i / 12 for i in range(13)]]
    fin = [quai(b, 0), quai(b, -1.0)] if b != 'grotte' else [(PORTE[0] + FACE[0] * .3, PORTE[1] + FACE[1] * .3)]
    return [quai(a, -1.0), quai(a, 0)] + arc + fin
PORTES = {'c-f': ('chateau', 'forge_e'), 'c-a': ('chateau', 'arbre_e'), 'f-r': ('forge_s', 'arene_e'), 'a-r': ('arbre_s', 'arene_f'), 'r-m': ('arene_s', 'marche_e'), 'm-d': ('marche_s', 'grotte')}
ROUTES = {k: relier(*v) for k, v in PORTES.items()}
ROUTES['r-m'] = ROUTES['r-m'][:-1] + [BAT['marche']]; ROUTES['m-d'] = [BAT['marche']] + ROUTES['m-d'][1:]     # le marché se traverse à découvert
def lisse(pts, n=16):                  # Catmull-Rom en (u, v), puis chaque point posé sur le sol
    P = [pts[0]] + list(pts) + [pts[-1]]; res = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            t = k / n; t2 = t * t; t3 = t2 * t
            res.append(tuple(.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    res.append(tuple(pts[-1])); return res
POINTS = {}
def ruban(nom, pts, larg=1.7):
    pl = lisse(pts); POINTS[nom] = pl
    cu = bpy.data.curves.new(nom, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('POLY'); sp.points.add(len(pl) - 1)
    for q, (u, v) in zip(sp.points, pl): q.co = (*monde(u, v, hauteur(u, v) + .18), 1)
    o = bpy.data.objects.new(nom, cu); bpy.context.collection.objects.link(o)
    prof = bpy.data.curves.new(nom + '_p', 'CURVE'); s2 = prof.splines.new('POLY'); s2.points.add(1)
    s2.points[0].co = (-larg / 2, 0, 0, 1); s2.points[1].co = (larg / 2, 0, 0, 1)
    po = bpy.data.objects.new(nom + '_p', prof); bpy.context.collection.objects.link(po); po.hide_render = True
    cu.bevel_mode = 'OBJECT'; cu.bevel_object = po; cu.twist_mode = 'Z_UP'
    o.data.materials.append(lib.M['chemin']); return o
for k, pts in ROUTES.items(): ruban(k, pts, 1.9 if k != 'entree' else 1.5)

# --- Bâtiments : on rejoue chaque script sans son île ni son rendu ---
def neutre(*a, **k): pass
gares.lib = lib; lib.plateau = neutre; lib.render = neutre; lib.reset = lambda seed=3: random.seed(seed)
def poser(nom, u, v):
    avant = set(bpy.data.objects)
    src = open(os.path.join(ICI, nom + '.py'), encoding='utf-8').read()
    if nom == 'chateau':
        src = src.replace('bpy.ops.wm.read_factory_settings(use_empty=True)', '')
        a = src.index('# terrain'); b = src.index('# curtain walls'); src = src[:a] + src[b:]
        src = src[:src.index('# camera iso ortho')]
    g = {'__name__': '__bat__', '__file__': os.path.join(ICI, nom + '.py')}
    argv = sys.argv; sys.argv = ['x', OUT]
    exec(compile(src, nom, 'exec'), g); sys.argv = argv
    vide = bpy.data.objects.new('bat_' + nom, None); bpy.context.collection.objects.link(vide)
    for o in set(bpy.data.objects) - avant - {vide}:
        if o.parent is None: o.parent = vide
    for o in list(vide.children) if SAISON != 'hiver' else []:             # la neige des bâtiments ne reste qu'en hiver
        mats = [m.material.name for m in o.material_slots if m.material]
        if mats and all(n.startswith('snow') for n in mats): bpy.data.objects.remove(o)
    for o in vide.children:
        if o.name.startswith('ouverte_'): o.hide_render = True
    vide.location = monde(u, v, hauteur(u, v) - .14 * ech(nom)); vide.scale = (ech(nom),) * 3
    return vide
for k, (u, v) in BAT.items(): poser(k, u, v)
if SAISON == 'automne':                                                   # les sapins des bâtiments roussissent aussi
    for x in bpy.data.materials:
        if x.name.split('.')[0] == 'leaf' and x.node_tree: x.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lib.hx('#d0701f'), 1)

# --- Grotte « Livré » : entrée au bout du chemin, la masse rocheuse rentre dans le flanc de la montagne ---
import grotte2
GROTTE_ROT = math.radians(float(os.environ.get('GROTTE_ROT', 12)))   # 45° = entrée face caméra ; moins = tournée vers la gauche
GROTTE_ECH = float(os.environ.get('GROTTE_ECH', .8))
etat = random.getstate()
objs_g = grotte2.construire(sol=False, sapins=False)
random.setstate(etat)
MAINS = set(grotte2.MAINS)
for o in list(MAINS):                                                    # enfants compris
    MAINS |= set(o.children_recursive)
grotte = bpy.data.objects.new('grotte', None); bpy.context.collection.objects.link(grotte)
for o in objs_g:
    if o.parent is None: o.parent = grotte
lib.mat('barreau', '#4a4258', rough=.5, metal=.4)                        # herse de la grotte, levée au passage d'un wagonnet
for i in range(7):
    x = -1.35 + .45 * i; o = lib.cyl((x, -2.2, 0), .075, 2.45 - .28 * abs(x) ** 1.6, 'barreau', 6, 0); o.name = 'porte_grotte'; o.parent = grotte
for z in (.5, 1.2, 1.9): o = lib.box((0, -2.2, z), (2.9 - .5 * (z > 1.5), .1, .1), 'barreau', 0); o.name = 'porte_grotte'; o.parent = grotte
grotte.rotation_euler[2] = GROTTE_ROT; grotte.scale = (GROTTE_ECH,) * 3
bouche = Vector((0, -1.9 * GROTTE_ECH, 0)); bouche.rotate(grotte.rotation_euler)
pu, pv = PORTE
grotte.location = monde(pu, pv, hauteur(pu, pv) - .1) - bouche
for o in MAINS: o.hide_render = True                                     # les ombres animées sont rendues à part (calque)

# --- Décor : sapins, rochers, lanternes le long des chemins ---
def pres_chemin(u, v, d):
    for pts in ROUTES.values():
        for (a, b) in zip(pts, pts[1:]):
            for t in [i / 8 for i in range(9)]:
                x = a[0] + (b[0] - a[0]) * t; y = a[1] + (b[1] - a[1]) * t
                if (u - x) ** 2 + (v - y) ** 2 < d * d: return True
    return False
def pres_bat(u, v, d):
    return any((u - x) ** 2 + (v - y) ** 2 < d * d for x, y in list(BAT.values()) + [PORTE])
rs = random.Random(31)                                                   # hasard à part : les arbres restent à la même place toute l'année
def fondre(avant, nom):                                                  # les objets créés depuis `avant` en un seul, origine au pied du tronc
    from mathutils import Matrix
    nouv = [o for o in bpy.data.objects if o not in avant]
    bpy.ops.object.select_all(action='DESELECT')
    for o in nouv: o.select_set(True)
    bpy.context.view_layer.objects.active = nouv[0]; bpy.ops.object.join()
    t = bpy.context.object; t.name = nom
    t.data.transform(Matrix.Translation(t.location)); t.location = (0, 0, -500); return t
ETAGES = [(.7, 1.0, .35), (.55, .9, .85), (.38, .8, 1.3)]
def modele_sapin(feuille='leaf', neige=False, fleurs=()):
    avant = set(bpy.data.objects)
    lib.cyl((0, 0, -.1), .12, .45, 'wood', 6, 0)
    for (r, h, zz) in ETAGES:
        lib.cone((0, 0, zz), r, h, feuille, 7)
        if neige:                                                        # un chapeau sur le haut de chaque étage
            q = .66 if zz < 1.2 else .8
            lib.cone((0, 0, zz + h * (1 - q) + .05), r * q + .03, h * q, 'neige_arbre', 7)
        for i in range(len(fleurs) and 9):
            a = rs.uniform(0, 6.28); t = rs.uniform(.1, .7); d = r * (1 - t)
            lib.sphere((d * math.cos(a), d * math.sin(a), zz + h * t), rs.uniform(.09, .14), fleurs[i % len(fleurs)], 1)
    return fondre(avant, 'sapin_modele')
def modele_rond(feuille, clair):                                         # arbre en fleurs, à couronne ronde
    avant = set(bpy.data.objects)
    lib.cyl((0, 0, -.1), .12, .9, 'wood', 6, 0)
    for (x, y, z, r, c) in [(0, 0, 1.25, .62, feuille), (.38, .1, 1.05, .42, clair), (-.35, .2, 1.1, .44, feuille), (.02, -.38, 1.1, .42, clair), (.05, .05, 1.72, .4, clair)]:
        lib.sphere((x, y, z), r, c, 1)
    return fondre(avant, 'arbre_rond')
if SAISON == 'hiver':
    lib.mat('neige_arbre', '#f4f8fd', rough=.9); lib.mat('leaf_h', '#2c5f4a')
    MODELES = [modele_sapin('leaf_h', neige=True)]
elif SAISON == 'printemps':
    lib.mat('leaf_p', '#4a8a4c'); lib.mat('fl1', '#ff9fc6'); lib.mat('fl2', '#ffe3ef'); lib.mat('fl3', '#ffd1e3')
    MODELES = [modele_sapin('leaf_p', fleurs=('fl1', 'fl2')), modele_sapin('leaf_p', fleurs=('fl2', 'fl3')), modele_rond('fl1', 'fl3'), modele_sapin('leaf_p', fleurs=('fl1', 'fl3')), modele_rond('fl3', 'fl2')]
elif SAISON == 'automne':
    MODELES = []
    for i, c in enumerate(('#c9521c', '#de7f24', '#e3a838', '#a63a1e', '#8a5a26', '#5f7a38')):
        lib.mat('leaf_a%d' % i, c); MODELES.append(modele_sapin('leaf_a%d' % i))
else: MODELES = [modele_sapin()]
def sapin(u, v, s):
    o = rs.choice(MODELES).copy(); bpy.context.collection.objects.link(o)
    o.location = monde(u, v, hauteur(u, v)); o.scale = (s, s, s * random.uniform(.95, 1.25)); o.rotation_euler[2] = random.uniform(0, 6.3)
n = 0; essais = 0
while n < 1900 and essais < 200000:      # forêts serrées sur le bas des pentes, le fond du village reste dégagé
    essais += 1
    u = random.uniform(-54, 54); v = random.uniform(-42, 40)
    h = hauteur(u, v); du, dv = u - CENTRE[0], v - CENTRE[1]; r = math.hypot(du, dv)
    if h > 5.0 or h < -1 or pres_bat(u, v, 5.4) or pres_chemin(u, v, 1.9): continue
    if r < RAYON - 1.5:
        if random.random() < .985: continue
    elif dv < -8 and random.random() < .45: continue                    # devant : un peu moins dense pour garder la lisibilité
    sapin(u, v, random.uniform(1.0, 1.6) * SAPINS); n += 1
print("sapins", n, essais)
lib.mat('lanterne', '#ffcf6b', emit='#ffb347', strength=8)
for k in ('c-f', 'c-a', 'f-r', 'a-r', 'r-m', 'm-d'):
    pts = ROUTES[k]; a, b = pts[1], pts[2]
    if k in ('f-r', 'a-r'): continue
    for (u, v) in (a,):
        uu, vv = u + 1.3, v - 1.3
        p = monde(uu, vv, hauteur(uu, vv))
        lib.cyl((p.x, p.y, p.z), .06, 1.3, 'wood', 6, 0); lib.box((p.x, p.y, p.z + 1.45), (.28, .28, .3), 'lanterne', 0)

# --- Brume et nuages : blocs low-poly blancs, à moitié transparents ---
mb = bpy.data.materials.new('brume'); mb.use_nodes = True; pb = mb.node_tree.nodes['Principled BSDF']
pb.inputs['Base Color'].default_value = (*lib.hx('#f4f7fb'), 1); pb.inputs['Roughness'].default_value = 1
pb.inputs['Alpha'].default_value = .72; pb.inputs['Emission Color'].default_value = (*lib.hx('#ffffff'), 1); pb.inputs['Emission Strength'].default_value = .25
rb = random.Random(5)
def nuage(u, v, z, taille, nb=5):
    for k in range(nb):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=taille * rb.uniform(.6, 1.0),
            location=monde(u + rb.uniform(-1.6, 1.6) * taille, v + rb.uniform(-.8, .8) * taille, z + rb.uniform(-.2, .3) * taille))
        o = bpy.context.object; o.scale = (1.6, 1.6, .7); o.rotation_euler = (rb.uniform(0, 1), rb.uniform(0, 1), rb.uniform(0, 6))
        o.data.materials.append(mb)
for th in (.6, 1.0, 1.55, 2.2, 2.65):    # brume au pied des pics, au-dessus des forêts
    rr = RAYON + 3.2; u = CENTRE[0] + rr * math.cos(th); v = CENTRE[1] + rr * math.sin(th)
    nuage(u, v, hauteur(u, v) + .2, 1.7, 4)
for (th, rr, z, t) in ((1.55, RAYON + 22, 16.0, 2.0),):  # nuages derrière les sommets
    nuage(CENTRE[0] + rr * math.cos(th), CENTRE[1] + rr * math.sin(th), z, t, 6)

# --- Caméra, lumière, ciel ---
sc = bpy.context.scene
bpy.ops.object.camera_add(rotation=(math.radians(58), 0, math.radians(45)))
cam = bpy.context.object; cam.data.type = 'ORTHO'; cam.data.ortho_scale = ORTHO; sc.camera = cam
cam.rotation_euler = (math.radians(58), 0, math.radians(45)); bpy.context.view_layer.update()
fwd = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1))
cam.location = monde(*CIBLE, 0) - fwd * 120
cam.data.clip_end = 500
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), math.radians(12), math.radians(-35)))
s = bpy.context.object; s.data.energy = 3.0; s.data.angle = math.radians(6); s.data.color = (1, .9, .78)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
bg.inputs[0].default_value = (.32, .4, .62, 1); bg.inputs[1].default_value = .55
WN = w.node_tree.nodes; WL = w.node_tree.links
tc = WN.new('ShaderNodeTexCoord'); sw = WN.new('ShaderNodeSeparateXYZ'); WL.new(tc.outputs['Window'], sw.inputs[0])
cr = WN.new('ShaderNodeValToRGB'); WL.new(sw.outputs['Y'], cr.inputs[0])
cr.color_ramp.elements[0].position = .55; cr.color_ramp.elements[0].color = (*lib.hx('#d6e2f1'), 1)
cr.color_ramp.elements[1].position = 1.0; cr.color_ramp.elements[1].color = (*lib.hx('#4a78c0'), 1)
ciel = WN.new('ShaderNodeBackground'); WL.new(cr.outputs['Color'], ciel.inputs['Color']); ciel.inputs['Strength'].default_value = 1.0
lp = WN.new('ShaderNodeLightPath'); mx = WN.new('ShaderNodeMixShader')
WL.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); WL.new(bg.outputs[0], mx.inputs[1]); WL.new(ciel.outputs[0], mx.inputs[2])
WL.new(mx.outputs[0], WN['World Output'].inputs['Surface'])
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True
sc.render.resolution_x = RES; sc.render.resolution_y = round(RES * H / W); sc.render.film_transparent = False
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'

# --- Positions écran pour le village (px dans 1080x780) ---
bpy.context.view_layer.update()
def ecran(p):
    c = world_to_camera_view(sc, cam, p); return [round(c.x * W - DX, 1), round((1 - c.y) * H, 1)]
def local(nom, x, y, z):
    u, v = BAT[nom]; return ecran(monde(u, v, hauteur(u, v) - .14 * ech(nom)) + Vector((x, y, z)) * ech(nom))
def courbe(nom):
    return [ecran(monde(u, v, hauteur(u, v) + .1)) for (u, v) in POINTS[nom][::2]] + [ecran(monde(*POINTS[nom][-1], hauteur(*POINTS[nom][-1]) + .1))]
def effets():                          # ce que le village anime : lave, feux, lanternes, à l'endroit exact du décor
    D = -math.pi / 4; Q = lambda a, b, z: (a * math.cos(D) - b * math.sin(D), a * math.sin(D) + b * math.cos(D), z)
    c = Q(4.75, 0, .42); tour = lambda n: [2 * math.pi * i / n for i in range(n)]
    h = lambda a: 3.15 + 1.5 * max(0, math.cos(a - 3 * math.pi / 4)) + .95; F = 3 * math.pi / 4
    return {'bassin': [local('forge', c[0] + .9 * math.cos(t), c[1] + .9 * math.sin(t), .43) for t in tour(18)],
            'coulee': [local('forge', *Q(a, b, .41)) for a, b in ((2.95, -.55), (3.9, -.55), (3.9, .55), (2.95, .55))],
            'four': [local('forge', *Q(2.99, b, z)) for b, z in [(-1.28, .35), (1.28, .35)] + [(1.28 * math.cos(math.pi * i / 12), 1.4 + 1.28 * math.sin(math.pi * i / 12)) for i in range(13)]],
            'cheminee': local('forge', -.3, .3, 7.7),
            'feux': [local('arene', .5, -.1, 1.55) + [1.5]] + [local('arene', 4.1 * math.cos(a), 4.1 * math.sin(a), h(a) + .1) + [1.0] for a in (F, F + 1.05, F - 1.05, F + 2.45, F - 2.45)],
            'lanternes': [local('arbre', *p) for p in ((-3.0, -.6, 4.0), (3.1, -.2, 4.1), (1.1, -2.9, 4.0), (-1.0, -2.7, 3.9), (2.5, -2.2, 3.7), (-3.4, .9, 3.9))],
            'couronne': local('arbre', 0, .3, 7.4)}
data = {'taille': [W, H], 'batiments': {k: local(k, 0, 0, .14) for k in BAT}, 'porte': ecran(monde(*PORTE, hauteur(*PORTE))),
        'routes': {k: courbe(k) for k in ROUTES},
        'effets': effets(),
        'px_par_unite': round(W / ORTHO, 2)}
json.dump(data, open(os.path.join(OUT, 'vallee.json'), 'w'), indent=1)
CADRE = os.environ.get('CADRE')        # x0,y0,x1,y1 entre 0 et 1 : un essai sur une partie de l'image
if CADRE:
    x0, y0, x1, y1 = map(float, CADRE.split(',')); sc.render.use_border = sc.render.use_crop_to_border = True
    sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0, x1, 1 - y1, 1 - y0
sc.render.filepath = os.path.join(OUT, 'vallee.png'); bpy.ops.render.render(write_still=True)
if os.environ.get('CALQUES') == '1':
    exec(compile(open(os.path.join(ICI, 'calques.py'), encoding='utf-8').read(), 'calques.py', 'exec'))

# --- Calque des ombres de la grotte : NB images, fond transparent, le reste du décor en « holdout » (il cache les bras) ---
if os.environ.get('SANS_OMBRES') != '1':
    for o in bpy.data.objects:
        if o in MAINS: o.hide_render = False
        elif o.type in ('MESH', 'CURVE'): o.is_holdout = True
    sc.render.film_transparent = True
    x0 = y0 = 1e9; x1 = y1 = -1e9
    for f in range(1, grotte2.NB + 1):
        sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
        for o in MAINS:
            if o.type not in ('MESH', 'CURVE'): continue
            e = o.evaluated_get(dg); me = e.to_mesh()
            for v in me.vertices:
                x, y = ecran(e.matrix_world @ v.co); x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y)
            e.to_mesh_clear()
    x0 += DX; x1 += DX; x0 = max(0, math.floor(x0 - 6)); y0 = max(0, math.floor(y0 - 6)); x1 = min(W, math.ceil(x1 + 6)); y1 = min(H, math.ceil(y1 + 6))
    sc.render.use_border = True; sc.render.use_crop_to_border = True
    sc.render.border_min_x = x0 / W; sc.render.border_max_x = x1 / W; sc.render.border_min_y = 1 - y1 / H; sc.render.border_max_y = 1 - y0 / H
    os.makedirs(os.path.join(OUT, 'ombres'), exist_ok=True)
    for f in range(1, grotte2.NB + 1):
        sc.frame_set(f); sc.render.filepath = os.path.join(OUT, 'ombres', f'ombre_{f:02d}.png'); bpy.ops.render.render(write_still=True)
    data['grotte'] = {'bouche': ecran(monde(*PORTE, hauteur(*PORTE))), 'calque': [x0 - DX, y0, x1 - x0, y1 - y0], 'images': grotte2.NB,
                      'fichier': 'grotte_ombres.png (bande horizontale, une image par case)'}
    json.dump(data, open(os.path.join(OUT, 'vallee.json'), 'w'), indent=1)
    import subprocess
    imgs = [os.path.join(OUT, 'ombres', f'ombre_{f:02d}.png') for f in range(1, grotte2.NB + 1)]
    subprocess.run(['convert', *imgs, '-background', 'none', '+append', os.path.join(OUT, 'grotte_ombres.png')], check=True)
print('ok', data['batiments'], data.get('grotte'))
