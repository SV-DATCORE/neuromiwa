import { describe, expect, it } from 'vitest';
import { attitude, RETOUR_S, TOUR_S } from './tour';
import { DEROULE, gestes } from './trajet';

const PAS = 1 / 60;
const suite = (debut: number, fin: number): readonly number[] => Array.from({ length: Math.round((fin - debut) / PAS) + 1 }, (_, i) => debut + i * PAS);
const ecartAngulaire = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe('la tête qui tourne', () => {
  it('part de la position de l’image fixe, sans élan', () => {
    expect(attitude(0, 0)).toEqual({ buste: 0, cou: 0, hoche: 0, souffle: 0 });
    expect(Math.abs(attitude(0, PAS).buste)).toBeLessThan(1e-3);
  });
  it('fait des tours complets tant que le visiteur attend', () => {
    const angles = suite(0, 3 * TOUR_S).map((t) => attitude(0, t).buste);
    angles.slice(1).forEach((a, i) => { expect(a).toBeLessThanOrEqual(angles[i] ?? 0); }); // toujours dans le même sens
    expect(Math.abs(angles.at(-1) ?? 0)).toBeGreaterThan(2 * 2 * Math.PI);
  });
  it('revient face à l’ouverture avant que la peau ne change, quel que soit le moment du clic', () => {
    expect(gestes(RETOUR_S)).toMatchObject({ translucide: 0, peau: 0 });
    for (const veille of suite(0, TOUR_S * 1.5).filter((_, i) => i % 20 === 0)) {
      for (const instant of [RETOUR_S, RETOUR_S + 0.4, DEROULE.duree]) expect(attitude(instant, veille)).toMatchObject({ buste: 0, cou: 0, hoche: 0 });
    }
  });
  it('ne saute jamais, même au clic et à l’arrivée', () => {
    for (const veille of [0, 1, 4.5, 11, 12.7, 19, 30]) {
      const moments = [...suite(Math.max(0, veille - 1), veille).map((v) => attitude(0, v)), ...suite(PAS, RETOUR_S + 0.5).map((t) => attitude(t, veille))];
      const vitesses = moments.slice(1).map((m, i) => ecartAngulaire(m.buste, moments[i]?.buste ?? 0) / PAS);
      expect(Math.max(...vitesses)).toBeLessThan(1.6); // radians par seconde : un geste, pas une toupie
      vitesses.slice(1).forEach((v, i) => { expect(Math.abs(v - (vitesses[i] ?? 0))).toBeLessThan(0.09); });
    }
  });
  it('bouge le cou et les épaules comme une personne calme', () => {
    const moments = suite(0, 40).map((t) => attitude(0, t));
    expect(Math.max(...moments.map((m) => Math.abs(m.cou)))).toBeLessThan(0.3);
    expect(Math.max(...moments.map((m) => Math.abs(m.hoche)))).toBeLessThan(0.08);
    expect(Math.max(...moments.map((m) => m.cou))).toBeGreaterThan(0.1);
    expect(moments.every((m) => m.souffle >= 0 && m.souffle <= 1)).toBe(true);
  });
});
