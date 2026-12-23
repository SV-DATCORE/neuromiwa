import type { Textes } from './fr';

export const en: Textes = {
  accueil: {
    titre: 'Your brain and AI: what do they really have in common?',
    titreMachine: 'AI',
    onglet: 'Neuromiwa: the brain and AI, side by side',
    texte: 'Step inside a human brain, then step through the mirror to discover the machine and see what the two share and what sets them apart.',
    traverser: 'Step through the mirror',
    commencer: 'Explore the brain',
    description: 'A 3D tour inside the human brain, side by side with artificial intelligence: what they share and what sets them apart.',
  },
  scenes: { cerveau: 'The whole brain', temoin: 'Test scene' },
  lieux: {
    crane: 'Inside the skull, facing the brain', ouverture: 'The cortex opens up before you', cortex: 'Inside the cortex', coeur: 'Deep inside the brain',
    vide: 'Empty scene, for testing', attente: 'Loading the 3D model…', texte: 'Text-only version', panne: 'The 3D view could not be loaded. All the text is still available.',
  },
  boutons: { entrer: 'Enter the brain', sortir: 'Leave the brain', structures: 'Structures', fermerListe: 'Close the list', fermerCarte: 'Close the card', reglages: 'Settings', fermer: 'Close', charger3d: 'Load the 3D view', incliner: 'Tilt to explore', miroir: 'Compare with AI', fermerMiroir: 'Close the mirror' },
  traversee: { titre: 'Intro', avertissement: 'You are about to pass through skin and bone. No blood is shown.', entrer: 'Enter', passer: 'Skip intro', revoir: 'Replay intro', schematique: 'Schematic drawing', mesure: 'Shape derived from an MRI scan', source: 'Source', charge: 'Loading the brain…' },
  vues: { titre: 'Views', droite: 'Right', gauche: 'Left', avant: 'Front', dessus: 'Top', dessous: 'Bottom' },
  langues: 'Language',
  regle: 'Scale',
  signaux: { cerveau: 'Signals shown in slow motion' },
  miroir: {
    poignee: 'Move the mirror: more brain or more machine', valeur: 'Brain {c}%, machine {m}%', cerveau: 'Brain', machine: 'Machine',
    rapproche: 'Similarities', casse: 'Differences', suivante: 'Another comparison ({n} of {total})', autre: 'View another comparison',
    illustration: 'Machine side: an illustration, not an actual AI model.',
    verdicts: { 'meme-principe': 'Same principle, still debated', 'ressemblance-partielle': 'Partial similarity', 'hypothese-debattue': 'Debated hypothesis', 'faux-ami': 'Misleading similarity', 'sans-equivalent': 'No known equivalent' },
  },
  carte: {
    savoirPlus: 'Learn more', ia: 'What about AI?', sources: 'Sources',
    volume: '{v} cm³ in this brain',
    mesure: 'Surface measured on the MRI scan, boundaries with adjacent structures computed', reconstruit: 'Outline computationally reconstructed from the MRI scan',
  },
  reglages: {
    image: '3D image', auto: 'Automatic', legere: 'Low detail', fine: 'High detail', texte: 'Text only',
    mouvement: 'Motion', selonAppareil: 'Match my device', reduit: 'Reduced',
    source: 'What you are looking at',
    credit: 'This model is based on a postmortem MRI scan of a 58-year-old woman’s brain, which was preserved in formalin (Edlow et al., 2019, CC0). The structures were outlined computationally with SynthSeg software.',
    illustration: 'The skull, blood vessels, fibers, signals, and colors are illustrations.',
    medical: 'This site is intended for educational purposes. It does not provide medical advice.',
  },
  introuvable: { titre: 'Page not found', retour: 'Back to the home page' },
};
