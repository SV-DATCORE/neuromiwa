# Crédits et licences

Neuromiwa appartient à SV DATCORE, tous droits réservés : voir [LICENSE](LICENSE). Cette page énumère les éléments qui ne lui appartiennent pas. Chacun reste sous sa propre licence, et une licence accordée par SV DATCORE ne porte pas sur eux.

## Dans le site

| Élément | Licence |
| --- | --- |
| [three.js](https://threejs.org) | MIT |
| [meshoptimizer](https://github.com/zeux/meshoptimizer), décodeur livré avec three.js | MIT |
| [Next.js](https://nextjs.org) et [React](https://react.dev) | MIT |
| [Zod](https://zod.dev), contrôle des fiches | MIT |

## Le cerveau

La forme vient d'une IRM réelle, celle du cerveau d'une femme de 58 ans, publiée sous licence CC0 1.0 :

> Edlow et al., 2019, *Scientific Data*, [doi 10.1038/s41597-019-0254-8](https://doi.org/10.1038/s41597-019-0254-8). Données : [OpenNeuro ds002179](https://openneuro.org/datasets/ds002179).

Les données d'origine ne sont pas dans ce dépôt et restent sous CC0. Les modèles 3D que SV DATCORE en a tirés (découpe, nettoyage, allègement, couleurs) font partie de l'Œuvre.

La découpe en structures utilise [SynthSeg](https://github.com/BBillot/SynthSeg) (Billot et al., *Medical Image Analysis*, 2023), sous licence Apache 2.0. Ni l'outil ni ses poids ne sont dans ce dépôt.

Un modèle du [NIH 3D](https://3d.nih.gov/entries/20960) a servi de repère interne pendant les essais. Il n'est ni dans ce dépôt, ni dans le site.

## Le neurone

La forme vient d'un neurone pyramidal humain réel, relevé dans une tranche de cortex et publié sous licence CC BY 4.0 :

> Fichier `Fig1b_140312-1rm6_pyr`, archive Tamas, [NeuroMorpho.Org](https://neuromorpho.org/neuron_info.jsp?neuron_name=Fig1b_140312-1rm6_pyr) n° 107146 (RRID:SCR_002145). Étude : Molnár et al., 2016, *eLife*, [doi 10.7554/eLife.18167](https://doi.org/10.7554/eLife.18167). Base : Tecuatl, Ljungquist, Ascoli, 2024, *FASEB BioAdvances*, [doi 10.1096/fba.2024-00048](https://doi.org/10.1096/fba.2024-00048).

SV DATCORE a adouci le tracé, reconstruit la surface et dessiné les épines, la gaine de myéline et les neurones voisins (`pipeline/neurone/`).

## La tête de l'entrée

Le buste part du corps de base de [MakeHuman](http://www.makehumancommunity.org), distribué avec [MPFB2](https://github.com/makehumancommunity/mpfb2) sous licence CC0 1.0. SV DATCORE le compose, le taille et le peint dans Blender (`pipeline/entree/`). Six visages types y sont mélangés : ce n'est le portrait de personne. Les fichiers d'origine, leur provenance et leur licence sont dans `pipeline/entree/makehuman/`.

## Sources scientifiques

Les publications citées dans les fiches appartiennent à leurs auteurs et à leurs éditeurs. Elles sont référencées dans [la bibliothèque](docs/07-bibliotheque.md), jamais reproduites.

## Outils de fabrication

[Blender](https://www.blender.org) (GPL) et des bibliothèques Python libres, listées dans `pipeline/cerveau/requirements.txt`, servent à fabriquer les modèles. Ils ne sont pas livrés avec le site.
