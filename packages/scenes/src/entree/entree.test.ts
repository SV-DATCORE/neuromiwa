import { readFileSync, statSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { cerveau } from '../index';
import { decoderProximite, lireProximite, rayonOuverture, type FichierProximite } from '../cerveau/penetration';
import { AXE, couler, DEROULE, direction, DISQUE, gestes, normale, OS_MM, PASSAGE, PEAU_MM, PEAU_OUVERTE, prise, surface } from './trajet';

const racine = new URL('../../../../', import.meta.url);
const proximite = lireProximite(decoderProximite(JSON.parse(readFileSync(new URL('essais/l3-cerveau-complet/modeles/proximite.json', racine), 'utf8')) as FichierProximite));
const CHAMP = 44;
const ECRANS = [0.46, 0.75, 1, 1.6, 2.17];
const arrivee = { cible: new Vector3(), sens: new Vector3(0.9, 0.32, -0.6), distance: 0.3 };
const oeil = (t: number, ecran: number): Vector3 => { const p = prise(t, CHAMP, ecran, arrivee); return p.cible.clone().addScaledVector(p.sens, p.distance); };
const tours = Array.from({ length: 48 }, (_, i) => i / 48 * 2 * Math.PI);
const instants = Array.from({ length: DEROULE.duree * 30 + 1 }, (_, i) => i / 30);

describe('les couches', () => {
  it('gardent l’épaisseur publiée dans toute l’ouverture', () => {
    for (const angle of [0, 0.2, DISQUE, PEAU_OUVERTE]) {
      for (const tour of tours) {
        const sens = direction(angle, tour);
        const [dedans, os, peau] = [0, OS_MM, OS_MM + PEAU_MM].map((h) => surface(sens, h)) as [Vector3, Vector3, Vector3];
        const n = normale(os, OS_MM);
        expect(Math.abs(os.clone().sub(dedans).dot(n) * 1000 - OS_MM)).toBeLessThan(0.6);
        expect(Math.abs(peau.clone().sub(os).dot(n) * 1000 - PEAU_MM)).toBeLessThan(0.7);
      }
    }
  });
  it('entourent le cerveau sans jamais le toucher', () => {
    for (let angle = 0; angle < 1.4; angle += 0.1) for (const tour of tours) expect(proximite(surface(direction(angle, tour), 0))).toBeGreaterThan(0);
  });
  it('s’ouvrent à droite du milieu : la grande veine est évitée', () => {
    expect(AXE.x).toBeGreaterThan(0);
    for (const tour of tours) expect(surface(direction(DISQUE, tour), 0).x).toBeGreaterThan(0.003);
  });
});

describe('les gestes', () => {
  it('se suivent dans l’ordre d’une opération', () => {
    expect(gestes(0)).toEqual({ translucide: 0, peau: 0, trait: 0, levee: 0, voile: 0, film: 1, lumiere: 0 });
    expect(gestes(5.6).translucide).toBe(1);
    expect(gestes(DEROULE.duree)).toEqual({ translucide: 0, peau: PEAU_OUVERTE, trait: 1, levee: 1, voile: 1, film: 0, lumiere: 1 });
    for (const t of instants) {
      const g = gestes(t);
      if (g.trait > 0) expect(g.peau).toBeGreaterThan(DISQUE); // la peau est écartée avant la découpe
      if (g.levee > 0) expect(g.trait).toBe(1);
      if (g.voile > 0) expect(g.levee).toBe(1);
      if (g.film < 1) expect(g.voile).toBe(1);
    }
  });
});

describe('le chemin de la caméra', () => {
  it('passe par chaque repère sans le dépasser', () => {
    const [temps, valeurs] = [[0, 1, 2, 4], [0, 1, 1, 5]];
    expect(temps.map((t) => couler(temps, valeurs, t))).toEqual(valeurs);
    expect(couler(temps, valeurs, -3)).toBe(0);
    expect(couler(temps, valeurs, 9)).toBe(5);
    for (let t = 0; t < 4; t += 0.05) expect(couler(temps, valeurs, t + 0.05)).toBeGreaterThanOrEqual(couler(temps, valeurs, t) - 1e-9);
  });
  it.each(ECRANS)('écran %d : ni saut, ni trou dans le cerveau, et l’arrivée exacte de la visite', (ecran) => {
    let avant = oeil(0, ecran);
    for (const t of instants) {
      const place = oeil(t, ecran);
      expect(place.distanceTo(avant)).toBeLessThan(0.02);
      if (t >= DEROULE.attente) expect(rayonOuverture(proximite(place))).toBeLessThan(Math.max(1e-3, proximite(place)) / 1000 + 1e-3);
      avant = place;
    }
    const fin = prise(DEROULE.duree, CHAMP, ecran, arrivee);
    expect(fin.cible.distanceTo(arrivee.cible)).toBeLessThan(1e-9);
    expect(fin.sens.distanceTo(arrivee.sens.clone().normalize())).toBeLessThan(1e-9);
    expect(fin.distance).toBeCloseTo(arrivee.distance, 9);
  });
  it.each(ECRANS)('écran %d : quand la tête s’efface, plus rien d’elle n’est à l’image', (ecran) => {
    const camera = new PerspectiveCamera(CHAMP, ecran, 0.001, 4);
    const p = prise(PASSAGE, CHAMP, ecran, arrivee);
    camera.position.copy(p.cible).addScaledVector(p.sens, p.distance);
    camera.lookAt(p.cible);
    camera.updateMatrixWorld();
    for (const [angle, hauteur] of [[DISQUE, OS_MM], [DISQUE, 0], [PEAU_OUVERTE * 0.93, OS_MM + PEAU_MM]] as const) {
      const bord = tours.map((tour) => surface(direction(angle, tour), hauteur).project(camera));
      // L'écran entier tient dans le contour : chaque coin reste du même côté de chaque morceau du bord.
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const cotes = bord.map((a, i) => { const b = bord[(i + 1) % bord.length] ?? a; return Math.sign((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)); });
        expect(new Set(cotes).size).toBe(1);
      }
    }
  });
  it('sans la scène, la caméra attend devant l’ouverture', () => {
    expect(prise(DEROULE.attente, CHAMP, 1.6, null)).toEqual(prise(DEROULE.attente, CHAMP, 1.6, arrivee));
    expect(prise(5, CHAMP, 1.6, null).presence).toBe('rien');
    expect([13, 18].map((t) => prise(t, CHAMP, 1.6, arrivee).presence)).toEqual(['sujet', 'tout']);
  });
});

it('l’entrée tient dans son budget de poids', () => {
  const { entree } = cerveau;
  const poids = entree?.fichiers.map((f) => statSync(new URL(`assets/entree/${f}`, racine)).size) ?? [];
  expect(poids.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  expect(poids.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(entree?.budget.octets ?? 0);
});
