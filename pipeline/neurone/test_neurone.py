"""Tests du neurone : lecture, longueurs, formes. Lancer depuis ce dossier : python -m unittest test_neurone"""
import unittest
from pathlib import Path

import numpy as np

import formes
import swc

FICHIER = Path(__file__).resolve().parents[2] / "assets-raw/neuromorpho-107146/Fig1b_140312-1rm6_pyr.CNG.swc"
PETIT = """# un corps, une dendrite qui se divise, un axone
1 1 0 0 0 5 -1
2 3 0 10 0 1 1
3 3 0 20 0 1 2
4 3 5 30 0 0.5 3
5 3 -5 30 0 0.5 3
6 2 10 0 0 0.3 1
7 2 40 0 0 0.3 6
"""


def fermee(forme):
    aretes = np.sort(np.vstack([forme.faces[:, [0, 1]], forme.faces[:, [1, 2]], forme.faces[:, [2, 0]]]), axis=1)
    return bool((np.unique(aretes, axis=0, return_counts=True)[1] == 2).all())


def volume(forme):
    a, b, c = (forme.points[forme.faces[:, i]] for i in range(3))
    return float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6)


class Lecture(unittest.TestCase):
    def test_distances_et_tiges(self):
        n = swc.lire(PETIT, np.eye(3))
        self.assertEqual(n.chemin[2], 20)
        self.assertAlmostEqual(n.chemin[3], 20 + 125 ** 0.5)
        self.assertEqual(n.tige.tolist(), [-1, 0, 0, 0, 0, 1, 1])

    def test_branches(self):
        self.assertEqual([b.tolist() for b in swc.branches(swc.lire(PETIT))], [[0, 1, 2], [2, 3], [2, 4], [0, 5, 6]])

    def test_fichiers_refuses(self):
        for texte in ("", "1 1 0 0 0 5", "1 1 0 0 0 5 -1\n2 3 0 1 0 1 9"):
            with self.assertRaises(ValueError):
                swc.lire(texte)

    def test_allegement(self):
        ligne = np.column_stack([np.linspace(0, 10, 50), np.zeros(50), np.zeros(50)])
        self.assertEqual(swc.alleger(ligne, 0.1).tolist(), [0, 49])
        coude = np.array([[0.0, 0, 0], [5, 5, 0], [10, 0, 0]])
        self.assertEqual(swc.alleger(coude, 0.1).tolist(), [0, 1, 2])

    def test_courbe_souple(self):
        points = np.array([[0.0, 0, 0], [10, 0, 0], [10, 10, 0], [20, 10, 0]])
        courbe, suivi = swc.courber(points, np.arange(4.0)[:, None])
        for p in points:
            self.assertLess(np.linalg.norm(courbe - p, axis=1).min(), 1e-9)
        self.assertTrue((np.diff(suivi[:, 0]) > 0).all())
        pas = np.diff(courbe, axis=0)
        pas /= np.linalg.norm(pas, axis=1, keepdims=True)
        self.assertGreater((pas[:-1] * pas[1:]).sum(axis=1).min(), 0.8)  # plus aucun angle vif

    def test_tronc(self):
        self.assertEqual(swc.tronc(swc.lire(PETIT)).tolist(), [5, 6])


@unittest.skipUnless(FICHIER.exists(), "fichier d'origine absent")
class VraiNeurone(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.neurone = swc.lire(FICHIER.read_text())

    def test_longueurs_de_la_fiche(self):
        total = swc.longueur_mm(self.neurone, swc.AXONE, swc.BASALE, swc.APICALE)
        self.assertAlmostEqual(total, 40.154, delta=0.05)  # valeur publiée par NeuroMorpho.Org : 40 154 µm

    def test_dendrite_apicale_en_haut(self):
        apicale = self.neurone.points[self.neurone.genre == swc.APICALE]
        self.assertGreater(apicale[:, 1].min(), 0)

    def test_adoucir_garde_les_bifurcations(self):
        doux = swc.adoucir(self.neurone)
        bouts = [b[-1] for b in swc.branches(self.neurone)]
        np.testing.assert_array_equal(doux.points[bouts], self.neurone.points[bouts])
        self.assertLess(np.linalg.norm(doux.points - self.neurone.points, axis=1).max(), 0.81)


class Formes(unittest.TestCase):
    def test_tuyau_ferme_et_oriente(self):
        t = np.linspace(0, 3, 12)
        forme = formes.tuyau(np.column_stack([np.cos(t), np.sin(t), t]) * 10, np.full(12, 0.5), t, 2, 6)
        self.assertTrue(fermee(forme))
        self.assertGreater(volume(forme), 0)

    def test_epine_fermee(self):
        forme = formes.epine(np.zeros(3), np.array([0.0, 1, 0]), np.array([1.0, 0, 0]), 1.5, 0.4, 50, 3)
        self.assertTrue(fermee(forme))
        self.assertGreater(volume(forme), 0)
        self.assertEqual(set(forme.tige), {3})

    def test_champ(self):
        champ = formes.Champ(0.5)
        champ.ajouter([-3] * 3, [3] * 3, lambda p: np.linalg.norm(p, axis=-1) - 3)
        dedans = sum(int((b < 0).sum()) for b in champ.blocs.values()) * 0.125
        self.assertAlmostEqual(dedans, 4 / 3 * np.pi * 27, delta=4)

    def test_manchons_evitent_les_bifurcations(self):
        chemin = np.linspace(0, 800, 400)
        points = np.column_stack([chemin, chemin * 0, chemin * 0])
        zones = [(s[0], s[-1]) for _, s in formes.manchons(points, chemin, [200.0, 205.0])]
        self.assertTrue(zones)
        self.assertFalse([z for z in zones if z[0] < 200 < z[1] or z[0] < 205 < z[1]])


if __name__ == "__main__":
    unittest.main()
