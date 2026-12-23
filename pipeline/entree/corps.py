"""Le corps de départ : la base humaine MakeHuman (CC0, dossier makehuman/), posée dans le repère de la scène web.

Six visages types sont mélangés à parts réglées : le résultat n'est le portrait de personne.
Repère : millimètres, x vers la droite de la personne, y vers le haut, z vers l'arrière.
"""
import gzip
import json
from pathlib import Path

import numpy as np

SOURCES = Path(__file__).resolve().parent / "makehuman"
VERS_SCENE = np.array([-100.0, 100.0, -100.0])  # décimètres, regard vers +z, vers le repère de la scène
ORIGINES = {"african": 0.5, "asian": 0.25, "caucasian": 0.25}
GENRES = {"female": 0.5, "male": 0.5}
REGULARITE = 0.6  # part des proportions dites idéales


def ouvrir(nom):
    return gzip.open(SOURCES / f"{nom}.gz", "rt", encoding="utf-8")


def lire_base():
    """Sommets et faces par groupe, tels que dans le fichier."""
    points, groupes, faces = [], {}, None
    with ouvrir("base.obj") as f:
        for mots in filter(None, (ligne.split() for ligne in f)):
            if mots[0] == "v":
                points.append([float(c) for c in mots[1:4]])
            elif mots[0] == "g":
                faces = groupes.setdefault(mots[1], [])
            elif mots[0] == "f":
                faces.append([int(c.split("/")[0]) - 1 for c in mots[1:]])
    return np.array(points), groupes


def lire_cible(nom, n):
    """Une morphologie : le déplacement de chaque sommet."""
    d = np.zeros((n, 3))
    with ouvrir(f"{nom}.target") as f:
        for ligne in f:
            if ligne.strip() and not ligne.startswith("#"):
                i, *ecart = ligne.split()[:4]
                d[int(i)] += [float(c) for c in ecart]
    return d


def lire_poids(n):
    """Pour chaque os du squelette, sa prise sur chaque sommet, de 0 à 1."""
    with ouvrir("weights.default.json") as f:
        brut = json.load(f)["weights"]
    poids = {}
    for os_, liste in brut.items():
        w = np.zeros(n)
        for i, valeur in liste:
            w[i] = valeur
        poids[os_] = w
    return poids


def composer():
    """Sommets en millimètres, groupes de faces, centres des articulations."""
    points, groupes = lire_base()
    n = len(points)
    melange = sum(part * moitie * lire_cible(f"{origine}-{genre}-young", n) for origine, part in ORIGINES.items() for genre, moitie in GENRES.items())
    regulier = sum(moitie * REGULARITE * lire_cible(f"{genre}-young-averagemuscle-averageweight-idealproportions", n) for genre, moitie in GENRES.items())
    p = (points + melange + regulier) * VERS_SCENE
    joints = {g.removeprefix("joint-"): p[sorted({i for f in faces for i in f})].mean(0) for g, faces in groupes.items() if g.startswith("joint-")}
    return p, groupes, joints
