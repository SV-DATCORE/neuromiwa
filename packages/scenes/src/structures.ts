// Données des structures, sans aucune 3D : la page s'en sert même si le modèle ne se charge pas.
import LISTE from './cerveau/pieces.json';

export interface Structure { readonly id: string; readonly volumeCm3: number; readonly couleur: string; readonly fidelite: 'mesure' | 'reconstruit' }
export const STRUCTURES: Readonly<Record<string, readonly Structure[]>> = {
  cerveau: LISTE.map(({ id, volumeCm3, couleur, famille }) => ({ id, volumeCm3, couleur, fidelite: famille === 'externe' ? 'mesure' : 'reconstruit' })),
  temoin: [],
};
