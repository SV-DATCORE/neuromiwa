# pipeline/neurone

Fabrique le neurone que l'on visite : un neurone pyramidal humain réel, relevé dans une tranche de cortex.

Le tracé d'origine est un fichier SWC de NeuroMorpho.Org, sous licence CC BY 4.0 : `Fig1b_140312-1rm6_pyr`, n° 107146. Crédit complet : [CREDITS.md](../../CREDITS.md). Le fichier de départ reste dans `assets-raw/`, hors du dépôt.

Ce qui est mesuré : le trajet, la longueur et le rayon des prolongements. Ce qui est dessiné par nous, et étiqueté « Dessin schématique » sur le site : les épines, la gaine de myéline et les neurones voisins.

| Fichier | Rôle |
|---|---|
| `swc.py` | Lit le tracé, l'oriente, le lisse et l'allège ; calcul pur |
| `formes.py` | Tubes, épines et manchons de la gaine ; calcul pur |
| `neurone_3d.py` | Le modèle 3D complet, avec Blender |
| `affiches.mjs` | Les quatre images fixes montrées avant la 3D ; met le manifeste à jour |
| `../optimize/neurone.mjs` | Compresse, valide et mesure le fichier livré |

Chaque sommet porte son trajet depuis le corps cellulaire, sa branche et son rayon. Le site s'en sert pour faire avancer l'onde le long des vraies branches.

## Refaire le neurone

Depuis la racine du projet, avec un dossier de travail à vous à la place de `travail`. Deux niveaux : `leger` pour le téléphone, `fin` pour l'ordinateur.

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup --python-exit-code 3 --python pipeline\neurone\neurone_3d.py -- assets-raw\neuromorpho-107146\Fig1b_140312-1rm6_pyr.CNG.swc travail leger
```

Compressez ensuite le fichier rendu avec `pipeline/optimize/neurone.mjs`, qui attend la source, la sortie, le nombre de triangles et le poids à ne pas dépasser. Copiez le résultat dans `assets/neurone`, et mettez son poids et son empreinte à jour dans `assets/manifest.json` : la construction du site refuse un fichier dont l'empreinte a changé.

Construisez le site, refaites les images fixes, puis construisez-le une dernière fois :

```powershell
node pipeline\neurone\affiches.mjs
```

Tests : `python -m unittest test_neurone`, depuis ce dossier.
