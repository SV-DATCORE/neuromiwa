"""Décors autour du visiteur : deux panoramas à 360 degrés, « cavite » (dans le crâne) et « tissu » (dans le cerveau).

Illustration : formes et couleurs inventées, inspirées de l'anatomie. Rien n'est mesuré.
Usage : blender -b --factory-startup --python-exit-code 3 --python decor.py -- <cavite|tissu> <sortie.png> [largeur] [rayons]
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector, noise

GRAINE = 7
PAROI = Vector((9.0, 11.0, 8.0))  # demi-axes de la cavité, en unités de scène


def noeuds(nom):
    matiere = bpy.data.materials.new(nom)
    matiere.use_nodes = True
    arbre = matiere.node_tree
    return matiere, arbre, arbre.nodes["Principled BSDF"]


def bruit(arbre, echelle, detail=6.0):
    n = arbre.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = echelle, detail
    coord = arbre.nodes.new("ShaderNodeTexCoord")
    arbre.links.new(coord.outputs["Object"], n.inputs["Vector"])
    return n.outputs["Fac"]


def rampe(arbre, valeur, *couleurs):
    r = arbre.nodes.new("ShaderNodeValToRGB")
    arbre.links.new(valeur, r.inputs["Fac"])
    r.color_ramp.elements[0].position, r.color_ramp.elements[0].color = couleurs[0][0], (*couleurs[0][1], 1)
    r.color_ramp.elements[1].position, r.color_ramp.elements[1].color = couleurs[-1][0], (*couleurs[-1][1], 1)
    for position, couleur in couleurs[1:-1]:
        r.color_ramp.elements.new(position).color = (*couleur, 1)
    return r.outputs["Color"]


def relief(arbre, principled, valeur, force, distance):
    b = arbre.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = force, distance
    arbre.links.new(valeur, b.inputs["Height"])
    arbre.links.new(b.outputs["Normal"], principled.inputs["Normal"])


def brume(arbre, principled, couleur, portee):
    """Fond l'objet dans la couleur du milieu avec la distance : on sent l'épaisseur du tissu."""
    n = arbre.nodes
    distance = n.new("ShaderNodeCameraData").outputs["View Distance"]
    divise = n.new("ShaderNodeMath"); divise.operation = "DIVIDE"; divise.inputs[1].default_value = -portee
    expo = n.new("ShaderNodeMath"); expo.operation = "EXPONENT"
    voile = n.new("ShaderNodeEmission")
    arbre.links.new(couleur(arbre), voile.inputs["Color"])
    melange = n.new("ShaderNodeMixShader")
    arbre.links.new(distance, divise.inputs[0])
    arbre.links.new(divise.outputs[0], expo.inputs[0])
    arbre.links.new(expo.outputs[0], melange.inputs["Fac"])
    arbre.links.new(voile.outputs[0], melange.inputs[1])
    arbre.links.new(principled.outputs[0], melange.inputs[2])
    arbre.links.new(melange.outputs[0], n["Material Output"].inputs["Surface"])


def teinte_du_milieu(arbre):
    """Couleur du tissu au loin : chaude d'un côté, sombre de l'autre, avec de grands nuages."""
    n = arbre.nodes
    incidence = n.new("ShaderNodeNewGeometry").outputs["Incoming"]
    cote = n.new("ShaderNodeVectorMath"); cote.operation = "DOT_PRODUCT"; cote.inputs[1].default_value = (-0.42, -0.30, -0.38)
    nuages = n.new("ShaderNodeTexNoise"); nuages.inputs["Scale"].default_value, nuages.inputs["Detail"].default_value = 1.6, 4
    somme = n.new("ShaderNodeMath"); somme.operation = "ADD"
    arbre.links.new(incidence, cote.inputs[0])
    arbre.links.new(incidence, nuages.inputs["Vector"])
    arbre.links.new(cote.outputs["Value"], somme.inputs[0])
    arbre.links.new(nuages.outputs["Fac"], somme.inputs[1])
    return rampe(arbre, somme.outputs[0], (0.1, (0.010, 0.003, 0.010)), (0.5, (0.048, 0.009, 0.017)), (0.95, (0.30, 0.070, 0.050)))


def tubes(nom, lignes, matiere, resolution=3):
    """Une courbe par ligne : liste de (point, rayon)."""
    courbe = bpy.data.curves.new(nom, "CURVE")
    courbe.dimensions, courbe.bevel_depth, courbe.bevel_resolution, courbe.use_fill_caps = "3D", 1.0, resolution, True
    for ligne in lignes:
        s = courbe.splines.new("POLY")
        s.points.add(len(ligne) - 1)
        for p, (position, rayon) in zip(s.points, ligne):
            p.co, p.radius = (*position, 1), rayon
        s.use_smooth = True
    courbe.materials.append(matiere)
    objet = bpy.data.objects.new(nom, courbe)
    bpy.context.scene.collection.objects.link(objet)
    return objet


def sur_paroi(direction, retrait):
    d = direction.normalized()
    ondule = 1 + 0.035 * noise.noise(d * 2.2)
    return Vector(d[i] * PAROI[i] * ondule * retrait for i in range(3))


class Reseau:
    """Vaisseaux qui serpentent sur la paroi, se divisent et s'arrêtent avant d'en croiser un autre."""
    PAS, ECART = 0.024, 0.062

    def __init__(self, alea, retrait):
        self.alea, self.retrait, self.lignes, self.occupes = alea, retrait, [], []

    def _libre(self, d, ancetres):
        return all(d.dot(q) < 1 - self.ECART**2 / 2 for lignee, points in self.occupes if lignee not in ancetres for q in points)

    def pousser(self, depart, cap, rayon, generation=0, ancetres=()):
        alea, d, c, virage = self.alea, depart.normalized(), cap, 0.0
        numero, trace, longueur = len(self.occupes), [], alea.randint(26, 46)
        self.occupes.append((numero, trace))
        lignee, rejets = (*ancetres, numero), []
        for i in range(longueur):
            if i > 6 and not self._libre(d, lignee):
                break
            trace.append(d.copy())
            axe = d.cross(c).normalized()
            virage = 0.82 * virage + alea.gauss(0, 0.05)
            c = (c + axe * virage).normalized()
            d = (d + c * self.PAS).normalized()
            c = (c - d * c.dot(d)).normalized()
            if rayon > 0.03 and i > 8 and alea.random() < 0.06:
                cote = alea.choice((-1, 1))
                rejets.append((d.copy(), (c + axe * cote * alea.uniform(0.6, 1.2)).normalized(), rayon * 0.5))
        divise = generation < 5 and rayon > 0.02 and len(trace) == longueur
        if divise:
            trace.append(d.copy())  # le vaisseau touche ses deux branches
        fin = 0.85 if divise else 0.12  # un vaisseau qui ne se divise plus s'affine jusqu'à disparaître
        n = max(1, len(trace) - 1)
        self.lignes.append([(sur_paroi(q, self.retrait), rayon * (1 - (1 - fin) * (i / n) ** 1.5)) for i, q in enumerate(trace)])
        if divise:
            axe, part = d.cross(c).normalized(), alea.uniform(0.3, 0.7)
            for cote, section in ((1, part), (-1, 1 - part)):
                rejets.append((d.copy(), (c + axe * cote * alea.uniform(0.3, 0.65)).normalized(), rayon * 0.92 * section ** (1 / 3)))
        for ou, vers, gros in rejets:
            self.pousser(ou, vers, gros, generation + 1, lignee)


def lampe(position, puissance, couleur, taille, reflet=False):
    l = bpy.data.lights.new("lampe", "POINT")
    l.energy, l.color, l.shadow_soft_size = puissance, couleur, taille
    o = bpy.data.objects.new("lampe", l)
    o.location, o.visible_glossy = position, reflet
    bpy.context.scene.collection.objects.link(o)


def cavite():
    alea = random.Random(GRAINE)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=1)
    paroi = bpy.context.object
    for s in paroi.data.vertices:
        s.co = sur_paroi(s.co, 1.0)
    paroi.data.polygons.foreach_set("use_smooth", [True] * len(paroi.data.polygons))
    matiere, arbre, p = noeuds("dure-mere")
    taches = bruit(arbre, 0.45)
    arbre.links.new(rampe(arbre, taches, (0.3, (0.13, 0.030, 0.036)), (0.52, (0.29, 0.092, 0.085)), (0.75, (0.46, 0.21, 0.17))), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value, p.inputs["Coat Weight"].default_value, p.inputs["Coat Roughness"].default_value = 0.42, 0.55, 0.18
    p.inputs["Subsurface Weight"].default_value, p.inputs["Subsurface Radius"].default_value = 0.35, (1.0, 0.25, 0.15)
    # Lueur à travers la membrane : on est dans un corps vivant, pas dans une grotte.
    arbre.links.new(rampe(arbre, taches, (0.42, (0.02, 0.001, 0.002)), (0.8, (0.40, 0.055, 0.03))), p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value = 0.13
    relief(arbre, p, bruit(arbre, 2.6, 9), 0.55, 0.35)
    paroi.data.materials.append(matiere)

    def sang(nom, couleur, rugosite):
        m, a, q = noeuds(nom)
        q.inputs["Base Color"].default_value = (*couleur, 1)
        q.inputs["Roughness"].default_value, q.inputs["Coat Weight"].default_value = rugosite, 0.8
        q.inputs["Subsurface Weight"].default_value = 0.2
        return m

    arteres, veines = Reseau(alea, 0.992), Reseau(alea, 0.994)
    for cote in (-1, 1):
        for y, rayon in ((0.3, 0.13), (-0.5, 0.11), (1.2, 0.09), (-1.6, 0.09)):
            depart = Vector((cote, y, -1.7))
            cap = Vector((0.25 * cote, alea.uniform(-0.2, 0.2), 1)).normalized()
            arteres.pousser(depart, cap, rayon)
            veines.pousser(depart + Vector((0, 0.16, 0)), cap, rayon * 0.85)
    tubes("arteres", arteres.lignes, sang("artere", (0.36, 0.020, 0.018), 0.34))
    tubes("veines", veines.lignes, sang("veine", (0.13, 0.018, 0.045), 0.38))
    sinus = [(sur_paroi(Vector((0.02 * math.sin(3 * t), math.cos(t), math.sin(t))), 1.0), 0.42) for t in (math.pi * (0.06 + 0.88 * i / 60) for i in range(61))]
    tubes("sinus", [sinus], sang("sinus", (0.26, 0.05, 0.075), 0.4), 8)
    lampe((0.5, 2.0, 3.6), 1700, (1.0, 0.78, 0.62), 1.2)
    for i in range(7):  # petites lampes : seuls ces reflets donnent l'aspect humide
        lampe((3 * math.cos(i * 2.4), 4 * math.sin(i * 2.4), 2.5 - 0.7 * i), 14, (1.0, 0.86, 0.78), 0.10, True)
    lampe((-3.5, -4.0, -1.0), 520, (1.0, 0.42, 0.30), 1.5)
    lampe((4.0, -1.0, -3.5), 200, (0.55, 0.62, 1.0), 1.5)
    fond()


def tissu():
    alea = random.Random(GRAINE)
    lignes, capillaires = [], []

    def courant(p):
        q = p * 0.085
        return (Vector((0.25, 1.0, 0.18)) + 1.5 * Vector((noise.noise(q), noise.noise(q + Vector((9, 2, 5))), noise.noise(q + Vector((3, 8, 1)))))).normalized()

    def suivre(depart, n, pas):
        points, p = [], depart
        for _ in range(n):
            points.append(p)
            p = p + courant(p) * pas
        return points

    faisceaux = 0
    while faisceaux < 330:
        axe = suivre(Vector((alea.uniform(-26, 26), alea.uniform(-34, -14), alea.uniform(-20, 20))), 100, 0.55)
        if min(q.length for q in axe) < 1.7:
            continue
        faisceaux += 1
        largeur = alea.uniform(0.2, 0.7)
        for _ in range(alea.randint(8, 18)):
            ecart = Vector((alea.gauss(0, largeur), alea.gauss(0, 0.3), alea.gauss(0, largeur)))
            rayon, phase = alea.uniform(0.018, 0.06), alea.uniform(0, 9)
            fibre = []
            for i, q in enumerate(axe):
                tremble = 0.2 * Vector((noise.noise(Vector((phase, i * 0.16, 0))), 0, noise.noise(Vector((0, i * 0.16, phase)))))
                fibre.append((q + ecart * (1 + 0.3 * math.sin(i * 0.12 + phase)) + tremble, rayon))
            lignes.append(fibre)
        if alea.random() < 0.14:
            capillaires.append([(q + Vector((math.sin(i * 0.35), 0, math.cos(i * 0.28))) * 0.5, 0.05) for i, q in enumerate(axe)])

    def matiere(nom, couleur, portee, lueur=0.0, teinte=(0, 0, 0)):
        m, a, q = noeuds(nom)
        q.inputs["Base Color"].default_value = (*couleur, 1)
        q.inputs["Roughness"].default_value, q.inputs["Coat Weight"].default_value = 0.4, 0.4
        q.inputs["Emission Color"].default_value, q.inputs["Emission Strength"].default_value = (*teinte, 1), lueur
        brume(a, q, teinte_du_milieu, portee)
        return m

    tubes("fibres", lignes, matiere("myeline", (0.86, 0.60, 0.50), 9.0, 0.03, (0.8, 0.25, 0.18)), 1)
    tubes("capillaires", capillaires, matiere("capillaire", (0.42, 0.012, 0.012), 9.0), 2)
    lampe((0.8, 1.2, 1.6), 420, (1.0, 0.80, 0.68), 0.8)
    lampe((7, 5, 6), 1500, (1.0, 0.55, 0.40), 2)
    lampe((-8, -5, -5), 700, (0.50, 0.55, 1.0), 2)
    fond(teinte_du_milieu)


def fond(couleur=None):
    monde = bpy.data.worlds.new("fond")
    monde.use_nodes = True
    arriere = monde.node_tree.nodes["Background"].inputs["Color"]
    if couleur:
        monde.node_tree.links.new(couleur(monde.node_tree), arriere)
    else:
        arriere.default_value = (0.02, 0.003, 0.004, 1)
    bpy.context.scene.world = monde


def rendre(sortie, largeur, rayons):
    scene = bpy.context.scene
    camera = bpy.data.cameras.new("panorama")
    camera.type, camera.panorama_type = "PANO", "EQUIRECTANGULAR"
    objet = bpy.data.objects.new("panorama", camera)
    objet.rotation_euler = (math.pi / 2, 0, 0)
    scene.collection.objects.link(objet)
    scene.camera = objet
    scene.render.engine = "CYCLES"
    reglages = bpy.context.preferences.addons["cycles"].preferences
    for moteur in ("OPTIX", "CUDA"):
        try:
            reglages.compute_device_type = moteur
        except TypeError:
            continue
        reglages.get_devices()
        for d in reglages.devices:
            d.use = d.type == moteur
        if any(d.use for d in reglages.devices):
            scene.cycles.device = "GPU"
            break
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.seed = rayons, True, GRAINE
    scene.render.resolution_x, scene.render.resolution_y = largeur, largeur // 2
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.render.filepath = str(sortie.resolve())
    bpy.ops.render.render(write_still=True)
    print("RENDU", scene.cycles.device, sortie)


def main():
    nom, sortie, *reste = sys.argv[sys.argv.index("--") + 1:]
    decors = {"cavite": cavite, "tissu": tissu}
    if nom not in decors:
        raise SystemExit(f"Décor inconnu : {nom}. Choix : {', '.join(decors)}")
    largeur, rayons = (int(x) for x in (reste + ["2048", "96"][len(reste):])[:2])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    decors[nom]()
    rendre(Path(sortie), largeur, rayons)


if __name__ == "__main__":
    main()
