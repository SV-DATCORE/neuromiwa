"""Teintes de la peau, cheveux ras, sourcils et cils du buste. Repère de la scène, en millimètres."""
import numpy as np

from buste import fondu

POIL = np.array([0.055, 0.034, 0.026])  # presque noir, chaud
SOURCIL = np.array([[11.5, -26.0], [22, -21.0], [36, -17.5], [48, -19.0], [59, -26.5]])  # (x, y) du dedans vers la tempe
LARGEUR = np.array([5.5, 7.0, 6.0, 4.0, 1.2])
NOMBRE_SOURCIL, NOMBRE_CILS = 330, 62
LEVRES_Y = -114.5  # la fente de la bouche
BOUCHE = np.array([0.045, 0.014, 0.012])


def teinter(p, libre):
    """Teinte de chaque sommet (1 : peau nue) et part de cheveux ras."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    clarte = np.clip(0.10 + 0.98 * libre**0.8, 0, 1)[:, None]
    # Ligne des cheveux : haute au front, descend devant l'oreille, contourne l'oreille, s'arrête à la nuque.
    recul = fondu(-92, 20, z)
    limite = 38 - 62 * fondu(-78, -30, z) - 62 * recul
    oreille = np.maximum(fondu(1.15, 0.95, np.hypot((y + 48) / 38, (z - 4) / 21)) * fondu(70, 76, x), fondu(84, 88, x))
    ras = fondu(-8, 10, y - limite) * (1 - oreille)
    chaud = np.exp(-((x - 0) ** 2 / 300 + (y + 78) ** 2 / 260 + (z + 122) ** 2 / 500)) + 0.7 * np.exp(-((x - 88) ** 2 / 260 + (y + 45) ** 2 / 900 + (z - 8) ** 2 / 500))
    joue = np.exp(-((x - 42) ** 2 / 380 + (y + 78) ** 2 / 330 + (z + 92) ** 2 / 900))
    rouge = np.clip(0.5 * chaud + 0.35 * joue, 0, 1)[:, None]
    dx, haut = x / 25, (y - LEVRES_Y + 0.06 * x) / np.where(y > LEVRES_Y - 0.06 * x, 9.5, 12)
    levres = (fondu(1.12, 0.78, np.hypot(dx, haut)) * (z < -80))[:, None]
    teinte = (1 + rouge * np.array([0.05, -0.12, -0.13])) * (1 + levres * np.array([-0.10, -0.30, -0.20]))
    coin = np.exp(-((x - 17.5) ** 2 / 16 + (y + 43.5) ** 2 / 9)) * (z > -102)  # le coin de l'œil, au fond du creux
    return teinte * clarte * (1 - 0.6 * coin)[:, None], ras


def ruban(base, sens, travers, longueur, largeur, courbe, morceaux=2):
    """Un poil : un ruban qui s'affine, en triangles."""
    t = np.linspace(0, 1, morceaux + 1)[:, None]
    axe = base + sens * longueur * t + courbe * longueur * t**2
    demi = travers * largeur / 2 * (1 - t[:-1] ** 1.5)
    points = np.vstack([np.stack([axe[:-1] - demi, axe[:-1] + demi], 1).reshape(-1, 3), axe[-1:]])
    faces = [f for k in range(morceaux - 1) for f in ([2 * k, 2 * k + 1, 2 * k + 3], [2 * k, 2 * k + 3, 2 * k + 2])]
    return points, faces + [[2 * morceaux - 2, 2 * morceaux - 1, 2 * morceaux]]


def sourcils(arbre, hasard):
    for cote in (-1, 1):
        for _ in range(NOMBRE_SOURCIL):
            u = hasard.random() ** 0.9 * (len(SOURCIL) - 1)
            rangs = np.arange(len(SOURCIL))
            x, y = (np.interp(u, rangs, SOURCIL[:, k]) for k in (0, 1))
            v = hasard.uniform(-0.5, 0.5)
            place, normale, _, _ = arbre.ray_cast((cote * x, y + v * np.interp(u, rangs, LARGEUR), -200), (0, 0, 1), 200)
            if place is None:
                continue
            place, normale = np.array(place), np.array(normale)
            montee = np.interp(u, [0, 0.6, 1.5, 2.6, 4], [1.25, 0.75, 0.28, -0.12, -0.45]) - 0.45 * v + hasard.normal(0, 0.10)
            sens = np.array([cote * 1.0, montee, 0]) / np.hypot(1, montee)
            sens = sens - normale * (sens @ normale)
            sens = sens / np.linalg.norm(sens) + normale * 0.10
            travers = np.cross(sens, normale)
            yield place + normale * 0.15, sens, travers / np.linalg.norm(travers), hasard.uniform(5, 8.5), 0.55, -normale * 0.13


def ligne_des_cils(corps, arbre, cote):
    """La fente de l'œil fermé, du nez vers la tempe : la base donne la rangée de cils, déjà baissée avec la paupière."""
    groupe = corps["groupes"][f"helper-{cote}-eyelashes-2"]
    nuage = corps["points"][sorted({i for f in groupe for i in f})]
    centre = corps["reperes"][f"{cote}-eye"]
    x = np.abs(nuage[:, 0])
    bornes = np.linspace(x.min(), x.max(), 11)
    racines = [dans[np.argmin(np.linalg.norm(dans - centre, axis=1))] for a, b in zip(bornes[:-1], bornes[1:]) if len(dans := nuage[(x >= a - 1) & (x <= b + 1)])]
    return np.array(racines)


def cils(corps, arbre, hasard):
    for cote, signe in (("r", 1), ("l", -1)):
        ligne = ligne_des_cils(corps, arbre, cote)
        rangs = np.arange(len(ligne))
        for u in hasard.uniform(0.4, len(ligne) - 1.2, NOMBRE_CILS):
            x, y = (np.interp(u, rangs, ligne[:, k]) for k in (0, 1))
            place, normale, _, _ = arbre.ray_cast((x, y, -200), (0, 0, 1), 200)
            if place is None:
                continue
            place, part = np.array(place), u / (len(ligne) - 1)
            sens = np.array([signe * (part - 0.42) * 1.1, -0.62, -0.75]) + hasard.normal(0, 0.05, 3)
            sens /= np.linalg.norm(sens)
            travers = np.cross(sens, (0, 0, -1))
            yield place + np.array([0, 0, 0.6]), sens, travers / np.linalg.norm(travers), hasard.uniform(5, 7.5) * (0.75 + 0.35 * part), 0.4, np.array([0, 0.40, -0.10])


def fond_de_bouche(arbre):
    """Une bande sombre juste derrière les lèvres : entre elles, on ne voit jamais au travers de la tête."""
    points = []
    for x in np.linspace(-22, 22, 7):
        levres = [place[2] for y in (LEVRES_Y - 5, LEVRES_Y + 3) if (place := arbre.ray_cast((x, y, -200), (0, 0, 1), 200)[0]) is not None]
        points += [[x, LEVRES_Y - 6, max(levres) + 3.5], [x, LEVRES_Y + 4, max(levres) + 3.5]]
    return np.array(points), [f for k in range(0, 12, 2) for f in ([k, k + 1, k + 3], [k, k + 3, k + 2])]


def planter(corps, arbre):
    hasard = np.random.default_rng(20261223)
    points, faces, teintes, n = [], [], [], 0
    for poil in (*sourcils(arbre, hasard), *cils(corps, arbre, hasard)):
        p, f = ruban(*poil)
        points.append(p)
        faces.extend([[i + n for i in t] for t in f])
        teintes.append(np.tile(POIL * hasard.uniform(0.7, 1.35), (len(p), 1)))
        n += len(p)
    p, f = fond_de_bouche(arbre)
    faces.extend([[i + n for i in t] for t in f])
    return {"points": np.vstack([*points, p]), "faces": faces, "teinte": np.vstack([*teintes, np.tile(BOUCHE, (len(p), 1))])}
