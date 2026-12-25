import type { VerdictSuite } from '@neuromiwa/content';

export const fr = {
  accueil: {
    titre: 'Votre cerveau et l’IA : que partagent‑ils vraiment ?', // trait d’union insécable
    titreMachine: 'l’IA', // la partie du titre écrite dans la couleur de la machine
    onglet: 'Neuromiwa : le cerveau et l’IA face à face',
    texte: 'Entrez dans un cerveau humain, puis traversez le miroir pour découvrir la machine et voir ce qui la rapproche du cerveau et ce qui l’en distingue.',
    traverser: 'Traverser le miroir',
    commencer: 'Visiter le cerveau',
    description: 'Une visite en 3D à l’intérieur du cerveau humain, face à l’intelligence artificielle : ce qui les rapproche et ce qui les distingue.',
  },
  scenes: { cerveau: 'Le cerveau entier', neurone: 'Un neurone humain', temoin: 'Scène témoin' } as Readonly<Record<string, string>>,
  lieux: {
    crane: 'Dans le crâne, face au cerveau', ouverture: 'Le cortex s’ouvre devant vous', cortex: 'Dans le cortex', coeur: 'Au cœur du cerveau',
    neurone: 'Face à un neurone, dans le cortex', somme: 'Entrée envoyée : envoyez‑en plusieurs de suite', impulsion: 'Seuil franchi : l’impulsion parcourt l’axone', plongee: 'Plongée vers un neurone…', echec: 'Cette vue n’a pas pu se charger. Réessayez dans un instant.', remontee: 'Remontée vers le cerveau…',
    vide: 'Scène vide, pour les essais', attente: 'Chargement du modèle 3D…', texte: 'Version sans 3D', panne: 'La 3D n’a pas pu être chargée. Les textes restent disponibles.',
  } as Readonly<Record<string, string>>,
  boutons: { information: 'Informations', entrer: 'Entrer dans le cerveau', sortir: 'Sortir du cerveau', structures: 'Structures', fermerListe: 'Fermer la liste', fermerCarte: 'Fermer la carte', reglages: 'Réglages', fermer: 'Fermer', charger3d: 'Charger la 3D', incliner: 'Incliner pour explorer', miroir: 'Comparer à l’IA', fermerMiroir: 'Fermer le miroir' },
  passages: { cerveau: 'Voir un neurone', neurone: 'Remonter au cerveau' } as Readonly<Record<string, string>>,
  actions: { neurone: 'Envoyer une entrée' } as Readonly<Record<string, string>>,
  // Affichée quand le visiteur vient d’envoyer une entrée, puis quand le seuil est franchi. Trois : la valeur de la simulation (packages/sim).
  explications: {
    somme: 'Une entrée seule s’efface vite. Rapprochées, elles s’additionnent : dans cette simulation, trois suffisent pour franchir le seuil.',
    impulsion: 'Vos entrées se sont additionnées jusqu’au seuil. Le neurone déclenche alors une impulsion, presque toujours de la même force, puis il lui faut un court repos avant de répondre de nouveau.',
  } as Readonly<Record<string, string>>,
  traversee: { titre: 'Introduction', avertissement: 'Vous allez entrer dans un cerveau humain.', entrer: 'Entrer', passer: 'Passer l’introduction', revoir: 'Revoir l’introduction', schematique: 'Dessin schématique', mesure: 'Forme tirée d’une IRM', source: 'Source', charge: 'Chargement du cerveau…' },
  vues: { titre: 'Vues', droite: 'Droite', gauche: 'Gauche', avant: 'Avant', dessus: 'Dessus', dessous: 'Dessous' },
  langues: 'Langue',
  regle: 'Échelle',
  signaux: { cerveau: 'Signaux présentés au ralenti', neurone: 'Signaux 1 000 fois plus lents' } as Readonly<Record<string, string>>,
  miroir: {
    poignee: 'Déplacer le miroir : plus de cerveau ou plus de machine', valeur: 'Cerveau {c} %, machine {m} %', cerveau: 'Cerveau', machine: 'Machine',
    rapproche: 'Points communs', casse: 'Différences', suivante: 'Autre comparaison ({n} sur {total})', autre: 'Voir une autre comparaison',
    illustration: 'Côté machine : une illustration, et non un véritable modèle d’IA.',
    verdicts: { 'meme-principe': 'Même principe, encore débattu', 'ressemblance-partielle': 'Ressemblance partielle', 'hypothese-debattue': 'Hypothèse débattue', 'faux-ami': 'Ressemblance trompeuse', 'sans-equivalent': 'Aucun équivalent connu' } as Readonly<Record<VerdictSuite, string>>,
  },
  carte: {
    savoirPlus: 'En savoir plus', ia: 'Et dans l’IA ?', sources: 'Sources',
    volume: '{v} cm³ dans ce cerveau',
    longueur: '{v} mm de longueur cumulée dans ce neurone',
    mesure: 'Surface mesurée sur l’IRM, limites avec les structures voisines calculées', reconstruit: 'Contour reconstruit par calcul à partir de l’IRM',
    releve: 'Tracé relevé sur un neurone humain, surface reconstruite par calcul', schematique: 'Forme dessinée : elle ne figure pas dans le relevé de ce neurone',
  },
  reglages: {
    image: 'Image 3D', auto: 'Automatique', legere: 'Légère', fine: 'Détaillée', texte: 'Texte seul',
    mouvement: 'Mouvement', selonAppareil: 'Selon mon appareil', reduit: 'Réduit',
    source: 'Ce que vous voyez',
    credits: {
      cerveau: 'Ce modèle provient d’une IRM réalisée après le décès d’une femme de 58 ans, sur son cerveau conservé dans le formol (Edlow et al., 2019, CC0). Les structures ont été délimitées par calcul, avec le logiciel SynthSeg.',
      neurone: 'Ce neurone provient du cortex d’une femme adulte. Son tracé a été relevé dans une tranche de tissu (Molnár et al., 2016), puis publié sur NeuroMorpho.Org sous le numéro 107146, avec la licence CC BY 4.0. Nous avons adouci ce tracé et reconstruit la surface des branches.',
    } as Readonly<Record<string, string>>,
    illustrations: {
      cerveau: 'Le crâne, les vaisseaux, les fibres, les signaux et les couleurs sont des illustrations.',
      neurone: 'Les épines, la gaine de myéline, les neurones voisins, les signaux et les couleurs sont des illustrations. Les branches les plus fines sont épaissies pour rester visibles.',
    } as Readonly<Record<string, string>>,
    medical: 'Ce site a une vocation pédagogique. Il ne fournit aucun avis médical.',
  },
  introuvable: { titre: 'Page introuvable', retour: 'Retour à l’accueil' },
};
export type Textes = typeof fr;
