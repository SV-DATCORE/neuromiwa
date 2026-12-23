# Lot 2, le Galaxy A16 : réussi

Mesuré le 23/12/2026 sur le vrai téléphone : SM-A165M, Android 16, Chrome 159, 4 Go de mémoire annoncés, branché en USB.

**Critère : 30 images par seconde pendant 10 minutes, capteurs relevés.** Obtenu : 59 en moyenne, du début à la fin.

![Le site sur l'A16, dehors puis dans le tissu](resultats/preuve.jpg)

## Dix minutes d'affilée

Réglage automatique du site : modèle léger (149 100 triangles), WebGL 2, finesse 1,25, inclinaison active. La caméra change de place toutes les 30 secondes, dehors puis dans le tissu.

| | Résultat |
|---|---|
| Images par seconde, moyenne la plus basse sur 30 s | 57,3 |
| Images par seconde, moyenne la plus haute sur 30 s | 60 |
| Temps passé sous 30 images par seconde, au pire | 0,7 % |
| Batterie au début, au plus chaud, à la fin | 36,2 °C, 37 °C, 36,7 °C |
| Baisse automatique de la finesse | Aucune |

## Ce qui coûte : les pixels, pas les triangles

Mesures de 5 secondes, en images par seconde moyennes.

| Modèle et finesse | Dehors | Entrée | Dans le tissu |
|---|---|---|---|
| 150 000 triangles, WebGL 2, finesse 1,5 | 47,9 | 40,4 | 46,9 |
| 300 000 triangles, WebGL 2, finesse 1,5 | 44,1 | 39,8 | 46,8 |
| 150 000 triangles, WebGPU, finesse 1,5 | 45,8 | 36,6 | 49,2 |
| 300 000 triangles, WebGPU, finesse 1,5 | l'onglet plante | | |
| 150 000 triangles, WebGL 2, finesse 1 | 57 | 58,7 | 60 |
| 300 000 triangles, WebGL 2, finesse 1 | 60 | 59,1 | 60 |

## Capteurs

- Pas de gyroscope : la vitesse de rotation reste vide. Il y a un accéléromètre et une boussole.
- L'orientation arrive quand même, 53 à 59 fois par seconde. Téléphone posé, elle tremble de 0,25° environ.
- L'inclinaison du site ignore tout ce qui est sous 1°, donc ce tremblement ne se voit pas.

## Décisions

1. **Finesse maximale sur téléphone : 1,25** au lieu de 1,5. La différence de netteté se voit à peine, la cadence passe d'environ 47 à 59.
2. **Modèle léger par défaut sur téléphone.** L'A16 supporte le modèle fin, mais celui-ci pèse 3,07 Mo au lieu de 1,69. Le visiteur peut le choisir dans les réglages.
3. **WebGL 2 sur téléphone.** WebGPU n'est pas plus rapide ici et il a fait planter l'onglet avec le modèle fin.
4. **L'inclinaison est gardée**, coupée au départ. Effet jugé bon par SV DATCORE, téléphone en main, le 23/12/2026. Le bouton « Activer le mouvement » l'allume, puis disparaît ; le réglage « Mouvement : réduit » la coupe (changé le 23/12/2026). La caméra tourne de 17° au plus dehors, de 7° au plus dans le tissu, et ne penche jamais sur le côté.

## Corrigé en route

La règle d'échelle passait sur le bouton « Structures » dès que le bouton du mouvement prenait une rangée. Un test le contrôle maintenant.

## Pas encore prouvé

- Sans gyroscope, tourner sur soi avec le téléphone bien droit ne bouge pas le cerveau. Seul le fait de le pencher compte.
- Le modèle fin n'a été mesuré que quelques secondes, pas 10 minutes.
- Le téléphone était branché et immobile. Rien n'est mesuré sur batterie, en 4G, ni sur iPhone.
- Les captures et le fichier détaillé du tableau « Ce qui coûte » ont été effacés par erreur : Playwright vide `tests/resultats`. Les chiffres sont dans `resultats/matrice.txt`, et l'outil écrit maintenant dans son propre dossier.

## Refaire les mesures

Site construit et servi (`pnpm build`, `pnpm servir`), téléphone branché, débogage USB autorisé, écran déverrouillé.

- `node tests/telephone/mesurer.mjs entree` : 1 minute environ. L'entrée couche par couche, puis les ondes et le miroir ouvert : c'est la mesure qui manque pour clore les lots 5 et 6.
- `node tests/telephone/mesurer.mjs capteurs` : 15 secondes environ.
- `node tests/telephone/mesurer.mjs matrice` : 3 minutes environ.
- `node tests/telephone/mesurer.mjs duree 600` : 10 minutes.

L'outil ouvre son propre onglet dans Chrome et le referme. Il ne touche pas aux autres.
