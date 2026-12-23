import { describe, expect, it } from 'vitest';
import { changements, flashsLumiere, flashsRouges, luminance, rouge, type Couleur } from './flashs';

const CADENCE = 30;
const onde = (parSeconde: number, a: Couleur, b: Couleur): Couleur[] => Array.from({ length: 90 }, (_, i) => {
  const t = 0.5 + 0.5 * Math.sin((i / CADENCE) * 2 * Math.PI * parSeconde);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
});
describe('flashs de lumière', () => {
  it('compte un clignotement franc et ignore une lueur douce ou lente', () => {
    expect(flashsLumiere(onde(5, [60, 60, 60], [200, 200, 200]), CADENCE)).toBeGreaterThan(3);
    expect(flashsLumiere(onde(2, [60, 60, 60], [200, 200, 200]), CADENCE)).toBeLessThanOrEqual(3);
    expect(flashsLumiere(onde(5, [100, 100, 100], [120, 120, 120]), CADENCE)).toBe(0);
    expect(flashsLumiere([], CADENCE)).toBe(0);
  });
  it('repère chaque changement de sens une seule fois', () => { expect(changements([0, 0.05, 0.3, 0.5, 0.45, 0.1, 0.4], 0.1)).toEqual([2, 5, 6]); });
  it('mesure la lumière', () => { expect(luminance([255, 255, 255])).toBeCloseTo(1, 6); });
});
describe('flashs rouges', () => {
  it('compte un rouge vif qui clignote, même peu lumineux', () => {
    expect(rouge([255, 0, 0])).toEqual({ valeur: 320, sature: true });
    expect(flashsRouges(onde(5, [40, 10, 10], [150, 20, 20]), CADENCE)).toBeGreaterThan(3);
  });
  it('ne prend pas pour un flash deux rouges presque identiques de part et d’autre du seuil', () => {
    expect([rouge([115, 45, 35]).sature, rouge([124, 49, 38]).sature]).toEqual([false, true]);
    expect(flashsRouges(onde(5, [115, 45, 35], [124, 49, 38]), CADENCE)).toBe(0);
  });
});
