"""Prépare les images du mod à partir de la maquette : python images-mod.py <dossier assets du mod>

Le panneau de Claude Code limite chaque dessin SVG à 131 072 caractères, images comprises (en base64).
Le décor et les personnages sont donc réduits en WebP, dans deux dessins superposés.
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

MAQUETTE = Path(__file__).resolve().parent.parent / "maquette"
CASE = 84  # taille d'un personnage, 8 cases par animation

sortie = Path(sys.argv[1])
sortie.mkdir(parents=True, exist_ok=True)


def preparer(source, cible, mode, taille, qualite):
    image = Image.open(MAQUETTE / source).convert(mode)
    if taille:
        image = image.resize(taille, Image.LANCZOS)
    image.save(sortie / cible, quality=qualite, method=6)


def flouter():
    """Ce qu'on voit à travers une fenêtre en verre : le coin droit de la vallée, flouté. L'app ne sait pas flouter le fond."""
    image = Image.open(MAQUETTE / "vallee.jpg").convert("RGB").resize((1080, 780), Image.LANCZOS)
    image = ImageEnhance.Color(image.filter(ImageFilter.GaussianBlur(20))).enhance(1.7)
    image.crop((684, 8, 1072, 780)).resize((97, 193), Image.LANCZOS).save(sortie / "flou.webp", quality=70, method=6)


flouter()
travaux = [("vallee.jpg", "vallee.webp", "RGB", None, 55)]
for nom in ("chef", "forgeron", "sorcier", "aventurier", "marchand"):
    travaux.append((f"images/{nom}.png", f"{nom}.webp", "RGBA", (CASE, CASE), 75))
    travaux.append((f"images/{nom}_anim.png", f"{nom}_anim.webp", "RGBA", (CASE * 8, CASE), 60))
for nom in ("parchemins", "potions", "armes", "potions_retour", "armes_retour"):
    travaux.append((f"images/wagon_{nom}.png", f"wagon_{nom}.webp", "RGBA", (CASE * 16, CASE), 60))
with ThreadPoolExecutor(4) as equipe:
    list(equipe.map(lambda t: preparer(*t), travaux))
