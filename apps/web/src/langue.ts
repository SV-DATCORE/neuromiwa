import { LANGUES, type Langue } from '@neuromiwa/content/langues';
import type { Metadata } from 'next';
import { traduire } from './adresses';

export function langueConnue(valeur: string): Langue {
  const langue = LANGUES.find((l) => l === valeur);
  if (!langue) throw new Error(`Langue inconnue : ${valeur}`);
  return langue;
}
// Dit aux moteurs de recherche où se trouve la même page dans les autres langues.
export const autresLangues = (chemin: string): Metadata['alternates'] => ({
  canonical: chemin,
  languages: { ...Object.fromEntries(LANGUES.map((l) => [l, traduire(chemin, l)])), 'x-default': traduire(chemin, 'en') },
});
