import { describe, expect, it } from 'vitest';
import reseaux from '../../../assets/affiches/miroir.json';
import { cadrer, eclat, ondeA, type Reseau } from './onde';

const large = reseaux.large as unknown as Reseau;
const instants = Array.from({ length: 140 }, (_, i) => i / 10);

describe('onde de l’entrée', () => {
  it('traverse tout le cerveau, puis s’éteint avant la suivante', () => {
    const [x0, , x1] = large.boite;
    const plusLoin = Math.max(...instants.map((t) => ondeA(t, large.boite)).filter((o) => o.force > 0.3).map((o) => o.x + o.rayon));
    expect(plusLoin).toBeGreaterThan(x1);
    expect(ondeA(0, large.boite)).toMatchObject({ rayon: 0, force: 0 });
    expect(ondeA(6.9, large.boite).force).toBe(0);
    expect(ondeA(0, large.boite).x).toBeGreaterThan(x0);
  });
  it('n’allume chaque point qu’une fois par passage : rien ne clignote', () => {
    for (const p of large.points.filter((_, i) => i % 9 === 0)) {
      const allume = instants.map((t) => eclat(ondeA(t, large.boite), p) > 0.5);
      const allumages = allume.filter((oui, i) => oui && !allume[i - 1]).length;
      expect(allumages).toBeLessThanOrEqual(2); // quatorze secondes, deux passages
    }
  });
  it('cadre l’image comme le fond de la page', () => {
    expect(cadrer(1280, 800, [1280, 800])).toEqual({ echelle: 1, x: 0, y: 0 });
    expect(cadrer(2560, 800, [1280, 800])).toEqual({ echelle: 2, x: 0, y: -400 });
  });
  it('les deux formats ont un réseau complet', () => {
    for (const r of Object.values(reseaux) as unknown as Reseau[]) expect(r.liens.every(([a, b]) => r.points[a] && r.points[b])).toBe(true);
  });
});
