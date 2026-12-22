"""Prépare les images du mod à partir de la maquette : python images-mod.py <dossier assets du mod>

Le panneau de Claude Code limite chaque dessin SVG à 131 072 caractères, images comprises (en base64).
Le décor et les personnages sont donc réduits en WebP, dans deux dessins superposés.
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

MAQUETTE = Path(__file__).resolve().parent.parent / "maquette"
CASE = 84  # taille d'un personnage, 8 cases par animation

sortie = Path(sys.argv[1])
sortie.mkdir(parents=True, exist_ok=True)


def preparer(source, cible, mode, taille, qualite):
    image = Image.open(MAQUETTE / source).convert(mode)
    if taille:
        image = image.resize(taille, Image.LANCZOS)
    image.save(sortie / cible, quality=qualite, method=6)


travaux = [("vallee.jpg", "vallee.webp", "RGB", None, 55)]
for nom in ("chef", "forgeron", "sorcier", "aventurier", "marchand"):
    travaux.append((f"images/{nom}.png", f"{nom}.webp", "RGBA", (CASE, CASE), 75))
    travaux.append((f"images/{nom}_anim.png", f"{nom}_anim.webp", "RGBA", (CASE * 8, CASE), 60))
with ThreadPoolExecutor(4) as equipe:
    list(equipe.map(lambda t: preparer(*t), travaux))
