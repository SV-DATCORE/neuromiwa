"""Étape 2 : du champ de surface au maillage complet, avec l'ombre des plis dans la couleur des sommets.

Usage : blender -b --factory-startup --python surface.py -- <champ.npz> <sortie.glb>
"""
import json
import sys
from pathlib import Path

import bpy
import numpy as np
import openvdb

SURFACE = 0.5
LISSAGE_PASSES = 3
LISSAGE_FORCE = 0.4
PROFONDEUR_CLAIRE_MM, PROFONDEUR_SOMBRE_MM = 1.0, 7.0
CLARTE_AU_FOND = 0.1
MM_EN_M = 0.001


def volume_signe(points, quads):
    """Volume enfermé, positif quand les faces regardent vers l'extérieur."""
    a, b, c, d = (points[quads[:, i]] for i in range(4))
    return float(np.einsum("ij,ij->i", a, np.cross(b - a, c - a) + np.cross(c - a, d - a)).sum()) / 6


def points_lisses(objet):
    """Sommets en mm après le lissage : ce que contient vraiment le fichier exporté."""
    maillage = objet.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    valeurs = np.empty(len(maillage.vertices) * 3, np.float32)
    maillage.vertices.foreach_get("co", valeurs)
    return valeurs.reshape(-1, 3).astype(np.float64) / MM_EN_M


def mailler(champ):
    """Points et quadrilatères de la surface, faces tournées vers l'extérieur."""
    grille = openvdb.FloatGrid()
    valeurs = champ.astype(np.float32)
    valeurs /= 255
    grille.copyFromArray(valeurs)
    points, quads = grille.convertToQuads(isovalue=SURFACE)
    points, quads = np.asarray(points, np.float64), np.asarray(quads, np.int64)
    if len(quads) == 0:
        raise SystemExit("Aucune surface trouvée dans le champ")
    return points, (quads[:, ::-1] if volume_signe(points, quads) < 0 else quads)


def lire_profondeur(profondeur, pas, points):
    """Profondeur du pli à chaque sommet, au point le plus proche."""
    indices = np.clip(np.round(points / pas).astype(int), 0, np.array(profondeur.shape) - 1)
    return profondeur[tuple(indices.T)].astype(np.float32)


def creer_objet(points, quads, clarte, nom="cerveau"):
    maillage = bpy.data.meshes.new(nom)
    maillage.vertices.add(len(points))
    maillage.vertices.foreach_set("co", points.astype(np.float32).ravel())
    maillage.loops.add(quads.size)
    maillage.loops.foreach_set("vertex_index", quads.astype(np.int32).ravel())
    maillage.polygons.add(len(quads))
    maillage.polygons.foreach_set("loop_start", np.arange(0, quads.size, 4, dtype=np.int32))
    maillage.update(calc_edges=True)
    if maillage.validate():
        print("Attention : des faces invalides ont été corrigées")
    maillage.polygons.foreach_set("use_smooth", np.ones(len(maillage.polygons), bool))
    couleur = maillage.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    couleur.data.foreach_set("color", np.column_stack([clarte, clarte, clarte, np.ones_like(clarte)]).astype(np.float32).ravel())
    maillage.color_attributes.active_color = couleur
    maillage.color_attributes.render_color_index = 0
    objet = bpy.data.objects.new(nom, maillage)
    bpy.context.scene.collection.objects.link(objet)
    lissage = objet.modifiers.new("lissage", "SMOOTH")
    lissage.factor, lissage.iterations = LISSAGE_FORCE, LISSAGE_PASSES
    return objet


def clarte_des_plis(profondeur):
    """1 en surface, sombre au fond des plis."""
    part = np.clip((profondeur - PROFONDEUR_CLAIRE_MM) / (PROFONDEUR_SOMBRE_MM - PROFONDEUR_CLAIRE_MM), 0, 1)
    return 1 - (1 - CLARTE_AU_FOND) * np.sqrt(part)


def exporter(sortie, **options):
    """Écrit les objets sélectionnés, lissage appliqué, dans le repère du web (Y en haut, mètres)."""
    sortie.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(sortie), export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
        export_normals=True, export_texcoords=False, export_materials="NONE", export_animations=False,
        export_vertex_color="ACTIVE", **options,
    )


def main():
    source, sortie = (Path(a) for a in sys.argv[sys.argv.index("--") + 1:][:2])
    donnees = np.load(source)
    affine = donnees["affine"]
    points, quads = mailler(donnees["champ"])
    profondeur = lire_profondeur(donnees["profondeur"], int(donnees["pas_profondeur"]), points)
    clarte = clarte_des_plis(profondeur)
    en_mm = points @ affine[:3, :3].T + affine[:3, 3]
    if np.linalg.det(affine[:3, :3]) < 0:
        quads = quads[:, ::-1]
    centre = (en_mm.min(axis=0) + en_mm.max(axis=0)) / 2

    bpy.ops.wm.read_factory_settings(use_empty=True)
    objet = creer_objet((en_mm - centre) * MM_EN_M, quads, clarte)
    objet.select_set(True)
    bpy.context.view_layer.objects.active = objet
    finaux = points_lisses(objet)
    exporter(sortie)
    print("RAPPORT " + json.dumps({
        "sommets": len(points),
        "triangles": len(quads) * 2,
        "volume_cm3": round(volume_signe(finaux, quads) / 1000, 1),
        "dimensions_mm": [round(float(x), 1) for x in np.ptp(finaux, axis=0)],
        "centre_mm": [round(float(x), 2) for x in centre],
    }))


if __name__ == "__main__":
    main()
