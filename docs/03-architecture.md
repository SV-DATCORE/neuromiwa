# 3. Architecture

## Principes

1. **Le web d'abord.** Un lien suffit : ni installation, ni compte.
2. **Le contenu est séparé de la 3D.** Un scientifique corrige une fiche sans toucher à une scène.
3. **La 3D enrichit, elle ne bloque pas.** Sans 3D, tout le contenu reste lisible.
4. **Statique tant que possible.** Pas de serveur à maintenir avant d'en avoir besoin.
5. **Chaque fichier 3D a une origine et une licence connues.**

## Vue d'ensemble

```mermaid
flowchart TB
  subgraph PROD["Atelier (machine locale)"]
    D["Données ouvertes<br/>IRM Edlow, H01, NeuroMorpho, PDB"] --> B["Blender 5.3<br/>nettoyage, niveaux de détail, textures"]
    B --> O["Optimisation glTF<br/>compression, contrôle des budgets"]
    O --> M["Manifeste<br/>origine, licence, empreinte"]
  end
  subgraph CDN["Diffusion"]
    A["Stockage + CDN<br/>modèles 3D versionnés"]
    P["Pages statiques<br/>FR, HT, EN"]
  end
  subgraph NAV["Navigateur du visiteur"]
    W["Coquille web<br/>textes, menus, accessibilité"]
    E["Moteur d'immersion<br/>caméra, plongée, Miwa, qualité"]
    S["Scènes"]
    C["Simulations"]
    W <--> E
    E --> S
    S <--> C
  end
  F["Fiches et sources"] --> P
  M --> A
  P --> W
  A --> S
  subgraph PLUS["Phase 4 seulement"]
    API["Comptes, classes, tuteur IA"]
  end
  W -.-> API
```

## Choix techniques

Versions relevées le 23/12/2026, à figer au démarrage.

| Brique | Choix | Pourquoi |
|---|---|---|
| Site | Next.js 16, React 19, TypeScript strict | Pages rapides et référencées ; la scène 3D reste vivante quand on change de page |
| 3D | Three.js r188, sans surcouche | Licence MIT. Le moteur ne dépend pas de React : la page le lance et l'arrête (décision D12) |
| Rendu | `WebGPURenderer`, avec repli automatique WebGL 2 | Rapide sur les appareils récents, compatible avec les anciens |
| Effets visuels | TSL, le langage de shaders de Three.js | Un seul code pour WebGPU et WebGL 2 |
| Contenu | Fiches JSON courtes et schéma validé à la construction | Une fiche incomplète ou non relue ne peut pas être publiée |
| Simulations | Fonctions TypeScript pures, dans le fil principal | Testables sans 3D ; passage en Web Worker seulement si une mesure dépasse 4 ms par image |
| Modèles 3D | glTF binaire, compression Meshopt et KTX2 | Standard ouvert, chargement rapide |
| Tests | Vitest et Playwright | Calculs, parcours, captures d'écran |
| Base de données | Aucune avant la phase 4, puis PostgreSQL | Rien à sécuriser inutilement |

## Organisation du dépôt

```
neuromiwa/
├── apps/web/              pages, navigation, langues, référencement
├── packages/
│   ├── engine/            caméra, plongée, Miwa, qualité, entrées
│   ├── scenes/            un dossier par scène
│   ├── sim/               neurone, synapse, petit réseau
│   ├── content/           fiches, analogies, sources, schémas
│   └── ui/                composants et charte graphique
├── pipeline/
│   ├── cerveau/           de l'IRM à la surface, puis aux structures
│   ├── blender/           scripts Python sans interface
│   └── optimize/          compression et contrôle des budgets
├── assets/manifest.json   origine, version, licence, auteur, citation exigée, modifications, empreinte
├── docs/
└── tests/
```

Règle de dépendance :

- `web` assemble tout et tient la liste ordonnée des scènes ;
- `scenes` peut importer `engine`, `sim`, `ui` et les identifiants de `content` ;
- `engine`, `sim`, `content` et `ui` ne s'importent pas entre eux. Le moteur reçoit la liste des scènes, il n'en importe aucune ;
- pour Miwa, `ui` dessine la ligne du miroir, le moteur coupe l'image 3D au même endroit, `web` relie les deux et affiche le panneau à partir de `content` ;
- un contrôle automatique refuse tout import interdit.

Les flèches du schéma d'ensemble montrent les échanges à l'exécution, pas les imports.

Les fichiers lourds (données brutes, fichiers .blend, modèles exportés) restent hors de Git, dans un stockage versionné et sauvegardé hors de la machine locale. Le manifeste les relie par leur empreinte.

## Le contrat d'une scène

Ajouter une échelle, c'est ajouter un dossier et une ligne dans la liste des scènes. Le moteur ne change pas ; seuls les raccords avec les deux voisines sont à revérifier. Chaque scène déclare :

| Élément | Rôle |
|---|---|
| Identifiant et échelle | Place dans la plongée |
| Face cerveau, face machine | Les deux côtés de Miwa. La face machine est facultative : la scène l'annonce (`aMiroir`) et reçoit la place du miroir (`couper`, de 1, tout le cerveau, à 0, toute la machine) |
| Entrée et sortie de caméra | Un point d'arrivée et un point de départ, dans l'unité de la scène, sans nommer la voisine |
| Entrée animée (facultative) | Une mise en scène jouée une seule fois pendant que la scène se charge (`entree`). Elle finit exactement sur la vue de départ de la scène |
| Points d'intérêt | Lien vers les fiches |
| Simulation | Manipulation associée |
| Budgets | Poids, triangles, mémoire par niveau de qualité |
| Équivalent texte | Version légère et lecteurs d'écran |
| Étiquettes de fidélité | Portées par chaque objet, pas par la scène : Mesuré, Reconstruit ou Schématique, avec l'espèce et l'échelle réelle |

### Changer d'échelle sans se perdre

Du cerveau (environ 15 cm) à la synapse (moins d'un micromètre), le rapport dépasse 100 000 ; à l'atome, il approche du milliard. Une scène unique perdrait en précision numérique. Donc :

- chaque échelle vit dans **sa propre scène**, avec sa propre unité ;
- la plongée est un **raccord** : la caméra arrive sur un point, un voile de profondeur passe, la scène suivante prend le relais avec le même mouvement ;
- la scène suivante se charge **pendant** l'approche ;
- une règle d'échelle reste toujours visible à l'écran.

## Données du contenu

```mermaid
erDiagram
  PARCOURS ||--o{ ETAPE : contient
  ETAPE }o--|| SCENE : "se passe dans"
  SCENE ||--o{ POINT : montre
  POINT }o--|| CONCEPT : explique
  ANALOGIE }o--|| CONCEPT : "côté cerveau"
  ANALOGIE }o--|| CONCEPT : "côté machine"
  ANALOGIE }o--o{ SOURCE : cite
  CONCEPT }o--o{ SOURCE : cite
  SCENE }o--o{ MODELE_3D : utilise
  MODELE_3D }o--|| LICENCE : "sous"
  CONCEPT ||--|{ TEXTE : "décliné en"
  ANALOGIE ||--|{ TEXTE : "décliné en"
  TEXTE ||--o{ RELECTURE : "validé par"
```

**Textes et relectures.** Un texte correspond à une langue et un niveau. Il porte un numéro de révision et un statut : brouillon, relu, publié. Le français fait référence ; l'anglais, langue par défaut du public international, est relu par une personne de langue maternelle anglaise. Chaque traduction note la révision française qu'elle traduit, et la page signale une traduction en retard. Un brouillon s'affiche en préversion, jamais en ligne. Une relecture porte un nom, une spécialité et une date.

Chaque vue a une adresse partageable : langue, scène, face, niveau. Un enseignant envoie un lien et la classe arrive au bon endroit.

**Où sont les textes.** Dans `packages/content` : `fiches/structures.json` (cartes), `fiches/approfondir.json` (« En savoir plus » et « Dans l'IA ? »), `comparaisons/comparaisons.json` (Miroir) et `sources/sources.json` (registre). Un test vérifie que chaque comparaison garde le verdict et les sources du [socle scientifique](02-science.md). Une nouvelle comparaison demande aussi la place de son icône, dans `packages/scenes/src/places.ts` ; un test le rappelle.

## Budgets de performance

Objectifs de départ, à confirmer en phase 1 sur un vrai téléphone. Les poids sont ceux qui passent par le réseau, une fois les textes et le code compressés par l'hébergeur.

| | Léger | Mobile | Bureau |
|---|---|---|---|
| Affichage | Images et texte | 30 i/s | 60 i/s |
| Premier contenu utile : texte et image fixe | 0,5 Mo | 0,5 Mo | 1 Mo |
| Première scène, niveau silhouette | Aucune | 3 Mo | 5 Mo |
| Par scène | 0,5 Mo | 8 Mo | 25 Mo |
| Triangles visibles | Aucun | 300 000 | 1 500 000 |
| Couches translucides superposées | Aucune | 2 | 4 |
| Résolution de rendu, maximum | Aucune | 1,25 × (mesuré sur l'A16) | 2 × |
| Mémoire graphique, une scène avec ses deux faces | Aucune | 110 Mo | 450 Mo |
| Mémoire graphique, total chargé, plongée comprise | Aucune | 250 Mo | 1 Go |

Pendant la plongée, deux scènes sont en mémoire à la fois : c'est le total qui compte. **Téléphone de référence : Samsung Galaxy A16 4G** (SM-A165M/DS, puce Helio G99), un modèle d'entrée de gamme (écran 1080 × 2340, 4 ou 8 Go de mémoire). S'il tient la cadence, la plupart des téléphones récents devraient la tenir. Connexion de référence : 5 Mbit/s. Navigateurs visés : Chrome Android, Safari iOS, et Chrome, Edge, Firefox et Safari sur ordinateur, deux dernières versions majeures. Ailleurs, version légère.

Le moteur choisit le niveau au départ, le baisse si l'affichage ralentit, et le visiteur peut le changer.

## Accessibilité et sécurité des personnes

- **Épilepsie** : un site sur le cerveau est plein d'éclairs. Jamais plus de trois flashs par seconde (WCAG 2.3.1), vérifié par test sur les vues fixes et sur les déplacements de caméra. Les décharges sont montrées par des ondes douces.
- Mouvement réduit : la plongée devient un fondu.
- Tout se fait au clavier ; chaque scène a son équivalent texte.
- La couleur n'est jamais le seul repère : cerveau et machine diffèrent aussi par la forme.
- Objectif : WCAG 2.2 niveau AA.

## Sécurité et vie privée

- Phases 1 à 3 : aucun compte. La progression reste dans le navigateur.
- Mesure d'audience sans cookie ni identifiant.
- Politique de sécurité de contenu : aucun script tiers ; scripts de la page autorisés par empreinte calculée à la construction ; exceptions limitées aux décodeurs 3D (WebAssembly et workers). Réalisé au lot 4, à valider sur l'hébergement réel.
- Aucune clé secrète dans le navigateur.
- Phase 4 : public en partie mineur, donc données minimales, consentement et comptes gérés par l'école.
- Tuteur IA (phase 4) : répond seulement à partir des fiches validées, cite sa source, refuse le diagnostic médical, limite le nombre de requêtes. Modèle choisi à ce moment, sur test de qualité et de coût.

## Décisions enregistrées

| # | Décision | Écarté | À revoir si |
|---|---|---|---|
| D1 | Three.js pour le site | Unity Web, Unreal | Le projet devient surtout une application de casque VR |
| D2 | WebGPU avec repli WebGL 2 | WebGL seul | E2 montre des défauts en WebGPU. On garde alors le même moteur, forcé en WebGL 2 : aucun shader à réécrire. |
| D3 | Statique, sans compte | Serveur dès le départ | Des écoles demandent un suivi |
| D4 | Une scène par échelle | Un monde continu | L'essai E5 a réussi au lot 7, sur ordinateur et sur l'A16 (58 images par seconde pendant la plongée). À revoir si une échelle future saccade. Repli prévu : le fondu du mode « mouvement réduit » pour tous. |
| D5 | Données CC BY et CC0 seulement | Licences NC et SA | Accord écrit d'un titulaire |
| D6 | Fiches dans Git | Outil d'édition en ligne | Plus de trois rédacteurs non techniques |
| D7 | Export statique complet, sur un CDN dont on règle les en-têtes ; hébergeur à choisir avant E2 | Rendu à la demande | Une page doit être calculée à chaque visite |
| D8 | Notre propre cerveau, à partir de l'IRM CC0 d'Edlow (2019) | Modèle NIH, gardé comme repère interne | La découpe échoue malgré les deux replis du plan |
| D9 | Le doigt commande, l'inclinaison est un bonus qu'on active | Inclinaison seule | Jamais : l'A16 n'a pas de gyroscope et la norme WCAG 2.5.4 l'exige |
| D10 | WebGL 2 sur téléphone, confirmé au lot 2 | WebGPU comme référence | WebGPU ne plante plus sur l'A16 et y devient plus rapide |
| D11 | Cartes en HTML, non modales, au-dessus de la scène ; sur téléphone, elles attendent derrière une icône posée sur leur élément | Panneaux dessinés en 3D | Un test montre qu'elles cassent l'immersion |
| D12 | Moteur en Three.js seul | React Three Fiber | Une scène demande beaucoup d'éléments liés à l'état de la page |
| D13 | Tous les textes en JSON, trois langues côte à côte | MDX | Un texte a besoin d'images ou de mise en forme : au lot 5, 80 mots au plus tiennent bien en JSON |
| D14 | L'adresse de la page est la seule mémoire de la structure choisie | État interne | Jamais : lien partagé, bouton Retour et version sans script en dépendent |
| D15 | Toute animation suit l'horloge du moteur, qu'on peut figer | Horloge du navigateur | Jamais : le contrôle des flashs en dépend |
| D16 | Miroir : une seule image 3D, coupée à une place réglable, ouverte par `#miroir` dans l'adresse | Deux scènes côte à côte, ou une scène qui se retourne | La face machine d'une échelle demande une autre caméra |
| D17 | L'entrée se joue dans la même scène 3D que le cerveau : fichier léger d'abord (0,18 Mo), cerveau chargé pendant l'animation | Une vidéo, ou une page à part | L'A16 ne tient pas l'entrée et le chargement ensemble |
| D18 | Peau, os et membranes dessinés par calcul autour d'un ellipsoïde ajusté à notre cerveau ; les épaisseurs publiées sont écrites une seule fois (`couches.json`) | Modèles sculptés à la main | Une vraie forme de crâne, libre de droits, remplace le calcul |
| D19 | Le grain des matières est calculé une fois dans une image 3D de 64 points de côté, puis lu | Bruit recalculé à chaque point (`mx_noise_float`) | Jamais sans mesure : ce calcul bloquait l'image jusqu'à 10 secondes |
| D20 | Plongée : l'échelle suivante se prépare pendant que le visiteur regarde le tissu, la caméra garde son élan, et la dernière image grandit puis se fond dans la nouvelle | Écran de chargement, ou coupe franche | Deux échelles ne tiennent pas ensemble dans la mémoire de l'A16 |
| D21 | L'impulsion est calculée par les équations de Hodgkin et Huxley, dans `packages/sim`, puis lue par la 3D | Animation dessinée à la main | Une fiche a besoin d'un modèle propre au neurone humain |
| D22 | Une échelle qui ne se charge pas laisse le visiteur où il est, avec un message ; elle n'est redemandée que sur un nouveau geste | Page de panne, ou essais sans fin | Jamais : les essais sans fin videraient le forfait et la batterie |
| D23 | Les pièces d'une même famille partagent une matière, et leurs valeurs changent d'une pièce à l'autre ; une matière qui n'apparaît qu'au clic est préparée au chargement | Une matière par pièce : 28 programmes graphiques, 3,7 s de saccades sur l'A16 | Le téléphone de référence prépare ses programmes en parallèle |

## Points techniques encore incertains

- **Firefox et WebGPU** : web.dev et caniuse se contredisent. Le repli WebGL 2 couvre le risque.
- **VR avec `WebGPURenderer`** : non vérifié. À tester avant toute promesse de VR.
- **TSL évolue** : version figée, mise à jour volontaire seulement.
- **`@react-three/xr`** : licence non standard, à lire avant de l'adopter.

## Signature

Pied de page de toutes les pages : Powered by [SV DATCORE](https://svdatcore.com), selon la règle de l'agence (seul le nom est cliquable, insécable, non souligné, centré sur mobile).
