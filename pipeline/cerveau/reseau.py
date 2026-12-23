"""Réseau de découpe SynthSeg 1.0 (Billot et al., licence Apache 2.0), relu avec PyTorch.

Le calcul avance par tranches : même résultat qu'en un bloc, avec bien moins de mémoire.
"""
from collections.abc import Callable
from pathlib import Path

import h5py
import numpy as np
import torch
from torch.nn import functional as F

NIVEAUX = 5
EPSILON_NORME = 1e-3  # valeur par défaut de Keras
MULTIPLE = 2 ** (NIVEAUX - 1) * 2  # chaque côté de l'image doit être un multiple de 32
# Ordre des sorties du réseau : étiquettes FreeSurfer triées, sans le liquide (24), absent de la version 1.0.
ETIQUETTES = (0, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 26, 28,
              41, 42, 43, 44, 46, 47, 49, 50, 51, 52, 53, 54, 58, 60)
MIROIR = {2: 41, 3: 42, 4: 43, 5: 44, 7: 46, 8: 47, 10: 49, 11: 50, 12: 51, 13: 52, 17: 53, 18: 54, 26: 58, 28: 60}

Poids = dict[str, torch.Tensor]


def lire_poids(chemin: str | Path) -> Poids:
    """Lit les tableaux du fichier Keras. Aucun code du fichier n'est exécuté."""
    poids: Poids = {}

    def garder(nom: str, objet: object) -> None:
        if isinstance(objet, h5py.Dataset) and nom.endswith(":0"):
            couche, parametre = nom.split("/")[-2:]
            valeurs = torch.from_numpy(np.asarray(objet, np.float32))
            poids[f"{couche}/{parametre[:-2]}"] = valeurs.permute(4, 3, 0, 1, 2).contiguous() if valeurs.ndim == 5 else valeurs

    with h5py.File(chemin, "r") as fichier:
        fichier.visititems(garder)
    sorties = poids.get("unet_likelihood/kernel")
    if sorties is None or sorties.shape[0] != len(ETIQUETTES):
        raise ValueError("Ce fichier de poids n'est pas SynthSeg 1.0")
    return poids


def _convoluer(poids: Poids, nom: str, x: torch.Tensor) -> torch.Tensor:
    return F.elu_(F.conv3d(x, poids[f"{nom}/kernel"], poids[f"{nom}/bias"], padding=1))


def _normer(poids: Poids, nom: str, x: torch.Tensor) -> torch.Tensor:
    return F.batch_norm(x, poids[f"{nom}/moving_mean"], poids[f"{nom}/moving_variance"],
                        poids[f"{nom}/gamma"], poids[f"{nom}/beta"], eps=EPSILON_NORME)


def _deux_convolutions(poids: Poids, nom: str, entree: Callable[[int, int], torch.Tensor],
                       longueur: int, tranche: int) -> torch.Tensor:
    """Deux convolutions de suite, par tranches qui se recouvrent de deux points."""
    morceaux = []
    for debut in range(0, longueur, tranche):
        fin = min(longueur, debut + tranche)
        a, b = max(0, debut - 2), min(longueur, fin + 2)
        x = _convoluer(poids, f"{nom}_1", _convoluer(poids, f"{nom}_0", entree(a, b)))
        morceaux.append(x[:, :, debut - a:fin - a].clone())
    return torch.cat(morceaux, dim=2)


def _agrandir(x: torch.Tensor, a: int, b: int) -> torch.Tensor:
    """Points a à b de x agrandi deux fois, sans créer l'image agrandie complète."""
    debut = a // 2
    grand = F.interpolate(x[:, :, debut:(b + 1) // 2], scale_factor=2, mode="nearest")
    return grand[:, :, a - 2 * debut:b - 2 * debut]


@torch.no_grad()
def probabilites(poids: Poids, image: np.ndarray, tranche: int = 32) -> np.ndarray:
    """Probabilité de chaque structure en chaque point : (structures, x, y, z), en demi-précision."""
    if image.ndim != 3 or any(c == 0 or c % MULTIPLE for c in image.shape):
        raise ValueError(f"Chaque côté doit être un multiple de {MULTIPLE}, reçu {image.shape}")
    x = torch.from_numpy(np.ascontiguousarray(image, np.float32))[None, None]
    passerelles = []
    for niveau in range(NIVEAUX):
        source = x
        x = _deux_convolutions(poids, f"unet_conv_downarm_{niveau}", lambda a, b: source[:, :, a:b], source.shape[2], tranche)
        if niveau < NIVEAUX - 1:
            passerelles.append(x)
            x = F.max_pool3d(_normer(poids, f"unet_bn_down_{niveau}", x), 2)
        else:
            x = _normer(poids, f"unet_bn_down_{niveau}", x)
    for niveau in range(NIVEAUX - 1):
        source, saut = x, passerelles.pop()
        entree = lambda a, b: torch.cat([saut[:, :, a:b], _agrandir(source, a, b)], dim=1)
        x = _deux_convolutions(poids, f"unet_conv_uparm_{NIVEAUX + niveau}", entree, saut.shape[2], tranche)
        x = _normer(poids, f"unet_bn_up_{niveau}", x)
    sortie = np.empty((len(ETIQUETTES), *image.shape), np.float16)
    for a in range(0, image.shape[0], tranche):
        scores = F.conv3d(x[:, :, a:a + tranche], poids["unet_likelihood/kernel"], poids["unet_likelihood/bias"])
        sortie[:, a:a + tranche] = F.softmax(scores, dim=1)[0].numpy()
    return sortie


def probabilites_symetriques(poids: Poids, image: np.ndarray, tranche: int = 32) -> np.ndarray:
    """Moyenne de l'image et de son miroir gauche-droite : le résultat dépend moins du côté."""
    echange = {**MIROIR, **{d: g for g, d in MIROIR.items()}}
    ordre = [ETIQUETTES.index(echange.get(e, e)) for e in ETIQUETTES]
    miroir = probabilites(poids, image[::-1], tranche)[ordre][:, ::-1]
    directe = probabilites(poids, image, tranche)
    for i in range(len(ETIQUETTES)):  # structure par structure, pour la mémoire
        directe[i] = (directe[i].astype(np.float32) + miroir[i]) / 2
    return directe
