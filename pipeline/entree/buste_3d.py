"""Fabrique le buste dans Blender : découpe, lissage, ombre des creux, teintes, cils et sourcils.

Usage : blender -b --factory-startup --python-exit-code 3 --python buste_3d.py -- <sortie.glb> [<source.blend>]
Couleur des sommets : teinte de la peau, ombre comprise. UV : (part de la tête dans la rotation, cheveux ras).
"""
import json
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import buste  # noqa: E402
import pilosite  # noqa: E402

BAS_MM = -392.0  # sous cette hauteur, le site ne montre que l'ombre
BRAS_MM = 300.0
RAYONS = 40
VERS_BLENDER = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # l'export remet l'axe y vers le haut
MM = 0.001


def creer(nom, points, faces, donnees):
    """Un objet Blender ; « donnees » : une valeur par sommet et par nom, conservée par la subdivision."""
    maillage = bpy.data.meshes.new(nom)
    maillage.from_pydata((points @ VERS_BLENDER.T * MM).tolist(), [], faces)
    maillage.validate()
    maillage.shade_smooth()
    for cle, valeurs in donnees.items():
        maillage.attributes.new(cle, "FLOAT", "POINT").data.foreach_set("value", valeurs.astype(np.float32))
    objet = bpy.data.objects.new(nom, maillage)
    bpy.context.scene.collection.objects.link(objet)
    return objet


def lire(maillage):
    valeurs = np.empty(len(maillage.vertices) * 3, np.float32)
    maillage.vertices.foreach_get("co", valeurs)
    return valeurs.reshape(-1, 3).astype(float) @ VERS_BLENDER / MM


def lire_valeurs(maillage, cle):
    valeurs = np.empty(len(maillage.vertices), np.float32)
    maillage.attributes[cle].data.foreach_get("value", valeurs)
    return valeurs.astype(float)


def decouper(corps):
    """Garde la tête, le cou, les épaules et le haut du torse."""
    p = corps["points"]
    dedans = (p[:, 1] > BAS_MM) & (np.abs(p[:, 0]) < BRAS_MM)
    faces = [f for f in corps["groupes"]["body"] if dedans[f].all()]
    garde = np.array(sorted({i for f in faces for i in f}))
    rang = np.full(len(p), -1)
    rang[garde] = np.arange(len(garde))
    return p[garde], [[int(rang[i]) for i in f] for f in faces], garde


def subdiviser(objet):
    modif = objet.modifiers.new("finesse", "SUBSURF")
    modif.levels = modif.render_levels = 1
    maillage = bpy.data.meshes.new_from_object(objet.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    objet.modifiers.clear()
    objet.data = maillage
    return maillage


def ombre(points, normales, arbre):
    """Part du ciel visible depuis chaque point : 1 à découvert, 0 au fond d'un creux fermé."""
    k = np.arange(RAYONS) + 0.5
    haut, tour = np.sqrt(1 - k / RAYONS), k * np.pi * (3 - np.sqrt(5))
    cercle = np.stack([np.cos(tour) * np.sqrt(1 - haut**2), np.sin(tour) * np.sqrt(1 - haut**2), haut], 1)
    libre = np.zeros(len(points))
    for i, (p, n) in enumerate(zip(points, normales)):
        a = np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0))
        a /= np.linalg.norm(a)
        sens = cercle @ np.stack([a, np.cross(n, a), n])
        depart = Vector(p + n * 0.35)
        libre[i] = sum(arbre.ray_cast(depart, Vector(s), 130.0)[0] is None for s in sens) / RAYONS
    return libre


def enlever_le_dedans(maillage, libre):
    """Le fond de la bouche, des narines et des orbites ne se voit jamais."""
    cachees = [f.index for f in maillage.polygons if all(libre[i] < 0.02 for i in f.vertices)]
    bm = bmesh.new()
    bm.from_mesh(maillage)
    ancien = bm.verts.layers.int.new("ancien")  # Blender renumérote les sommets dès qu'il en supprime
    for v in bm.verts:
        v[ancien] = v.index
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in cachees], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    garde = np.array([v[ancien] for v in bm.verts])
    bm.to_mesh(maillage)
    bm.free()
    return garde, len(cachees)


def peindre(maillage, teinte, tete, ras):
    couleur = maillage.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    couleur.data.foreach_set("color", np.column_stack([teinte, np.ones(len(teinte))]).astype(np.float32).ravel())
    maillage.color_attributes.active_color = couleur
    maillage.color_attributes.render_color_index = 0
    boucles = np.empty(len(maillage.loops), np.int32)
    maillage.loops.foreach_get("vertex_index", boucles)
    uv = maillage.uv_layers.new(name="UVMap")
    uv.data.foreach_set("uv", np.column_stack([tete, 1 - ras])[boucles].astype(np.float32).ravel())  # le format glTF retourne v


def exporter(sortie):
    sortie.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=str(sortie), export_format="GLB", use_selection=True, export_yup=True, export_normals=True, export_texcoords=True,
        export_materials="NONE", export_animations=False, export_vertex_color="ACTIVE",
    )


def caler(maillage):
    """Pose la calotte sur l'ellipsoïde ; rend les points, leurs normales et la part calée."""
    p, calotte = buste.poser_sur_le_crane(lire(maillage))
    maillage.vertices.foreach_set("co", (p @ VERS_BLENDER.T * MM).astype(np.float32).ravel())
    maillage.update()
    return p, np.array([v.normal[:] for v in maillage.vertices]) @ VERS_BLENDER, calotte


def main():
    arguments = sys.argv[sys.argv.index("--") + 1:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    corps = buste.construire()
    points, faces, garde = decouper(corps)
    objet = creer("buste", points, faces, {"tete": corps["tete"][garde]})
    maillage = subdiviser(objet)
    p, normales, _ = caler(maillage)
    arbre = BVHTree.FromPolygons([Vector(x) for x in p], [list(f.vertices) for f in maillage.polygons])
    libre = ombre(p, normales, arbre)
    reste, cachees = enlever_le_dedans(maillage, libre)
    maillage.attributes.new("libre", "FLOAT", "POINT").data.foreach_set("value", libre[reste].astype(np.float32))
    maillage = subdiviser(objet)  # l'ombre, calculée une fois, suit la deuxième subdivision
    p, normales, calotte = caler(maillage)
    teinte, ras = pilosite.teinter(p, lire_valeurs(maillage, "libre"))
    peindre(maillage, teinte, lire_valeurs(maillage, "tete"), ras)
    poils = pilosite.planter(corps, arbre)
    fins = creer("poils", poils["points"], poils["faces"], {})
    peindre(fins.data, poils["teinte"], np.ones(len(poils["points"])), np.zeros(len(poils["points"])))
    exporter(Path(arguments[0]))
    if len(arguments) > 1:
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(arguments[1]).resolve()))
    print("RAPPORT " + json.dumps({
        "reglage": corps["reglage"].round(4).tolist(), "sommets": len(p), "triangles": sum(len(f.vertices) - 2 for f in maillage.polygons), "faces_cachees": cachees,
        "triangles_poils": len(poils["faces"]), "ecart_au_crane_mm": round(float(np.abs(buste.ecart_au_crane(p[calotte > 0.999])).max()), 3),
        "min_mm": p.min(0).round(1).tolist(), "max_mm": p.max(0).round(1).tolist(),
    }))


if __name__ == "__main__":
    main()
