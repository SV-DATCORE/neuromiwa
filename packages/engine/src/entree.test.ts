import { Vector3 } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import type { Cadre, DefinitionEntree, EntreeActive } from './contrat';
import { creerEntree, PATIENCE_S } from './entree';

const active = { triangles: 1, poser: vi.fn((instant: number, _arrivee: Cadre | null, _veille: number) => ({ cible: new Vector3(), sens: new Vector3(0, 0, 1), distance: instant, presence: 'rien' as const })), rejoindre: vi.fn(), liberer: vi.fn() } satisfies EntreeActive;
const definition: DefinitionEntree = { duree: 10, attente: 6, etapes: [{ id: 'a', debut: 0, image: 1 }, { id: 'b', debut: 4, image: 10 }], budget: { octets: 0, triangles: 0 }, fichiers: [], charger: () => Promise.resolve(active) };
const pas = (s: number): { pas: number; duree: number } => ({ pas: s, duree: s });
const jouer = () => { const etapes: (string | null)[] = []; active.liberer.mockClear(); return { etapes, entree: creerEntree(definition, active, (e) => { etapes.push(e); }) }; };

describe('l’entrée', () => {
  it('attend le visiteur sur sa première image', () => {
    const { entree, etapes } = jouer();
    entree.avancer(pas(5), true, false);
    expect(entree.prendre(false, null)).toMatchObject({ distance: 0, opacite: 1 });
    expect(etapes).toEqual([]);
  });
  it('annonce chaque étape une seule fois, puis rend la main', () => {
    const { entree, etapes } = jouer();
    entree.commencer();
    for (let i = 0; i < 24; i += 1) { entree.avancer(pas(0.5), true, false); entree.prendre(false, null); }
    expect(etapes).toEqual(['a', 'b', null]);
    expect(entree.enCours()).toBe(false);
    expect(entree.prendre(false, null)).toBeNull();
  });
  it('rend la mémoire une seule fois, quand le moteur le demande', () => {
    const { entree, etapes } = jouer();
    entree.passer();
    expect(active.liberer).not.toHaveBeenCalled(); // la carte graphique peut encore s'en servir
    entree.liberer();
    entree.liberer();
    expect(active.liberer).toHaveBeenCalledTimes(1);
    expect(etapes).toEqual([null]);
  });
  it('reste immobile pendant la préparation du cerveau, mais pas au-delà de sa patience', () => {
    const { entree } = jouer();
    entree.commencer();
    entree.avancer({ pas: 0.1, duree: PATIENCE_S - 1 }, false, false); // un long arrêt compte pour sa vraie durée
    entree.avancer(pas(0.5), false, false);
    expect(entree.prendre(false, null)?.distance).toBe(0);
    entree.avancer(pas(0.5), false, false);
    entree.avancer(pas(0.5), false, false);
    expect(entree.prendre(false, null)?.distance).toBe(0.5);
  });
  it('dit depuis combien de temps elle attend, sauf en mouvement réduit', () => {
    const { entree } = jouer();
    const veille = (): number | undefined => { entree.prendre(false, null); return active.poser.mock.lastCall?.[2]; };
    entree.avancer(pas(2), true, false);
    expect(veille()).toBe(2);
    entree.commencer();
    entree.avancer(pas(1), false, false); // le cerveau n'est pas prêt : elle attend encore
    expect(veille()).toBe(3);
    entree.avancer(pas(1), true, false);
    expect(veille()).toBe(3);
    entree.avancer(pas(1), true, true);
    expect(veille()).toBe(0);
    entree.avancer(pas(1), true, false);
    entree.figer(2);
    expect(veille()).toBe(0); // une image de contrôle est toujours la même
    entree.figer(2, 7);
    expect(veille()).toBe(7);
  });
  it('part aussitôt si le cerveau est prêt', () => {
    const { entree } = jouer();
    entree.commencer();
    entree.avancer(pas(0.5), true, false);
    expect(entree.prendre(false, null)?.distance).toBe(0.5);
  });
  it('patiente tant que la scène se charge', () => {
    const { entree } = jouer();
    entree.commencer();
    for (let i = 0; i < 40; i += 1) entree.avancer(pas(0.5), false, false);
    expect(entree.prendre(false, null)?.distance).toBe(6);
  });
  it('« Passer » marche avant, pendant et après, sans se répéter', () => {
    for (const commencer of [false, true]) {
      const { entree, etapes } = jouer();
      if (commencer) entree.commencer();
      entree.passer();
      entree.passer();
      entree.commencer();
      entree.figer(3);
      expect(entree.enCours()).toBe(false);
      expect(etapes).toEqual([null]);
    }
  });
  it('se fige sur un instant précis, pour les contrôles', () => {
    const { entree } = jouer();
    entree.figer(4.5);
    expect(entree.prendre(false, null)?.distance).toBe(4.5);
    entree.figer(5);
    expect(entree.prendre(true, null)).toMatchObject({ distance: 10 }); // mouvement réduit : la deuxième image fixe
  });
});
