import { readFileSync, statSync } from 'node:fs';
import { verifierScene } from '@neuromiwa/engine';
import { describe, expect, it } from 'vitest';
import { neurone } from '../index';
import { STRUCTURES } from '../structures';
import { PIECES_MACHINE, placeEntree } from './machine';
import { cycleDe, DENDRITES, eclatDe, EFFACEMENT_MS, entreeDuVisiteur, entreesDuCycle, placeDe } from './rythme';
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
  it('une entrée qui laisse la place au visiteur s’efface en douceur, sans disparaître d’un coup', () => {
    const e = { ...entreeDuVisiteur(10, 0), eteinte: 10.2 };
    expect(eclatDe(e, 10.2)).toBe(1);
    expect(eclatDe(e, 10.2 + EFFACEMENT_MS / 2)).toBeCloseTo(0.5);
    expect(eclatDe(e, 10.2 + EFFACEMENT_MS * 2)).toBe(0);
  });
});

describe('signaux du neurone', () => {
  const jouer = (vivant: number, gestes: readonly number[], fin: number): string[] => {
    const signaux = creerSignaux({ vivant: { value: vivant } as never });
    const vus: string[] = [];
    for (let t = 0; t <= fin; t += 1 / 30) {
      signaux.suivre(t, vivant > 0);
      gestes.filter((g) => g > t - 1 / 30 && g <= t).forEach(() => { signaux.envoyer(t); }); // comme dans la page : l'appui arrive après l'image
      const lieu = signaux.lieu(t);
      if (vus.at(-1) !== lieu) vus.push(lieu);
    }
    signaux.liberer();
    return vus;
  };
  it('sans geste, rien n’est annoncé, même quand une impulsion passe', () => { expect(jouer(1, [], 9)).toEqual(['neurone']); });
  it('une seule entrée ne suffit pas', () => { expect(jouer(0, [1], 14)).toEqual(['neurone', 'somme', 'neurone']); });
  it.each([0, 1])('trois entrées rapprochées déclenchent une impulsion (mouvement : %s)', (vivant) => { expect(jouer(vivant, [1, 2, 3], 14)).toEqual(['neurone', 'somme', 'impulsion', 'neurone']); });
  // Tous les départs du cycle, et de près autour des moments où le neurone se déclenche de lui-même.
  const DEPARTS = [...Array.from({ length: 65 }, (_, i) => 0.2 + i * 0.53), ...Array.from({ length: 110 }, (_, i) => 2.3 + i / 30)];
  it.each([[3, 0.1], [3, 0.5], [3, 1], [6, 0.25]])('%i entrées, une toutes les %f s : le seuil est franchi, quel que soit l’instant du premier geste', (nombre, ecart) => {
    const DELAI_MAX = 5; // au pire, il finit d'abord sa propre impulsion
    // Le neurone se déclenche aussi de lui-même : ce qu'il vient de faire ne doit jamais rendre le visiteur impuissant.
    const manques = DEPARTS.filter((debut) => {
      const gestes = Array.from({ length: nombre }, (_, i) => debut + i * ecart);
      return !jouer(1, gestes, debut + (nombre - 1) * ecart + DELAI_MAX).includes('impulsion');
    });
    expect(manques).toEqual([]);
  });
  it.each([[1, 1], [2, 0.3]])('%i entrée(s) : le seuil n’est jamais annoncé, même si le neurone se déclenche de lui-même au même moment', (nombre, ecart) => {
    const annonces = DEPARTS.filter((debut) => jouer(1, Array.from({ length: nombre }, (_, i) => debut + i * ecart), debut + nombre * ecart + 4).includes('impulsion'));
    expect(annonces).toEqual([]);
  });
  it('après sa propre impulsion, une nouvelle série du visiteur en déclenche une autre', () => {
    expect(jouer(1, [1, 1.5, 2, 7, 7.5, 8], 14)).toEqual(['neurone', 'somme', 'impulsion', 'somme', 'impulsion']);
  });
  it('l’annonce reste le temps d’être lue, puis s’efface avant que le neurone ne reparte de lui-même', () => {
    expect(jouer(1, [1], 10.5)).toEqual(['neurone', 'somme']);
    expect(jouer(1, [1], 11.5)).toEqual(['neurone', 'somme', 'neurone']);
  });
  it('une entrée retirée de l’écran ne compte pas dans le calcul', () => {
    // Au départ, quatre entrées spontanées sont prévues : elles suffiraient. Le geste du visiteur les remplace, et une seule entrée ne suffit pas.
    expect(jouer(1, [0.1], 7)).toEqual(['neurone', 'somme']);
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
