"""Aperçu rapide de la tête, sans Blender : lancer de rayons sur la forme calculée.

Usage : python apercu.py <sortie.png>
"""
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image

import forme


def vue(sens, cible=(0, -55, 0), distance=560, champ=24, taille=(300, 380)):
    l, h = taille
    s = np.array(sens, float); s /= np.linalg.norm(s)
    oeil = np.array(cible, float) + s * distance
    droite = np.cross((0, 1, 0), s); droite /= np.linalg.norm(droite)
    haut = np.cross(s, droite)
    k = np.tan(np.radians(champ))
    x, y = np.meshgrid((np.arange(l) + 0.5) / h * 2 - l / h, 1 - (np.arange(h) + 0.5) / h * 2)
    rayon = -s + (x * k)[..., None] * droite + (y * k)[..., None] * haut
    rayon = (rayon / np.linalg.norm(rayon, axis=-1, keepdims=True)).reshape(-1, 3)
    t = np.full(len(rayon), distance - 260.0)
    actif = np.arange(len(rayon))
    for _ in range(110):
        d = forme.tete(oeil + rayon[actif] * t[actif, None])
        t[actif] += d * 0.75
        actif = actif[(np.abs(d) > 0.08) & (t[actif] < distance + 260)]
        if not len(actif):
            break
    p = oeil + rayon * t[:, None]
    touche = (t < distance + 250) & (p[:, 1] > forme.BAS)
    image = np.full((len(rayon), 3), 14.0)
    n = forme.pente(p[touche])
    cle, contre = s * 0.6 + haut * 0.7 - droite * 0.6, droite * 0.9 - s * 0.3 + haut * 0.2
    lum = 0.12 + 0.75 * np.clip(n @ (cle / np.linalg.norm(cle)), 0, 1) + 0.35 * np.clip(n @ (contre / np.linalg.norm(contre)), 0, 1) ** 2
    image[touche] = np.array([214, 160, 132]) * (lum * forme.clarte(p[touche], n))[:, None]
    return image.reshape(h, l, 3)


if __name__ == "__main__":
    with ProcessPoolExecutor(4) as equipe:
        vues = list(equipe.map(vue, ((0.9, 0.32, -0.6), (0.25, 0.1, -1), (1, 0.05, 0), (0.5, 1.1, -0.2))))
    Image.fromarray(np.clip(np.hstack(vues), 0, 255).astype(np.uint8)).save(sys.argv[1])
