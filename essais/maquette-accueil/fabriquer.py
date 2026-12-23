"""Fabrique la face « machine » de la maquette à partir de l'image du cerveau : mêmes plis, même cadrage."""
import base64, io, json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from scipy.spatial import Delaunay

RACINE = Path(__file__).resolve().parents[2]
ICI = Path(__file__).resolve().parent
rng = np.random.default_rng(7)


def masque(image):
    """Le cerveau est la grande tache claire et rose au milieu de l'image."""
    a = np.asarray(image.filter(ImageFilter.GaussianBlur(2)), dtype=float)
    clair = (a[..., 0] > 72) & (a[..., 1] > 0.455 * a[..., 0])  # rose, pas rouge
    etiquettes, n = ndimage.label(ndimage.binary_closing(clair, iterations=6))
    tailles = ndimage.sum(clair, etiquettes, range(1, n + 1))
    m = ndimage.binary_fill_holes(etiquettes == 1 + int(np.argmax(tailles)))
    coeur = ndimage.binary_erosion(m, iterations=24)  # coupe les ponts avec les vaisseaux du fond
    etiquettes, n = ndimage.label(coeur)
    coeur = etiquettes == 1 + int(np.argmax(ndimage.sum(coeur, etiquettes, range(1, n + 1))))
    return m & ndimage.binary_dilation(coeur, iterations=27)


def noeuds(image, m, ecart):
    """Des points répartis dans le cerveau, plus serrés le long des plis."""
    gris = np.asarray(image.convert('L').filter(ImageFilter.GaussianBlur(2)), dtype=float)
    pli = ndimage.gaussian_gradient_magnitude(gris, 3)
    pli = np.clip(pli / np.percentile(pli[m], 96), 0, 1)
    ys, xs = np.nonzero(m)
    libres, points = np.ones(m.shape, bool), []
    for i in rng.permutation(len(xs))[:60000]:
        x, y = xs[i], ys[i]
        if not libres[y, x]:
            continue
        r = ecart * (1.25 - 0.62 * pli[y, x])
        points.append((x, y))
        yy, xx = np.ogrid[max(0, y - int(r)):y + int(r) + 1, max(0, x - int(r)):x + int(r) + 1]
        zone = libres[max(0, y - int(r)):y + int(r) + 1, max(0, x - int(r)):x + int(r) + 1]
        zone[((yy - y) ** 2 + (xx - x) ** 2)[:zone.shape[0], :zone.shape[1]] < r * r] = False
    return np.array(points), gris


def liens(points, m, longueur):
    paires = {tuple(sorted((int(t[a]), int(t[b])))) for t in Delaunay(points).simplices for a, b in ((0, 1), (1, 2), (0, 2))}
    garde = []
    for a, b in sorted(paires):
        milieu = (points[a] + points[b]) // 2
        if np.hypot(*(points[a] - points[b])) < longueur and m[milieu[1], milieu[0]] and rng.random() < 0.8:
            garde.append((a, b))
    return garde


def circuit(taille):
    """Le fond de la face machine : des pistes de circuit, à la place des vaisseaux."""
    l, h = taille
    fond = Image.new('RGB', taille, (6, 13, 26))
    d = ImageDraw.Draw(fond)
    for _ in range(l * h // 9000):
        x, y = (int(v) // 24 * 24 for v in (rng.integers(0, l), rng.integers(0, h)))
        chemin, sens = [(x, y)], int(rng.integers(0, 4))
        for _ in range(int(rng.integers(2, 6))):
            pas = 24 * int(rng.integers(1, 8))
            dx, dy = ((pas, 0), (0, pas), (-pas, 0), (0, -pas))[sens]
            x, y = x + dx, y + dy
            chemin.append((x, y))
            sens = (sens + int(rng.choice([1, 3]))) % 4
        teinte = int(rng.integers(14, 34))
        d.line(chemin, fill=(teinte // 2, teinte + 14, teinte + 34), width=2)
        for px, py in (chemin[0], chemin[-1]):
            d.ellipse((px - 4, py - 4, px + 4, py + 4), outline=(teinte, teinte + 34, teinte + 62), width=2)
    return fond


def uri(image, qualite=80, **options):
    b = io.BytesIO()
    image.save(b, 'WEBP', quality=qualite, **options)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()


def preparer(nom, ecart):
    image = Image.open(RACINE / 'assets/affiches' / nom).convert('RGB')
    m = masque(image)
    points, gris = noeuds(image, m, ecart)
    lumiere = [round(float(np.clip((gris[y, x] - 45) / 115, 0.12, 1)), 2) for x, y in points]
    alpha = Image.fromarray(np.uint8(m * np.clip(gris / 150, 0, 1) * 255)).filter(ImageFilter.GaussianBlur(1))
    voile = Image.merge('RGBA', [Image.new('L', image.size, 255)] * 3 + [alpha])
    ys, xs = np.nonzero(m)
    print(nom, image.size, 'cerveau', xs.min(), ys.min(), xs.max(), ys.max(), len(points), 'noeuds', file=sys.stderr)
    return {'taille': image.size, 'chair': uri(image, 84), 'machine': uri(circuit(image.size), 70), 'masque': uri(voile.resize((image.width // 2, image.height // 2)), 60),
            'boite': [int(v) for v in (xs.min(), ys.min(), xs.max(), ys.max())], 'points': [[int(x), int(y), l] for (x, y), l in zip(points, lumiere)], 'liens': liens(points, m, ecart * 2.4)}


donnees = {'large': preparer('affiche.webp', 19), 'etroite': preparer('affiche-etroite.webp', 17)}
page = (ICI / 'modele.html').read_text(encoding='utf-8').replace('/*DONNEES*/null', json.dumps(donnees, separators=(',', ':')))
(ICI / 'index.html').write_text(page, encoding='utf-8', newline='\n')
print(len(page) // 1024, 'Ko', file=sys.stderr)
