"""Étape 1 bis : sépare le cerveau en pièces nommées avec SynthSeg.

Usage : python decouper.py <irm.nii.gz> <synthseg_1.0.h5> <dossier de l'étape 1> [--refaire]
Lit champ.npz (étape 1). Écrit cartes.npz (résultat du réseau, gardé), pieces.npz, pieces.json, proximite.json et controle.png.
"""
import argparse
import base64
import hashlib
import inspect
import json
from pathlib import Path

import nibabel as nib
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

import pieces as p
import reseau
import volume as v

PAS_PROXIMITE_MM = 4.0  # finesse de la carte qui dit au site à quelle distance du cerveau on se trouve
RAYON_ENVELOPPE_MM = 8.0
COULEURS = np.array([(255, 90, 70), (80, 200, 255), (255, 205, 60), (120, 230, 120), (235, 130, 255), (255, 150, 40), (90, 255, 220), (255, 255, 255)])


def empreinte(image: np.ndarray, poids: Path) -> str:
    """Change dès que l'image, les poids ou la préparation changent."""
    h = hashlib.sha256(str((image.shape, image.dtype)).encode())
    for morceau in (np.ascontiguousarray(image).data, poids.read_bytes(), *(inspect.getsource(f).encode() for f in (p.reduire, p.nettoyer))):
        h.update(morceau)
    return h.hexdigest()


def cartes_du_reseau(image: np.ndarray, poids: Path, fichier: Path, refaire: bool) -> np.ndarray:
    """Le calcul dure une minute environ : le résultat est gardé, et relu seulement s'il vient des mêmes données."""
    origine = empreinte(image, poids)
    if fichier.exists() and not refaire:
        with np.load(fichier) as garde:
            if "origine" in garde and str(garde["origine"]) == origine:
                return garde["cartes"].astype(np.float32) / 255
        print("Résultat gardé issu d'autres données : nouveau calcul.")
    reduite = p.reduire(image)
    brutes = reseau.probabilites_symetriques(reseau.lire_poids(poids), reduite.image)
    # Arrondi avant tout usage : un premier calcul et une relecture donnent exactement les mêmes pièces.
    cartes = np.round(np.clip(p.nettoyer(brutes, reduite), 0, 1) * 255).astype(np.uint8)
    np.savez_compressed(fichier, origine=origine, cartes=cartes)
    return cartes.astype(np.float32) / 255


def pieces_externes(champ: np.ndarray, cartes: np.ndarray, pas_mm: float):
    """Taille notre surface en cinq parties, sans restes de vaisseaux ni parois internes."""
    propre = np.where(p.sans_restes(champ > 0.02, cartes, 2, pas_mm), champ, 0)
    coeur = p.agrandir(p._somme(cartes, p.COEUR), champ.shape)
    propre = np.maximum(propre, np.clip(coeur * 2 - 0.5, 0, 1))
    parts = p.territoires(cartes)
    for rang, nom in enumerate(p.EXTERNES):
        yield nom, p.compacter(p.champ_externe(propre, parts, rang))


def pieces_internes(cartes: np.ndarray, forme: tuple[int, ...]):
    for nom, groupe in p.INTERNES.items():
        yield nom, p.agrandir(p.marge_sur_les_autres(cartes, groupe), forme)


def carte_de_proximite(champ: np.ndarray, affine: np.ndarray, pas_mm: float) -> tuple[np.ndarray, np.ndarray]:
    """Distance signée, en mm, à l'enveloppe lisse du cerveau : négative dedans. Une grille large suffit au site."""
    f, marge = 4, 12
    masque = np.pad(champ[::f, ::f, ::f] > 0.5, marge)
    pas = f * pas_mm
    dilate = ndi.distance_transform_edt(~masque, sampling=pas) <= RAYON_ENVELOPPE_MM
    plein = ndi.binary_fill_holes(ndi.distance_transform_edt(dilate, sampling=pas) > RAYON_ENVELOPPE_MM)
    distance = ndi.distance_transform_edt(~plein, sampling=pas) - ndi.distance_transform_edt(plein, sampling=pas)
    e = round(PAS_PROXIMITE_MM / pas)
    origine = affine[:3, :3] @ np.full(3, -marge * f) + affine[:3, 3]
    return np.clip(np.round(distance[::e, ::e, ::e]), -127, 127).astype(np.int8), origine


def planche(image: np.ndarray, couches: list[np.ndarray], sortie: Path) -> None:
    """Coupes de l'IRM avec les pièces en couleur."""
    haut = float(np.percentile(image, 99.5))
    vues = []
    for axe, parts in ((0, (0.33, 0.42, 0.58, 0.67)), (1, (0.38, 0.47, 0.55, 0.63)), (2, (0.28, 0.38, 0.47, 0.56))):
        for part in parts:
            i = int(image.shape[axe] * part)
            rvb = np.repeat(np.clip(image.take(i, axis=axe) / haut * 255, 0, 255)[..., None], 3, axis=2)
            for n, couche in enumerate(couches):
                m = couche.take(i, axis=axe) > 0.5
                bord = m & ~ndi.binary_erosion(m)
                rvb[bord] = COULEURS[n % len(COULEURS)]
            vues.append(Image.fromarray(np.ascontiguousarray(rvb.astype(np.uint8).transpose(1, 0, 2)[::-1])))
    l, h = max(x.width for x in vues), max(x.height for x in vues)
    fond = Image.new("RGB", (l * 4, h * 3))
    for n, vue in enumerate(vues):
        fond.paste(vue, (l * (n % 4), h * (n // 4)))
    fond.save(sortie)


def main() -> None:
    lecteur = argparse.ArgumentParser(description=__doc__)
    lecteur.add_argument("irm", type=Path)
    lecteur.add_argument("poids", type=Path)
    lecteur.add_argument("dossier", type=Path)
    lecteur.add_argument("--refaire", action="store_true", help="relance le réseau même si son résultat est gardé")
    options = lecteur.parse_args()

    image, affine_irm, pas = v.lire_irm(options.irm)
    if max(pas) - min(pas) > 1e-3 or abs(pas[0] - 0.5) > 1e-3:
        raise ValueError(f"Cette étape attend une image à 0,5 mm, reçu {pas}")
    etape1 = np.load(options.dossier / "champ.npz")
    champ, affine = etape1["champ"].astype(np.float32) / 255, etape1["affine"]
    debut = np.round((np.linalg.inv(affine_irm) @ affine)[:3, 3]).astype(int)
    cartes = cartes_du_reseau(image, options.poids, options.dossier / "cartes.npz", options.refaire)

    # L'étape 1 a recadré l'image : on ramène son champ sur la grille complète.
    complet = np.zeros(image.shape, np.float32)
    complet[tuple(slice(d, d + c) for d, c in zip(debut, champ.shape))] = champ
    if nib.aff2axcodes(affine_irm) != ("R", "A", "S"):
        raise ValueError("L'image n'est pas dans le sens droite, avant, haut")

    tableaux, rapport, montrees = {}, {}, []
    for famille, source in (("externe", pieces_externes(complet, cartes, pas[0])), ("interne", pieces_internes(cartes, image.shape))):
        for nom, entier in source:
            boite = p.boite_utile(entier, 0.5)
            dedans = np.argwhere(entier > 0.5)
            centre = affine_irm[:3, :3] @ dedans.mean(axis=0) + affine_irm[:3, 3]
            tableaux[nom] = np.round(np.clip(entier[boite], 0, 1) * 255).astype(np.uint8)
            rapport[nom] = {"famille": famille, "volume_cm3": round(p.volume_cm3(entier, pas), 2),
                            "centre_mm": [round(float(x), 1) for x in centre], "debut": [int(b.start) for b in boite]}
            montrees.append(entier > 0.5)
    planche(image, montrees, options.dossier / "controle.png")
    entier = np.logical_or.reduce(montrees[:len(p.EXTERNES)])
    bornes = np.array([[b.start, b.stop] for b in p.boite_utile(entier, 0.5)], float)
    centre = affine_irm[:3, :3] @ bornes.mean(axis=1) + affine_irm[:3, 3]
    proximite, origine = carte_de_proximite(entier.astype(np.float32), affine_irm, pas[0])
    (options.dossier / "proximite.json").write_text(json.dumps({
        "forme": list(proximite.shape), "pas_mm": PAS_PROXIMITE_MM, "origine_mm": (origine - centre).round(2).tolist(),
        "distances_mm": base64.b64encode(proximite.tobytes()).decode(),
    }), encoding="utf-8")
    np.savez_compressed(options.dossier / "pieces.npz", affine=affine_irm, profondeur=etape1["profondeur"], centre=centre,
                        profondeur_debut=debut, pas_profondeur=etape1["pas_profondeur"], **tableaux)
    (options.dossier / "pieces.json").write_text(json.dumps(rapport, indent=1, ensure_ascii=False), encoding="utf-8")
    for nom, r in rapport.items():
        print(f"{nom:28s} {r['volume_cm3']:8.2f} cm3   centre {r['centre_mm']}")


if __name__ == "__main__":
    main()
