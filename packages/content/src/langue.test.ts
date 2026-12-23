// La langue des textes : typographie française, anglais américain, aucune formule familière, traductions à jour.
import { describe, expect, it } from 'vitest';
import approfondir from '../fiches/approfondir.json';
import comparaisons from '../comparaisons/comparaisons.json';
import couches from '../entree/couches.json';
import structures from '../fiches/structures.json';

const fiches = [...structures, ...approfondir, ...comparaisons, ...couches];
const phrases = (valeur: unknown): string[] => (typeof valeur === 'string' ? [valeur] : valeur && typeof valeur === 'object' ? Object.values(valeur).flatMap(phrases) : []);

describe('langue des textes', () => {
  it.each(fiches.map((f) => [f.id, f] as const))('%s : le français suit la typographie française', (_, fiche) => {
    for (const p of phrases(fiche.textes.fr)) {
      expect(p, p).not.toMatch(/ [:;!?%»]|« |[^\s][;!?]|'|\.\.\./); // espaces insécables, apostrophe courbe
      expect(p, p).not.toMatch(/ça casse/i);
    }
  });
  it.each(fiches.map((f) => [f.id, f] as const))('%s : l’anglais est américain', (_, fiche) => {
    for (const p of phrases(fiche.textes.en)) {
      expect(p, p).not.toMatch(/\b(colour|fibre|centre|neighbour|vigour|analyse|recognise|behaviour|grey)|\b\w*litres?\b/i);
      expect(p, p).not.toMatch(/ [:;!?%]|'|"|where it breaks/i);
    }
  });
  it.each(fiches.map((f) => [f.id, f] as const))('%s : les traductions suivent le français actuel', (_, fiche) => {
    expect([fiche.textes.ht.revisionTraduite, fiche.textes.en.revisionTraduite]).toEqual([fiche.revision, fiche.revision]);
  });
});
