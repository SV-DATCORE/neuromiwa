// Où poser les icônes d'information : sur leur élément, du bon côté du miroir, sans se chevaucher ni couvrir la poignée. Calcul pur, en points d'écran.
import type { Demande, Place } from '@neuromiwa/engine';
import { PLACES } from '@neuromiwa/scenes/places';

export interface Ancre extends Demande, Place { // les deux icônes d'une comparaison portent le même nom : « id »
  readonly demi: number; // moitié de la largeur du nom écrit sous l'icône
  readonly sous: number; // du centre de l'icône au bas de ce nom
}
export interface Zone {
  readonly largeur: number;
  readonly haut: number; // sous le titre ou les noms du miroir
  readonly bas: number; // au-dessus des boutons et de la règle
  readonly ligne: number | null; // la ligne du miroir ; null : miroir fermé
  readonly poignee: number; // hauteur du centre de sa poignée
}
export const RAYON = 15; // de l'icône
const JEU = 2; // entre un nom et l'icône suivante
const AUTOUR_DU_NOM = 6; // ni l'écran ni la ligne du miroir ne coupent un nom
export const RAYON_POIGNEE = 28;
export const ECART_POIGNEE = 50; // le même, plus celui de la zone à toucher

const borner = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
// À cette hauteur, de combien un disque dépasse de chaque côté de son centre.
const demiCorde = (rayon: number, dy: number): number => (dy < rayon ? Math.sqrt(rayon ** 2 - dy ** 2) : 0);

// Une rangée : une icône de chaque côté du miroir, à la même hauteur.
interface Rangee { readonly y: number; readonly sous: number }
function ranger(ancres: readonly Ancre[], ids: readonly string[]): readonly Rangee[] {
  return ids.map((id) => {
    const paire = ancres.filter((a) => a.id === id);
    return { y: paire.reduce((somme, a) => somme + a.y, 0) / paire.length, sous: Math.max(...paire.map((a) => a.sous)) };
  });
}

// Un petit écran ne garde que les premières rangées : les suivantes restent à un geste, dans la carte.
function garder(rangees: readonly Rangee[], place: number): readonly Rangee[] {
  const pris = rangees.map((_, k) => rangees.slice(0, k + 1).reduce((somme, r) => somme + RAYON + r.sous, k * JEU));
  return rangees.filter((_, k) => k === 0 || (pris[k] ?? Infinity) <= place);
}

// Descend celles qui se touchent, puis remonte tout ce qui dépasse.
function espacer(rangees: readonly Rangee[], haut: number, bas: number): readonly number[] {
  const ordre = rangees.map((r, k) => ({ ...r, k })).toSorted((a, b) => a.y - b.y);
  const pas = ordre.map((r) => r.sous + JEU + RAYON);
  const descendues = ordre.reduce<readonly number[]>((avant, r, i) => [...avant, Math.max(haut, r.y, (avant[i - 1] ?? -Infinity) + (pas[i - 1] ?? 0))], []);
  const remontees = descendues.reduceRight<readonly number[]>((apres, y, i) => [Math.max(haut, Math.min(y, bas - (ordre[i]?.sous ?? 0), (apres[0] ?? Infinity) - (pas[i] ?? 0))), ...apres], []);
  return rangees.map((_, k) => remontees[ordre.findIndex((r) => r.k === k)] ?? haut);
}

function placerEnLargeur({ x, face, demi, sous }: Ancre, y: number, { largeur, ligne, poignee }: Zone): number | null {
  const bord = Math.max(demi, RAYON) + AUTOUR_DU_NOM;
  if (ligne === null) return borner(x, bord, largeur - bord);
  const auNom = demiCorde(RAYON_POIGNEE, Math.max(0, y + RAYON - poignee, poignee - y - sous));
  const ecart = Math.max(bord, demiCorde(ECART_POIGNEE, Math.abs(y - poignee)), auNom && demi + auNom);
  const [min, max] = face === 'cerveau' ? [bord, ligne - ecart] : [ligne + ecart, largeur - bord];
  return max < min ? null : borner(x, min, max);
}

// null : l'élément est derrière la caméra, ou son côté du miroir est trop étroit. Il n'a pas d'icône.
export function placerReperes(ancres: readonly (Ancre | null)[], zone: Zone): readonly (Place | null)[] {
  const visibles = ancres.filter((a) => a !== null);
  const ids = [...new Set(visibles.map((a) => a.id))];
  const hauteurs = espacer(garder(ranger(visibles, ids), zone.bas - zone.haut), zone.haut + RAYON, zone.bas);
  return ancres.map((ancre) => {
    const y = ancre ? hauteurs[ids.indexOf(ancre.id)] : undefined;
    const x = ancre && y !== undefined ? placerEnLargeur(ancre, y, zone) : null;
    return x === null || y === undefined ? null : { x, y };
  });
}

// Sans modèle 3D, l'image fixe a le même cadrage : les comparaisons gardent leur place. Une structure n'y est pas dessinée, son icône va au centre.
export function ancreSansScene(scene: string, { id, face }: Demande, largeur: number, hauteur: number): Place {
  const { x, y } = PLACES[scene]?.[id]?.[face] ?? { x: 0, y: 0 };
  const demi = Math.min(largeur, hauteur) / 2;
  return { x: 0.5 + (x * demi) / largeur, y: 0.5 - (y * demi) / hauteur };
}
