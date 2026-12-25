// Les comparaisons du Miroir : le cerveau et la machine face à face, toujours avec un verdict, ses sources et la limite de l'image.
import { z } from 'zod';
import donnees from '../comparaisons/comparaisons.json';
import type { Mode } from './fiches';
import type { Langue } from './langues';
import { lireSources, referencesPour, type Reference } from './sources';

const MOTS_MAX = 28;
export const VERDICTS = ['meme-principe', 'ressemblance-partielle', 'hypothese-debattue', 'faux-ami'] as const;
export type Verdict = typeof VERDICTS[number];

const nom = z.string().trim().min(3).max(28);
const phrase = z.string().trim().min(10).refine((t) => t.split(/\s+/).length <= MOTS_MAX, `Une phrase du Miroir tient en ${MOTS_MAX} mots au plus`);
const relecture = z.strictObject({ nom: z.string().trim().min(2), specialite: z.string().trim().min(2), date: z.iso.date() });
const texte = z.object({
  cerveau: nom, machine: nom, rapproche: phrase, casse: phrase,
  statut: z.enum(['brouillon', 'relu', 'publie']),
  relectures: z.array(relecture).optional(),
}).refine((t) => t.statut === 'brouillon' || (t.relectures?.length ?? 0) >= 2, 'Une comparaison est relue par deux personnes : neurosciences et IA');
const traduction = z.intersection(texte, z.object({ revisionTraduite: z.int().positive() }));

const schema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  analogie: z.string().regex(/^A\d+$/), // ligne du registre, dans docs/02-science.md
  verdict: z.enum(VERDICTS),
  revision: z.int().positive(),
  sources: z.array(z.string().regex(/^S\d+$/)).min(1, 'Aucune comparaison sans source'),
  textes: z.strictObject({ fr: texte, ht: traduction, en: traduction }),
}).refine((c) => [c.textes.ht, c.textes.en].every((t) => t.revisionTraduite <= c.revision), 'Une traduction ne peut pas être en avance sur le français');
const schemaListe = z.array(schema).min(1).refine((l) => new Set(l.map((c) => c.id)).size === l.length, 'Deux comparaisons portent le même identifiant');
export type FicheComparaison = z.infer<typeof schema>;

export interface Comparaison {
  readonly id: string;
  readonly verdict: Verdict;
  readonly cerveau: string;
  readonly machine: string;
  readonly rapproche: string;
  readonly casse: string;
  readonly sources: readonly Reference[];
}

export function lireComparaisons(brut: unknown): readonly FicheComparaison[] { return schemaListe.parse(brut); }

export function comparaisonsPour(langue: Langue, mode: Mode, liste: readonly FicheComparaison[] = lireComparaisons(donnees)): readonly Comparaison[] {
  const registre = lireSources();
  return liste.map(({ id, verdict, textes, revision, sources }): Comparaison => {
    const t = textes[langue];
    const enRetard = 'revisionTraduite' in t && Number(t.revisionTraduite) < revision;
    const aRelire = t.statut === 'brouillon' || enRetard;
    if (mode === 'en-ligne' && aRelire) throw new Error(`Mise en ligne refusée : la comparaison « ${id} » n'est pas relue en « ${langue} »`);
    return { id, verdict, cerveau: t.cerveau, machine: t.machine, rapproche: t.rapproche, casse: t.casse, sources: referencesPour(sources, registre) };
  });
}
