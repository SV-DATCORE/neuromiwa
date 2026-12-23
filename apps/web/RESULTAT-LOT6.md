# Lot 6 : l'entrée, de la peau au cortex

**23/12/2026. Construite et contrôlée sur ordinateur.** Il reste une mesure sur le vrai Galaxy A16 pour clore le lot.

![Les étapes de l'entrée, sur ordinateur](preuves/lot6-entree.jpg)
![Les mêmes, au format téléphone](preuves/lot6-telephone.jpg)

## Ce qui existe

À la première visite du cerveau, une phrase prévient : « Vous allez traverser la peau et l'os. Aucune image de sang. » Puis, en 21 secondes :

1. une tête humaine tourne lentement, yeux fermés, avec ses oreilles et ses épaules ; au clic, elle revient face à l'ouverture pendant que la caméra approche ;
2. la peau devient translucide et s'écarte ;
3. un disque d'os se découpe, se lève et montre ses trois couches ;
4. la dure-mère s'ouvre comme un voile ;
5. on traverse le liquide, et le cortex apparaît avec sa première onde ;
6. la caméra recule jusqu'à la vue de départ de la visite.

Chaque couche affiche son nom, son épaisseur quand une mesure publiée existe, sa source et son étiquette : « Dessin schématique », ou « Forme tirée d'une IRM » pour le cortex.

- **« Passer l'introduction » marche dès la première image**, avant même l'arrivée des fichiers 3D, au doigt, à la souris, au clavier et avec Échap.
- **L'entrée sert d'écran de chargement** : la tête arrive d'abord (0,18 Mo), le cerveau pendant l'animation. Tant que l'appareil le prépare, la tête continue de tourner sur place, 5 secondes au plus après le clic. S'il tarde encore, l'entrée patiente avant d'ouvrir la dure-mère.
- **Elle ne revient pas toute seule.** « Revoir l'introduction » est dans les Réglages. Un lien vers une structure ou vers le miroir va droit au but.
- **Mouvement réduit** : cinq images fixes en fondu.
- **Si l'entrée ne se charge pas**, la visite commence sans elle. Si c'est le cerveau, un bouton propose de réessayer.

La tête est faite avec Blender dans `pipeline/entree`, à partir du corps de base MakeHuman, libre de droits (CC0). Six visages types y sont mélangés : ce n'est le portrait de personne.

## La tête qui tourne

La première tête, lisse et immobile, a été remplacée le 23/12/2026. Elle est gardée dans `essais/l6-tete-calculee`.

- **Un vrai buste** : visage, oreilles, cou, épaules, cils, sourcils et cheveux ras. Son crâne suit exactement l'ouverture du site : 0,001 mm d'écart au plus avant allègement.
- **Un tour en 24 secondes**, sans fin, tant que le visiteur attend. La tête tourne un peu par rapport aux épaules, s'incline à peine, et les épaules respirent.
- **Au clic**, elle revient face à l'ouverture par le chemin le plus court, en 3,7 secondes, avant que la peau ne change. Vérifié pour 109 moments de clic différents.
- **Mouvement réduit** : elle ne tourne pas.

## Contrôles

| Contrôle | Résultat |
|---|---|
| Tests unitaires | 310 sur 310, 97 % des lignes couvertes ; 6 sur 6 pour la fabrication du buste |
| Parcours dans Chrome, ordinateur et format téléphone | 138 essais : 129 réussis, 9 sautés car prévus pour un seul format, aucun échec |
| Flashs pendant toute l'entrée | 2 par seconde au plus, 1 rouge ; limite : 3 |
| Première visite transférée, entrée comprise | 2,14 Mo sur téléphone (limite 3), 3,63 Mo sur ordinateur (limite 5) |
| Triangles ajoutés par l'entrée | 38 384, rendus dès que le cerveau est là (limite 40 000) |
| Première visite au format téléphone, avec un processeur ralenti six fois | Trois passages, de 24 à 118 images par seconde selon la couche et selon la charge de l'ordinateur. Mesuré avec la première tête |
| La tête qui tourne pendant que le cerveau se prépare, même format, même ralentissement | Deux passages : 63 et 105 images par seconde en moyenne, selon la charge de l'ordinateur ; la pire image dure 0,13 puis 0,23 seconde |
| Flashs pendant que la tête tourne, puis revient | 1 par seconde au plus, aucun rouge ; limite : 3 |

## Relecture du code

Une relecture indépendante a trouvé six points. Tous sont corrigés :

| Défaut | Correction |
|---|---|
| En mouvement réduit, la dure-mère et le liquide bougeaient encore un peu | Leur horloge s'arrête avec le réglage ; vérifié par un test d'images |
| « Revoir l'introduction » depuis le miroir ouvert coupait la tête en deux | Le miroir efface sa place en partant ; vérifié par un test |
| Des poussières du cerveau flottaient devant la tête pendant le chargement | La tête et le cerveau ont chacun leur scène ; ils ne se rejoignent qu'à la dure-mère |
| Un fichier de tête bloqué en route bloquait aussi le cerveau | Au bout de 12 secondes, la visite commence sans l'entrée ; vérifié par un test |
| Si le script n'arrive pas, l'écran restait vide | L'image et la liste paraissent après 3 secondes ; vérifié par un test |
| « Passer » pouvait libérer la tête pendant que la carte graphique la préparait | La mémoire n'est rendue qu'une fois la préparation finie |

Une seconde relecture, sur la tête qui tourne, a trouvé un point à corriger : l'essai de rotation aurait réussi avec la seule respiration des épaules. Il compare maintenant deux instants où la respiration est la même.

## Trouvé en mesurant

L'image restait bloquée jusqu'à 10 secondes sur ordinateur, juste avant l'entrée. Le grain de la peau et de l'os était recalculé à chaque point, et la carte graphique mettait des secondes à préparer ces calculs. Le grain est maintenant calculé une seule fois, dans une petite image, et la tête est prête avant d'être montrée.

| Avant que le cerveau soit prêt, sur cet ordinateur | Avant | Après |
|---|---|---|
| Plus longue image bloquée, WebGPU (ordinateurs) | 7 à 10 s | 0,6 s |
| Plus longue image bloquée, WebGL 2 (téléphones) | 1,3 à 2,1 s | 0,1 s |
| Attente entre la tête et le cerveau prêt | 4,7 à 11,4 s | 1,1 à 1,8 s |

L'essai « le cerveau tourne à la même vitesse sur un appareil lent » échouait une fois sur huit environ. La vitesse est bonne : 3° par seconde, mesurée seconde par seconde. Mais la caméra a une inertie d'une vingtaine d'images, et l'essai mesurait juste après avoir ralenti l'affichage d'un coup. Il attend maintenant que la vitesse soit établie.

L'outil de mesure du téléphone aurait aussi mesuré la tête à la place du cerveau, puisque l'entrée s'ouvre à la première visite. Il est corrigé, et il sait maintenant mesurer l'entrée, les ondes et le miroir en un seul passage. Essayé ici sans téléphone, sur le Chrome de l'ordinateur.

## Ce qui n'est pas prouvé

- **La fluidité sur le vrai Galaxy A16.** C'est la condition de réussite du lot : elle attend le téléphone. L'essai au processeur ralenti est encourageant, mais il garde la carte graphique de l'ordinateur, bien plus rapide que celle du téléphone.
- **Aucun son.** Le plan en prévoyait un changement au passage du liquide, mais le site n'a encore aucun son.
- Seul Chrome a été essayé.
