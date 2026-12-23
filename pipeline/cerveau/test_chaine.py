"""Test complet : une fausse IRM asymétrique traverse l'extraction et Blender, on relit le fichier 3D."""
import json
import os
import shutil
import struct
import subprocess
import sys
from pathlib import Path

import nibabel as nib
import numpy as np
import pytest

ICI = Path(__file__).parent
BLENDER = os.environ.get("BLENDER") or shutil.which("blender") or r"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
PAS = 0.8
CENTRE_MM = np.array([5.0, -10.0, 20.0])
DEMI_AXES = np.array([20.0, 26.0, 16.0])
BOSSE_MM = CENTRE_MM + [19.0, 8.0, 0.0]  # à droite et vers l'avant
RAYON_BOSSE = 6.0
TYPES = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}


def fausse_irm(chemin):
    """Ellipsoïde avec une bosse à droite et un sillon au sommet, rangé de droite à gauche dans le fichier."""
    forme = np.array([72, 84, 60])
    affine = np.diag([-PAS, PAS, PAS, 1.0])
    affine[:3, 3] = CENTRE_MM + np.array([1, -1, -1]) * (forme - 1) / 2 * PAS
    ijk = np.stack(np.meshgrid(*(np.arange(n) for n in forme), indexing="ij"), axis=-1)
    mm = ijk * np.diag(affine)[:3] + affine[:3, 3]
    corps = (((mm - CENTRE_MM) / DEMI_AXES) ** 2).sum(axis=-1) <= 1
    bosse = ((mm - BOSSE_MM) ** 2).sum(axis=-1) <= RAYON_BOSSE**2
    sillon = (np.abs(mm[..., 0] - CENTRE_MM[0]) < 1.5) & (mm[..., 2] > CENTRE_MM[2] + 4)
    image = np.where((corps | bosse) & ~sillon, 100.0, 5.0).astype(np.float32)
    nib.save(nib.Nifti1Image(image, affine), chemin)
    return ((corps | bosse) & ~sillon).sum() * PAS**3


def lire_glb(chemin):
    octets = chemin.read_bytes()
    taille = struct.unpack_from("<I", octets, 12)[0]
    doc = json.loads(octets[20:20 + taille])
    binaire = octets[28 + taille:]

    def tableau(i):
        a = doc["accessors"][i]
        vue = doc["bufferViews"][a["bufferView"]]
        n = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
        depart = vue.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(binaire, TYPES[a["componentType"]], a["count"] * n, depart).reshape(-1, n)

    p = doc["meshes"][0]["primitives"][0]
    return tableau(p["attributes"]["POSITION"]).astype(float), tableau(p["indices"]).reshape(-1, 3), tableau(p["attributes"]["COLOR_0"])[:, 0].astype(float)


@pytest.mark.skipif(not Path(BLENDER).exists(), reason="Blender absent")
def test_de_lirm_au_fichier_3d(tmp_path):
    volume_vrai = fausse_irm(tmp_path / "irm.nii.gz")
    subprocess.run([sys.executable, ICI / "extraire_volume.py", tmp_path / "irm.nii.gz", tmp_path], check=True, timeout=60)
    sortie = subprocess.run(
        [BLENDER, "-b", "--factory-startup", "--python-exit-code", "3", "--python", ICI.parent / "blender" / "surface.py", "--", tmp_path / "champ.npz", tmp_path / "c.glb"],
        check=True, timeout=90, capture_output=True, text=True, encoding="utf-8", errors="replace").stdout
    rapport = json.loads(next(l for l in sortie.splitlines() if l.startswith("RAPPORT "))[8:])
    points, faces, clarte = lire_glb(tmp_path / "c.glb")

    # Retour du repère web (droite, haut, arrière, en mètres) au repère du patient en mm.
    patient = np.column_stack([points[:, 0], -points[:, 2], points[:, 1]]) * 1000 + rapport["centre_mm"]
    bout = patient[patient[:, 0].argmax()]
    assert bout == pytest.approx(BOSSE_MM + [RAYON_BOSSE, 0, 0], abs=1.6), "la bosse doit rester à droite et en avant"
    assert patient[:, 1].max() == pytest.approx(CENTRE_MM[1] + DEMI_AXES[1], abs=1.0)

    a, b, c = (patient[faces[:, i]] for i in range(3))
    volume = np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6
    assert volume == pytest.approx(volume_vrai, rel=0.04), "volume positif : les faces regardent vers l'extérieur"
    assert rapport["volume_cm3"] == pytest.approx(volume / 1000, abs=0.1)

    fond = (np.abs(patient[:, 0] - CENTRE_MM[0]) < 1) & (np.abs(patient[:, 1] - CENTRE_MM[1]) < 4) & (patient[:, 2] > CENTRE_MM[2])
    dessous = patient[:, 2] < CENTRE_MM[2] - 12
    assert clarte[fond].mean() < 0.75 * clarte[dessous].mean(), "le fond du sillon doit être plus sombre"
