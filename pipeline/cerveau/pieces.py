"""De la carte des structures aux pièces à mailler : fonctions pures, sans écriture de fichier.

Deux familles de pièces :
- les parties externes, taillées dans notre surface détaillée (hémisphères, cervelet, tronc) ;
- les structures internes, dessinées par la carte de probabilités de SynthSeg.
"""
from dataclasses import dataclass

import numpy as np
from scipy import ndimage as ndi

from reseau import ETIQUETTES, MULTIPLE

GAUCHES, DROITES = (2, 3, 4, 5, 10, 11, 12, 13, 17, 18, 26, 28), (41, 42, 43, 44, 49, 50, 51, 52, 53, 54, 58, 60)
EXTERNES = {
    "hemisphere-gauche": GAUCHES,
    "hemisphere-droit": DROITES,
    "cervelet-gauche": (7, 8),
    "cervelet-droit": (46, 47),
    "tronc-cerebral": (16,),
}
INTERNES = {
    "ventricule-lateral-gauche": (4, 5), "ventricule-lateral-droit": (43, 44),
    "troisieme-ventricule": (14,), "quatrieme-ventricule": (15,),
    "thalamus-gauche": (10,), "thalamus-droit": (49,),
    "noyau-caude-gauche": (11,), "noyau-caude-droit": (50,),
    "putamen-gauche": (12,), "putamen-droit": (51,),
    "pallidum-gauche": (13,), "pallidum-droit": (52,),
    "hippocampe-gauche": (17,), "hippocampe-droit": (53,),
    "amygdale-gauche": (18,), "amygdale-droite": (54,),
    "noyau-accumbens-gauche": (26,), "noyau-accumbens-droit": (58,),
}
# Tout ce qui n'est ni l'écorce ni le tronc : aucune surface à dessiner là-dedans pour les parties externes.
COEUR = (2, 4, 5, 7, 10, 11, 12, 13, 14, 17, 18, 26, 28, 41, 43, 44, 46, 49, 50, 51, 52, 53, 54, 58, 60)
SEUIL_MORCEAU = 0.25  # comme dans SynthSeg : seul le plus gros morceau au-dessus de cette probabilité est gardé
LISSAGE_CARTE = 0.5  # en points de 1 mm, comme dans SynthSeg
LISSAGE_COUPE = 1.5  # adoucit les plans de coupe entre parties externes
PORTEE_RESTES_MM = 4.0  # du « tissu » plus loin que cela du cerveau reconnu est un reste de vaisseau
MARGE = 3


@dataclass(frozen=True)
class Reduite:
    """Image à 1 mm prête pour le réseau, et de quoi revenir à l'image d'origine."""
    image: np.ndarray
    debut: tuple[int, int, int]
    forme: tuple[int, int, int]


def reduire(image: np.ndarray, facteur: int = 2) -> Reduite:
    """Moyenne par blocs, luminosité ramenée entre 0 et 1, bords complétés pour le réseau."""
    f = facteur
    n = tuple(int(np.ceil(c / f)) for c in image.shape)
    pleine = np.pad(image, [(0, k * f - c) for k, c in zip(n, image.shape)], mode="edge")
    petite = pleine.reshape(n[0], f, n[1], f, n[2], f).mean(axis=(1, 3, 5), dtype=np.float32)
    bas, haut = np.percentile(petite, [0.5, 99.5])
    if not haut > bas:
        raise ValueError("image uniforme : rien à découper")
    petite = np.clip((petite - bas) / (haut - bas), 0, 1)
    totale = tuple(int(np.ceil(c / MULTIPLE)) * MULTIPLE for c in n)
    debut = tuple((t - c) // 2 for t, c in zip(totale, n))
    return Reduite(np.pad(petite, [(d, t - c - d) for d, t, c in zip(debut, totale, n)]), debut, n)


def nettoyer(cartes: np.ndarray, reduite: Reduite) -> np.ndarray:
    """Retire les bords ajoutés, lisse un peu et ne garde qu'un morceau par structure."""
    boite = tuple(slice(d, d + c) for d, c in zip(reduite.debut, reduite.forme))
    propres = np.empty((len(cartes), *reduite.forme), np.float32)
    for i in range(len(cartes)):
        carte = ndi.gaussian_filter(cartes[i][boite].astype(np.float32), LISSAGE_CARTE)
        if i > 0:
            etiquettes, nombre = ndi.label(carte > SEUIL_MORCEAU)
            if nombre > 1 and ETIQUETTES[i] not in (5, 44):  # la corne du ventricule peut être coupée en deux
                tailles = np.bincount(etiquettes.ravel())
                tailles[0] = 0
                carte = np.where((etiquettes == 0) | (etiquettes == tailles.argmax()), carte, 0)
        propres[i] = carte
    return propres


def _somme(cartes: np.ndarray, groupe: tuple[int, ...]) -> np.ndarray:
    return sum(cartes[ETIQUETTES.index(e)] for e in groupe)


def marge_sur_les_autres(cartes: np.ndarray, groupe: tuple[int, ...]) -> np.ndarray:
    """Champ de 0 à 1 : 0,5 là où le groupe et la meilleure autre structure sont à égalité."""
    dedans = _somme(cartes, groupe)
    autres = np.zeros_like(dedans)
    for i, e in enumerate(ETIQUETTES):
        if e not in groupe:
            np.maximum(autres, cartes[i], out=autres)
    return (0.5 + (dedans - autres) / 2).astype(np.float32)


def agrandir(carte: np.ndarray, forme: tuple[int, ...], debut: tuple[int, ...] = (0, 0, 0), facteur: int = 2) -> np.ndarray:
    """Repasse une carte à 1 mm sur la grille d'origine, centres de points alignés."""
    decalage = [(d + 0.5) / facteur - 0.5 for d in debut]
    return ndi.affine_transform(carte, [1 / facteur] * 3, decalage, tuple(forme), np.float32, order=1, mode="nearest")


def boite_utile(champ: np.ndarray, niveau: float) -> tuple[slice, slice, slice]:
    plein = champ > niveau
    if not plein.any():
        raise ValueError("structure introuvable dans la carte")
    bornes = []
    for axe in range(3):
        i = np.flatnonzero(plein.any(axis=tuple(a for a in range(3) if a != axe)))
        bornes.append(slice(max(0, i[0] - MARGE), min(champ.shape[axe], i[-1] + MARGE + 1)))
    return tuple(bornes)


def territoires(cartes: np.ndarray) -> np.ndarray:
    """Part de chaque partie externe en chaque point ; hors du cerveau reconnu, la plus proche l'emporte."""
    parts = np.stack([ndi.gaussian_filter(_somme(cartes, g), LISSAGE_COUPE) for g in EXTERNES.values()])
    # Le troisième ventricule se partage entre les deux hémisphères, le quatrième va au tronc.
    milieu, quatrieme = (ndi.gaussian_filter(_somme(cartes, (e,)), LISSAGE_COUPE) for e in (14, 15))
    total = parts[0] + parts[1] + 1e-6
    parts[0], parts[1] = parts[0] + milieu * parts[0] / total, parts[1] + milieu * parts[1] / total
    parts[4] += quatrieme
    somme = parts.sum(axis=0)
    connu = somme > 0.2
    if not connu.any():
        raise ValueError("aucune partie du cerveau reconnue")
    proche = ndi.distance_transform_edt(~connu, return_distances=False, return_indices=True)
    return parts[(slice(None), *proche)] / somme[tuple(proche)]


def sans_restes(masque: np.ndarray, cartes: np.ndarray, facteur: int, pas_mm: float) -> np.ndarray:
    """Points du masque proches du cerveau reconnu : les vaisseaux qui pendent disparaissent."""
    reconnu = agrandir(1 - cartes[0], masque.shape, facteur=facteur) > 0.5
    return masque & (ndi.distance_transform_edt(~reconnu) * pas_mm <= PORTEE_RESTES_MM)


def champ_externe(champ: np.ndarray, parts: np.ndarray, rang: int) -> np.ndarray:
    """Notre surface détaillée, coupée là où une autre partie prend le dessus."""
    autres = np.delete(parts, rang, axis=0).max(axis=0)
    limite = agrandir(np.clip(0.5 + (parts[rang] - autres), 0, 1), champ.shape)
    return np.minimum(champ, limite)


def compacter(champ: np.ndarray) -> np.ndarray:
    """Un seul morceau, sans cavité fermée : ni miettes, ni bulles invisibles qui coûtent des triangles."""
    plein = champ > 0.5
    etiquettes, nombre = ndi.label(plein)
    if nombre == 0:
        raise ValueError("pièce vide")
    tailles = np.bincount(etiquettes.ravel())
    tailles[0] = 0
    garde = etiquettes == tailles.argmax()
    bouche = ndi.binary_fill_holes(garde)
    propre = np.where(plein & ~garde, 0.45, champ)
    # Une miette située dans une cavité redevient du tissu ; le bord extérieur, lui, garde sa finesse.
    return np.where(bouche & ~(garde & (champ < 1)), 1, propre).astype(np.float32)


def volume_cm3(champ: np.ndarray, pas_mm: tuple[float, ...]) -> float:
    return float((champ > 0.5).sum()) * float(np.prod(pas_mm)) / 1000
