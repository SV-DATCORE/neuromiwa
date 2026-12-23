import unittest

import numpy as np

import corps
from buste import AXE, CENTRE, OUVERTURE_DEG, PEAU, construire, poser_sur_le_crane
from pilosite import teinter

BUSTE = construire()
P, TETE, GROUPES = poser_sur_le_crane(BUSTE["points"])[0], BUSTE["tete"], BUSTE["groupes"]
CORPS = np.unique(np.concatenate([np.ravel(f) for f in GROUPES["body"]]))


def sous_l_ouverture():
    sens = (P - CENTRE) / np.linalg.norm(P - CENTRE, axis=1, keepdims=True)
    return CORPS[(sens[CORPS] @ AXE) > np.cos(np.radians(OUVERTURE_DEG - 2))]


class Buste(unittest.TestCase):
    def test_la_base_tombe_presque_sur_le_crane_avant_retouche(self):
        self.assertLess(np.abs(BUSTE["ecart"]).mean(), 2.0)  # millimètres : la retouche reste invisible
        self.assertLess(np.abs(BUSTE["ecart"]).max(), 5.0)

    def test_la_peau_de_l_ouverture_est_celle_du_site(self):
        points = P[sous_l_ouverture()]
        self.assertGreater(len(points), 20)
        np.testing.assert_allclose(np.linalg.norm((points - CENTRE) / PEAU, axis=1), 1, atol=1e-3)

    def test_la_tete_tourne_et_les_epaules_restent(self):
        self.assertTrue(((TETE >= 0) & (TETE <= 1)).all())
        self.assertGreater(TETE[sous_l_ouverture()].min(), 0.999)  # l'ouverture suit la tête d'un bloc
        epaules = CORPS[(P[CORPS, 1] < -250) & (np.abs(P[CORPS, 0]) > 120)]
        self.assertGreater(len(epaules), 50)
        self.assertLess(TETE[epaules].max(), 0.03)  # le haut du dos suit à peine

    def test_le_visage_regarde_devant_et_reste_symetrique(self):
        tete = P[CORPS[TETE[CORPS] > 0.99]]
        self.assertLess(tete[tete[:, 2].argmin(), 1], -20)  # le nez est le point le plus avancé
        self.assertAlmostEqual(tete[:, 0].min(), -tete[:, 0].max(), delta=1.0)  # les oreilles
        self.assertGreater(tete[:, 0].max(), PEAU[0] + 2)

    def test_les_teintes_sont_valides(self):
        teinte, ras = teinter(P[CORPS], np.ones(len(CORPS)))
        self.assertTrue(((teinte >= 0) & (teinte <= 1.06)).all())
        self.assertTrue(((ras >= 0) & (ras <= 1)).all())
        haut = CORPS[P[CORPS, 1] > CENTRE[1] + 0.8 * PEAU[1]]
        self.assertGreater(teinter(P[haut], np.ones(len(haut)))[1].min(), 0.9)  # même cuir chevelu que l'ouverture du site

    def test_le_melange_de_visages_est_complet(self):
        self.assertAlmostEqual(sum(corps.ORIGINES.values()), 1)
        self.assertAlmostEqual(sum(corps.GENRES.values()), 1)


if __name__ == "__main__":
    unittest.main()
