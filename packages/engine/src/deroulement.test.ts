import { describe, expect, it } from 'vitest';
import { ecouler, FONDU_S, IMAGE_FIXE_S, lireMoment } from './deroulement';

const deroule = { duree: 10, attente: 6, etapes: [{ id: 'dehors', debut: 0, image: 1 }, { id: 'mur', debut: 3, image: 5 }, { id: 'eau', debut: 6 }, { id: 'dedans', debut: 8, image: 10 }] };

describe('le temps de l’entrée', () => {
  it('avance, puis patiente tant que la scène n’est pas prête', () => {
    expect(ecouler(deroule, 2, 0.5, false, false)).toBe(2.5);
    expect(ecouler(deroule, 5.8, 0.5, false, false)).toBe(6);
    expect(ecouler(deroule, 6, 0.5, false, false)).toBe(6);
    expect(ecouler(deroule, 6, 0.5, true, false)).toBe(6.5);
    expect(ecouler(deroule, 7, 0.5, false, false)).toBe(7); // jamais en arrière
  });
  it('en images fixes, patiente sur la dernière image qui se passe de la scène', () => {
    const limite = 2 * IMAGE_FIXE_S - FONDU_S;
    expect(ecouler(deroule, limite - 0.1, 1, false, true)).toBeCloseTo(limite, 9);
    expect(lireMoment(deroule, limite, true)).toMatchObject({ etape: 'mur', fini: false });
    expect(lireMoment(deroule, limite, true).opacite).toBeCloseTo(1, 9);
  });
  it('nomme l’étape en cours et finit à l’heure', () => {
    expect([0, 2.9, 3, 7, 9].map((t) => lireMoment(deroule, t, false).etape)).toEqual(['dehors', 'dehors', 'mur', 'eau', 'dedans']);
    expect(lireMoment(deroule, 9.9, false).fini).toBe(false);
    expect(lireMoment(deroule, 12, false)).toEqual({ instant: 10, etape: 'dedans', opacite: 1, fini: true });
  });
  it('mouvement réduit : des images fixes, reliées par un fondu, et rien ne bouge entre elles', () => {
    const suite = Array.from({ length: 121 }, (_, i) => lireMoment(deroule, i / 10, true));
    expect([...new Set(suite.map((m) => m.instant))]).toEqual([1, 5, 10]);
    expect(suite[0]?.opacite).toBe(1); // rien ne s'éteint au moment où l'on appuie sur « Entrer »
    expect(suite.filter((m, i) => i > 0 && m.instant !== suite[i - 1]?.instant).every((m) => m.opacite < 0.2)).toBe(true); // l'image change dans le noir
    expect(suite.at(-1)).toMatchObject({ etape: 'dedans', opacite: 1, fini: true });
    expect(suite.slice(0, -1).some((m) => m.fini)).toBe(false);
  });
});
