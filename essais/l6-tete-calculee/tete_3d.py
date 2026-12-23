"""Transforme la tête calculée en maillage, avec l'ombre des creux dans la couleur des sommets.

Usage : blender -b --factory-startup --python-exit-code 3 --python tete_3d.py -- <sortie.glb>
"""
import json
import sys
from pathlib import Path

import bpy
import numpy as np

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent / "blender")]
import forme  # noqa: E402
import surface as s  # noqa: E402

PAS_MM = 2.0
DEBUT, FIN = np.array([-172.0, forme.BAS, -132.0]), np.array([172.0, 90.0, 118.0])
VERS_BLENDER = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # l'export remet l'axe y vers le haut


def champ():
    """Remplissage de 0 à 255 : 127,5 exactement sur la peau."""
    axes = [np.arange(a, b + PAS_MM, PAS_MM) for a, b in zip(DEBUT, FIN)]
    tranches = [forme.tete(np.stack(np.meshgrid([x], axes[1], axes[2], indexing="ij"), -1))[0] for x in axes[0]]
    return np.clip(0.5 - np.stack(tranches) / (4 * PAS_MM), 0, 1) * 255


def main():
    sortie = Path(sys.argv[sys.argv.index("--") + 1])
    points, quads = s.mailler(np.pad(champ(), 1))
    p = (points - 1) * PAS_MM + DEBUT
    n = forme.pente(p)
    dedans = p[:, 1] > forme.BAS + PAS_MM
    p[dedans] -= (n * forme.tete(p)[:, None])[dedans]  # chaque sommet est posé exactement sur la peau
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objet = s.creer_objet(p @ VERS_BLENDER.T * s.MM_EN_M, quads, forme.clarte(p, n), "tete")
    objet.modifiers.clear()
    objet.select_set(True)
    bpy.context.view_layer.objects.active = objet
    s.exporter(sortie)
    print("RAPPORT " + json.dumps({"sommets": len(p), "triangles": len(quads) * 2, "min_mm": p.min(0).round(1).tolist(), "max_mm": p.max(0).round(1).tolist()}))


if __name__ == "__main__":
    main()
