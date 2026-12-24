// Données des structures, sans aucune 3D : la page s'en sert même si le modèle ne se charge pas.
import LISTE from './cerveau/pieces.json';
import NEURONE from './neurone/pieces.json';

export interface Structure {
  readonly id: string;
  readonly couleur: string;
  readonly fidelite: 'mesure' | 'reconstruit' | 'schematique';
  readonly volumeCm3?: number;
  readonly longueurMm?: number; // toutes branches comprises, dans le neurone montré
}
export const STRUCTURES: Readonly<Record<string, readonly Structure[]>> = {
  cerveau: LISTE.map(({ id, volumeCm3, couleur, famille }) => ({ id, volumeCm3, couleur, fidelite: famille === 'externe' ? 'mesure' : 'reconstruit' })),
  neurone: NEURONE.map(({ fidelite, ...reste }) => ({ ...reste, fidelite: fidelite as Structure['fidelite'] })),
  temoin: [],
};
