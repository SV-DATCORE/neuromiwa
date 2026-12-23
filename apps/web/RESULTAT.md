# Lot 4 : le socle du site

**23/12/2026. Réussi.** La scène vide passe tous les contrôles, et le cerveau du lot 3 tourne dans le vrai site.

![Téléphone](preuves/telephone.jpg)
![Ordinateur](preuves/ordinateur.jpg)

## Ce qui existe

- **82 pages** : adresse de départ, accueil, une page par structure et par langue. Un lien partagé ouvre la bonne carte.
- **Un moteur commun** : une nouvelle échelle s'ajoute par un dossier et une ligne, sans toucher au moteur.
- **Des petites cartes** pour 23 structures, ouvertes au doigt, à la souris, au clavier ou par lien.
- **Trois langues** : français, créole haïtien, anglais. Le site s'ouvre dans la langue du navigateur, ou en anglais si elle n'est pas proposée. Un menu déroulant, dans les Réglages, permet d'en changer, et ce choix est gardé. Un lien partagé garde sa langue.
- **Réglages** : image légère, fine ou sans 3D ; mouvement réduit.
- **Sans 3D et sans script**, les cartes restent lisibles.

## Contrôles

| Contrôle | Résultat |
|---|---|
| Tests unitaires | 80 réussis, 97 % des lignes mesurées |
| Parcours dans Chrome, ordinateur et format téléphone | 41 réussis ; 3 contrôles des flashs faits seulement sur ordinateur |
| Accessibilité (axe, WCAG AA) | Aucun défaut repéré sur 6 pages, la liste et les réglages |
| Flashs, sur 12 situations et déplacements | 2 par seconde au plus ; limite : 3 |
| Premier écran transféré | 0,17 Mo sur téléphone, 0,18 Mo sur ordinateur |
| Première scène transférée | 1,69 Mo sur téléphone, 3,07 Mo sur ordinateur |
| Sécurité | Scripts autorisés un par un, aucun fichier venu d'un autre site |
| Mise en ligne avec des textes non relus | Refusée, essai fait |

Une relecture indépendante du code a trouvé huit défauts, tous corrigés.

## Ce qui n'est pas prouvé

- « Format téléphone » veut dire ici la taille d'écran, simulée sur ce PC. Le vrai Galaxy A16 a été mesuré ensuite, au [lot 2](../../tests/telephone/RESULTAT.md).
- Seul Chrome a été essayé, ni Safari ni Firefox.
- Tous les textes sont des brouillons, dans les trois langues.
- Les flashs sont mesurés sur les déplacements automatiques, pas quand le visiteur tourne le cerveau très vite avec le doigt.
- Aucun hébergement n'est choisi : les en-têtes de sécurité sont prêts dans `_headers`, à vérifier chez l'hébergeur.

## À retenir

Pour mesurer les flashs, il faut la moyenne de tous les points d'une zone. Réduire l'image d'un coup n'en garde que quelques-uns et invente des flashs. Deux tests vérifient l'appareil de mesure lui-même.

## Commandes

| But | Commande |
|---|---|
| Construire | `pnpm build` |
| Voir le site construit | `pnpm servir`, puis http://localhost:4180 |
| Tout contrôler | `pnpm controler` |

En ligne, la construction demande `NEUROMIWA_MODE=en-ligne` et `NEUROMIWA_ADRESSE`.
