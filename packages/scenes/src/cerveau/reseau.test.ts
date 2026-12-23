import { describe, expect, it } from 'vitest';
import { creerHasard } from './fibres';
import { ECART_ECORCE, ECART_FOND, LIEN_MAX, tisser } from './reseau';

const boule = (p: { x: number; y: number; z: number }): number => (Math.hypot(p.x, p.y, p.z) - 0.06) * 1000;
const { noeuds, liens } = tisser(boule, creerHasard(7));

describe('réseau de la face machine', () => {
  it('reste dans le cerveau, sans points collés, et assez léger pour un téléphone', () => {
    expect(noeuds.length).toBeGreaterThan(500);
    expect(noeuds.length).toBeLessThan(3000);
    for (const p of noeuds) expect(boule(p)).toBeLessThan(-1);
    for (const [i, p] of noeuds.slice(0, 200).entries()) {
      const plusProche = Math.min(...noeuds.filter((_, j) => j !== i).map((q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)));
      expect(plusProche).toBeGreaterThanOrEqual(ECART_ECORCE);
    }
  });
  it('relie des points voisins, une seule fois chacun, sans en oublier', () => {
    expect(new Set(liens.map((l) => l.join())).size).toBe(liens.length);
    for (const [a, b] of liens) {
      const [p, q] = [noeuds[a], noeuds[b]];
      if (!p || !q) throw new Error('lien vers un point absent');
      expect(a).toBeLessThan(b);
      expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)).toBeLessThan(ECART_FOND * LIEN_MAX);
    }
    expect(new Set(liens.flat()).size).toBeGreaterThan(noeuds.length * 0.98);
  });
  it('est le même à chaque visite, et vide sans cerveau', () => {
    expect(tisser(boule, creerHasard(7))).toEqual({ noeuds, liens });
    expect(tisser(() => 50, creerHasard(7))).toEqual({ noeuds: [], liens: [] });
  });
});
