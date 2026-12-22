# Les entrées de rails des bâtiments : où elles sont, et comment elles sont faites. Partagé par les bâtiments et par vallee.py.
import bpy, math
from mathutils import Vector
import lib

def _g(bat, du, dv, d):                 # direction (u, v) à l'écran, d = distance au centre (repère du bâtiment)
    n = math.hypot(du, dv); du, dv = du / n, dv / n
    x, y = (du - dv) / math.sqrt(2), (du + dv) / math.sqrt(2)
    return dict(bat=bat, uv=(du, dv), d=d, x=x * d, y=y * d, ang=math.atan2(y, x))
GARES = {
    'chateau': _g('chateau', 1, -1, 4.35),
    'forge_e': _g('forge', -.61, -.79, 4.7), 'forge_s': _g('forge', .61, -.79, 4.7),
    'arbre_e': _g('arbre', -.93, -.37, 3.5), 'arbre_s': _g('arbre', .93, -.37, 3.5),
    'arene_e': _g('arene', -.95, -.31, 5.1), 'arene_f': _g('arene', 0, -1, 5.1), 'arene_s': _g('arene', .88, -.47, 5.1),
    'marche_e': _g('marche', -1, 0, 4.6), 'marche_s': _g('marche', 1, 0, 4.6),
}
# Certains bâtiments sont un peu plus grands que les autres.
TAILLES = {'marche': 1.25, 'arbre': 1.15}
LARG, HAUT = 2.5, 1.55                   # ouverture : largeur, hauteur du pied-droit (l'arc ajoute LARG / 2)

def repere(nom):
    """P(a, b, z) : a vers l'extérieur depuis la porte, b sur le côté."""
    g = GARES[nom]; c, s = math.cos(g['ang']), math.sin(g['ang'])
    return (lambda a, b, z: (g['x'] + a * c - b * s, g['y'] + a * s + b * c, z)), g['ang']

def arche(nom, a, ep, r, h, m, z0=.05, name=None):
    """Panneau plein en forme d'arche (rayon r, pied-droit h), d'épaisseur ep, à la distance a."""
    P, _ = repere(nom)
    prof = [(-r, z0), (r, z0)] + [(r * math.cos(t), h + r * math.sin(t)) for t in [math.pi * i / 10 for i in range(11)]]
    n = len(prof); v = [P(a, b, z) for b, z in prof] + [P(a + ep, b, z) for b, z in prof]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    me = bpy.data.meshes.new(name or nom); me.from_pydata(v, [], f); me.update()
    o = bpy.data.objects.new(name or nom, me); bpy.context.collection.objects.link(o); o.data.materials.append(lib.M[m]); return o

def entree(nom, cadre, porte, style='bois', lueur=None):
    """Cadre en pierre, fond noir et porte fermée (objet nommé porte_<nom>, masqué dans l'image « ouverte »)."""
    P, ang = repere(nom); r = LARG / 2
    lib.mat('vide_' + nom, '#0a0a10', rough=1, emit=lueur, strength=.35) if lueur else lib.mat('vide_' + nom, '#0a0a10', rough=1)
    arche(nom, -.24, .1, r, HAUT, 'vide_' + nom)            # juste devant le mur, derrière la porte
    for b in (-1, 1):                    # pieds-droits
        for k in range(3): lib.box(P(-.05, b * (r + .22), .05 + HAUT / 3 * (k + .5)), (.8 - .06 * (k % 2), .5, HAUT / 3 - .03), cadre, .05, rot=(0, 0, ang))
    for i in range(9):                   # voussoirs
        t = math.pi * (i + .5) / 9; R = r + .22
        o = lib.box(P(-.05, R * math.cos(t), HAUT + R * math.sin(t)), (.8 if i != 4 else .95, .56, .5 if i != 4 else .66), cadre, .05)
        o.rotation_mode = 'QUATERNION'
        from mathutils import Matrix
        o.rotation_quaternion = (Matrix.Rotation(ang, 3, 'Z') @ Matrix.Rotation(t - math.pi / 2, 3, 'X')).to_quaternion()
    pieces = []
    if style == 'grille':
        for i in range(7):
            b = -r + .2 + i * (2 * r - .4) / 6; h = HAUT + math.sqrt(max(0, r * r - b * b)) - .08
            pieces.append(lib.cyl(P(-.1, b, .08), .075, h, porte, 6, 0))
        for z in (.55, 1.25, 1.95):
            l = 2 * (r if z < HAUT else math.sqrt(max(.01, r * r - (z - HAUT) ** 2))) - .1
            pieces.append(lib.box(P(-.1, 0, z), (.1, l, .1), porte, 0, rot=(0, 0, ang)))
    else:
        pieces.append(arche(nom, -.2, .12, r - .02, HAUT, porte))
        for i in range(1, 5):            # rainures des planches
            b = -r + i * 2 * r / 5; h = HAUT + math.sqrt(max(0, r * r - b * b)) - .1
            pieces.append(lib.box(P(-.07, b, h / 2), (.03, .05, h), 'rainure', 0, rot=(0, 0, ang)))
        for z in (.55, 1.55): pieces.append(lib.box(P(-.05, 0, z), (.07, 2 * r - .15, .16), 'ferrure', 0, rot=(0, 0, ang)))
        pieces.append(lib.sphere(P(-.03, .3, 1.05), .1, 'poignee', 1))
    for o in pieces: o.name = 'porte_' + nom
    return P, ang

def mats_portes():
    lib.mat('rainure', '#24160d'); lib.mat('ferrure', '#4b515c', rough=.5); lib.mat('poignee', '#f5c542', rough=.4)
    lib.mat('planche', '#7a4a25', rough=.8)

def barriere(nom):
    """Barrière de passage à niveau : baissée dans l'image de base, levée dans l'image « ouverte »."""
    P, ang = repere(nom); lib.mat('b_rouge', '#d9443b'); lib.mat('b_blanc', '#f4f1e8'); lib.mat('b_feu', '#ffb347', emit='#ff8a00', strength=8)
    for b in (1.75, -1.75):
        lib.box(P(0, b, .5), (.42, .42, 1.0), 'stone2', .04, rot=(0, 0, ang)); lib.box(P(0, b, 1.08), (.5, .5, .16), 'wood', .02, rot=(0, 0, ang))
    lib.sphere(P(0, 1.75, 1.3), .15, 'b_feu', 1)
    for i in range(7):
        m = 'b_rouge' if i % 2 == 0 else 'b_blanc'
        lib.box(P(0, 1.5 - .5 * i, .95), (.14, .5, .17), m, 0, rot=(0, 0, ang)).name = 'porte_' + nom
        lib.box(P(0, 1.6, 1.25 + .5 * i), (.14, .17, .5), m, 0, rot=(0, 0, ang)).name = 'ouverte_' + nom
