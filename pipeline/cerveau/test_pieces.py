"""Faux cerveau en boîtes : on connaît d'avance la place et le côté de chaque pièce."""
import numpy as np
import pytest

import pieces as p
from reseau import ETIQUETTES

FORME = (32, 40, 30)


def cartes_de(blocs):
    cartes = np.zeros((len(ETIQUETTES), *FORME), np.float32)
    for etiquette, boite in blocs:
        cartes[:, *boite] = 0
        cartes[ETIQUETTES.index(etiquette)][boite] = 1
    cartes[0] = 1 - cartes[1:].sum(axis=0)
    return cartes


def boite(x0, x1, y0, y1, z0, z1):
    return slice(x0, x1), slice(y0, y1), slice(z0, z1)


@pytest.fixture
def cartes():
    return cartes_de([(2, boite(4, 16, 6, 34, 12, 26)), (41, boite(16, 28, 6, 34, 12, 26)),
                      (17, boite(8, 13, 14, 26, 15, 19)), (53, boite(19, 24, 14, 26, 15, 19)),
                      (16, boite(13, 19, 15, 21, 3, 12)), (8, boite(6, 16, 6, 14, 4, 12)), (47, boite(16, 26, 6, 14, 4, 12))])


def test_reduire_garde_la_place_des_points():
    image = np.zeros((61, 70, 50), np.float32)
    image[20:44, 40:60, 10:30] = 5
    r = p.reduire(image)
    assert r.forme == (31, 35, 25) and all(c % 32 == 0 for c in r.image.shape)
    assert np.argwhere(r.image > 0.5).min(axis=0).tolist() == [d + k for d, k in zip(r.debut, (10, 20, 5))]


def test_image_uniforme_refusee():
    with pytest.raises(ValueError, match="uniforme"):
        p.reduire(np.ones((40, 40, 40), np.float32))


def test_agrandir_ne_decale_pas():
    """Le centre d'une forme doit rester au même endroit, au dixième de point près."""
    petite = np.zeros((20, 20, 20), np.float32)
    petite[6:11, 8:12, 5:15] = 1
    grande = p.agrandir(petite, (40, 40, 40))
    grille = np.indices(grande.shape)
    centre = [(g * grande).sum() / grande.sum() for g in grille]
    assert centre == pytest.approx([2 * 8 + 0.5, 2 * 9.5 + 0.5, 2 * 9.5 + 0.5], abs=0.1)
    morceau = p.agrandir(petite, (10, 12, 20), debut=(11, 13, 9))
    assert np.allclose(morceau, grande[11:21, 13:25, 9:29], atol=1e-5)


def test_nettoyer_garde_un_seul_morceau(cartes):
    i = ETIQUETTES.index(17)
    cartes[i, 28:30, 36:38, 26:28] = 1
    propres = p.nettoyer(cartes, p.Reduite(np.empty(FORME), (0, 0, 0), FORME))
    assert propres[i, 28:30, 36:38, 26:28].max() == 0 and propres[i, 10, 20, 17] > 0.9


def test_hippocampes_du_bon_cote(cartes):
    gauche, droite = (p.marge_sur_les_autres(cartes, p.INTERNES[f"hippocampe-{c}"]) for c in ("gauche", "droit"))
    assert gauche[10, 20, 17] == 1 and gauche[21, 20, 17] == 0 and droite[21, 20, 17] == 1
    assert p.volume_cm3(gauche, (1, 1, 1)) == pytest.approx(5 * 12 * 4 / 1000)


def test_parties_externes_couvrent_tout_sans_se_chevaucher(cartes):
    champ = p.agrandir(1 - cartes[0], tuple(2 * c for c in FORME))
    parts = p.territoires(cartes)
    pleins = np.stack([p.champ_externe(champ, parts, i) > 0.5 for i in range(len(p.EXTERNES))]).astype(int).sum(axis=0)
    assert pleins.max() == 1
    assert (pleins[champ > 0.6] == 1).mean() > 0.97
    gauche = p.champ_externe(champ, parts, 0) > 0.5
    assert gauche[20, 40, 40] and not gauche[44, 40, 40] and not gauche[32, 36, 10]


def test_restes_eloignes_retires(cartes):
    masque = np.ones(tuple(2 * c for c in FORME), bool)
    garde = p.sans_restes(masque, cartes, 2, 0.5)
    assert garde[20, 40, 40] and garde[4, 40, 40] and not garde[32, 74, 2]


def test_compacter_bouche_les_bulles_et_garde_le_bord():
    champ = np.zeros((40, 40, 40), np.float32)
    champ[5:30, 5:30, 5:30] = 1
    champ[5, 5:30, 5:30] = 0.7
    champ[15:18, 15:18, 15:18] = 0.1
    champ[34:37, 34:37, 34:37] = 1
    propre = p.compacter(champ)
    assert propre[16, 16, 16] == 1 and propre[35, 35, 35] < 0.5 and propre[5, 10, 10] == pytest.approx(0.7)
    assert champ[16, 16, 16] == pytest.approx(0.1)


def test_structure_absente_signalee(cartes):
    with pytest.raises(ValueError, match="introuvable"):
        p.boite_utile(p.marge_sur_les_autres(cartes, (26,)), 0.6)
