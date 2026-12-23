"""Le résultat gardé du réseau ne doit jamais servir pour une autre image."""
from types import SimpleNamespace

import numpy as np
import pytest

import decouper


@pytest.fixture
def appels(monkeypatch):
    faits = []

    def calcul(poids, image):
        faits.append(1)
        return np.full((2, 4, 4, 4), 0.3337, np.float32)

    monkeypatch.setattr(decouper.reseau, "lire_poids", lambda chemin: {})
    monkeypatch.setattr(decouper.reseau, "probabilites_symetriques", calcul)
    monkeypatch.setattr(decouper, "p", SimpleNamespace(reduire=reduire, nettoyer=nettoyer))
    return faits


def reduire(image):
    return SimpleNamespace(image=image)


def nettoyer(brutes, reduite):
    return brutes


def test_le_resultat_garde_sert_seulement_pour_les_memes_donnees(tmp_path, appels):
    poids, fichier = tmp_path / "poids.h5", tmp_path / "cartes.npz"
    poids.write_bytes(b"un")
    image = np.zeros((4, 4, 4), np.float32)
    premier = decouper.cartes_du_reseau(image, poids, fichier, False)
    relu = decouper.cartes_du_reseau(image, poids, fichier, False)
    assert len(appels) == 1 and np.array_equal(premier, relu) and np.allclose(relu, 0.3337, atol=0.002)
    decouper.cartes_du_reseau(image + 1, poids, fichier, False)
    assert len(appels) == 2
    poids.write_bytes(b"deux")
    decouper.cartes_du_reseau(image + 1, poids, fichier, False)
    assert len(appels) == 3
    decouper.cartes_du_reseau(image + 1, poids, fichier, True)
    assert len(appels) == 4


def test_la_carte_de_proximite_est_negative_dedans():
    grille = np.stack(np.meshgrid(*[np.arange(64)] * 3, indexing="ij")) - 32
    champ = (np.linalg.norm(grille, axis=0) < 20).astype(np.float32)
    distance, origine = decouper.carte_de_proximite(champ, np.eye(4), 1.0)
    centre = tuple(np.round((32 - origine) / decouper.PAS_PROXIMITE_MM).astype(int))
    assert distance[centre] < -12 and distance[0, 0, 0] > 20
