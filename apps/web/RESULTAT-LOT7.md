# Lot 7 : le neurone

**23/12/2026. Réussi.** Contrôlé sur ordinateur, puis [mesuré sur le vrai Galaxy A16](../../tests/telephone/RESULTAT.md) : 58,4 images par seconde pendant la plongée, 60 devant le neurone.

![Du tissu au neurone, sur ordinateur](preuves/lot7-plongee.jpg)
![La même visite, au format téléphone](preuves/lot7-telephone.jpg)

## Ce qui existe

Depuis l'intérieur du cerveau, « Voir un neurone » fait plonger dans le tissu. Les fibres grandissent, puis se fondent dans un neurone humain. Rien ne s'arrête et la page ne se recharge pas.

- **Un vrai neurone.** Un neurone pyramidal humain, relevé dans une tranche de cortex et publié en accès libre (NeuroMorpho.Org n° 107146, CC BY 4.0). Le trajet et la longueur des branches sont ceux du relevé. Les épines, la gaine et les neurones voisins sont dessinés par nous, et le site le dit.
- **On déclenche une impulsion.** « Envoyer une entrée » : une seule s'efface, trois rapprochées font franchir le seuil, et l'onde part dans l'axone. L'écran indique que le temps est ralenti 1 000 fois.
- **L'impulsion est calculée**, avec les équations publiées par Hodgkin et Huxley en 1952. Elles viennent de l'axone géant du calmar, pas d'un neurone humain : la carte le précise. Le nombre de trois entrées est un réglage de démonstration.
- **Cinq cartes** : corps cellulaire, dendrites, épines, axone, gaine de myéline, avec leurs textes longs, en trois langues.
- **Le miroir continue ici.** Deux comparaisons : le neurone face au neurone artificiel, l'impulsion face à la valeur d'activation. Verdict des deux : ressemblance partielle.
- **On passe d'une échelle à l'autre** par le bouton, par le bouton Retour du navigateur, ou en continuant de zoomer au-delà du plus près. Chaque échelle et chaque carte a son adresse à partager.
- **Mouvement réduit** : un fondu remplace la plongée. **Sans 3D ou sans script** : les mêmes liens et les mêmes cartes.
- **Si le neurone ne se charge pas**, on reste dans le cerveau, un message le dit, et un nouvel appui réessaie.

## Comment la plongée reste continue

Pendant que le visiteur regarde le tissu, le neurone se charge et se prépare. Au clic, la caméra avance tout de suite. Après une seconde, la dernière image du cerveau grandit et s'efface sur le neurone déjà en mouvement. Si le neurone tarde, la caméra continue d'avancer au lieu de se figer.

## Contrôles

| Contrôle | Résultat |
|---|---|
| Tests unitaires | 389 sur 389, 98 % des lignes couvertes ; 13 sur 13 pour la fabrication du modèle |
| Simulation | Retrouve la vitesse publiée en 1952, 18,8 m/s, à 5 % près |
| Parcours dans Chrome, ordinateur et format téléphone | 172 essais : 158 réussis, 13 sautés car prévus pour un seul format, 1 échec. Il venait de l'essai lui-même, qui mesurait le retour avant que le cerveau soit chargé ; corrigé, il passe |
| Plongée, sur cet ordinateur | La plus longue image dure 17 ms sur les deux formats : aucune image perdue |
| Flashs, plongée et appuis répétés compris | 2 par seconde au plus au neurone, aucun rouge ; limite : 3 |
| Page du neurone, transférée | 1,88 Mo au format téléphone (limite 3), 4,26 Mo sur ordinateur (limite 6) |
| Triangles | 173 187 sur téléphone (limite 300 000), 491 713 sur ordinateur (limite 1,5 million) |

## Relecture du code

Une relecture indépendante a trouvé onze points, dont un grave. Tous sont corrigés :

| Défaut | Correction |
|---|---|
| Un neurone impossible à charger était redemandé à chaque image, sans fin | Un seul essai automatique ; ensuite, seulement sur un geste du visiteur. Vérifié par un essai |
| Un échec pendant la plongée faisait disparaître le cerveau | On revient dans le cerveau, avec un message. Vérifié par un essai |
| Des entrées retirées de l'écran comptaient encore dans le calcul : un seul appui pouvait suffire | Une entrée ne compte qu'à son arrivée. Vérifié par un test |
| En revenant sur ses pas, une structure pouvait rester isolée sans carte | Le choix est rétabli au demi-tour |
| Le décor du tissu occupait deux fois la mémoire | Les deux échelles partagent la même image |
| Un chargement interrompu laissait des restes en mémoire | Tout est rendu |
| Une attente sans fin bloquait les gestes | Au bout de 30 secondes, retour au cerveau |
| Au retour, des entrées passées arrivaient toutes ensemble | Le passé est ignoré |
| Des bornes inversées dans les couleurs, tolérées mais non garanties sur toutes les cartes graphiques | Remises dans l'ordre, au cerveau aussi |
| Première ouverture du miroir au neurone : un à-coup possible | La face machine est préparée d'avance |
| Le titre de l'onglet ne suivait pas | Il suit, une fois la caméra arrivée |

## Trouvé en mesurant

Une première correction du titre de l'onglet avait introduit une image de 83 à 150 ms au moment du clic. Chrome redessine sa barre d'onglets sur la même carte graphique, et la 3D attend. Le titre change maintenant trois secondes après l'échange des scènes, quand la caméra est posée : l'image longue existe encore, une fois, mais plus pendant le mouvement. La mesure de fluidité tourne désormais seule (`pnpm fluidite`), avec une limite de 60 ms par image.

## Trouvé sur le téléphone

La mesure sur l'A16 a révélé deux défauts invisibles sur l'ordinateur : une première visite saccadée pendant 3,7 secondes, et une image bloquée 200 ms au premier choix d'une structure. Les 23 structures du cerveau partagent maintenant deux matières au lieu d'en avoir une chacune. Détail et chiffres : [le Galaxy A16](../../tests/telephone/RESULTAT.md).

## Ce qui n'est pas prouvé

- **Le pincement** pour plonger n'a été vérifié que par le calcul, pas avec de vrais doigts.
- Seul Chrome a été essayé.
