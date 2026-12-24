import { describe, expect, it } from 'vitest';
import donnees from '../fiches/structures.json';
import { cartesPour, decouper, LANGUES, lireFiches, type Fiche } from './index';

const relecture = { nom: 'Une personne', specialite: 'Neurosciences', date: '2026-12-23' };
const [premiere] = lireFiches(donnees);
if (!premiere) throw new Error('Aucune fiche');
const avec = (changement: object): unknown => [{ ...premiere, ...changement }];
const publiee = (f: Fiche): unknown => ({ ...f, textes: Object.fromEntries(Object.entries(f.textes).map(([l, t]) => [l, { ...t, statut: 'publie', relecture }])) });

describe('fiches du site', () => {
  it('sont toutes valides', () => { expect(lireFiches(donnees)).toHaveLength(18); });
  it.each(LANGUES)('donnent un nom et une phrase par côté en « %s »', (langue) => {
    const [g, d] = cartesPour(['hemisphere-gauche', 'hemisphere-droit'], langue, 'preversion');
    expect(g?.nom).not.toBe(d?.nom);
    expect(g?.phrase).not.toBe(d?.phrase);
  });
});

describe('règles', () => {
  it('coupe le nom et le côté', () => {
    expect(decouper('amygdale-droite')).toEqual({ fiche: 'amygdale', cote: 'droite' });
    expect(decouper('noyau-caude-droit')).toEqual({ fiche: 'noyau-caude', cote: 'droite' });
    expect(decouper('tronc-cerebral')).toEqual({ fiche: 'tronc-cerebral', cote: null });
  });
  it('refuse une phrase trop longue, une fiche en double, un champ inconnu', () => {
    const fr = { ...premiere.textes.fr, phrase: 'mot '.repeat(26) };
    expect(() => lireFiches(avec({ textes: { ...premiere.textes, fr } }))).toThrow(/25 mots/);
    expect(() => lireFiches([premiere, premiere])).toThrow(/même identifiant/);
    expect(() => lireFiches(avec({ surprise: 1 }))).toThrow();
  });
  it('refuse un texte publié sans relecteur', () => {
    const fr = { ...premiere.textes.fr, statut: 'publie' };
    expect(() => lireFiches(avec({ textes: { ...premiere.textes, fr } }))).toThrow(/relu/);
  });
  it('refuse une traduction en avance', () => {
    const ht = { ...premiere.textes.ht, revisionTraduite: 3 };
    expect(() => lireFiches(avec({ textes: { ...premiere.textes, ht } }))).toThrow(/avance/);
  });
  it('un brouillon ne passe jamais en ligne', () => {
    expect(() => cartesPour(['hippocampe-gauche'], 'fr', 'en-ligne')).toThrow(/relus/);
    expect(cartesPour(['hippocampe-gauche'], 'fr', 'en-ligne', lireFiches([publiee(premiere)]))).toHaveLength(1);
    expect(() => cartesPour(['hippocampe-gauche', 'thalamus-droit'], 'fr', 'en-ligne', [...lireFiches([publiee(premiere)]), ...lireFiches(donnees).slice(2, 3)])).toThrow(/thalamus/);
  });
  it('refuse une structure sans fiche, ou sans côté quand il en faut un', () => {
    expect(() => cartesPour(['inconnue'], 'fr', 'preversion')).toThrow(/Aucune fiche/);
    expect(() => cartesPour(['hippocampe'], 'fr', 'preversion')).toThrow(/Côté inconnu/);
  });
});
