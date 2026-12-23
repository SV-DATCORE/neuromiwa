import { readFileSync, statSync } from 'node:fs';
import { verifierScene, type DefinitionScene } from '@neuromiwa/engine';
import { describe, expect, it } from 'vitest';
import { cerveau, temoin } from './index';
import { creerGeometrie, creerHasard } from './cerveau/fibres';
import { auFond, decoderProximite, immersion, lieu, lireProximite, rayonOuverture, type FichierProximite } from './cerveau/penetration';
import { STRUCTURES } from './structures';

const dossier = new URL('../../../essais/l3-cerveau-complet/', import.meta.url);
const carte = JSON.parse(readFileSync(new URL('modeles/proximite.json', dossier), 'utf8')) as FichierProximite;
const proximite = lireProximite(decoderProximite(carte));

describe('contrat des scènes', () => {
  it.each([cerveau, temoin])('$id respecte le contrat', (scene) => { expect(verifierScene(scene)).toEqual([]); });
  it('signale chaque manquement', () => {
    const fausse: DefinitionScene = { ...temoin, id: 'Faux nom', echelle: 9, metresParUnite: 0, points: ['a', 'a'], lieux: [], distances: { min: 1, max: 1 }, budgets: { ...temoin.budgets, mobile: { octets: 9e9, triangles: 0 } } };
    expect(verifierScene(fausse)).toHaveLength(9);
  });
  it('le cerveau tient dans son budget de poids', () => {
    for (const niveau of ['mobile', 'bureau'] as const) {
      const poids = cerveau.fichiers[niveau].map((f) => statSync(new URL(`${f.endsWith('.webp') ? 'decor' : 'modeles'}/${f}`, dossier)).size);
      expect(poids.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(cerveau.budgets[niveau].octets);
    }
  });
  it('chaque point du cerveau a ses données', () => { expect(STRUCTURES.cerveau?.map((s) => s.id)).toEqual(cerveau.points); });
});

describe('entrer dans le cerveau', () => {
  it('le centre est dans le cerveau, le lointain est dehors', () => {
    expect(proximite({ x: 0.02, y: 0.02, z: 0 })).toBeLessThan(-15);
    expect(proximite({ x: 0.3, y: 0, z: 0 })).toBeGreaterThan(200);
  });
  it('la distance baisse sans saut quand on avance', () => {
    let avant = proximite({ x: 0.401, y: 0.03, z: 0 });
    for (let x = 0.4; x > 0.03; x -= 0.001) {
      const d = proximite({ x, y: 0.03, z: 0 });
      expect(d).toBeLessThan(avant + 0.3);
      expect(avant - d).toBeLessThan(4);
      avant = d;
    }
  });
  it.each([[[1, 0.1, 0], 60], [[0.25, 1, 0], 55], [[0.2, 0.1, 1], 80]])('la surface tombe au bon endroit vers %j', ([a = 0, b = 0, c = 0], attendu) => {
    let t = 0.2;
    while (proximite({ x: a * t, y: b * t, z: c * t }) > 0) t -= 0.0005;
    expect(Math.abs(t * 1000 - attendu)).toBeLessThan(8);
  });
  it("l'ouverture naît à la surface et reste ouverte dedans", () => {
    expect(rayonOuverture(60)).toBe(0);
    for (let d = 33; d > -40; d -= 0.5) expect(rayonOuverture(d) * 1000).toBeGreaterThanOrEqual(Math.max(0, d));
    expect(rayonOuverture(-10)).toBeCloseTo(0.015, 9);
  });
  it('immersion, lieu et fond suivent la profondeur', () => {
    expect([immersion(20), immersion(-20), immersion(-12.5)]).toEqual([0, 1, 1]);
    expect([80, 10, -4, -30].map(lieu)).toEqual(cerveau.lieux);
    expect([80, 0, -8, -13, -30].map(auFond)).toEqual([false, false, false, true, true]);
  });
  it('une carte tronquée est refusée', () => {
    expect(() => decoderProximite({ ...carte, forme: [3, 3, 3] })).toThrow(/incomplète/);
    expect(() => decoderProximite({ ...carte, forme: [3, 3] })).toThrow(/incomplète/);
  });
  it('les fibres restent dans le cerveau et sont les mêmes à chaque visite', () => {
    const [une, deux] = [1, 2].map(() => creerGeometrie(proximite, creerHasard(20261223)).getAttribute('position'));
    expect(une?.array).toEqual(deux?.array);
    for (let i = 0; i < (une?.count ?? 0); i += 7) expect(proximite({ x: une!.getX(i), y: une!.getY(i), z: une!.getZ(i) })).toBeLessThan(-3);
  });
});
