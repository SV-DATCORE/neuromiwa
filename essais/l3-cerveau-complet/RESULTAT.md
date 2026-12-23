# Lot 3. Cerveau complet

**Date** : 23/12/2026. **Conclusion** : réussi. Notre cerveau est séparé en 23 pièces nommées. Un clic isole l'hippocampe, et on entre dans le tissu en zoomant.

![Hippocampe gauche isolé](4-hippocampe-gauche.jpg)

| Question | Réponse |
|---|---|
| Hippocampe isolé en un clic ? | Oui, depuis la liste. Dans la 3D aussi, dès que la structure est visible |
| Gauche et droite justes ? | Oui selon l'en-tête de l'IRM, contrôlé sur les pièces. Pas de preuve indépendante (voir les limites) |
| On se sent dans le corps ? | Oui : intérieur du crâne, membrane, vaisseaux, léger battement |
| Le fond change quand on entre ? | Oui : le cortex s'ouvre, le crâne laisse la place aux fibres et aux signaux |
| Forme respectée ? | 95 % des points sous 0,15 mm pour chaque pièce, à 300 000 triangles (sous 0,25 mm à 150 000) |

| Dans le crâne | Le cortex s'ouvre | Dans le tissu |
|---|---|---|
| ![Crâne](1-dans-le-crane.jpg) | ![Ouverture](2-le-cortex-s-ouvre.jpg) | ![Tissu](3-dans-le-tissu.jpg) |

## Volumes mesurés sur ce cerveau, en cm³

| Structure | Gauche | Droite |
|---|---|---|
| Hémisphère | 462,0 | 473,2 |
| Cervelet | 52,3 | 49,7 |
| Putamen | 5,59 | 5,47 |
| Thalamus | 6,81 | 6,86 |
| Hippocampe | 3,54 | 3,79 |
| Noyau caudé | 3,39 | 3,53 |
| Pallidum | 1,74 | 1,77 |
| Amygdale | 1,60 | 1,59 |
| Noyau accumbens | 0,64 | 0,64 |
| Ventricule latéral | 7,8 | 6,3 |

Au milieu : tronc cérébral 19,7, troisième ventricule 0,57, quatrième ventricule 0,81. Le cerveau a été conservé au formol : ces valeurs décrivent ce spécimen, pas une moyenne.

![Découpe sur l'IRM](5-decoupe-sur-irm.png)

## Vitesse

Millisecondes par image, en WebGL 2, sur la puce intégrée du PC, écran de 1280 × 800, modèle de 300 000 triangles :

| Dans le crâne | Pendant l'ouverture | Dans le tissu |
|---|---|---|
| 7 à 8 | 10 | 9 |

**Pas testé sur le Galaxy A16.** Au format téléphone, seule la mise en page a été contrôlée. La fluidité se mesure au lot 2.

## Ce qui est vrai, ce qui est dessiné

- **Mesuré** : la forme extérieure du cerveau.
- **Reconstruit** : la limite entre les pièces, calculée par SynthSeg, puis comparée à l'image à l'œil.
- **Illustration** : crâne, vaisseaux, fibres, signaux et couleurs.

## Limites connues

1. **Gauche et droite** reposent sur l'en-tête du fichier. L'avant est plus large à droite et l'arrière un peu plus large à gauche : c'est l'asymétrie habituelle, donc un indice, pas une preuve.
2. **Pas de lobes ni d'aires du cortex.** Cette version de SynthSeg ne les sépare pas.
3. **Les fibres sont inventées.** Les vrais faisceaux viennent au lot 11.
4. **Les textes des cartes** doivent être relus par une personne du métier.
5. **Tout en bas, l'IRM coupe le cerveau** sur 2,6 cm², comme au lot 1.
6. **Téléphone couché** : les boutons cachent un peu le bas du cerveau.

L'image à 0,2 mm (1 029 Mo) n'a pas été nécessaire. Elle reste une option pour un cervelet plus fin.

## Refaire le modèle

Depuis `pipeline/cerveau`, avec le Python du projet (`.venv`), après l'étape 1 du [lot 1](../l1-premiere-forme/RESULTAT.md) :

1. `decouper.py <irm.nii.gz> <synthseg_1.0.h5> <dossier de l'étape 1>` : découpe (1 minute la première fois).
2. `../blender/pieces_3d.py`, dans Blender : fabrique les 23 pièces.
3. `../optimize/alleger.mjs <pieces.glb> <dossier> cerveau 300000 150000 --minimum=2400` : allège et contrôle chaque pièce.
4. `../blender/decor.py`, dans Blender : fabrique les deux décors, `cavite` et `tissu`.

**Voir le modèle** : `node essais/e1-cerveau/serveur.mjs essais/l3-cerveau-complet 4174`, puis http://localhost:4174. Options : `?modele=150k`, `?webgl=1`, `?calme=1` (mouvement réduit).
