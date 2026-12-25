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
  scenes: { cerveau: 'The whole brain', neurone: 'A human neuron', temoin: 'Test scene' },
  lieux: {
    crane: 'Inside the skull, facing the brain', ouverture: 'The cortex opens up before you', cortex: 'Inside the cortex', coeur: 'Deep inside the brain',
    neurone: 'Facing a neuron in the cortex', somme: 'Input sent: try several in a row', impulsion: 'Threshold crossed: the impulse travels down the axon', plongee: 'Diving toward a neuron…', echec: 'This view could not be loaded. Please try again shortly.', remontee: 'Returning to the brain…',
    vide: 'Empty scene, for testing', attente: 'Loading the 3D model…', texte: 'Text-only version', panne: 'The 3D view could not be loaded. All the text is still available.',
  },
  boutons: { information: 'Information', entrer: 'Enter the brain', sortir: 'Leave the brain', structures: 'Structures', fermerListe: 'Close the list', fermerCarte: 'Close the card', reglages: 'Settings', fermer: 'Close', charger3d: 'Load the 3D view', incliner: 'Tilt to explore', miroir: 'Compare with AI', fermerMiroir: 'Close the mirror' },
  passages: { cerveau: 'See a neuron', neurone: 'Return to the brain' },
  actions: { neurone: 'Send an input' },
  explications: {
    somme: 'A single input fades quickly. Inputs that arrive close together add up: in this simulation, three are enough to cross the threshold.',
    impulsion: 'Your inputs added up until they reached the threshold. The neuron then fires an impulse, always at nearly the same strength, and needs a brief rest before it can respond again.',
  },
  traversee: { titre: 'Intro', avertissement: 'You are about to step inside a human brain.', entrer: 'Enter', passer: 'Skip intro', revoir: 'Replay intro', schematique: 'Schematic drawing', mesure: 'Shape derived from an MRI scan', source: 'Source', charge: 'Loading the brain…' },
  vues: { titre: 'Views', droite: 'Right', gauche: 'Left', avant: 'Front', dessus: 'Top', dessous: 'Bottom' },
  langues: 'Language',
  regle: 'Scale',
  signaux: { cerveau: 'Signals shown in slow motion', neurone: 'Signals 1,000 times slower' },
  miroir: {
    poignee: 'Move the mirror: more brain or more machine', valeur: 'Brain {c}%, machine {m}%', cerveau: 'Brain', machine: 'Machine',
    rapproche: 'Similarities', casse: 'Differences', suivante: 'Another comparison ({n} of {total})', autre: 'View another comparison',
    illustration: 'Machine side: an illustration, not an actual AI model.',
    verdicts: { 'meme-principe': 'Same principle, still debated', 'ressemblance-partielle': 'Partial similarity', 'hypothese-debattue': 'Debated hypothesis', 'faux-ami': 'Misleading similarity', 'sans-equivalent': 'No known equivalent' },
  },
  carte: {
    savoirPlus: 'Learn more', ia: 'What about AI?', sources: 'Sources',
    volume: '{v} cm³ in this brain',
    longueur: '{v} mm of total length in this neuron',
    mesure: 'Surface measured on the MRI scan, boundaries with adjacent structures computed', reconstruit: 'Outline computationally reconstructed from the MRI scan',
    releve: 'Traced from a human neuron, surface computationally reconstructed', schematique: 'Drawn shape: not part of this neuron’s data',
  },
  reglages: {
    image: '3D image', auto: 'Automatic', legere: 'Low detail', fine: 'High detail', texte: 'Text only',
    mouvement: 'Motion', selonAppareil: 'Match my device', reduit: 'Reduced',
    source: 'What you are looking at',
    credits: {
      cerveau: 'This model is based on a postmortem MRI scan of a 58-year-old woman’s brain, which was preserved in formalin (Edlow et al., 2019, CC0). The structures were outlined computationally with SynthSeg software.',
      neurone: 'This neuron comes from the cortex of an adult woman. It was traced in a tissue slice (Molnár et al., 2016) and published on NeuroMorpho.Org as number 107146, under the CC BY 4.0 license. We smoothed the tracing and reconstructed the surface of the branches.',
    },
    illustrations: {
      cerveau: 'The skull, blood vessels, fibers, signals, and colors are illustrations.',
      neurone: 'The spines, myelin sheath, neighboring neurons, signals, and colors are illustrations. The thinnest branches are thickened so they remain visible.',
    },
    medical: 'This site is intended for educational purposes. It does not provide medical advice.',
  },
  introuvable: { titre: 'Page not found', retour: 'Back to the home page' },
};
