// La face « machine » : un réseau de points et de liens, dans le volume du cerveau. Calcul pur, sans 3D.
// C'est une illustration. Elle ne représente aucun modèle d'IA réel.
import type { Point, Proximite } from './penetration';

export interface Reseau { readonly noeuds: readonly Point[]; readonly liens: readonly (readonly [number, number])[] }

const BOITE = { x: 0.075, y: 0.085, z: 0.1 }; // demi-côtés, en mètres
const ESSAIS = 60_000;
const BORD_MM = -1.2; // les points ne débordent jamais de la surface
const ECORCE_MM = -6;
export const ECART_ECORCE = 0.0072;
export const ECART_FOND = 0.014; // moins de points au fond, pour que l'œil passe
const VOISINS = 3;
export const LIEN_MAX = 2; // en écarts

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// Range les points dans des cases, pour ne comparer chaque point qu'à ses voisins.
function creerCases(cote: number): { ajouter: (p: Point, i: number) => void; autour: (p: Point) => readonly number[] } {
  const cases = new Map<string, number[]>();
  const rang = (v: number): number => Math.floor(v / cote);
  return {
    ajouter: (p, i) => {
      const cle = `${rang(p.x)} ${rang(p.y)} ${rang(p.z)}`;
      cases.set(cle, [...(cases.get(cle) ?? []), i]);
    },
    autour: (p) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].flatMap((dz) =>
      cases.get(`${rang(p.x) + dx} ${rang(p.y) + dy} ${rang(p.z) + dz}`) ?? []))),
  };
}

export function tisser(proximite: Proximite, hasard: () => number): Reseau {
  const noeuds: Point[] = [];
  const ecarts: number[] = [];
  const proches = creerCases(ECART_FOND);
  for (let n = 0; n < ESSAIS; n += 1) {
    const p = { x: (hasard() * 2 - 1) * BOITE.x, y: (hasard() * 2 - 1) * BOITE.y, z: (hasard() * 2 - 1) * BOITE.z };
    const profondeur = proximite(p);
    if (profondeur > BORD_MM) continue;
    const ecart = profondeur > ECORCE_MM ? ECART_ECORCE : ECART_FOND;
    if (proches.autour(p).some((i) => distance(p, noeuds[i] ?? p) < Math.min(ecart, ecarts[i] ?? ecart))) continue;
    proches.ajouter(p, noeuds.length);
    noeuds.push(p);
    ecarts.push(ecart);
  }
  const voisinage = creerCases(ECART_FOND * LIEN_MAX);
  noeuds.forEach(voisinage.ajouter);
  const liens = new Map<string, readonly [number, number]>();
  noeuds.forEach((p, i) => {
    voisinage.autour(p).filter((j) => j !== i)
      .map((j) => ({ j, d: distance(p, noeuds[j] ?? p) }))
      .filter(({ d }) => d < (ecarts[i] ?? 0) * LIEN_MAX)
      .sort((a, b) => a.d - b.d).slice(0, VOISINS)
      .forEach(({ j }) => { const [a, b] = i < j ? [i, j] : [j, i]; liens.set(`${a} ${b}`, [a, b]); });
  });
  return { noeuds, liens: [...liens.values()] };
}
