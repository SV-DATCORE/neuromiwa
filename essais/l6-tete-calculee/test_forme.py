import unittest

import numpy as np

from forme import BAS, CENTRE, DEMI_AXES, OS, PEAU, boite_du_crane, clarte, pente, tete


def sommet_du_crane(n=400):
    """Points de la peau au-dessus des yeux, tirés au hasard mais toujours les mêmes."""
    sens = np.random.default_rng(6).normal(size=(n, 3))
    sens[:, 1] = np.abs(sens[:, 1]) + 0.9 * np.linalg.norm(sens, axis=1)
    sens /= np.linalg.norm(sens, axis=1, keepdims=True)
    axes = DEMI_AXES + OS + PEAU
    return CENTRE + sens / np.linalg.norm(sens / axes, axis=1, keepdims=True)


class Tete(unittest.TestCase):
    def test_la_peau_suit_le_crane_a_epaisseur_publiee(self):
        self.assertLess(np.abs(tete(sommet_du_crane())).max(), 1.0)

    def test_le_crane_est_dans_la_tete(self):
        p = np.random.default_rng(3).uniform(-90, 90, size=(4000, 3))
        dedans = boite_du_crane(p, OS) < 0
        self.assertGreater(dedans.sum(), 500)
        self.assertTrue((tete(p[dedans]) < 0).all())

    def test_la_forme_est_fermee(self):
        loin = np.array([[200.0, 0, 0], [0, 200, 0], [0, 0, -220], [0, 0, 220]])
        self.assertTrue((tete(loin) > 0).all())
        self.assertLess(tete(np.array([[0.0, BAS + 5, 20]]))[0], 0)  # le cou descend jusqu'à l'ombre

    def test_la_normale_et_l_ombre_sont_valides(self):
        p = sommet_du_crane(50)
        n = pente(p)
        np.testing.assert_allclose(np.linalg.norm(n, axis=1), 1, atol=1e-6)
        ombre = clarte(p, n)
        self.assertTrue(((ombre >= 0) & (ombre <= 1)).all())


if __name__ == "__main__":
    unittest.main()
