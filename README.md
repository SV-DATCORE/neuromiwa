# NEUROMIWA

> **Tous droits réservés, © 2026 SV DATCORE.** Ce dépôt se consulte, il ne se réutilise pas : toute utilisation demande d'abord l'autorisation écrite de SV DATCORE ou une licence payante. Écrivez à [contact@svdatcore.com](mailto:contact@svdatcore.com). Conditions complètes : [LICENSE](LICENSE).
>
> **All rights reserved.** You may read this repository, not reuse it. Any use requires prior written permission or a paid license from SV DATCORE.

**Entrez dans le cerveau. Comprenez l'IA.**
*Antre nan sèvo a. Konprann IA.*
*Step inside the brain. Understand AI.*

Plateforme web immersive de SV DATCORE : on descend du cerveau entier jusqu'à la synapse, et aux étages clés un miroir montre l'équivalent dans la machine, avec ce qui se ressemble et ce qui diffère.

**Voir le site** : [neuromiwa.vercel.app](https://neuromiwa.vercel.app)

## Où en est le projet

| Étape | Résultat |
|---|---|
| [Première forme du cerveau](essais/l1-premiere-forme/RESULTAT.md), tirée d'une IRM réelle | Réussi |
| [Téléphone de référence](tests/telephone/RESULTAT.md), Galaxy A16 | 59 images par seconde pendant 10 minutes |
| [Cerveau complet](essais/l3-cerveau-complet/RESULTAT.md) | 23 structures nommées, décor du crâne et du tissu |
| [Socle du site](apps/web/RESULTAT.md) | Moteur, cartes, français, créole haïtien et anglais |
| [Le cerveau face à l'IA](apps/web/RESULTAT-LOT5.md) | 59 images par seconde sur le téléphone de référence |
| [De la peau au cortex](apps/web/RESULTAT-LOT6.md) | 46 images par seconde au plus bas sur le téléphone de référence |
| [Au cœur d'un neurone](apps/web/RESULTAT-LOT7.md) | 58 images par seconde pendant la plongée, 60 devant le neurone |

La suite : la synapse.

## Comprendre le projet

- [Socle scientifique](docs/02-science.md) : comparaisons et verdicts, chiffres, sources
- [Architecture](docs/03-architecture.md) : technique, budgets, accessibilité, sécurité
- [Bibliothèque](docs/07-bibliotheque.md) : toutes les sources citées

| Dossier | Contenu |
|---|---|
| `apps/web` | Le site |
| `packages` | Moteur, scènes, simulations, fiches, composants |
| `pipeline` | De l'IRM au modèle 3D léger |
| `assets` | Manifeste des origines et licences |
| `essais` | Un dossier par essai |
| `tests` | Parcours, téléphone, flashs, dépendances |

## Règles du projet

- Aucune comparaison sans source ni verdict.
- On s'inspire des autres modèles pour les faits et les idées, on ne copie pas leurs formes.
- Aucun modèle 3D sans origine et licence notées ; données de départ CC BY et CC0 seulement.
- Tout contenu existe aussi sans 3D.
- Jamais plus de trois flashs par seconde.
- Français, créole haïtien et anglais avancent ensemble.

## Pour l'équipe

Node 22.12 ou plus récent, et pnpm.

```powershell
pnpm install --ignore-scripts
```

```powershell
pnpm controler
```

`pnpm controler` vérifie les types, les tests, la construction et les parcours. `pnpm servir` ouvre ensuite le site construit sur http://localhost:4180. Vercel publie chaque envoi sur `main`, avec les en-têtes de sécurité de [vercel.json](vercel.json).

## Licence

Neuromiwa appartient à SV DATCORE et n'est pas un logiciel libre. Installer, copier, modifier, héberger, vendre ou réutiliser ce projet, ses modèles 3D, ses fiches ou ses textes demande une autorisation écrite ou une licence payante, **avant** de commencer. Voir [LICENSE](LICENSE), et écrire à [contact@svdatcore.com](mailto:contact@svdatcore.com).

Les éléments de tiers gardent leur propre licence : voir [CREDITS.md](CREDITS.md).

Powered by [SV DATCORE](https://svdatcore.com)
