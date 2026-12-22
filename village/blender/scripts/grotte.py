# Essai : la grotte « Livré » (entrée dans la montagne, mains de monstre, yeux rouges).
# Usage : python grotte.py <dossier_sortie>   -> grotte.png (rendu seul, même caméra que les bâtiments)
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import bpy
from mathutils import Vector

def construire(seed=11):
    """Construit la grotte autour de l'origine, entrée tournée vers -y. Renvoie la liste des objets créés."""
    random.seed(seed)
    avant = set(bpy.data.objects)
    mat('roche', '#7d7468', rough=.95); mat('roche2', '#5e574e', rough=.95); mat('mousse', '#6f9452', rough=1)
    mat('vide', '#050307', rough=1); mat('peau', '#5b3f74', rough=.7); mat('peau2', '#46305c', rough=.7)
    mat('griffe', '#efe6cf', rough=.5); mat('dent', '#e9dfc6', rough=.5)
    mat('oeil', '#ff1a0a', emit='#ff1200', strength=6); mat('parchemin', '#f1e2b5', rough=.8)
    mat('herbe', '#7fa05f', rough=1); mat('terre', '#8d7f6b', rough=1)

    def rocher(loc, sc, m='roche', sub=2):
        o = sphere(loc, 1, m, sub, scale=sc)
        o.rotation_euler = (random.uniform(-.3, .3), random.uniform(-.3, .3), random.uniform(0, 6.28))
        d = o.modifiers.new('d', 'DISPLACE'); t = bpy.data.textures.new('t', 'CLOUDS'); t.noise_scale = .6
        d.texture = t; d.strength = .35
        return o

    # sol (herbe) et chemin qui entre dans la grotte
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=7.5, depth=.2, location=(0, -1, -.1)); obj(bpy.context.object, 'herbe', 0)
    box((0, -4.2, .02), (1.9, 6.5, .06), 'terre', .02)

    # masse de la montagne autour de l'entrée (fer à cheval, ouverture devant)
    for (x, y, z, sx, sy, sz) in [(-3.6, .6, 1.6, 2.6, 2.6, 2.4), (3.6, .6, 1.6, 2.6, 2.6, 2.4), (0, 2.6, 2.6, 4.6, 2.6, 3.0),
                                  (-2.2, 2.2, 3.6, 2.4, 2.2, 2.0), (2.3, 2.0, 3.5, 2.4, 2.2, 2.0), (0, 1.2, 4.6, 3.0, 2.0, 1.4),
                                  (-5.4, 2.4, 1.0, 2.0, 2.4, 1.8), (5.4, 2.4, 1.0, 2.0, 2.4, 1.8), (0, 4.6, 3.4, 5.0, 2.4, 3.2)]:
        rocher((x, y, z), (sx, sy, sz), random.choice(['roche', 'roche2']))
    # arche de l'entrée : piliers et linteau
    for s in (-1, 1):
        rocher((s * 1.9, -.6, 1.1), (.9, .9, 1.4), 'roche2')
        rocher((s * 2.1, -.9, .35), (.8, .7, .5), 'roche')
    rocher((0, -.6, 2.85), (2.6, 1.3, 1.0), 'roche')
    # mousse sur le dessus
    for (x, y, z) in [(-2.4, .9, 4.3), (2.2, .8, 4.2), (0, 1.5, 5.6), (-4.2, 1.3, 3.2), (4.1, 1.2, 3.0)]:
        sphere((x, y, z), 1, 'mousse', 2, scale=(1.2, 1.0, .35))

    # le vide de la grotte (sombre, profond)
    sphere((0, -.2, 1.25), 1, 'vide', 3, scale=(1.65, 1.6, 1.55))
    box((0, -.15, .05), (2.6, 1.6, .1), 'vide', 0)

    # dents (stalactites) en haut de l'entrée
    for i, x in enumerate([-1.3, -.8, -.25, .3, .85, 1.35]):
        h = .55 if i % 2 else .38
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=.16, depth=h, location=(x, -1.25, 2.38 - h / 2), rotation=(math.pi, 0, 0))
        obj(bpy.context.object, 'dent', 0)
    for x in (-1.0, .9):                 # deux crocs du bas
        cone((x, -1.3, .05), .14, .4, 'dent', 6)

    # yeux rouges dans le noir (paires, tailles différentes pour la profondeur)
    for (x, z, r) in [(-.6, 1.45, .1), (.25, 1.8, .07), (.75, 1.15, .085), (-.1, .8, .06), (.95, 1.95, .05)]:
        for dx in (-r * 1.6, r * 1.6):
            sphere((x + dx, -1.86, z), 1, 'oeil', 1, scale=(r * 1.5, r * .6, r))
    bpy.ops.object.light_add(type='POINT', location=(0, -.6, 1.2)); l = bpy.context.object; l.data.energy = 60; l.data.color = (1, .15, .08)

    # mains de monstre
    def doigt(base, direction, longueur, courbe, m):
        p = Vector(base); d = Vector(direction).normalized(); seg = longueur / 3
        for k in range(3):
            fin = p + d * seg
            mid = (p + fin) / 2
            bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.055 - k * .01, depth=seg, location=mid)
            o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
            obj(o, m, 0); p = fin
            d = (d + Vector(courbe)).normalized()
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=.05, depth=.16, location=p + d * .07)
        o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d)
        obj(o, 'griffe', 0)
    def main(pos, sens, haut, m='peau', taille=1.0):
        pos = Vector(pos); sens = Vector(sens).normalized(); haut = Vector(haut).normalized()
        cote = sens.cross(haut).normalized()
        # avant-bras qui sort de l'ombre
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.11 * taille, depth=.7 * taille, location=pos - sens * .35 * taille)
        o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(sens); obj(o, m, 0)
        sphere(pos, 1, m, 2, scale=(.2 * taille, .2 * taille, .2 * taille))
        for i, a in enumerate((-.75, -.25, .25, .75)):
            base = pos + sens * .12 * taille + cote * a * .14 * taille
            doigt(base, sens + cote * a * .25, (.42 if i in (1, 2) else .34) * taille, -haut * .45, m)
        doigt(pos + cote * .17 * taille - haut * .05, cote + sens * .3, .26 * taille, -haut * .3, m)   # pouce

    # deux mains agrippées aux bords de l'entrée, une qui rampe au sol, une petite tout en haut
    main((-1.25, -1.9, 1.0), (-.6, -1, .15), (0, 0, 1), 'peau', 1.7)
    main((1.3, -1.9, 1.6), (.7, -1, .25), (0, 0, 1), 'peau2', 1.5)
    main((-.2, -2.1, .22), (.15, -1, 0), (0, 0, 1), 'peau', 1.9)
    main((.6, -1.95, 2.0), (.3, -1, -.5), (0, 0, 1), 'peau2', 1.2)

    # parchemins livrés qui partent vers la grotte
    for (x, y, a) in [(-.4, -3.2, .3), (.5, -4.4, -.5), (-.1, -5.6, 1.1)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=.13, depth=.7, location=(x, y, .16), rotation=(0, math.pi / 2, a))
        obj(bpy.context.object, 'parchemin', 0)
    # torches de chaque côté
    mat('feu', '#ffb347', emit='#ff8a2a', strength=10)
    for s in (-1, 1):
        cyl((s * 2.9, -2.0, 0), .07, 1.5, 'wood', 6, 0); sphere((s * 2.9, -2.0, 1.62), 1, 'feu', 1, scale=(.16, .16, .24))
    pine(-5.6, -2.8, 1.1); pine(5.4, -3.2, 1.0); pine(-6.2, 1.0, 1.2); pine(6.3, .4, 1.1)
    nouveaux = [o for o in set(bpy.data.objects) - avant]
    # on retire la neige des sapins (village sans neige)
    for o in list(nouveaux):
        if o.material_slots and all(sl.material and sl.material.name.startswith('snow') for sl in o.material_slots):
            nouveaux.remove(o); bpy.data.objects.remove(o)
    return nouveaux

if __name__ == '__main__':
    reset(11); base_mats()
    objs = construire()
    vide = bpy.data.objects.new('grotte', None); bpy.context.collection.objects.link(vide)
    for o in objs:
        if o.parent is None: o.parent = vide
    vide.rotation_euler[2] = math.radians(45)          # entrée face à la caméra
    render(sys.argv[-1], 'grotte', target_z=2.0, ortho=14, res=1000, samples=64, glb=False)
