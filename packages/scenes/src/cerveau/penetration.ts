// Où est le visiteur par rapport au cerveau ? Calculs purs, sans 3D.
import { lisse } from '../lisse';

const MM = 1000;
const DEBUT_OUVERTURE_MM = 34; // à cette distance de la surface, le cortex commence à s'ouvrir
const RAYON_OUVERTURE_MM = 15;
export const PROFONDEUR_DU_TROU_MM = -2.5; // tolérance : la carte de distance a un pas de 4 mm

type Trois = readonly [number, number, number];
export interface Point { readonly x: number; readonly y: number; readonly z: number }
export interface FichierProximite { readonly forme: readonly number[]; readonly pas_mm: number; readonly origine_mm: readonly number[]; readonly distances_mm: string }
export interface Carte { readonly valeurs: Int8Array; readonly forme: Trois; readonly pas: number; readonly origine: Trois }
export type Proximite = (point: Point) => number;
export type Lieu = 'crane' | 'ouverture' | 'cortex' | 'coeur';
export const LIEUX: readonly Lieu[] = ['crane', 'ouverture', 'cortex', 'coeur'];

const trois = (v: readonly number[]): Trois => {
  const [a, b, c] = v;
  if (v.length !== 3 || a === undefined || b === undefined || c === undefined) throw new Error('Carte de proximité incomplète');
  return [a, b, c];
};

export function decoderProximite({ forme, pas_mm: pas, origine_mm: origine, distances_mm: donnees }: FichierProximite): Carte {
  const taille = trois(forme);
  const valeurs = Int8Array.from(atob(donnees), (c) => c.charCodeAt(0));
  if (valeurs.length !== taille[0] * taille[1] * taille[2]) throw new Error('Carte de proximité incomplète');
  return { valeurs, forme: taille, pas, origine: trois(origine) };
}

// Rend une fonction : position dans la scène (mètres) -> distance à la surface en mm, négative dans le cerveau.
export function lireProximite({ valeurs, forme, pas, origine }: Carte): Proximite {
  const [, ny, nz] = forme;
  const lire = (i: number, j: number, k: number): number => valeurs[(i * ny + j) * nz + k] ?? 127;
  const rang = (v: number, axe: 0 | 1 | 2): number => Math.min(forme[axe] - 1.001, Math.max(0, (v - origine[axe]) / pas));
  const melange = (a: number, b: number, t: number): number => a + (b - a) * t;
  return ({ x, y, z }) => {
    const [a, b, c] = [x * MM, -z * MM, y * MM]; // la scène a Y vers le haut, l'IRM a Z vers le haut
    const [qa, qb, qc] = [rang(a, 0), rang(b, 1), rang(c, 2)];
    const [i, j, k] = [Math.floor(qa), Math.floor(qb), Math.floor(qc)];
    const [u, v, w] = [qa - i, qb - j, qc - k];
    const face = (n: number): number => melange(melange(lire(n, j, k), lire(n, j, k + 1), w), melange(lire(n, j + 1, k), lire(n, j + 1, k + 1), w), v);
    const horsGrille = Math.hypot(a - (origine[0] + qa * pas), b - (origine[1] + qb * pas), c - (origine[2] + qc * pas));
    return melange(face(i), face(i + 1), u) + horsGrille;
  };
}

// Rayon, en mètres, de la bulle qui écarte le tissu autour du visiteur. Le trou naît sur la surface puis s'élargit.
export function rayonOuverture(distanceMm: number): number {
  if (distanceMm >= DEBUT_OUVERTURE_MM) return 0;
  return (Math.max(0, distanceMm) + RAYON_OUVERTURE_MM * lisse(DEBUT_OUVERTURE_MM, 4, distanceMm)) / MM;
}

// 0 : dans le crâne, 1 : entouré de tissu.
export const immersion = (distanceMm: number): number => lisse(6, -8, distanceMm);

// Assez profond, plus aucun regard ne ressort de la bulle : le cortex n'a plus besoin d'être dessiné.
export const auFond = (distanceMm: number): boolean => distanceMm + RAYON_OUVERTURE_MM <= -PROFONDEUR_DU_TROU_MM;

export function lieu(distanceMm: number): Lieu {
  if (distanceMm > DEBUT_OUVERTURE_MM) return 'crane';
  if (distanceMm > 0) return 'ouverture';
  return distanceMm > -8 ? 'cortex' : 'coeur';
}
