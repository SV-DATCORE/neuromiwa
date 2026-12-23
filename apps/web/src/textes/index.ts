import type { Langue, Mode } from '@neuromiwa/content';
import { en } from './en';
import { fr, type Textes } from './fr';
import { ht } from './ht';

export type { Textes };
export const TEXTES: Readonly<Record<Langue, Textes>> = { fr, ht, en };

// L'état de chaque interface reste ici : il ne part jamais dans une page. En ligne, « relu » est exigé.
const ETATS: Readonly<Record<Langue, 'brouillon' | 'relu'>> = { fr: 'brouillon', ht: 'brouillon', en: 'brouillon' };

export function textesPour(langue: Langue, mode: Mode): Textes {
  if (mode === 'en-ligne' && ETATS[langue] !== 'relu') throw new Error(`Mise en ligne refusée : l'interface en « ${langue} » n'est pas relue`);
  return TEXTES[langue];
}
