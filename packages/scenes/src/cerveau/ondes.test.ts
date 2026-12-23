import { describe, expect, it } from 'vitest';
import { creerGeometrie, creerHasard } from './fibres';
import { creerOndesSurface, departDuGroupe, GROUPES, ONDES_SURFACE, parcours, PERIODE_FIBRES_S, RETARD_MAX_S, VITESSE_FIBRES } from './ondes';

// Un cerveau simplifié : une boule de 6 cm de rayon.
const boule = ({ x, y, z }: { x: number; y: number; z: number }): number => Math.hypot(x, y, z) * 1000 - 60;
const VISITEUR = { x: 0.3, y: 0.05, z: 0 };

describe('ondes à la surface', () => {
  const instants = Array.from({ length: 600 }, (_, i) => i / 10);
  it('naissent sur le cortex, du côté du visiteur', () => {
    const lire = creerOndesSurface(boule);
    for (const t of instants) for (const { source } of lire(t, VISITEUR)) {
      expect(Math.abs(boule(source))).toBeLessThan(1.5);
      expect(source.x).toBeGreaterThan(0);
      expect(source.y).toBeGreaterThan(0);
    }
  });
  it('apparaissent et disparaissent en douceur', () => {
    const lire = creerOndesSurface(boule);
    let avant = lire(0, VISITEUR);
    for (const t of instants) {
      const ondes = lire(t, VISITEUR);
      expect(ondes).toHaveLength(ONDES_SURFACE);
      ondes.forEach((o, i) => {
        expect(Math.abs(o.force - (avant[i]?.force ?? 0))).toBeLessThan(0.2);
        if (o.rayon < (avant[i]?.rayon ?? 0)) expect(o.force).toBeLessThan(0.05); // une nouvelle onde ne remplace qu'une onde éteinte
      });
      avant = ondes;
    }
  });
  it('sont les mêmes si on rejoue le temps, et gardent leur source pendant toute leur vie', () => {
    const [une, deux] = [creerOndesSurface(boule), creerOndesSurface(boule)];
    expect(instants.map((t) => une(t, VISITEUR))).toEqual(instants.map((t) => deux(t, VISITEUR)));
    const debut = une(100, VISITEUR)[0];
    expect(une(100.5, { x: -0.3, y: 0, z: 0 })[0]?.source).toEqual(debut?.source);
  });
});

describe('ondes dans les fibres', () => {
  const geometrie = creerGeometrie((p) => boule(p), creerHasard(20261223));
  const [chemin, depart] = [geometrie.getAttribute('chemin'), geometrie.getAttribute('depart')];
  const fibres = new Map<number, { depart: number; longueur: number }>();
  for (let i = 0; i < depart.count; i += 1) {
    const cle = depart.getX(i);
    fibres.set(cle, { depart: cle, longueur: Math.max(chemin.getX(i), fibres.get(cle)?.longueur ?? 0) });
  }
  it('avancent à la même vitesse partout et ont le temps d’arriver au bout', () => {
    for (const { longueur, depart: d } of fibres.values()) {
      expect(longueur).toBeLessThan(PERIODE_FIBRES_S * VITESSE_FIBRES * 0.6);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThan(PERIODE_FIBRES_S + RETARD_MAX_S);
    }
    expect(parcours(12.5, 2) - parcours(12.4, 2)).toBeCloseTo(0.1 * VITESSE_FIBRES, 9);
  });
  it('ne partent jamais toutes ensemble, et le tissu n’est jamais muet', () => {
    for (let t = 0; t < PERIODE_FIBRES_S; t += 0.1) {
      const actives = [...fibres.values()].filter((f) => parcours(t, f.depart) < f.longueur).length / fibres.size;
      expect(actives).toBeGreaterThan(0.1);
      expect(actives).toBeLessThan(0.5);
    }
  });
  it('partent par groupes, à des heures bien séparées', () => {
    const heures = Array.from({ length: GROUPES }, (_, g) => departDuGroupe(g));
    expect(new Set(heures).size).toBe(GROUPES);
    heures.slice(1).forEach((h, i) => { expect(Math.abs(h - (heures[i] ?? 0))).toBeGreaterThan(1); });
  });
  it('vont dans les deux sens : vers le cortex et depuis le cortex', () => {
    const position = geometrie.getAttribute('position');
    const loin = (i: number): number => Math.hypot(position.getX(i), position.getY(i), position.getZ(i));
    const sens = { aller: 0, retour: 0 };
    for (const { depart: d, longueur } of fibres.values()) {
      const rangs = Array.from({ length: depart.count }, (_, i) => i).filter((i) => depart.getX(i) === d);
      const [debut, fin] = [rangs.find((i) => chemin.getX(i) === 0), rangs.find((i) => chemin.getX(i) === longueur)];
      if (debut === undefined || fin === undefined) throw new Error('fibre incomplète');
      if (loin(fin) > loin(debut)) sens.aller += 1; else sens.retour += 1;
    }
    expect(Math.min(sens.aller, sens.retour)).toBeGreaterThan(fibres.size * 0.2);
  });
});
