"""Fabrique le neurone du site avec Blender : corps et dendrites en une seule peau, épines, axone, gaine, voisin léger.

Usage : blender -b --factory-startup --python-exit-code 3 --python neurone_3d.py -- <neurone.swc> <dossier> <leger|fin>
Rend le fichier brut du niveau demandé, en millimètres, et ses mesures. Le chemin, la branche et le rayon voyagent avec
chaque sommet : le site s'en sert pour faire avancer l'onde.
"""
import json
import sys
from pathlib import Path

import bpy
import numpy as np
import openvdb
from mathutils import Vector, kdtree, noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
import formes  # noqa: E402
import swc  # noqa: E402

PAS = 0.3  # µm, finesse du champ
RAYON_MIN_DENDRITE, RAYON_MIN_AXONE = 0.42, 0.24  # plus fin, un prolongement disparaît à l'écran
CHEMIN_MAX = 2000.0  # µm : 1 dans le fichier
TIGES_MAX = 16
RAYON_MAX = 5.0
CONE = 16.0  # µm : longueur sur laquelle le corps s'étire vers chaque branche
GRAINE = 20261223
NIVEAUX = {
    "leger": {"corps": 52_000, "epines": 1_600, "axone": (0.45, 3), "gaine": 7},
    "fin": {"corps": 150_000, "epines": 5_200, "axone": (0.15, 5), "gaine": 12},
}


def traits(neurone, finesse, rayon_min, *genres):
    """Un trajet souple par prolongement : points, rayons, chemin, branche, et le rang de son dernier point."""
    for suite in swc.branches(neurone):
        if neurone.genre[suite[-1]] not in genres:
            continue
        points, reglages = neurone.points[suite].copy(), np.column_stack([np.maximum(neurone.rayons[suite], rayon_min), neurone.chemin[suite]])
        if neurone.genre[suite[0]] == swc.SOMA:  # il part de l'intérieur du corps cellulaire, déjà à son propre calibre
            points[0], reglages[0, 0] = points[1] * 0.55, reglages[1, 0]
        gardes = swc.alleger(points, 0.8)
        points, reglages = swc.courber(points[gardes], reglages[gardes])
        gardes = swc.alleger(points, finesse)
        yield points[gardes], reglages[gardes, 0], reglages[gardes, 1], neurone.tige[suite[-1]], suite[-1]


def peau(neurone):
    """Le corps cellulaire et ses dendrites, réunis dans un seul champ : aucune jonction visible."""
    champ = formes.Champ(PAS)
    departs = [i for i, p in enumerate(neurone.parent) if p >= 0 and neurone.genre[p] == swc.SOMA and neurone.genre[i] != swc.SOMA]
    rayon = float(neurone.rayons[0])
    cones = []
    for i in departs:
        bout = i
        while neurone.chemin[bout] < CONE and (suivants := np.flatnonzero(neurone.parent == bout)).size:
            bout = suivants[0]
        cones.append((neurone.points[bout], max(neurone.rayons[bout], RAYON_MIN_DENDRITE), 0.62 if neurone.genre[i] == swc.APICALE else 0.42))

    def corps(p):
        distance = np.linalg.norm(p * [1.08, 0.94, 1.12], axis=-1) - rayon * 0.92
        for bout, r, large in cones:
            distance = formes.fondre(distance, formes.distance_cone(p, bout * 0.12, bout, rayon * large, r), 3.2)
        return distance

    etendue = np.abs([bout for bout, _, _ in cones]).max(axis=0) + rayon
    champ.ajouter(-etendue, etendue, corps)
    for p, r, *_ in traits(neurone, 0.06, RAYON_MIN_DENDRITE, swc.BASALE, swc.APICALE):
        for a, b, ra, rb in zip(p[:-1], p[1:], r[:-1], r[1:]):
            large = max(ra, rb)
            champ.ajouter(np.minimum(a, b) - large, np.maximum(a, b) + large, lambda q, s=(a, b, ra, rb): formes.distance_cone(q, *s))
    grille = openvdb.FloatGrid(champ.bande)
    for cle, bloc in champ.blocs.items():
        grille.copyFromArray(bloc, ijk=tuple(c * formes.CASE for c in cle))
    points, quads = grille.convertToQuads(isovalue=0)
    return np.asarray(points, float) * PAS, np.asarray(quads, np.int64)


def vers_blender(points):
    return np.column_stack([points[:, 0], -points[:, 2], points[:, 1]]) / 1000  # Z en haut dans Blender, millimètres


def poser(nom, points, faces, reglages=None):
    maillage = bpy.data.meshes.new(nom)
    cotes = faces.shape[1]
    maillage.vertices.add(len(points))
    maillage.vertices.foreach_set("co", vers_blender(points).astype(np.float32).ravel())
    maillage.loops.add(faces.size)
    maillage.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
    maillage.polygons.add(len(faces))
    maillage.polygons.foreach_set("loop_start", np.arange(0, faces.size, cotes, dtype=np.int32))
    maillage.update(calc_edges=True)
    maillage.validate()
    maillage.polygons.foreach_set("use_smooth", np.ones(len(maillage.polygons), bool))
    objet = bpy.data.objects.new(nom, maillage)
    bpy.context.scene.collection.objects.link(objet)
    if reglages is not None:
        regler(objet, *reglages)
    return objet


def lire_points(objet):
    valeurs = np.empty(len(objet.data.vertices) * 3, np.float32)
    objet.data.vertices.foreach_get("co", valeurs)
    x, y, z = valeurs.reshape(-1, 3).T.astype(float) * 1000
    return np.column_stack([x, z, -y])


def regler(objet, chemin, tige, rayon):
    """Texture : chemin et branche. Couleur : teinte, rayon."""
    maillage = objet.data
    indices = np.empty(len(maillage.loops), np.int32)
    maillage.loops.foreach_get("vertex_index", indices)
    u, v = np.clip(chemin / CHEMIN_MAX, 0, 1), (np.maximum(tige, 0) + 0.5) / TIGES_MAX
    carte = maillage.uv_layers.new(name="UVMap")
    carte.data.foreach_set("uv", np.column_stack([u, 1 - v])[indices].astype(np.float32).ravel())  # l'export retourne v
    teinte = np.array([0.5 + 0.5 * noise.noise(Vector(p / 5.0)) for p in lire_points(objet)])
    couleur = maillage.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    couleur.data.foreach_set("color", np.column_stack([teinte, np.clip(rayon / RAYON_MAX, 0, 1), teinte * 0, teinte * 0 + 1]).astype(np.float32).ravel())
    maillage.color_attributes.active_color = couleur
    maillage.color_attributes.render_color_index = 0


def modifier(objet, nom, genre, **reglages):
    outil = objet.modifiers.new(nom, genre)
    for cle, valeur in reglages.items():
        setattr(outil, cle, valeur)
    bpy.context.view_layer.objects.active = objet
    bpy.ops.object.modifier_apply(modifier=nom)


def sculpter(objet):
    """Une membrane vivante n'est pas lisse : de légères bosses, plus fortes sur le corps cellulaire."""
    points = lire_points(objet)
    normales = np.empty(len(objet.data.vertices) * 3, np.float32)
    objet.data.vertices.foreach_get("normal", normales)
    x, y, z = normales.reshape(-1, 3).T
    normales = np.column_stack([x, z, -y])
    pres = np.exp(-np.linalg.norm(points, axis=1) / 14)
    bosses = np.array([noise.fractal(Vector(p / 3.4), 1.0, 2.0, 3) for p in points])
    fines = np.array([noise.noise(Vector(p / 1.1)) for p in points])
    points += normales * (bosses * 0.5 * pres + fines * (0.05 + 0.07 * pres))[:, None]
    objet.data.vertices.foreach_set("co", vers_blender(points).astype(np.float32).ravel())
    objet.data.update()


def repere_du_trace(neurone):
    """Le point du tracé le plus proche, pour rendre à chaque sommet son chemin, sa branche et son rayon."""
    lieux, donnees = [], []
    for points, rayons, chemin, tige, _ in traits(neurone, 0.06, RAYON_MIN_DENDRITE, swc.BASALE, swc.APICALE):
        for i in range(1, len(points)):
            for part in np.linspace(0, 1, max(2, int(np.linalg.norm(points[i] - points[i - 1]) / 0.5) + 1)):
                lieux.append(points[i - 1] + (points[i] - points[i - 1]) * part)
                donnees.append((chemin[i - 1] + (chemin[i] - chemin[i - 1]) * part, tige, rayons[i]))
    arbre = kdtree.KDTree(len(lieux))
    for rang, lieu in enumerate(lieux):
        arbre.insert(lieu, rang)
    arbre.balance()
    donnees = np.array(donnees)

    def lire(points):
        trouves = np.array([arbre.find(p)[1] for p in points])
        chemin, tige, rayon = donnees[trouves].T
        distance = np.linalg.norm(points, axis=1)
        return np.where(distance < CONE, np.minimum(chemin, distance), chemin), tige, np.maximum(np.where(distance < 9, RAYON_MAX, rayon), RAYON_MIN_DENDRITE)
    return lire


def epines(neurone, nombre):
    """Des épines posées au hasard sur les dendrites, loin du corps. Leur place et leur taille sont dessinées."""
    hasard = np.random.default_rng(GRAINE)
    lieux = []
    for points, rayons, chemin, tige, _ in traits(neurone, 0.06, RAYON_MIN_DENDRITE, swc.BASALE, swc.APICALE):
        lieux += [(points[i - 1], points[i], rayons[i], chemin[i], tige) for i in range(1, len(points)) if chemin[i - 1] > 28]
    longueurs = np.array([np.linalg.norm(b - a) for a, b, *_ in lieux])
    rendu = []
    for rang in hasard.choice(len(lieux), nombre, p=longueurs / longueurs.sum()):
        a, b, rayon, chemin, tige = lieux[rang]
        axe = (b - a) / longueurs[rang]
        travers = np.cross(axe, hasard.normal(size=3))
        travers /= max(np.linalg.norm(travers), 1e-9)
        sens = travers + axe * hasard.uniform(-0.4, 0.4)
        rendu.append(formes.epine(a + (b - a) * hasard.random(), sens / np.linalg.norm(sens), axe * hasard.choice([-1, 1]),
                                  rayon + hasard.uniform(0.7, 1.7), hasard.uniform(0.24, 0.48), chemin, tige))
    return formes.assembler(rendu)


def axone(neurone, tolerance, cotes):
    enfants = np.bincount(neurone.parent[neurone.parent >= 0], minlength=len(neurone.parent))
    tuyaux = []
    for points, rayons, chemin, tige, bout in traits(neurone, tolerance, RAYON_MIN_AXONE, swc.AXONE):
        if enfants[bout] == 0 and len(points) > 2:
            rayons[-1] = max(rayons[-1] * 1.5, 0.55)  # le bout se renfle : c'est là que se forme un contact
        tuyaux.append(formes.tuyau(points, rayons, chemin, tige, cotes))
    return formes.assembler(tuyaux)


def gaine(neurone, cotes):
    enfants = np.bincount(neurone.parent[(neurone.parent >= 0) & (neurone.genre == swc.AXONE)], minlength=len(neurone.parent))
    principal = swc.tronc(neurone)
    coupures = [neurone.chemin[i] for i in principal if enfants[i] > 1]
    morceaux = []
    gardes = principal[swc.alleger(neurone.points[principal], 0.8)]
    trajet, suivi = swc.courber(neurone.points[gardes], neurone.chemin[gardes][:, None])
    for points, chemin in formes.manchons(trajet, suivi[:, 0], coupures):
        part = np.linspace(-1, 1, len(points))
        rayons = 0.55 + 0.75 * (1 - np.abs(part) ** 14)
        morceaux.append(formes.tuyau(points, rayons, chemin, neurone.tige[principal[0]], cotes))
    return formes.assembler(morceaux), len(morceaux)


def voisin(neurone):
    """Une copie très légère, pour la forêt de neurones du fond."""
    tuyaux = [formes.boule(np.zeros(3), neurone.rayons[0], 0, 0)]
    for suite in swc.branches(neurone):
        longue = neurone.chemin[suite[-1]] - neurone.chemin[suite[0]] > 45 or neurone.chemin[suite[-1]] < 200
        if neurone.genre[suite[-1]] in (swc.BASALE, swc.APICALE) and longue:
            garde = suite[swc.alleger(neurone.points[suite], 3.0)]
            tuyaux.append(formes.tuyau(neurone.points[garde], np.maximum(neurone.rayons[garde], 0.6), neurone.chemin[garde], neurone.tige[suite[-1]], 3))
    return formes.assembler(tuyaux)


def exporter(sortie):
    bpy.ops.export_scene.gltf(
        filepath=str(sortie), export_format="GLB", export_apply=True, export_yup=True, export_normals=True, export_texcoords=True,
        export_materials="NONE", export_animations=False, export_vertex_color="ACTIVE",
    )


def main():
    source, dossier, nom = sys.argv[sys.argv.index("--") + 1:][:3]
    source, dossier, niveau = Path(source), Path(dossier), NIVEAUX[nom]
    dossier.mkdir(parents=True, exist_ok=True)
    brut = swc.lire(source.read_text())
    neurone = swc.adoucir(brut)
    points, quads = peau(neurone)
    lire_trace = repere_du_trace(neurone)
    rapport = {
        "dendrites_mm": round(swc.longueur_mm(brut, swc.BASALE, swc.APICALE), 1), "axone_mm": round(swc.longueur_mm(brut, swc.AXONE), 1),
        "chemin_max_um": round(float(brut.chemin.max())), "tiges": int(brut.tige.max()) + 1, "tige_axone": int(brut.tige[brut.genre == swc.AXONE][0]),
        "hauteur_um": round(float(np.ptp(brut.points[:, 1]))), "largeur_um": round(float(np.ptp(brut.points[:, 0]))), "champ_quads": len(quads),
    }
    bpy.ops.wm.read_factory_settings(use_empty=True)
    corps = poser("corps", points, quads)
    bpy.context.view_layer.objects.active = corps
    modifier(corps, "lissage", "SMOOTH", factor=0.35, iterations=2)
    modifier(corps, "allegement", "DECIMATE", ratio=niveau["corps"] / (len(quads) * 2))
    sculpter(corps)
    regler(corps, *lire_trace(lire_points(corps)))
    manchon, combien = gaine(neurone, niveau["gaine"])
    for piece, forme in {"epines": epines(neurone, niveau["epines"]), "axone": axone(neurone, *niveau["axone"]), "gaine": manchon, "voisin": voisin(neurone)}.items():
        poser(piece, forme.points, forme.faces, (forme.chemin, forme.tige, forme.rayon))
    for objet in bpy.data.objects:
        objet.select_set(True)
    exporter(dossier / f"neurone-{nom}-brut.glb")
    rapport["triangles"] = {o.name: sum(len(f.vertices) - 2 for f in o.data.polygons) for o in bpy.data.objects}
    rapport["manchons"] = combien
    (dossier / f"mesures-{nom}.json").write_text(json.dumps(rapport, indent=1), encoding="utf-8")
    print("RAPPORT " + json.dumps(rapport))


if __name__ == "__main__":
    main()
