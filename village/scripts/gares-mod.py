"""Range les rendus de la vallée puis écrit les portes du mod.

python gares-mod.py ranger <dossier>   : <dossier>/<saison>/rails.png et _rails/calques (vallee.py avec CALQUES=1) -> blender/rendus
python gares-mod.py mod <dossier mod>  : blender/rendus/calques -> hooks/gares.ts et assets/portes[_saison].webp
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageFilter

RENDUS = Path(__file__).resolve().parent.parent / "blender" / "rendus"
CALQUES = RENDUS / "calques"
SAISONS = ("ete", "printemps", "automne", "hiver")
ROLES = {"chateau": "lead", "forge": "frontend", "arbre": "backend", "arene": "testeur", "marche": "reviewer"}
NET = 2400 / 1386  # pixels par unité du décor, comme les tranches du plein écran


def suffixe(saison, signe):
    return "" if saison == "ete" else signe + saison


def ranger(dossier):
    CALQUES.mkdir(parents=True, exist_ok=True)
    for saison in SAISONS:
        source = dossier / saison
        Image.open(source / "rails.png").convert("RGB").save(RENDUS / f"vallee-large{suffixe(saison, '-')}.jpg", quality=93)
        for porte in (source / "_rails" / "calques").glob("porte_*.png"):
            Image.open(porte).convert("RGB").save(CALQUES / f"{porte.stem}{suffixe(saison, '-')}.webp", quality=95)
    ete = dossier / "ete" / "_rails" / "calques"
    for masque in ete.glob("*.pgm"):
        Image.open(masque).save(CALQUES / f"{masque.stem}.png")
    (CALQUES / "calques.json").write_text((ete / "calques.json").read_text(encoding="utf-8"), encoding="utf-8")


def contours(image):
    """Les bords d'une image noire et blanche, en boucles de points (coins de pixels)."""
    l, h = image.size
    px = image.load()
    plein = lambda x, y: 0 <= x < l and 0 <= y < h and px[x, y] > 127
    suite = {}
    for y in range(h):
        for x in range(l):
            if not plein(x, y):
                continue
            for a, b, libre in (((x, y), (x + 1, y), (x, y - 1)), ((x + 1, y), (x + 1, y + 1), (x + 1, y)), ((x + 1, y + 1), (x, y + 1), (x, y + 1)), ((x, y + 1), (x, y), (x - 1, y))):
                if not plein(*libre):
                    suite.setdefault(a, []).append(b)
    while suite:
        depart = next(iter(suite))
        boucle, p = [depart], depart
        while True:
            suivants = suite[p]
            q = suivants.pop()
            if not suivants:
                del suite[p]
            if q == depart:
                break
            boucle.append(q)
            p = q
        yield boucle


def simplifier(points, ecart):
    """Douglas-Peucker."""
    garde = {0, len(points) - 1}
    pile = [(0, len(points) - 1)]
    while pile:
        i, j = pile.pop()
        (ax, ay), (bx, by) = points[i], points[j]
        n = ((bx - ax) ** 2 + (by - ay) ** 2) ** .5 or 1
        loin, k = max(((abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / n if n > 1 else ((x - ax) ** 2 + (y - ay) ** 2) ** .5, m) for m, (x, y) in enumerate(points[i + 1:j], i + 1)), default=(0, 0))
        if loin > ecart:
            garde.add(k)
            pile += [(i, k), (k, j)]
    return [points[i] for i in sorted(garde)]


def trace(nom, boite, ecart, mini):
    """Le contour d'un masque, en chemin SVG dans le repère du décor. Les miettes sont laissées de côté."""
    image = Image.open(CALQUES / f"{nom}.png").convert("L").filter(ImageFilter.GaussianBlur(1)).point(lambda v: 255 if v > 127 else 0)
    k = boite[2] / image.width
    chemin = ""
    for boucle in contours(image):
        aire = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(boucle, boucle[1:] + boucle[:1]))) / 2 * k * k
        if aire < mini:
            continue
        points = simplifier(boucle + boucle[:1], ecart / k)[:-1]
        if len(points) > 2:
            chemin += "M" + " ".join(f"{boite[0] + x * k:.1f},{boite[1] + y * k:.1f}" for x, y in points) + "Z"
    return chemin


def mod(dossier):
    c = json.loads((CALQUES / "calques.json").read_text(encoding="utf-8"))
    portes, x = {}, 0
    for nom, p in sorted(c["portes"].items()):
        bx, by, bl, bh = p["boite"]
        portes[nom] = {"boite": p["boite"], "x": x, "devant": trace(f"masque_{nom}", p["masque"], .5, 3) if "masque" in p else ""}
        x = round(x + bl + 2, 2)
    haut = max(p["boite"][3] for p in portes.values())
    for saison in SAISONS:
        planche = Image.new("RGB", (round(x * NET), round(haut * NET)))
        for nom, p in portes.items():
            _, _, bl, bh = p["boite"]
            image = Image.open(CALQUES / f"porte_{nom}{suffixe(saison, '-')}.webp").convert("RGB")
            planche.paste(image.resize((round(bl * NET), round(bh * NET)), Image.LANCZOS), (round(p["x"] * NET), 0))
        planche.save(dossier / "assets" / f"portes{suffixe(saison, '_')}.webp", quality=80, method=6)
    ecrire = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    silhouettes = {ROLES[b]: trace(f"silhouette_{b}", boite, .5, 12) for b, boite in c["silhouettes"].items()}
    lignes = [
        "// Écrit par village/scripts/gares-mod.py d'après Blender : ne pas modifier à la main. Tout est en unités du décor, 1080 × 780.",
        "import type { Role, Route } from '../types'",
        "",
        "type Point = readonly [number, number]",
        "/** Le tracé de chaque voie, puis ses deux portes et la part du tracé où elle les franchit. */",
        "export const VOIES: Record<Route, { points: readonly Point[]; gares: readonly [readonly [string, number], readonly [string, number]] }> = {",
        *[f"  '{r}': {{ points: {ecrire(v['points'])}, gares: {ecrire(v['gares'])} }}," for r, v in c["routes"].items()],
        "}",
        "/** Les portes : leur place sur la carte, leur place sur la planche des portes ouvertes, et ce qui passe devant un wagonnet qui entre. */",
        "export const PORTES: Record<string, { boite: readonly [number, number, number, number]; x: number; devant: string }> = {",
        *[f"  {nom}: {ecrire(p)}," for nom, p in portes.items()],
        "}",
        f"export const PLANCHE = {{ l: {x}, h: {haut} }}",
        "/** Le contour de chaque bâtiment. */",
        "export const SILHOUETTES: Record<Role, string> = {",
        *[f"  {r}: '{s}'," for r, s in silhouettes.items()],
        "}",
        "/** Ce qui bouge dans le décor. Un feu : sa place et sa taille. */",
        "export const EFFETS: { bassin: readonly Point[]; coulee: readonly Point[]; four: readonly Point[]; cheminee: Point; feux: readonly (readonly [number, number, number])[]; lanternes: readonly Point[]; couronne: Point } =",
        f"  {ecrire(c['effets'])}",
        "",
    ]
    (dossier / "hooks" / "gares.ts").write_text("\n".join(lignes), encoding="utf-8", newline="\n")


{"ranger": ranger, "mod": mod}[sys.argv[1]](Path(sys.argv[2]))
