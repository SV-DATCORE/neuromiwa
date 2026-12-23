"""Du volume IRM au champ de surface : fonctions pures, sans écriture de fichier."""
from pathlib import Path

import nibabel as nib
import numpy as np
from scipy import ndimage as ndi

CLASSES_HISTOGRAMME = 512
SEUIL_TISSU = 0.43  # part de la luminosité locale du tissu ; la substance blanche est vers 0,7
ECHELLE_LUMIERE_MM = 8.0
CONTRASTE_MIN = 0.03  # sous cette part du plus lumineux, ce n'est pas du tissu
FINESSE_BRUIT = 0.6  # lissage léger, en points
CONTRASTE_SILLON = 0.22  # une ligne fine plus sombre que ses deux bords de cette part est un pli
RAYON_SILLON = 2  # en points
RAYON_NETTOYAGE = 2  # retire vaisseaux et membranes plus fins que 2 mm environ, en points


def lire_irm(chemin: str | Path) -> tuple[np.ndarray, np.ndarray, tuple[float, float, float]]:
    """Lit une image NIfTI et la remet dans le sens droite, avant, haut."""
    image = nib.load(chemin)
    if len(image.shape) != 3:
        raise ValueError(f"Image à 3 dimensions attendue, reçu {image.shape}")
    image = nib.as_closest_canonical(image)
    pas = tuple(float(p) for p in image.header.get_zooms()[:3])
    if min(pas) <= 0:
        raise ValueError(f"Taille de point invalide : {pas}")
    donnees = np.asarray(image.dataobj, dtype=np.float32)
    if not np.isfinite(donnees).all():
        raise ValueError("L'image contient des valeurs non numériques")
    return donnees, image.affine, pas


def niveau_du_fond(image: np.ndarray) -> tuple[float, float]:
    """Luminosité et bruit du liquide autour du cerveau : le premier pic de l'histogramme."""
    utiles = image[::2, ::2, ::2]
    utiles = utiles[utiles > 0]
    if utiles.size == 0:
        raise ValueError("aucun tissu : image vide")
    comptes, bornes = np.histogram(utiles, bins=CLASSES_HISTOGRAMME, range=(0, float(np.percentile(utiles, 99.9))))
    pic = int(np.argmax(ndi.gaussian_filter1d(comptes.astype(float), 2)))
    fond = float(bornes[pic] + bornes[pic + 1]) / 2
    sous_le_pic = utiles[utiles <= fond]
    return fond, float(np.sqrt(np.mean((sous_le_pic - fond) ** 2))) if sous_le_pic.size else 0.0


def egaliser_lumiere(image: np.ndarray, pas_mm: tuple[float, float, float]) -> np.ndarray:
    """Fond à 0 et tissu voisin à 1 partout, même là où l'antenne IRM reçoit moins bien."""
    fond, bruit = niveau_du_fond(image)
    signal = ndi.gaussian_filter(image, FINESSE_BRUIT) - fond
    limite = max(3 * bruit, CONTRASTE_MIN * float(np.percentile(signal, 99.9)))
    tissu = (ndi.gaussian_filter(signal, 1) > limite).astype(np.float32)
    flou = [ECHELLE_LUMIERE_MM / p for p in pas_mm]
    poids = ndi.gaussian_filter(tissu, flou)
    local = ndi.gaussian_filter(signal * tissu, flou)
    if poids.max() <= 0:
        raise ValueError("aucun tissu au-dessus du bruit")
    np.divide(local, np.maximum(poids, 1e-3), out=local)
    plancher = 0.15 * float(np.median(local[tissu > 0]))
    return signal / np.maximum(local, plancher)


def _boule(rayon: int) -> np.ndarray:
    axes = np.ogrid[(slice(-rayon, rayon + 1),) * 3]
    return sum(a.astype(float) ** 2 for a in axes) <= rayon**2


def creuser_sillons(egale: np.ndarray) -> np.ndarray:
    """Met à zéro les lignes sombres trop fines pour passer sous le seuil : ce sont des plis serrés."""
    creux = ndi.black_tophat(egale, footprint=_boule(RAYON_SILLON))
    return np.where(creux > CONTRASTE_SILLON, 0, egale).astype(np.float32)


def _plus_grand_morceau(masque: np.ndarray) -> np.ndarray:
    etiquettes, nombre = ndi.label(masque)
    if nombre == 0:
        raise ValueError("aucun tissu au-dessus du seuil")
    # Tranche par tranche : un comptage global doublerait la mémoire utilisée.
    tailles = sum(np.bincount(tranche.ravel(), minlength=nombre + 1) for tranche in etiquettes)
    tailles[0] = 0
    return etiquettes == int(np.argmax(tailles))


def masque_cerveau(image: np.ndarray, seuil: float) -> np.ndarray:
    """Un seul morceau, sans trou interne ni filament accroché."""
    if not (np.isfinite(seuil) and seuil > 0):
        raise ValueError(f"Seuil invalide : {seuil}")
    brut = image > seuil
    coeur = _plus_grand_morceau(ndi.binary_erosion(brut, _boule(RAYON_NETTOYAGE)))
    # On regonfle le coeur d'un point de plus que l'érosion, sans sortir du tissu : les plis fins reviennent.
    morceau = ndi.binary_dilation(coeur, _boule(RAYON_NETTOYAGE + 1)) & brut
    faces = [morceau.take(i, axis=a) for a in range(3) for i in (0, -1)]
    if all(f.any() for f in faces):
        raise ValueError("le tissu touche tous les bords : seuil trop bas ?")
    fond, _ = ndi.label(np.pad(~morceau, 1, constant_values=True))
    return (fond != fond[0, 0, 0])[1:-1, 1:-1, 1:-1]


def champ_surface(image: np.ndarray, masque: np.ndarray, seuil: float) -> np.ndarray:
    """Champ de 0 à 1 dont la valeur 0,5 dessine la surface, plus fin que le point de l'image."""
    champ = np.divide(image, 2 * seuil, dtype=np.float32)
    np.clip(champ, 0, 1, out=champ)
    champ[~ndi.binary_dilation(masque)] = 0
    champ[~masque] = np.minimum(champ[~masque], 0.45)  # un filament retiré ne doit pas revenir
    champ[masque & (image <= seuil)] = 1  # trous comblés : pas de fausse surface à l'intérieur
    champ[ndi.binary_erosion(masque, iterations=2)] = 1
    return champ


def profondeur_sillons(masque: np.ndarray, pas_mm: tuple[float, float, float], rayon_mm: float) -> np.ndarray:
    """Distance, en mm, entre chaque point et l'enveloppe lisse qui recouvre les plis."""
    marge = int(np.ceil(rayon_mm / min(pas_mm))) + 2
    etendu = np.pad(masque, marge)
    dilate = ndi.distance_transform_edt(~etendu, sampling=pas_mm) <= rayon_mm
    enveloppe = ndi.distance_transform_edt(dilate, sampling=pas_mm) > rayon_mm
    distance = ndi.distance_transform_edt(enveloppe | etendu, sampling=pas_mm)
    coupe = tuple(slice(marge, -marge) for _ in range(3))
    return distance[coupe].astype(np.float32)
