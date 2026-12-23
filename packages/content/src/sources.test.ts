import { describe, expect, it } from 'vitest';
import comparaisons from '../comparaisons/comparaisons.json';
import structures from '../fiches/structures.json';
import { lireApprofondir, suitePour, VERDICTS_SUITE } from './approfondir';
import { LANGUES, lireFiches } from './index';
import { lienVers, lireSources, referencesPour, type Source } from './sources';

const sources = lireSources();
const longs = lireApprofondir();
const [premiere] = sources;
const [long] = longs;
if (!premiere || !long) throw new Error('Registre ou textes longs vides');
const sansAdresse = Object.fromEntries(Object.entries(premiere).filter(([cle]) => cle !== 'doi'));

describe('registre des sources', () => {
  it('est valide et numéroté sans trou', () => {
    expect(sources.map((s) => s.id)).toEqual(sources.map((_, i) => `S${i + 1}`));
  });
  it('donne une adresse à chaque source', () => {
    for (const s of sources) expect(lienVers(s)).toMatch(/^https?:\/\/\S+$/);
    const avec = (cle: Partial<Source>): string => lienVers({ ...sansAdresse, ...cle } as Source);
    expect(avec({ doi: '10.1000/a' })).toBe('https://doi.org/10.1000/a');
    expect(avec({ arxiv: '1706.03762' })).toBe('https://arxiv.org/abs/1706.03762');
    expect(avec({ pmid: '12' })).toBe('https://pubmed.ncbi.nlm.nih.gov/12/');
  });
  it('refuse un doublon, une source sans adresse ou avec deux', () => {
    expect(() => lireSources([premiere, premiere])).toThrow(/même numéro/);
    expect(() => lireSources([sansAdresse])).toThrow(/une seule/);
    expect(() => lireSources([{ ...premiere, url: 'https://exemple.org' }])).toThrow(/une seule/);
  });
  it('refuse un numéro inconnu', () => { expect(() => referencesPour(['S9999'])).toThrow(/inconnue/); });
});

describe('fiches et textes longs', () => {
  const fiches = lireFiches(structures);
  it('chaque fiche cite des sources du registre', () => {
    for (const f of fiches) { expect(f.sources.length, f.id).toBeGreaterThan(0); expect(referencesPour(f.sources, sources)).toHaveLength(f.sources.length); }
  });
  it('chaque comparaison du Miroir cite des sources du registre', () => {
    for (const c of comparaisons) expect(referencesPour(c.sources, sources)).toHaveLength(c.sources.length);
  });
  it('chaque fiche a son texte long, et l’inverse', () => {
    expect(longs.map((l) => l.id).sort()).toEqual(fiches.map((f) => f.id).sort());
  });
  it.each(LANGUES)('se lisent en « %s », avec verdict et références', (langue) => {
    for (const l of longs) {
      const s = suitePour(l.id, langue, 'preversion');
      expect(VERDICTS_SUITE).toContain(s.ia.verdict);
      expect(s.sources[0]?.lien).toMatch(/^https?:/);
    }
    expect(suitePour('cervelet-gauche', langue, 'preversion').chiffre).toContain('69');
    expect(suitePour('amygdale-droite', langue, 'preversion').chiffre).toBeNull();
  });
  it('refusent un brouillon en ligne, une structure inconnue', () => {
    expect(() => suitePour('cervelet-gauche', 'fr', 'en-ligne')).toThrow(/refusée/);
    expect(() => suitePour('inconnue', 'fr', 'preversion')).toThrow(/Aucun texte long/);
  });
});

describe('règles des textes longs', () => {
  const avec = (changement: object): unknown => [{ ...long, ...changement }];
  const fr = (changement: object): unknown => avec({ textes: { ...long.textes, fr: { ...long.textes.fr, ...changement } } });
  it('refusent un texte trop long ou publié sans relecteur', () => {
    expect(() => lireApprofondir(fr({ savoirPlus: 'mot '.repeat(81) }))).toThrow(/80 mots/);
    expect(() => lireApprofondir(fr({ statut: 'publie' }))).toThrow(/relu/);
  });
  it('refusent une comparaison sans source, sauf « sans équivalent »', () => {
    expect(() => lireApprofondir(avec({ ia: { verdict: 'faux-ami', sources: [] } }))).toThrow(/au moins une source/);
    expect(lireApprofondir(avec({ ia: { verdict: 'sans-equivalent', sources: [] } }))).toHaveLength(1);
    expect(() => lireApprofondir(avec({ sources: [] }))).toThrow(/au moins une source/);
  });
  it('refusent un chiffre dans une seule langue, une traduction en avance, un doublon', () => {
    expect(() => lireApprofondir(fr({ chiffre: 'Environ 12 choses' }))).toThrow(/trois langues/);
    expect(() => lireApprofondir(avec({ textes: { ...long.textes, ht: { ...long.textes.ht, revisionTraduite: 3 } } }))).toThrow(/avance/);
    expect(() => lireApprofondir([long, long])).toThrow(/même identifiant/);
  });
});
