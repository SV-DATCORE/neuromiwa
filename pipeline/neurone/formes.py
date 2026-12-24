"""Les formes tirées du tracé : surface continue des dendrites (champ de distance), tuyaux, épines, gaine.

Calculs purs, avec numpy seul. Longueurs en micromètres. Chaque forme rend des points, des faces et, pour chaque
point, ses réglages : distance au corps cellulaire, grande branche et rayon.
"""
from dataclasses import dataclass

import numpy as np

CASE = 32  # côté d'un bloc du champ, en points


@dataclass(frozen=True)
class Forme:
    points: np.ndarray  # (n, 3)
    faces: np.ndarray  # (m, 3)
    chemin: np.ndarray
    tige: np.ndarray
    rayon: np.ndarray


def assembler(formes):
    formes = [f for f in formes if len(f.points)]
    departs = np.cumsum([0, *(len(f.points) for f in formes[:-1])])
    return Forme(
        np.vstack([f.points for f in formes]), np.vstack([f.faces + d for f, d in zip(formes, departs)]),
        *(np.concatenate([getattr(f, nom) for f in formes]) for nom in ("chemin", "tige", "rayon")),
    )


def distance_cone(places, a, b, ra, rb):
    """Distance à un segment dont le rayon passe de ra à rb ; négative dedans."""
    axe = b - a
    part = np.clip((places - a) @ axe / max(axe @ axe, 1e-12), 0, 1)
    return np.linalg.norm(places - a - part[..., None] * axe, axis=-1) - (ra + (rb - ra) * part)


def fondre(a, b, largeur):
    """Union douce de deux distances : la jonction s'arrondit sur « largeur »."""
    melange = np.clip(0.5 + 0.5 * (b - a) / largeur, 0, 1)
    return b + (a - b) * melange - largeur * melange * (1 - melange)


class Champ:
    """Champ de distance creux : seuls les blocs proches de la surface existent."""

    def __init__(self, pas, bande=3):
        self.pas, self.bande, self.blocs = pas, bande * pas, {}

    def ajouter(self, bas, haut, distance):
        """« distance » est calculée dans la boîte [bas, haut], puis réunie au reste."""
        premier = np.floor((np.asarray(bas) - self.bande) / self.pas).astype(int)
        dernier = np.ceil((np.asarray(haut) + self.bande) / self.pas).astype(int)
        for cle in np.ndindex(*(dernier // CASE - premier // CASE + 1)):
            cle = tuple(np.array(cle) + premier // CASE)
            origine = np.array(cle) * CASE
            de, a = np.maximum(premier - origine, 0), np.minimum(dernier - origine + 1, CASE)
            zone = tuple(slice(i, j) for i, j in zip(de, a))
            places = np.stack(np.meshgrid(*(np.arange(i, j) for i, j in zip(de, a)), indexing="ij"), -1) + origine
            bloc = self.blocs.get(cle)
            if bloc is None:
                bloc = self.blocs[cle] = np.full((CASE,) * 3, self.bande, np.float32)
            bloc[zone] = np.minimum(bloc[zone], np.clip(distance(places * self.pas), -self.bande, self.bande))


def repere(tangentes):
    """Deux directions en travers du trajet, transportées sans torsion."""
    depart = np.cross(tangentes[0], [0.0, 0, 1] if abs(tangentes[0][2]) < 0.9 else [1.0, 0, 0])
    travers = [depart / np.linalg.norm(depart)]
    for t in tangentes[1:]:
        u = travers[-1] - t * (travers[-1] @ t)
        travers.append(u / max(np.linalg.norm(u), 1e-9))
    travers = np.array(travers)
    return travers, np.cross(tangentes, travers)


def tuyau(points, rayons, chemin, tige, cotes):
    """Un tuyau fermé aux deux bouts. Les faces regardent vers l'extérieur."""
    utiles = np.concatenate([[True], np.linalg.norm(np.diff(points, axis=0), axis=1) > 1e-6])
    points, rayons, chemin = points[utiles], rayons[utiles], chemin[utiles]
    n = len(points)
    if n < 2:
        return Forme(np.zeros((0, 3)), np.zeros((0, 3), int), *(np.zeros(0),) * 3)
    tangentes = np.gradient(points, axis=0)
    tangentes /= np.maximum(np.linalg.norm(tangentes, axis=1, keepdims=True), 1e-9)
    u, v = repere(tangentes)
    angles = np.arange(cotes) * 2 * np.pi / cotes
    anneaux = points[:, None] + rayons[:, None, None] * (np.cos(angles)[None, :, None] * u[:, None] + np.sin(angles)[None, :, None] * v[:, None])
    i, j = np.meshgrid(np.arange(n - 1), np.arange(cotes), indexing="ij")
    a, b = (i * cotes + j).ravel(), (i * cotes + (j + 1) % cotes).ravel()
    murs = np.vstack([np.column_stack([a, b, b + cotes]), np.column_stack([a, b + cotes, a + cotes])])
    tour, suivant = np.arange(cotes), (np.arange(cotes) + 1) % cotes
    fin = (n - 1) * cotes
    bouts = np.vstack([np.column_stack([np.full(cotes, n * cotes), suivant, tour]), np.column_stack([np.full(cotes, n * cotes + 1), fin + tour, fin + suivant])])
    etaler = lambda valeurs: np.concatenate([np.repeat(valeurs, cotes), valeurs[[0, -1]]])  # noqa: E731
    pointes = np.vstack([points[0] - tangentes[0] * rayons[0] * 0.6, points[-1] + tangentes[-1] * rayons[-1] * 0.6])
    return Forme(np.vstack([anneaux.reshape(-1, 3), pointes]), np.vstack([murs, bouts]), etaler(chemin), np.full(n * cotes + 2, tige), etaler(rayons))


def boule(centre, rayon, chemin, tige):
    """Un petit icosaèdre : le corps d'un neurone lointain."""
    o = (1 + 5 ** 0.5) / 2
    sommets = np.array([[-1, o, 0], [1, o, 0], [-1, -o, 0], [1, -o, 0], [0, -1, o], [0, 1, o], [0, -1, -o], [0, 1, -o], [o, 0, -1], [o, 0, 1], [-o, 0, -1], [-o, 0, 1]])
    faces = np.array([[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
                      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]])
    points = centre + sommets / np.hypot(1, o) * rayon
    return Forme(points, faces, np.full(12, chemin), np.full(12, tige), np.full(12, rayon))


def epine(axe, sens, travers, longueur, tete, chemin, tige):
    """Une épine d'un seul tenant : un pied dans la dendrite, un col fin qui se courbe, une tête ronde. Dessin schématique."""
    part = np.array([0, 0.5, 0.74, 0.9, 1.0])
    points = axe + sens * (part * longueur)[:, None] + travers * (0.22 * longueur * part ** 2)[:, None]
    rayons = np.array([0.26, 0.13, tete * 0.62, tete, tete * 0.66])
    return tuyau(points, rayons, np.full(5, chemin), tige, 4)


def manchons(points, chemin, coupures, debut=45.0, fin=700.0, pas=85.0, ecart=3.5, minimum=14.0):
    """Où poser la gaine sur l'axone : des manchons séparés par des interruptions, jamais sur une bifurcation."""
    bornes = sorted({debut, fin, *(c for c in coupures if debut < c < fin)})
    zones = []
    for a, b in zip(bornes[:-1], bornes[1:]):
        nombre = max(1, round((b - a) / pas))
        cotes = np.linspace(a, b, nombre + 1)
        zones += [(x + ecart / 2, y - ecart / 2) for x, y in zip(cotes[:-1], cotes[1:]) if y - x - ecart > minimum]
    return [(np.column_stack([np.interp(s, chemin, points[:, k]) for k in range(3)]), s)
            for s in (np.linspace(a, b, max(5, int((b - a) / 3))) for a, b in zones)]
