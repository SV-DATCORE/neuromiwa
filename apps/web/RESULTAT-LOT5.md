# Lot 5 : démo A

**23/12/2026. Réussi.** Contrôlé sur ordinateur, puis [mesuré sur le vrai Galaxy A16](../../tests/telephone/RESULTAT.md) : 59 images par seconde avec les ondes, 59,6 avec le miroir ouvert.

![Entrée](preuves/lot5-entree.jpg)
![Miroir et cartes](preuves/lot5-miroir.jpg)

## Ce qui existe

- **Une entrée qui parle du cerveau et de l'IA** : un miroir coupe l'image, le cerveau à gauche, la machine à droite. Une onde le traverse.
- **Un bouton « Comparer à l'IA »** dans la visite. La ligne se déplace au doigt, à la souris et au clavier. L'adresse `#miroir` se partage.
- **Quatre comparaisons**, chacune avec un verdict, ce qui rapproche et ce qui sépare.
- **« En savoir plus » et « Dans l'IA ? »** sur les cartes, avec leurs sources. Miroir ouvert, « Dans l'IA ? » s'ouvre en premier.
- **L'électricité en ondes**, annoncée comme très ralentie.

La face machine est une illustration, dessinée par `pipeline/miroir`. Le site le dit à l'écran.

## Contrôles

| Contrôle | Résultat |
|---|---|
| Tests unitaires | 141 réussis, 98 % des lignes mesurées |
| Parcours dans Chrome, ordinateur et format téléphone | 67 réussis ; 5 contrôles des flashs faits seulement sur ordinateur |
| Flashs, sur 14 situations, miroir ouvert compris | 2 par seconde au plus ; limite : 3 |
| Premier écran transféré | 0,24 Mo sur téléphone, 0,25 Mo sur ordinateur |
| Première scène transférée | 1,74 Mo sur téléphone, 3,23 Mo sur ordinateur |

## Relecture du code

Une relecture indépendante a signalé six défauts. Cinq se produisaient vraiment et sont corrigés, chacun avec son test (`tests/parcours/miroir-details.spec.ts`) :

- en pause, l'onde de l'entrée ne suivait plus le miroir ni la taille de l'écran ;
- fermer une carte par-dessus le miroir faisait perdre le clavier ;
- le bouton Retour aussi ;
- le lecteur d'écran n'annonçait ni la nouvelle comparaison, ni la place du miroir en toutes lettres ;
- avec le mouvement réduit choisi dans le site, le miroir se fermait avec retard.

Le sixième, une ligne décalée par le clavier, ne s'est pas reproduit dans Chrome. La protection est posée quand même.

## Changé ensuite, à la demande de SV DATCORE (23/12/2026)

- **Plus de bouton d'arrêt** : le bouton pause de l'entrée et « Couper le mouvement » sont retirés. Le réglage « Mouvement : réduit » les remplace, dans « Réglages », sur l'accueil comme dans la visite.
- **La rotation du cerveau repart** 4 secondes après un geste ou un changement de vue. Avant, le premier geste l'arrêtait pour toujours.
- **Même vitesse partout** : 3° par seconde. Avant, un appareil lent tournait plus lentement.
- Le cerveau reste immobile sous une carte ouverte, et de près. Contrôlé par `tests/parcours/mouvement.spec.ts`.

## Ce qui n'est pas prouvé

- L'onde de l'entrée n'est contrôlée que par le calcul, pas par la mesure des flashs à l'écran.
- Tous les textes sont des brouillons. Seul Chrome a été essayé.

Sur téléphone, les cartes ne s'ouvrent plus d'elles-mêmes : chaque élément porte une icône d'information, des deux côtés du miroir. Fermer la carte laisse le miroir ouvert.
