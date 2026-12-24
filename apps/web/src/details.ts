// Les petites lignes sous le texte d'une carte : une mesure, puis d'où vient la forme affichée.
import type { Structure } from '@neuromiwa/scenes/structures';
import type { Langue } from '@neuromiwa/content/langues';
import { nombre } from './nombre';
import type { Textes } from './textes';

export function detailsDe({ volumeCm3, longueurMm, fidelite }: Structure, langue: Langue, { carte }: Pick<Textes, 'carte'>): readonly string[] {
  const mesures = [
    volumeCm3 === undefined ? null : carte.volume.replace('{v}', nombre(langue, volumeCm3, 1)),
    longueurMm === undefined ? null : carte.longueur.replace('{v}', nombre(langue, longueurMm, 1)),
  ].filter((t) => t !== null);
  const origine = fidelite === 'reconstruit' && volumeCm3 === undefined ? carte.releve : carte[fidelite]; // un neurone est relevé, une région du cerveau est découpée dans l'IRM
  return [...mesures, origine];
}
