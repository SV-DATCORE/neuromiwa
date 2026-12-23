# pipeline/entree

Fabrique la tête que l'on voit avant d'entrer dans le cerveau : un buste humain, yeux fermés, avec ses oreilles, son cou et ses épaules. Étiquette : « Schématique ».

Il part du corps de base MakeHuman, libre de droits (CC0, dossier `makehuman/`, provenance dans `SOURCE.md`). Six visages types y sont mélangés : ce n'est le portrait de personne.

La peau, l'os, la dure-mère et le liquide de l'ouverture ne sont pas ici : le site les dessine lui-même (`packages/scenes/src/entree`). Le mouvement non plus : la tête tourne par calcul (`tour.ts`), car elle doit s'arrêter exactement face à l'ouverture, quel que soit le moment du clic.

| Fichier | Rôle |
|---|---|
| `corps.py` | Le corps de départ et le mélange des visages |
| `buste.py` | La pose, les yeux fermés, et l'ajustement au crâne du site |
| `pilosite.py` | Les teintes de la peau, les cheveux ras, les cils et les sourcils |
| `buste_3d.py` | Le modèle 3D complet, avec Blender |
| `apercu.py` | Des vues de contrôle, avec Blender |
| `affiches.mjs` | Les deux images fixes montrées avant la 3D ; met le manifeste à jour |

Les dimensions du crâne et les épaisseurs viennent de `packages/scenes/src/entree/couches.json`. Le site lit le même fichier : la tête et l'ouverture tombent toujours l'une sur l'autre.

Dans le fichier, la couleur des sommets porte la teinte et l'ombre des creux. Les coordonnées de texture portent deux réglages : la part de la tête dans la rotation (0 aux épaules, 1 à la tête) et la part de cheveux ras.

## Refaire la tête

Depuis la racine du projet, avec un dossier de travail à vous à la place de `travail` :

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup --python-exit-code 3 --python pipeline\entree\buste_3d.py -- travail\buste.glb
```

```powershell
node pipeline\optimize\alleger.mjs travail\buste.glb travail buste 20000 --minimum=2364
```

Copiez ensuite `buste-20k.glb` dans `assets/entree`, et mettez son poids et son empreinte à jour dans `assets/manifest.json` : la construction du site refuse un fichier dont l'empreinte a changé. Construisez le site, puis refaites les images fixes, et construisez-le une dernière fois :

```powershell
node pipeline\entree\affiches.mjs
```

Tests : `python -m unittest test_buste`, depuis ce dossier.

La première version, une tête lisse décrite par calcul, est gardée dans `essais/l6-tete-calculee`.

**Lot** : 6
