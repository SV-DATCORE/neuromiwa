// « En savoir plus » et « Dans l'IA ? » : le texte long d'une structure, le même à gauche et à droite.
import { z } from 'zod';
import donnees from '../fiches/approfondir.json';
import { VERDICTS } from './comparaisons';
import { decouper, type Mode } from './fiches';
import type { Langue } from './langues';
import { relecture } from './schema';
import { lireSources, referencesPour, type Reference } from './sources';

const MOTS_MAX = 80;
const court = z.string().trim().min(10).refine((t) => t.split(/\s+/).length <= MOTS_MAX, `Un texte long tient en ${MOTS_MAX} mots au plus`);
const sources = z.array(z.string().regex(/^S\d+$/));

export const VERDICTS_SUITE = [...VERDICTS, 'sans-equivalent'] as const;
export type VerdictSuite = (typeof VERDICTS_SUITE)[number];

const texte = z.object({
  savoirPlus: court,
  chiffre: z.string().trim().min(5).max(80).optional(),
  ia: court,
  statut: z.enum(['brouillon', 'relu', 'publie']),
  relecture: relecture.optional(),
}).refine((t) => t.statut === 'brouillon' || t.relecture, 'Un texte relu ou publié porte le nom de la personne qui l’a relu');
const traduction = z.intersection(texte, z.object({ revisionTraduite: z.int().positive() }));

const schema = z.array(z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  revision: z.int().positive(),
  sources: sources.min(1, 'Un texte long cite au moins une source'),
  ia: z.strictObject({ verdict: z.enum(VERDICTS_SUITE), sources }).refine((c) => c.verdict === 'sans-equivalent' || c.sources.length > 0, 'Une comparaison avec l’IA cite au moins une source'),
  textes: z.strictObject({ fr: texte, ht: traduction, en: traduction }),
}).refine((a) => [a.textes.ht, a.textes.en].every((t) => t.revisionTraduite <= a.revision), 'Une traduction ne peut pas être en avance sur le français')
  .refine((a) => new Set(Object.values(a.textes).map((t) => Boolean(t.chiffre))).size === 1, 'Un chiffre existe dans les trois langues, ou dans aucune'))
  .refine((l) => new Set(l.map((a) => a.id)).size === l.length, 'Deux textes longs portent le même identifiant');
type Approfondir = z.infer<typeof schema>[number];

export interface Suite {
  readonly savoirPlus: string;
  readonly chiffre: string | null;
  readonly sources: readonly Reference[];
  readonly ia: { readonly texte: string; readonly verdict: VerdictSuite; readonly sources: readonly Reference[] };
}

export function lireApprofondir(brut: unknown = donnees): readonly Approfondir[] { return schema.parse(brut); }

// La suite d'une carte : « hippocampe-gauche » lit le texte long « hippocampe ».
export function suitePour(point: string, langue: Langue, mode: Mode, liste: readonly Approfondir[] = lireApprofondir()): Suite {
  const { fiche: id } = decouper(point);
  const trouve = liste.find((a) => a.id === id);
  if (!trouve) throw new Error(`Aucun texte long pour « ${point} »`);
  const t = trouve.textes[langue];
  if (mode === 'en-ligne' && t.statut !== 'publie') throw new Error(`Mise en ligne refusée : le texte long « ${id} » n'est pas publié en « ${langue} »`);
  const registre = lireSources();
  return {
    savoirPlus: t.savoirPlus, chiffre: t.chiffre ?? null, sources: referencesPour(trouve.sources, registre),
    ia: { texte: t.ia, verdict: trouve.ia.verdict, sources: referencesPour(trouve.ia.sources, registre) },
  };
}
