"""Fabrique la face « machine » du Miroir, puis l'inscrit au manifeste.

- Entrée du site, dans assets/affiches : le réseau dessiné à partir de l'image du cerveau (mêmes plis, même cadrage),
  la silhouette du cerveau, et miroir.json (points et liens du réseau).
- Visite, dans essais/l3-cerveau-complet/decor : le panorama de circuits.
Le réseau est une illustration. Il ne représente aucun modèle d'IA réel.
"""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from scipy.spatial import Delaunay

RACINE = Path(__file__).resolve().parents[2]
AFFICHES = RACINE / 'assets/affiches'
DECOR = RACINE / 'essais/l3-cerveau-complet/decor'
MANIFESTE = RACINE / 'assets/manifest.json'
NUIT = (6, 13, 26)
LATITUDE_MAX = 0.36  # part de la hauteur, de part et d'autre de l'équateur : aux pôles, les pistes se déformeraient
GRAINE = 7
MAILLE = 24  # pas des pistes du circuit, en points d'image
MAILLE_PANORAMA = 16


def plus_grande(zones):
    etiquettes, n = ndimage.label(zones)
    if n == 0:
        raise ValueError('Cerveau introuvable dans l’image')
    return etiquettes == 1 + int(np.argmax(ndimage.sum(zones, etiquettes, range(1, n + 1))))


def masque(image):
    """Le cerveau est la grande tache rose au milieu d'un décor rouge."""
    a = np.asarray(image.filter(ImageFilter.GaussianBlur(2)), dtype=float)
    rose = (a[..., 0] > 72) & (a[..., 1] > 0.455 * a[..., 0])
    m = ndimage.binary_fill_holes(plus_grande(ndimage.binary_closing(rose, iterations=6)))
    coeur = plus_grande(ndimage.binary_erosion(m, iterations=24))  # coupe les ponts avec les vaisseaux du fond
    return m & ndimage.binary_dilation(coeur, iterations=27)


def placer(gris, m, ecart, rng):
    """Des points répartis dans le cerveau, plus serrés le long des plis."""
    pli = ndimage.gaussian_gradient_magnitude(gris, 3)
    pli = np.clip(pli / np.percentile(pli[m], 96), 0, 1)
    h, l = m.shape
    ys, xs = np.nonzero(m)
    libres, points = m.copy(), []
    for i in rng.permutation(len(xs)):
        x, y = int(xs[i]), int(ys[i])
        if not libres[y, x]:
            continue
        points.append((x, y))
        r = ecart * (1.25 - 0.62 * pli[y, x])
        k = int(r) + 1
        haut, gauche = max(0, y - k), max(0, x - k)
        yy, xx = np.ogrid[haut:min(h, y + k + 1), gauche:min(l, x + k + 1)]
        libres[haut:min(h, y + k + 1), gauche:min(l, x + k + 1)] &= (yy - y) ** 2 + (xx - x) ** 2 >= r * r
    return np.array(points)


def lier(points, m, longueur, rng):
    paires = sorted({tuple(sorted((int(t[a]), int(t[b])))) for t in Delaunay(points).simplices for a, b in ((0, 1), (1, 2), (0, 2))})
    def garder(a, b):
        x, y = (points[a] + points[b]) // 2
        return np.hypot(*(points[a] - points[b])) < longueur and m[y, x] and rng.random() < 0.8
    return [p for p in paires if garder(*p)]


def circuit(taille, rng, echelle, bande=(0, 1), boucle=False, maille=MAILLE, eclat=1):
    """Le fond de la face machine : des pistes de circuit, à la place des vaisseaux. « boucle » : panorama sans couture."""
    l, h = taille
    haut, bas = (int(h * v) for v in bande)
    fond = Image.new('RGB', (l * echelle, h * echelle), NUIT)
    d = ImageDraw.Draw(fond)
    sens_possibles = ((1, 0), (0, 1), (-1, 0), (0, -1))
    for _ in range(l * (bas - haut) // (maille * maille * 16)):
        x, y = (int(v) // maille * maille for v in (rng.integers(0, l), rng.integers(haut, bas)))
        chemin, sens = [(x, y)], int(rng.integers(0, 4))
        for _ in range(int(rng.integers(2, 6))):
            pas = maille * int(rng.integers(1, 8))
            x, y = x + sens_possibles[sens][0] * pas, y + sens_possibles[sens][1] * pas
            if boucle:
                y = min(max(y, haut), bas)
            chemin.append((x, y))
            sens = (sens + int(rng.choice([1, 3]))) % 4
        t = int(eclat * rng.integers(14, 34))
        for decalage in ((-l, 0, l) if boucle else (0,)):
            d.line([((a + decalage) * echelle, b * echelle) for a, b in chemin], fill=(t // 2, t + 14, t + 34), width=2 * echelle)
            for a, b in (chemin[0], chemin[-1]):
                d.ellipse([(v + s * 4) * echelle for s in (-1, 1) for v in (a + decalage, b)], outline=(t, t + 34, t + 62), width=2 * echelle)
    return fond


def dessiner(fond, points, lumiere, liens, echelle):
    calque = Image.new('RGBA', fond.size)
    d = ImageDraw.Draw(calque)
    for a, b in liens:
        d.line([*(points[a] * echelle).tolist(), *(points[b] * echelle).tolist()], fill=(80, 155, 205, 105), width=echelle)
    for (x, y), v in zip((points * echelle).tolist(), lumiere):
        r = (1.4 + 1.8 * v) * echelle
        d.ellipse((x - r, y - r, x + r, y + r), fill=(90, 150 + int(60 * v), 200 + int(55 * v), 90 + int(165 * v)))
    return Image.alpha_composite(fond.convert('RGBA'), calque).convert('RGB').resize((fond.width // echelle, fond.height // echelle), Image.LANCZOS)


def silhouette(image, m):
    """Le cerveau seul, à demi-taille : l'onde de l'entrée n'éclaire que lui, et moins au fond des plis."""
    gris = np.asarray(image.convert('L').filter(ImageFilter.GaussianBlur(2)), dtype=float)
    alpha = Image.fromarray(np.uint8(m * np.clip(gris / 150, 0, 1) * 255)).filter(ImageFilter.GaussianBlur(1))
    voile = Image.merge('RGBA', [Image.new('L', image.size, 255)] * 3 + [alpha])
    return voile.resize((image.width // 2, image.height // 2), Image.LANCZOS)


def panorama(largeur=4096):
    rng = np.random.default_rng(GRAINE)
    return circuit((largeur, largeur // 2), rng, 1, (0.5 - LATITUDE_MAX, 0.5 + LATITUDE_MAX), True, MAILLE_PANORAMA, 1.5).filter(ImageFilter.GaussianBlur(0.5))


def fiche(ident, chemin, description, statut, derive_de=None):
    contenu = chemin.read_bytes()
    return {
        'id': ident, 'fichier': chemin.relative_to(RACINE).as_posix(), **({'derive_de': derive_de} if derive_de else {}),
        'octets': len(contenu), 'sha256': hashlib.sha256(contenu).hexdigest(),
        'licence': 'SV DATCORE (forme : CC0, Edlow et al., 2019)' if derive_de else 'SV DATCORE',
        'etiquette_fidelite': 'Schematique', 'modifications': [description], 'statut': statut,
    }


def inscrire(fiches):
    """Remplace les fiches de même identifiant, garde toutes les autres."""
    manifeste = json.loads(MANIFESTE.read_text(encoding='utf-8'))
    nouveaux = {f['id'] for f in fiches}
    assets = [a for a in manifeste['assets'] if a['id'] not in nouveaux] + fiches
    MANIFESTE.write_text(json.dumps({**manifeste, 'assets': assets}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')


def preparer(image, ecart):
    rng = np.random.default_rng(GRAINE)
    m = masque(image)
    gris = np.asarray(image.convert('L').filter(ImageFilter.GaussianBlur(2)), dtype=float)
    points = placer(gris, m, ecart, rng)
    liens = lier(points, m, ecart * 2.4, rng)
    lumiere = [round(float(np.clip((gris[y, x] - 45) / 115, 0.12, 1)), 2) for x, y in points]
    face = dessiner(circuit(image.size, rng, 2), points, lumiere, liens, 2)
    ys, xs = np.nonzero(m)
    reseau = {'taille': list(image.size), 'boite': [int(v) for v in (xs.min(), ys.min(), xs.max(), ys.max())], 'points': points.tolist(), 'liens': [list(p) for p in liens]}
    return face, reseau


def principal():
    sorties, fiches = {}, []
    for cle, suffixe, ecart in (('large', '', 19), ('etroite', '-etroite', 17)):
        image = Image.open(AFFICHES / f'affiche{suffixe}.webp').convert('RGB')
        source = f'affiche-cerveau{suffixe}'
        face, sorties[cle] = preparer(image, ecart)
        face.save(AFFICHES / f'machine{suffixe}.webp', 'WEBP', quality=72, method=6)
        silhouette(image, masque(image)).save(AFFICHES / f'silhouette{suffixe}.webp', 'WEBP', quality=60, alpha_quality=70, method=6)
        fiches += [
            fiche(f'affiche-machine{suffixe}', AFFICHES / f'machine{suffixe}.webp', 'réseau dessiné sur la forme du cerveau', 'face machine de l’entrée', source),
            fiche(f'affiche-silhouette{suffixe}', AFFICHES / f'silhouette{suffixe}.webp', 'contour du cerveau dans l’image', 'limite de l’onde sur l’entrée', source),
        ]
    (AFFICHES / 'miroir.json').write_text(json.dumps(sorties, separators=(',', ':')), encoding='utf-8', newline='\n')
    fiches.append(fiche('affiche-reseau', AFFICHES / 'miroir.json', 'points et liens du réseau de l’entrée', 'signaux de la face machine de l’entrée', 'affiche-cerveau'))
    for nom, image in (('4k', panorama()), ('2k', panorama(2048))):  # chaque taille est dessinée à part : des traits nets
        image.save(DECOR / f'machine-{nom}.webp', 'WEBP', quality=62, method=6)
        fiches.append(fiche(f'decor-machine-{nom}', DECOR / f'machine-{nom}.webp', 'pistes de circuit dessinées par calcul', 'fond de la face machine'))
    inscrire(fiches)
    for f in fiches:
        print(f['fichier'], f['octets'], 'octets')


if __name__ == '__main__':
    principal()
