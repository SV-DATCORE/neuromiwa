"""Le calcul par tranches doit donner le même résultat qu'un U-Net écrit simplement."""
import h5py
import numpy as np
import pytest
import torch
from torch.nn import functional as F

import reseau as r

LARGEURS = (2, 3, 4, 5, 6)


@pytest.fixture(scope="module")
def poids():
    g = torch.Generator().manual_seed(3)
    alea = lambda *f: torch.randn(*f, generator=g) * 0.3
    p = {}

    def conv(nom, entree, sortie, taille=3):
        # Poids ramenés à l'échelle d'un vrai réseau : sinon les scores explosent et la précision se perd.
        p[f"{nom}/kernel"] = alea(sortie, entree, taille, taille, taille) * 4 / (entree * taille**3) ** 0.5
        p[f"{nom}/bias"] = alea(sortie)

    def norme(nom, n):
        p[f"{nom}/gamma"], p[f"{nom}/beta"] = 1 + alea(n), alea(n)
        p[f"{nom}/moving_mean"], p[f"{nom}/moving_variance"] = alea(n), 0.5 + alea(n).abs()

    avant = 1
    for i, n in enumerate(LARGEURS):
        conv(f"unet_conv_downarm_{i}_0", avant, n), conv(f"unet_conv_downarm_{i}_1", n, n), norme(f"unet_bn_down_{i}", n)
        avant = n
    for i, n in enumerate(reversed(LARGEURS[:-1])):
        conv(f"unet_conv_uparm_{5 + i}_0", avant + n, n), conv(f"unet_conv_uparm_{5 + i}_1", n, n), norme(f"unet_bn_up_{i}", n)
        avant = n
    conv("unet_likelihood", avant, len(r.ETIQUETTES), 1)
    return p


def en_un_bloc(p, image):
    """Même réseau, écrit sans tranches."""
    c = lambda nom, x: F.elu(F.conv3d(x, p[f"{nom}/kernel"], p[f"{nom}/bias"], padding=1))
    b = lambda nom, x: ((x - p[f"{nom}/moving_mean"][:, None, None, None]) / (p[f"{nom}/moving_variance"][:, None, None, None] + 1e-3).sqrt()
                        * p[f"{nom}/gamma"][:, None, None, None] + p[f"{nom}/beta"][:, None, None, None])
    x, sauts = torch.from_numpy(image)[None, None], []
    for i in range(5):
        x = c(f"unet_conv_downarm_{i}_1", c(f"unet_conv_downarm_{i}_0", x))
        sauts.append(x)
        x = b(f"unet_bn_down_{i}", x)
        x = F.max_pool3d(x, 2) if i < 4 else x
    for i in range(4):
        x = torch.cat([sauts[3 - i], F.interpolate(x, scale_factor=2)], 1)
        x = b(f"unet_bn_up_{i}", c(f"unet_conv_uparm_{5 + i}_1", c(f"unet_conv_uparm_{5 + i}_0", x)))
    return F.softmax(F.conv3d(x, p["unet_likelihood/kernel"], p["unet_likelihood/bias"]), 1)[0].numpy()


@pytest.fixture(scope="module")
def image():
    return np.random.default_rng(1).random((64, 32, 32), np.float32)


@pytest.mark.parametrize("tranche", [10, 32, 64])
def test_tranches_egales_au_bloc(poids, image, tranche):
    obtenu = r.probabilites(poids, image, tranche)
    assert np.abs(obtenu - en_un_bloc(poids, image)).max() < 1e-3
    assert np.allclose(obtenu.astype(np.float32).sum(axis=0), 1, atol=1e-2)


def test_miroir_echange_gauche_et_droite(poids, image):
    """Retourner l'image doit retourner la carte et échanger les étiquettes, rien d'autre."""
    a = r.probabilites_symetriques(poids, image)
    b = r.probabilites_symetriques(poids, image[::-1])
    for gauche, droite in r.MIROIR.items():
        assert np.abs(a[r.ETIQUETTES.index(gauche)] - b[r.ETIQUETTES.index(droite)][::-1]).max() < 1e-3
    assert np.abs(a[r.ETIQUETTES.index(16)] - b[r.ETIQUETTES.index(16)][::-1]).max() < 1e-3


def test_taille_refusee(poids):
    with pytest.raises(ValueError, match="multiple"):
        r.probabilites(poids, np.zeros((64, 30, 32), np.float32))


def test_mauvais_fichier_refuse(tmp_path):
    with h5py.File(tmp_path / "autre.h5", "w") as f:
        f["couche/couche/kernel:0"] = np.zeros((3, 3, 3, 1, 2))
    with pytest.raises(ValueError, match="SynthSeg"):
        r.lire_poids(tmp_path / "autre.h5")


def test_noyaux_remis_dans_l_ordre(tmp_path):
    noyau = np.random.default_rng(0).random((1, 1, 1, 24, len(r.ETIQUETTES)), np.float32)
    with h5py.File(tmp_path / "ok.h5", "w") as f:
        f["unet_likelihood/unet_likelihood/kernel:0"] = noyau
    lus = r.lire_poids(tmp_path / "ok.h5")["unet_likelihood/kernel"]
    assert lus.shape == (len(r.ETIQUETTES), 24, 1, 1, 1) and lus[5, 7, 0, 0, 0] == pytest.approx(noyau[0, 0, 0, 7, 5])
