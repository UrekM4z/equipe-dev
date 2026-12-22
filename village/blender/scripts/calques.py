# Suite de vallee.py (CALQUES=1), exécutée dans son contexte : les portes ouvertes, ce qui cache un wagonnet qui entre, et la silhouette des bâtiments.
# Sorties dans OUT/calques : porte_<gare>.png (morceau du décor, porte ouverte), masque_<gare>.pgm (blanc = caché), silhouette_<bâtiment>.pgm, calques.json.
CAL = os.path.join(OUT, 'calques'); os.makedirs(CAL, exist_ok=True)
portes = [o for o in bpy.data.objects if o.name.startswith('porte_')]; ouvertes = [o for o in bpy.data.objects if o.name.startswith('ouverte_')]
nom_de = lambda o: o.name.split('.')[0].split('_', 1)[1]
SEUL = tuple(os.environ.get('SEUL', '').split(','))           # ne refaire que ces bâtiments
gares_ici = sorted({nom_de(o) for o in portes if nom_de(o).startswith(SEUL)}); RY = sc.render.resolution_y; k = RES / W
def cadre_px(objs, marge):              # rectangle en pixels du rendu qui contient ces objets
    pts = [ecran(o.matrix_world @ Vector(c)) for o in objs for c in o.bound_box]
    xs = [(p[0] + DX) * k for p in pts]; ys = [p[1] * k for p in pts]
    return [math.floor(min(xs) - marge), math.floor(min(ys) - marge), math.ceil(max(xs) + marge), math.ceil(max(ys) + marge)]
def unites(x0, y0, x1, y1): return [round(x0 / k - DX, 2), round(y0 / k, 2), round((x1 - x0) / k, 2), round((y1 - y0) / k, 2)]
res = {'portes': {}, 'silhouettes': {}}
for o in portes: o.hide_render = True
for o in ouvertes: o.hide_render = False
sc.render.use_border = sc.render.use_crop_to_border = True
for g in gares_ici:
    r = cadre_px([o for o in portes + ouvertes if nom_de(o) == g], 4)
    sc.render.border_min_x = (r[0] + .01) / RES; sc.render.border_max_x = (r[2] + .01) / RES; sc.render.border_min_y = 1 - (r[3] - .01) / RY; sc.render.border_max_y = 1 - (r[1] - .01) / RY
    sc.render.filepath = os.path.join(CAL, f'porte_{g}.png'); bpy.ops.render.render(write_still=True)
    res['portes'][g] = {'boite': unites(*r), 'px': r}
if os.environ.get('MASQUES') == '1':
    for o in portes + ouvertes + list(MAINS): o.hide_viewport = True
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    droite = cam.matrix_world.to_3x3() @ Vector((1, 0, 0)); haut_ = cam.matrix_world.to_3x3() @ Vector((0, 1, 0)); par = ORTHO / W
    def rayon(x, y): return cam.location + droite * ((x + DX - W / 2) * par) + haut_ * ((H / 2 - y) * par)
    def racine(o):
        while o.parent: o = o.parent
        return o.name
    def tirer(x, y):
        ok, p, _, _, o, _ = sc.ray_cast(dg, rayon(x, y), fwd); return (racine(o), (p - cam.location).dot(fwd)) if ok else ('', 1e9)
    def image(nom, x0, y0, l, h, pas, f):
        n, m = round(l / pas), round(h / pas)
        open(os.path.join(CAL, nom + '.pgm'), 'wb').write(b'P5 %d %d 255\n' % (n, m) + bytes(255 if f(x0 + (i + .5) * pas, y0 + (j + .5) * pas) else 0 for j in range(m) for i in range(n)))
        return [x0, y0, n * pas, m * pas]
    decor_ = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE')]; caches_ = {o for o in decor_ if o.hide_viewport or o.hide_render}; de_ = {o: racine(o) for o in decor_}
    def isoler(r):                       # ne tester que ce bâtiment : des milliers de sapins en moins à chaque rayon
        global dg
        for o in decor_: o.hide_viewport = o in caches_ or de_[o] != r
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    plat = Vector((fwd.x, fwd.y, 0)).normalized()
    for g in gares_ici:
        if g.startswith('marche'): continue
        (u, v), bat = (quai(g, 0), 'bat_' + gares.GARES[g]['bat']) if g != 'grotte' else ((PORTE[0] - FACE[0] * .1, PORTE[1] - FACE[1] * .1), 'grotte')
        isoler(bat); P0 = monde(u, v, hauteur(u, v)); x, y = ecran(P0)
        def cache(px, py):
            r, d = tirer(px, py); o = rayon(px, py)
            return r == bat and d < (P0 - o).dot(plat) / fwd.dot(plat) + (o - cam.location).dot(fwd)
        res['portes'][g]['masque'] = image('masque_' + g, round(x) - 50, round(y) - 68, 100, 96, .5, cache)
    for b in BAT:
        if not b.startswith(SEUL): continue
        objs = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE') and racine(o) == 'bat_' + b and not o.hide_render]
        r = [q / k for q in cadre_px(objs, 2)]; isoler('bat_' + b)
        res['silhouettes'][b] = image('silhouette_' + b, math.floor(r[0] - DX) - 2, math.floor(r[1]) - 2, math.ceil(r[2] - r[0]) + 4, math.ceil(r[3] - r[1]) + 4, .75, lambda x, y: tirer(x, y)[0] == 'bat_' + b)
# où chaque voie franchit ses portes, en part de sa longueur à l'écran
def franchit(route, g):
    p = [Vector(ecran(monde(u, v, hauteur(u, v) + .1))) for u, v in POINTS[route]]
    q = Vector(ecran(monde(*(quai(g, 0) if g != 'grotte' else (PORTE[0] + FACE[0] * .3, PORTE[1] + FACE[1] * .3)), .05)))
    L = [0]
    for a, b in zip(p, p[1:]): L.append(L[-1] + (b - a).length)
    return round(L[min(range(len(p)), key=lambda i: (p[i] - q).length)] / L[-1], 4)
res['routes'] = {r: {'points': data['routes'][r], 'gares': [[g, franchit(r, g)] for g in gs]} for r, gs in PORTES.items()}
res['effets'] = data['effets']; res['batiments'] = data['batiments']
json.dump(res, open(os.path.join(CAL, 'calques.json'), 'w'))
