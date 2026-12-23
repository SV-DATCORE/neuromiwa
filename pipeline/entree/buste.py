"""Pose, ajuste et découpe le corps de départ : un buste calme, yeux fermés, dont le crâne suit l'ouverture du site.

Calculs purs, sans Blender. Le crâne et les épaisseurs viennent de packages/scenes/src/entree/couches.json, lu aussi par le site.
"""
import json
from pathlib import Path

import numpy as np

import corps

REGLAGES = json.loads((Path(__file__).resolve().parents[2] / "packages/scenes/src/entree/couches.json").read_text(encoding="utf-8"))
CENTRE = np.array(REGLAGES["centre_mm"], float)
PEAU = np.array(REGLAGES["demi_axes_mm"], float) + REGLAGES["os_mm"] + REGLAGES["peau_mm"]  # demi-axes de la peau du crâne
AXE = np.array(REGLAGES["axe"], float) / np.linalg.norm(REGLAGES["axe"])
OUVERTURE_DEG = 50.0  # jusque-là, la peau suit exactement l'ellipsoïde ; le site ouvre 47 degrés
RACCORD_DEG = 78.0

COU = {"neck01": 0.3, "neck02": 0.6, "neck03": 0.85}  # part de la rotation prise par chaque vertèbre
BRAS_DEG = 33.0  # les bras de la base sont écartés
PAUPIERES_DEG = {"orbicularis03": -33.0, "orbicularis04": 7.0}  # haut, bas
MACHOIRE_DEG = 1.9  # la base a la bouche entrouverte


def fondu(debut, fin, x):
    t = np.clip((x - debut) / (fin - debut), 0, 1)
    return t * t * (3 - 2 * t)


def tourner(p, centre, axe, angles):
    """Tourne chaque point autour d'un axe, de son propre angle (degrés)."""
    q, a = p - centre, np.radians(angles)[:, None]
    axe = np.asarray(axe, float) / np.linalg.norm(axe)
    return centre + q * np.cos(a) + np.cross(axe, q) * np.sin(a) + axe * (q @ axe)[:, None] * (1 - np.cos(a))


def descendants(parents, racine):
    trouves = {racine}
    while nouveaux := {os_ for os_, parent in parents.items() if parent in trouves} - trouves:
        trouves |= nouveaux
    return trouves


def lire_parents():
    with corps.ouvrir("rig.default.json") as f:
        brut = json.load(f)
    return {nom: os_["parent"] for nom, os_ in brut.get("bones", brut).items() if isinstance(os_, dict) and "parent" in os_}


def suit_la_tete(poids, parents):
    """1 sur la tête, 0 sur les épaules, progressif le long du cou."""
    part = {**{os_: 1.0 for os_ in descendants(parents, "head")}, **COU}
    total = sum(poids.values())
    return np.clip(sum(poids[os_] * v for os_, v in part.items() if os_ in poids) / np.maximum(total, 1e-6), 0, 1)


def poser(p, joints, poids, parents):
    """Baisse les bras, ferme la bouche et les yeux."""
    p = tourner(p, joints["mouth"], (1, 0, 0), MACHOIRE_DEG * poids["jaw"])
    for cote, signe in (("L", 1), ("R", -1)):
        bras = descendants(parents, f"upperarm01.{cote}")
        prise = sum(poids[os_] for os_ in bras if os_ in poids) + 0.5 * poids[f"shoulder01.{cote}"]
        p = tourner(p, joints[f"{cote.lower()}-shoulder"], (0, 0, 1), signe * BRAS_DEG * np.clip(prise, 0, 1))
        for os_, angle in PAUPIERES_DEG.items():
            p = tourner(p, joints[f"{cote.lower()}-eye"], (1, 0, 0), angle * poids[f"{os_}.{cote}"])
    return p


def ecart_au_crane(p):
    """Distance signée, approchée, à la peau de l'ellipsoïde."""
    q = p - CENTRE
    a, b = np.linalg.norm(q / PEAU, axis=1), np.linalg.norm(q / PEAU**2, axis=1)
    return a * (a - 1) / np.maximum(b, 1e-9)


def ajuster(p, tete, haut):
    """Place le corps pour que le haut du crâne tombe sur l'ellipsoïde : moindres carrés sur (taille, y, z, largeur de la tête)."""
    def placer(r, choix=slice(None)):
        q = p[choix] * r[0]
        return np.stack([q[:, 0] * (1 + r[3] * tete[choix]), q[:, 1] + r[1], q[:, 2] + r[2]], 1)
    reglage = np.array([1.05, CENTRE[1] + PEAU[1] - p[haut, 1].max() * 1.05, 40.0, 0.0])
    for _ in range(25):
        base = ecart_au_crane(placer(reglage, haut))
        pentes = np.stack([(ecart_au_crane(placer(reglage + pas, haut)) - base) / pas.max() for pas in np.diag([1e-4, 1e-2, 1e-2, 1e-4])], 1)
        reglage = reglage - np.linalg.lstsq(pentes, base, rcond=None)[0]
    return reglage, placer(reglage)


def poser_sur_le_crane(p):
    """Amène la calotte exactement sur l'ellipsoïde, avec un raccord doux vers le front et les tempes."""
    sens = p - CENTRE
    sens = sens / np.maximum(np.linalg.norm(sens, axis=1, keepdims=True), 1e-9)
    angle = np.degrees(np.arccos(np.clip(np.abs(sens[:, 0]) * AXE[0] + sens[:, 1:] @ AXE[1:], -1, 1)))  # des deux côtés : la tête reste symétrique
    part = 1 - fondu(OUVERTURE_DEG, RACCORD_DEG, angle)
    cible = CENTRE + sens / np.linalg.norm(sens / PEAU, axis=1, keepdims=True)
    return p + (cible - p) * part[:, None], part


def construire():
    """Tout le corps posé et ajusté, avant découpe : points, groupes, part de tête, repères du visage."""
    p, groupes, joints = corps.composer()
    poids, parents = corps.lire_poids(len(p)), lire_parents()
    tete = suit_la_tete(poids, parents)
    p = poser(p, joints, poids, parents)
    peau = np.zeros(len(p), bool)
    peau[sorted({i for f in groupes["body"] for i in f})] = True
    haut = peau & (tete > 0.99) & (p[:, 1] > joints["l-eye"][1] + 45)
    reglage, p = ajuster(p, tete, haut)
    reperes = {nom: j * reglage[0] + np.array([0, reglage[1], reglage[2]]) for nom, j in joints.items()}
    return {"points": p, "groupes": groupes, "tete": tete, "reperes": reperes, "reglage": reglage, "ecart": ecart_au_crane(p[haut])}
