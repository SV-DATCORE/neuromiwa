import { afterEach, describe, expect, it, vi } from 'vitest';
import { creerRepere, demanderInclinaison, ecouterInclinaison, glisser, haut, NEUTRE } from './inclinaison';

const presque = (v: { x: number; y: number; z: number }): number[] => [v.x, v.y, v.z].map((n) => Math.round(n * 1e6) / 1e6 + 0);

describe('direction du haut, vue par le téléphone', () => {
  it('reste juste à plat, debout et penché', () => {
    expect(presque(haut(0, 0, 0))).toEqual([0, 0, 1]);
    expect(presque(haut(90, 0, 0))).toEqual([0, 1, 0]);
    expect(haut(0, 30, 0).x).toBeCloseTo(-0.5, 6); // bord droit vers le bas
  });
  it('suit la rotation de l’écran', () => {
    expect(presque(haut(0, -90, 90))).toEqual([0, 1, 0]); // couché sur le côté, écran tourné : on le tient droit
  });
  it('ne saute pas quand le téléphone passe par la verticale', () => {
    const [a, b] = [haut(89.9, 5, 0), haut(90.1, 5, 0)];
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.01);
  });
});

describe('repère du visiteur', () => {
  it('part de la position tenue au départ, quelle qu’elle soit', () => {
    expect(creerRepere()(haut(48, 7, 0), 0)).toEqual(NEUTRE);
  });
  it('tourne du bon côté et reste borné', () => {
    const lire = creerRepere();
    lire(haut(50, 0, 0), 0);
    expect(lire(haut(50, 15, 0), 16).x).toBeLessThan(-0.2);
    expect(lire(haut(35, 0, 0), 32).y).toBeLessThan(-0.2);
    const bout = lire(haut(-80, 85, 0), 48);
    expect(Math.abs(bout.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(bout.y)).toBeLessThanOrEqual(1);
  });
  it('ignore le tremblement de la main', () => {
    const lire = creerRepere();
    lire(haut(50, 0, 0), 0);
    expect(lire(haut(50.3, 0.3, 0), 16)).toEqual(NEUTRE);
  });
  it('se recentre peu à peu si le visiteur change de position', () => {
    const lire = creerRepere();
    lire(haut(50, 0, 0), 0);
    const debut = Math.abs(lire(haut(30, 0, 0), 16).y);
    let fin = debut;
    for (let t = 32; t < 40_000; t += 16) fin = Math.abs(lire(haut(30, 0, 0), t).y);
    expect(fin).toBeLessThan(debut / 4);
  });
});

it('glisse vers la valeur visée sans la dépasser, quel que soit le nombre d’images', () => {
  const une = glisser(NEUTRE, { x: 1, y: -1 }, 0.1);
  const deux = glisser(glisser(NEUTRE, { x: 1, y: -1 }, 0.05), { x: 1, y: -1 }, 0.05);
  expect(une.x).toBeCloseTo(deux.x, 9);
  expect(une.x).toBeGreaterThan(0);
  expect(glisser(NEUTRE, { x: 1, y: 0 }, 100).x).toBeCloseTo(1, 6);
});

describe('écoute du téléphone', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('transmet les mesures, ignore les vides, puis se tait', () => {
    const fenetre = new EventTarget();
    vi.stubGlobal('window', fenetre);
    vi.stubGlobal('screen', { orientation: { angle: 0 } });
    const recu = vi.fn();
    const arreter = ecouterInclinaison(recu);
    const envoyer = (beta: number | null, gamma: number | null): void => { fenetre.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta, gamma })); };
    envoyer(null, null);
    expect(recu).not.toHaveBeenCalled();
    envoyer(50, 0);
    envoyer(50, 20);
    expect(recu.mock.lastCall?.[0].x).toBeLessThan(0);
    arreter();
    envoyer(50, 0);
    expect(recu).toHaveBeenCalledTimes(2);
  });
  it('demande l’autorisation seulement là où elle existe', async () => {
    vi.stubGlobal('DeviceOrientationEvent', undefined);
    expect(await demanderInclinaison()).toBe(false);
    vi.stubGlobal('DeviceOrientationEvent', class {});
    expect(await demanderInclinaison()).toBe(true);
    vi.stubGlobal('DeviceOrientationEvent', { requestPermission: () => Promise.resolve('denied') });
    expect(await demanderInclinaison()).toBe(false);
    vi.stubGlobal('DeviceOrientationEvent', { requestPermission: () => Promise.reject(new Error('sans geste')) });
    expect(await demanderInclinaison()).toBe(false);
  });
});
