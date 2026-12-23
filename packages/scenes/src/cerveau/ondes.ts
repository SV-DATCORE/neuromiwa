// L'électricité du cerveau, montrée comme une onde qui avance, jamais comme une étincelle. Calculs purs, sans 3D.
// Tout est schématique et très ralenti : aucune de ces valeurs n'est une mesure du cerveau.
import { lisse } from '../lisse';
import type { Point, Proximite } from './penetration';

export interface OndeSurface { readonly source: Point; readonly rayon: number; readonly force: number }

// À la surface : rares et lentes. Chaque onde naît sur le cortex, s'élargit, puis s'éteint.
export const ONDES_SURFACE = 2;
const PERIODE_SURFACE_S = 9;
const VIE_SURFACE_S = 6.5;
const VITESSE_SURFACE = 0.017; // mètres par seconde, à l'écran
const PAS_VERS_LA_SURFACE = 0.001;

// Dans les fibres : des groupes voisins partent ensemble, puis se reposent. Jamais tous en même temps.
export const GROUPES = 14;
export const PERIODE_FIBRES_S = 9;
export const VITESSE_FIBRES = 0.038;
export const RETARD_MAX_S = 0.35; // dans un groupe, les fibres ne partent pas à la même image

const tirer = (n: number): number => { const v = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return v - Math.floor(v); };

// Du dehors vers le centre, le premier point qui touche le cerveau.
function surLeCortex(proximite: Proximite, sens: Point): Point {
  const norme = Math.hypot(sens.x, sens.y, sens.z) || 1;
  const placer = (t: number): Point => ({ x: sens.x / norme * t, y: sens.y / norme * t, z: sens.z / norme * t });
  let t = 0.12;
  while (t > PAS_VERS_LA_SURFACE && proximite(placer(t)) > 0) t -= PAS_VERS_LA_SURFACE;
  return placer(t);
}

// Rend les ondes à dessiner à cet instant. Elles naissent du côté que le visiteur regarde, sur le haut du cerveau.
export function creerOndesSurface(proximite: Proximite): (temps: number, visiteur: Point) => readonly OndeSurface[] {
  let sources: readonly { readonly tour: number; readonly source: Point }[] = [];
  return (temps, visiteur) => {
    const recul = Math.hypot(visiteur.x, visiteur.y, visiteur.z) || 1;
    const instants = Array.from({ length: ONDES_SURFACE }, (_, i) => {
      const t = temps + VIE_SURFACE_S * 0.3 + i * PERIODE_SURFACE_S / ONDES_SURFACE;
      const tour = Math.floor(t / PERIODE_SURFACE_S);
      return { tour, age: t - tour * PERIODE_SURFACE_S };
    });
    sources = instants.map(({ tour }, i) => {
      const avant = sources[i];
      if (avant?.tour === tour) return avant;
      const [a, b, c] = [1, 2, 3].map((k) => 1.5 * (tirer(tour * 7 + i * 31 + k * 101) - 0.5));
      return { tour, source: surLeCortex(proximite, { x: visiteur.x / recul + (a ?? 0), y: Math.abs(visiteur.y / recul + (b ?? 0)) + 0.15, z: visiteur.z / recul + (c ?? 0) }) };
    });
    return instants.map(({ age }, i) => ({
      source: sources[i]?.source ?? { x: 0, y: 0, z: 0 },
      rayon: age * VITESSE_SURFACE,
      force: lisse(0, 0.9, age) * lisse(VIE_SURFACE_S, VIE_SURFACE_S - 3, age),
    }));
  };
}

// Chaque groupe a son heure de départ. Deux groupes voisins partent à des moments éloignés.
export const departDuGroupe = (groupe: number): number => ((groupe * 5) % GROUPES) / GROUPES * PERIODE_FIBRES_S;

// Distance parcourue par l'onde d'une fibre, en mètres depuis son départ. Le même calcul tourne dans la carte graphique.
export function parcours(temps: number, depart: number): number {
  const t = (temps - depart) / PERIODE_FIBRES_S;
  return (t - Math.floor(t)) * PERIODE_FIBRES_S * VITESSE_FIBRES;
}
