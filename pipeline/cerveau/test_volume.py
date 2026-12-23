"""Tests de l'extraction, sur un faux cerveau de forme connue."""
import nibabel as nib
import numpy as np
import pytest

import volume as v

PAS = 1.0
DEMI_AXES = (20.0, 26.0, 16.0)
VOLUME_VRAI = 4 / 3 * np.pi * np.prod(DEMI_AXES)


def ellipsoide(forme, centre, axes):
    grille = np.ogrid[tuple(slice(0, n) for n in forme)]
    return sum(((g - c) / a) ** 2 for g, c, a in zip(grille, centre, axes))


@pytest.fixture(scope="module")
def faux_cerveau():
    """Écorce claire, coeur plus sombre, un trou interne, une poussière isolée et du bruit."""
    forme = (60, 72, 52)
    centre = (30, 36, 26)
    r = ellipsoide(forme, centre, DEMI_AXES)
    image = np.where(r <= 1, 100.0, 5.0)
    image[r <= 0.3] = 60.0
    image[28:32, 34:38, 24:28] = 5.0
    image[2:5, 2:5, 2:5] = 100.0
    bruit = np.random.default_rng(7).normal(0, 2, forme)
    return (image + bruit).astype(np.float32)


def test_masque_garde_un_seul_morceau_plein(faux_cerveau):
    masque = v.masque_cerveau(faux_cerveau, seuil=30)
    assert not masque[3, 3, 3], "la poussière isolée doit disparaître"
    assert masque[30, 36, 26], "le trou interne doit être comblé"
    assert masque.sum() * PAS**3 == pytest.approx(VOLUME_VRAI, rel=0.03)


def test_lumiere_inegale_corrigee():
    """Le tissu du bout est quatre fois plus sombre, avec un coeur plus terne et un fond non nul."""
    forme = (60, 72, 52)
    dedans = ellipsoide(forme, (30, 36, 26), DEMI_AXES)
    pente = np.linspace(1, 0.25, forme[1])[None, :, None]
    tissu = np.where(dedans <= 0.5, 0.6, 1.0) * 24 * pente
    bruit = np.random.default_rng(3).normal(0, 0.7, forme)
    image = (8 + np.where(dedans <= 1, tissu, 0) + bruit).astype(np.float32)
    egale = v.egaliser_lumiere(image, (1, 1, 1))
    ecorce = (dedans > 0.6) & (dedans < 0.9)
    avant, arriere = egale[:, 14:22][ecorce[:, 14:22]].mean(), egale[:, 50:58][ecorce[:, 50:58]].mean()
    assert avant == pytest.approx(arriere, rel=0.25)
    masque = v.masque_cerveau(egale, v.SEUIL_TISSU)
    assert masque.sum() == pytest.approx(VOLUME_VRAI, rel=0.05)


def test_pli_serre_ouvert_mais_coeur_terne_garde():
    """Un pli d'un point de large, à demi éclairé, s'ouvre ; la substance blanche, plus large, reste pleine."""
    egale = np.zeros((50, 50, 50), np.float32)
    egale[5:45, 5:45, 5:45] = 1.1
    egale[12:20, 12:38, 12:38] = 0.7
    egale[30, 5:45, 25:45] = 0.6
    creusee = v.creuser_sillons(egale)
    masque = v.masque_cerveau(creusee, v.SEUIL_TISSU)
    assert not masque[30, 25, 35] and masque[30, 25, 15] and masque[16, 25, 25]
    champ = v.champ_surface(creusee, masque, v.SEUIL_TISSU)
    assert champ[30, 25, 35] < 0.5 < champ[27, 25, 35]


def test_filament_retire():
    image = np.zeros((40, 40, 40), np.float32)
    image[8:28, 8:28, 8:28] = 1
    image[18, 18, 28:38] = 1
    masque = v.masque_cerveau(image, 0.5)
    assert masque[18, 18, 20] and not masque[18, 18, 34]
    assert masque.sum() == pytest.approx(20**3, rel=0.03)
    assert v.champ_surface(image, masque, 0.5)[18, 18, 32:].max() < 0.5


def test_masque_vide_refuse():
    with pytest.raises(ValueError, match="aucun tissu"):
        v.masque_cerveau(np.zeros((8, 8, 8), np.float32), seuil=1)


@pytest.mark.parametrize("seuil", [0, -3, float("nan")])
def test_seuil_invalide_refuse(faux_cerveau, seuil):
    with pytest.raises(ValueError, match="Seuil invalide"):
        v.masque_cerveau(faux_cerveau, seuil=seuil)


def test_masque_colle_au_bord_refuse():
    with pytest.raises(ValueError, match="bord"):
        v.masque_cerveau(np.full((8, 8, 8), 9, np.float32), seuil=1)


def test_champ_vaut_un_demi_sur_la_surface(faux_cerveau):
    masque = v.masque_cerveau(faux_cerveau, seuil=30)
    champ = v.champ_surface(faux_cerveau, masque, seuil=30)
    assert champ.min() >= 0 and champ.max() <= 1
    assert champ[30, 36, 26] > 0.9 and champ[0, 0, 0] == 0 and champ[3, 3, 3] == 0
    assert (champ > 0.5).sum() == pytest.approx(VOLUME_VRAI, rel=0.05)


def test_profondeur_nulle_dehors_et_positive_au_fond_dun_sillon():
    masque = np.zeros((60, 60, 60), bool)
    masque[10:50, 10:50, 10:50] = True
    masque[28:32, 10:50, 35:50] = False  # un sillon de 15 mm de profondeur
    profondeur = v.profondeur_sillons(masque, pas_mm=(1, 1, 1), rayon_mm=6)
    assert profondeur[0, 0, 0] == 0, "nulle loin du cerveau"
    assert 10 <= profondeur[30, 30, 36] <= 15, "le fond du sillon est à 14 mm du bord"
    assert profondeur[30, 30, 49] < 3
    assert profondeur[11, 30, 30] < 3


def test_lecture_remet_dans_le_sens_droite_avant_haut(tmp_path):
    donnees = np.zeros((4, 5, 6), np.float32)
    donnees[0, 1, 2] = 7
    chemin = tmp_path / "retourne.nii.gz"
    nib.save(nib.Nifti1Image(donnees, np.diag([-0.5, 0.5, 0.5, 1])), chemin)
    image, affine, pas = v.lire_irm(chemin)
    assert image[3, 1, 2] == 7, "l'axe gauche-droite doit être remis à l'endroit"
    assert affine[0, 0] == pytest.approx(0.5) and pas == pytest.approx((0.5, 0.5, 0.5))


def test_lecture_refuse_une_image_4d(tmp_path):
    chemin = tmp_path / "quatre.nii.gz"
    nib.save(nib.Nifti1Image(np.zeros((3, 3, 3, 2), np.float32), np.eye(4)), chemin)
    with pytest.raises(ValueError, match="3 dimensions"):
        v.lire_irm(chemin)
