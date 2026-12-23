// Règles des fiches. Une fiche qui ne les respecte pas arrête la construction du site.
import { z } from 'zod';

const MOTS_MAX = 25;

const selonLeCote = <T extends z.ZodType>(valeur: T) => z.union([valeur, z.strictObject({ gauche: valeur, droite: valeur })]);
const nom = z.string().trim().min(2).max(40);
const phrase = z.string().trim().min(10).refine((t) => t.split(/\s+/).length <= MOTS_MAX, `Une carte tient en ${MOTS_MAX} mots au plus`);
export const relecture = z.strictObject({ nom: z.string().trim().min(2), specialite: z.string().trim().min(2), date: z.iso.date() });

const texte = z.object({
  nom: selonLeCote(nom),
  phrase: selonLeCote(phrase),
  statut: z.enum(['brouillon', 'relu', 'publie']),
  relecture: relecture.optional(),
}).refine((t) => t.statut === 'brouillon' || t.relecture, 'Un texte relu ou publié porte le nom de la personne qui l’a relu');
const traduction = z.intersection(texte, z.object({ revisionTraduite: z.int().positive() }));

export const schemaFiche = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  niveau: z.enum(['decouverte', 'etudiant', 'expert']),
  revision: z.int().positive(), // augmente à chaque changement du texte français
  sources: z.array(z.string().regex(/^S\d+$/)),
  textes: z.strictObject({ fr: texte, ht: traduction, en: traduction }),
}).refine((f) => [f.textes.ht, f.textes.en].every((t) => t.revisionTraduite <= f.revision), 'Une traduction ne peut pas être en avance sur le français');
export type Fiche = z.infer<typeof schemaFiche>;

export const schemaFiches = z.array(schemaFiche).refine((liste) => new Set(liste.map((f) => f.id)).size === liste.length, 'Deux fiches portent le même identifiant');
