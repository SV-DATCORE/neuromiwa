"""Rendus de contrôle du buste, sans le site : Blender, Cycles ou EEVEE.

Usage : blender -b --factory-startup --python-exit-code 3 --python apercu.py -- <modele.glb> <dossier> [angle:hauteur:distance:cible_y ...]
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

VUES = ("0:5:1.15:-0.09", "56:18:1.15:-0.09", "90:5:1.15:-0.09", "180:10:1.15:-0.09")


def matiere(nom, rugosite):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    noeuds, liens = m.node_tree.nodes, m.node_tree.links
    peau, couleur = noeuds["Principled BSDF"], noeuds.new("ShaderNodeVertexColor")
    couleur.layer_name = "Color"
    peau.inputs["Roughness"].default_value = rugosite
    if nom == "peau":
        melange = noeuds.new("ShaderNodeMix")
        melange.data_type, melange.blend_type = "RGBA", "MULTIPLY"
        melange.inputs["Factor"].default_value = 1
        melange.inputs["A"].default_value = (0.274, 0.109, 0.056, 1)
        liens.new(couleur.outputs["Color"], melange.inputs["B"])
        liens.new(melange.outputs["Result"], peau.inputs["Base Color"])
    else:
        liens.new(couleur.outputs["Color"], peau.inputs["Base Color"])
    return m


def main():
    modele, dossier, *vues = sys.argv[sys.argv.index("--") + 1:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=modele)
    for objet in [o for o in bpy.data.objects if o.type == "MESH"]:
        objet.data.color_attributes[0].name = "Color"
        objet.data.materials.clear()
        objet.data.materials.append(matiere("poils" if "poils" in objet.name else "peau", 0.5))
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = 620, 720
    scene.world = bpy.data.worlds.new("salle")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.02, 0.02, 1)
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.data.lens, camera.data.clip_start = 60, 0.01
    scene.collection.objects.link(camera)
    scene.camera = camera
    for nom, place, force, couleur in (("cle", (-0.5, 0.9, 0.9), 3.4, (1, 0.94, 0.88)), ("contre", (0.9, -0.5, 0.3), 2.2, (1, 0.6, 0.5))):
        lampe = bpy.data.objects.new(nom, bpy.data.lights.new(nom, "SUN"))
        lampe.data.energy, lampe.data.color, lampe.data.angle = force, couleur, 0.15
        lampe.parent, lampe.rotation_euler = camera, Vector(place if nom == "cle" else (0.9, 0.1, -0.6)).to_track_quat("Z", "Y").to_euler()
        scene.collection.objects.link(lampe)
    for i, vue in enumerate(vues or VUES):
        tour, haut, distance, cible_y = (float(v) for v in vue.split(":"))
        a, h = math.radians(tour), math.radians(haut)
        cible = Vector((0, 0.02 if distance > 0.8 else 0.08, cible_y))
        camera.location = cible + Vector((math.sin(a) * math.cos(h), math.cos(a) * math.cos(h), math.sin(h))) * distance
        camera.rotation_euler = (cible - camera.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(Path(dossier) / f"vue{i}.png")
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
