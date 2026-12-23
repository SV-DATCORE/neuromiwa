"""La tête de l'entrée, décrite par calcul : aucune personne réelle, aucun modèle copié. Étiquette « Schématique ».

Repère de la scène web, en millimètres : x vers la droite de la personne, y vers le haut, z vers l'arrière.
La boîte du crâne est un ellipsoïde ajusté autour de notre cerveau (voir README). Os et peau suivent à épaisseur publiée.
"""
import json
from pathlib import Path

import numpy as np

# Les mêmes nombres servent à la scène : une seule source.
REGLAGES = json.loads((Path(__file__).resolve().parents[2] / "packages/scenes/src/entree/couches.json").read_text(encoding="utf-8"))
CENTRE = np.array(REGLAGES["centre_mm"], float)
DEMI_AXES = np.array(REGLAGES["demi_axes_mm"], float)
OS, PEAU = REGLAGES["os_mm"], REGLAGES["peau_mm"]
BAS = -205.0  # la tête se perd dans l'ombre avant cette hauteur


def longueur(p):
    return np.sqrt((p * p).sum(-1))


def union(a, b, k):
    """Réunit deux formes avec un raccord doux de largeur k."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def creuser(a, b, k):
    return -union(-a, b, k)


def ellipsoide(p, centre, axes):
    q = p - np.asarray(centre, float)
    axes = np.asarray(axes, float)
    a, b = longueur(q / axes), longueur(q / axes**2)
    return a * (a - 1) / np.maximum(b, 1e-9)


def capsule(p, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float)
    h = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return longueur(p - a - h[..., None] * (b - a)) - (ra + (rb - ra) * h)


def tourner(p, centre, angles):
    """Amène le point dans le repère d'une pièce inclinée (degrés, autour de x puis y puis z)."""
    q = p - np.asarray(centre, float)
    for axe, angle in enumerate(np.radians(angles)):
        i, j = [k for k in range(3) if k != axe]
        c, s = np.cos(angle), np.sin(angle)
        q = np.stack([c * q[..., i] + s * q[..., j] if k == i else c * q[..., j] - s * q[..., i] if k == j else q[..., k] for k in range(3)], -1)
    return q


def boite_du_crane(p, epaisseur=0.0):
    """Surface à cette épaisseur au-dessus de la face interne de l'os."""
    return ellipsoide(p, CENTRE, DEMI_AXES + epaisseur)


def visage(p, d):
    m = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)  # le visage est symétrique
    d = union(d, ellipsoide(p, (0, -40, -36), (68, 70, 62)), 34)       # masse du visage, front compris
    d = union(d, ellipsoide(p, (0, -88, -46), (48, 52, 46)), 30)       # bas du visage
    d = union(d, ellipsoide(m, (40, -92, -22), (20, 26, 30)), 30)      # angle de la mâchoire
    d = union(d, ellipsoide(p, (0, -131, -80), (19, 13, 14)), 20)      # menton
    d = union(d, ellipsoide(m, (27, -98, -66), (19, 24, 20)), 24)      # joue
    d = union(d, ellipsoide(m, (43, -64, -72), (15, 11, 13)), 26)      # pommette
    d = union(d, capsule(m, (8, -24, -97), (38, -22, -84), 4, 3), 16)  # arcade
    d = creuser(d, ellipsoide(m, (31, -41, -106), (17, 10, 13)), 14)   # orbite
    d = union(d, ellipsoide(m, (31, -42, -84), (14, 12, 11.5)), 5)     # paupière fermée
    d = creuser(d, capsule(m, (20, -47.5, -98), (42, -46.5, -91), 0.7, 0.5), 1.6)  # fente des cils
    d = union(d, capsule(p, (0, -36, -95), (0, -76, -113), 4.5, 7), 10)  # arête du nez
    d = union(d, ellipsoide(p, (0, -80, -113), (7.5, 6.5, 7.5)), 7)    # pointe
    d = union(d, ellipsoide(m, (11, -83, -102), (6, 6, 8)), 7)         # aile du nez
    d = creuser(d, ellipsoide(m, (5.5, -88, -105), (2.6, 2.6, 4)), 2.5)  # narine
    d = union(d, ellipsoide(p, (0, -106, -88), (27, 15, 13)), 14)      # avancée des lèvres
    d = union(d, capsule(m, (0, -103.5, -99.5), (19, -107.5, -91), 3.4, 1.4), 4)   # lèvre du haut
    d = union(d, capsule(m, (0, -112, -98), (17, -109, -91), 4.2, 1.4), 4)  # lèvre du bas
    return creuser(d, capsule(m, (0, -107.6, -103), (22, -108.6, -92), 0.6, 0.5), 1.6)  # bouche fermée


def oreille(p, d):
    m = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
    q = tourner(m, (74, -55, 6), (-10, 22, 6))
    pavillon = ellipsoide(q, (0, 0, 0), (5.5, 31, 17))
    pavillon = creuser(pavillon, ellipsoide(q, (6, 5, -1), (5.2, 21, 10.5)), 3)
    pavillon = union(pavillon, capsule(q, (1.5, 14, 2), (2, -8, 7), 2.2, 2.0), 3)   # anthélix
    pavillon = creuser(pavillon, ellipsoide(q, (4, -7, -4), (6, 8, 6.5)), 3)        # conque
    pavillon = union(pavillon, ellipsoide(q, (1.5, -7, -14), (3.5, 5, 3.5)), 3)     # tragus
    return union(d, pavillon, 6)


def tete(p):
    """Distance signée à la peau, négative dans la tête."""
    p = np.asarray(p, float)
    d = boite_du_crane(p, OS + PEAU)
    d = visage(p, d)
    d = union(d, ellipsoide(p, (0, -40, 26), (66, 52, 62)), 30)                    # nuque et os derrière l'oreille
    d = union(d, capsule(p, (0, -95, 20), (0, -260, 46), 52, 60), 34)              # cou
    m = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
    d = union(d, capsule(m, (20, -196, 48), (165, -238, 48), 44, 56), 60)          # épaules
    return oreille(p, d)


def pente(p, pas=0.4):
    """Direction de la surface en chaque point, par différences."""
    axes = np.eye(3) * pas
    g = np.stack([tete(p + a) - tete(p - a) for a in axes], -1)
    return g / np.maximum(longueur(g)[..., None], 1e-9)


def clarte(p, n):
    """Ombre douce des creux : 1 à découvert, plus sombre dans les replis."""
    manque = sum((h - np.clip(tete(p + n * h), 0, h)) / h * poids for h, poids in ((3, 0.35), (9, 0.4), (24, 0.25)))
    return np.clip(1 - 0.95 * manque, 0.12, 1)
