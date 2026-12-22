# Persos v2 : plus grands, plus détaillés, plus « badass » (armures, capes, armes, yeux lumineux), même style low-poly.
# Usage : python persos2.py <dossier_sortie> [nom|tous]   -> <nom>.png (600 x 600, fond transparent)
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import bpy
from mathutils import Vector, Matrix

OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].endswith('.py') else '/tmp/persos2'
QUI = sys.argv[2] if len(sys.argv) > 2 else 'tous'

# ---------- briques ----------
def mats():
    base_mats()
    mat('skin2', '#d9967a'); mat('acier', '#9aa3b0', rough=.35, metal=.85); mat('acier2', '#3a404b', rough=.4, metal=.8)
    mat('or', '#e8b53a', rough=.3, metal=.9); mat('cuir', '#6e4526', rough=.7); mat('cuir2', '#3f2a1a', rough=.8)
    mat('bleu', '#1f3f9e'); mat('cramoisi', '#8e1b2c'); mat('cramoisi2', '#5e0f1c'); mat('rouge', '#b5301f')
    mat('violet', '#3a1f6e'); mat('violet2', '#241245'); mat('vert', '#2c5e3b'); mat('vert2', '#1b3b26')
    mat('orange', '#c9761f'); mat('noir', '#15161c', rough=.9); mat('barbe', '#4a2a17'); mat('barbe2', '#8c8f96')
    mat('os', '#e6dcc4'); mat('bois', '#5a3a1e')
    for n, c, e in [('oeil_bleu', '#bfe8ff', '#3fb4ff'), ('oeil_cyan', '#c8fbff', '#22e6ff'), ('oeil_vert', '#d4ffd9', '#36ff7a'),
                    ('oeil_braise', '#ffd59a', '#ff7a18'), ('oeil_or', '#fff2c0', '#ffc23a'), ('orbe', '#a5f3ff', '#29d4ff')]:
        mat(n, c, emit=e, strength=12)

def seg(a, b, r1, r2, m, v=7):
    """Membre conique de a à b (facettes low-poly)."""
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
    return obj(o, m, 0)
def boule(p, r, m, sub=1, sc=(1, 1, 1)):
    return sphere(p, r, m, sub, scale=sc)
def bloc(p, s, m, rot=(0, 0, 0), bev=.02):
    return box(p, s, m, bev, rot)

def cape(z_haut, z_bas, l_haut, l_bas, y, m, dechiree=False, ondule=.12, nx=7, nz=7):
    """Cape en grille pliée vers l'arrière (+y), avec bas dentelé si dechiree."""
    verts, faces = [], []
    for j in range(nz + 1):
        t = j / nz; z = z_haut + (z_bas - z_haut) * t; w = l_haut + (l_bas - l_haut) * t
        for i in range(nx + 1):
            s = i / nx * 2 - 1; x = s * w / 2
            yy = y + .18 * t + ondule * math.sin(s * 3.1 + t * 2) * t + .08 * (1 - s * s)
            if dechiree and j == nz: z += random.uniform(0, .22)
            verts.append((x, yy, z))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i; faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new('cape'); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new('cape', me); bpy.context.collection.objects.link(o)
    sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = .035
    o.data.materials.append(M[m]); return o

def jambes(cuisse, tibia, botte, ecart=.15, pas=0.0):
    for s in (-1, 1):
        h = Vector((s * ecart, 0, 1.08)); g = Vector((s * (ecart + .02), -.04 + s * pas, .6)); c = Vector((s * (ecart + .03), s * pas * 1.5, .16))
        seg(h, g, .11, .09, cuisse); boule(g, .09, tibia); seg(g, c, .09, .07, tibia)
        bloc(c + Vector((0, -.06, -.06)), (.17, .3, .2), botte)
def bras(s, epaule, coude, poignet, manche, gant, r=.085):
    seg(epaule, coude, r, r * .85, manche); boule(coude, r * .9, manche); seg(coude, poignet, r * .85, r * .7, gant)
    boule(Vector(poignet), r * .9, gant)
def tronc(m, m2, larg=.34, z0=1.02, z1=1.74, prof=.72):
    t = seg((0, 0, z0), (0, 0, z1), larg * .72, larg, m, 6); t.scale.y = prof
    bloc((0, 0, z0 + .03), (larg * 1.55, larg * 1.1, .1), m2)            # ceinture
    return t
def epaulieres(m, z=1.72, x=.36, r=.17):
    for s in (-1, 1):
        boule((s * x, 0, z), r, m, 1, (1.1, 1, .75))
def tete(z=2.0, r=.19, m='skin'):
    return boule((0, 0, z), r, m, 2, (1, 1, 1.12))
def yeux(z, m, y=-.17, ecart=.075, w=.05, incl=.35):
    for s in (-1, 1):
        o = bloc((s * ecart, y, z), (w, .02, .018), m, rot=(0, s * incl, 0), bev=0)

def go(nom):
    R = Matrix.Rotation(math.radians(45), 3, 'Z')
    for o in bpy.data.objects:
        if o.parent is None and o.type in ('MESH', 'LIGHT') and not o.is_shadow_catcher:
            o.location = R @ o.location; o.rotation_mode = 'XYZ' if o.rotation_mode != 'QUATERNION' else 'QUATERNION'
            if o.rotation_mode == 'QUATERNION': o.rotation_quaternion = (Matrix.Rotation(math.radians(45), 4, 'Z').to_quaternion() @ o.rotation_quaternion)
            else: o.rotation_euler.z += math.radians(45)
    render(OUT, nom, ortho=3.5, target_z=1.25, res=600, samples=48, glb=False)

def nouveau(seed):
    reset(seed); mats()
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0)); bpy.context.object.is_shadow_catcher = True

# ---------- Chef : seigneur de guerre en armure, cape cramoisie, épée à deux mains plantée devant lui ----------
def chef():
    nouveau(1)
    jambes('acier2', 'acier', 'acier2')
    tronc('acier', 'or'); bloc((0, -.2, 1.42), (.34, .06, .38), 'bleu', bev=.01)             # tabard bleu
    bloc((0, -.235, 1.5), (.09, .02, .2), 'or', bev=0); bloc((0, -.235, 1.53), (.2, .02, .06), 'or', bev=0)   # blason
    for s in (-1, 1): seg((s * .2, -.05, 1.05), (s * .25, -.12, .72), .13, .1, 'acier2', 6)       # tassettes
    epaulieres('acier', r=.2); [cone((s * .43, 0, 1.78), .06, .2, 'or', 5) for s in (-1, 1)]
    cape(1.8, .18, .7, 1.05, .2, 'cramoisi', dechiree=True)
    # mains jointes sur le pommeau de l'épée plantée devant
    for s in (-1, 1): bras(s, (s * .38, 0, 1.68), (s * .3, -.2, 1.3), (s * .06, -.34, 1.18), 'acier', 'acier2', .09)
    seg((0, -.36, .05), (0, -.36, 1.05), .045, .01, 'acier', 4).scale.x = 2.2                  # lame
    bloc((0, -.36, 1.08), (.36, .06, .05), 'or'); seg((0, -.36, 1.1), (0, -.36, 1.3), .03, .03, 'cuir2', 6); boule((0, -.36, 1.33), .05, 'or')
    # tête : heaume fermé à couronne, visière en fente, yeux bleus
    boule((0, 0, 1.98), .21, 'acier', 2, (1, 1.05, 1.15)); bloc((0, -.19, 1.98), (.3, .06, .05), 'noir', bev=0)
    yeux(1.985, 'oeil_bleu', y=-.225, ecart=.07, w=.07, incl=.25)
    cyl((0, 0, 2.12), .2, .07, 'or', 8, 0)
    for i in range(8): a = 2 * math.pi * i / 8; cone((.19 * math.cos(a), .19 * math.sin(a), 2.18), .04, .14 + .06 * (i % 2 == 0), 'or', 4)
    go('chef')

# ---------- Forgeron : colosse au tablier de cuir, gros marteau de guerre sur l'épaule, lunettes de forge rougeoyantes ----------
def forgeron():
    nouveau(2)
    jambes('cuir2', 'cuir2', 'noir', ecart=.17)
    tronc('skin', 'cuir', larg=.42, prof=.8); bloc((0, -.27, 1.2), (.5, .05, .6), 'cuir', bev=.01)         # tablier
    for s in (-1, 1): seg((s * .2, -.3, 1.5), (s * .32, -.05, 1.74), .02, .02, 'cuir2', 4)                 # bretelles
    boule((-.44, 0, 1.72), .2, 'acier2', 1, (1.15, 1, .8)); cone((-.5, 0, 1.82), .07, .2, 'acier', 4)     # une épaulière cloutée
    # bras droit lève le marteau sur l'épaule, bras gauche le poing serré
    bras(1, (.44, 0, 1.68), (.58, -.1, 1.35), (.42, -.22, 1.65), 'skin', 'cuir2', .11)
    bras(-1, (-.44, 0, 1.68), (-.55, -.05, 1.3), (-.5, -.12, .98), 'skin', 'cuir2', .11)
    seg((.42, -.22, 1.65), (.16, .35, 1.98), .035, .035, 'bois', 6)                                         # manche
    h = bloc((.16, .37, 2.0), (.44, .26, .26), 'acier2', rot=(0.5, 0, 0.3)); bloc((.38, .4, 2.08), (.06, .28, .28), 'acier', rot=(0.5, 0, .3))
    # tête : crâne rasé, grosse barbe tressée, lunettes rougeoyantes
    tete(2.0, .2); boule((0, -.06, 1.82), .2, 'barbe', 1, (1.1, .9, 1.1)); seg((0, -.14, 1.7), (0, -.2, 1.45), .07, .03, 'barbe', 5)
    bloc((0, -.03, 2.07), (.42, .4, .04), 'cuir2', bev=0)
    for s in (-1, 1): cyl((s * .075, -.16, 2.0), .06, .08, 'oeil_braise', 8, 0, rot=(math.pi / 2, 0, 0))
    bpy.ops.object.light_add(type='POINT', location=(0, -.5, 1.9)); L = bpy.context.object; L.data.energy = 6; L.data.color = (1, .5, .15)
    go('forgeron')

# ---------- Sorcier : capuche profonde, visage dans l'ombre, yeux cyan, mantelet à pointes, bâton à orbe flottant ----------
def sorcier():
    nouveau(3)
    seg((0, 0, 0), (0, 0, 1.2), .48, .28, 'violet2', 8)                                               # robe longue
    for i in range(6):                                                                                   # pans de robe
        a = math.pi * (.15 + i / 6 * .7) + math.pi; seg((.36 * math.cos(a), .36 * math.sin(a) * .6, 0.02), (.22 * math.cos(a), .2 * math.sin(a), .9), .1, .04, 'violet', 3)
    tronc('violet', 'or', larg=.3)
    for s in (-1, 1):
        for k in range(3): cone((s * (.22 + k * .1), .02, 1.64 + .03 * k), .09, .22 - .03 * k, 'violet2', 4, rot=(0, s * (.4 + .2 * k), 0))   # mantelet à pointes
    cape(1.78, .05, .6, 1.0, .18, 'violet2', dechiree=True, ondule=.16)
    bras(-1, (-.34, 0, 1.66), (-.5, -.12, 1.4), (-.52, -.2, 1.22), 'violet', 'violet2', .09)
    bras(1, (.34, 0, 1.66), (.48, -.25, 1.45), (.42, -.42, 1.5), 'violet', 'violet2', .09)
    seg((-.52, -.2, .02), (-.52, -.2, 2.25), .035, .03, 'bois', 6)                                       # bâton
    for k in range(3): cone((-.52 + .08 * math.cos(k * 2.1), -.2 + .08 * math.sin(k * 2.1), 2.18), .03, .22, 'os', 4, rot=(0, .3 * math.cos(k * 2.1), 0))
    boule((-.52, -.2, 2.42), .1, 'orbe', 2)
    boule((.42, -.5, 1.62), .06, 'orbe', 1)                                                              # étincelle dans la main
    bpy.ops.object.light_add(type='POINT', location=(-.52, -.45, 2.4)); L = bpy.context.object; L.data.energy = 25; L.data.color = (.3, .85, 1)
    # capuche profonde, visage noir, yeux cyan
    boule((0, .02, 1.98), .26, 'violet2', 2, (1, 1.1, 1.15)); cone((0, .12, 2.1), .18, .32, 'violet2', 6, rot=(-.6, 0, 0))
    boule((0, -.12, 1.94), .17, 'noir', 2, (1, .7, 1.1))
    yeux(1.96, 'oeil_cyan', y=-.235, ecart=.065, w=.06, incl=.3)
    go('sorcier')

# ---------- Aventurier : ranger-gladiateur, capuche et masque, deux lames, cape déchirée, carquois ----------
def aventurier():
    nouveau(4)
    jambes('cuir2', 'cuir', 'cuir2', pas=.08)
    tronc('cuir', 'cuir2', larg=.32); bloc((0, -.2, 1.45), (.3, .05, .45), 'vert2', bev=.01)
    for k in range(3): bloc((0, -.235, 1.28 + k * .12), (.32, .02, .03), 'cuir2', bev=0)               # sangles
    seg((-.3, .05, 1.7), (.25, -.2, 1.1), .03, .03, 'cuir2', 4)                                          # baudrier
    boule((.38, 0, 1.7), .16, 'acier', 1, (1.1, 1, .75))                                                 # une épaulière
    cape(1.8, .3, .6, .85, .2, 'vert', dechiree=True, ondule=.2)
    cyl((.18, .22, 1.2), .08, .55, 'cuir', 6, 0, rot=(.35, 0, -.2))                                      # carquois
    for k in range(3): seg((.18 + .03 * k, .3, 1.72), (.2 + .03 * k, .38, 1.9), .01, .01, 'bois', 3)
    # deux lames tenues prêtes au combat
    bras(1, (.36, 0, 1.66), (.52, -.12, 1.35), (.5, -.35, 1.25), 'cuir', 'cuir2', .085)
    bras(-1, (-.36, 0, 1.66), (-.5, -.15, 1.32), (-.42, -.38, 1.35), 'cuir', 'cuir2', .085)
    l1 = seg((.5, -.35, 1.25), (.62, -.9, 1.55), .04, .005, 'acier', 4); l1.scale.x = 1.8
    bloc((.5, -.35, 1.25), (.18, .04, .04), 'or', rot=(0, 0, .2))
    l2 = seg((-.42, -.38, 1.35), (-.75, -.55, 1.95), .035, .005, 'acier', 4); l2.scale.x = 1.8
    bloc((-.42, -.38, 1.35), (.16, .04, .04), 'or', rot=(0, .5, 0))
    # capuche + masque, yeux verts
    tete(2.0, .19); boule((0, .03, 2.02), .23, 'vert', 2, (1, 1.1, 1.15)); cone((0, .16, 2.02), .13, .3, 'vert', 5, rot=(-1.9, 0, 0))
    bloc((0, -.17, 1.93), (.3, .05, .12), 'noir', bev=.01)
    yeux(2.02, 'oeil_vert', y=-.2, ecart=.07, w=.055, incl=.3)
    go('aventurier')

# ---------- Marchand : marchand-mercenaire, long manteau brodé, chapeau large, monocle doré, grimoire enchaîné et dague ----------
def marchand():
    nouveau(5)
    jambes('cuir2', 'cuir2', 'noir')
    seg((0, 0, .35), (0, 0, 1.2), .42, .32, 'orange', 8)                                                 # manteau long
    for s in (-1, 1): bloc((s * .12, -.3, .8), (.06, .02, .8), 'or', rot=(0, 0, 0), bev=0)              # broderies
    tronc('orange', 'cuir2', larg=.36); bloc((0, -.24, 1.45), (.12, .02, .5), 'noir', bev=0)
    for k in range(4): boule((0, -.26, 1.25 + k * .1), .022, 'or')
    boule((-.38, 0, 1.72), .17, 'cuir2', 1, (1.1, 1, .7)); boule((.38, 0, 1.72), .17, 'cuir2', 1, (1.1, 1, .7))
    cyl((0, 0, 1.68), .3, .1, 'cuir2', 10, 0)                                                            # col de fourrure
    # grimoire des comptes enchaîné (main gauche), dague (main droite)
    bras(-1, (-.38, 0, 1.66), (-.52, -.15, 1.35), (-.35, -.38, 1.38), 'orange', 'cuir2', .09)
    bloc((-.3, -.45, 1.42), (.3, .1, .38), 'cramoisi2', rot=(0, .2, .3)); bloc((-.3, -.5, 1.42), (.2, .02, .2), 'or', rot=(0, .2, .3), bev=0)
    for k in range(5): boule((-.32 + .05 * k, -.4 + .03 * k, 1.2 - .08 * k), .025, 'acier2')
    bras(1, (.38, 0, 1.66), (.55, -.08, 1.32), (.55, -.25, 1.05), 'orange', 'cuir2', .09)
    l = seg((.55, -.25, 1.05), (.6, -.55, .75), .035, .005, 'acier', 4); l.scale.x = 1.8; bloc((.55, -.25, 1.05), (.14, .04, .04), 'or')
    # tête : barbe taillée, monocle doré lumineux, chapeau à large bord avec plume
    tete(2.0, .19); boule((0, -.1, 1.88), .13, 'barbe', 1, (1.1, .7, .9)); seg((0, -.16, 1.82), (0, -.2, 1.68), .05, .01, 'barbe', 4)
    yeux(2.01, 'noir', y=-.18, ecart=.07, w=.05, incl=.3)
    cyl((.075, -.19, 2.01), .045, .015, 'oeil_or', 10, 0, rot=(math.pi / 2, 0, 0)); seg((.11, -.19, 1.98), (.18, -.12, 1.78), .005, .005, 'or', 3)
    cyl((0, 0, 2.1), .4, .04, 'noir', 12, 0); cyl((0, 0, 2.12), .2, .2, 'noir', 8, 0); cyl((0, 0, 2.14), .205, .05, 'or', 8, 0)
    seg((.15, .1, 2.2), (.35, .35, 2.55), .04, .005, 'rouge', 4)
    go('marchand')

os.makedirs(OUT, exist_ok=True)
for nom, f in [('chef', chef), ('forgeron', forgeron), ('sorcier', sorcier), ('aventurier', aventurier), ('marchand', marchand)]:
    if QUI in ('tous', nom): f()
