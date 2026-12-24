"""Lit un neurone reconstruit (fichier SWC) et le prépare : repère du site, branches, distances, lissage, allègement.

Calculs purs, avec numpy seul : le même code tourne dans Blender et dans les tests. Longueurs en micromètres.
"""
from dataclasses import dataclass, replace

import numpy as np

SOMA, AXONE, BASALE, APICALE = 1, 2, 3, 4
VERS_LE_HAUT = np.array([[0.0, 1, 0], [-1, 0, 0], [0, 0, 1]])  # dans ce fichier, la dendrite apicale part vers -x


@dataclass(frozen=True)
class Neurone:
    """Un point par ligne du fichier ; parent = rang du point précédent, -1 pour la racine."""

    genre: np.ndarray
    points: np.ndarray
    rayons: np.ndarray
    parent: np.ndarray
    chemin: np.ndarray  # distance au centre du corps cellulaire, le long du neurone
    tige: np.ndarray  # numéro de la grande branche partie du corps cellulaire ; -1 dans le corps


def lire(texte, rotation=VERS_LE_HAUT):
    lignes = [ligne.split() for ligne in texte.splitlines() if ligne.strip() and not ligne.lstrip().startswith("#")]
    if not lignes or any(len(ligne) != 7 for ligne in lignes):
        raise ValueError("Fichier SWC illisible : 7 colonnes attendues par ligne")
    valeurs = np.array(lignes, float)
    rang = {int(identifiant): i for i, identifiant in enumerate(valeurs[:, 0])}
    parent = np.array([-1 if p < 0 else rang.get(int(p), -2) for p in valeurs[:, 6]])
    if (parent == -2).any() or (parent >= np.arange(len(parent))).any():
        raise ValueError("Fichier SWC incohérent : un point est rattaché à un point absent ou placé après lui")
    genre, points = valeurs[:, 1].astype(int), valeurs[:, 2:5] @ rotation.T
    chemin, tige, tiges = np.zeros(len(parent)), np.full(len(parent), -1), 0
    for i, p in enumerate(parent):
        if genre[i] == SOMA or p < 0:
            continue
        chemin[i] = chemin[p] + np.linalg.norm(points[i] - points[p])
        if genre[p] == SOMA:
            tige[i], tiges = tiges, tiges + 1
        else:
            tige[i] = tige[p]
    return Neurone(genre, points, valeurs[:, 5], parent, chemin, tige)


def branches(neurone):
    """Suites de rangs, d'une bifurcation à la suivante. Chacune commence par le point auquel elle se rattache."""
    enfants = np.bincount(neurone.parent[neurone.parent >= 0], minlength=len(neurone.parent))
    fins = [i for i in range(len(neurone.parent)) if neurone.genre[i] != SOMA and enfants[i] != 1]
    suites = []
    for fin in fins:
        suite = [fin]
        while True:
            avant = neurone.parent[suite[-1]]
            suite.append(avant)
            if neurone.genre[avant] == SOMA or enfants[avant] != 1:
                break
        suites.append(np.array(suite[::-1]))
    return suites


def longueur_mm(neurone, *genres):
    choisis = np.isin(neurone.genre, genres) & (neurone.parent >= 0)
    ecarts = neurone.points[choisis] - neurone.points[neurone.parent[choisis]]
    return float(np.linalg.norm(ecarts, axis=1).sum() / 1000)


def adoucir(neurone, passes=4, ecart_max=0.8):
    """Efface les marches du relevé au microscope. Les bifurcations et les bouts ne bougent pas, les autres points à peine."""
    points, rayons = neurone.points.copy(), neurone.rayons.copy()
    for suite in branches(neurone):
        if len(suite) < 3:
            continue
        p, r = points[suite], rayons[suite]
        for _ in range(passes):
            p = np.vstack([p[:1], (p[:-2] + 2 * p[1:-1] + p[2:]) / 4, p[-1:]])
            r = np.concatenate([r[:1], (r[:-2] + 2 * r[1:-1] + r[2:]) / 4, r[-1:]])
        ecart = p - points[suite]
        taille = np.linalg.norm(ecart, axis=1, keepdims=True)
        p = points[suite] + ecart * np.minimum(1, ecart_max / np.maximum(taille, 1e-9))
        points[suite[1:-1]], rayons[suite[1:-1]] = p[1:-1], r[1:-1]
    return replace(neurone, points=points, rayons=rayons)


def alleger(points, tolerance):
    """Rangs à garder pour rester à moins de « tolerance » de la ligne d'origine (Douglas et Peucker)."""
    garder, pile = {0, len(points) - 1}, [(0, len(points) - 1)]
    while pile:
        a, b = pile.pop()
        if b - a < 2:
            continue
        axe = points[b] - points[a]
        relatifs = points[a + 1:b] - points[a]
        part = np.clip(relatifs @ axe / max(axe @ axe, 1e-12), 0, 1)
        ecarts = np.linalg.norm(relatifs - part[:, None] * axe, axis=1)
        pire = int(ecarts.argmax())
        if ecarts[pire] > tolerance:
            milieu = a + 1 + pire
            garder.add(milieu)
            pile += [(a, milieu), (milieu, b)]
    return np.array(sorted(garder))


def courber(points, valeurs, pas=1.0):
    """Une courbe souple qui passe par tous les points (Catmull-Rom centripète). Les valeurs suivent le trajet."""
    if len(points) < 3:
        return points, valeurs
    avant, apres = 2 * points[0] - points[1], 2 * points[-1] - points[-2]
    p = np.vstack([avant, points, apres])
    noeuds = np.concatenate([[0], np.cumsum(np.maximum(np.linalg.norm(np.diff(p, axis=0), axis=1), 1e-6) ** 0.5)])
    morceaux, suivies = [points[:1]], [valeurs[:1]]
    for i in range(1, len(p) - 2):
        nombre = max(1, int(np.ceil(np.linalg.norm(p[i + 1] - p[i]) / pas)))
        part = (np.arange(1, nombre + 1) / nombre)[:, None]
        t = noeuds[i] + part * (noeuds[i + 1] - noeuds[i])
        entre = lambda a, b, ta, tb, t=t: (tb - t) / (tb - ta) * a + (t - ta) / (tb - ta) * b  # noqa: E731
        a1, a2, a3 = (entre(p[k], p[k + 1], noeuds[k], noeuds[k + 1]) for k in (i - 1, i, i + 1))
        b1, b2 = entre(a1, a2, noeuds[i - 1], noeuds[i + 1]), entre(a2, a3, noeuds[i], noeuds[i + 2])
        morceaux.append(entre(b1, b2, noeuds[i], noeuds[i + 1]))
        suivies.append(valeurs[i - 1] + part * (valeurs[i] - valeurs[i - 1]))
    return np.vstack(morceaux), np.vstack(suivies)


def tronc(neurone, genre=AXONE):
    """Le chemin principal d'un prolongement : à chaque bifurcation, on suit la partie la plus longue."""
    total = np.zeros(len(neurone.parent))
    for i in range(len(neurone.parent) - 1, -1, -1):
        p = neurone.parent[i]
        if p >= 0:
            total[p] += total[i] + np.linalg.norm(neurone.points[i] - neurone.points[p])
    suivants = {}
    for i, p in enumerate(neurone.parent):
        if neurone.genre[i] == genre:
            suivants.setdefault(p, []).append(i)
    actuel = next(i for i in range(len(neurone.parent)) if neurone.genre[i] == genre and neurone.genre[neurone.parent[i]] == SOMA)
    suite = [actuel]
    while actuel in suivants:
        actuel = max(suivants[actuel], key=lambda i: total[i] + np.linalg.norm(neurone.points[i] - neurone.points[neurone.parent[i]]))
        suite.append(actuel)
    return np.array(suite)
