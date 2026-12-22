# Essais de chemins : rejoue vallee.py avec un autre type de chemin (mêmes tracés, même décor).
# Usage : python chemins.py <pave|rails|dalles|sentier> <dossier_sortie> [largeur] [echantillons]
# Sorties : <type>.png et <type>.json (position écran des lanternes, dalles et tracés, en px pour 1080x780).
import sys, os, json, math, random
TYPE, OUT = sys.argv[1], sys.argv[2]; RES = sys.argv[3] if len(sys.argv) > 3 else '1350'; SPP = sys.argv[4] if len(sys.argv) > 4 else '32'
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
tmp = os.path.join(OUT, '_' + TYPE); os.makedirs(tmp, exist_ok=True)
os.environ['SANS_OMBRES'] = '1'
src = open(os.path.join(ICI, 'vallee.py'), encoding='utf-8').read()
EXTRA = r'''
rc = random.Random(21); LAMPES = {}; DALLES = {}
def abscisse(pl, pas, depart=0.0):     # points réguliers le long du tracé : (u, v, tu, tv)
    res = []; reste = depart
    for a, b in zip(pl, pl[1:]):
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        if d < 1e-6: continue
        while reste <= d:
            t = reste / d; res.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / d, (b[1] - a[1]) / d)); reste += pas
        reste -= d
    return res
def maille(nom, polys, mat):           # polys : (liste de points (u, v), z bas, z haut) -> un seul objet
    vs, fs = [], []
    for pts, z0, z1 in polys:
        n = len(pts); b = len(vs)
        cu = sum(p[0] for p in pts) / n; cv = sum(p[1] for p in pts) / n; h = hauteur(cu, cv)
        vs += [monde(u, v, h + z0) for u, v in pts]
        vs += [monde(cu + (u - cu) * .9, cv + (v - cv) * .9, h + z1) for u, v in pts]
        fs.append(tuple(range(b + n, b + 2 * n)))
        fs += [(b + i, b + (i + 1) % n, b + n + (i + 1) % n, b + n + i) for i in range(n)]
    me = bpy.data.meshes.new(nom); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o); o.data.materials.append(lib.M[mat]); return o
def rect(s, dn, lt, ln):               # rectangle : décalage dn sur la normale, longueur lt (sens du chemin), largeur ln
    u, v, tu, tv = s; nu, nv = -tv, tu; cu, cv = u + nu * dn, v + nv * dn
    return [(cu + tu * a * lt / 2 + nu * b * ln / 2, cv + tv * a * lt / 2 + nv * b * ln / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
'''
FAB = {
'pave': r'''
lib.mat('chemin', '#4d463d', rough=.95)
for i, c in enumerate(('#a39b8e', '#8f887c', '#b5ad9f')): lib.mat('pierre%d' % i, c, rough=.9)
lib.mat('bord', '#cfc8ba', rough=.9)
lib.mat('verre', '#6b6350', rough=.4); lib.mat('fer', '#23262e', rough=.5)
for k, pts in ROUTES.items():
    ruban(k, pts, 2.5); lots = [[], [], []]; bords = []
    for j, s in enumerate(abscisse(POINTS[k], .62)):
        for i in range(3):
            dn = (i - 1) * .62 + (.12 if j % 2 else -.12)
            lots[rc.randrange(3)].append((rect(s, dn + rc.uniform(-.04, .04), .52 * rc.uniform(.9, 1.05), .54 * rc.uniform(.9, 1.05)), .1, .3))
        for c in (-1, 1): bords.append((rect(s, c * 1.24, .54 * rc.uniform(.9, 1.05), .3), .05, .42))
    for i in range(3): maille(k + '_p%d' % i, lots[i], 'pierre%d' % i)
    maille(k + '_b', bords, 'bord')
    LAMPES[k] = []
    for (u, v, tu, tv) in abscisse(POINTS[k], 3.0, 1.5):
        nu, nv = -tv, tu
        if nv < 0: nu, nv = -nu, -nv       # toujours du côté du fond : ne cache pas la route
        uu, vv = u + nu * 1.75, v + nv * 1.75
        if pres_bat(uu, vv, 4.6): continue
        p = monde(uu, vv, hauteur(uu, vv))
        lib.cyl((p.x, p.y, p.z), .09, 1.5, 'fer', 6, 0); lib.box((p.x, p.y, p.z + 1.72), (.42, .42, .46), 'verre', 0); lib.cone((p.x, p.y, p.z + 1.95), .38, .3, 'fer', 4)
        LAMPES[k].append(Vector((p.x, p.y, p.z + 1.72)))
''',
'rails': r'''
lib.mat('chemin', '#6d655a', rough=1); lib.mat('traverse', '#5a3a22', rough=.9); lib.mat('gravier', '#8b8377', rough=1)
lib.mat('rail', '#aab4c2', rough=.35); lib.M['rail'].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .6
for k, pts in ROUTES.items():
    ruban(k, pts, 2.7 * ECH)
    maille(k + '_t', [(rect(s, 0, .34 * ECH, 2.1 * ECH), .12, .12 + .2 * ECH) for s in abscisse(POINTS[k], .85 * ECH)], 'traverse')
    maille(k + '_r', [(rect(s, c * .62 * ECH, .34 * ECH, .17 * ECH), .12 + .13 * ECH, .12 + .4 * ECH) for s in abscisse(POINTS[k], .3 * ECH) for c in (-1, 1)], 'rail')
    maille(k + '_g', [(rect((s[0], s[1], s[2], s[3]), c * rc.uniform(1.15, 1.6) * ECH, .3 * ECH, .3 * ECH), .02, .02 + .23 * ECH) for s in abscisse(POINTS[k], .45 * ECH) for c in (-1, 1) if rc.random() < .8], 'gravier')
''',
'dalles': r'''
for i, c in enumerate(('#c3bcae', '#aba496')): lib.mat('dalle%d' % i, c, rough=.9)
lib.mat('caillou', '#8d8678', rough=1)
for k, pts in ROUTES.items():
    POINTS[k] = lisse(pts); lots = [[], []]; DALLES[k] = []; pet = []
    for j, (u, v, tu, tv) in enumerate(abscisse(POINTS[k], 1.75, .6)):
        cu, cv = u - tv * rc.uniform(-.16, .16), v + tu * rc.uniform(-.16, .16); a0 = rc.uniform(0, 1); n = 7
        poly = [(cu + .86 * rc.uniform(.88, 1.08) * math.cos(a0 + i * 2 * math.pi / n), cv + .98 * rc.uniform(.9, 1.08) * math.sin(a0 + i * 2 * math.pi / n)) for i in range(n)]
        lots[j % 2].append((poly, 0, .3))
        h = hauteur(cu, cv); DALLES[k].append([monde(cu + (x - cu) * .9, cv + (y - cv) * .9, h + .3) for x, y in poly])
        for c in (-1, 1):
            if rc.random() < .55: pet.append((rect((u, v, tu, tv), c * rc.uniform(1.2, 1.55), rc.uniform(.2, .4), rc.uniform(.2, .4)), 0, .2))
    for i in range(2): maille(k + '_d%d' % i, lots[i], 'dalle%d' % i)
    maille(k + '_c', pet, 'caillou')
''',
'sentier': r'''
lib.mat('chemin', '#a08d6c', rough=1); lib.mat('caillou', '#b9b1a2', rough=1)
for i, c in enumerate(('#f3f0ff', '#f7c948', '#e58fb1')): lib.mat('fleur%d' % i, c, rough=.8)
for k, pts in ROUTES.items():
    ruban(k, pts, .95); pet = []; fl = [[], [], []]
    for s in abscisse(POINTS[k], .5):
        for c in (-1, 1):
            if rc.random() < .3: pet.append((rect(s, c * rc.uniform(.5, .7), rc.uniform(.2, .36), rc.uniform(.2, .36)), 0, .22))
            if rc.random() < .4: fl[rc.randrange(3)].append((rect(s, c * rc.uniform(.95, 1.8), .2, .2), .15, .36))
    maille(k + '_c', pet, 'caillou')
    for i in range(3): maille(k + '_f%d' % i, fl[i], 'fleur%d' % i)
'''}
ligne = "for k, pts in ROUTES.items(): ruban(k, pts, 1.9 if k != 'entree' else 1.5)"
assert ligne in src; src = src.replace(ligne, '')
# le chemin est construit après pres_bat ; les anciennes lanternes isolées sont retirées
a = src.index("lib.mat('lanterne'"); b = src.index('# --- Brume et nuages')
src = src[:a] + EXTRA + FAB[TYPE] + src[b:]
src = src.replace("json.dump(data,", "data['lampes'] = {k: [ecran(p) for p in v] for k, v in LAMPES.items()}; data['dalles'] = {k: [[ecran(p) for p in d] for d in v] for k, v in DALLES.items()}\njson.dump(data,", 1)
sys.argv = ['vallee.py', tmp, RES, SPP]
exec(compile(src, 'vallee.py', 'exec'), {'__name__': '__main__', '__file__': os.path.join(ICI, 'vallee.py')})
for e in ('png', 'json'): os.replace(os.path.join(tmp, 'vallee.' + e), os.path.join(OUT, TYPE + '.' + e))
