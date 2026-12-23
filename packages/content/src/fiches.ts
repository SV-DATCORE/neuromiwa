import donnees from '../fiches/structures.json';
import type { Langue } from './langues';
import { schemaFiches, type Fiche } from './schema';

// « preversion » montre tous les textes. Leur état reste dans les fiches, jamais dans les pages. « en-ligne » refuse de construire le site s'il en reste un seul.
export type Mode = 'preversion' | 'en-ligne';
export interface Carte {
  readonly id: string;
  readonly nom: string;
  readonly phrase: string;
}

const COTES = { gauche: 'gauche', droite: 'droite', droit: 'droite' } as const;
type SelonCote = string | { readonly gauche: string; readonly droite: string };

// « hippocampe-gauche » : la fiche « hippocampe », côté gauche.
export function decouper(point: string): { readonly fiche: string; readonly cote: 'gauche' | 'droite' | null } {
  const fin = /^(.+)-(gauche|droite|droit)$/.exec(point);
  const [, fiche, cote] = fin ?? [];
  return fiche && cote ? { fiche, cote: COTES[cote as keyof typeof COTES] } : { fiche: point, cote: null };
}

function choisir(valeur: SelonCote, cote: 'gauche' | 'droite' | null, point: string): string {
  if (typeof valeur === 'string') return valeur;
  if (!cote) throw new Error(`Côté inconnu pour « ${point} »`);
  return valeur[cote];
}

export function lireFiches(brut: unknown): readonly Fiche[] { return schemaFiches.parse(brut); }

// Les cartes d'une liste de structures, dans une langue. Une structure sans fiche arrête la construction.
export function cartesPour(points: readonly string[], langue: Langue, mode: Mode, fiches: readonly Fiche[] = lireFiches(donnees)): readonly Carte[] {
  return points.map((point): Carte => {
    const { fiche: id, cote } = decouper(point);
    const fiche = fiches.find((f) => f.id === id);
    if (!fiche) throw new Error(`Aucune fiche pour « ${point} »`);
    const texte = fiche.textes[langue];
    if (mode === 'en-ligne' && texte.statut !== 'publie') throw new Error(`Mise en ligne refusée : « ${id} » n'est pas publiée en « ${langue} », les textes doivent être relus`);
    return { id: point, nom: choisir(texte.nom, cote, point), phrase: choisir(texte.phrase, cote, point) };
  });
}
