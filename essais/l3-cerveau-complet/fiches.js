// Textes des petites cartes. Phrases courtes, à faire relire par une personne du métier avant toute mise en ligne.
const HEMISPHERE = (cote, corps) => `La moitié ${cote} du cerveau. Elle commande surtout le côté ${corps} du corps.`;
const CAVITE = 'Une cavité remplie de liquide, sans neurones. Ce liquide amortit les chocs et aide à évacuer les déchets.';
const PASSAGE = 'Une cavité étroite, au milieu, par où passe le liquide du cerveau.';
const TEXTES = {
  hippocampe: 'Il aide à former de nouveaux souvenirs et à se repérer dans l’espace.',
  amygdale: 'Elle repère ce qui compte pour nous, comme un danger, et participe aux émotions.',
  thalamus: 'Un grand relais. Presque toutes les sensations y passent avant d’atteindre le cortex, sauf l’odorat.',
  caude: 'Il aide à choisir une action et à apprendre des habitudes.',
  putamen: 'Il aide à lancer et à doser les mouvements.',
  pallidum: 'Il aide à freiner les mouvements qu’on ne veut pas faire.',
  accumbens: 'Il participe à la motivation et au plaisir d’obtenir une récompense.',
  cervelet: 'Il règle la précision, l’équilibre et le rythme des mouvements.',
};

const paire = (id, nom, texte, couleur, feminin = false) => [
  { id: `${id}-gauche`, nom: `${nom} gauche`, texte, couleur },
  { id: `${id}-${feminin ? 'droite' : 'droit'}`, nom: `${nom} ${feminin ? 'droite' : 'droit'}`, texte, couleur },
];

export const FICHES = [
  ...paire('hippocampe', 'Hippocampe', TEXTES.hippocampe, 0xffc65c),
  ...paire('amygdale', 'Amygdale', TEXTES.amygdale, 0xff7a59, true),
  ...paire('thalamus', 'Thalamus', TEXTES.thalamus, 0x8fd3c8),
  ...paire('noyau-caude', 'Noyau caudé', TEXTES.caude, 0x9ec5ff),
  ...paire('putamen', 'Putamen', TEXTES.putamen, 0xc3a4ff),
  ...paire('pallidum', 'Pallidum', TEXTES.pallidum, 0xf3a6d0),
  ...paire('noyau-accumbens', 'Noyau accumbens', TEXTES.accumbens, 0xb7e07a),
  ...paire('ventricule-lateral', 'Ventricule latéral', CAVITE, 0x5fb4e8),
  { id: 'troisieme-ventricule', nom: 'Troisième ventricule', texte: PASSAGE, couleur: 0x5fb4e8 },
  { id: 'quatrieme-ventricule', nom: 'Quatrième ventricule', texte: PASSAGE, couleur: 0x5fb4e8 },
  { id: 'hemisphere-gauche', nom: 'Hémisphère gauche', texte: HEMISPHERE('gauche', 'droit'), couleur: 0xe58f86 },
  { id: 'hemisphere-droit', nom: 'Hémisphère droit', texte: HEMISPHERE('droite', 'gauche'), couleur: 0xe58f86 },
  ...paire('cervelet', 'Cervelet', TEXTES.cervelet, 0xdf8478),
  { id: 'tronc-cerebral', nom: 'Tronc cérébral', texte: 'Il relie le cerveau à la moelle. Il participe au contrôle de la respiration, du cœur et de l’éveil.', couleur: 0xf0b9a0 },
];
