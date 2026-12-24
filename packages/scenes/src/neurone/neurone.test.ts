import { readFileSync, statSync } from 'node:fs';
import { verifierScene } from '@neuromiwa/engine';
import { describe, expect, it } from 'vitest';
import { neurone } from '../index';
import { STRUCTURES } from '../structures';
import { PIECES_MACHINE, placeEntree } from './machine';
import { cycleDe, DENDRITES, entreeDuVisiteur, entreesDuCycle, placeDe } from './rythme';
import { creerSignaux } from './signaux';
import { viserParmi, type Reperes } from './viser';

const racine = new URL('../../../../', import.meta.url);
const manifeste = JSON.parse(readFileSync(new URL('assets/manifest.json', racine), 'utf8')) as { assets: { id: string; fichier: string; licence: string; source?: string }[] };

describe('scène du neurone', () => {
  it('respecte le contrat et tient dans son budget de poids', () => {
    expect(verifierScene(neurone)).toEqual([]);
    const chemins = manifeste.assets.map((a) => a.fichier).filter((f) => f.startsWith('assets/neurone/') || /decor\/(tissu|machine)-/.test(f));
    for (const niveau of ['mobile', 'bureau'] as const) {
      const poids = neurone.fichiers[niveau].map((f) => {
        const chemin = chemins.find((c) => c.endsWith(`/${f.split('/').at(-1) ?? ''}`));
        if (!chemin) throw new Error(`Absent du manifeste : ${f}`);
        return statSync(new URL(chemin, racine)).size;
      });
      expect(poids.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(neurone.budgets[niveau].octets);
    }
  });
  it('chaque partie a ses données, et la licence du tracé est citée', () => {
    expect(STRUCTURES.neurone?.map((s) => s.id)).toEqual(neurone.points);
    for (const a of manifeste.assets.filter((x) => x.fichier.startsWith('assets/neurone/'))) expect(`${a.licence} ${a.source}`).toMatch(/CC BY 4\.0.*NeuroMorpho\.Org 107146.*10\.7554\/eLife\.18167/);
  });
});

describe('rythme des entrées', () => {
  it('chaque cycle se rejoue à l’identique, dans son temps, sur de vraies branches', () => {
    for (const cycle of [0, 1, 2, 3, 9]) {
      const entrees = entreesDuCycle(cycle);
      expect(entrees).toEqual(entreesDuCycle(cycle));
      for (const e of entrees) {
        expect(e.branche).toBeLessThan(DENDRITES);
        expect(e.arrivee).toBeGreaterThan(e.depart);
        expect(cycleDe(e.arrivee)).toBe(cycle);
      }
    }
  });
  it('une entrée part de loin, avance vers le corps cellulaire, puis disparaît', () => {
    const e = entreeDuVisiteur(10, 0);
    expect([placeDe(e, 9.9), placeDe(e, 10), placeDe(e, e.arrivee + 0.01)]).toEqual([null, e.mm, null]);
    expect(placeDe(e, (e.depart + e.arrivee) / 2)).toBeCloseTo(e.mm / 2);
  });
});

describe('signaux du neurone', () => {
  const jouer = (vivant: number, gestes: readonly number[], fin: number): string[] => {
    const signaux = creerSignaux({ vivant: { value: vivant } as never });
    const vus: string[] = [];
    for (let t = 0; t <= fin; t += 1 / 30) {
      gestes.filter((g) => g > t - 1 / 30 && g <= t).forEach(() => { signaux.envoyer(t); });
      signaux.suivre(t, vivant > 0);
      const lieu = signaux.lieu(t);
      if (vus.at(-1) !== lieu) vus.push(lieu);
    }
    signaux.liberer();
    return vus;
  };
  it('sans geste, rien n’est annoncé, même quand une impulsion passe', () => { expect(jouer(1, [], 9)).toEqual(['neurone']); });
  it('une seule entrée ne suffit pas', () => { expect(jouer(0, [1], 9)).toEqual(['neurone', 'somme', 'neurone']); });
  it.each([0, 1])('trois entrées rapprochées déclenchent une impulsion (mouvement : %s)', (vivant) => { expect(jouer(vivant, [1, 2, 3], 12)).toEqual(['neurone', 'somme', 'impulsion', 'neurone']); });
  it('une entrée retirée de l’écran ne compte pas dans le calcul', () => {
    // Au départ, quatre entrées spontanées sont prévues : elles suffiraient. Le geste du visiteur les remplace, et une seule entrée ne suffit pas.
    expect(jouer(1, [0.1], 7)).toEqual(['neurone', 'somme', 'neurone']);
  });
  it('un saut dans le temps rejoue la simulation au lieu de la bloquer', () => {
    const signaux = creerSignaux({ vivant: { value: 1 } as never });
    const debut = performance.now();
    for (const t of [0.5, 4000.2, 12, 12.1]) signaux.suivre(t, true);
    expect(performance.now() - debut).toBeLessThan(500);
    expect(signaux.lieu(12.1)).toBe('neurone');
    signaux.liberer();
  });
});

describe('toucher une branche', () => {
  const reperes: Reperes = { places: Float32Array.from([0, 0, -1, 0.01, 0, -0.5, 0, 0, 1, 0.3, 0, -1]), parties: ['axone', 'dendrites', 'derriere', 'loin'] };
  const [origine, sens] = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }];
  it('la partie la plus proche du doigt l’emporte, devant ou au centre', () => {
    expect(viserParmi(reperes, origine, sens, 3)).toBe('dendrites');
    expect(viserParmi({ places: Float32Array.from([0, 0, -1, 0.02, 0, -0.95]), parties: ['axone', 'dendrites'] }, origine, sens, 3)).toBe('axone');
  });
  it('rien derrière, trop loin ou à côté', () => {
    expect(viserParmi(reperes, origine, { x: 0, y: 1, z: 0 }, 3)).toBeNull();
    expect(viserParmi(reperes, origine, sens, 0.2)).toBeNull();
  });
});

describe('neurone artificiel', () => {
  it('ses entrées sont distinctes et entourent la somme', () => {
    const places = Array.from({ length: PIECES_MACHINE.entrees }, (_, i) => placeEntree(i));
    for (const [i, a] of places.entries()) {
      expect(a.length()).toBeGreaterThan(0.06);
      for (const b of places.slice(i + 1)) expect(a.distanceTo(b)).toBeGreaterThan(0.02);
    }
  });
});
