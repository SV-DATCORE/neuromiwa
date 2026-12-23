# Lot 1. Première forme de notre cerveau

**Date** : 23/12/2026. **Conclusion** : réussi. Notre cerveau, tiré d'une vraie IRM libre de droits, tourne dans le navigateur.

![Vue gauche](1-vue-gauche.jpg)

| Question | Réponse |
|---|---|
| Plis reconnaissables ? | Oui : fente centrale, lobes, cervelet, plis |
| 300 000 triangles au plus ? | 299 706, pour 2,1 Mo. Version légère : 148 620, pour 1,1 Mo |
| Fidèle à la surface extraite ? | Écart moyen de 0,03 mm, 95 % des points sous 0,12 mm, pire écart observé 0,8 mm |
| Fluide ? | 4 ms par image en WebGL 2 sur la puce intégrée du PC. **Pas testé sur le Galaxy A16** : c'est le lot 2 |

**Mesures** : 125 mm de large, 164 mm de long, 114 mm de haut, environ 1 047 cm³. Le cerveau a été conservé au formol : ces valeurs décrivent ce spécimen, pas une moyenne.

![Contour retenu, en rouge, sur l'IRM](3-contour-sur-irm.png)

## Limites connues, à traiter au lot 3

1. **Un seul morceau.** Aucune structure n'est encore séparée ni nommée.
2. **Tout en bas, l'image coupe le cerveau** sur 2,6 cm² (pointe du cervelet surtout). La limite vient de l'IRM d'origine.
3. **Dans le cervelet**, de fines branches de substance blanche sont prises pour des plis. Cela ne se voit pas de l'extérieur, et l'image à 0,2 mm devrait aider.
4. **Quelques restes de vaisseaux et de membranes** sous le cerveau.
5. **Gauche et droite** suivent l'en-tête du fichier. À confirmer avec un repère anatomique avant de nommer les côtés.
6. **La couleur est choisie par nous.** L'IRM n'en donne pas.

## Refaire le modèle

L'image va dans `assets-raw/edlow-2019/` : origine et empreinte dans `assets/manifest.json`. Depuis `pipeline/cerveau`, avec le Python du projet (`.venv`) :

1. `extraire_volume.py <irm.nii.gz> <dossier>` : corrige la lumière, isole le cerveau, creuse les plis (10 s).
2. `../blender/surface.py`, dans Blender : fabrique la surface complète, 2,5 millions de triangles (10 s).
3. `../optimize/alleger.mjs <surface.glb> <dossier> cerveau 300000 150000` : allège, compresse, contrôle (12 s).

**Voir le modèle** : `node essais/e1-cerveau/serveur.mjs essais/l1-premiere-forme`, puis http://localhost:4173. Ajouter `?webgl=1` pour forcer WebGL 2 et `?modele=150k` pour la version légère.

**Tests** : 14 en Python, dont un complet de l'IRM au fichier 3D, et 5 pour l'allègement.
