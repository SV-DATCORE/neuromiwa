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
  scenes: { cerveau: 'Le cerveau entier', temoin: 'Scène témoin' } as Readonly<Record<string, string>>,
  lieux: {
    crane: 'Dans le crâne, face au cerveau', ouverture: 'Le cortex s’ouvre devant vous', cortex: 'Dans le cortex', coeur: 'Au cœur du cerveau',
    vide: 'Scène vide, pour les essais', attente: 'Chargement du modèle 3D…', texte: 'Version sans 3D', panne: 'La 3D n’a pas pu être chargée. Les textes restent disponibles.',
  } as Readonly<Record<string, string>>,
  boutons: { entrer: 'Entrer dans le cerveau', sortir: 'Sortir du cerveau', structures: 'Structures', fermerListe: 'Fermer la liste', fermerCarte: 'Fermer la carte', reglages: 'Réglages', fermer: 'Fermer', charger3d: 'Charger la 3D', incliner: 'Incliner pour explorer', miroir: 'Comparer à l’IA', fermerMiroir: 'Fermer le miroir' },
  traversee: { titre: 'Introduction', avertissement: 'Vous allez traverser la peau et l’os. Aucune image de sang.', entrer: 'Entrer', passer: 'Passer l’introduction', revoir: 'Revoir l’introduction', schematique: 'Dessin schématique', mesure: 'Forme tirée d’une IRM', source: 'Source', charge: 'Chargement du cerveau…' },
  vues: { titre: 'Vues', droite: 'Droite', gauche: 'Gauche', avant: 'Avant', dessus: 'Dessus', dessous: 'Dessous' },
  langues: 'Langue',
  regle: 'Échelle',
  signaux: { cerveau: 'Signaux présentés au ralenti' } as Readonly<Record<string, string>>,
  miroir: {
    poignee: 'Déplacer le miroir : plus de cerveau ou plus de machine', valeur: 'Cerveau {c} %, machine {m} %', cerveau: 'Cerveau', machine: 'Machine',
    rapproche: 'Points communs', casse: 'Différences', suivante: 'Autre comparaison ({n} sur {total})', autre: 'Voir une autre comparaison',
    illustration: 'Côté machine : une illustration, et non un véritable modèle d’IA.',
    verdicts: { 'meme-principe': 'Même principe, encore débattu', 'ressemblance-partielle': 'Ressemblance partielle', 'hypothese-debattue': 'Hypothèse débattue', 'faux-ami': 'Ressemblance trompeuse', 'sans-equivalent': 'Aucun équivalent connu' } as Readonly<Record<VerdictSuite, string>>,
  },
  carte: {
    savoirPlus: 'En savoir plus', ia: 'Et dans l’IA ?', sources: 'Sources',
    volume: '{v} cm³ dans ce cerveau',
    mesure: 'Surface mesurée sur l’IRM, limites avec les structures voisines calculées', reconstruit: 'Contour reconstruit par calcul à partir de l’IRM',
  },
  reglages: {
    image: 'Image 3D', auto: 'Automatique', legere: 'Légère', fine: 'Détaillée', texte: 'Texte seul',
    mouvement: 'Mouvement', selonAppareil: 'Selon mon appareil', reduit: 'Réduit',
    source: 'Ce que vous voyez',
    credit: 'Ce modèle provient d’une IRM réalisée après le décès d’une femme de 58 ans, sur son cerveau conservé dans le formol (Edlow et al., 2019, CC0). Les structures ont été délimitées par calcul, avec le logiciel SynthSeg.',
    illustration: 'Le crâne, les vaisseaux, les fibres, les signaux et les couleurs sont des illustrations.',
    medical: 'Ce site a une vocation pédagogique. Il ne fournit aucun avis médical.',
  },
  introuvable: { titre: 'Page introuvable', retour: 'Retour à l’accueil' },
};
export type Textes = typeof fr;
