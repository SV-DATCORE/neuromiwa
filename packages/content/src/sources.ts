// Le registre des sources : une seule liste, citée par les fiches sous la forme « S12 ».
import { z } from 'zod';
import donnees from '../sources/sources.json';

const texte = z.string().trim().min(2);
const schemaSource = z.strictObject({
  id: z.string().regex(/^S\d+$/),
  genre: z.enum(['article', 'synthese', 'prepublication', 'fiche-medicale', 'livre', 'cours', 'video', 'site']),
  theme: z.enum(['cerveau', 'ia', 'pont']), // « pont » : compare le cerveau et l'IA
  niveau: z.enum(['decouverte', 'etudiant', 'expert']),
  titre: texte, auteurs: texte, editeur: texte,
  annee: z.int().min(1900).max(2100).optional(),
  langue: z.enum(['fr', 'ht', 'en']),
  doi: z.string().regex(/^10\.\d{4,}\/\S+$/).optional(),
  arxiv: z.string().regex(/^\d{4}\.\d{4,5}$/).optional(),
  pmid: z.string().regex(/^\d+$/).optional(),
  url: z.url({ protocol: /^https?$/ }).optional(),
  licence: texte.optional(),
  lu: z.enum(['texte', 'extraits', 'resume', 'notice', 'recherche']), // ce qui a vraiment été lu, du plus complet au moins complet
  apport: texte,
  reserve: texte.optional(),
  correctionsLues: z.array(z.string().regex(/^10\.\d{4,}\/\S+$/)).optional(), // correctifs publiés par la revue et déjà examinés
  verifiee: z.iso.date(),
}).refine((s) => [s.doi, s.arxiv, s.pmid, s.url].filter(Boolean).length === 1, 'Une source a une adresse, et une seule');
export type Source = z.infer<typeof schemaSource>;

const schemaSources = z.array(schemaSource).refine((l) => new Set(l.map((s) => s.id)).size === l.length, 'Deux sources portent le même numéro');

export interface Reference { readonly id: string; readonly texte: string; readonly titre: string; readonly lien: string }

export function lireSources(brut: unknown = donnees): readonly Source[] { return schemaSources.parse(brut); }

export function lienVers(s: Source): string {
  if (s.doi) return `https://doi.org/${s.doi}`;
  if (s.arxiv) return `https://arxiv.org/abs/${s.arxiv}`;
  if (s.pmid) return `https://pubmed.ncbi.nlm.nih.gov/${s.pmid}/`;
  return s.url ?? '';
}

// Les références à afficher sous un texte. Un numéro inconnu arrête la construction.
export function referencesPour(ids: readonly string[], sources: readonly Source[] = lireSources()): readonly Reference[] {
  return ids.map((id) => {
    const s = sources.find((x) => x.id === id);
    if (!s) throw new Error(`Source inconnue : « ${id} »`);
    return { id, texte: [s.auteurs, s.annee, s.editeur].filter(Boolean).join(', '), titre: s.titre, lien: lienVers(s) };
  });
}
