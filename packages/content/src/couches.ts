// Les couches traversées à l'entrée : un nom, une phrase courte, et une épaisseur seulement si une mesure publiée existe.
import { z } from 'zod';
import donnees from '../entree/couches.json';
import type { Mode } from './fiches';
import type { Langue } from './langues';
import { relecture } from './schema';
import { lireSources, referencesPour, type Reference } from './sources';

const MOTS_MAX = 18; // la phrase se lit en quatre secondes
const texte = z.object({
  nom: z.string().trim().min(3).max(28),
  chiffre: z.string().trim().min(3).max(24).optional(),
  phrase: z.string().trim().min(10).refine((t) => t.split(/\s+/).length <= MOTS_MAX, `Une phrase de l’entrée tient en ${MOTS_MAX} mots au plus`)
    .refine((t) => !/\d/.test(t), 'Un nombre va dans « chiffre », pas dans la phrase'),
  statut: z.enum(['brouillon', 'relu', 'publie']),
  relecture: relecture.optional(),
}).refine((t) => t.statut === 'brouillon' || t.relecture, 'Un texte relu ou publié porte le nom de la personne qui l’a relu');
const traduction = z.intersection(texte, z.object({ revisionTraduite: z.int().positive() }));

const schema = z.array(z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  revision: z.int().positive(),
  fidelite: z.enum(['schematique', 'mesure']), // dessiné par nous, ou forme tirée de l'IRM
  sources: z.array(z.string().regex(/^S\d+$/)).min(1, 'Aucune couche sans source'),
  textes: z.strictObject({ fr: texte, ht: traduction, en: traduction }),
}).refine((c) => [c.textes.ht, c.textes.en].every((t) => t.revisionTraduite <= c.revision), 'Une traduction ne peut pas être en avance sur le français')
  .refine((c) => new Set(Object.values(c.textes).map((t) => Boolean(t.chiffre))).size === 1, 'Un chiffre existe dans les trois langues, ou dans aucune'))
  .refine((l) => new Set(l.map((c) => c.id)).size === l.length, 'Deux couches portent le même identifiant');
type FicheCouche = z.infer<typeof schema>[number];

export interface Couche {
  readonly id: string;
  readonly nom: string;
  readonly chiffre: string | null;
  readonly phrase: string;
  readonly fidelite: FicheCouche['fidelite'];
  readonly sources: readonly Reference[];
}

export function lireCouches(brut: unknown = donnees): readonly FicheCouche[] { return schema.parse(brut); }

export function couchesPour(langue: Langue, mode: Mode, liste: readonly FicheCouche[] = lireCouches()): readonly Couche[] {
  const registre = lireSources();
  return liste.map(({ id, revision, fidelite, sources, textes }): Couche => {
    const t = textes[langue];
    const aRelire = t.statut === 'brouillon' || ('revisionTraduite' in t && Number(t.revisionTraduite) < revision);
    if (mode === 'en-ligne' && aRelire) throw new Error(`Mise en ligne refusée : la couche « ${id} » n'est pas relue en « ${langue} »`);
    return { id, nom: t.nom, chiffre: t.chiffre ?? null, phrase: t.phrase, fidelite, sources: referencesPour(sources, registre) };
  });
}
