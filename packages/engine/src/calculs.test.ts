import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { distancePour, metresParPixel } from './cadrage';
import { creerGardien, niveauInitial, type Appareil } from './qualite';
import { calculerRegle } from './regle';
import { poseEntre } from './vol';

const PC: Appareil = { tactile: false, largeur: 1440, memoireGo: 8, economie: false };
const A16: Appareil = { tactile: true, largeur: 384, memoireGo: 4, economie: false };

describe('cadrage', () => {
  it("recule en portrait pour garder l'objet entier", () => {
    expect(distancePour(44, 0.46, 0.1)).toBeGreaterThan(distancePour(44, 1.6, 0.1) * 1.8);
    expect(distancePour(44, 1, 0.1)).toBeCloseTo(0.267, 3);
  });
  it("donne la taille d'un pixel", () => {
    expect(metresParPixel(90, 0.5, 1000, 1)).toBeCloseTo(0.001, 9);
    expect(metresParPixel(90, 0.5, 1000, 1e-6)).toBeCloseTo(1e-9, 15);
  });
});

describe("règle d'échelle", () => {
  it.each([[0.0005, 5, 'cm', 100], [0.0002, 2, 'cm', 100], [1e-5, 1, 'mm', 100], [1e-8, 1, 'µm', 100], [2e-10, 20, 'nm', 100], [0.02, 2, 'm', 100]])(
    '%d mètre par pixel donne %d %s',
    (echelle, valeur, unite, pixels) => { expect(calculerRegle(echelle)).toEqual({ valeur, unite, pixels }); },
  );
  it('tient toujours dans la place prévue et reste lisible', () => {
    for (let e = 1e-10; e < 0.1; e *= 1.7) {
      const r = calculerRegle(e);
      expect(r.pixels).toBeLessThanOrEqual(110);
      expect(r.pixels).toBeGreaterThanOrEqual(43);
    }
  });
  it.each([0, -1, NaN, Infinity])('refuse %d', (e) => { expect(() => calculerRegle(e)).toThrow(/invalide/); });
});

describe('qualité', () => {
  it("choisit selon l'appareil", () => {
    expect(niveauInitial('auto', PC)).toBe('bureau');
    expect(niveauInitial('auto', A16)).toBe('mobile');
    expect(niveauInitial('auto', { ...PC, memoireGo: 4 })).toBe('mobile');
    expect(niveauInitial('auto', { ...PC, memoireGo: undefined })).toBe('bureau');
    expect(niveauInitial('auto', { ...A16, economie: true })).toBeNull();
  });
  it('respecte le choix du visiteur', () => {
    expect([niveauInitial('texte', PC), niveauInitial('legere', PC), niveauInitial('fine', A16)]).toEqual([null, 'mobile', 'bureau']);
  });
  const jouer = (duree: number, images: number, gardien = creerGardien('mobile')): number[] =>
    Array.from({ length: images }, () => gardien(duree)).filter((x): x is number => x !== null);
  it('ne change rien si la cadence tient', () => { expect(jouer(33, 1000)).toEqual([]); });
  it("baisse par paliers, puis s'arrête au dernier", () => { expect(jouer(60, 1000)).toEqual([0.8, 0.65, 0.5]); });
  it('ignore un onglet caché et un à-coup isolé', () => {
    const gardien = creerGardien('bureau');
    expect([...jouer(900, 200, gardien), ...jouer(60, 45, gardien), ...jouer(16, 90, gardien)]).toEqual([]);
  });
});

describe('vol de caméra', () => {
  const depart = { cible: new Vector3(), sens: new Vector3(1, 0, 0), distance: 0.4 };
  const fin = { cible: new Vector3(0.1, 0, 0), sens: new Vector3(0, 0, -1), distance: 0.1 };
  it('part et arrive exactement', () => {
    expect(poseEntre(depart, fin, -1).distance).toBeCloseTo(0.4, 9);
    const arrivee = poseEntre(depart, fin, 2);
    expect(arrivee.distance).toBeCloseTo(0.1, 9);
    expect(arrivee.sens.distanceTo(fin.sens)).toBeLessThan(1e-6);
    expect(arrivee.cible.x).toBeCloseTo(0.1, 9);
  });
  it('garde un sens de longueur 1 et ne modifie pas ses données', () => {
    for (let u = 0; u <= 1; u += 0.1) expect(poseEntre(depart, fin, u).sens.length()).toBeCloseTo(1, 6);
    expect(depart.cible.x).toBe(0);
  });
});
