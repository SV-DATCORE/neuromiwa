// L'entrée, de la peau au cortex : les couches, l'heure de chaque geste et le chemin de la caméra. Calculs purs.
// Tout est schématique. Seules les épaisseurs de l'os et de la peau viennent d'une mesure publiée (S31).
import { Vector3 } from 'three/webgpu';
import { distancePour, type Cadre, type DefinitionEntree, type Prise } from '@neuromiwa/engine';
import { lisse } from '../lisse';
import COUCHES from './couches.json';

const MM = 0.001;
const DEGRE = Math.PI / 180;
const vecteur = ([x = 0, y = 0, z = 0]: readonly number[]): Vector3 => new Vector3(x, y, z);

export const OS_MM = COUCHES.os_mm;
export const PEAU_MM = COUCHES.peau_mm;
export const CENTRE_CRANE = vecteur(COUCHES.centre_mm).multiplyScalar(MM);
export const DEMI_AXES = vecteur(COUCHES.demi_axes_mm).multiplyScalar(MM); // face interne de l'os
// On entre par le haut, à droite du milieu : pas de muscle à cet endroit, et la grande veine du milieu est évitée.
export const AXE = vecteur(COUCHES.axe).normalize();
export const AVANT = new Vector3(0, 0, -1).projectOnPlane(AXE).normalize();
export const COTE = new Vector3().crossVectors(AXE, AVANT);
export const NUQUE = new Vector3(0, -0.11, 0.012); // la tête tourne et s'incline autour de ce point, en haut du cou

export const DISQUE = 25 * DEGRE; // rayon du disque d'os, vu du centre du crâne
export const PEAU_OUVERTE = 32 * DEGRE;
export const ZONE = 47 * DEGRE; // au-delà, la peau reste opaque

export const direction = (angle: number, tour: number): Vector3 => AXE.clone().multiplyScalar(Math.cos(angle))
  .addScaledVector(AVANT, Math.sin(angle) * Math.cos(tour)).addScaledVector(COTE, Math.sin(angle) * Math.sin(tour));

// Le point situé à cette hauteur (en mm) au-dessus de la face interne de l'os, dans cette direction.
export function surface(sens: Vector3, hauteur: number): Vector3 {
  const axes = DEMI_AXES.clone().addScalar(hauteur * MM);
  return sens.clone().divideScalar(sens.clone().divide(axes).length()).add(CENTRE_CRANE);
}
export function normale(point: Vector3, hauteur: number): Vector3 {
  const axes = DEMI_AXES.clone().addScalar(hauteur * MM);
  return point.clone().sub(CENTRE_CRANE).divide(axes).divide(axes).normalize();
}

export const PASSAGE = 17.2; // le cortex remplit l'écran : la tête s'efface sans qu'on le voie
const PRESENCE = 11.8;
export const DEROULE = {
  duree: 21,
  attente: 12,
  etapes: [
    { id: 'tete', debut: 0, image: 1.5 },
    { id: 'peau', debut: 4, image: 7.9 },
    { id: 'os', debut: 8, image: 11 },
    { id: 'dure-mere', debut: 12, image: 13.6 },
    { id: 'liquide', debut: 15 },
    { id: 'cortex', debut: 17, image: 21 },
  ],
} as const satisfies Pick<DefinitionEntree, 'etapes' | 'duree' | 'attente'>;

export interface Gestes {
  readonly translucide: number;
  readonly peau: number; // ouverture, en radians
  readonly trait: number; // part du tour déjà découpée
  readonly levee: number;
  readonly voile: number; // ouverture de la dure-mère
  readonly film: number; // le liquide, de 1 à 0
  readonly lumiere: number; // de la salle au dedans
}
export const gestes = (t: number): Gestes => ({
  translucide: lisse(4, 5.2, t) * lisse(8.2, 6.4, t), // on devine l'os, puis la peau écartée redevient pleine
  peau: lisse(5.2, 8.3, t) * PEAU_OUVERTE,
  trait: Math.min(1, Math.max(0, (t - 8.1) / 1.6)),
  levee: lisse(9.7, 12.6, t),
  voile: lisse(12.7, 15, t),
  film: lisse(PASSAGE, 16.2, t),
  lumiere: lisse(14.4, PASSAGE, t),
});

interface Repere { readonly t: number; readonly cible: Vector3; readonly sens: Vector3; readonly distance: number }

const CORTEX = surface(AXE, -4);
const DROIT = normale(surface(AXE, OS_MM), OS_MM); // le regard descend droit dans le trou

// Assez près pour que le bord du trou, os et peau, sorte de l'écran, même dans les coins.
function auBordDuTrou(champ: number, proportion: number): number {
  const coin = Math.tan(champ * DEGRE / 2) * Math.hypot(1, proportion);
  const bords = ([[DISQUE, 0], [DISQUE, OS_MM], [PEAU_OUVERTE * 0.93, OS_MM + PEAU_MM]] as const).flatMap(([angle, hauteur]) =>
    Array.from({ length: 24 }, (_, i) => {
      const ecart = surface(direction(angle, i / 12 * Math.PI), hauteur).sub(CORTEX);
      const haut = ecart.dot(DROIT);
      return haut + Math.sqrt(ecart.lengthSq() - haut * haut) / coin;
    }));
  return 0.95 * Math.min(...bords);
}

function reperes(champ: number, proportion: number, arrivee: Cadre | null): readonly Repere[] {
  const cadrer = (rayon: number): number => distancePour(champ, proportion, rayon);
  const depart = new Vector3(0.9, 0.32, -0.6).normalize(); // la vue où la visite commence
  const penche = (part: number): Vector3 => DROIT.clone().addScaledVector(depart, part).normalize();
  const [peau, os] = [surface(AXE, OS_MM + PEAU_MM), surface(AXE, OS_MM)];
  const pres = auBordDuTrou(champ, proportion);
  const avant: readonly Repere[] = [
    { t: 0, cible: new Vector3(0, -0.125, 0), sens: depart, distance: cadrer(proportion < 1 ? 0.178 : 0.225) }, // la tête et les épaules
    { t: 4, cible: peau.clone().multiplyScalar(0.8), sens: penche(1.1), distance: cadrer(0.09) },
    { t: 8, cible: peau, sens: penche(0.75), distance: cadrer(0.058) },
    { t: 12, cible: os, sens: penche(0.5), distance: cadrer(0.047) },
    { t: 14.6, cible: os.clone().lerp(CORTEX, 0.6), sens: penche(0.24), distance: cadrer(0.034) },
    { t: 16.7, cible: CORTEX, sens: penche(0.05), distance: pres * 1.03 },
    { t: PASSAGE + 0.1, cible: CORTEX, sens: DROIT, distance: pres },
  ];
  if (!arrivee?.cible || !arrivee.sens || !arrivee.distance) return avant;
  return [...avant, { t: DEROULE.duree, cible: arrivee.cible, sens: arrivee.sens.clone().normalize(), distance: arrivee.distance }];
}

// Courbe douce qui passe par chaque valeur sans jamais la dépasser (Fritsch et Carlson).
export function couler(temps: readonly number[], valeurs: readonly number[], t: number): number {
  const lire = (liste: readonly number[], i: number): number => liste[Math.min(liste.length - 1, Math.max(0, i))] ?? 0;
  if (t <= lire(temps, 0)) return lire(valeurs, 0);
  const i = temps.findIndex((_, k) => t < lire(temps, k + 1) && k + 1 < temps.length);
  if (i < 0) return lire(valeurs, valeurs.length - 1);
  const ecart = (k: number): number => lire(temps, k + 1) - lire(temps, k);
  const pente = (k: number): number => (k < 0 || k > temps.length - 2 ? 0 : (lire(valeurs, k + 1) - lire(valeurs, k)) / ecart(k));
  const tangente = (k: number): number => {
    const [a, b] = [pente(k - 1), pente(k)];
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  };
  const pas = ecart(i);
  const u = (t - lire(temps, i)) / pas;
  return lire(valeurs, i) * (1 + 2 * u) * (1 - u) ** 2 + lire(valeurs, i + 1) * u * u * (3 - 2 * u)
    + pas * tangente(i) * u * (1 - u) ** 2 - pas * tangente(i + 1) * u * u * (1 - u);
}

export function prise(t: number, champ: number, proportion: number, arrivee: Cadre | null): Prise {
  const suite = reperes(champ, proportion, arrivee);
  const temps = suite.map((r) => r.t);
  const suivre = (lire: (r: Repere) => number): number => couler(temps, suite.map(lire), t);
  const suivreVecteur = (lire: (r: Repere) => Vector3): Vector3 => new Vector3(suivre((r) => lire(r).x), suivre((r) => lire(r).y), suivre((r) => lire(r).z));
  return {
    cible: suivreVecteur((r) => r.cible),
    sens: suivreVecteur((r) => r.sens).normalize(),
    distance: Math.exp(suivre((r) => Math.log(r.distance))),
    presence: t < PRESENCE ? 'rien' : t < PASSAGE ? 'sujet' : 'tout',
  };
}
