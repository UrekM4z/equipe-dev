"""Prépare les images du mod à partir de la maquette : python images-mod.py <dossier assets du mod>

Le panneau de Claude Code limite chaque dessin SVG à 131 072 caractères, images comprises (en base64).
Le décor et les personnages sont donc réduits en WebP, dans plusieurs dessins superposés.
La vallée vient de blender/rendus/vallee-large.jpg (l'été) et vallee-large-<saison>.jpg, 1386 x 780 unités : resserrée sur le village pour le panneau, en trois tranches nettes pour le plein écran.
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

MAQUETTE = Path(__file__).resolve().parent.parent / "maquette"
RENDUS = Path(__file__).resolve().parent.parent / "blender" / "rendus"
MAX_OCTETS = 95000  # au-delà, l'image en base64 dépasse la limite d'un dessin
CASE = 84  # taille d'un personnage, 8 cases par animation

sortie = Path(sys.argv[1])
sortie.mkdir(parents=True, exist_ok=True)


def preparer(source, cible, mode, taille, qualite):
    image = Image.open(MAQUETTE / source).convert(mode)
    if taille:
        image = image.resize(taille, Image.LANCZOS)
    image.save(sortie / cible, quality=qualite, method=6)


def vallee(gauche, droite, largeur, saison=""):
    """Une bande verticale de la vallée, de `gauche` à `droite` en unités du décor, réduite à `largeur` pixels."""
    image = Image.open(RENDUS / f"vallee-large{saison and '-' + saison}.jpg").convert("RGB")
    k = image.width / 1386
    return image.resize((largeur, round(largeur * 780 / (droite - gauche))), Image.LANCZOS, box=(gauche * k, 0, droite * k, image.height))


def alleger(image, nom, qualite):
    """Enregistre à la meilleure qualité qui tient dans un dessin."""
    while True:
        image.save(sortie / nom, quality=qualite, method=6)
        if (sortie / nom).stat().st_size <= MAX_OCTETS or qualite < 20:
            return
        qualite -= 4


def decor(saison=""):
    flouter(saison)
    fin_nom = f"{saison and '_' + saison}.webp"
    alleger(vallee(153, 1233, 1080, saison), f"vallee{fin_nom}", 62)
    for i in range(3):
        fin = (i + 1) * 462 + (2 if i < 2 else 0)
        tranche = vallee(i * 462, fin, round((fin - i * 462) * 2400 / 1386), saison)
        alleger(tranche, f"vallee_{i + 1}{fin_nom}", 82)


def flouter(saison=""):
    """Ce qu'on voit à travers le verre : toute la vallée de la saison, floutée. L'app ne sait pas flouter le fond ; fenêtres et étiquettes montrent leur morceau, bien calé."""
    image = vallee(0, 1386, 1386, saison).filter(ImageFilter.GaussianBlur(9))
    ImageEnhance.Color(image).enhance(1.45).resize((231, 130), Image.LANCZOS).save(sortie / f"flou{saison and '_' + saison}.webp", quality=80, method=6)


with ThreadPoolExecutor(4) as equipe:
    list(equipe.map(decor, ("", "printemps", "automne", "hiver")))
travaux = []
for nom in ("chef", "forgeron", "sorcier", "aventurier", "marchand"):
    travaux.append((f"images/{nom}.png", f"{nom}.webp", "RGBA", (CASE, CASE), 75))
    travaux.append((f"images/{nom}_anim.png", f"{nom}_anim.webp", "RGBA", (CASE * 8, CASE), 60))
for nom in ("parchemins", "potions", "armes", "potions_retour", "armes_retour"):
    travaux.append((f"images/wagon_{nom}.png", f"wagon_{nom}.webp", "RGBA", (CASE * 16, CASE), 60))
with ThreadPoolExecutor(4) as equipe:
    list(equipe.map(lambda t: preparer(*t), travaux))
