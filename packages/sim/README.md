# packages/sim

Simulations en TypeScript pur, testables sans 3D. Aucun autre paquet n'est importé ici.

| Fichier | Rôle |
|---|---|
| `membrane.ts` | La membrane d'un neurone, d'après les équations de Hodgkin et Huxley (1952) |
| `neurone.ts` | Un neurone réduit à un point : il additionne ses entrées et déclenche une impulsion au seuil |
| `cable.ts` | La même membrane répétée le long d'un axone ; sert à vérifier la vitesse publiée |

Unités : millivolts, millisecondes, microampères par cm².

**Limite à dire au visiteur** : ces équations viennent de l'axone géant du calmar, pas d'un neurone humain. Le nombre d'entrées nécessaires (trois, rapprochées) est un réglage pour la démonstration, pas une mesure : un vrai neurone en additionne beaucoup plus.

**À venir** : la synapse (lot 8), un petit réseau.
