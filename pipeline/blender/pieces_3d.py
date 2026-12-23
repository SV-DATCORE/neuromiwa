"""Étape 2 bis : des pièces découpées à un seul fichier 3D, un objet nommé par structure.

Usage : blender -b --factory-startup --python-exit-code 3 --python pieces_3d.py -- <pieces.npz> <pieces.json> <sortie.glb>
"""
import json
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import surface as s  # noqa: E402

LISSAGE_INTERNE = 10  # la carte de probabilités vient d'une image à 1 mm : on efface ses marches


def main():
    source, fiches, sortie = (Path(a) for a in sys.argv[sys.argv.index("--") + 1:][:3])
    donnees, fiches = np.load(source), json.loads(fiches.read_text(encoding="utf-8"))
    affine, centre, profondeur = donnees["affine"], donnees["centre"], donnees["profondeur"]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bilan = {}
    for nom, fiche in fiches.items():
        points, quads = s.mailler(np.pad(donnees[nom], 1))  # un bord vide referme les pièces coupées par l'image
        dans_irm = points - 1 + np.array(fiche["debut"])
        if fiche["famille"] == "externe":
            clarte = s.clarte_des_plis(s.lire_profondeur(profondeur, int(donnees["pas_profondeur"]), dans_irm - donnees["profondeur_debut"]))
        else:
            clarte = np.ones(len(points), np.float32)
        en_mm = dans_irm @ affine[:3, :3].T + affine[:3, 3]
        if np.linalg.det(affine[:3, :3]) < 0:
            quads = quads[:, ::-1]
        objet = s.creer_objet((en_mm - centre) * s.MM_EN_M, quads, clarte, nom)
        if fiche["famille"] == "interne":
            objet.modifiers["lissage"].iterations = LISSAGE_INTERNE
        objet["famille"], objet["volume_cm3"] = fiche["famille"], fiche["volume_cm3"]
        objet.select_set(True)
        bpy.context.view_layer.update()
        finaux = s.points_lisses(objet)
        bilan[nom] = {"triangles": len(quads) * 2, "volume_cm3": round(s.volume_signe(finaux, quads) / 1000, 2),
                      "volume_image_cm3": fiche["volume_cm3"], "x_moyen_mm": round(float(finaux[:, 0].mean()), 1)}
    s.exporter(sortie, export_extras=True)
    print("RAPPORT " + json.dumps(bilan, ensure_ascii=False))


if __name__ == "__main__":
    main()
