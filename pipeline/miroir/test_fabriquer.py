import json
import unittest

import numpy as np
from PIL import Image

from fabriquer import AFFICHES, NUIT, masque, panorama, plus_grande, preparer, silhouette


class FaceMachine(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.image = Image.open(AFFICHES / 'affiche.webp').convert('RGB')
        cls.masque = masque(cls.image)
        cls.face, cls.reseau = preparer(cls.image, 19)

    def test_le_reseau_reste_dans_le_cerveau(self):
        for x, y in self.reseau['points']:
            self.assertTrue(self.masque[y, x])

    def test_chaque_lien_relie_deux_points_voisins(self):
        points = np.array(self.reseau['points'])
        self.assertGreater(len(self.reseau['liens']), len(points))
        for a, b in self.reseau['liens']:
            self.assertNotEqual(a, b)
            self.assertLess(np.hypot(*(points[a] - points[b])), 19 * 2.4)

    def test_meme_cadrage_et_meme_resultat_a_chaque_fois(self):
        self.assertEqual(self.face.size, self.image.size)
        self.assertEqual(preparer(self.image, 19)[1], self.reseau)

    def test_le_fichier_publie_vient_de_ce_script(self):
        publie = json.loads((AFFICHES / 'miroir.json').read_text(encoding='utf-8'))
        self.assertEqual(publie['large'], self.reseau)

    def test_la_silhouette_ne_garde_que_le_cerveau(self):
        alpha = np.asarray(silhouette(self.image, self.masque))[..., 3]
        self.assertEqual(alpha.shape, (400, 640))
        self.assertGreater(alpha[200, 320], 120)
        self.assertEqual(int(alpha[:60].max()), 0)

    def test_le_panorama_se_referme_sans_couture_et_reste_vide_aux_poles(self):
        p = np.asarray(panorama(1024), dtype=int)
        saut = np.abs(p[:, 0] - p[:, -1]).mean()
        self.assertLessEqual(saut, np.abs(np.diff(p, axis=1)).mean(axis=(0, 2)).max())  # pas pire qu'ailleurs
        self.assertLessEqual(np.abs(p[:40] - np.array(NUIT)).max(), 1)

    def test_une_image_sans_cerveau_est_refusee(self):
        with self.assertRaises(ValueError):
            plus_grande(np.zeros((10, 10), bool))


if __name__ == '__main__':
    unittest.main()
