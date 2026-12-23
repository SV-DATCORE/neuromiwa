import { describe, expect, it } from 'vitest';
import { COTE_IMAGE, creerGrain, MAILLES, tisserGrain } from './bruit';

const GRAINE = 7;
describe('grain des matières', () => {
  const grain = creerGrain(GRAINE);
  it('se répète sans couture', () => {
    for (const p of [0.3, 2.7, 7.95]) expect(grain(p + MAILLES, p, p - MAILLES)).toBeCloseTo(grain(p, p, p), 9);
  });
  it('reste doux : deux points voisins se ressemblent, même d’une maille à l’autre', () => {
    for (let x = 0; x < MAILLES; x += 0.01) expect(Math.abs(grain(x + 0.01, 1.4, 5.2) - grain(x, 1.4, 5.2))).toBeLessThan(0.04);
  });
  it('donne une image centrée, contrastée et toujours la même', () => {
    const image = tisserGrain(GRAINE);
    expect(image).toHaveLength(COTE_IMAGE ** 3);
    expect(image.reduce((s, v) => s + v, 0) / image.length).toBeCloseTo(127.5, -1);
    expect([Math.min(...image.subarray(0, 40_000)) < 60, Math.max(...image.subarray(0, 40_000)) > 195]).toEqual([true, true]);
    expect(tisserGrain(GRAINE)).toEqual(image);
  });
});
