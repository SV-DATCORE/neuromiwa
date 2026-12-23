import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLE_LANGUE, retenirLangue, SCRIPT_DEPART, SCRIPT_INTROUVABLE } from './detection';

interface Visiteur { readonly langues?: readonly string[]; readonly chemin?: string; readonly suite?: string; readonly retenue?: string | null; readonly bloque?: boolean }

// Joue le script comme le ferait la page, avec un faux navigateur.
function jouer(script: string, { langues = [], chemin = '/', suite = '', retenue = null, bloque = false }: Visiteur): { readonly adresse?: string; readonly lang: string } {
  const remplacer = vi.fn<(adresse: string) => void>();
  const racine = { lang: 'en' };
  const stockage = { getItem: (cle: string) => { if (bloque) throw new Error('interdit'); return cle === CLE_LANGUE ? retenue : null; } };
  new Function('navigator', 'location', 'localStorage', 'document', script)(
    { languages: langues, language: langues[0] }, { pathname: chemin, search: suite, hash: '', replace: remplacer }, stockage, { documentElement: racine });
  return { adresse: remplacer.mock.calls[0]?.[0], lang: racine.lang };
}

describe('langue à l’adresse de départ', () => {
  it.each([
    [['fr-CA', 'en'], '/fr/'], [['ht-HT'], '/ht/'], [['en-GB', 'fr'], '/en/'], [['HT'], '/ht/'],
    [['es-ES', 'fr-FR'], '/fr/'], // la première langue connue, dans l'ordre du visiteur
    [['de', 'ja'], '/en/'], [[], '/en/'], // aucune langue connue : anglais
  ])('navigateur en %j : %s', (langues, attendue) => { expect(jouer(SCRIPT_DEPART, { langues }).adresse).toBe(attendue); });
  it('le choix fait dans le menu passe avant le navigateur', () => { expect(jouer(SCRIPT_DEPART, { langues: ['fr'], retenue: 'ht' }).adresse).toBe('/ht/'); });
  it('un choix abîmé ou un stockage interdit ne gêne pas', () => {
    expect(jouer(SCRIPT_DEPART, { langues: ['fr'], retenue: '//pirate.com' }).adresse).toBe('/fr/');
    expect(jouer(SCRIPT_DEPART, { langues: ['fr'], bloque: true }).adresse).toBe('/fr/');
  });
  it('garde la suite de l’adresse', () => { expect(jouer(SCRIPT_DEPART, { langues: ['fr'], suite: '?source=affiche' }).adresse).toBe('/fr/?source=affiche'); });
});

describe('langue de la page introuvable', () => {
  it('suit l’adresse, puis le navigateur', () => {
    expect(jouer(SCRIPT_INTROUVABLE, { langues: ['fr'], chemin: '/ht/rien/' })).toEqual({ adresse: undefined, lang: 'ht' });
    expect(jouer(SCRIPT_INTROUVABLE, { langues: ['fr'], chemin: '/rien/' }).lang).toBe('fr');
  });
});

describe('choix retenu', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('s’écrit dans le navigateur, sans gêner si c’est interdit', () => {
    const ecrire = vi.fn();
    vi.stubGlobal('localStorage', { setItem: ecrire });
    retenirLangue('ht');
    expect(ecrire).toHaveBeenCalledWith(CLE_LANGUE, 'ht');
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('interdit'); } });
    expect(() => { retenirLangue('fr'); }).not.toThrow();
  });
});
