"""Étape 1 : de l'image IRM au champ de surface.

Usage : python extraire_volume.py <irm.nii.gz> <dossier_sortie> [--seuil N]
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

import volume as v

PAS_PROFONDEUR = 2  # la profondeur des plis se calcule sur une image deux fois moins fine
RAYON_ENVELOPPE_MM = 8.0
MARGE = 4


def recadrer(masque: np.ndarray) -> tuple[slice, slice, slice]:
    """Boîte du cerveau, avec une petite marge."""
    bornes = []
    for axe in range(3):
        plein = np.flatnonzero(masque.any(axis=tuple(a for a in range(3) if a != axe)))
        bornes.append(slice(max(0, plein[0] - MARGE), plein[-1] + MARGE + 1))
    return tuple(bornes)


def coupes_de_controle(image: np.ndarray, masque: np.ndarray, sortie: Path) -> None:
    """Trois coupes de l'IRM avec le contour retenu en rouge, pour vérifier à l'oeil."""
    haut = float(np.percentile(image, 99.5))
    vues = []
    for axe in range(3):
        for part in (0.35, 0.5, 0.65):
            i = int(image.shape[axe] * part)
            gris = np.clip(image.take(i, axis=axe) / haut * 255, 0, 255).astype(np.uint8)
            m = masque.take(i, axis=axe)
            bord = m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1))
            rvb = np.stack([gris] * 3, axis=-1)
            rvb[bord] = (255, 60, 40)
            vues.append(Image.fromarray(np.ascontiguousarray(rvb.transpose(1, 0, 2)[::-1])))
    largeur = max(im.width for im in vues)
    hauteur = max(im.height for im in vues)
    planche = Image.new("RGB", (largeur * 3, hauteur * 3))
    for n, im in enumerate(vues):
        planche.paste(im, (largeur * (n % 3), hauteur * (n // 3)))
    planche.save(sortie)


def main() -> None:
    lecteur = argparse.ArgumentParser(description=__doc__)
    lecteur.add_argument("irm", type=Path)
    lecteur.add_argument("sortie", type=Path)
    lecteur.add_argument("--seuil", type=float, default=v.SEUIL_TISSU, help="part de la luminosité locale, entre 0 et 1")
    options = lecteur.parse_args()

    image, affine, pas = v.lire_irm(options.irm)
    forme_origine = list(image.shape)
    seuil = options.seuil
    egale = v.creuser_sillons(v.egaliser_lumiere(image, pas))
    masque = v.masque_cerveau(egale, seuil)
    boite = recadrer(masque)
    image, egale, masque = image[boite].copy(), egale[boite].copy(), masque[boite].copy()
    decalage = np.eye(4)
    decalage[:3, 3] = [b.start for b in boite]
    affine = affine @ decalage

    champ = v.champ_surface(egale, masque, seuil)
    p = PAS_PROFONDEUR
    profondeur = v.profondeur_sillons(masque[::p, ::p, ::p], tuple(x * p for x in pas), RAYON_ENVELOPPE_MM)

    options.sortie.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        options.sortie / "champ.npz",
        champ=np.round(champ * 255).astype(np.uint8),
        affine=affine,
        profondeur=profondeur.astype(np.float16),
        pas_profondeur=p,
    )
    coupes_de_controle(image, masque, options.sortie / "coupes.png")
    points = np.argwhere(masque.any(axis=(1, 2))), np.argwhere(masque.any(axis=(0, 2))), np.argwhere(masque.any(axis=(0, 1)))
    rapport = {
        "image": forme_origine,
        "point_mm": [round(x, 4) for x in pas],
        "seuil_part_du_tissu": round(seuil, 2),
        "volume_cm3": round(float(masque.sum()) * float(np.prod(pas)) / 1000, 1),
        "dimensions_mm": {
            nom: round(float((q[-1, 0] - q[0, 0] + 1) * x), 1)
            for nom, q, x in zip(("largeur", "longueur", "hauteur"), points, pas)
        },
        "profondeur_max_mm": round(float(profondeur.max()), 1),
    }
    (options.sortie / "volume.json").write_text(json.dumps(rapport, indent=1, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(rapport, ensure_ascii=False))


if __name__ == "__main__":
    main()
