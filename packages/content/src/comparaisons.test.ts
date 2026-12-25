import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import donnees from '../comparaisons/comparaisons.json';
import { comparaisonsPour, LANGUES, lireComparaisons, VERDICTS, type FicheComparaison } from './index';

const [premiere] = lireComparaisons(donnees);
if (!premiere) throw new Error('Aucune comparaison');
const avec = (changement: object): unknown => [{ ...premiere, ...changement }];
const personne = { nom: 'Une personne', specialite: 'Neurosciences', date: '2026-12-23' };
const publiee = (f: FicheComparaison, relectures: object[]): unknown => ({ ...f, textes: Object.fromEntries(Object.entries(f.textes).map(([l, t]) => [l, { ...t, statut: 'publie', relectures }])) });

describe('comparaisons du Miroir', () => {
  it('suivent le registre scientifique : même verdict, sources citées sur la même ligne', () => {
    const science = readFileSync(new URL('../../../docs/02-science.md', import.meta.url), 'utf8');
    const noms = { 'meme-principe': 'Même principe', 'ressemblance-partielle': 'Ressemblance partielle', 'hypothese-debattue': 'Hypothèse débattue', 'faux-ami': 'Faux ami' };
    for (const { analogie, verdict, sources } of lireComparaisons(donnees)) {
      const ligne = science.split('\n').find((l) => l.startsWith(`| ${analogie} |`)) ?? '';
      expect(ligne.split('|')[3]).toContain(noms[verdict]);
      expect(ligne).not.toContain('non publiable');
      for (const s of sources) expect(ligne.split('|')[6]).toMatch(new RegExp(`\\b${s}\\b`));
    }
  });
  it.each(LANGUES)('donnent toujours ce qui rapproche et ce qui sépare en « %s »', (langue) => {
    const liste = comparaisonsPour(langue, 'preversion');
    expect(liste.length).toBeGreaterThanOrEqual(3);
    for (const c of liste) { expect(c.rapproche && c.casse).toBeTruthy(); expect(VERDICTS).toContain(c.verdict); }
    expect(new Set(liste.map((c) => c.verdict)).size).toBeGreaterThan(1); // jamais que des ressemblances
  });
  it.each(LANGUES)('donnent leurs sources avec un lien, les mêmes que dans le registre, en « %s »', (langue) => {
    const attendues = new Map(lireComparaisons(donnees).map((c) => [c.id, c.sources]));
    for (const c of comparaisonsPour(langue, 'preversion')) {
      expect(c.sources.map((s) => s.id)).toEqual(attendues.get(c.id));
      for (const s of c.sources) { expect(s.texte).toBeTruthy(); expect(s.lien).toMatch(/^https:\/\//); }
    }
  });
  it('refusent une source absente du registre', () => {
    expect(() => comparaisonsPour('fr', 'preversion', lireComparaisons(avec({ sources: ['S99999'] })))).toThrow(/Source inconnue/);
  });
  it('refusent une source absente, un verdict inconnu, un doublon, une traduction en avance', () => {
    expect(() => lireComparaisons(avec({ sources: [] }))).toThrow(/sans source/);
    expect(() => lireComparaisons(avec({ verdict: 'identique' }))).toThrow();
    expect(() => lireComparaisons([premiere, premiere])).toThrow(/même identifiant/);
    expect(() => lireComparaisons(avec({ textes: { ...premiere.textes, ht: { ...premiere.textes.ht, revisionTraduite: premiere.revision + 1 } } }))).toThrow(/avance/);
  });
  it('un brouillon ou une traduction en retard ne passe jamais en ligne', () => {
    expect(() => comparaisonsPour('fr', 'en-ligne')).toThrow(/pas relue/);
    expect(() => lireComparaisons([publiee(premiere, [personne])])).toThrow(/deux personnes/);
    const relue = lireComparaisons([publiee(premiere, [personne, personne])]);
    expect(comparaisonsPour('ht', 'en-ligne', relue)).toHaveLength(1);
    expect(() => comparaisonsPour('ht', 'en-ligne', relue.map((c) => ({ ...c, revision: c.revision + 1 })))).toThrow(/pas relue/);
  });
});
