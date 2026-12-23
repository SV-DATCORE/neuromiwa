import { describe, expect, it } from 'vitest';
import { couchesPour, lireCouches } from './couches';
import { LANGUES } from './langues';

const premiere = (): Record<string, unknown> => structuredClone(lireCouches()[0]) as unknown as Record<string, unknown>;
const avec = (changement: Record<string, unknown>): unknown => { const c = premiere(); const textes = c.textes as Record<string, object>; return [{ ...c, textes: { ...textes, fr: { ...textes.fr, ...changement } } }]; };

describe('les couches de l’entrée', () => {
  it('existent dans les trois langues, avec leurs sources', () => {
    for (const langue of LANGUES) {
      const couches = couchesPour(langue, 'preversion');
      expect(couches.map((c) => c.id)).toEqual(['peau', 'os', 'dure-mere', 'liquide', 'cortex']);
      expect(couches.every((c) => c.sources.length > 0 && c.sources.every((s) => s.lien.startsWith('https://')))).toBe(true);
      expect(couches.map((c) => c.fidelite)).toEqual(['schematique', 'schematique', 'schematique', 'schematique', 'mesure']); // seul le cerveau vient de l'IRM
      expect(couches.map((c) => c.chiffre !== null)).toEqual([true, true, true, false, false]); // pas de mesure sourcée, pas de nombre
    }
  });
  it('refuse la mise en ligne d’un brouillon ou d’une traduction en retard', () => {
    expect(() => couchesPour('fr', 'en-ligne')).toThrow(/refusée/);
    const relues = lireCouches().map((c) => ({ ...c, revision: 2, textes: { ...c.textes, ht: { ...c.textes.ht, statut: 'relu' as const, relecture: { nom: 'Une Personne', specialite: 'neurosciences', date: '2026-12-23' } } } }));
    expect(() => couchesPour('ht', 'en-ligne', lireCouches(relues))).toThrow(/refusée/);
  });
  it.each([
    [{ phrase: 'Cette couche mesure 7 mm partout.' }, /nombre/],
    [{ phrase: 'mot '.repeat(19) }, /mots/],
    [{ statut: 'relu' }, /relu/],
    [{ chiffre: undefined }, /trois langues/],
  ])('refuse %j', (changement, message) => { expect(() => lireCouches(avec(changement))).toThrow(message); });
  it('refuse deux couches identiques, ou une couche sans source', () => {
    expect(() => lireCouches([premiere(), premiere()])).toThrow(/même identifiant/);
    expect(() => lireCouches([{ ...premiere(), sources: [] }])).toThrow(/source/);
  });
});
